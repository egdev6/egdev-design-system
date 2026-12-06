# Consumer request #736: Carousel rail slides smoothly on control and keyboard navigation

Website request from the owner, relayed by the website session on 2026-12-06. Plans go in the commit.

## Specs

- S1 (#736): "Carousel rail control/keyboard navigation jumps in one frame (track scrollLeft final at +4 ms, scroll-behavior auto). pulso.html slides with rail.scrollTo({left: centred, behavior: reduced ? 'auto' : 'smooth'}) and the coverflow follows each scroll frame. Expected: smooth slide on prev/next and ArrowLeft/Right, instant under reduced motion."
- S2: keep the existing settlement guarantees (accepted value, snap alignment tolerance, the WebView2 absolute-scroll workaround, drag/pointer settlement, focus handoff) and make the coverflow follow every frame of the smooth scroll.

## Tasks

- T1 — S1–S2 smooth programmatic navigation on the rail + integration — worker — done (149 Carousel tests; Chromium 6/12 intermediate frames, coverflow per frame)
- T2 — full Verify, PR, release, close #736, notify website — parent — pending

## Log

- L1: Website session relay 2026-12-06 (correlation e1dfc01e3ebe3a8ce116b800ae3b6b9f): "New consumer request from Enrique: Carousel rail control/keyboard navigation jumps in one frame ... Expected: smooth slide on prev/next and ArrowLeft/Right, instant under reduced motion." Issue #736.
