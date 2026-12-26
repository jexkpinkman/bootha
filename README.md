# Bootha — Online Photo Booth

Bootha is a cute, pastel online photo booth that runs entirely in the browser. Snap a photo strip with your camera (or upload photos), pick a frame and filter, decorate it with stickers and a caption, then download it in high resolution.

Live: https://booth.jexkcode.web.id

## Features

- Live camera preview with mirror view, 3-2-1 countdown and flash effect
- Photo upload fallback when no camera is available
- Layouts: 4-photo strip, 3-photo strip, and 2×2 grid
- Six pastel frame themes and five photo filters (Normal, Vintage, B&W, Warm, Cool)
- Draggable stickers and a custom caption printed on the strip
- High-resolution PNG download
- Private by design: photos are processed on the device and never uploaded

## Tech

Vanilla HTML, CSS and JavaScript — `getUserMedia` for the camera and Canvas 2D for strip compositing. No build step and no backend; any static host works.

## Run locally

```bash
npx serve .
```

Camera access requires a secure context (`https://` or `localhost`).

## License

MIT © 2026 JexkCode
