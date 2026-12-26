'use strict';

const $ = (id) => document.getElementById(id);
const video = $('cam'), stage = $('stage'), statusEl = $('status');
const shootBtn = $('shootBtn'), startCamBtn = $('startCamBtn');
const countdownEl = $('countdown'), flashEl = $('flash'), dotsEl = $('shotDots');
const thumbsEl = $('thumbs'), canvas = $('stripCanvas'), ctx = canvas.getContext('2d');

const FRAMES = [
  { name: 'Blush',  colors: ['#ffd9e8', '#ffb7d5'], ink: '#a03d68', accent: '#f45d97' },
  { name: 'Sky',    colors: ['#d8ecff', '#a9d3ff'], ink: '#33597e', accent: '#4f9dde' },
  { name: 'Mint',   colors: ['#d9f7e8', '#a9ecd0'], ink: '#27634c', accent: '#2fb98a' },
  { name: 'Butter', colors: ['#fff3cf', '#ffe29a'], ink: '#7a5a17', accent: '#e8a91c' },
  { name: 'Lilac',  colors: ['#eadcff', '#cdb0ff'], ink: '#54387e', accent: '#8a5fd6' },
  { name: 'Mono',   colors: ['#ffffff', '#e9e4ec'], ink: '#43304a', accent: '#43304a' },
];
const FILTERS = [
  { name: 'Normal',  css: 'none' },
  { name: 'Vintage', css: 'sepia(.45) contrast(1.05) brightness(1.05) saturate(.85)' },
  { name: 'B&W',     css: 'grayscale(1) contrast(1.12)' },
  { name: 'Warm',    css: 'sepia(.28) saturate(1.35) brightness(1.06)' },
  { name: 'Cool',    css: 'saturate(1.1) hue-rotate(-12deg) brightness(1.04) contrast(1.03)' },
];
const STICKERS = ['♥', '★', '✿', '☺', '♡', '✦', '☁', '♪'];

const state = {
  layout: '4', frame: 0, filter: 0,
  shots: [], stickers: [], stream: null, busy: false,
};
const shotCount = () => (state.layout === '3' ? 3 : 4);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- controls ---------- */
$('layoutSeg').addEventListener('click', (e) => {
  const btn = e.target.closest('button'); if (!btn || state.busy) return;
  document.querySelectorAll('#layoutSeg button').forEach((b) => b.classList.toggle('active', b === btn));
  state.layout = btn.dataset.layout;
  resetShots(); renderDots();
});

const swatchWrap = $('frameSwatches');
FRAMES.forEach((f, i) => {
  const b = document.createElement('button');
  b.className = 'swatch' + (i === 0 ? ' active' : '');
  b.title = f.name; b.setAttribute('aria-label', f.name + ' frame');
  b.style.background = `linear-gradient(140deg, ${f.colors[0]}, ${f.colors[1]})`;
  b.onclick = () => {
    state.frame = i;
    swatchWrap.querySelectorAll('.swatch').forEach((s, j) => s.classList.toggle('active', j === i));
    drawStrip();
  };
  swatchWrap.appendChild(b);
});

const chipWrap = $('filterChips');
FILTERS.forEach((f, i) => {
  const b = document.createElement('button');
  b.className = 'chip' + (i === 0 ? ' active' : '');
  b.textContent = f.name;
  b.onclick = () => {
    state.filter = i;
    chipWrap.querySelectorAll('.chip').forEach((c, j) => c.classList.toggle('active', j === i));
    video.style.filter = f.css === 'none' ? '' : f.css;
  };
  chipWrap.appendChild(b);
});

const palette = $('stickerPalette');
const STICKER_COLORS = ['#f45d97', '#f5a623', '#8a5fd6', '#ffb340', '#ff7d9c', '#a06cd5', '#7cc7ff', '#f45d97'];
STICKERS.forEach((glyph, i) => {
  const b = document.createElement('button');
  b.className = 'sticker-btn'; b.textContent = glyph; b.style.color = STICKER_COLORS[i];
  b.setAttribute('aria-label', 'Add sticker ' + glyph);
  b.onclick = () => {
    if (!state.shots.length) { setStatus('Take your photos first, then decorate the strip.'); return; }
    state.stickers.push({
      glyph, color: STICKER_COLORS[i],
      x: 0.18 + Math.random() * 0.64, y: 0.1 + Math.random() * 0.7,
      size: 0.11, rot: (Math.random() - 0.5) * 0.5,
    });
    drawStrip();
  };
  palette.appendChild(b);
});
$('clearStickersBtn').onclick = () => { state.stickers = []; drawStrip(); };
$('captionInput').addEventListener('input', drawStrip);

/* ---------- camera ---------- */
function setStatus(msg) { statusEl.textContent = msg; }

startCamBtn.onclick = async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus('This browser cannot open a camera. Upload photos instead — it works just as well.');
    return;
  }
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false,
    });
    video.srcObject = state.stream;
    stage.classList.add('live');
    shootBtn.disabled = false;
    startCamBtn.textContent = 'Camera on ✓';
    setStatus('Looking good. Hit “Snap strip” when you are ready.');
  } catch (err) {
    setStatus('Camera access was blocked or no camera was found. Upload photos instead — it works just as well.');
  }
};

function renderDots(done = 0) {
  dotsEl.innerHTML = '';
  for (let i = 0; i < shotCount(); i++) {
    const d = document.createElement('i');
    if (i < done) d.className = 'done';
    dotsEl.appendChild(d);
  }
}

function captureFrame() {
  const w = 960, h = 720;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const vw = video.videoWidth, vh = video.videoHeight;
  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale, dh = vh * scale;
  g.filter = FILTERS[state.filter].css;
  g.translate(w, 0); g.scale(-1, 1); // mirror, like the preview
  g.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return c;
}

shootBtn.onclick = async () => {
  if (state.busy || !state.stream) return;
  state.busy = true; shootBtn.disabled = true;
  resetShots();
  const total = shotCount();
  for (let i = 0; i < total; i++) {
    for (const n of [3, 2, 1]) {
      countdownEl.hidden = false;
      countdownEl.textContent = n;
      countdownEl.classList.remove('pop'); void countdownEl.offsetWidth;
      countdownEl.classList.add('pop');
      await sleep(750);
    }
    countdownEl.hidden = true;
    flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
    state.shots.push(captureFrame());
    renderDots(i + 1); renderThumbs(); drawStrip();
    setStatus(`Shot ${i + 1} of ${total} — ${i + 1 === total ? 'that is a wrap!' : 'next pose!'}`);
    if (i < total - 1) await sleep(650);
  }
  state.busy = false; shootBtn.disabled = false;
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

/* ---------- upload fallback ---------- */
$('uploadInput').addEventListener('change', async (e) => {
  const files = [...e.target.files].slice(0, shotCount());
  if (!files.length) return;
  resetShots();
  for (const file of files) {
    const img = await loadImage(URL.createObjectURL(file));
    const c = document.createElement('canvas'); c.width = 960; c.height = 720;
    const g = c.getContext('2d');
    const scale = Math.max(960 / img.width, 720 / img.height);
    g.filter = FILTERS[state.filter].css;
    g.drawImage(img, (960 - img.width * scale) / 2, (720 - img.height * scale) / 2, img.width * scale, img.height * scale);
    state.shots.push(c);
  }
  // one photo? reuse it so the strip is complete
  while (state.shots.length < shotCount()) state.shots.push(state.shots[state.shots.length - 1]);
  renderDots(shotCount()); renderThumbs(); drawStrip();
  setStatus('Photos loaded. Decorate your strip below, then download it.');
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  e.target.value = '';
});
const loadImage = (src) => new Promise((res, rej) => {
  const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = src;
});

/* ---------- strip rendering ---------- */
function resetShots() {
  state.shots = []; state.stickers = [];
  renderThumbs(); drawStrip();
}
function renderThumbs() {
  thumbsEl.innerHTML = '';
  state.shots.forEach((c) => {
    const img = document.createElement('img');
    img.src = c.toDataURL('image/jpeg', 0.7); img.alt = 'Captured shot';
    thumbsEl.appendChild(img);
  });
}

function roundedClip(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath(); g.clip();
}

function drawStrip() {
  const has = state.shots.length > 0;
  canvas.classList.toggle('show', has);
  $('stripPlaceholder').style.display = has ? 'none' : '';
  $('downloadBtn').disabled = state.shots.length < shotCount();
  if (!has) return;

  const frame = FRAMES[state.frame];
  const grid = state.layout === 'grid';
  const pad = 44, gap = 26, footerH = 168;
  const photoW = grid ? 470 : 560;
  const photoH = Math.round(photoW * 0.75);
  const cols = grid ? 2 : 1;
  const rows = grid ? 2 : shotCount();
  const W = pad * 2 + cols * photoW + (cols - 1) * gap;
  const H = pad + rows * photoH + (rows - 1) * gap + footerH;
  canvas.width = W; canvas.height = H;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, frame.colors[0]); grad.addColorStop(1, frame.colors[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  // soft polka dots on the frame
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  for (let y = 26; y < H; y += 74)
    for (let x = 26 + ((y / 74) % 2) * 37; x < W; x += 74) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }

  state.shots.slice(0, shotCount()).forEach((shot, i) => {
    const col = grid ? i % 2 : 0, row = grid ? Math.floor(i / 2) : i;
    const x = pad + col * (photoW + gap), y = pad + row * (photoH + gap);
    ctx.save();
    ctx.shadowColor = 'rgba(120,60,110,.28)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.roundRect(x - 7, y - 7, photoW + 14, photoH + 14, 26); ctx.fill();
    ctx.restore();
    ctx.save(); roundedClip(ctx, x, y, photoW, photoH, 20);
    ctx.drawImage(shot, x, y, photoW, photoH);
    ctx.restore();
  });

  // footer: caption + date + brand
  const fy = H - footerH;
  ctx.textAlign = 'center';
  ctx.fillStyle = frame.ink;
  ctx.font = '700 52px Fredoka, Nunito, sans-serif';
  const caption = ($('captionInput').value || '').trim() || 'bootha moments';
  ctx.fillText(caption, W / 2, fy + 74, W - pad * 2);
  ctx.font = '800 30px Nunito, sans-serif';
  ctx.globalAlpha = 0.75;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  ctx.fillText(`${date} · Bootha ✿`, W / 2, fy + 128);
  ctx.globalAlpha = 1;

  // stickers
  state.stickers.forEach((s) => {
    ctx.save();
    ctx.translate(s.x * W, s.y * H); ctx.rotate(s.rot);
    ctx.font = `${Math.round(s.size * W)}px Nunito, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 10;
    ctx.fillStyle = s.color;
    ctx.fillText(s.glyph, 0, 0);
    ctx.restore();
  });
}

/* drag stickers on the strip */
let dragging = null;
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  for (let i = state.stickers.length - 1; i >= 0; i--) {
    const s = state.stickers[i];
    if (Math.hypot(s.x - p.x, (s.y - p.y) * (canvas.height / canvas.width)) < s.size * 0.75) {
      dragging = s; canvas.setPointerCapture(e.pointerId); return;
    }
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const p = canvasPos(e);
  dragging.x = Math.min(0.97, Math.max(0.03, p.x));
  dragging.y = Math.min(0.98, Math.max(0.02, p.y));
  drawStrip();
});
canvas.addEventListener('pointerup', () => { dragging = null; });

$('retakeBtn').onclick = () => {
  resetShots(); renderDots();
  setStatus(state.stream ? 'Fresh start — hit “Snap strip” when ready.' : 'Start the camera or upload photos to begin.');
  $('booth').scrollIntoView({ behavior: 'smooth' });
};

$('downloadBtn').onclick = () => {
  const a = document.createElement('a');
  a.download = 'bootha-strip.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
};

renderDots();

/* demo mode (?demo=1): dummy shots for previews/screenshots */
if (new URLSearchParams(location.search).has('demo')) {
  const scenes = [
    ['#ffd9e8', '#ff8fb8', '☺'], ['#d8ecff', '#6db3f2', '★'],
    ['#d9f7e8', '#4fc79a', '✿'], ['#eadcff', '#a06cd5', '♥'],
  ];
  state.shots = scenes.map(([a, b, glyph]) => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 720;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 960, 720);
    grad.addColorStop(0, a); grad.addColorStop(1, b);
    g.fillStyle = grad; g.fillRect(0, 0, 960, 720);
    g.fillStyle = 'rgba(255,255,255,.35)';
    [[180, 150, 90], [790, 560, 130], [720, 140, 55]].forEach(([x, y, r]) => {
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = '#fff'; g.font = '300px Nunito, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(glyph, 480, 380);
    return c;
  });
  state.stickers = [
    { glyph: '♥', color: '#f45d97', x: 0.85, y: 0.06, size: 0.11, rot: 0.2 },
    { glyph: '★', color: '#f5a623', x: 0.13, y: 0.47, size: 0.1, rot: -0.25 },
    { glyph: '✿', color: '#8a5fd6', x: 0.87, y: 0.78, size: 0.11, rot: 0.15 },
  ];
  renderDots(4); renderThumbs();
  document.fonts.ready.then(drawStrip);
  drawStrip();
}
