# Spokely films: creative direction

Two films, one idea. The art director (main session) reviews every checkpoint. Execution agents follow this file and stop at the checkpoints.

## The idea

Spokely draws **the shape between the words**: where to breathe, where the weight lands, what to say lightly, what to join. Both films make that shape *visible and audible*. A flat line of English script comes alive, mark by mark, in the real product's own type and marks, then the camera pulls back to show the real product that drew it.

One signature device runs through both films: the **pitch contour of a real reference reading** (F0 measured from the actual MiMo clip with `scripts/prosody_features.py`'s YIN) is drawn as a live ink line. It starts as a flatline (a monotone reading), then takes the real shape of the voice. The music's motif is the same contour, quantized to a scale. Line, voice and music are one shape.

## Design system (both films)

- **Palette:** paper `#f4ede0`, raised paper `#faf6ee`, ink `#191510`, soft ink `#554c3f`, accent red `#c2412b` (site accent), stage black `#0f0d0a` for rehearsal moments. Nothing else. Moss link color and ochre `?` only as they appear in the real UI.
- **Type:** the site's own fonts. Instrument Serif (display, italic for the one emphasized word), Geist (UI, score), Geist Mono (labels, small caps, tracking 0.14em). Chinese: the site's zh stack (PingFang SC for text, Songti SC for display). Sizes come from one scale. Never more than two sizes on screen at once, plus a mono label.
- **The marks are the hero.** Draw them with the product's real CSS and SVG paths (`src/app/globals.css`, `src/components/score/*`, `TONE_PATHS`), larger. A mark never appears; it is drawn: an underline grows left to right, a contour traces along its path (stroke-dashoffset), a link arc rises from one word to the next, a weak form shrinks and lightens in place, a line break pushes the next words down onto their own line with a breath of space.
- **Paper texture:** the subtle grain the site uses (`promo-src/assets/grain.png`), static. No film grain flicker, no vignette pumping.

## Motion principles

- 60 fps. Every pixel is a pure function of `t` (`window.seek(t)`).
- Ease everything. Moves use cubic or quint in-out. Entrances use expo-out with a short settle. Never linear, except a playhead or a waveform.
- Sub-pixel positions. No integer snapping on moving layers. Scale text with CSS transforms on vector DOM, never by upscaling bitmaps.
- **One primary motion at a time.** Secondary motion is at most a slow drift (≤ 0.5 %/s scale) on the layer underneath.
- Text enters with opacity plus a 10–16 px rise over 240–320 ms. Lines stagger by 60–90 ms. Exits are faster than entrances (160–200 ms).
- Transitions are **matched moves**, not wipes from a template: the big line shrinks into its slot in the real score; a play button's ring expands into the dark stage; a score card flips into the print sheet. A hard cut is allowed only on a musical accent.
- Camera: one continuous virtual camera over a large canvas where possible (dolly and zoom with eased paths), so the film feels like one shot with chapters.
- Respect reading time: a line on screen for at least 1.2 s plus 60 ms per word (EN) or per 2 Chinese characters.

## Real product, rendered live

Do not animate screenshots when you can drive the real UI. Use this technique:

- The film page runs on the app's origin. In the capture script, intercept `http://localhost:3000/__film/*` with Playwright `page.route` and fulfill it from `promo-src/<film>/`. Then `<iframe src="/studio">` is same-origin and fully scriptable from `seek(t)`.
- Inside the iframe, inject `*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent}`. Drive the state from `seek(t)`: type into `#script` by setting its value, set layer toggles, add or remove `score-line--current` and `score-line--block-active`, set `scrollTop`, open menus. Mock `/api/annotate` with a saved real NDJSON response and `/api/tts` with saved real clips, so no provider call happens during capture.
- Reveal streamed lines deterministically (per-line opacity on `t`). The real app streams paragraph by paragraph; keep the pacing believable (a paragraph every 0.6–1.0 s), and never claim a speed.
- Zoom into the real DOM with CSS transforms on the iframe's wrapper. It stays vector-sharp at any zoom.
- Real screen recordings (CDP screencast of real taps) are welcome for one or two "hands on" beats where the feel of a real tap matters. Keep them at native resolution, and never upscale them past 1.0×.

## Truth rules (non-negotiable)

- The score shown is a real annotation from the app (saved DeepSeek output), drawn by the real renderer. The reference voice is the real MiMo clip for exactly the text being highlighted. The current-line highlight follows the clip's real timing (word starts from Groq or the clip's silences).
- Copy may say: marks an English script for breath, focus and flow; not a word rewritten; reference voice is one synthetic reading; AI first draft, not a grade; free during the public beta; open source.
- Copy may not say: improves, guarantees, fixes your accent, replaces a coach, native-like, any number we haven't measured.
- The example person is fictional (Maya). Say so in small type where the score card says it.

## Sound

- Sound design leads: paper, a soft key tick per typed character (varied, not a loop), a pen-on-paper whisper as each mark draws, a felt "thock" on a tap, room tone under everything. Each sound lands on the frame of its visual event (±1 frame).
- Music: sparse and warm (felt piano, soft sub, a little air). The motif is the reference reading's pitch contour, quantized. It ducks under any voice by 8–10 dB, with 120 ms attack and 400 ms release.
- Master: −14 LUFS integrated, true peak ≤ −1.5 dBTP. Use the code-made audio approach of `promo-src/make_audio.py` and `promo-src/.claude/skills/code-video/crafts/sound-design-and-narration.md`.

## Film A: website film (16:9, English, no narration)

1920×1080, 60 fps, 40–46 s. Plays on the landing page with controls, a poster and en/zh caption tracks. Sound on is optional, so every idea must read silently.

1. **0–4 s · The flat line.** A plain line types onto paper in Geist: *Most of us can write the words.* A thin ink flatline runs under it. A mono label reads YOUR SCRIPT.
2. **4–8 s · The thesis.** The second sentence types: *The hard part is the delivery.* The camera pushes in until this line fills the frame.
3. **8–16 s · The shape arrives.** The real reference voice reads the line. In sync, the marks draw on the giant line, one at a time, each named once in mono: BREATH (the group lifts onto its own line), FOCUS (the underline grows under *delivery* on its stressed syllable), TONE (the real F0 contour traces over the line as the voice moves, then settles into the product's fall mark), WEAK (*the*, *is* shrink and lighten), LINK (the arc rises between *part* and *is* if the score has it; otherwise use the real link the score has). The flatline from scene 1 becomes the living contour.
4. **16–20 s · The reveal.** A matched move: the giant line shrinks into its exact slot in the real studio score, and the camera dollies out to the whole real studio. The copy is set in Instrument Serif: *Your words. The shape between the words.*
5. **20–27 s · Hands on.** The real studio: the script is pasted, *Score this script* is pressed, and paragraphs land one after another. Layer toggles flick (Focus, Weak, Links, Tones), and the marks appear and disappear across the whole score in a ripple.
6. **27–33 s · Listen.** Paragraph 1 plays with the real clip for exactly paragraph 1. The current line follows the voice. The waveform runs along the bottom edge.
7. **33–37 s · Rehearse.** The play ring expands into stage black, and the teleprompter scrolls with the current line.
8. **37–40 s · Take it with you.** The page becomes a print sheet (white, the print stylesheet) that settles on the paper like a real page.
9. **40–44 s · End.** Wordmark, *Your words. The shape between the words.*, spokely.z-chen.dev, and FREE DURING THE PUBLIC BETA · OPEN SOURCE in mono.

## Film B: Xiaohongshu film (9:16, Chinese, male narration)

1080×1920, 60 fps, 42–52 s. It is watched on a phone, often without sound at first: big type, burned-in subtitles, and the first second must stop the thumb. Keep text out of the top 10% and the bottom 18%. The voice is a natural Mandarin male, conversational, someone showing a tool he made.

Narration (final wording; sync the picture to it):

1. 英文稿子写好了，一开口……平的。
2. 差的不是单词，是单词之间：哪里换气，重音落哪，哪些词轻轻带过。
3. Spokely 把这些，直接标在你的稿子上。
4. 一行，一口气。加粗带线的，是重音；偏小偏细的，读轻；弧线，连着读。
5. 贴进稿子，点开始标注，标注稿一行一行出来。
6. 点播放，听一遍参考读法，读到哪行，亮哪行。
7. 上台前打开提词器照着练，也能打印出来带走。
8. 面试自我介绍、英文演讲、课堂展示，都用得上。
9. 它是 AI 给的初稿，不是评分；你稿子里的词，一个都不改。
10. 公测期间免费，也开源。链接放在这儿了。

Beats:

1. **0–3 s · Hook.** Huge Songti on paper: 英文稿子写好了，. Below it, an English line reads flat, and a hospital-monitor flatline runs under it with a soft, slightly comic flat tone on 平的. Then the flatline jolts once into the real pitch contour.
2. **3–14 s · The shape.** A close-up on the real score rendered big for a phone, with one English line. Narration lines 2–4 drive the marks exactly as in Film A, with Chinese labels (意群, 调核, 弱读, 连读, 语调) in mono-like small type.
3. **14–27 s · Hands on, phone.** The real zh studio at phone width, either a live iframe at 390 px CSS width scaled 2.6× or a real screencast. It shows the paste, 开始标注, lines landing, and the play button. The current line follows the voice, and the reference clip is audible under the narration (narration ducks it, not the reverse; let 1.5 s of clean reference reading through).
4. **27–33 s · Rehearse and print.** A matched move into the dark 提词器 stage, then the print sheet.
5. **33–39 s · Who it's for.** Three quick cards, each a real annotated sample from the app's samples (interview, talk, launch), sliding in on the beat. Each card shows its first two lines, scored.
6. **39–44 s · Honest line.** AI 初稿，不是评分, set calmly. The words of the script stay perfectly still while the marks fade off them and back on: the words never change.
7. **44–50 s · End.** Wordmark, 你的稿子，本来就会说。, spokely.z-chen.dev, 公测免费 · 开源.

## Checkpoints

Agents stop at each checkpoint and report. The art director reviews and resumes them.

1. **Styleframes:** 8 full-resolution PNG stills of key moments, plus a 1-second strip (12 frames) of the hardest transition.
2. **Animatic:** the whole film at 540p 30 fps with temporary audio, for timing.
3. **Final:** the full-quality render, sound, the measurements from the code-video skill's section 6, and a contact sheet.
