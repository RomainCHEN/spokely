# Film B Verification (`spokely-xhs.mp4`)

## Output Files
- Video: `promo-src/film-b/out/spokely-xhs.mp4`
- Stills: `promo-src/film-b/out/stills/` (8 key moments, including `still-00.00.png`)
- Copy: `promo-src/film-b/post.md`
- Cover (unchanged): `promo-src/xhs/out/spokely-xhs-cover.png`

## Technical Checks
- `check_video.sh promo-src/film-b/out/spokely-xhs.mp4 1080 1920 60 42 57 1`:
  - Video: `h264 1080x1920 yuv420p 60.000 fps, 3354 frames, 55.900 s`
  - Audio: `1 stream(s), aac, 55.900 s`
  - Black segments: none (`0`)
  - Result: `OK`
- `audio_check.sh promo-src/film-b/out/spokely-xhs.mp4 -14`:
  - Audio: `aac 48000 Hz, 2 ch, 55.900 s`
  - Loudness: `-14.2 LUFS` (target `-14.0`), true peak `-1.7 dBTP`
  - Result: `OK`

## Visual & Content Inspection (1080×1920 `still-00.00.png` + `.tmp/film-b/contact-sheet.jpg`)
0. **Opening Cover Animation (0.00–1.00 s)**: Frame 0 renders the full Xiaohongshu cover (`spokely` emblem + Instrument Serif wordmark, `英文稿子写好了，一开口就平？`, animated red flatline sweep dot, subline, clean scored card preview with `.no-print` hidden, `spokely.z-chen.dev` / `公测免费` / `开源` pills), then lifts smoothly into the hook.
1. **Hook (1.00–5.00 s)**: Crisp Songti headline `英文稿子写好了，` types in sync with narration, `Thanks for having me.` appears above the red monitor flatline (`3.90 s` on `平的`), then jolts into the real `ref.json` F0 contour. Clear of subtitle pill.
2. **The Shape (5.00–24.34 s)**: Mono label updates through `意群` / `调核` / `弱读` / `语调` / `连读`; breath-group breaks, bold + red underlines/contours under nucleus words, shrunk muted weak words, and moss liaison arcs all render cleanly in Geist above the subtitle safe band.
3. **Hands On, Phone (24.34–35.65 s)**: Live Chinese `/studio?lang=zh` iframe (`390 px` scaled `2.4×`), script pasted, scored lines appear in sequence, Paragraph 1 active block + line-follow highlight switches across lines 0–2 in sync with `tts-1.mp3`. Phone frame sits clear of subtitles.
4. **Rehearse & Print (35.65–40.15 s)**: Matched circular clip-path expands from play area into `#0f0d0a` dark teleprompter scrolling cleanly, then transitions to crisp white print sheet above subtitles.
5. **Who It's For (40.15–46.33 s)**: All 3 real sample cards (`面试自我介绍`, `会议演讲`, `产品发布`) and the fictional-example disclaimer sit cleanly above the subtitle bar.
6. **Honest Line (46.33–51.82 s)**: `AI 初稿，不是评分` in Songti; prosody marks fade off and back on while script words remain unchanged.
7. **End Card (51.82–55.90 s)**: Spokely emblem, Instrument Serif `spokely` wordmark, `你的稿子，本来就会说。`, `spokely.z-chen.dev` with red underline, and `公测免费 · 开源`, all inside safe margins.

## Provider Calls Used
- DeepSeek: `0`
- MiMo: `0`
- Groq: `0`
