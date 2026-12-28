"""Makes the game's voice files from the masters in assets-source/voice.

Usage: python tools/audio/build_voice.py
Needs ffmpeg. Every file gets the same loudness, one channel, and one quiet second at the end so that the last caption can be read.
"""
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[2]
for master in sorted((root / "assets-source/voice").glob("*.mp3")):
    out = root / "game/public/assets" / f"{master.stem}.m4a"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", master, "-map_metadata", "-1", "-af", "loudnorm=I=-18:TP=-2:LRA=11,apad=pad_dur=1", "-ac", "1", "-ar", "44100", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", out], check=True)
    seconds = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out], check=True, capture_output=True, text=True).stdout.strip()
    print(out.name, seconds, "s", out.stat().st_size, "bytes")
