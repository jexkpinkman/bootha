'use strict';

const $ = (id) => document.getElementById(id);
const video = $('cam'), liveFrame = $('liveFrame'), slotsEl = $('slots'), statusEl = $('status');
const shootBtn = $('shootBtn'), startCamBtn = $('startCamBtn');
const countdownEl = $('countdown'), flashEl = $('flash'), dotsEl = $('shotDots');
const canvas = $('stripCanvas'), ctx = canvas.getContext('2d');

const TEMPLATES = [
  { name:'Seoul Pink', cat:'Korea 4-cut', bg:'#ffd9e8', bg2:'#ffb7d5', ink:'#7c2d4e', accent:'#f45d97', pattern:'hearts', decor:'♡ SEOUL ♡' },
  { name:'Han River', cat:'Korea 4-cut', bg:'#d8ecff', bg2:'#a9d3ff', ink:'#2c4a68', accent:'#4f9dde', pattern:'stars', decor:'✦ HAN RIVER ✦' },
  { name:'K-pop Lilac', cat:'Korea 4-cut', bg:'#e4d4ff', bg2:'#cdb0ff', ink:'#3d2566', accent:'#7c3aed', pattern:'sparkles', decor:'✦ K-POP ✦' },
  { name:'Mono Studio', cat:'Korea 4-cut', bg:'#ffffff', ink:'#17141a', accent:'#ff4f8b', pattern:'none', decor:'BOOTHA STUDIO' },
  { name:'Birthday Confetti', cat:'Birthday', bg:'#fff6e8', ink:'#7a4a12', accent:'#f59e0b', pattern:'confetti', decor:'🎂 HAPPY BIRTHDAY' },
  { name:'Cake Day', cat:'Birthday', bg:'#ffe3ef', bg2:'#ffc2dd', ink:'#8a2c52', accent:'#ec4899', pattern:'dots', decor:'♡ CAKE DAY ♡' },
  { name:'Party Checker', cat:'Birthday', bg:'#ffffff', ink:'#17141a', accent:'#f45d97', pattern:'checker', decor:'★ PARTY ★' },
  { name:'Ivory Wedding', cat:'Wedding', bg:'#fdf8ef', ink:'#6d5a3a', accent:'#c9a45c', pattern:'flowers', decor:'✿ FOREVER ✿' },
  { name:'Blush Vows', cat:'Wedding', bg:'#fdeef2', bg2:'#f8d7e0', ink:'#7c4055', accent:'#d9779b', pattern:'hearts', decor:'♡ I DO ♡' },
  { name:'Couple Hearts', cat:'Couple', bg:'#ffe0ea', ink:'#8a2c52', accent:'#f43f6e', pattern:'hearts', decor:'♥ YOU + ME ♥' },
  { name:'Date Night', cat:'Couple', bg:'#241a2e', ink:'#ffe0ea', accent:'#ff7da8', pattern:'stars', decor:'☾ DATE NIGHT ☾' },
  { name:'Film Noir', cat:'Vintage Film', bg:'#141114', ink:'#f5efe4', accent:'#e8dcc3', pattern:'sprocket', decor:'KODAK-STYLE 400' },
  { name:'Retro Film', cat:'Vintage Film', bg:'#f3e5cf', ink:'#5c4326', accent:'#b07a3f', pattern:'sprocket', decor:'RETRO FILM · 35MM' },
  { name:'Kawaii Bows', cat:'Kawaii', bg:'#ffeef6', bg2:'#ffd3e8', ink:'#9c3866', accent:'#ff6fae', pattern:'flowers', decor:'🎀 KAWAII 🎀' },
  { name:'Strawberry Milk', cat:'Kawaii', bg:'#fff0f3', ink:'#9c3866', accent:'#fb7185', pattern:'dots', decor:'🍓 STRAWBERRY 🍓' },
  { name:'Pure Minimal', cat:'Minimal', bg:'#ffffff', ink:'#17141a', accent:'#17141a', pattern:'lines', decor:'MINIMAL' },
  { name:'Soft Grey', cat:'Minimal', bg:'#ececf0', ink:'#3c3a44', accent:'#8a8698', pattern:'grid', decor:'STUDIO GREY' },
  { name:'Midnight Stars', cat:'Dark', bg:'#12121f', bg2:'#1e1e38', ink:'#e6e6ff', accent:'#a5b4fc', pattern:'stars', decor:'✦ MIDNIGHT ✦' },
  { name:'Charcoal Grid', cat:'Dark', bg:'#232028', ink:'#f2eef6', accent:'#cdb0ff', pattern:'grid', decor:'CHARCOAL' },
];
const FRAMES = TEMPLATES;
const BACKDROPS = [
  { name: 'White', color: '#f7f5f8' },
  { name: 'Grey', color: '#c9c6cf' },
  { name: 'Pink', color: '#ffd9e8' },
  { name: 'Sky', color: '#cfe6ff' },
  { name: 'Charcoal', color: '#3a3642' },
];
const FILTERS = [
  { name: 'Studio Bright', css: 'brightness(1.14) contrast(1.04) saturate(1.08)' },
  { name: 'Glow Skin', css: 'brightness(1.16) contrast(.96) saturate(1.12)', glow: true },
  { name: 'Natural', css: 'none' },
  { name: 'Vintage', css: 'sepia(.42) contrast(1.05) brightness(1.06) saturate(.85)' },
  { name: 'B&W', css: 'grayscale(1) contrast(1.14) brightness(1.05)' },
];
const POSES = ['✌ Peace', '🫰 Finger heart', '😉 Wink', '🫶 Cheek heart'];
const STICKERS = ['♥', '★', '✿', '☺', '♡', '✦', '☁', '♪'];
const STICKER_COLORS = ['#f45d97', '#f5a623', '#8a5fd6', '#ffb340', '#ff7d9c', '#a06cd5', '#7cc7ff', '#f45d97'];

const state = {
  mode: 'solo', layout: '4', frame: 0, filter: 0, backdrop: 2, poseGuide: true, activeShot: 0,
  shots: [], partnerShots: [], stickers: [], stream: null, busy: false,
  role: null, peer: null, conn: null, roomCode: '', partnerReady: false, customFrame: null, customFrameUrl: '',
  joinTimer: null, makingGif: false,
};

// In duo grid mode each person takes two shots, making one 2x2 paired strip.
const shotCount = () => {
  if (state.layout === '3' || state.layout === 'story') return 3;
  if (state.layout === 'polaroid') return 1;
  if (state.layout === 'grid') return state.mode === 'duo' ? 2 : 4;
  return 4;
};
const rowCount = () => (state.layout === 'grid' && state.mode !== 'duo' ? 2 : shotCount());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isDuo = () => state.mode === 'duo';
const isGuest = () => isDuo() && state.role === 'guest';
const stripComplete = () =>
  state.shots.filter(Boolean).length >= shotCount() &&
  (!isDuo() || state.partnerShots.filter(Boolean).length >= shotCount());

function setStatus(msg) { statusEl.textContent = msg; }

/* ---------- controls ---------- */
function refreshControlLocks() {
  const locked = isGuest();
  document.querySelectorAll('#layoutSeg button').forEach((b) => { b.disabled = locked; });
  document.querySelectorAll('#backdropSwatches .swatch').forEach((b) => { b.disabled = locked; });
  document.querySelectorAll('#templateGallery .template-card').forEach((b) => { b.disabled = locked; });
  document.querySelectorAll('#filterChips .chip').forEach((b) => { b.disabled = locked; });
}

function applyLayout(layout, reset = true) {
  state.layout = layout;
  document.querySelectorAll('#layoutSeg button').forEach((b) =>
    b.classList.toggle('active', b.dataset.layout === layout));
  if (reset) resetShots();
  renderDots();
}
function templateCss(t) {
  return t.bg2 ? `linear-gradient(165deg, ${t.bg}, ${t.bg2})` : t.bg;
}
function applyFrame(index) {
  state.frame = index;
  document.querySelectorAll('#templateGallery .template-card').forEach((s, j) =>
    s.classList.toggle('active', Number(s.dataset.index) === index));
  liveFrame.style.background = templateCss(TEMPLATES[index]);
  liveFrame.style.setProperty('--frame', TEMPLATES[index].bg);
  liveFrame.style.setProperty('--frame-ink', TEMPLATES[index].ink);
  $('liveDecor').textContent = TEMPLATES[index].decor || '';
  $('liveDecor').style.color = TEMPLATES[index].accent;
  drawStrip();
}
function applyBackdrop(index) {
  state.backdrop = index;
  document.querySelectorAll('#backdropSwatches .swatch').forEach((s, j) =>
    s.classList.toggle('active', j === index));
  liveFrame.style.setProperty('--backdrop', BACKDROPS[index].color);
  renderLiveFrame();
}
function applyFilter(index) {
  state.filter = index;
  document.querySelectorAll('#filterChips .chip').forEach((c, j) =>
    c.classList.toggle('active', j === index));
  video.style.filter = FILTERS[index].css === 'none' ? '' : FILTERS[index].css;
}
function currentSettings() {
  return { layout: state.layout, frame: state.frame, filter: state.filter, backdrop: state.backdrop };
}
function sendSettings(reset = false) {
  if (state.role === 'host') sendDuo({ type: 'settings', settings: currentSettings(), reset });
}

$('layoutSeg').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn || state.busy || isGuest()) return;
  applyLayout(btn.dataset.layout);
  sendSettings(true);
});

const backdropWrap = $('backdropSwatches');
BACKDROPS.forEach((bd, i) => {
  const b = document.createElement('button');
  b.className = 'swatch' + (i === state.backdrop ? ' active' : '');
  b.title = bd.name; b.setAttribute('aria-label', bd.name + ' backdrop');
  b.style.background = bd.color;
  b.onclick = () => { if (!isGuest()) { applyBackdrop(i); sendSettings(); } };
  backdropWrap.appendChild(b);
});

/* template gallery with canvas thumbnails */
function seededRand(seedText) {
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}
function drawPattern(g, W, H, t, scale = 1) {
  if (!t.pattern || t.pattern === 'none') return;
  const rand = seededRand(t.name);
  g.save();
  if (t.pattern === 'checker') {
    const size = 34 * scale;
    g.fillStyle = t.accent; g.globalAlpha = 0.16;
    for (let y = 0; y < H / size; y++)
      for (let x = 0; x < W / size; x++)
        if ((x + y) % 2 === 0) g.fillRect(x * size, y * size, size, size);
  } else if (t.pattern === 'grid') {
    g.strokeStyle = t.accent; g.globalAlpha = 0.22; g.lineWidth = 1.5 * scale;
    for (let x = 0; x <= W; x += 42 * scale) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 42 * scale) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  } else if (t.pattern === 'lines') {
    g.strokeStyle = t.accent; g.globalAlpha = 0.14; g.lineWidth = 7 * scale;
    for (let x = -H; x < W; x += 54 * scale) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); }
  } else if (t.pattern === 'sprocket') {
    g.fillStyle = t.ink; g.globalAlpha = 0.92;
    const hw = 17 * scale, hh = 25 * scale, step = 46 * scale;
    for (let y = 14 * scale; y < H - hh; y += step) {
      g.beginPath(); g.roundRect(7 * scale, y, hw, hh, 5 * scale); g.fill();
      g.beginPath(); g.roundRect(W - 7 * scale - hw, y, hw, hh, 5 * scale); g.fill();
    }
  } else if (t.pattern === 'confetti') {
    const colors = ['#f45d97', '#f5a623', '#4f9dde', '#2fb98a', '#8a5fd6'];
    for (let i = 0; i < 130; i++) {
      g.save();
      g.translate(rand() * W, rand() * H); g.rotate(rand() * Math.PI);
      g.fillStyle = colors[i % colors.length]; g.globalAlpha = 0.75;
      g.fillRect(-7 * scale, -2.5 * scale, 14 * scale, 5 * scale);
      g.restore();
    }
  } else {
    const glyph = { hearts: '♥', stars: '★', sparkles: '✦', flowers: '✿', dots: '●' }[t.pattern] || '✦';
    g.fillStyle = t.accent;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 46; i++) {
      g.globalAlpha = 0.14 + rand() * 0.3;
      g.font = `${Math.round((15 + rand() * 24) * scale)}px Inter, sans-serif`;
      g.fillText(glyph, rand() * W, rand() * H);
    }
  }
  g.restore();
}
function templateThumb(t) {
  const c = document.createElement('canvas'); c.width = 120; c.height = 220;
  const g = c.getContext('2d');
  if (t.bg2) {
    const grad = g.createLinearGradient(0, 0, 0, 220);
    grad.addColorStop(0, t.bg); grad.addColorStop(1, t.bg2);
    g.fillStyle = grad;
  } else g.fillStyle = t.bg;
  g.fillRect(0, 0, 120, 220);
  drawPattern(g, 120, 220, t, 0.42);
  g.fillStyle = 'rgba(255,255,255,.88)';
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.roundRect(14, 12 + i * 44, 92, 36, 5); g.fill();
  }
  g.fillStyle = t.ink; g.textAlign = 'center';
  g.font = '800 10px Archivo, Inter, sans-serif';
  g.fillText(t.decor || 'BOOTHA', 60, 204, 108);
  return c.toDataURL('image/png');
}
const galleryEl = $('templateGallery');
const catsEl = $('templateCats');
const categories = ['All', ...new Set(TEMPLATES.map((t) => t.cat))];
let activeCat = 'All';
function renderGallery() {
  galleryEl.innerHTML = '';
  TEMPLATES.forEach((t, i) => {
    if (activeCat !== 'All' && t.cat !== activeCat) return;
    const b = document.createElement('button');
    b.className = 'template-card' + (i === state.frame ? ' active' : '');
    b.dataset.index = i;
    b.disabled = isGuest();
    b.title = t.name + ' · ' + t.cat;
    b.innerHTML = `<img alt=""><span>${t.name}</span><small>${t.cat}</small>`;
    b.querySelector('img').src = templateThumb(t);
    b.onclick = () => { if (!isGuest()) { applyFrame(i); sendSettings(); } };
    galleryEl.appendChild(b);
  });
}
categories.forEach((cat) => {
  const b = document.createElement('button');
  b.className = 'cat-chip' + (cat === 'All' ? ' active' : '');
  b.textContent = cat;
  b.onclick = () => {
    activeCat = cat;
    catsEl.querySelectorAll('.cat-chip').forEach((c) => c.classList.toggle('active', c === b));
    renderGallery();
  };
  catsEl.appendChild(b);
});
renderGallery();

/* custom transparent frame overlay */
$('customFrameInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    state.customFrame = img; state.customFrameUrl = url;
    const overlay = $('customFrameOverlay');
    overlay.src = url; overlay.hidden = false;
    $('clearCustomFrameBtn').hidden = false;
    drawStrip();
    setStatus('Custom frame applied over your strip.');
    if (isDuo() && state.conn && state.conn.open && file.size < 1500000) {
      const reader = new FileReader();
      reader.onload = () => sendDuo({ type: 'customFrame', image: reader.result });
      reader.readAsDataURL(file);
    }
  } catch (_) {
    setStatus('That frame image could not be loaded. Use a transparent PNG.');
  }
});
$('clearCustomFrameBtn').onclick = () => {
  state.customFrame = null; state.customFrameUrl = '';
  $('customFrameOverlay').hidden = true;
  $('clearCustomFrameBtn').hidden = true;
  drawStrip();
  sendDuo({ type: 'customFrame', image: '' });
};

const chipWrap = $('filterChips');
FILTERS.forEach((f, i) => {
  const b = document.createElement('button');
  b.className = 'chip' + (i === 0 ? ' active' : '');
  b.textContent = f.name;
  b.onclick = () => { if (!isGuest()) { applyFilter(i); sendSettings(); } };
  chipWrap.appendChild(b);
});

const palette = $('stickerPalette');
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
    drawStrip(); sendDecorate();
  };
  palette.appendChild(b);
});
$('clearStickersBtn').onclick = () => { state.stickers = []; drawStrip(); sendDecorate(); };

let captionTimer = null;
$('captionInput').addEventListener('input', () => {
  $('liveCaption').textContent = $('captionInput').value.trim() || 'bootha moments';
  drawStrip();
  clearTimeout(captionTimer);
  captionTimer = setTimeout(sendDecorate, 350);
});
function sendDecorate() {
  if (isDuo() && state.conn && state.conn.open) {
    sendDuo({ type: 'decorate', caption: $('captionInput').value, stickers: state.stickers });
  }
}

$('poseToggle').addEventListener('change', (e) => { state.poseGuide = e.target.checked; renderLiveFrame(); });

/* ---------- mode + duo room UI ---------- */
function setMode(mode) {
  if (mode === 'solo' && state.role) leaveDuo(false);
  state.mode = mode;
  document.querySelectorAll('#modeSeg button').forEach((b) =>
    b.classList.toggle('active', b.dataset.mode === mode));
  $('duoBox').hidden = mode !== 'duo';
  $('modeNote').textContent = mode === 'duo'
    ? 'Two phones, one strip. The host picks the look and starts the countdown.'
    : 'Just you and the camera.';
  resetShots(); renderDots(); refreshControlLocks(); updateShootButton();
  if (mode === 'duo') setStatus('Start your camera, then create a room or join with a code.');
}

$('modeSeg').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn || state.busy || btn.dataset.mode === state.mode) return;
  setMode(btn.dataset.mode);
});

function setDuoPill(text, kind = '') {
  const pill = $('duoPill');
  pill.textContent = text;
  pill.className = 'duo-pill' + (kind ? ' ' + kind : '');
}
function updateShootButton() {
  if (state.busy) return;
  if (!isDuo()) {
    shootBtn.textContent = '● Snap strip';
    shootBtn.disabled = !state.stream;
  } else if (state.role === 'guest') {
    shootBtn.textContent = state.conn && state.conn.open ? 'Host starts the strip' : 'Join a room first';
    shootBtn.disabled = true;
  } else if (state.role === 'host') {
    shootBtn.textContent = '● Snap duo strip';
    shootBtn.disabled = !(state.stream && state.conn && state.conn.open && state.partnerReady);
  } else {
    shootBtn.textContent = 'Create or join a room';
    shootBtn.disabled = true;
  }
}

function roomPeerId(code) { return 'bootha-jexk-' + code.toLowerCase(); }
function makeRoomCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}
function peerUnavailable() {
  setDuoPill('Unavailable');
  setStatus('Duo mode could not load its connection helper. Check your connection and refresh, or keep shooting solo.');
}

function cleanupPeer() {
  clearTimeout(state.joinTimer);
  if (state.conn) { try { state.conn.close(); } catch (_) {} }
  if (state.peer) { try { state.peer.destroy(); } catch (_) {} }
  state.conn = null; state.peer = null; state.partnerReady = false;
}

$('createRoomBtn').onclick = () => {
  if (typeof Peer === 'undefined') return peerUnavailable();
  cleanupPeer();
  state.role = 'host';
  state.roomCode = makeRoomCode();
  setDuoPill('Opening room…', 'waiting');
  $('duoCopy').textContent = 'Opening your room…';
  const peer = new Peer(roomPeerId(state.roomCode));
  state.peer = peer;
  peer.on('open', () => {
    $('roomCodeText').textContent = state.roomCode;
    $('roomShare').hidden = false;
    $('leaveRoomBtn').hidden = false;
    setDuoPill('Waiting for partner', 'waiting');
    $('duoCopy').textContent = 'Share the code or invite link. Your partner joins from their own phone.';
    setStatus(state.stream ? 'Room is open. Waiting for your partner to join.' : 'Room is open. Start your camera while your partner joins.');
    updateShootButton();
  });
  peer.on('connection', (conn) => {
    if (state.conn && state.conn.open) { conn.close(); return; }
    setupConnection(conn);
  });
  peer.on('error', (err) => {
    if (err.type === 'unavailable-id') {
      // Extremely unlikely code collision: mint a fresh code and retry once.
      state.roomCode = makeRoomCode();
      $('createRoomBtn').click();
      return;
    }
    setDuoPill('Connection problem');
    setStatus('The room could not open. Check your connection and try creating it again.');
  });
};

$('joinRoomBtn').onclick = () => joinRoom($('roomCodeInput').value);
$('roomCodeInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinRoom(e.target.value);
});

function joinRoom(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    setDuoPill('Check the code');
    setStatus('That room code does not look right — it should be 6 letters or numbers.');
    return;
  }
  if (typeof Peer === 'undefined') return peerUnavailable();
  cleanupPeer();
  state.role = 'guest';
  state.roomCode = code;
  setDuoPill('Joining…', 'waiting');
  $('duoCopy').textContent = 'Connecting to your partner…';
  const peer = new Peer();
  state.peer = peer;
  peer.on('open', () => {
    const conn = peer.connect(roomPeerId(code), { reliable: true });
    setupConnection(conn);
    clearTimeout(state.joinTimer);
    state.joinTimer = setTimeout(() => {
      if (!conn.open) {
        setDuoPill('Room not found');
        $('duoCopy').textContent = 'No room answered that code. Check it with your partner and try again.';
        setStatus('Room not found. The code may be wrong, or your partner closed the room.');
        state.role = null; cleanupPeer(); refreshControlLocks(); updateShootButton();
      }
    }, 12000);
  });
  peer.on('error', (err) => {
    clearTimeout(state.joinTimer);
    if (err.type === 'peer-unavailable') {
      setDuoPill('Room not found');
      $('duoCopy').textContent = 'No room answered that code. Check it with your partner and try again.';
      setStatus('Room not found. The code may be wrong, or your partner closed the room.');
    } else {
      setDuoPill('Connection problem');
      setStatus('Could not connect to the room. Check your connection and try again.');
    }
    state.role = null; cleanupPeer(); refreshControlLocks(); updateShootButton();
  });
}

function setupConnection(conn) {
  state.conn = conn;
  conn.on('open', () => {
    clearTimeout(state.joinTimer);
    setDuoPill('Partner connected', 'online');
    $('leaveRoomBtn').hidden = false;
    $('duoCopy').textContent = state.role === 'host'
      ? 'Partner connected. Pick the layout, frame and filter, then snap the duo strip.'
      : 'Connected. Your host picks the look and starts the countdown — get ready to pose.';
    setStatus(state.stream ? 'Partner connected. Cameras ready when both sides are on.' : 'Partner connected. Start your camera to get ready.');
    sendDuo({ type: 'hello', role: state.role, ready: !!state.stream });
    if (state.role === 'host') sendSettings();
    refreshControlLocks(); updateShootButton();
  });
  conn.on('data', handleDuoMessage);
  conn.on('close', () => {
    if (!state.role || state.conn !== conn) return;
    state.partnerReady = false;
    setDuoPill('Partner left');
    $('duoCopy').textContent = 'Your partner disconnected. Your finished strip stays here; create or join a room to shoot again.';
    setStatus('Partner disconnected. You can keep this strip, or leave duo mode and shoot solo.');
    updateShootButton();
  });
  conn.on('error', () => {
    setDuoPill('Connection problem');
    setStatus('The duo connection hit a problem. Try leaving and rejoining the room.');
  });
}

function sendDuo(message) {
  if (state.conn && state.conn.open) {
    try { state.conn.send(message); } catch (_) {}
  }
}

async function handleDuoMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'hello' || msg.type === 'ready') {
    state.partnerReady = !!msg.ready;
    if (state.partnerReady) setStatus(state.stream ? 'Both cameras are ready. Host can snap the duo strip.' : 'Partner camera is ready. Start yours to begin.');
    updateShootButton();
  } else if (msg.type === 'settings' && state.role === 'guest' && msg.settings) {
    applyLayout(msg.settings.layout, !!msg.reset);
    applyFrame(msg.settings.frame);
    applyFilter(msg.settings.filter);
    if (typeof msg.settings.backdrop === 'number') applyBackdrop(msg.settings.backdrop);
  } else if (msg.type === 'start' && state.role === 'guest' && !state.busy) {
    if (msg.settings) {
      applyLayout(msg.settings.layout, false);
      applyFrame(msg.settings.frame);
      applyFilter(msg.settings.filter);
      if (typeof msg.settings.backdrop === 'number') applyBackdrop(msg.settings.backdrop);
    }
    if (!state.stream) {
      setStatus('Your host started, but your camera is off. Start it and ask them to retake.');
      sendDuo({ type: 'ready', ready: false });
      return;
    }
    await runCaptureSequence();
  } else if (msg.type === 'shot') {
    try {
      const img = await loadImage(msg.image);
      const c = document.createElement('canvas'); c.width = 960; c.height = 720;
      c.getContext('2d').drawImage(img, 0, 0, 960, 720);
      state.partnerShots[msg.index] = c;
      renderThumbs(); drawStrip();
    } catch (_) {}
   } else if (msg.type === 'customFrame') {
    if (msg.image) {
      try {
        state.customFrame = await loadImage(msg.image);
        state.customFrameUrl = msg.image;
        const overlay = $('customFrameOverlay');
        overlay.src = msg.image; overlay.hidden = false;
        $('clearCustomFrameBtn').hidden = false;
      } catch (_) {}
    } else {
      state.customFrame = null; state.customFrameUrl = '';
      $('customFrameOverlay').hidden = true;
      $('clearCustomFrameBtn').hidden = true;
    }
    drawStrip();
  } else if (msg.type === 'decorate') {
    if (typeof msg.caption === 'string') { $('captionInput').value = msg.caption.slice(0, 32); $('liveCaption').textContent = $('captionInput').value.trim() || 'bootha moments'; }
    if (Array.isArray(msg.stickers)) state.stickers = msg.stickers.slice(0, 40);
    drawStrip();
  } else if (msg.type === 'retake') {
    resetShots(); renderDots();
    setStatus('Fresh start — host can snap the duo strip again.');
  }
}

function leaveDuo(announce = true) {
  state.role = null;
  cleanupPeer();
  state.roomCode = '';
  $('roomShare').hidden = true;
  $('leaveRoomBtn').hidden = true;
  setDuoPill('Not connected');
  $('duoCopy').textContent = 'Create a room and share the code, or join your partner\'s room.';
  if (announce) setStatus('Left duo mode. Solo shooting and uploads are ready.');
  refreshControlLocks(); updateShootButton();
}
$('leaveRoomBtn').onclick = () => { leaveDuo(); if (state.mode === 'duo') setMode('solo'); };

$('copyRoomBtn').onclick = async () => {
  const link = `${location.origin}${location.pathname}?room=${state.roomCode}`;
  try {
    await navigator.clipboard.writeText(link);
    setStatus('Invite link copied. Send it to your partner.');
  } catch (_) {
    setStatus('Copy this invite link: ' + link);
  }
};

/* ---------- camera ---------- */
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
    liveFrame.classList.add('live'); renderLiveFrame();
    startCamBtn.textContent = 'Camera on ✓';
    setStatus(isDuo()
      ? (state.conn && state.conn.open ? 'Camera on. Waiting for both sides to be ready.' : 'Camera on. Create a room or join with a code.')
      : 'Looking good. Hit “Snap strip” when you are ready.');
    sendDuo({ type: 'ready', ready: true });
    updateShootButton();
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

function finishShot(c) {
  const g = c.getContext('2d');
  const w = c.width, h = c.height;
  if (FILTERS[state.filter].glow) {
    const copy = document.createElement('canvas'); copy.width = w; copy.height = h;
    copy.getContext('2d').drawImage(c, 0, 0);
    g.save();
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = 0.32;
    g.filter = 'blur(16px) brightness(1.12)';
    g.drawImage(copy, 0, 0);
    g.restore();
  }
  // Studio backdrop wash: colour gathers at the edges, subject stays clear.
  const bd = BACKDROPS[state.backdrop].color;
  const wash = g.createRadialGradient(w/2, h/2, Math.min(w,h)*0.34, w/2, h/2, Math.max(w,h)*0.72);
  wash.addColorStop(0, 'rgba(255,255,255,0)');
  wash.addColorStop(1, bd + '99');
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = wash; g.fillRect(0,0,w,h); g.restore();
  const vig = g.createRadialGradient(w/2, h/2, Math.min(w,h)*0.42, w/2, h/2, Math.max(w,h)*0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(20,12,28,.20)');
  g.fillStyle = vig; g.fillRect(0,0,w,h);
  return c;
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
  g.setTransform(1,0,0,1,0,0); g.filter = 'none';
  return finishShot(c);
}

function shotForPartner(shot) {
  const c = document.createElement('canvas'); c.width = 720; c.height = 540;
  c.getContext('2d').drawImage(shot, 0, 0, 720, 540);
  return c.toDataURL('image/jpeg', 0.82);
}

async function runCaptureSequence() {
  if (state.busy || !state.stream) return;
  state.busy = true; shootBtn.disabled = true;
  resetShots();
  const total = shotCount();
  for (let i = 0; i < total; i++) {
    state.activeShot = i; renderLiveFrame();
    for (const n of [3, 2, 1]) {
      countdownEl.hidden = false;
      countdownEl.textContent = n;
      countdownEl.classList.remove('pop'); void countdownEl.offsetWidth;
      countdownEl.classList.add('pop');
      await sleep(750);
    }
    countdownEl.hidden = true;
    flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
    const shot = captureFrame();
    state.shots[i] = shot;
    if (isDuo()) sendDuo({ type: 'shot', index: i, image: shotForPartner(shot) });
    renderDots(i + 1); renderThumbs(); drawStrip();
    setStatus(`Shot ${i + 1} of ${total} — ${i + 1 === total ? 'that is a wrap!' : 'next pose!'}`);
    if (i < total - 1) await sleep(650);
  }
  state.busy = false; state.activeShot = total - 1; renderLiveFrame();
  updateShootButton();
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

shootBtn.onclick = async () => {
  if (state.busy || !state.stream) return;
  if (isDuo()) {
    if (state.role !== 'host' || !state.conn || !state.conn.open || !state.partnerReady) return;
    sendSettings();
    sendDuo({ type: 'start', settings: currentSettings() });
    setStatus('Countdown starting on both phones…');
    await sleep(450); // let the guest start its countdown in step
  }
  await runCaptureSequence();
};

/* ---------- upload fallback (solo) ---------- */
$('uploadInput').addEventListener('change', async (e) => {
  const files = [...e.target.files].slice(0, shotCount());
  e.target.value = '';
  if (!files.length) return;
  if (isDuo()) {
    setStatus('Uploads are for solo mode. In duo mode both sides use their cameras.');
    return;
  }
  resetShots();
  for (const file of files) {
    const img = await loadImage(URL.createObjectURL(file));
    const c = document.createElement('canvas'); c.width = 960; c.height = 720;
    const g = c.getContext('2d');
    const scale = Math.max(960 / img.width, 720 / img.height);
    g.filter = FILTERS[state.filter].css;
    g.drawImage(img, (960 - img.width * scale) / 2, (720 - img.height * scale) / 2, img.width * scale, img.height * scale);
    state.shots.push(finishShot(c));
  }
  while (state.shots.length < shotCount()) state.shots.push(state.shots[state.shots.length - 1]);
  renderDots(shotCount()); renderThumbs(); drawStrip();
  setStatus('Photos loaded. Decorate your strip below, then download it.');
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
const loadImage = (src) => new Promise((res, rej) => {
  const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = src;
});

/* ---------- strip rendering ---------- */
function resetShots() {
  state.shots = []; state.partnerShots = []; state.stickers = [];
  renderThumbs(); drawStrip();
}
function renderThumbs() { renderLiveFrame(); }

function renderLiveFrame() {
  const duo = isDuo();
  liveFrame.className = 'live-frame layout-' + state.layout + (duo ? ' duo' : '') + (state.stream ? ' live' : '');
  const cols = duo || state.layout === 'grid' ? 2 : 1;
  const rows = rowCount();
  slotsEl.className = 'slots cols-' + cols;
  const hostShots = state.role === 'guest' ? state.partnerShots : state.shots;
  const guestShots = state.role === 'guest' ? state.shots : state.partnerShots;
  const localCol = duo ? (state.role === 'guest' ? 1 : 0) : 0;
  const activeRow = Math.min(state.activeShot, rows - 1);
  slotsEl.innerHTML = '';
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      let shot = null;
      if (duo) shot = col === 0 ? hostShots[row] : guestShots[row];
      else shot = state.shots[state.layout === 'grid' ? row * 2 + col : row];
      const isLocalActive = row === activeRow && col === localCol && !shot;
      if (row === activeRow && (duo || !shot)) slot.classList.add('active');
      if (shot) {
        const img = document.createElement('img');
        img.src = shot.toDataURL('image/jpeg', 0.82);
        img.alt = duo ? (col === localCol ? 'Your shot' : 'Partner shot') : 'Captured shot';
        slot.appendChild(img);
      } else if (isLocalActive && state.stream) {
        slot.appendChild(video);
        if (state.poseGuide) {
          const pose = document.createElement('span');
          pose.className = 'pose';
          pose.textContent = POSES[row % POSES.length];
          slot.appendChild(pose);
        }
      } else {
        const empty = document.createElement('div');
        empty.className = 'slot-empty';
        const who = duo && col !== localCol ? 'partner' : 'pose ' + (row + 1);
        empty.innerHTML = '<b>' + (row + 1) + '</b><span>' + (isLocalActive ? 'start camera' : who) + '</span>';
        slot.appendChild(empty);
      }
      slotsEl.appendChild(slot);
    }
  }
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  $('liveDate').textContent = date + ' · Bootha Studio';
  $('liveCaption').textContent = $('captionInput').value.trim() || 'bootha moments';
}

function roundedClip(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath(); g.clip();
}

function drawCover(g, shot, x, y, w, h) {
  const scale = Math.max(w / shot.width, h / shot.height);
  const dw = shot.width * scale, dh = shot.height * scale;
  g.drawImage(shot, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawStrip(target = canvas, activeRow = -1) {
  const g = target.getContext('2d');
  const has = state.shots.some(Boolean) || state.partnerShots.some(Boolean);
  if (target === canvas) {
    canvas.classList.toggle('show', has);
    $('stripPlaceholder').style.display = has ? 'none' : '';
    $('downloadBtn').disabled = !stripComplete();
    $('downloadGifBtn').disabled = !stripComplete() || state.makingGif;
    renderLiveFrame();
  }
  if (!has) return;

  const frame = FRAMES[state.frame];
  const duo = isDuo();
  const layout = state.layout;
  const grid = layout === 'grid';
  const rows = rowCount();
  const cols = duo || grid ? 2 : 1;
  let W, H, pad, gap, photoW, photoH, footerH, headerH = 0;
  if (layout === 'story') {
    W = 720; H = 1280; pad = 40; gap = 18; headerH = 84; footerH = 118;
    photoW = (W - pad * 2 - (cols - 1) * gap) / cols;
    photoH = duo ? photoW : Math.round(photoW / 1.92);
  } else if (layout === 'polaroid') {
    pad = 38; gap = 22; footerH = 230;
    photoW = duo ? 470 : 640; photoH = photoW;
    W = pad * 2 + cols * photoW + (cols - 1) * gap;
    H = pad + photoH + footerH;
  } else {
    pad = 38; gap = duo ? 20 : 18; footerH = 138;
    photoW = duo ? 430 : (grid ? 470 : 560);
    photoH = Math.round(photoW * 0.75);
    W = pad * 2 + cols * photoW + (cols - 1) * gap;
    H = pad + rows * photoH + (rows - 1) * gap + footerH;
  }
  target.width = W; target.height = H;

  if (frame.bg2) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, frame.bg); grad.addColorStop(1, frame.bg2);
    g.fillStyle = grad;
  } else g.fillStyle = frame.bg;
  g.fillRect(0, 0, W, H);
  drawPattern(g, W, H, frame, Math.max(0.7, W / 720));
  if (headerH) {
    g.fillStyle = frame.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 34px Archivo, Inter, sans-serif';
    g.fillText('B O O T H A   S T U D I O', W / 2, headerH / 2 + 8);
  }

  const hostShots = state.role === 'guest' ? state.partnerShots : state.shots;
  const guestShots = state.role === 'guest' ? state.shots : state.partnerShots;
  const cellShot = (row, col) => {
    if (duo) return col === 0 ? hostShots[row] : guestShots[row];
    return state.shots[grid ? row * 2 + col : row];
  };

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = pad + col * (photoW + gap);
      const y = headerH + pad * (headerH ? 0.4 : 1) + row * (photoH + gap);
      const shot = cellShot(row, col);
      g.save(); roundedClip(g, x, y, photoW, photoH, 10);
      if (shot) {
        drawCover(g, shot, x, y, photoW, photoH);
      } else {
        g.fillStyle = BACKDROPS[state.backdrop].color; g.fillRect(x, y, photoW, photoH);
        g.fillStyle = frame.ink; g.globalAlpha = 0.5;
        g.font = '700 32px Archivo, Inter, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('waiting…', x + photoW / 2, y + photoH / 2);
        g.globalAlpha = 1;
      }
      if (activeRow >= 0 && row !== activeRow) {
        g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(x, y, photoW, photoH);
      }
      g.restore();
      if (activeRow === row) {
        g.save();
        g.strokeStyle = frame.accent; g.lineWidth = 9;
        g.beginPath(); g.roundRect(x - 5, y - 5, photoW + 10, photoH + 10, 14); g.stroke();
        g.restore();
      }
    }
  }

  const fy = H - footerH;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = frame.ink;
  g.font = '800 ' + (layout === 'polaroid' ? 58 : 46) + 'px Archivo, Inter, sans-serif';
  const caption = ($('captionInput').value || '').trim() || 'bootha moments';
  g.fillText(caption, W / 2, fy + (layout === 'polaroid' ? 96 : 62), W - pad * 2);
  g.font = '700 25px Inter, sans-serif';
  g.globalAlpha = 0.62;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  g.fillText((date + ' · ' + (frame.decor || 'Bootha Studio')).toUpperCase(), W / 2, fy + (layout === 'polaroid' ? 150 : 108), W - pad * 2);
  g.globalAlpha = 1;

  state.stickers.forEach((s) => {
    g.save();
    g.translate(s.x * W, s.y * H); g.rotate(s.rot);
    g.font = `${Math.round(s.size * W)}px Inter, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 10;
    g.fillStyle = s.color;
    g.fillText(s.glyph, 0, 0);
    g.restore();
  });

  if (state.customFrame) g.drawImage(state.customFrame, 0, 0, W, H);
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
canvas.addEventListener('pointerup', () => { if (dragging) sendDecorate(); dragging = null; });

$('retakeBtn').onclick = () => {
  resetShots(); renderDots();
  if (isDuo()) sendDuo({ type: 'retake' });
  setStatus(state.stream ? 'Fresh start — hit “Snap strip” when ready.' : 'Start the camera or upload photos to begin.');
  $('booth').scrollIntoView({ behavior: 'smooth' });
};

$('downloadBtn').onclick = () => {
  const a = document.createElement('a');
  a.download = isDuo() ? 'bootha-duo-strip.png' : 'bootha-strip.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
};

/* ---------- animated GIF ---------- */
async function generateGifBlob() {
  if (!stripComplete()) throw new Error('Strip is not complete');
  const rows = rowCount();
  const frames = [];
  for (let active = 0; active < rows; active++) {
    const full = document.createElement('canvas');
    drawStrip(full, active);
    const targetW = isDuo() ? 420 : 360;
    const scale = targetW / full.width;
    const small = document.createElement('canvas');
    small.width = targetW;
    small.height = Math.round(full.height * scale);
    const g = small.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(full, 0, 0, small.width, small.height);
    frames.push(g.getImageData(0, 0, small.width, small.height));
    await sleep(0); // keep the page responsive between frames
  }
  return BoothaGif.encodeGif(frames, 520);
}

$('downloadGifBtn').onclick = async () => {
  if (state.makingGif || !stripComplete()) return;
  state.makingGif = true;
  const btn = $('downloadGifBtn');
  btn.disabled = true; btn.textContent = 'Making GIF…';
  try {
    const blob = await generateGifBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = isDuo() ? 'bootha-duo-strip.gif' : 'bootha-strip.gif';
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setStatus('GIF saved — your strip now loops frame by frame.');
  } catch (err) {
    setStatus('The GIF could not be made on this device. The PNG download still works.');
  } finally {
    state.makingGif = false;
    btn.textContent = 'Download GIF';
    drawStrip();
  }
};

applyFrame(0);
applyBackdrop(state.backdrop);
renderDots();
refreshControlLocks();
updateShootButton();
renderLiveFrame();

/* invite link: ?room=CODE opens duo mode with the code filled in */
const params = new URLSearchParams(location.search);
const inviteCode = (params.get('room') || '').trim().toUpperCase();
if (inviteCode && !params.has('demo')) {
  setMode('duo');
  $('roomCodeInput').value = inviteCode;
  setStatus('You were invited to a duo room. Start your camera, then tap Join.');
  $('booth').scrollIntoView({ behavior: 'smooth' });
}

/* demo modes (?demo=1 solo, ?demo=duo paired) for previews/screenshots */
if (params.has('demo')) {
  const makeScenes = (scenes) => scenes.map(([a, b, glyph]) => {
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
  state.shots = makeScenes([
    ['#ffd9e8', '#ff8fb8', '☺'], ['#d8ecff', '#6db3f2', '★'],
    ['#d9f7e8', '#4fc79a', '✿'], ['#eadcff', '#a06cd5', '♥'],
  ]);
  if (params.get('demo') === 'duo') {
    state.mode = 'duo'; state.role = 'host'; state.roomCode = 'DEMO42';
    state.partnerReady = true;
    state.partnerShots = makeScenes([
      ['#fff3cf', '#f5b84c', '♡'], ['#eadcff', '#8a5fd6', '☺'],
      ['#ffd9e8', '#f45d97', '♪'], ['#d8ecff', '#4f9dde', '✦'],
    ]);
    document.querySelectorAll('#modeSeg button').forEach((b) =>
      b.classList.toggle('active', b.dataset.mode === 'duo'));
    $('duoBox').hidden = false;
    $('modeNote').textContent = 'Two phones, one strip. The host picks the look and starts the countdown.';
    $('roomCodeText').textContent = 'DEMO42';
    $('roomShare').hidden = false;
    $('leaveRoomBtn').hidden = false;
    setDuoPill('Partner connected', 'online');
    $('duoCopy').textContent = 'Partner connected. Pick the layout, frame and filter, then snap the duo strip.';
    $('captionInput').value = 'miles apart, same strip ♡';
    setStatus('Both cameras are ready. Host can snap the duo strip.');
  }
  state.stickers = [
    { glyph: '♥', color: '#f45d97', x: 0.85, y: 0.06, size: 0.11, rot: 0.2 },
    { glyph: '★', color: '#f5a623', x: 0.13, y: 0.47, size: 0.1, rot: -0.25 },
    { glyph: '✿', color: '#8a5fd6', x: 0.87, y: 0.78, size: 0.11, rot: 0.15 },
  ];
  renderDots(shotCount()); renderThumbs(); refreshControlLocks(); updateShootButton();
  document.fonts.ready.then(() => drawStrip());
  drawStrip();
  if (params.has('gif')) {
    document.fonts.ready.then(async () => {
      window.__boothaGifBlob = await generateGifBlob();
      window.__boothaGifReady = true;
    });
  }
}

window.BoothaTest = { state, drawStrip, generateGifBlob, stripComplete };
