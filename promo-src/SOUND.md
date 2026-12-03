# Sound plan

## Bed

- 72 BPM, D major, 12 bars over 40 s. A soft felt-piano motif over a warm low pad and a cello-like root; no drums, no percussion loop.
- The arrangement opens with the motif, thins under the reference voice, leaves the rehearsal section almost bare, returns for the phone beat, and resolves on a Dmaj9 bloom at 35.2 s.
- The bed sits about 14 dB below the reference voice while it speaks; it is not a foreground track.

## Product sound

- Reference voice: Spokely's own `/api/tts` output for paragraph 1 of the demo score, `Hi, I'm Maya, and I'm a senior finance major at NYU.`, requested with the studio's own body. The clip is 5.44 s and the app verified its words before returning it.
- The voice starts at 17.55 s, after the visual play click at 17.25 s.
- BGM ducks 10 dB under the voice with a 50 ms attack and 300 ms release.
- The voice is the product's synthetic General American reference, not a human testimonial.

## Foley

| Event | Sound |
|---|---|
| Hook title | soft chime |
| Second line | soft pop |
| Section changes | filtered whoosh |
| Script card settle | paper/table tap |
| Play click | tiny click + low tap |
| Teleprompter | low thud and airy whoosh |
| Mobile | pop + soft touch |
| End | two chimes on D and A |

## Mix

- Separate stems: `build/bgm.wav`, `build/sfx.wav`, `build/voice.wav`.
- Music around −14 dB under the voice; effects low and varied.
- Master: stereo 48 kHz, −14.9 LUFS integrated, true peak −2.4 dBTP.
