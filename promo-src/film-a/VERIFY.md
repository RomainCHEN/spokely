# Film A Verification (`spokely-film.mp4`)

## Output Files
- Video: `promo-src/film-a/out/spokely-film.mp4`
- Poster: `promo-src/film-a/out/poster.jpg` (frame at `t = 19.8 s`)
- Captions: `promo-src/film-a/out/spokely-film-en.vtt`, `promo-src/film-a/out/spokely-film-zh.vtt`

## Technical Checks
- `check_video.sh promo-src/film-a/out/spokely-film.mp4 1920 1080 60 40 46 1`:
  - Video: `h264 1920x1080 yuv420p 60.000 fps, 2598 frames, 43.300 s`
  - Audio: `1 stream(s), aac, 43.300 s`
  - Black detect: `35.47–36.82 s` corresponds to the deliberate `#0f0d0a` stage-black teleprompter beat (Beat 7).
  - Result: `OK`
- `audio_check.sh promo-src/film-a/out/spokely-film.mp4 -14`:
  - Audio: `aac 48000 Hz, 2 ch, 43.300 s`
  - Loudness: `-14.2 LUFS` (target `-14.0`), true peak `-1.8 dBTP`
  - Result: `OK`
- **Maya Paragraph 1 (`NYU`) audio check**: Replaced with `[0.00, 4.10 s]` of Groq-verified `.tmp/v2/audio/baseline/demo-0.t2.mp3`; `"NYU."` is `0.59 s` (`3.14–3.73 s` in the clip, `31.30–31.90 s` in the final MP4) with zero internal silence/dragging, `para0.json` waveform and `lineSwitch` (`29.62 s`) synced.

## Visual & Content Inspection (1920×1080 stills + `poster.jpg` + `.tmp/film-a/contact-sheet.jpg`)
1. **Beats 1–2 (0.0–8.0 s)**: Warm paper `#f4ede0` with `YOUR SCRIPT` mono label, Geist typing *"Most of us can write the words."* and *"The hard part is the delivery."* above thin red flatline; eased camera pushes in on the second sentence.
2. **Beat 3 (8.0–16.0 s)**: Mono pill announces `BREATH`, `WEAK`, `FOCUS`, `TONE`, `LINK` as each mark draws. At `12.0–13.82 s`, the sliced MiMo clip (`para-1.mp3` `[2.824, 4.642]`) plays in sync with the live YIN F0 curve (`tone.json`), then settles into the fall contour; camera widens for `Most‿of‿us` liaison arcs.
3. **Beat 4 (16.0–21.0 s)**: Smooth matched dissolve into the live English `/studio` (`1440×810` scaled cleanly on `#f4ede0` paper) with Instrument Serif headline *"Your words. The shape between the words."* (`poster.jpg` extracted at `19.8 s`).
4. **Beat 5 (21.0–28.0 s)**: Cut to empty `/studio`, script paste, felt tap on *Score this script*, paragraph-by-paragraph reveal, and live layer toggle ripple (`Focus`, `Weak`, `Linking`, `Tone`).
5. **Beat 6 (28.0–32.8 s)**: Paragraph 1 reference clip (`maya-crisp.wav`, 4.10 s) plays with `score-line--block-active` on lines 0–1, `score-line--current` switching at `1.42 s` (`29.62 s`), and synced waveform bar advancing at the bottom edge.
6. **Beat 7 (32.8–36.8 s)**: Circular clip-path expands into `#0f0d0a` stage black showing the scrolling live teleprompter (with single `0:18` reading time in the stepper).
7. **Beat 8 (36.8–39.8 s)**: Crisp white print sheet (`NATURAL FLOW · US · PRINT SHEET`) with fictional-example/AI-first-draft note.
8. **Beat 9 (39.8–43.3 s)**: Spokely emblem, Instrument Serif wordmark, *"Your words. The shape between the words."*, `spokely.z-chen.dev` with red underline, and `FREE DURING THE PUBLIC BETA · OPEN SOURCE`.

## Provider Calls Used
- DeepSeek: `0`
- MiMo: `0`
- Groq: `0`
