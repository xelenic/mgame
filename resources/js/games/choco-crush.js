import { escapeHtml, readGameConfig, recordPlay, watchForNewSettings } from './kiosk';

/* =========================================================
   Basics
   ========================================================= */
const CONFIG = readGameConfig();
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const ROWS = 8, COLS = 8;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = n => Math.floor(Math.random() * n);
const pick = a => a[randi(a.length)];
const key = (r, c) => r * COLS + c;
const fmt = n => Math.round(n).toLocaleString('en-US');

/* ---------- Kiosk round (promo campaign: one timed round per guest, no levels) ----------
   Time, target, colours, boosters and texts are set in config/games.php. */
const KIOSK = CONFIG.settings;
function shuffleArr(a, rng = Math.random){for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function hexA(hex, a){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}

/* ---------- Candy look (edit these to restyle every candy in the game) ----------
   CANDY_MARK:  the letter printed on each button ('' for plain buttons)            */
const CANDY_MARK = 'm';
const SERIF = "'All Together Serif',Rockwell,Georgia,serif", SANS = "'All Together Sans','Arial Narrow',Arial,sans-serif";
const MARK_FONT = SERIF;
// shell colours sampled from the M&M'S Character Book
const COLORS = [
  { name:'Red', base:'#d60000', light:'#f2493d', dark:'#8f0000' },
  { name:'Orange', base:'#ff6600', light:'#ff9a4a', dark:'#b84300' },
  { name:'Yellow', base:'#ffd100', light:'#ffe566', dark:'#c48f00' },
  { name:'Green', base:'#00a533', light:'#4bcf72', dark:'#006b20' },
  { name:'Blue', base:'#0e74e1', light:'#5ba8f5', dark:'#084a94' },
  { name:'Brown', base:'#7c4e2d', light:'#a87852', dark:'#4a2a14' },
];
const RAINBOW = ['#d60000','#ff6600','#ffd100','#00b036','#0e74e1','#7a3a9a'];

const Ease = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => t * (2 - t),
  inOutQuad: t => t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBounce: t => { const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + .75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + .9375;
    return n1 * (t -= 2.625 / d1) * t + .984375; },
};

/* =========================================================
   Tween engine (driven by the game clock, so pause freezes it)
   ========================================================= */
const tweens = [];
function tween(obj, props, dur, ease = Ease.outQuad, delay = 0){
  return new Promise(res => tweens.push({ obj, props, from:{}, dur:Math.max(0.001,dur), ease, t:-delay, started:false, res }));
}
function wait(sec){ return tween({ v:0 }, { v:1 }, sec, Ease.linear); }
function updateTweens(dt){
  for (let i = tweens.length - 1; i >= 0; i--){
    const tw = tweens[i];
    tw.t += dt;
    if (tw.t < 0) continue;
    if (!tw.started){ tw.started = true; for (const k in tw.props) tw.from[k] = tw.obj[k]; }
    const p = Math.min(1, tw.t / tw.dur), e = tw.ease(p);
    for (const k in tw.props) tw.obj[k] = tw.from[k] + (tw.props[k] - tw.from[k]) * e;
    if (p >= 1){ tweens.splice(i, 1); tw.res(); }
  }
}

/* =========================================================
   Sound — everything synthesized with Web Audio
   ========================================================= */
const Sound = (() => {
  let ac = null, master, sfxBus, musicBus, noiseBuf;
  let sfxOn = true, musicOn = true;
  let nextT = 0, step = 0;
  const gates = {};
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  const PENTA = [0,2,4,7,9,12,14,16,19,21,24,26,28];

  function init(){
    if (ac){ if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .2;
    master = ac.createGain(); master.gain.value = .9;
    master.connect(comp); comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = sfxOn ? 1 : 0; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = musicOn ? .55 : 0; musicBus.connect(master);
    // soft echo on the music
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
  function gate(name, gap){
    if (!ac) return false;
    const now = ac.currentTime;
    if (gates[name] && now - gates[name] < gap) return false;
    gates[name] = now; return true;
  }
  function tone({ f = 440, to = 0, d = .15, type = 'sine', v = .2, a = .005, delay = 0, at = null, bus = null, lp = 0 }){
    if (!ac) return;
    const t = at != null ? at : ac.currentTime + delay;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = ac.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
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
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * .5); s.stop(t + d + .05);
  }

  // ---- background music: gentle C–Am–F–G loop ----
  const PROG = [[48,[60,64,67]],[45,[60,64,69]],[41,[60,65,69]],[43,[59,62,67]]];
  const ARP = [0,1,2,1,3,2,1,2];
  const ARP2 = [2,1,0,1,2,3,2,1];
  const MEL = [76,null,79,null,81,79,76,null, 72,null,76,null,74,72,69,null, 72,null,77,null,76,74,72,null, 71,null,74,null,79,null,null,null];
  const EIGHTH = 60 / 104 / 2;
  function scheduler(){
    if (!ac) return;
    while (nextT < ac.currentTime + .2){
      if (musicOn) playStep(step, nextT);
      nextT += EIGHTH; step++;
    }
  }
  function playStep(s, t){
    const bar = Math.floor(s / 8) % 4, i = s % 8, cycle = Math.floor(s / 32);
    const [bass, ch] = PROG[bar];
    const B = musicBus;
    if (i === 0 || i === 4) tone({ f:mf(bass), d:.55, v:.2, at:t, bus:B, a:.01 });
    if (i === 6) tone({ f:mf(bass + 7), d:.3, v:.1, at:t, bus:B, a:.01 });
    if (i === 0) ch.forEach(n => tone({ f:mf(n), d:EIGHTH * 8, type:'triangle', v:.03, a:.3, at:t, bus:B }));
    const idx = (cycle % 2 ? ARP2 : ARP)[i];
    const n = idx === 3 ? ch[0] + 12 : ch[idx];
    tone({ f:mf(n + 12), d:.32, v:.055, at:t, bus:B });
    if (cycle % 4 >= 2){
      const m = MEL[s % 32];
      if (m) { tone({ f:mf(m), d:.45, type:'triangle', v:.06, at:t, bus:B, a:.01 }); tone({ f:mf(m + 12), d:.2, v:.02, at:t, bus:B }); }
    }
    if (i % 2 === 1) noise({ d:.035, v:.03, type:'highpass', f:7500, at:t, bus:B });
    if (i === 4) noise({ d:.09, v:.05, type:'bandpass', f:1800, q:.8, at:t, bus:B });
  }

  return {
    init,
    get sfx(){ return sfxOn; }, get music(){ return musicOn; },
    setSfx(on){ sfxOn = on; if (ac) sfxBus.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .02); },
    setMusic(on){ musicOn = on; if (ac) musicBus.gain.setTargetAtTime(on ? .55 : 0, ac.currentTime, .05); },
    suspend(){ if (ac && ac.state === 'running') ac.suspend(); },
    resume(){ if (ac && ac.state === 'suspended') ac.resume(); },
    click(){ tone({ f:660, to:760, d:.06, v:.09, type:'triangle' }); },
    select(){ tone({ f:880, to:1200, d:.08, v:.1 }); },
    swap(){ noise({ d:.16, v:.16, f:500, to:2600, q:1.2 }); tone({ f:420, to:660, d:.12, v:.07, type:'triangle' }); },
    invalid(){ tone({ f:260, to:200, d:.12, v:.08, type:'square', lp:1100 }); tone({ f:200, to:150, d:.16, v:.08, type:'square', lp:1100, delay:.11 }); },
    pop(combo){
      const f = mf(72 + PENTA[Math.min(combo - 1, PENTA.length - 1)]);
      tone({ f, to:f * 1.6, d:.17, v:.26 });
      tone({ f:f * 2, to:f * 3, d:.1, v:.07, type:'triangle', delay:.02 });
      noise({ d:.05, v:.12, type:'highpass', f:2500 });
    },
    land(){ if (gate('land', .06)) tone({ f:240, to:120, d:.07, v:.06 }); },
    special(){ if (!gate('special', .1)) return; [0,4,7,12].forEach((s, i) => tone({ f:mf(84 + s), d:.25, v:.08, type:'triangle', delay:i * .05 })); },
    stripe(){ if (!gate('stripe', .07)) return; tone({ f:2400, to:160, d:.36, v:.1, type:'sawtooth', lp:3600 }); noise({ d:.3, v:.14, f:4200, to:600, q:2 }); },
    boom(){ if (!gate('boom', .08)) return; tone({ f:150, to:32, d:.6, v:.5 }); noise({ d:.5, v:.32, type:'lowpass', f:1500, to:80 }); },
    bomb(){ if (!gate('bomb', .15)) return; tone({ f:300, to:2600, d:.55, v:.13, type:'triangle' });
      for (let i = 0; i < 10; i++) tone({ f:mf(84 + PENTA[randi(9)]), d:.15, v:.05, delay:.05 + i * .05 });
      noise({ d:.6, v:.07, type:'highpass', f:5000 }); },
    ice(){ if (!gate('ice', .04)) return; noise({ d:.12, v:.2, type:'highpass', f:3200 }); tone({ f:1900, to:1300, d:.08, v:.05, type:'triangle' }); },
    combo(level){ const base = 60 + Math.min(level, 6) * 2;
      [0,4,7,12].forEach((s, i) => tone({ f:mf(base + s + 12), d:.45, v:.08, type:'triangle', delay:i * .06 })); },
    win(){ [[72,0],[76,.12],[79,.24],[84,.36],[79,.54],[84,.66]].forEach(([n, t]) => {
      tone({ f:mf(n), d:.4, v:.13, type:'triangle', delay:t }); tone({ f:mf(n - 12), d:.4, v:.07, delay:t }); }); },
    lose(){ [67,65,63,60].forEach((n, i) => tone({ f:mf(n), to:mf(n) * .97, d:.45, v:.12, type:'triangle', delay:i * .22 })); },
    star(i){ tone({ f:mf(84 + [0,4,7][i]), d:.6, v:.14 }); tone({ f:mf(96 + [0,4,7][i]), d:.3, v:.05, type:'triangle' }); },
    shuffle(){ noise({ d:.6, v:.15, f:300, to:3000 }); },
    bonus(){ if (gate('bonus', .05)) tone({ f:mf(88), to:mf(100), d:.15, v:.08, type:'triangle' }); },
    drop(){ for (let i = 0; i < 6; i++) tone({ f:mf(72 + PENTA[i]), d:.12, v:.05, delay:.25 + i * .07 }); },
    // clock tick for the last 10 seconds; sharper and louder in the last 5
    tick(urgent){ tone({ f:urgent ? 1650 : 1250, to:urgent ? 1400 : 1050, d:.06, v:urgent ? .12 : .07, type:'square', lp:3200 }); noise({ d:.03, v:urgent ? .08 : .05, type:'highpass', f:4500 }); },
    timeUp(){ [0,.16,.32].forEach(t => tone({ f:mf(81), to:mf(79), d:.13, v:.12, type:'square', lp:2400, delay:t }));
      tone({ f:mf(69), to:mf(57), d:.7, v:.14, type:'sawtooth', lp:1800, delay:.5 }); },
    timeBonus(){ if (!gate('timeBonus', .08)) return; [0,7,12,19].forEach((s, i) => tone({ f:mf(86 + s), d:.18, v:.08, type:'triangle', delay:i * .045 })); },
  };
})();

/* =========================================================
   Save data
   ========================================================= */
const SAVE_KEY = 'sugarSwirl_save_v1';
const Save = {
  data: { unlocked:1, stars:{}, best:{}, coins:100, sfx:true, music:true },
  load(){ try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d) Object.assign(this.data, d); } catch (e) {} },
  store(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) {} },
};

/* =========================================================
   Levels
   ========================================================= */
// The kiosk plays this single round.
function kioskRound(){
  const t = KIOSK.target, r100 = v => Math.round(v / 100) * 100;
  return { time:KIOSK.time, colors:KIOSK.colors, stars:[t, r100(t * 1.5), r100(t * 2.2)], goals:[{ kind:'score' }] };
}
/* =========================================================
   Candy art (procedural, cached as sprites)
   ========================================================= */
function roundRectPath(g, x, y, w, h, r){
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function sparkleShape(g, x, y, s){
  g.beginPath();
  g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
  g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.closePath();
}
// Every piece is a lentil: satin shell, white m. Specials change the print, never the shape.
function paintCandy(g, type, special, r){
  const R = r * 1.14, bomb = special === 'bomb';
  const col = bomb ? { base:'#ffffff', light:'#ffffff', dark:'#591f05' } : COLORS[type];
  g.save();
  g.shadowColor = 'rgba(20,5,0,.45)'; g.shadowBlur = r * .16; g.shadowOffsetY = r * .1;
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = col.base; g.fill();
  g.restore();
  g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip();
  if (bomb){                                   // all the shell colours in one
    RAINBOW.forEach((c, i) => { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.1, (i - .5) * TAU / 6, (i + .52) * TAU / 6); g.closePath(); g.fillStyle = c; g.fill(); });
  } else {
    const body = g.createRadialGradient(-R * .25, -R * .4, R * .1, 0, 0, R * 1.08);
    body.addColorStop(0, col.light); body.addColorStop(.5, col.base); body.addColorStop(1, col.dark);
    g.fillStyle = body; g.fillRect(-R, -R, R * 2, R * 2);
  }
  if (special === 'h' || special === 'v'){     // two bars show which way it clears
    g.save(); if (special === 'v') g.rotate(Math.PI / 2);
    g.fillStyle = '#fff';
    for (const y of [-.8, .58]) g.fillRect(-R, y * R, R * 2, R * .22);
    g.restore();
  }
  if (bomb){ g.beginPath(); g.arc(0, 0, R * .6, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
  if (CANDY_MARK){
    const max = R * (bomb ? .8 : special === 'none' ? 1.12 : .92);
    g.font = `700 100px ${MARK_FONT}`;
    let m = g.measureText(CANDY_MARK);
    g.font = `700 ${100 * max / m.width}px ${MARK_FONT}`; m = g.measureText(CANDY_MARK);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = bomb ? '#591f05' : '#fff';
    g.fillText(CANDY_MARK, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  }
  // soft studio light from the top left, shade under the rim
  const edge = g.createRadialGradient(-R * .08, -R * .12, R * .72, 0, 0, R);
  edge.addColorStop(0, 'rgba(30,8,0,0)'); edge.addColorStop(1, 'rgba(30,8,0,.3)');
  g.fillStyle = edge; g.fillRect(-R, -R, R * 2, R * 2);
  g.save(); g.translate(-R * .3, -R * .6); g.rotate(-.42); g.scale(1, .45);
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, R * .5);
  gl.addColorStop(0, 'rgba(255,255,255,.6)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(0, 0, R * .5, 0, TAU); g.fill(); g.restore();
  g.restore();
  if (special === 'wrap'){                     // double ring = blast
    g.strokeStyle = '#fff'; g.lineWidth = R * .13;
    g.beginPath(); g.arc(0, 0, R * .78, 0, TAU); g.stroke();
    g.beginPath(); g.arc(0, 0, R * 1.07, 0, TAU); g.stroke();
  }
}
function makeCandyCanvas(type, special, px){
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const g = cv.getContext('2d'); g.translate(px / 2, px / 2);
  paintCandy(g, type, special, px * .36);
  return cv;
}
function drawIceTile(g, x, y, s, layers){
  const pad = s * .05, rr = s * .2;
  g.save();
  roundRectPath(g, x + pad, y + pad, s - 2 * pad, s - 2 * pad, rr);
  const grd = g.createLinearGradient(x, y, x + s, y + s);
  if (layers >= 2){ grd.addColorStop(0, 'rgba(240,252,255,0.95)'); grd.addColorStop(1, 'rgba(140,205,255,0.9)'); }
  else { grd.addColorStop(0, 'rgba(215,244,255,0.62)'); grd.addColorStop(1, 'rgba(120,190,255,0.5)'); }
  g.fillStyle = grd; g.fill();
  g.lineWidth = Math.max(1.5, s * .045); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke();
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineCap = 'round';
  g.lineWidth = s * .07; g.beginPath(); g.moveTo(x + s * .14, y + s * .42); g.lineTo(x + s * .42, y + s * .14); g.stroke();
  g.lineWidth = s * .04; g.beginPath(); g.moveTo(x + s * .18, y + s * .64); g.lineTo(x + s * .64, y + s * .18); g.stroke();
  if (layers >= 2){
    g.strokeStyle = 'rgba(110,170,230,0.55)'; g.lineWidth = s * .03;
    const cx = x + s * .8, cy = y + s * .8;
    for (let i = 0; i < 3; i++){ const a = i * Math.PI / 3; g.beginPath(); g.moveTo(cx - Math.cos(a) * s * .1, cy - Math.sin(a) * s * .1); g.lineTo(cx + Math.cos(a) * s * .1, cy + Math.sin(a) * s * .1); g.stroke(); }
  }
  g.restore();
}

const iconCache = new Map();
function candyIcon(type, special = 'none'){
  const k = type + special;
  if (!iconCache.has(k)) iconCache.set(k, makeCandyCanvas(type, special, 160).toDataURL());
  return iconCache.get(k);
}
function iceIcon(){
  if (!iconCache.has('ice')){
    const cv = document.createElement('canvas'); cv.width = cv.height = 160;
    drawIceTile(cv.getContext('2d'), 8, 8, 144, 2);
    iconCache.set('ice', cv.toDataURL());
  }
  return iconCache.get('ice');
}
// score markers are lentils: coloured once reached
const STAR = (on, c = '#d60000') => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="${on ? c : '#fff'}" stroke="${on ? '#fff' : '#591f05'}" stroke-width="2"/><text x="12" y="16.1" text-anchor="middle" font-family="All Together Serif,Rockwell,Georgia,serif" font-weight="700" font-size="14" fill="${on ? '#fff' : '#591f05'}">m</text></svg>`;
const MARKS = ['#d60000', '#00a533', '#0e74e1'];
const line = (d, w = 2.4) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON_SFX = line('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path class="wave" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="slash" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>');
const ICON_MUSIC = line('<path d="M9 17V5.5l10-2V15"/><circle cx="6.5" cy="17.5" r="2.6" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.6" fill="currentColor"/><path class="slash" d="M3 3l18 18"/>');
const ICON_GEAR = line('<path d="M4 7h16M4 12h16M4 17h16"/>', 2.8);
const ICON_HAMMER = line('<g transform="rotate(-38 12 12)"><path d="M5 4.5h9.5c2.2 0 3.6 1.2 4.5 3.2h-4.5v1.8H5z" fill="currentColor"/><path d="M9.6 10v10" stroke-width="3.6"/></g>', 1.8);
const ICON_ROW = line('<path d="M2.5 12h19M6.5 7.5L2.5 12l4 4.5M17.5 7.5l4 4.5-4 4.5"/>', 2.8);
const ICON_COL = line('<path d="M12 2.5v19M7.5 6.5l4.5-4 4.5 4M7.5 17.5l4.5 4 4.5-4"/>', 2.8);

/* =========================================================
   Board canvas + layout
   ========================================================= */
const canvas = $('board');
const bctx = canvas.getContext('2d');
let DPR = 1, cell = 56;
let spriteCache = new Map();
let boardBg = null, iceSprites = [];

function getSprite(type, special){
  const sp = (special === 'h' || special === 'v' || special === 'wrap' || special === 'bomb') ? special : 'none';
  const k = (sp === 'bomb' ? 'b' : type) + sp;
  let s = spriteCache.get(k);
  if (!s){ s = makeCandyCanvas(type, sp, Math.round(cell * DPR)); spriteCache.set(k, s); }
  return s;
}
function buildBoardArt(){
  const W = cell * COLS, px = Math.round(W * DPR);
  boardBg = document.createElement('canvas'); boardBg.width = boardBg.height = px;
  const g = boardBg.getContext('2d'); g.scale(DPR, DPR);
  g.fillStyle = '#591f05'; g.fillRect(0, 0, W, W);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
    roundRectPath(g, c * cell + 1.5, r * cell + 1.5, cell - 3, cell - 3, cell * .16);
    g.fillStyle = '#6d2d10'; g.fill();
  }
  iceSprites = [null, 1, 2].map(l => {
    if (!l) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(cell * DPR);
    drawIceTile(cv.getContext('2d'), 0, 0, cell * DPR, l); return cv;
  });
}
// 1rem tracks the viewport (see the html font-size rule), so everything scales from phone to 1080x1920 kiosk.
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
function layout(){
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  const rem = remPx(), vw_ = window.innerWidth, vh_ = window.innerHeight;
  const used = $('gameTop').offsetHeight + $('goalRow').offsetHeight + $('tray').offsetHeight;
  const ring = rem * .75;                       // brown frame round the board
  const availW = vw_ - 2 * (Math.max(8, rem * .5) + ring);
  const availH = vh_ - used - 2 * ring;
  const size = Math.floor(Math.max(232, Math.min(availW, availH)) / COLS) * COLS;
  cell = size / COLS;
  canvas.style.width = canvas.style.height = size + 'px';
  canvas.width = canvas.height = Math.round(size * DPR);
  spriteCache = new Map();
  buildBoardArt();
}

/* =========================================================
   Game state
   ========================================================= */
const G = {
  level:1, def:null, grid:[], ice:[], score:0, shownScore:0, timeLeft:0, shownSec:-1, goals:[], numColors:6,
  busy:true, state:'idle', selected:null, combo:0, hint:null, lastAction:0, paused:false, shake:0, time:0,
};
const fxList = [], particles = [], texts = [], words = [];
let nextId = 1;
function makeCandy(type, special = 'none'){
  return { id:nextId++, type: special === 'bomb' ? -1 : type, special, x:0, y:0, sx:1, sy:1, scale:1, alpha:1, rot:0, dying:false };
}
const randType = () => randi(G.numColors);
const inBounds = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;
function typeAt(r, c){
  const cd = inBounds(r, c) ? G.grid[r][c] : null;
  return (cd && cd.special !== 'bomb' && !cd.dying) ? cd.type : -1;
}
const cx = c => (c + .5) * cell;
const cy = r => (r + .5) * cell;

/* ---------- Match finding ---------- */
function findGroups(prefer){
  const runs = [];
  for (let r = 0; r < ROWS; r++){
    let c = 0;
    while (c < COLS){
      const t = typeAt(r, c); let e = c + 1;
      if (t >= 0){ while (e < COLS && typeAt(r, e) === t) e++;
        if (e - c >= 3){ const cells = []; for (let x = c; x < e; x++) cells.push([r, x]); runs.push({ dir:'h', cells, type:t }); } }
      c = e;
    }
  }
  for (let c = 0; c < COLS; c++){
    let r = 0;
    while (r < ROWS){
      const t = typeAt(r, c); let e = r + 1;
      if (t >= 0){ while (e < ROWS && typeAt(e, c) === t) e++;
        if (e - r >= 3){ const cells = []; for (let y = r; y < e; y++) cells.push([y, c]); runs.push({ dir:'v', cells, type:t }); } }
      r = e;
    }
  }
  if (!runs.length) return [];
  const parent = runs.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const owner = new Map();
  runs.forEach((run, i) => run.cells.forEach(([r, c]) => {
    const k = key(r, c);
    if (owner.has(k)) parent[find(i)] = find(owner.get(k)); else owner.set(k, i);
  }));
  const gm = new Map();
  runs.forEach((run, i) => {
    const root = find(i);
    if (!gm.has(root)) gm.set(root, { runs:[], cells:new Map(), hits:new Map() });
    const g = gm.get(root); g.runs.push(run);
    run.cells.forEach(([r, c]) => { const k = key(r, c); g.cells.set(k, [r, c]); g.hits.set(k, (g.hits.get(k) || 0) + 1); });
  });
  const groups = [];
  for (const g of gm.values()){
    const maxRun = g.runs.reduce((a, b) => b.cells.length > a.cells.length ? b : a);
    const hasH = g.runs.some(x => x.dir === 'h'), hasV = g.runs.some(x => x.dir === 'v');
    let special = null;
    if (maxRun.cells.length >= 5) special = 'bomb';
    else if (hasH && hasV) special = 'wrap';
    else if (maxRun.cells.length === 4) special = maxRun.dir === 'h' ? 'v' : 'h';
    let spawn = null;
    if (special){
      let pos = null;
      if (prefer) for (const p of prefer) if (g.cells.has(key(p[0], p[1]))){ pos = p; break; }
      if (!pos && special === 'wrap') for (const [k, n] of g.hits) if (n > 1){ pos = g.cells.get(k); break; }
      if (!pos) pos = maxRun.cells[Math.floor(maxRun.cells.length / 2)];
      spawn = { r:pos[0], c:pos[1], special, type:maxRun.type };
    }
    groups.push({ cells:[...g.cells.values()], spawn, type:maxRun.type });
  }
  return groups;
}
function matchAt(r, c){
  const t = typeAt(r, c); if (t < 0) return false;
  let n = 1;
  for (let x = c - 1; x >= 0 && typeAt(r, x) === t; x--) n++;
  for (let x = c + 1; x < COLS && typeAt(r, x) === t; x++) n++;
  if (n >= 3) return true;
  n = 1;
  for (let y = r - 1; y >= 0 && typeAt(y, c) === t; y--) n++;
  for (let y = r + 1; y < ROWS && typeAt(y, c) === t; y++) n++;
  return n >= 3;
}
function findMoves(){
  const moves = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
    for (const [dr, dc] of [[0, 1], [1, 0]]){
      const r2 = r + dr, c2 = c + dc;
      if (!inBounds(r2, c2)) continue;
      const A = G.grid[r][c], B = G.grid[r2][c2];
      if (!A || !B) continue;
      if (A.special === 'bomb' || B.special === 'bomb' || (A.special !== 'none' && B.special !== 'none')){ moves.push({ a:{r, c}, b:{r:r2, c:c2} }); continue; }
      G.grid[r][c] = B; G.grid[r2][c2] = A;
      const ok = matchAt(r, c) || matchAt(r2, c2);
      G.grid[r][c] = A; G.grid[r2][c2] = B;
      if (ok) moves.push({ a:{r, c}, b:{r:r2, c:c2} });
    }
  }
  return moves;
}
function generateBoard(){
  let tries = 0;
  do {
    G.grid = Array.from({ length:ROWS }, () => Array(COLS).fill(null));
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
      let t;
      do { t = randType(); }
      while ((c >= 2 && typeAt(r, c - 1) === t && typeAt(r, c - 2) === t) || (r >= 2 && typeAt(r - 1, c) === t && typeAt(r - 2, c) === t));
      const cd = makeCandy(t); cd.x = c; cd.y = r; G.grid[r][c] = cd;
    }
  } while (findMoves().length < 3 && ++tries < 50);
}

/* ---------- Effects ---------- */
function shake(n){ G.shake = Math.max(G.shake, n * (cell / 56)); }
function burst(x, y, colorIdx, n = 10){
  const col = colorIdx >= 0 ? COLORS[colorIdx] : null, k = cell / 56;
  for (let i = 0; i < n; i++){
    const a = rand(0, TAU), sp = rand(80, 300) * k;
    particles.push({ type:'dot', x, y, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp - 90 * k, g:600 * k,
      life:rand(.35, .75), max:.75, size:rand(2.5, 6) * k, color: col ? (Math.random() < .5 ? col.base : col.light) : pick(RAINBOW) });
  }
  for (let i = 0; i < 3; i++){
    const a = rand(0, TAU), sp = rand(30, 120) * k;
    particles.push({ type:'star', x, y, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp, g:0, life:rand(.4, .7), max:.7, size:rand(5, 9) * k, rot:rand(0, TAU), vr:rand(-6, 6), color:'#fff' });
  }
  particles.push({ type:'ring', x, y, vx:0, vy:0, g:0, life:.3, max:.3, size:cell * .5, color: col ? col.light : '#fff' });
}
function sparkles(x, y, n = 6, spread = 1){
  const k = cell / 56;
  for (let i = 0; i < n; i++){
    const a = rand(0, TAU), sp = rand(20, 140) * k * spread;
    particles.push({ type:'star', x:x + rand(-8, 8) * k, y:y + rand(-8, 8) * k, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp - 20 * k, g:0,
      life:rand(.4, .9), max:.9, size:rand(4, 10) * k, rot:rand(0, TAU), vr:rand(-5, 5), color: Math.random() < .5 ? '#fff' : '#ffd100' });
  }
}
function shards(x, y){
  const k = cell / 56;
  for (let i = 0; i < 9; i++){
    const a = rand(0, TAU), sp = rand(80, 240) * k;
    particles.push({ type:'shard', x, y, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp - 120 * k, g:700 * k,
      life:rand(.4, .8), max:.8, size:rand(4, 9) * k, rot:rand(0, TAU), vr:rand(-10, 10), color: Math.random() < .5 ? '#ffffff' : '#bfe6ff' });
  }
}
function floatText(text, x, y, color = '#fff', size = .42){
  texts.push({ text, x, y, life:1, max:1, color, size });
}
const COMBO_WORDS = ['Nice.', 'Smooth.', 'Show-off.', 'Ridiculous.', 'Unfair, really.', 'Save us some.'];
function showWord(text){ words.length = 0; words.push({ text, t:0, dur:1.25 }); }
function addFx(f){
  f.max = f.life = ({ beam:.45, cross:.5, bigcross:.55, blast:.55, lightning:.6, nuke:.85 })[f.kind];
  if (f.kind === 'lightning') f.targets = f.targets.slice();
  fxList.push(f);
  switch (f.kind){
    case 'beam': Sound.stripe(); shake(3); break;
    case 'cross': Sound.stripe(); shake(6); break;
    case 'bigcross': Sound.stripe(); Sound.boom(); shake(9); break;
    case 'blast': Sound.boom(); shake(f.rad > 1 ? 12 : 8); break;
    case 'lightning': Sound.bomb(); shake(5); break;
    case 'nuke': Sound.bomb(); Sound.boom(); shake(16); break;
  }
}

/* ---------- Specials ---------- */
function mostCommonColor(){
  const cnt = Array(6).fill(0);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){ const cd = G.grid[r][c]; if (cd && cd.type >= 0 && !cd.dying) cnt[cd.type]++; }
  let best = 0; for (let i = 1; i < 6; i++) if (cnt[i] > cnt[best]) best = i;
  return best;
}
function specialEffect(r, c, cd){
  const cells = []; let fx = null;
  const kind = cd.fxSpecial || cd.special;
  const addRow = rr => { if (rr >= 0 && rr < ROWS) for (let x = 0; x < COLS; x++) cells.push([rr, x]); };
  const addCol = cc => { if (cc >= 0 && cc < COLS) for (let y = 0; y < ROWS; y++) cells.push([y, cc]); };
  switch (kind){
    case 'h': addRow(r); fx = { kind:'beam', dir:'h', r, c, color:cd.type }; break;
    case 'v': addCol(c); fx = { kind:'beam', dir:'v', r, c, color:cd.type }; break;
    case 'cross': addRow(r); addCol(c); fx = { kind:'cross', r, c, color:cd.type }; break;
    case 'bigcross': for (let d = -1; d <= 1; d++){ addRow(r + d); addCol(c + d); } fx = { kind:'bigcross', r, c, color:cd.type }; break;
    case 'wrap': {
      const rad = cd.radius || 1;
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) if (inBounds(r + dr, c + dc)) cells.push([r + dr, c + dc]);
      fx = { kind:'blast', r, c, rad, color:cd.type }; break; }
    case 'bomb': {
      const color = cd.target != null ? cd.target : mostCommonColor();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++){ const o = G.grid[y][x]; if (o && o.type === color) cells.push([y, x]); }
      fx = { kind:'lightning', r, c, targets:cells.slice(), color }; break; }
    case 'nuke':
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) cells.push([y, x]);
      fx = { kind:'nuke', r, c }; break;
  }
  return { cells, fx };
}

/* ---------- Clearing ---------- */
const SPAWN_BONUS = { h:60, v:60, wrap:120, bomb:200 };
function addScore(p){ G.score += p; }
function hitIce(r, c){
  if (G.ice[r][c] > 0){
    G.ice[r][c]--;
    const g = G.goals.find(g => g.kind === 'ice'); if (g) g.left = Math.max(0, g.left - 1);
    shards(cx(c), cy(r)); Sound.ice();
  }
}
function popCell(r, c, conv){
  hitIce(r, c);
  const cd = G.grid[r][c];
  if (!cd || cd.dying) return 0;
  cd.dying = true;
  if (cd.clock && G.state === 'playing') addTime(CLOCK_SECS, cx(c), cy(r));
  for (const g of G.goals) if (g.kind === 'collect' && cd.type === g.color && g.got < g.need){ g.got++; g.bumped = true; }
  burst(cx(c), cy(r), cd.type, cd.special !== 'none' ? 16 : 9);
  if (conv && (conv.r !== r || conv.c !== c)){
    tween(cd, { x:conv.c, y:conv.r, scale:.55 }, .16, Ease.inQuad).then(() => { cd.alpha = 0; });
  } else {
    tween(cd, { scale:1.3 }, .07, Ease.outQuad).then(() => tween(cd, { scale:0, alpha:0 }, .14, Ease.inQuad));
  }
  return 1;
}
async function clearStep(groups, extraCells = [], skipIds = new Set()){
  const mult = Math.max(1, G.combo);
  const inClear = new Set();
  const activated = new Set(skipIds);
  const convergeTo = new Map();
  const notes = [];
  let frontier = [];
  for (const g of groups){
    for (const [r, c] of g.cells){
      const k = key(r, c);
      if (!inClear.has(k)){ inClear.add(k); frontier.push([r, c]); if (g.spawn) convergeTo.set(k, g.spawn); }
    }
    const ar = g.cells.reduce((s, p) => s + p[0], 0) / g.cells.length;
    const ac = g.cells.reduce((s, p) => s + p[1], 0) / g.cells.length;
    const pts = (g.cells.length * 20 + (g.spawn ? SPAWN_BONUS[g.spawn.special] : 0)) * mult;
    notes.push({ wave:0, r:ar, c:ac, pts, color: COLORS[g.type] ? COLORS[g.type].light : '#fff' });
  }
  for (const [r, c] of extraCells){
    const k = key(r, c);
    if (!inClear.has(k)){ inClear.add(k); frontier.push([r, c]); }
  }
  // BFS chain reaction, grouped into waves for staggered animation
  const waves = [], fxWaves = [];
  while (frontier.length){
    const w = waves.length;
    waves.push(frontier); const fx = []; fxWaves.push(fx);
    const next = [];
    for (const [r, c] of frontier){
      const cd = G.grid[r][c];
      if (!cd || cd.special === 'none' || activated.has(cd.id)) continue;
      activated.add(cd.id);
      const eff = specialEffect(r, c, cd);
      if (eff.fx) fx.push(eff.fx);
      let n = 0;
      for (const [r2, c2] of eff.cells){
        const k = key(r2, c2);
        if (inClear.has(k)) continue;
        inClear.add(k); next.push([r2, c2]);
        if (G.grid[r2][c2]) n++;
      }
      notes.push({ wave:w + 1, r, c, pts:(n * 30 + 50) * mult, color:'#fff6a8' });
    }
    frontier = next;
  }
  // animate waves
  for (let w = 0; w < waves.length; w++){
    for (const f of fxWaves[w]) addFx(f);
    for (const [r, c] of waves[w]) popCell(r, c, convergeTo.get(key(r, c)));
    for (const n of notes) if (n.wave === w && n.pts > 0){ addScore(n.pts); floatText('+' + fmt(n.pts), cx(n.c), cy(n.r), n.color); }
    if (w === 0) Sound.pop(G.combo);
    updateHUD();
    await wait(w < waves.length - 1 ? .13 : .23);
  }
  for (const k of inClear){ const r = Math.floor(k / COLS), c = k % COLS; G.grid[r][c] = null; }
  let spawned = false;
  for (const g of groups){
    if (!g.spawn) continue;
    const s = g.spawn, cd = makeCandy(s.type, s.special);
    cd.x = s.c; cd.y = s.r; cd.scale = 0;
    G.grid[s.r][s.c] = cd;
    tween(cd, { scale:1 }, .35, Ease.outBack);
    sparkles(cx(s.c), cy(s.r), 10, 1.4);
    if (s.special === 'bomb') floatText('Every colour!', cx(s.c), cy(s.r) - cell * .5, '#fff', .36);
    spawned = true;
  }
  if (spawned){ Sound.special(); await wait(.16); }
  updateHUD();
}

/* ---------- Timer + clock candies ---------- */
const CLOCK_SECS = 5, CLOCK_CHANCE = .022, CLOCK_MAX = 2;
function clockCount(){
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){ const cd = G.grid[r][c]; if (cd && cd.clock && !cd.dying) n++; }
  return n;
}
function addTime(sec, x, y){
  G.timeLeft += sec; G.timeAdded += sec;
  floatText(`+${sec}s`, x, y - cell * .15, '#ffd100', .5);
  sparkles(x, y, 8, 1.2); Sound.timeBonus();
  const b = $('timeBadge'); b.classList.remove('plus'); void b.offsetWidth; b.classList.add('plus');
  updateTimer();
}
function updateTimer(){
  const t = Math.max(0, G.timeLeft), sec = Math.ceil(t - 1e-6);
  const el = $('hudTime');
  if (sec !== G.shownSec){
    G.shownSec = sec; el.textContent = sec; el.classList.toggle('wide', sec >= 100);
    if (G.state === 'playing' && sec > 0 && sec <= 10) Sound.tick(sec <= 5);
  }
  $('timeFill').style.width = Math.min(100, t / G.def.time * 100) + '%';
  const low = sec <= 10 && G.state === 'playing';
  $('timeBadge').classList.toggle('low', low);
  $('timeFill').classList.toggle('low', low);
  $('gameScreen').classList.toggle('hurry', sec <= 5 && G.state === 'playing');
}
function tickTimer(dt){
  if (G.state !== 'playing') return;
  G.playTime += dt;
  G.timeLeft = Math.max(0, G.timeLeft - dt);
  updateTimer();
  // out of time: finish now if the board is still, otherwise the running move ends the level (checkEnd)
  if (G.timeLeft <= 0 && !G.busy) timeUp();
}
/* ---------- Gravity / refill ---------- */
function fall(cd, r, c){
  const dist = Math.max(0, r - cd.y);
  const dur = .1 + Math.sqrt(dist) * .1;
  return tween(cd, { y:r }, dur, Ease.inQuad, c * .012).then(() => {
    cd.sx = 1.14; cd.sy = .84; Sound.land();
    tween(cd, { sx:1, sy:1 }, .24, Ease.outBack);
  });
}
async function applyGravity(){
  const ps = [];
  for (let c = 0; c < COLS; c++){
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--){
      const cd = G.grid[r][c];
      if (cd){ if (r !== write){ G.grid[write][c] = cd; G.grid[r][c] = null; ps.push(fall(cd, write, c)); } write--; }
    }
    const missing = write + 1;
    for (let r = write; r >= 0; r--){
      const cd = makeCandy(randType()); cd.x = c; cd.y = r - missing - .3;
      if (G.state === 'playing' && Math.random() < CLOCK_CHANCE && clockCount() < CLOCK_MAX) cd.clock = true;
      G.grid[r][c] = cd; ps.push(fall(cd, r, c));
    }
  }
  if (ps.length) await Promise.all(ps);
}
async function cascade(){
  while (true){
    await applyGravity();
    const groups = findGroups(null);
    if (!groups.length) break;
    G.combo++;
    if (G.combo >= 2){ showWord(COMBO_WORDS[Math.min(G.combo - 2, COMBO_WORDS.length - 1)]); Sound.combo(G.combo); }
    await clearStep(groups);
  }
  if (!findMoves().length) await shuffleBoard();
}
async function shuffleBoard(){
  showWord('Shuffle.'); Sound.shuffle();
  await wait(.5);
  const list = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) list.push(G.grid[r][c]);
  let ok = false;
  for (let t = 0; t < 300 && !ok; t++){
    shuffleArr(list);
    let i = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) G.grid[r][c] = list[i++];
    ok = !findGroups(null).length && findMoves().length > 0;
  }
  if (!ok){
    generateBoard();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){ const cd = G.grid[r][c]; cd.scale = 0; tween(cd, { scale:1 }, .4, Ease.outBack, rand(0, .2)); }
    await wait(.6); return;
  }
  const ps = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
    const cd = G.grid[r][c];
    ps.push(tween(cd, { x:c, y:r }, .6, Ease.inOutQuad, rand(0, .12)));
  }
  await Promise.all(ps);
}

/* ---------- Swapping ---------- */
async function trySwap(r1, c1, r2, c2){
  if (G.busy || G.state !== 'playing' || G.paused) return;
  const A = G.grid[r1][c1], B = G.grid[r2][c2];
  if (!A || !B) return;
  G.busy = true; G.hint = null; G.selected = null;
  Sound.swap();
  await Promise.all([tween(A, { x:c2, y:r2 }, .17, Ease.inOutQuad), tween(B, { x:c1, y:r1 }, .17, Ease.inOutQuad)]);
  G.grid[r1][c1] = B; G.grid[r2][c2] = A;
  const isCombo = A.special === 'bomb' || B.special === 'bomb' || (A.special !== 'none' && B.special !== 'none');
  let groups = [];
  if (!isCombo){
    groups = findGroups([[r2, c2], [r1, c1]]);
    if (!groups.length){
      Sound.invalid();
      await Promise.all([tween(A, { x:c1, y:r1 }, .2, Ease.inOutQuad), tween(B, { x:c2, y:r2 }, .2, Ease.inOutQuad)]);
      G.grid[r1][c1] = A; G.grid[r2][c2] = B;
      G.busy = false; G.lastAction = G.time; return;
    }
  }
  G.combo = 1; updateHUD();
  if (isCombo) await doCombo(A, r2, c2, B, r1, c1);
  else await clearStep(groups);
  await cascade();
  await checkEnd();
  if (G.state === 'playing'){ G.busy = false; G.lastAction = G.time; }
}
async function doCombo(A, ar, ac, B, br, bc){
  const sa = A.special, sb = B.special;
  if (sa === 'bomb' && sb === 'bomb'){
    A.fxSpecial = 'nuke';
    showWord('Well, well.');
    await clearStep([], [[ar, ac], [br, bc]], new Set([B.id])); return;
  }
  if (sa === 'bomb' || sb === 'bomb'){
    const bomb = sa === 'bomb' ? A : B, other = sa === 'bomb' ? B : A;
    const bp = bomb === A ? [ar, ac] : [br, bc], op = other === A ? [ar, ac] : [br, bc];
    if (other.special === 'none'){ bomb.target = other.type; await clearStep([], [bp]); return; }
    const targets = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
      const cd = G.grid[r][c];
      if (cd && cd !== other && cd.type === other.type && cd.special === 'none') targets.push([r, c]);
    }
    addFx({ kind:'lightning', r:bp[0], c:bp[1], targets, color:other.type });
    for (const [r, c] of targets){
      const cd = G.grid[r][c];
      cd.special = other.special === 'wrap' ? 'wrap' : (Math.random() < .5 ? 'h' : 'v');
      cd.scale = 1.45; tween(cd, { scale:1 }, .35, Ease.outBack);
      sparkles(cx(c), cy(r), 4);
    }
    Sound.special();
    await wait(.65);
    await clearStep([], [bp, op, ...targets], new Set([bomb.id])); return;
  }
  const striped = s => s === 'h' || s === 'v';
  if (striped(sa) && striped(sb)) A.fxSpecial = 'cross';
  else if (sa === 'wrap' && sb === 'wrap') A.radius = 2;
  else A.fxSpecial = 'bigcross';
  await clearStep([], [[ar, ac], [br, bc]], new Set([B.id]));
}


/* ---------- Boosters (tap one, then tap the board) ---------- */
const BOOSTERS = [
  { id:'hammer', name:'Hammer', tip:'Tap a candy to smash it', icon:() => ICON_HAMMER },
  { id:'row', name:'Row clear', tip:'Tap a row to clear it', icon:() => ICON_ROW },
  { id:'col', name:'Column clear', tip:'Tap a column to clear it', icon:() => ICON_COL },
  { id:'swirl', name:'Colour clear', tip:'Tap a candy to clear its colour', icon:() => `<img src="${candyIcon(0, 'bomb')}" alt="">` },
];
function renderBoosters(){
  const wrap = $('boosters');
  if (!wrap.children.length){
    for (const b of BOOSTERS){
      const el = document.createElement('button');
      el.className = 'sq booster'; el.id = 'bst-' + b.id; el.setAttribute('aria-label', b.name);
      el.innerHTML = b.icon() + '<span class="badge"></span>';
      el.onclick = () => onBooster(b.id);
      wrap.appendChild(el);
    }
  }
  for (const b of BOOSTERS){
    const el = $('bst-' + b.id), n = (G.boosters || {})[b.id] || 0;
    el.classList.toggle('active', G.activeBooster === b.id);
    el.classList.toggle('empty', n <= 0);
    el.querySelector('.badge').textContent = n;
  }
  const ab = BOOSTERS.find(b => b.id === G.activeBooster), tip = $('boosterTip');
  if (ab) tip.textContent = ab.tip;
  tip.classList.toggle('show', !!ab);
}
let toastTimer = 0;
function toast(msg){
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function onBooster(id){
  Sound.init();
  if (G.state !== 'playing' || G.busy || G.paused) return;
  const b = BOOSTERS.find(x => x.id === id);
  if (G.activeBooster === id){ G.activeBooster = null; renderBoosters(); Sound.click(); return; }
  if ((G.boosters[id] || 0) <= 0){ Sound.invalid(); toast(`${b.name} already used`); return; }
  G.activeBooster = id; G.selected = null; G.hint = null;
  Sound.select(); renderBoosters();
}
async function useBooster(id, r, c){
  if (G.busy || G.state !== 'playing' || !G.grid[r][c]) return;
  G.busy = true; G.activeBooster = null; G.boosters[id]--; G.hint = null; G.selected = null;
  renderBoosters();
  G.combo = 1;
  if (id === 'hammer'){
    shake(7); Sound.boom(); sparkles(cx(c), cy(r), 12, 1.6);
    await clearStep([], [[r, c]]);
  } else if (id === 'row' || id === 'col'){
    addFx({ kind:'beam', dir:id === 'row' ? 'h' : 'v', r, c, color:-1 });
    const cells = [];
    for (let i = 0; i < 8; i++) cells.push(id === 'row' ? [r, i] : [i, c]);
    await clearStep([], cells);
  } else {
    const cd = G.grid[r][c], color = cd.type >= 0 ? cd.type : mostCommonColor();
    const targets = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++){ const o = G.grid[y][x]; if (o && o.type === color) targets.push([y, x]); }
    addFx({ kind:'lightning', r, c, targets, color });
    await wait(.4);
    await clearStep([], targets);
  }
  await cascade();
  await checkEnd();
  if (G.state === 'playing'){ G.busy = false; G.lastAction = G.time; }
}

/* ---------- Win / lose ---------- */
function goalsMet(){
  return G.goals.every(g => g.kind === 'score' ? G.score >= g.target : g.kind === 'collect' ? g.got >= g.need : g.left <= 0);
}
// Score levels run until the clock hits zero; collect / frosting levels end as soon as the goals are met.
async function checkEnd(){
  const hasObjective = KIOSK.endOnTarget || G.goals.some(g => g.kind !== 'score');
  if (hasObjective && goalsMet()){ await bonusPhase(); return finishWin(); }
  if (G.timeLeft <= 0) return timeUp();
}
async function timeUp(){
  if (G.state !== 'playing') return;
  G.state = 'timeup'; G.busy = true; G.selected = null; G.hint = null;
  if (G.activeBooster){ G.activeBooster = null; renderBoosters(); }
  updateTimer();
  showWord('Time’s up.'); Sound.timeUp(); shake(4);
  await wait(1.3);
  await detonateSpecials();          // leftover striped / wrapped candies still go off and score
  if (goalsMet()){ await wait(.3); return finishWin(); }
  return finishLose();
}
// Goals met with time to spare: every 3 seconds left becomes a special candy, then they all go off.
async function bonusPhase(){
  G.state = 'bonus'; G.selected = null; G.hint = null;
  G.bonusSecs = Math.ceil(G.timeLeft - 1e-6);
  updateTimer();
  await wait(.35);
  let secs = G.bonusSecs;
  if (secs > 0){
    showWord('Time bonus.'); Sound.combo(5);
    await wait(.9);
    while (secs > 0){
      const take = Math.min(3, secs), pts = take * 50;
      secs -= take; G.timeLeft = secs; updateTimer();
      const cands = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){ const cd = G.grid[r][c]; if (cd && cd.special === 'none') cands.push([r, c]); }
      addScore(pts);
      if (cands.length){
        const [r, c] = pick(cands), cd = G.grid[r][c];
        cd.special = Math.random() < .25 ? 'wrap' : (Math.random() < .5 ? 'h' : 'v');
        cd.scale = 1.6; tween(cd, { scale:1 }, .3, Ease.outBack);
        sparkles(cx(c), cy(r), 6, 1.2);
        floatText('+' + pts, cx(c), cy(r) - cell * .3, '#fff6a8', .34);
      }
      Sound.bonus(); updateHUD();
      await wait(.13);
    }
    await wait(.35);
  }
  await detonateSpecials();
}
async function detonateSpecials(){
  for (let guard = 0; guard < 12; guard++){
    const sp = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){ const cd = G.grid[r][c]; if (cd && cd.special !== 'none') sp.push([r, c]); }
    if (!sp.length) break;
    G.combo = 1;
    await clearStep([], sp);
    await cascade();
  }
}
// Saves the round in Laravel and resolves to today's high score across every kiosk.
// Offline, it falls back to today's high score on this kiosk (kept in localStorage, resets each day).
async function recordRound(won, stars){
  const d = Save.data, day = todayKey();
  if (d.hsDay !== day){ d.hsDay = day; d.hs = 0; }
  const localNewBest = G.score > (d.hs || 0);
  if (localNewBest) d.hs = G.score;
  Save.store();
  const saved = await recordPlay(CONFIG, {
    score: Math.round(G.score), won, duration_seconds: Math.round(G.playTime),
    stats: { stars, time_added: G.timeAdded, time_bonus: G.bonusSecs },
  });
  return saved || { todayBest: d.hs, isNewBest: localNewBest };
}
function resultsHTML(todayBest){
  const cells = [['Target', fmt(KIOSK.target)], ['Time collected', `+${G.timeAdded}s`], ['Today’s best', fmt(todayBest)]];
  if (G.bonusSecs > 0) cells.splice(2, 0, ['Time bonus', `${G.bonusSecs}s`]);
  return `<div class="results${cells.length > 3 ? ' four' : ''}">${cells.map(([k, v]) => `<div class="res"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
}
const BTNS_AFTER = () => [{ label:'Play again', cls:'', fn:startRound }, { label:'Done', cls:'small alt', fn:showTitle }];
function finishWin(){
  G.state = 'won'; G.busy = true; kioskTouch();
  const s = G.def.stars;
  const stars = G.score >= s[2] ? 3 : G.score >= s[1] ? 2 : 1;
  const saved = recordRound(true, stars);
  Sound.win(); launchConfetti();
  const round = G.round;
  setTimeout(async () => {
    const { todayBest, isNewBest: newBest } = await saved;
    if (G.round !== round || G.state !== 'won') return;
    showModal(`<h2>You win.</h2>
      <div class="stars-row"><div class="st" id="ws0">${STAR(true, MARKS[0])}</div><div class="st" id="ws1">${STAR(true, MARKS[1])}</div><div class="st" id="ws2">${STAR(true, MARKS[2])}</div></div>
      <div class="final-score win">${fmt(G.score)}</div>
      <p>${escapeHtml(KIOSK.winText)}</p>
      ${newBest ? `<div class="win-extras"><span class="badge-best">Today’s high score</span></div>` : ''}
      ${resultsHTML(todayBest)}`, BTNS_AFTER());
    for (let i = 0; i < stars; i++) setTimeout(() => { const el = $('ws' + i); if (el){ el.classList.add('on'); Sound.star(i); } }, 380 + i * 400);
  }, 900);
}
function finishLose(){
  G.state = 'lost'; G.busy = true; kioskTouch();
  const saved = recordRound(false, 0);
  Sound.lose();
  const round = G.round;
  setTimeout(async () => {
    const { todayBest, isNewBest: newBest } = await saved;
    if (G.round !== round || G.state !== 'lost') return;
    showModal(`<h2>${G.score >= KIOSK.target * .7 ? 'So close.' : 'Not today.'}</h2>
      <div class="final-score">${fmt(G.score)}</div>
      <p>You needed <b>${fmt(KIOSK.target)}</b> points. ${escapeHtml(KIOSK.loseText)}</p>
      ${newBest ? `<div class="win-extras"><span class="badge-best">Today’s high score</span></div>` : ''}
      ${resultsHTML(todayBest)}`, BTNS_AFTER());
  }, 700);
}

/* =========================================================
   Level start / HUD
   ========================================================= */
function startRound(){
  hideModal(); kioskTouch();
  tweens.length = 0; fxList.length = 0; particles.length = 0; texts.length = 0; words.length = 0;
  G.round = (G.round || 0) + 1;
  G.level = 1; G.def = kioskRound();
  G.numColors = G.def.colors;
  G.score = 0; G.shownScore = 0; G.combo = 0;
  G.timeLeft = G.def.time; G.shownSec = -1; G.timeAdded = 0; G.bonusSecs = 0; G.playTime = 0;
  G.busy = true; G.state = 'intro'; G.selected = null; G.hint = null; G.paused = false; G.shake = 0;
  G.boosters = Object.fromEntries(BOOSTERS.map(b => [b.id, KIOSK.boosters])); G.activeBooster = null;
  G.ice = Array.from({ length:ROWS }, (_, r) => Array.from({ length:COLS }, (_, c) => G.def.ice ? (+G.def.ice[r][c] || 0) : 0));
  const iceTotal = G.ice.flat().reduce((a, b) => a + b, 0);
  G.goals = G.def.goals.map(g =>
    g.kind === 'score' ? { kind:'score', target:G.def.stars[0] } :
    g.kind === 'collect' ? { kind:'collect', color:g.color, need:g.need, got:0 } :
    { kind:'ice', total:iceTotal, left:iceTotal });
  generateBoard();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) G.grid[r][c].y = r - ROWS - 1;
  showScreen('gameScreen');
  buildHUD(); updateHUD();
  layout();
  showModal(`<h2>${fmt(KIOSK.target)} to win</h2>
    <p>You have ${G.def.time} seconds.<br>Match a +${CLOCK_SECS}s candy for more time.</p>`,
    [{ label:'Start', cls:'big', fn:dropIn }]);
}
const startLevel = startRound;   // kept for the ?debug test hook
async function dropIn(){
  hideModal();
  Sound.drop();
  const ps = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
    ps.push(tween(G.grid[r][c], { y:r }, .55 + (ROWS - r) * .02, Ease.outBounce, c * .035 + (ROWS - 1 - r) * .03));
  await Promise.all(ps);
  G.state = 'playing'; G.busy = false; G.lastAction = G.time;
}
function buildHUD(){
  $('hudScore').textContent = '0';
  const box = $('hudGoals'); box.innerHTML = '';
  G.goals.forEach((g, i) => {
    const el = document.createElement('div'); el.className = 'goal'; el.id = 'goal' + i;
    const icon = g.kind === 'score' ? '' : `<img src="${g.kind === 'collect' ? candyIcon(g.color) : iceIcon()}" alt="">`;
    el.innerHTML = `${icon}<div class="cnt"></div>`;
    box.appendChild(el);
  });
  const s = G.def.stars;
  [s[0] / s[2], s[1] / s[2], .97].forEach((p, i) => { const mk = $('mk' + i); mk.style.left = (p * 100) + '%'; mk.innerHTML = STAR(false); mk.classList.remove('on'); });
  renderBoosters();
}
function updateHUD(){
  updateTimer();
  G.goals.forEach((g, i) => {
    const el = $('goal' + i); if (!el) return;
    let txt, done;
    if (g.kind === 'score'){ txt = fmt(g.target); done = G.score >= g.target; }
    else if (g.kind === 'collect'){ txt = Math.max(0, g.need - g.got); done = g.got >= g.need; }
    else { txt = g.left; done = g.left <= 0; }
    const cnt = el.querySelector('.cnt');
    if (cnt.textContent !== String(txt)){
      cnt.textContent = txt;
      if (g.kind !== 'score'){ el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    }
    el.classList.toggle('done', !!done);
  });
  const s = G.def.stars;
  $('scoreFill').style.width = Math.min(100, G.score / s[2] * 100) + '%';
  s.forEach((v, i) => {
    const mk = $('mk' + i), on = G.score >= v;
    if (on !== mk.classList.contains('on')){ mk.classList.toggle('on', on); mk.innerHTML = STAR(on, MARKS[i]); }
  });
}

/* =========================================================
   Rendering
   ========================================================= */
function drawCandy(cd, t){
  if (cd.y < -1.2 || cd.alpha <= .01 || cd.scale <= .01) return;
  let x = cx(cd.x), y = cy(cd.y), s = cd.scale;
  const sel = G.selected && G.grid[G.selected.r][G.selected.c] === cd;
  if (sel) s *= 1.1 + .05 * Math.sin(t * 9);
  if (G.hint && !G.busy && G.state === 'playing'){
    const { a, b } = G.hint, k = Math.max(0, Math.sin(t * 7)) * .13 * cell;
    if (G.grid[a.r][a.c] === cd){ x += (b.c - a.c) * k; y += (b.r - a.r) * k; }
    else if (G.grid[b.r][b.c] === cd){ x += (a.c - b.c) * k; y += (a.r - b.r) * k; }
  }
  if (cd.special === 'wrap' || cd.special === 'bomb'){
    const pulse = .5 + .5 * Math.sin(t * 4 + cd.id);
    const gl = bctx.createRadialGradient(x, y, 0, x, y, cell * .62);
    const col = cd.special === 'bomb' ? '#ffffff' : COLORS[cd.type].light;
    gl.addColorStop(0, hexA(col, .55 * cd.alpha)); gl.addColorStop(1, hexA(col, 0));
    bctx.fillStyle = gl; bctx.globalAlpha = .5 + .5 * pulse;
    bctx.beginPath(); bctx.arc(x, y, cell * .62, 0, TAU); bctx.fill(); bctx.globalAlpha = 1;
  }
  bctx.save();
  bctx.globalAlpha = cd.alpha;
  bctx.translate(x, y + (1 - cd.sy) * cell * .38);
  let rot = cd.rot;
  if (rot) bctx.rotate(rot);
  bctx.scale(s * cd.sx, s * cd.sy);
  bctx.drawImage(getSprite(cd.type, cd.special), -cell / 2, -cell / 2, cell, cell);
  bctx.restore();
  if (cd.clock) drawClockBadge(x, y, s, cd.alpha, t, cd.id);
}
// "+5s" pill on clock candies (top-right corner, gently bobbing)
function drawClockBadge(x, y, s, a, t, id){
  const h = cell * .32 * s, w = h * 1.7, bob = Math.sin(t * 5 + id) * cell * .025;
  const bx = x + cell * .44 * s - w, by = y - cell * .47 * s + bob;
  const g = bctx;
  g.save(); g.globalAlpha = a;
  roundRectPath(g, bx, by, w, h, h / 2);
  g.fillStyle = '#591f05'; g.fill(); g.lineWidth = h * .1; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${h * .8}px ${SANS}`;
  g.fillText(`+${CLOCK_SECS}s`, bx + w / 2, by + h * .54);
  g.restore();
}
function drawCellGlow(r, c, t, color){
  const p = .5 + .5 * Math.sin(t * 6);
  roundRectPath(bctx, c * cell + 3, r * cell + 3, cell - 6, cell - 6, cell * .2);
  bctx.fillStyle = hexA(color, .18 + .14 * p); bctx.fill();
  bctx.lineWidth = cell * .045; bctx.strokeStyle = hexA(color, .55 + .35 * p); bctx.stroke();
}
function drawFx(){
  const g = bctx, W = cell * COLS, H = cell * ROWS;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const f of fxList){
    const p = f.life / f.max, e = 1 - p;
    const col = f.color >= 0 && COLORS[f.color] ? COLORS[f.color].base : '#ffffff';
    if (f.kind === 'beam' || f.kind === 'cross' || f.kind === 'bigcross'){
      const rows = f.kind === 'beam' ? (f.dir === 'h' ? [f.r] : []) : f.kind === 'cross' ? [f.r] : [f.r - 1, f.r, f.r + 1];
      const cols = f.kind === 'beam' ? (f.dir === 'v' ? [f.c] : []) : f.kind === 'cross' ? [f.c] : [f.c - 1, f.c, f.c + 1];
      const reach = Math.min(1, e * 4) * W;
      const h = cell * (.18 + .5 * p);
      for (const r of rows){
        if (r < 0 || r >= ROWS) continue;
        const y = cy(r), x0 = cx(f.c);
        const gr = g.createLinearGradient(0, y - h * 1.8, 0, y + h * 1.8);
        gr.addColorStop(0, hexA(col, 0)); gr.addColorStop(.5, hexA(col, .7 * p)); gr.addColorStop(1, hexA(col, 0));
        g.fillStyle = gr; g.fillRect(x0 - reach, y - h * 1.8, reach * 2, h * 3.6);
        const gw = g.createLinearGradient(0, y - h * .6, 0, y + h * .6);
        gw.addColorStop(0, 'rgba(255,255,255,0)'); gw.addColorStop(.5, `rgba(255,255,255,${p})`); gw.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gw; g.fillRect(x0 - reach, y - h * .6, reach * 2, h * 1.2);
        for (const s of [-1, 1]){ const hx = x0 + s * reach; const rg = g.createRadialGradient(hx, y, 0, hx, y, cell * .6);
          rg.addColorStop(0, `rgba(255,255,255,${p})`); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(hx - cell, y - cell, cell * 2, cell * 2); }
      }
      for (const c of cols){
        if (c < 0 || c >= COLS) continue;
        const x = cx(c), y0 = cy(f.r);
        const gr = g.createLinearGradient(x - h * 1.8, 0, x + h * 1.8, 0);
        gr.addColorStop(0, hexA(col, 0)); gr.addColorStop(.5, hexA(col, .7 * p)); gr.addColorStop(1, hexA(col, 0));
        g.fillStyle = gr; g.fillRect(x - h * 1.8, y0 - reach, h * 3.6, reach * 2);
        const gw = g.createLinearGradient(x - h * .6, 0, x + h * .6, 0);
        gw.addColorStop(0, 'rgba(255,255,255,0)'); gw.addColorStop(.5, `rgba(255,255,255,${p})`); gw.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gw; g.fillRect(x - h * .6, y0 - reach, h * 1.2, reach * 2);
        for (const s of [-1, 1]){ const hy = y0 + s * reach; const rg = g.createRadialGradient(x, hy, 0, x, hy, cell * .6);
          rg.addColorStop(0, `rgba(255,255,255,${p})`); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - cell, hy - cell, cell * 2, cell * 2); }
      }
    } else if (f.kind === 'blast' || f.kind === 'nuke'){
      const x = cx(f.c), y = cy(f.r);
      const R = f.kind === 'nuke' ? cell * (.5 + e * 9) : cell * (.4 + e * ((f.rad || 1) + 1.3));
      const fl = g.createRadialGradient(x, y, 0, x, y, R);
      fl.addColorStop(0, `rgba(255,255,255,${.85 * p})`); fl.addColorStop(.6, hexA(col, .4 * p)); fl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fl; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
      g.lineWidth = cell * .28 * p; g.strokeStyle = `rgba(255,240,200,${p})`;
      g.beginPath(); g.arc(x, y, R * .9, 0, TAU); g.stroke();
      if (f.kind === 'nuke'){ g.fillStyle = `rgba(255,255,255,${.5 * p * p})`; g.fillRect(0, 0, W, H); }
    } else if (f.kind === 'lightning'){
      const x0 = cx(f.c), y0 = cy(f.r);
      const shown = Math.ceil(f.targets.length * Math.min(1, e * 3.5));
      const lc = f.color >= 0 ? COLORS[f.color].light : '#ffffff';
      for (let i = 0; i < shown; i++){
        const [r, c] = f.targets[i], x1 = cx(c), y1 = cy(r);
        g.beginPath(); g.moveTo(x0, y0);
        const segs = 7;
        for (let s = 1; s < segs; s++){ const k = s / segs; g.lineTo(x0 + (x1 - x0) * k + rand(-.22, .22) * cell, y0 + (y1 - y0) * k + rand(-.22, .22) * cell); }
        g.lineTo(x1, y1);
        g.lineWidth = cell * .16; g.strokeStyle = hexA(lc, .35 * p); g.stroke();
        g.lineWidth = cell * .05; g.strokeStyle = `rgba(255,255,255,${p})`; g.stroke();
      }
      const rg = g.createRadialGradient(x0, y0, 0, x0, y0, cell * 1.2);
      rg.addColorStop(0, `rgba(255,255,255,${p})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x0, y0, cell * 1.2, 0, TAU); g.fill();
    }
  }
  g.restore();
}
function drawParticles(){
  const g = bctx;
  for (const p of particles){
    const a = Math.max(0, Math.min(1, p.life / p.max * 1.4));
    g.globalAlpha = a; g.fillStyle = p.color; g.strokeStyle = p.color;
    if (p.type === 'dot'){ g.beginPath(); g.arc(p.x, p.y, p.size * (.5 + .5 * a), 0, TAU); g.fill(); }
    else if (p.type === 'star'){ g.save(); g.translate(p.x, p.y); g.rotate(p.rot); sparkleShape(g, 0, 0, p.size * a); g.fill(); g.restore(); }
    else if (p.type === 'shard'){ g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -p.size); g.lineTo(p.size * .6, p.size * .5); g.lineTo(-p.size * .6, p.size * .4); g.closePath(); g.fill(); g.restore(); }
    else if (p.type === 'ring'){ const e = 1 - p.life / p.max; g.lineWidth = cell * .055 * (1 - e); g.beginPath(); g.arc(p.x, p.y, p.size * (.4 + e * .9), 0, TAU); g.stroke(); }
  }
  g.globalAlpha = 1;
}
// Text on the board is measured so it never runs past the board's edges (the canvas would cut it off).
// POP = the biggest the pop-in animation scales text, so there is room for it at full size.
const POP = 1.12;
function drawTexts(){
  const g = bctx, W = cell * COLS, H = cell * ROWS, pad = cell * .12;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const t of texts){
    const e = 1 - t.life / t.max;
    const s = e < .15 ? Ease.outBack(e / .15) : 1;
    const line = cell * .1;
    let fs = cell * t.size;
    g.font = `700 ${fs}px ${SERIF}`;
    let tw = g.measureText(t.text).width * POP + line;
    if (tw > W - pad * 2){ fs *= (W - pad * 2) / tw; tw = W - pad * 2; }
    const x = Math.min(Math.max(t.x, pad + tw / 2), W - pad - tw / 2);
    const y = Math.max(pad + fs * POP / 2, t.y - e * cell * .9);
    g.globalAlpha = Math.min(1, t.life / t.max * 2.5);
    g.font = `700 ${fs * s}px ${SERIF}`;
    g.lineWidth = line; g.strokeStyle = '#591f05'; g.strokeText(t.text, x, y);
    g.fillStyle = t.color; g.fillText(t.text, x, y);
  }
  g.globalAlpha = 1;
  for (const w of words){
    const s = w.t < .32 ? Ease.outBack(w.t / .32) : 1 + (w.t - .32) * .05;
    const a = w.t > w.dur - .35 ? Math.max(0, (w.dur - w.t) / .35) : 1;
    let fs = cell * 1.35;
    g.font = `700 ${fs}px ${SERIF}`;
    const tw = (g.measureText(w.text).width + fs * .2) * POP;   // text + outline, at its biggest
    if (tw > W - pad * 2) fs *= (W - pad * 2) / tw;
    g.save(); g.globalAlpha = a; g.translate(W / 2, H * .45 - w.t * cell * .25); g.scale(s, s);
    g.font = `700 ${fs}px ${SERIF}`;
    g.lineWidth = fs * .2; g.strokeStyle = '#591f05'; g.strokeText(w.text, 0, 0);
    g.fillStyle = '#fff'; g.fillText(w.text, 0, 0);
    g.restore();
  }
}
function renderBoard(t){
  const W = cell * COLS, H = cell * ROWS;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bctx.clearRect(0, 0, W, H);
  bctx.save();
  if (G.shake > .3) bctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  if (boardBg) bctx.drawImage(boardBg, 0, 0, W, H);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
    const l = G.ice[r] && G.ice[r][c];
    if (l > 0) bctx.drawImage(iceSprites[Math.min(2, l)], c * cell, r * cell, cell, cell);
  }
  if (G.selected) drawCellGlow(G.selected.r, G.selected.c, t, '#ffffff');
  if (G.hint && !G.busy && G.state === 'playing'){ drawCellGlow(G.hint.a.r, G.hint.a.c, t, '#ffd100'); drawCellGlow(G.hint.b.r, G.hint.b.c, t, '#ffd100'); }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){ const cd = G.grid[r] && G.grid[r][c]; if (cd) drawCandy(cd, t); }
  drawFx(); drawParticles(); drawTexts();
  bctx.restore();
}
function updateEffects(dt){
  for (let i = fxList.length - 1; i >= 0; i--){ fxList[i].life -= dt; if (fxList[i].life <= 0) fxList.splice(i, 1); }
  for (let i = particles.length - 1; i >= 0; i--){
    const p = particles[i];
    p.life -= dt; if (p.life <= 0){ particles.splice(i, 1); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.type === 'star'){ p.vx *= .96; p.vy *= .96; }
    if (p.rot != null) p.rot += p.vr * dt;
  }
  for (let i = texts.length - 1; i >= 0; i--){ texts[i].life -= dt; if (texts[i].life <= 0) texts.splice(i, 1); }
  for (let i = words.length - 1; i >= 0; i--){ words[i].t += dt; if (words[i].t >= words[i].dur) words.splice(i, 1); }
  G.shake *= Math.pow(.0015, dt);
}

/* =========================================================
   Confetti canvas (the backdrop itself is flat CSS colour)
   ========================================================= */
const fxCv = $('fx'), fxCtx = fxCv.getContext('2d');
let confetti = [], vw = 0, vh = 0, fxDPR = 1, fxK = 1;
function resizeFx(){
  vw = window.innerWidth; vh = window.innerHeight; fxDPR = Math.min(window.devicePixelRatio || 1, 2); fxK = remPx() / 16;
  fxCv.width = vw * fxDPR; fxCv.height = vh * fxDPR;
}
// a win rains lentils
function launchConfetti(){
  const k = fxK, imgs = COLORS.map((_, i) => makeCandyCanvas(i, 'none', Math.round(64 * k * fxDPR)));
  for (let i = 0; i < 80; i++) confetti.push({ x:rand(0, vw), y:rand(-vh * .8, -40 * k), vx:rand(-30, 30) * k, vy:rand(260, 460) * k,
    rot:rand(0, TAU), vr:rand(-4, 4), size:rand(34, 62) * k, img:pick(imgs), life:6 });
}
let confettiWasOn = false;
function drawConfetti(dt){
  if (!confetti.length){ if (confettiWasOn){ fxCtx.setTransform(1, 0, 0, 1, 0, 0); fxCtx.clearRect(0, 0, fxCv.width, fxCv.height); confettiWasOn = false; } return; }
  confettiWasOn = true;
  const g = fxCtx;
  g.setTransform(fxDPR, 0, 0, fxDPR, 0, 0); g.clearRect(0, 0, vw, vh);
  for (let i = confetti.length - 1; i >= 0; i--){
    const p = confetti[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.life <= 0 || p.y > vh + p.size){ confetti.splice(i, 1); continue; }
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, p.life);
    g.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size); g.restore();
  }
}

/* =========================================================
   Main loop
   ========================================================= */
let last = performance.now(), idleSpark = 0;
function frame(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  drawConfetti(dt);
  if ($('gameScreen').classList.contains('active')){
    if (!G.paused){
      G.time += dt;
      tickTimer(dt);
      updateTweens(dt);
      updateEffects(dt);
      if (G.state === 'playing' && !G.busy){
        if (!G.hint && G.time - G.lastAction > 6){ const ms = findMoves(); if (ms.length) G.hint = pick(ms); }
        idleSpark -= dt;
        if (idleSpark <= 0){
          idleSpark = rand(.25, .6);
          const r = randi(ROWS), c = randi(COLS);
          particles.push({ type:'star', x:cx(c) + rand(-.25, .25) * cell, y:cy(r) + rand(-.3, .1) * cell, vx:0, vy:0, g:0, life:.6, max:.6, size:cell * .1, rot:0, vr:3, color:'#fff' });
        }
      }
      const diff = G.score - G.shownScore;
      if (Math.abs(diff) > .5){ G.shownScore += diff * Math.min(1, dt * 9); $('hudScore').textContent = fmt(G.shownScore); }
      else if (G.shownScore !== G.score){ G.shownScore = G.score; $('hudScore').textContent = fmt(G.score); }
    }
    renderBoard(G.time);
  }
  requestAnimationFrame(frame);
}

/* =========================================================
   Input
   ========================================================= */
let drag = null;
function cellAt(e){
  const rc = canvas.getBoundingClientRect();
  return { r:Math.floor((e.clientY - rc.top) / rc.height * ROWS), c:Math.floor((e.clientX - rc.left) / rc.width * COLS) };
}
canvas.addEventListener('pointerdown', e => {
  Sound.init();
  if (G.state !== 'playing' || G.busy || G.paused) return;
  const { r, c } = cellAt(e);
  if (!inBounds(r, c)) return;
  if (G.activeBooster){ e.preventDefault(); useBooster(G.activeBooster, r, c); return; }
  G.hint = null; G.lastAction = G.time;
  drag = { r, c, x:e.clientX, y:e.clientY, done:false, id:e.pointerId };
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  if (!drag || drag.done || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, th = cell * .3;
  if (Math.abs(dx) < th && Math.abs(dy) < th) return;
  drag.done = true;
  let dr = 0, dc = 0;
  if (Math.abs(dx) > Math.abs(dy)) dc = Math.sign(dx); else dr = Math.sign(dy);
  G.selected = null;
  if (inBounds(drag.r + dr, drag.c + dc)) trySwap(drag.r, drag.c, drag.r + dr, drag.c + dc);
});
canvas.addEventListener('pointerup', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag; drag = null;
  if (d.done || G.state !== 'playing' || G.busy) return;
  const s = G.selected;
  if (s && s.r === d.r && s.c === d.c){ G.selected = null; return; }
  if (s && Math.abs(s.r - d.r) + Math.abs(s.c - d.c) === 1){ G.selected = null; trySwap(s.r, s.c, d.r, d.c); return; }
  G.selected = { r:d.r, c:d.c }; Sound.select();
});
canvas.addEventListener('pointercancel', () => { drag = null; });

/* =========================================================
   Screens & UI
   ========================================================= */
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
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

function todayKey(){ const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
let lastTouch = performance.now();
function kioskTouch(){ lastTouch = performance.now(); }
// Between guests (start screen up, no card open) the kiosk picks up settings saved in the admin panel.
const checkForNewSettings = watchForNewSettings(CONFIG, () => $('titleScreen').classList.contains('active') && $('modal').classList.contains('hidden'));
function showTitle(){
  hideModal(); G.state = 'idle'; G.paused = false; G.activeBooster = null; tweens.length = 0; confetti.length = 0;
  $('gameScreen').classList.remove('hurry');
  showScreen('titleScreen');
  const st = $('tsStage'); st.classList.remove('ready'); void st.offsetWidth; st.classList.add('ready');   // replay the entrance
  checkForNewSettings();
}
function openSettings(){
  const onGame = $('gameScreen').classList.contains('active');
  if (onGame && G.state === 'intro') return;
  const inGame = onGame && (G.state === 'playing' || G.state === 'bonus' || G.state === 'timeup');
  if (inGame){ G.paused = true; G.activeBooster = null; renderBoosters(); }
  const toggles = `<div class="toggles"><div class="tg"><button class="sq tgl-sfx" aria-label="Sound effects"></button><span>Sound</span></div><div class="tg"><button class="sq tgl-music" aria-label="Music"></button><span>Music</span></div></div>`;
  const btns = inGame
    ? [{ label:'Resume', cls:'', fn:() => { hideModal(); G.paused = false; } },
       { row:[{ label:'Restart', cls:'small alt', fn:startRound }, { label:'Quit', cls:'small alt', fn:showTitle }] }]
    : [{ label:'Close', cls:'', fn:hideModal },
       { label:'How to play', cls:'small alt', fn:howToPlay }];
  showModal(`<h2>${inGame ? 'Paused' : 'Settings'}</h2>${toggles}`, btns);
  bindToggles();
}
function howToPlay(){
  showModal(`<h2>How to play</h2><div class="howto">
    <div class="it"><img src="${candyIcon(0)}" alt=""><div>Swap two neighbours to line up 3 or more of one colour.</div></div>
    <div class="it"><img src="${candyIcon(4, 'h')}" alt=""><div>Match 4 for stripes. They clear a whole row or column.</div></div>
    <div class="it"><img src="${candyIcon(3, 'wrap')}" alt=""><div>Match an L or T for rings. They clear everything close by.</div></div>
    <div class="it"><img src="${candyIcon(0, 'bomb')}" alt=""><div>Match 5 for every colour. Swap it to clear one colour completely.</div></div>
    <div class="it"><div class="hi">${ICON_HAMMER}</div><div>Boosters: tap one, then tap the board.${KIOSK.boosters === 1 ? ' One use each.' : ''}</div></div>
    <div class="it"><div class="hi clock-pill">+${CLOCK_SECS}s</div><div>Match a +${CLOCK_SECS}s candy for more time.</div></div>
  </div>`, [{ label:'Got it', cls:'', fn:hideModal }]);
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
function buildTitle(){
  $('tsDare').innerHTML = `${fmt(KIOSK.target)} points. ${KIOSK.time} seconds.<br>No pressure.`;
  // reveal the title sprites together once they're decoded (fallback timer in case one is slow)
  const stage = $('tsStage'), go = () => stage.classList.add('ready');
  Promise.all([...stage.querySelectorAll('img')].map(i => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}))).then(go);
  setTimeout(go, 2500);
}
Save.load();
Sound.setSfx(Save.data.sfx !== false);
Sound.setMusic(Save.data.music !== false);
buildTitle();
bindToggles();
resizeFx();
$('btnGameMenu').innerHTML = $('btnTitleSettings').innerHTML = ICON_GEAR;
$('btnPlay').onclick = () => { Sound.init(); Sound.click(); startRound(); };
$('btnTitleSettings').onclick = () => { Sound.init(); Sound.click(); openSettings(); };
$('btnGameMenu').onclick = () => { Sound.click(); openSettings(); };
document.addEventListener('pointerdown', () => Sound.init(), { once:true });
// Kiosk idle return: an untouched start card, pause menu or result card goes back to the start screen
// so the next guest always begins from Play. (A guest who walks away mid-round just runs out of time.)
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, kioskTouch, true));
setInterval(() => {
  const idle = (performance.now() - lastTouch) / 1000;
  if (!$('gameScreen').classList.contains('active')){
    // a settings card left open on the start screen closes by itself
    if (!$('modal').classList.contains('hidden') && idle > KIOSK.menuIdle) hideModal();
    return;
  }
  const live = !G.paused && (G.state === 'playing' || G.state === 'bonus' || G.state === 'timeup');
  if (live) return;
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
    // stop the clock: open the pause menu if a level is running
    if ($('gameScreen').classList.contains('active') && !G.paused && (G.state === 'playing' || G.state === 'bonus' || G.state === 'timeup')) openSettings();
  } else Sound.resume();
});
window.addEventListener('resize', () => {
  resizeFx();
  if ($('gameScreen').classList.contains('active')) layout();
});
// candy art prints an m in the brand font, so repaint anything drawn before the font arrived
if (document.fonts) Promise.all([`700 20px ${SERIF}`, `700 20px ${SANS}`].map(f => document.fonts.load(f, 'm'))).catch(() => {}).then(() => {
  iconCache.clear();
  if ($('gameScreen').classList.contains('active')) layout();
});
requestAnimationFrame(t => { last = t; frame(t); });
// Debug hook for automated testing: open /games/choco-crush?debug
if (/[?&]debug\b/.test(location.search)) window.__game = { G, findMoves, trySwap, makeCandy, startLevel, dropIn, useBooster, onBooster, openSettings, showWord, floatText, words, texts, COMBO_WORDS, cell:() => cell, errors:[] };
