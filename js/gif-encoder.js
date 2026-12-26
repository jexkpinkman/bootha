/*
 * Bootha GIF encoder
 * Small dependency-free GIF89a encoder with median-cut colour quantisation.
 * Written for Bootha; MIT licensed with the rest of the project.
 */
(function (global) {
  'use strict';

  function medianCutPalette(frames, maxColors) {
    const samples = [];
    const sampleStep = 7; // prime-ish step spreads samples across each frame
    for (const frame of frames) {
      const data = frame.data;
      for (let i = 0; i < data.length; i += 4 * sampleStep) {
        samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
    if (!samples.length) return [[0, 0, 0]];

    let boxes = [samples];
    while (boxes.length < maxColors) {
      let splitIndex = -1;
      let splitRange = -1;
      let splitChannel = 0;
      boxes.forEach((box, index) => {
        if (box.length < 2) return;
        const min = [255, 255, 255];
        const max = [0, 0, 0];
        for (const px of box) {
          for (let c = 0; c < 3; c++) {
            if (px[c] < min[c]) min[c] = px[c];
            if (px[c] > max[c]) max[c] = px[c];
          }
        }
        for (let c = 0; c < 3; c++) {
          const range = max[c] - min[c];
          if (range > splitRange) {
            splitRange = range;
            splitIndex = index;
            splitChannel = c;
          }
        }
      });
      if (splitIndex < 0 || splitRange === 0) break;
      const box = boxes.splice(splitIndex, 1)[0];
      box.sort((a, b) => a[splitChannel] - b[splitChannel]);
      const mid = Math.max(1, Math.floor(box.length / 2));
      boxes.push(box.slice(0, mid), box.slice(mid));
    }

    const palette = boxes.map((box) => {
      const sum = [0, 0, 0];
      for (const px of box) {
        sum[0] += px[0]; sum[1] += px[1]; sum[2] += px[2];
      }
      return sum.map((v) => Math.round(v / box.length));
    });
    while (palette.length < 256) palette.push([0, 0, 0]);
    return palette.slice(0, 256);
  }

  function indexFrame(frame, palette) {
    const { data, width, height } = frame;
    const indexed = new Uint8Array(width * height);
    const cache = new Map();
    for (let p = 0, i = 0; p < indexed.length; p++, i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // Cache on a 5-bit-per-channel key; close colours share an index.
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let best = cache.get(key);
      if (best === undefined) {
        let bestDistance = Infinity;
        best = 0;
        for (let j = 0; j < palette.length; j++) {
          const dr = r - palette[j][0];
          const dg = g - palette[j][1];
          const db = b - palette[j][2];
          // Weighted distance tracks perceived colour differences better.
          const distance = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = j;
            if (distance === 0) break;
          }
        }
        cache.set(key, best);
      }
      indexed[p] = best;
    }
    return indexed;
  }

  function lzwEncode(indexed) {
    const minCodeSize = 8;
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    const bytes = [];
    let bitBuffer = 0;
    let bitCount = 0;
    let codeSize = minCodeSize + 1;
    let nextCode = endCode + 1;
    let dictionary = new Map();

    function emit(code) {
      bitBuffer |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        bytes.push(bitBuffer & 0xff);
        bitBuffer >>= 8;
        bitCount -= 8;
      }
    }
    function resetDictionary() {
      dictionary = new Map();
      nextCode = endCode + 1;
      codeSize = minCodeSize + 1;
    }

    emit(clearCode);
    let prefix = indexed[0];
    // Dictionary keys pack (prefix code, next pixel) into one integer.
    for (let i = 1; i < indexed.length; i++) {
      const pixel = indexed[i];
      const key = (prefix << 8) | pixel;
      const existing = dictionary.get(key);
      if (existing !== undefined) {
        prefix = existing;
        continue;
      }
      emit(prefix);
      if (nextCode < 4096) {
        dictionary.set(key, nextCode++);
        if (nextCode - 1 >= (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode);
        resetDictionary();
      }
      prefix = pixel;
    }
    emit(prefix);
    emit(endCode);
    if (bitCount > 0) bytes.push(bitBuffer & 0xff);
    return bytes;
  }

  function pushShort(out, value) {
    out.push(value & 0xff, (value >> 8) & 0xff);
  }
  function pushText(out, text) {
    for (let i = 0; i < text.length; i++) out.push(text.charCodeAt(i));
  }

  /**
   * Encode ImageData-like frames ({data,width,height}) into a GIF Blob.
   * All frames must share dimensions. delayMs is per frame.
   */
  function encodeGif(frames, delayMs) {
    if (!frames.length) throw new Error('No frames to encode');
    const width = frames[0].width;
    const height = frames[0].height;
    const palette = medianCutPalette(frames, 256);
    const out = [];

    pushText(out, 'GIF89a');
    pushShort(out, width);
    pushShort(out, height);
    out.push(0xf7, 0, 0); // 256-colour global palette, 8-bit colour resolution
    for (const [r, g, b] of palette) out.push(r, g, b);

    // NETSCAPE2.0 looping extension (0 = loop forever)
    out.push(0x21, 0xff, 11);
    pushText(out, 'NETSCAPE2.0');
    out.push(3, 1, 0, 0, 0);

    const delay = Math.max(2, Math.round((delayMs || 450) / 10));
    for (const frame of frames) {
      out.push(0x21, 0xf9, 4, 0); // graphic control extension, no transparency
      pushShort(out, delay);
      out.push(0, 0);
      out.push(0x2c); // image descriptor
      pushShort(out, 0); pushShort(out, 0);
      pushShort(out, width); pushShort(out, height);
      out.push(0); // no local palette, not interlaced
      out.push(8); // LZW minimum code size
      const compressed = lzwEncode(indexFrame(frame, palette));
      for (let i = 0; i < compressed.length; i += 255) {
        const block = compressed.slice(i, i + 255);
        out.push(block.length, ...block);
      }
      out.push(0);
    }
    out.push(0x3b); // trailer
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  }

  const api = { encodeGif };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.BoothaGif = api;
})(typeof window !== 'undefined' ? window : globalThis);
