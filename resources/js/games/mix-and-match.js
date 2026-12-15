import { escapeHtml, readGameConfig, recordPlay, watchForNewSettings } from './kiosk';

const CONFIG = readGameConfig();
const CARDS = CONFIG.assetUrl + '/cards';
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const fmt = n => Math.round(n).toLocaleString('en-US');
const shuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];

/* ---------- Kiosk round (promo campaign: one timed round per guest, no levels) ----------
   Time, pairs, points and texts are set in config/games.php. */
const KIOSK = CONFIG.settings;
// One pair = a character from the Character Book + the real candy in their colour (public/games/mandm/cards).
// Purple has no candy of her own, so she appears on the start screen only.
const PAIRS = [
  { id:'red', name:'Red', color:'#d60000' },
  { id:'orange', name:'Orange', color:'#ff6600' },
  { id:'yellow', name:'Yellow', color:'#ffd100' },
  { id:'green', name:'Green', color:'#00a533' },
  { id:'blue', name:'Blue', color:'#0e74e1' },
  { id:'brown', name:'Brown', color:'#7c4e2d' },
];

/* =========================================================
   Sound (Web Audio, nothing to download)
   ========================================================= */
const Sound = (() => {
  let ac = null, master, sfxBus, musicBus, noiseBuf;
  let sfxOn = true, musicOn = true, nextT = 0, step = 0;
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  function init(){
    if (ac){ if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .2;
    master = ac.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = sfxOn ? 1 : 0; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = musicOn ? .5 : 0; musicBus.connect(master);
    const dl = ac.createDelay(); dl.delayTime.value = .3;
    const fb = ac.createGain(); fb.gain.value = .3;
    const wet = ac.createGain(); wet.gain.value = .22;
    musicBus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextT = ac.currentTime + .15;
    setInterval(scheduler, 30);
  }
  function tone({ f = 440, to = 0, d = .15, type = 'sine', v = .2, a = .005, delay = 0, at = null, bus = null, lp = 0 }){
    if (!ac) return;
    const t = at != null ? at : ac.currentTime + delay;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = ac.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    let n = o;
    if (lp){ const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
    n.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + d + .05);
  }
  function noise({ d = .2, v = .2, type = 'bandpass', f = 1000, to = 0, q = 1, delay = 0, at = null, bus = null }){
    if (!ac) return;
    const t = at != null ? at : ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * .5); s.stop(t + d + .05);
  }
  // background music: a relaxed F–Dm–Bb–C loop
  const PROG = [[41,[57,60,65]],[38,[57,62,65]],[34,[58,62,65]],[36,[55,60,64]]];
  const ARP = [0,1,2,1,2,1,0,1];
  const EIGHTH = 60 / 96 / 2;
  function scheduler(){
    if (!ac) return;
    while (nextT < ac.currentTime + .2){ if (musicOn) playStep(step, nextT); nextT += EIGHTH; step++; }
  }
  function playStep(s, t){
    const bar = Math.floor(s / 8) % 4, i = s % 8;
    const [bass, ch] = PROG[bar], B = musicBus;
    if (i === 0 || i === 4) tone({ f:mf(bass), d:.55, v:.2, at:t, bus:B, a:.01 });
    if (i === 0) ch.forEach(n => tone({ f:mf(n), d:EIGHTH * 8, type:'triangle', v:.03, a:.3, at:t, bus:B }));
    tone({ f:mf(ch[ARP[i]] + 12), d:.3, v:.05, at:t, bus:B });
    if (i % 2 === 1) noise({ d:.035, v:.03, type:'highpass', f:7500, at:t, bus:B });
  }
  return {
    init,
    get sfx(){ return sfxOn; }, get music(){ return musicOn; },
    setSfx(on){ sfxOn = on; if (ac) sfxBus.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .02); },
    setMusic(on){ musicOn = on; if (ac) musicBus.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .05); },
    suspend(){ if (ac && ac.state === 'running') ac.suspend(); },
    resume(){ if (ac && ac.state === 'suspended') ac.resume(); },
    click(){ tone({ f:660, to:760, d:.06, v:.09, type:'triangle' }); },
    flip(){ noise({ d:.1, v:.13, f:900, to:3400, q:1.1 }); tone({ f:520, to:760, d:.07, v:.04, type:'triangle' }); },
    match(streak){ const b = 72 + Math.min(streak - 1, 5) * 2;
      [0, 4, 7, 12].forEach((s, i) => tone({ f:mf(b + s), d:.32, v:.09, type:'triangle', delay:i * .06 })); },
    miss(){ tone({ f:330, to:250, d:.16, v:.08, type:'triangle' }); tone({ f:250, to:190, d:.2, v:.07, type:'triangle', delay:.12 }); },
    deal(){ for (let i = 0; i < 6; i++) tone({ f:mf(72 + [0,2,4,7,9,12][i]), d:.12, v:.05, delay:i * .06 }); },
    go(){ tone({ f:mf(84), d:.25, v:.1, type:'triangle' }); tone({ f:mf(91), d:.3, v:.08, type:'triangle', delay:.08 }); },
    win(){ [[72,0],[76,.12],[79,.24],[84,.36],[79,.54],[84,.66]].forEach(([n, t]) => {
      tone({ f:mf(n), d:.4, v:.13, type:'triangle', delay:t }); tone({ f:mf(n - 12), d:.4, v:.07, delay:t }); }); },
    lose(){ [67,65,63,60].forEach((n, i) => tone({ f:mf(n), to:mf(n) * .97, d:.45, v:.12, type:'triangle', delay:i * .22 })); },
    tick(urgent){ tone({ f:urgent ? 1650 : 1250, to:urgent ? 1400 : 1050, d:.06, v:urgent ? .12 : .07, type:'square', lp:3200 }); noise({ d:.03, v:urgent ? .08 : .05, type:'highpass', f:4500 }); },
    timeUp(){ [0,.16,.32].forEach(t => tone({ f:mf(81), to:mf(79), d:.13, v:.12, type:'square', lp:2400, delay:t }));
      tone({ f:mf(69), to:mf(57), d:.7, v:.14, type:'sawtooth', lp:1800, delay:.5 }); },
  };
})();

/* ---------- Saved settings + today's best ---------- */
const SAVE_KEY = 'mmMixMatch_v1';
const Save = {
  data: { sfx:true, music:true, hs:0, hsDay:'' },
  load(){ try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d) Object.assign(this.data, d); } catch (e) {} },
  store(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) {} },
};
function todayKey(){ const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
// Saves the round in Laravel and resolves to today's high score across every kiosk.
// Offline, it falls back to today's high score on this kiosk.
async function recordRound(won){
  const d = Save.data, day = todayKey();
  if (d.hsDay !== day){ d.hsDay = day; d.hs = 0; }
  const localNewBest = G.score > (d.hs || 0);
  if (localNewBest) d.hs = G.score;
  Save.store();
  const saved = await recordPlay(CONFIG, {
    score: Math.round(G.score), won, duration_seconds: Math.round(G.used),
    stats: { pairs: G.pairs, total_pairs: G.total, misses: G.misses, flips: G.flips, time_bonus: G.bonus },
  });
  return saved || { todayBest: d.hs, isNewBest: localNewBest };
}

/* ---------- Icons ---------- */
const line = (d, w = 2.4) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON_SFX = line('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path class="wave" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="slash" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>');
const ICON_MUSIC = line('<path d="M9 17V5.5l10-2V15"/><circle cx="6.5" cy="17.5" r="2.6" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.6" fill="currentColor"/><path class="slash" d="M3 3l18 18"/>');
const ICON_MENU = line('<path d="M4 7h16M4 12h16M4 17h16"/>', 2.8);

/* =========================================================
   Game
   ========================================================= */
const G = { state:'idle', round:0, tiles:[], open:[], pairs:0, total:6, score:0, shown:0, streak:0, flips:0, misses:0,
  timeLeft:0, used:0, bonus:0, paused:false, shownSec:-1 };
const grid = $('grid');
const faceHTML = (p, kind) => `<span class="face front ${kind}" style="--c:${p.color}"><img src="${CARDS}/${p.id}${kind === 'candy' ? '-candy' : ''}.webp" alt=""></span>`;
const later = ms => new Promise(r => setTimeout(r, ms));

function buildBoard(){
  const n = Math.max(2, Math.min(PAIRS.length, KIOSK.pairs | 0));
  const deck = shuffle(shuffle(PAIRS.slice()).slice(0, n).flatMap(p => [{ pair:p, kind:'char' }, { pair:p, kind:'candy' }]));
  grid.innerHTML = deck.map((c, i) =>
    `<button class="tile" data-i="${i}"><span class="inner"><span class="face back"></span>${faceHTML(c.pair, c.kind)}</span></button>`).join('');
  G.tiles = deck.map((c, i) => ({ ...c, i, up:false, done:false, el:grid.children[i] }));
  G.tiles.forEach(t => label(t));
  G.total = n;
  grid.classList.remove('gone');
}
// Try 2, 3, 4 and 6 columns and keep whichever gives the biggest cards (3 x 4 on a portrait kiosk, 6 x 2 in landscape).
function layoutGrid(){
  const mid = grid.parentElement, W = mid.clientWidth, H = mid.clientHeight, rem = remPx();
  if (!W || !H) return;
  const n = G.tiles.length || 12, gap = Math.max(.55 * rem, Math.min(W, H) * .018);
  let best = null;
  for (const cols of [2, 3, 4, 6]){
    const rows = Math.ceil(n / cols);
    const cw = Math.min((W - 2 * rem - (cols - 1) * gap) / cols, (H - 2 * rem - (rows - 1) * gap) / rows / 1.25);
    if (!best || cw > best.cw + .5) best = { cols, cw };
  }
  grid.style.setProperty('--cols', best.cols);
  grid.style.setProperty('--cw', Math.floor(best.cw) + 'px');
  grid.style.setProperty('--gap', gap + 'px');
}
function label(t){
  const what = t.kind === 'char' ? t.pair.name : `${t.pair.name} candy`;
  t.el.setAttribute('aria-label', t.up || t.done ? what + (t.done ? ', matched' : '') : `Card ${t.i + 1}, face down`);
}
function flip(t, up){ t.up = up; t.el.classList.toggle('up', up); label(t); }
function note(text){ const el = $('note'); el.textContent = text; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
function floatText(text, t){
  const r = t.el.getBoundingClientRect(), host = $('gameScreen').getBoundingClientRect();
  const el = document.createElement('div'); el.className = 'float'; el.textContent = text;
  el.style.left = (r.left + r.width / 2 - host.left) + 'px'; el.style.top = (r.top + r.height / 2 - host.top) + 'px';
  $('gameScreen').appendChild(el); setTimeout(() => el.remove(), 1100);
}
function bump(el, cls){ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function onTile(i){
  if (G.state !== 'playing' || G.paused) return;
  const t = G.tiles[i];
  if (!t || t.up || t.done) return;
  kioskTouch();
  if (G.open.length === 2) closeOpen();          // a missed pair is still showing: put it away now
  flip(t, true); G.flips++; Sound.flip();
  G.open.push(t);
  if (G.open.length === 2) check();
}
function check(){
  const [a, b] = G.open;
  if (a.pair === b.pair){
    G.open = [];
    a.done = b.done = true; label(a); label(b);
    G.pairs++; G.streak++;
    const pts = KIOSK.matchPoints + KIOSK.streakBonus * (G.streak - 1);
    G.score += pts;
    setTimeout(() => { bump(a.el, 'got'); bump(b.el, 'got'); floatText('+' + pts, b); }, 300);
    Sound.match(G.streak);
    updateHUD();
    if (G.pairs === G.total) finish();
  } else {
    G.streak = 0; G.misses++;
    const round = G.round;
    setTimeout(() => { if (G.round === round && a.up && !a.done){ bump(a.el, 'miss'); bump(b.el, 'miss'); Sound.miss(); } }, 380);
    G.missTimer = setTimeout(() => { if (G.round === round) closeOpen(); }, 1100);
  }
}
function closeOpen(){
  clearTimeout(G.missTimer);
  for (const t of G.open) if (!t.done) flip(t, false);
  G.open = [];
}

function updateHUD(){
  $('hudPairs').textContent = G.pairs;
  $('hudTotal').textContent = '/' + G.total;
}
function updateTimer(){
  const t = Math.max(0, G.timeLeft), sec = Math.ceil(t - 1e-6);
  if (sec !== G.shownSec){
    G.shownSec = sec; $('hudTime').textContent = sec;
    if (G.state === 'playing' && sec > 0 && sec <= 10) Sound.tick(sec <= 5);
  }
  $('timeFill').style.width = Math.min(100, t / KIOSK.time * 100) + '%';
  const low = sec <= 10 && G.state === 'playing';
  $('timeBadge').classList.toggle('low', low);
  $('timeFill').classList.toggle('low', low);
  $('gameScreen').classList.toggle('hurry', sec <= 5 && G.state === 'playing');
}

function startRound(){
  hideModal(); kioskTouch();
  clearTimeout(G.missTimer);
  G.round++; rain.length = 0;
  Object.assign(G, { state:'intro', open:[], pairs:0, score:0, shown:0, streak:0, flips:0, misses:0, timeLeft:KIOSK.time, used:0, bonus:0, paused:false, shownSec:-1 });
  buildBoard(); updateHUD(); updateTimer(); note('');
  $('hudScore').textContent = '0';
  showScreen('gameScreen'); layoutGrid();
  const win = Math.min(KIOSK.winPairs, G.total);
  showModal(`<h2>Find the pairs</h2>
    <div class="pair-demo">${faceHTML(PAIRS[0], 'char')}${faceHTML(PAIRS[0], 'candy')}</div>
    <p>Match each character with the candy in their colour.<br>${win === G.total ? `All ${WORDS[G.total] || G.total} pairs` : `${win} pairs`} in ${KIOSK.time} seconds wins a gift.</p>`,
    [{ label:'Start', cls:'big', fn:peek }]);
}
async function peek(){
  hideModal();
  const round = G.round;
  Sound.deal();
  if (KIOSK.peek > 0){
    G.state = 'peek';
    G.tiles.forEach((t, k) => setTimeout(() => { if (G.round === round) flip(t, true); }, k * 45));
    for (let s = KIOSK.peek; s > 0; s--){
      note(`Have a good look. ${s}`);
      await later(1000);
      if (G.round !== round || G.state !== 'peek') return;
    }
    G.tiles.forEach(t => flip(t, false));
    await later(450);
    if (G.round !== round || G.state !== 'peek') return;
  }
  G.state = 'playing'; note('Go.'); Sound.go();
  setTimeout(() => { if (G.round === round && G.state === 'playing') note(''); }, 1200);
}
function timeUp(){
  if (G.state !== 'playing') return;
  G.state = 'timeup'; Sound.timeUp(); note('Time’s up.');
  closeOpen();
  finish();
}
function finish(){
  const round = G.round, cleared = G.pairs === G.total;
  const win = G.pairs >= Math.min(KIOSK.winPairs, G.total);
  if (cleared){ G.bonus = Math.ceil(G.timeLeft - 1e-6) * KIOSK.secondPoints; G.score += G.bonus; }
  G.state = win ? 'won' : 'lost'; kioskTouch();
  updateTimer();
  const saved = recordRound(win);
  // show what was left
  setTimeout(() => { if (G.round !== round) return; grid.classList.add('gone'); G.tiles.forEach(t => { if (!t.up) flip(t, true); }); }, cleared ? 0 : 700);
  if (win){ setTimeout(() => { if (G.round === round){ Sound.win(); launchRain(); } }, 500); } else setTimeout(() => { if (G.round === round) Sound.lose(); }, 900);
  setTimeout(async () => {
    const { todayBest, isNewBest: newBest } = await saved;
    if (G.round !== round) return;
    const used = Math.round(G.used);
    const cells = [['Pairs', `${G.pairs}/${G.total}`], ['Time', `${used}s`], ['Today’s best', fmt(todayBest)]];
    if (G.bonus) cells.splice(2, 0, ['Time bonus', '+' + fmt(G.bonus)]);
    const results = `<div class="results${cells.length > 3 ? ' four' : ''}">${cells.map(([k, v]) => `<div class="res"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
    const best = newBest ? `<div><span class="badge-best">Today’s high score</span></div>` : '';
    if (win) showModal(`<h2>You win.</h2><div class="final-score win">${fmt(G.score)}</div>
      <p>${cleared ? `All ${WORDS[G.total] || G.total} pairs in ${used} seconds.` : `${G.pairs} of ${G.total} pairs.`}</p>
      <p class="prize">${escapeHtml(KIOSK.winText)}</p>${best}${results}`, BTNS_AFTER());
    else showModal(`<h2>${G.pairs >= Math.min(KIOSK.winPairs, G.total) - 1 ? 'So close.' : 'Not today.'}</h2><div class="final-score">${fmt(G.score)}</div>
      <p>You found ${G.pairs} of ${G.total} pairs. ${escapeHtml(KIOSK.loseText)}</p>${best}${results}`, BTNS_AFTER());
  }, win ? 1500 : 1900);
}
const BTNS_AFTER = () => [{ label:'Play again', cls:'', fn:startRound }, { label:'Done', cls:'small alt', fn:showTitle }];

/* =========================================================
   Win rain: the real candies from the Character Book
   ========================================================= */
const fxCv = $('fx'), fxCtx = fxCv.getContext('2d');
let rain = [], vw = 0, vh = 0, fxDPR = 1, fxK = 1, rainWasOn = false;
const candyImgs = PAIRS.map(p => { const im = new Image(); im.src = `${CARDS}/${p.id}-candy.webp`; return im; });
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
function resizeFx(){
  vw = window.innerWidth; vh = window.innerHeight; fxDPR = Math.min(window.devicePixelRatio || 1, 2); fxK = remPx() / 16;
  fxCv.width = vw * fxDPR; fxCv.height = vh * fxDPR;
}
function launchRain(){
  const k = fxK;
  for (let i = 0; i < 70; i++) rain.push({ x:rand(0, vw), y:rand(-vh * .8, -40 * k), vy:rand(300, 520) * k, size:rand(36, 64) * k,
    img:candyImgs[i % candyImgs.length], sway:rand(6, 18) * k, ph:rand(0, 6.3), life:6 });
}
function drawRain(dt){
  if (!rain.length){ if (rainWasOn){ fxCtx.setTransform(1, 0, 0, 1, 0, 0); fxCtx.clearRect(0, 0, fxCv.width, fxCv.height); rainWasOn = false; } return; }
  rainWasOn = true;
  const g = fxCtx;
  g.setTransform(fxDPR, 0, 0, fxDPR, 0, 0); g.clearRect(0, 0, vw, vh);
  for (let i = rain.length - 1; i >= 0; i--){
    const p = rain[i];
    p.life -= dt; p.y += p.vy * dt; p.ph += dt * 3;
    if (p.life <= 0 || p.y > vh + p.size){ rain.splice(i, 1); continue; }
    if (!p.img.complete || !p.img.naturalWidth) continue;
    const h = p.size * p.img.naturalHeight / p.img.naturalWidth;
    g.globalAlpha = Math.min(1, p.life);
    g.drawImage(p.img, p.x - p.size / 2 + Math.sin(p.ph) * p.sway, p.y - h / 2, p.size, h);
  }
  g.globalAlpha = 1;
}

/* =========================================================
   Main loop
   ========================================================= */
let last = performance.now();
function frame(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G.state === 'playing' && !G.paused){
    G.timeLeft = Math.max(0, G.timeLeft - dt); G.used += dt;
    updateTimer();
    if (G.timeLeft <= 0) timeUp();
  }
  if (G.shown !== G.score){
    const d = G.score - G.shown;
    G.shown = Math.abs(d) < 1 ? G.score : G.shown + d * Math.min(1, dt * 9);
    $('hudScore').textContent = fmt(G.shown);
  }
  drawRain(dt);
  requestAnimationFrame(frame);
}

/* =========================================================
   Screens & menus
   ========================================================= */
function showScreen(id){ document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
function showModal(html, buttons = []){
  const card = $('card');
  card.innerHTML = html + '<div class="btns"></div>';
  const wrap = card.querySelector('.btns');
  const mk = b => { const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
    el.onclick = () => { Sound.init(); Sound.click(); b.fn(); }; return el; };
  for (const b of buttons){
    if (b.row){ const row = document.createElement('div'); row.className = 'row'; b.row.forEach(x => row.appendChild(mk(x))); wrap.appendChild(row); }
    else wrap.appendChild(mk(b));
  }
  $('modal').classList.remove('hidden');
  card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
}
function hideModal(){ $('modal').classList.add('hidden'); }
let lastTouch = performance.now();
function kioskTouch(){ lastTouch = performance.now(); }
// Between guests (start screen up, no card open) the kiosk picks up settings saved in the admin panel.
const checkForNewSettings = watchForNewSettings(CONFIG, () => $('titleScreen').classList.contains('active') && $('modal').classList.contains('hidden'));
function showTitle(){
  hideModal(); clearTimeout(G.missTimer);
  G.round++; G.state = 'idle'; G.paused = false; rain.length = 0;
  $('gameScreen').classList.remove('hurry');
  showScreen('titleScreen');
  const st = $('tsStage'); st.classList.remove('ready'); void st.offsetWidth; st.classList.add('ready');
  checkForNewSettings();
}
const live = () => G.state === 'playing' || G.state === 'peek';
function openSettings(){
  const onGame = $('gameScreen').classList.contains('active');
  if (onGame && (G.state === 'intro' || G.state === 'peek' || G.state === 'timeup')) return;
  const inGame = onGame && G.state === 'playing';
  if (inGame) G.paused = true;
  const toggles = `<div class="toggles"><div class="tg"><button class="sq tgl-sfx" aria-label="Sound effects"></button><span>Sound</span></div><div class="tg"><button class="sq tgl-music" aria-label="Music"></button><span>Music</span></div></div>`;
  const btns = inGame
    ? [{ label:'Resume', cls:'', fn:() => { hideModal(); G.paused = false; } },
       { row:[{ label:'Restart', cls:'small alt', fn:startRound }, { label:'Quit', cls:'small alt', fn:showTitle }] }]
    : [{ label:'Close', cls:'', fn:hideModal }, { label:'How to play', cls:'small alt', fn:howToPlay }];
  showModal(`<h2>${inGame ? 'Paused' : 'Settings'}</h2>${toggles}`, btns);
  bindToggles();
}
function howToPlay(){
  showModal(`<h2>How to play</h2>
    <div class="pair-demo">${faceHTML(PAIRS[4], 'char')}${faceHTML(PAIRS[4], 'candy')}</div>
    <ol class="howto">
      <li>Tap a card to turn it over, then tap another.</li>
      <li>A character and the candy in their colour make a pair.</li>
      <li>Each pair scores ${KIOSK.matchPoints}. Pairs in a row score more.</li>
      <li>Clear the board before the clock runs out. Every second left is worth ${KIOSK.secondPoints} points.</li>
    </ol>`, [{ label:'Got it', cls:'', fn:hideModal }]);
}
function bindToggles(){
  document.querySelectorAll('.tgl-sfx').forEach(b => {
    if (!b.dataset.bound){ b.dataset.bound = 1; b.innerHTML = ICON_SFX;
      b.onclick = () => { Sound.init(); Sound.setSfx(!Sound.sfx); Save.data.sfx = Sound.sfx; Save.store(); Sound.click(); bindToggles(); }; }
    b.classList.toggle('off', !Sound.sfx);
  });
  document.querySelectorAll('.tgl-music').forEach(b => {
    if (!b.dataset.bound){ b.dataset.bound = 1; b.innerHTML = ICON_MUSIC;
      b.onclick = () => { Sound.init(); Sound.setMusic(!Sound.music); Save.data.music = Sound.music; Save.store(); Sound.click(); bindToggles(); }; }
    b.classList.toggle('off', !Sound.music);
  });
}

/* =========================================================
   Boot
   ========================================================= */
Save.load();
Sound.setSfx(Save.data.sfx !== false);
Sound.setMusic(Save.data.music !== false);
$('tsDare').innerHTML = `${(WORDS[Math.min(PAIRS.length, KIOSK.pairs)] || KIOSK.pairs).replace(/^./, c => c.toUpperCase())} pairs. ${KIOSK.time} seconds.<br>Don’t blink.`;
$('btnMenu').innerHTML = $('btnTitleSettings').innerHTML = ICON_MENU;
$('btnPlay').onclick = () => { Sound.init(); Sound.click(); startRound(); };
$('btnTitleSettings').onclick = () => { Sound.init(); Sound.click(); openSettings(); };
$('btnMenu').onclick = () => { Sound.click(); openSettings(); };
grid.addEventListener('click', e => { const b = e.target.closest('.tile'); if (b) onTile(+b.dataset.i); });
resizeFx();
{ // reveal the start screen once the fonts and pictures are ready (fallback timer in case one is slow)
  const stage = $('tsStage'), go = () => stage.classList.add('ready');
  Promise.all([document.fonts ? document.fonts.ready : 0, ...[...stage.querySelectorAll('img')].map(i => (i.decode ? i.decode() : 0))].map(p => Promise.resolve(p).catch(() => {}))).then(go);
  setTimeout(go, 2500);
}
// card art loads ahead of the first round
['back.png', ...PAIRS.flatMap(p => [p.id + '.webp', p.id + '-candy.webp'])].forEach(f => { const im = new Image(); im.src = CARDS + '/' + f; });
document.addEventListener('pointerdown', () => Sound.init(), { once:true });
// Kiosk idle return: an untouched start card, pause menu or result card goes back to the start screen.
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, kioskTouch, true));
setInterval(() => {
  const idle = (performance.now() - lastTouch) / 1000;
  if (!$('gameScreen').classList.contains('active')){
    if (!$('modal').classList.contains('hidden') && idle > KIOSK.menuIdle) hideModal();
    return;
  }
  if (live() && !G.paused) return;
  const limit = G.state === 'won' || G.state === 'lost' ? KIOSK.resultIdle : KIOSK.menuIdle;
  if (idle > limit) showTitle();
}, 1000);
// Kiosk / touch-screen guards: no long-press menu, no pinch or double-tap zoom, no drag-ghost images.
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive:false });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !$('gameScreen').classList.contains('active')) return;
  if (G.paused){ hideModal(); G.paused = false; } else openSettings();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden){
    Sound.suspend();
    if ($('gameScreen').classList.contains('active') && G.state === 'playing' && !G.paused) openSettings();
  } else Sound.resume();
});
window.addEventListener('resize', () => { resizeFx(); layoutGrid(); });
if (document.fonts) document.fonts.ready.then(layoutGrid);
requestAnimationFrame(t => { last = t; frame(t); });
// Debug hook for automated testing: open /games/mix-and-match?debug
if (/[?&]debug\b/.test(location.search)) window.__mm = { G, KIOSK, onTile, startRound, peek, showTitle, openSettings };
