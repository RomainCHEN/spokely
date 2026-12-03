# Spokely promo — reproduction

A 40-second code-rendered product promo for Spokely. The picture is HTML/CSS/JS driven by `seek(t)`; the score, voice bed and foley are synthesized in code. No stock footage, stock music or generated video is used.

## Requirements

- Node 22+ with Playwright Chromium
- Python 3.10+, numpy, scipy, soundfile, pillow
- ffmpeg/ffprobe
- The local Spokely app at `http://localhost:3000` for the screenshot assets

## Build

```bash
python3 -m venv .venv
.venv/bin/pip install numpy scipy soundfile pillow edge-tts
npm install
npx playwright install chromium

# 1. Capture the real product surfaces (once)
node capture-assets.mjs
node capture-script.mjs
node capture-more.mjs    # clean mobile page shot (kept as reference)
node capture-mobile-clean.mjs
node capture-mobile-inner.mjs

# 2. Generate the reference voice (paragraph 1 of the demo score, with the request body the
#    studio sends for it), the line-following score stills, the waveform, then the score/foley/master
curl -sS -o assets/audio/demo-short.mp3 -X POST http://localhost:3000/api/tts \
  -H 'Content-Type: application/json' \
  --data '{"text":"Hi, I'"'"'m Maya, and I'"'"'m a senior finance major at NYU.","hints":["and i'"'"'m","major at"],"preset":"clear","prosody":{"nucleus":["nyu"],"anchor":["finance"],"weak":["and","i'"'"'m","a","at"],"tone":"fall","pause":"breath"}}'
ffmpeg -y -i assets/audio/demo-short.mp3 -ac 1 -ar 48000 build/demo.wav
node capture-listen.mjs  # assets/ui/score-line1.png, score-line2.png
.venv/bin/python make_waveform.py
.venv/bin/python make_audio.py
ffmpeg -y -i build/mix.wav -af "loudnorm=I=-12:TP=-1.5:LRA=11,alimiter=limit=0.75:level=false" -ar 48000 -ac 2 build/master-soft-piano.wav

# 3. Render picture and mux sound
node .claude/skills/code-video/scripts/capture.mjs . \
  --page index.html --fps 30 --dur 40 --size 1920x1080 \
  --out out/video-v8.mp4 --jpeg
ffmpeg -y -i out/video-v8.mp4 -i build/master-soft-piano.wav -map 0:v -map 1:a \
  -vf "scale=in_range=full:out_range=tv,format=yuv420p" \
  -c:v libx264 -pix_fmt yuv420p -color_range tv -crf 18 -preset medium \
  -movflags +faststart -c:a aac -b:a 192k -ar 48000 -shortest out/final.mp4

# 4. Verify
sh .claude/skills/code-video/scripts/check_video.sh out/final.mp4 1920 1080 30 40 40 1
sh .claude/skills/code-video/scripts/audio_check.sh out/final.mp4 -14
python3 .claude/skills/code-video/scripts/sync_check.py out/final.mp4 build/events.json
```

## Files

- `index.html`, `styles.css`, `promo.js` — the film; `window.seek(t)` is the only time input.
- `timeline.json` — picture/audio cue source.
- `assets/ui/` — unaltered screenshots from the local studio.
- `assets/fonts/` — Geist, Geist Mono and Instrument Serif from the built site.
- `make_audio.py` — original D-major score, foley, voice placement and ducking.
- `make_waveform.py` — `build/waveform.json`, the bars of the reference-voice widget, from `build/demo.wav`.
- `capture-listen.mjs` — the two score stills for the listen scene (current line 1, current line 2), recorded from the studio playing paragraph 1.
- `SPEC.md`, `SOUND.md`, `STRUCTURE.md`, `MOTION.md`, `VERIFY.md` — the production record.
