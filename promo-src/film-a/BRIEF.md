# Film A brief (execution agent)

Re-read this file whenever your context is truncated. It is the whole task.

## Task
Build Film A, Spokely's new website product film (16:9, English, no narration), from scratch. The art director (main session) reviews you at checkpoints. Stop at each checkpoint and report.

Follow `promo-src/DIRECTION.md` exactly: the idea, design system, motion principles, truth rules, sound, and the Film A beats. Where a beat names a mark the real score doesn't have, use a real one and say so. Known case: "The hard part is the delivery." has no link. The real links in the demo score are Most‿of and of‿us (liaison), "your" (linking r), "and" (liaison) and "major" (linking r). Pick the one that reads best large.

Read `promo-src/.claude/skills/code-video/SKILL.md` and its crafts `motion-graphics-and-promos.md` and `sound-design-and-narration.md`. Use its scripts: `capture.mjs`, `check_video.sh`, `contact_sheet.sh`, `audio_check.sh` and `sync_check.py`.

## Output
- Project: `promo-src/film-a/`. Scratch: `.tmp/film-a/`.
- `promo-src/film-a/out/spokely-film.mp4`: 1920×1080, 60 fps, H.264 High yuv420p tv-range, AAC 48 kHz 160 kbps, 40–46 s.
- `out/spokely-film-en.vtt` and `out/spokely-film-zh.vtt`: captions of the on-screen meaning.
- `out/poster.jpg`: the frame at the reveal.
- Add the build artifacts (frames, stems, node_modules, mp4 > 20 MB) to `.gitignore`.

## How
- http://localhost:3000 serves a production build of this branch. It is the user's review server: read-only, never stop or restart it.
- Drive the real UI as DIRECTION.md "Real product, rendered live" says. Serve the film page from the app origin with `page.route('http://localhost:3000/__film/**')`. That makes the `/studio` iframe, the app's compiled CSS (`/_next/static/css/*.css`) and its fonts same-origin, so the product's type and marks stay exact at any zoom.
- Real data only:
  - Score: the demo score (`src/lib/demo.ts` DEMO_SCORE, or `.tmp/score-fixture.json` with the NDJSON mock in `scripts/screenshots.mjs`).
  - Reference clips: the local `/api/tts` with the exact request the studio sends (`studio-client.tsx` ~669). `promo-src/assets/audio/demo-short.mp3` is already the verified paragraph-1 clip ("Hi, I'm Maya, and I'm a senior finance major at NYU.", preset clear, 5.44 s; its Groq words are cached next to it or in `promo-src/`). Reuse it.
  - New clips needed: one for "The hard part is the delivery." as the studio would request it.
- Word times come from `.tmp/groq-words.mjs`. The F0 contour uses YIN, as in `scripts/prosody_features.py`.
- Caps: 8 MiMo requests through `/api/tts`, 6 Groq calls, 0 DeepSeek. Log every call in `.tmp/film-a/calls.json`.

## Machine (hard)
- M1 with 8 GB. The Film B agent renders at the same time.
- Every heavy step (Chromium capture, ffmpeg encode, long numpy) runs through `.tmp/lock-run.sh` or this lock, under `nice -n 10`, one step per lock hold: `until mkdir /Users/romainchen/sideProjects/Spokely/.tmp/render.lock 2>/dev/null; do sleep 5; done; trap 'rmdir /Users/romainchen/sideProjects/Spokely/.tmp/render.lock' EXIT; nice -n 10 <step>`.
- No local Whisper.
- Kill everything you started before stopping.

## Checkpoints
1. **Styleframes** in `.tmp/film-a/styleframes/`:
   - one full-resolution PNG per beat (9 beats);
   - a 12-frame strip of the reveal (the giant line shrinking into its slot in the real score).

   Report the paths, your design decisions, and what the real UI couldn't support. STOP.
2. **Animatic:** 960×540 at 30 fps with temporary audio. Report the path, a 16-frame contact sheet and the beat timing table. STOP.
3. **Final:** report
   - the file;
   - the code-video section 6 checks (`check_video.sh`, ≈ −14 LUFS, TP ≤ −1.5 dBTP, a sync table at ±1 frame);
   - a contact sheet;
   - the calls used.

## Don't
- Commit, stage, push or deploy.
- Touch `public/media/`, `src/`, `promo-src/film-b/`, `promo-src/xhs/`, `.tmp/film-b/`, `.tmp/xhs/`, or the old film's files in the `promo-src/` root.
- Print keys.
- Edit existing text files with anything but the file edit tool. New files are fine.

Progress notes: keep `.tmp/film-a/PROGRESS.md` up to date (done, next, decisions) so a truncated context can resume.
