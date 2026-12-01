# Motion contract

This is a standalone film, not an interactive page asset, so the oil-motion delivery pipeline (`chroma-video` / `alpha-atlas` / `frame-scrub`) does not apply. Its motion-planning rules do:

- **Subject:** Spokely product surfaces (script card, score card, playback state, teleprompter, phone).
- **Style:** warm paper, ink, one red contour; no second visual world.
- **Driver:** time (`window.seek(t)`); no pointer, scroll or drag in the film.
- **Time control:** autonomous playback; every frame is a pure function of `t`.
- **Background owner:** page (the code-drawn paper stage); screenshots keep their own product backgrounds.
- **Continuity:** the same paper, type, rule and accent are used across sections; the contour motif carries from the hook to the score to the end card.
- **Rest state:** each scene has a composed held frame; the film ends on a held lockup, not a loop.
- **Fallback/reduced motion:** the film is linear, so there is no input-driven motion to disable; the opening and section changes are not decorative autoplay beyond the film itself.

The UI is rebuilt only where it is code (paper stage, callout-free layout, phone frame). Product surfaces are supplied screenshots, used unaltered; the screenshots keep their real UI values.
