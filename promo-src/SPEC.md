# Spokely promo — spec

## Format

- 1920 × 1080, 30 fps, 40.0 s (1,200 frames).
- 16:9, not a loop.
- Audio required: stereo AAC, 48 kHz, 40.0 s, mastered near −14 LUFS / ≤ −1 dBTP.
- No narration. The only spoken audio is the product's own reference-voice demo, used as a product sound. Original felt-piano/pad/cello score and UI foley are synthesized in code; no drums.
- Delivery: H.264 MP4, yuv420p, CRF 18, faststart.

## Exact copy

The film adds only these strings. Text inside the product screenshots is the product UI and stays unchanged.

1. `SPOKELY / PROSODY STUDIO` — top-left overline.
2. `You wrote the words.` — opening headline, line 1.
3. `Now make them land.` — opening headline, line 2.
4. `No new words.` — script beat.
5. `See the line before you say it.` — score beat.
6. `Hear a reference reading.` — listen beat.
7. `Rehearse with the score in front of you.` — teleprompter beat.
8. `Stress. Grouping. Pauses.` — mobile beat.
9. `THE SCORE`, `REFERENCE VOICE`, `REHEARSAL`, `ON YOUR PHONE` — section labels.
10. `SYNTHETIC GENERAL AMERICAN / ONE READING` — reference-voice note.
11. `Keep every word. Shape the delivery.` — end tagline, verbatim brand line.
12. `spokely-studio.vercel.app` — end URL.
13. `spokely` — wordmark.

No other claim, number, price, customer story or efficacy statement is invented.

## Product facts used

- Spokely turns an English script into a prosody score: thought groups, focus words, weak forms, linking, tone and pauses.
- The score keeps the script text unchanged.
- The score can be played as reference audio, in full, by paragraph, sentence group or line.
- The studio has a teleprompter/rehearsal view.
- The site is `https://spokely-studio.vercel.app`.
- The score shown is the built-in fictional Maya example; its footnote is retained in the screenshot.
- Sample: `Hi, I'm Maya, and I'm a senior finance major at NYU.` / `Most of us can write the words. The hard part is the delivery.`
- Product UI is shown as supplied screenshots; no values are changed.

## Assets

- `assets/ui/script-card.png` — captured from the local Spokely studio, fictional script, unaltered.
- `assets/ui/score-card.png` — captured scored state, unaltered.
- `assets/ui/score-line1.png`, `assets/ui/score-line2.png` — captured playback state of paragraph 1 with the current line set to line 1 and to line 2 (`capture-listen.mjs`); unaltered. The film crossfades from the first to the second when the voice says "and".
- `assets/ui/mobile-score-inner.png` — captured 390 px studio score card, unaltered.
- `assets/ui/teleprompter.png` — captured rehearsal view, unaltered.
- `assets/fonts/*.woff2` — Geist, Geist Mono, Instrument Serif, copied from the built site.
- `assets/audio/demo-short.mp3` — Spokely `/api/tts` output for paragraph 1 of the demo score, `Hi, I'm Maya, and I'm a senior finance major at NYU.`, requested with the studio's own body (preset `clear`, link hints, prosody); used as the reference voice.
- Logo: drawn from the site's exact path and circle (`M4 22c4 0 5-12 10-12s6 10 10 10`, circle at 14,10, r 2.2); no alteration.
- Grain: generated deterministic paper grain; no stock imagery.

## Must-haves

- 1920×1080, 30 fps, 1,200 frames, 40.0 s, stereo audio.
- The product screenshots remain legible and are not stretched, recoloured or cropped through UI copy.
- Opening copy lands by 3.0 s and holds readable for ≥2 s.
- The score is visible by 11.0 s and remains on screen through 16.2 s.
- Reference voice starts at 17.55 s ± 1 frame; visual play click precedes it.
- Teleprompter is visible by 25.2 s.
- Mobile score is visible by 31.0 s.
- Final lockup with wordmark, tagline and URL holds from 36.0 s to 40.0 s.
- BGM ducks under the reference voice; no clipped peaks; audio and picture lengths match.
- No added claim such as “native”, “accent reduction”, “guaranteed”, or a user count.

## Motion system

- Oil-motion planning rules used for key state, continuity and anchored product surfaces; its interactive asset pipeline is out of scope for a standalone promo. See `MOTION.md`.
- The only time input is `window.seek(t)`.
- Scene changes are covered by a paper page wipe with a red leading edge, not crossfades; this avoids double-exposed UI text and keeps the product surfaces intact.
- Screenshots are not redrawn; only the surrounding paper stage, phone frame and waveform are code.
