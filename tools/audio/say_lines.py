"""Speaks every Sinhala line of the missions with the open SinhalaVITS voices, on this computer and without any service.

Usage: python tools/audio/say_lines.py VOICES CHECKER [--all] [--only TEXT] [--takes 4] [--doubtful 0.18]
VOICES   folder with m1, m2 and f2, each holding the .pth, the config and romanizer.py of dialoglk/SinhalaVITS-TTS-*
CHECKER  folder with a Sinhala wav2vec2 model. It writes down what it hears, and the take nearest to the text is kept.
Needs coqui-tts, transformers and ffmpeg with rubberband.

A file is named after the speaker's model and the exact words, so a corrected line loses its old voice and is spoken again on the next run.
Writes game/public/voice/*.m4a and game/voices.json.
"""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path
os.environ.update(TORCH_FORCE_WEIGHTS_ONLY_LOAD="1", HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")  # Never run code from a model file, never go online
import numpy as np, torch

root = Path(__file__).resolve().parents[2]
out = root / "game/public/voice"
# Speaker's model: voice, pitch in half tones, length (above 1 is slower)
CAST = {
    "narrator": ("m1", 0, 1.08), "vijaya": ("m2", 0, 1.0), "vijaya_old": ("m2", -2, 1.14), "kuveni": ("f2", 0, 1.05), "guide": ("f2", 1.6, 1.0),
    "upatissa": ("m1", -1.6, 1.0), "holyman": ("m1", -2.6, 1.15), "messenger": ("m2", 1.2, 0.98),
    "follower1": ("m1", 1.8, 0.96), "follower2": ("m2", 2.4, 0.95), "follower3": ("m1", 2.8, 0.95), "follower4": ("m2", -1.2, 1.0), "follower5": ("m2", 1.4, 1.0),
}
# Said differently from how it is written. The voices know no Latin letters.
SPOKEN = {"W, A, S, D": "ඩබ්ලිව්, ඒ, එස්, ඩී", "E යතුර": "ඊ යතුර", '"': ""}
RATE = 22050

def lines():
    """Every line once: its file name, speaker, words and the most seconds it may last."""
    found = {}
    for f in sorted((root / "game/missions").glob("*.json")):
        m = json.loads(f.read_text(encoding="utf8"))
        models = {p["id"]: p["model"] for p in m["people"]}
        room = {}
        for s in m["scenes"]:
            end = sum(x["seconds"] for x in s["shots"])
            for i, l in enumerate(s["lines"]): room[id(l)] = (s["lines"][i + 1]["at"] if i + 1 < len(s["lines"]) else end) - l["at"] - 0.3
        def walk(o):
            if isinstance(o, list): [walk(x) for x in o]
            elif isinstance(o, dict):
                if "who" in o and "si" in o:
                    who = models.get(o["who"], o["who"]); key = hashlib.sha1(f"{who}|{o['si']}".encode()).hexdigest()[:12]
                    old = found.get(key); found[key] = (who, o["si"], min(room.get(id(o), 99), old[2] if old else 99))
                else: [walk(x) for x in o.values()]
        walk(m)
    return found

def plain(t):
    """Letters only, with sounds that Sinhala writes in two ways made equal, so that spelling is not counted as a mistake."""
    t = re.sub(r"[^\u0d80-\u0dff]", "", t)
    for a, b in ["ණන", "ළල", "ශස", "ෂස", "ඛක", "ඝග", "ථත", "ධද", "ඵප", "භබ", "ඨට", "ඪඩ", "ඡච"]: t = t.replace(a, b)
    return t
def mistakes(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1): last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1] / max(1, len(a))

def main():
    p = argparse.ArgumentParser(); p.add_argument("voices", type=Path); p.add_argument("checker", type=Path); p.add_argument("--all", action="store_true"); p.add_argument("--only"); p.add_argument("--takes", type=int, default=4); p.add_argument("--doubtful", type=float, help="tries again where more than this share was heard wrongly, and keeps only what is better")
    a = p.parse_args(); sys.stdout.reconfigure(encoding="utf8")
    out.mkdir(exist_ok=True); index = root / "game/voices.json"
    said = json.loads(index.read_text(encoding="utf8")) if index.exists() else {}
    want = lines()
    for k in [k for k in said if k not in want]: (out / f"{k}.m4a").unlink(missing_ok=True); del said[k]
    todo = {k: v for k, v in want.items() if (a.only and a.only in v[1]) or (not a.only and (a.all or k not in said))}
    if a.doubtful is not None: todo = {k: v for k, v in want.items() if k in said and said[k]["unlike"] > a.doubtful}
    from TTS.utils.synthesizer import Synthesizer
    import torchaudio.functional as F
    from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
    ear = Wav2Vec2ForCTC.from_pretrained(a.checker, use_safetensors=True).eval(); words = Wav2Vec2Processor.from_pretrained(a.checker)
    def hear(w):
        x = words(F.resample(torch.tensor(w), RATE, 16000).numpy(), sampling_rate=16000, return_tensors="pt")
        with torch.no_grad(): return words.batch_decode(ear(**x).logits.argmax(-1))[0]
    for voice in sorted({CAST[v[0]][0] for v in todo.values()}):
        d = a.voices / voice; roman = {"__name__": "roman"}; exec((d / "romanizer.py").read_text(encoding="utf8"), roman)
        s = Synthesizer(tts_checkpoint=str(next(d.glob("*.pth"))), tts_config_path=str(next(d.glob("*config.json"))), use_cuda=False)
        for key, (who, si, room) in todo.items():
            if CAST[who][0] != voice: continue
            text = si
            for x, y in SPOKEN.items(): text = text.replace(x, y)
            best = None
            for take in range(a.takes):
                torch.manual_seed((1000 if a.doubtful is None else 2000) + take); s.tts_model.length_scale = CAST[who][2] * (1 if a.doubtful is None else (1, 1.06, 1.12)[take % 3])
                w = np.asarray(s.tts(roman["sinhala_to_roman"](text), split_sentences=False), dtype=np.float32)
                loud = np.flatnonzero(np.abs(w) > 0.015 * np.abs(w).max()); w = w[max(0, loud[0] - 1100):loud[-1] + 2600]
                heard = hear(w); score = mistakes(plain(text), plain(heard))
                if best is None or score < best[0]: best = (score, w, heard)
                if score < 0.08: break
            score, w, heard = best
            if a.doubtful is not None and score >= said[key]["unlike"]: print(f"{key} {who:10} stays at {said[key]['unlike']}", flush=True); continue
            seconds = len(w) / RATE; faster = max(1.0, seconds / room)
            speech = w[np.abs(w) > 0.05 * np.abs(w).max()]; w = w * (0.13 / np.sqrt((speech ** 2).mean()))
            with tempfile.TemporaryDirectory() as t:
                raw = Path(t) / "a.f32"; raw.write_bytes(w.astype("<f4").tobytes()); f = out / f"{key}.m4a"
                fx = f"rubberband=pitch={2 ** (CAST[who][1] / 12):.5f}:tempo={faster:.4f}:formant=shifted," if CAST[who][1] or faster > 1 else ""
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", raw, "-af", f"{fx}highpass=f=60,alimiter=limit=0.85:level=false,afade=t=in:d=0.02", "-map_metadata", "-1", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", f], check=True)
            data = f.read_bytes()
            said[key] = {"who": who, "seconds": round(seconds / faster, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "unlike": round(score, 3)}
            print(f"{key} {who:10} {score:.2f} {seconds:5.1f} s" + (f" FASTER {faster:.2f}" if faster > 1 else "") + (f"\n   text  {text}\n   heard {heard}" if score > 0.2 else ""), flush=True)
            index.write_text(json.dumps(dict(sorted(said.items())), indent=1) + "\n", encoding="utf8", newline="\n")
        del s
    print(len(said), "lines spoken,", len(want) - len(said), "missing,", sum(x["bytes"] for x in said.values()) // 1000, "KB")
main()
