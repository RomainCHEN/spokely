# Film B brief (execution agent)

Re-read this file plus `.tmp/film-b/PROGRESS.md` whenever your context is truncated. Together they are the whole task.

## Task
Build Film B, Spokely's new Xiaohongshu film: Chinese, 9:16, male narration (MiMo 苏打, already synthesized in `.tmp/film-b/voice/final/`). Follow `promo-src/DIRECTION.md` exactly: the idea, the design system, motion, the truth rules, sound, and the Film B narration and beats. The art director reviews you at each checkpoint. Stop there and report.

Read `promo-src/.claude/skills/code-video/SKILL.md` and the crafts `motion-graphics-and-promos.md` and `sound-design-and-narration.md`, and use its scripts.

## Decisions already made
- Voice 苏打 at native speed. Pauses are never shorter than 0.22 s. Target length ≤ 55 s.
- The hook: 平 lands at 2.88 s (take 2, the ellipsis pause kept whole). Sync the flatline gag to 2.88 s.
- The zh studio is a live same-origin iframe (`/studio?lang=zh`, 390 px CSS width, scaled 2.6×), served from the app origin through `page.route('http://localhost:3000/__film/**')`.

## Output
- `promo-src/film-b/out/spokely-xhs.mp4`: 1080×1920, 60 fps, H.264 High yuv420p, AAC 48 kHz 192 kbps.
- Burned-in subtitles that match the narration exactly. Keep them out of the top 10% and the bottom 18% of the frame.
- `promo-src/film-b/post.md`: a title of ≤ 20 characters, the body, hashtags and the narration, following the claims rules.
- 8 stills in `promo-src/film-b/out/stills/`.
- Add build artifacts to `.gitignore`.

## Data
- A real zh session in `.tmp/xhs/capture/`: `annotate-1.ndjson` and its request, plus `tts-1.mp3` and its request (paragraph 1's reference clip).
- Real samples for the "who it's for" cards: `tests/fixtures/score-samples.json`.
- The approved cover: `promo-src/xhs/cover*`. Don't change it.

## Rules
- http://localhost:3000 is the user's review server. Use it read-only and never restart it.
- Caps:
  - MiMo: 24 narration calls (13 used), 2 app calls.
  - Groq: 14 calls (6 used).
  - DeepSeek: 0.
  - Log calls in `.tmp/film-b/calls.json`.
- Machine: M1 with 8 GB, and Film A renders at the same time.
  - Run every heavy step under the shared lock with `nice -n 10`, one step per hold: `until mkdir /Users/romainchen/sideProjects/Spokely/.tmp/render.lock 2>/dev/null; do sleep 5; done; trap 'rmdir /Users/romainchen/sideProjects/Spokely/.tmp/render.lock' EXIT; nice -n 10 <step>`.
  - No local Whisper.
  - Kill everything you start.
- Don't commit, push or deploy. Don't touch `public/media/`, `src/`, `promo-src/film-a/`, `.tmp/film-a/`, the old film files in the `promo-src/` root, or `promo-src/xhs/cover*`. Don't print keys. Edit existing text files only with the file edit tool.

## Checkpoints
1. **Styleframes** in `.tmp/film-b/styleframes/`:
   - one full-resolution PNG per beat (7 beats);
   - the hook at 0.0, 0.5, 1.0 and 2.9 s;
   - a 12-frame strip of the matched move into the 提词器 stage.

   Report the paths, your decisions, and anything the UI couldn't support. Then STOP.
2. **Animatic** at 540×960, 30 fps, with the real narration. Report a 16-frame contact sheet and a beat timing table. Then STOP.
3. **Final.** Report the file, the section 6 checks (≈ −14 LUFS, true peak ≤ −1.5 dBTP, a sync table with every mark and tap within ±1 frame of its word, subtitles exact), a contact sheet, the stills and the calls used.
