"""Cuts the finished Sinhala recordings into one file per line. Goes to no service itself.

Usage: python tools/audio/cut_lines.py RECORDINGS CHECKER [--only TEXT]
RECORDINGS  folder with recordings.json: [{"who": speaker's model, "voice": name, "text": what was read, "takes": [files]}].
            One recording holds many lines, with [pause] between them. The voices were made with ElevenLabs (see docs/DECISIONS.md, G22).
CHECKER     folder with a Sinhala wav2vec2 model. It finds where each line begins and ends, and the take nearest to the text is kept.
Needs torch, torchaudio, transformers and ffmpeg with rubberband.

A file is named after the speaker's model and the exact words, so a corrected line loses its old voice until it is recorded again.
Writes game/public/voice/*.m4a and game/voices.json.
"""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")  # Never go online
import numpy as np, torch

root = Path(__file__).resolve().parents[2]
out = root / "game/public/voice"
# Read differently from how it is written
SPOKEN = {"W, A, S, D": "ඩබ්ලිව්, ඒ, එස්, ඩී", "E යතුර": "ඊ යතුර", '"': ""}
RATE, EAR = 44100, 16000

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

def sound(f, rate):
    return np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"], capture_output=True, check=True).stdout, dtype="<f4")

def main():
    p = argparse.ArgumentParser(); p.add_argument("recordings", type=Path); p.add_argument("checker", type=Path); p.add_argument("--only")
    a = p.parse_args(); sys.stdout.reconfigure(encoding="utf8")
    out.mkdir(exist_ok=True); index = root / "game/voices.json"
    said = json.loads(index.read_text(encoding="utf8")) if index.exists() else {}
    want = lines()
    for k in [k for k in said if k not in want]: (out / f"{k}.m4a").unlink(missing_ok=True); del said[k]
    def spoken(t):
        for x, y in SPOKEN.items(): t = t.replace(x, y)
        return t.strip()
    keys = {(who, spoken(si)): k for k, (who, si, _) in want.items()}
    import torchaudio.functional as F
    from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
    ear = Wav2Vec2ForCTC.from_pretrained(a.checker, use_safetensors=True).eval(); words = Wav2Vec2Processor.from_pretrained(a.checker)
    letters = words.tokenizer.get_vocab(); blank = words.tokenizer.pad_token_id
    def listen(w):
        x = words(w, sampling_rate=EAR, return_tensors="pt").input_values[0]; heard = []
        for at in range(0, len(x), 20 * EAR):  # 20 seconds at a time, with a second more on both sides
            before = min(at, EAR); piece = x[at - before:at + 21 * EAR]
            if len(piece) < 800: break
            with torch.no_grad(): y = ear(piece[None]).logits[0].log_softmax(-1)
            heard.append(y[before // 320:][:1000])
        return torch.cat(heard)
    best = {}
    for r in json.loads((a.recordings / "recordings.json").read_text(encoding="utf8")):
        texts = [re.sub(r"\[[^\]]*\]", "", t).strip() for t in r["text"].split("[pause]")]
        for t in texts:
            if (r["who"], t) not in keys: sys.exit(f"No such line for {r['who']}: {t}")
        for take, name in enumerate(r["takes"]):
            low, full = sound(a.recordings / name, EAR), sound(a.recordings / name, RATE)
            kept = a.recordings / f"{name}.npy"  # Listening is slow, so it is done once
            if not kept.exists(): np.save(kept, listen(low).numpy())
            heard = torch.tensor(np.load(kept)); step = 320 / EAR
            ids, owner = [], []
            for i, t in enumerate(texts):
                for c in t.replace(" ", "|"):
                    if letters.get(c, blank) != blank: ids.append(letters[c]); owner.append(i)
            path, _ = F.forced_align(heard[None], torch.tensor([ids]), blank=blank)
            spans = F.merge_tokens(path[0], torch.ones(len(path[0])), blank=blank)
            first, last = {}, {}
            for s, i in zip(spans, owner): first.setdefault(i, s.start * step); last[i] = s.end * step
            loud = np.sqrt(np.convolve(full ** 2, np.ones(882) / 882, "same"))
            def quiet(x, y):  # The middle of the longest silence between two lines
                x, y = int(max(0, x - 0.15) * RATE), int((y + 0.15) * RATE); z = loud[x:y] < 0.02 * loud.max()
                edge = np.flatnonzero(np.diff(np.r_[0, z.astype(int), 0])); gaps = edge.reshape(-1, 2)
                if not len(gaps): return x + int(loud[x:y].argmin()), 0
                g = gaps[(gaps[:, 1] - gaps[:, 0]).argmax()]; return x + int(g.mean()), (g[1] - g[0]) / RATE
            heard_all = heard.argmax(-1)
            cuts = [(0, 1)] + [quiet(last[i], first[i + 1]) for i in range(len(texts) - 1)] + [(len(full), 1)]
            for i, t in enumerate(texts):
                key = keys[r["who"], t]; w = full[cuts[i][0]:cuts[i + 1][0]]; gap = min(cuts[i][1], cuts[i + 1][1])
                on = np.flatnonzero(np.abs(w) > 0.015 * np.abs(w).max()); w = w[max(0, on[0] - 2200):on[-1] + 5200]
                text = words.batch_decode(heard_all[None, int(cuts[i][0] / RATE / step):int(cuts[i + 1][0] / RATE / step)])[0]
                room = want[key][2]; faster = max(1.0, len(w) / RATE / room); score = mistakes(plain(t), plain(text))
                rank = score + max(0, faster - 1.08) + (0.3 if gap < 0.08 else 0)
                if key not in best or rank < best[key][0]: best[key] = (rank, score, w, faster, gap, text, take, r)
    for key, (_, score, w, faster, gap, text, take, r) in best.items():
        who, si, _ = want[key]
        if a.only and a.only not in si: continue
        seconds = len(w) / RATE; speech = w[np.abs(w) > 0.05 * np.abs(w).max()]; w = w * (0.13 / np.sqrt((speech ** 2).mean()))
        with tempfile.TemporaryDirectory() as t:
            raw = Path(t) / "a.f32"; raw.write_bytes(w.astype("<f4").tobytes()); f = out / f"{key}.m4a"
            fx = f"rubberband=tempo={faster:.4f}:formant=preserved," if faster > 1 else ""
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", raw, "-af", f"{fx}highpass=f=60,alimiter=limit=0.85:level=false,afade=t=in:d=0.02", "-map_metadata", "-1", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", f], check=True)
        data = f.read_bytes()
        said[key] = {"who": who, "voice": r["voice"], "seconds": round(seconds / faster, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "unlike": round(score, 3)}
        note = (f" FASTER {faster:.2f}" if faster > 1 else "") + (f" SMALL GAP {gap:.2f}" if gap < 0.15 else "")
        if note or score > 0.2: print(f"{key} {who:10} take {take + 1} {score:.2f} {seconds:5.1f} s{note}\n   text  {si}\n   heard {text}", flush=True)
    index.write_text(json.dumps(dict(sorted(said.items())), indent=1) + "\n", encoding="utf8", newline="\n")
    print(len(said), "lines have a voice,", len(want) - len(said), "missing,", sum("voice" not in x for x in said.values()), "still old,", sum(x["bytes"] for x in said.values()) // 1000, "KB")
main()
