# Bootha — Photo Booth Studio

Bootha is a Korean-style self photo studio in the browser. You pose inside a live WYSIWYG frame, pick a studio backdrop and filter, and take home a 4-cut strip, polaroid, or story frame as PNG or looping GIF. Duo mode lets two phones shoot one paired strip together from anywhere.

Live: https://booth.jexkcode.web.id

## Features

- Live frame preview: the camera sits inside the strip exactly as the result will look, with pose guides per shot
- Layouts: 4-cut, 3-cut, 2×2 grid, polaroid, and story 9:16
- Studio backdrops (white, grey, pink, sky, charcoal) with an edge wash and soft vignette
- 19 template frames drawn in canvas across Korea 4-cut, Birthday, Wedding, Couple, Vintage Film, Kawaii, Minimal and Dark — hearts, stars, flowers, checker, film sprockets, confetti, grids and gradients, with a thumbnail gallery and category filter
- Upload your own transparent PNG frame to overlay the strip
- Studio filters: bright, glow skin, natural, vintage, B&W
- Duo mode: create a room, share the 6-character code or invite link, and shoot in sync with a partner on another phone — host picks the look, both cameras fire on the same countdown, photos pair up side by side
- Animated GIF download (looping, frame by frame) plus high-resolution PNG
- Photo upload fallback when no camera is available
- Draggable stickers and a custom caption printed on the strip

## Tech

Vanilla HTML, CSS and JavaScript. `getUserMedia` for the camera, Canvas 2D for strip compositing, a small built-in GIF89a encoder with median-cut quantisation, and PeerJS (vendored in `js/vendor/`, MIT) over WebRTC data channels for duo mode — no backend and no build step; any static host works. Solo photos never leave the device; duo photos travel peer-to-peer between the two phones.

## Run locally

```bash
npx serve .
```

Camera access requires a secure context (`https://` or `localhost`).

## License

MIT © 2026 JexkCode. PeerJS is MIT © Michelle Bu and Eric Zhang (see `js/vendor/PEERJS-LICENSE`).
