/* The splash. Hover over "pressure washing" or "pressure-washed" (on a phone, tap it), and a
   red chalk figure comes out of the word, aims a pressure washer at you and fires. The water
   hits the glass, the page goes under, the water drains away in ink, and the figure goes home
   into the o of the name. Nothing plays unless asked for, and nothing at all with Reduce Motion. */
{
const SCRIPT = document.currentScript;
const AIM = SCRIPT.dataset.aim, REST = SCRIPT.dataset.rest, NOZ = SCRIPT.dataset.noz;
const NZ = (SCRIPT.dataset.nozzle || '.446,.2463').split(',').map(Number); // where the nozzle is in the picture, 0..1

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (t, a, b) => clamp((t - a) / (b - a));
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
const back = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const img = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

const name = document.querySelector('.home h1'), words = document.querySelectorAll('.wash');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let pics, busy = false;
const fetchPics = () => pics || (pics = Promise.all([img(AIM), img(REST), img(NOZ)]));  // only once someone shows interest
function start(word) {
  if (busy || calm.matches) return;
  busy = true;
  fetchPics().then(([a, r, n]) => a ? play(a, r || a, n, word) : busy = false);
}
for (const w of words) {
  let wait;
  w.addEventListener('pointerenter', e => { fetchPics(); if (e.pointerType == 'mouse') wait = setTimeout(start, 250, w); });
  w.addEventListener('pointerleave', () => clearTimeout(wait));
  w.addEventListener('click', () => { clearTimeout(wait); start(w); });
}
if (words.length && !calm.matches) document.documentElement.classList.add('washable');
window.replaySplash = () => words[0] && start(words[0]);

// The middle of a word on screen (its first line), or of one of its letters.
function point(el, i) {
  let b = el.getClientRects()[0] || el.getBoundingClientRect();
  const t = el.firstChild;
  if (i != null && t && t.nodeType == 3 && t.length > i) {
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); b = r.getBoundingClientRect();
  }
  return [b.left + b.width / 2, b.top + b.height * .52];   // halfway up the small letters, not the middle of the line
}

function play(aim, rest, noz, word) {
  const W = document.documentElement.clientWidth, H = innerHeight, diag = Math.hypot(W, H);
  const DPR = Math.min(devicePixelRatio || 1, 2);
  // A statue, about two thirds of the screen tall, standing in the middle.
  const FH = clamp(H * .66, 260, 760), FW = FH * aim.width / aim.height;
  const fx = W / 2 - FW / 2, fy = clamp((H - FH) / 2 + H * .03, 6, H - FH);
  const nx = fx + NZ[0] * FW, ny = fy + NZ[1] * FH, S = FH / 156;
  // Out of the word; home into the o of Youheng if the name is on screen, otherwise back into the word.
  const nm = name && point(name, 1), home = nm && nm[1] > 0 && nm[1] < H;
  const sink = home ? name : word;
  const main = document.querySelector('main');
  const pin = (el, zi, css = '') => {
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;z-index:${zi};pointer-events:none;${css}`;
    return document.body.appendChild(el);
  };
  const L1 = document.createElement('canvas'); L1.width = Math.ceil(W * DPR); L1.height = Math.ceil(H * DPR);
  const c = L1.getContext('2d'); c.scale(DPR, DPR); pin(L1, 2);
  const wet = 'blur(1.3px) sepia(.3)';   // wet paper
  const soak = pin(document.createElement('div'), 3, `visibility:hidden;clip-path:circle(0);-webkit-backdrop-filter:${wet};backdrop-filter:${wet}`);
  const L3 = pin(document.createElement('canvas'), 4);
  const sea = window.Ink && window.Ink(L3, W, H, DPR);
  if (!sea) { [L1, soak, L3].forEach(e => e.remove()); busy = false; return; }

  // Like a genie: the figure is cut into thin bands, each following a curve between where
  // it stands and a point in the text. g = 0 is standing, g = 1 is inside.
  function path([x, y]) {
    const d = Math.hypot(nx - x, ny - y) || 1, ux = (nx - x) / d, uy = (ny - y) / d;
    return { x, y, cx: x + ux * 160 * S - uy * 50 * S, cy: y + uy * 160 * S + ux * 50 * S };
  }
  const OUT = path(point(word)), IN = home ? path(nm) : OUT;
  function genie(im, g, headFirst, A) {
    const N = 56, lag = .9, P = [];
    for (let e = 0; e <= N; e++) {
      const d = e / N, p = ease(clamp(g * (1 + lag) - lag * (headFirst ? d : 1 - d))), u = 1 - p;
      const sx = fx + FW / 2, sy = fy + d * FH;
      P.push({ p, w: FW + (3 - FW) * p,
        x: u * u * sx + 2 * u * p * A.cx + p * p * A.x + 10 * S * Math.sin(d * 9 + g * 13) * Math.sin(Math.PI * p),
        y: u * u * sy + 2 * u * p * A.cy + p * p * A.y });
    }
    for (let e = 0; e < N; e++) {
      const A = P[e], B = P[e + 1];
      if (A.p == 1 && B.p == 1) continue;
      const len = Math.hypot(B.x - A.x, B.y - A.y), wd = (A.w + B.w) / 2;
      c.save(); c.translate((A.x + B.x) / 2, (A.y + B.y) / 2); c.rotate(Math.atan2(B.y - A.y, B.x - A.x) - Math.PI / 2);
      c.drawImage(im, 0, e / N * im.height, im.width, im.height / N, -wd / 2, -len / 2 - .4, wd, len + .8);
      c.restore();
    }
  }
  const stand = (im, sq) => c.drawImage(im, fx - FW * sq / 2, fy + FH * sq, FW * (1 + sq), FH * (1 - sq));
  const zoom = (k, j) => c.drawImage(aim, nx - (nx - fx) * k + j, ny - (ny - fy) * k, FW * k, FH * k);
  const nozzle = (R, j) => noz && c.drawImage(noz, nx + j - R, ny - R, 2 * R, 2 * R); // the tip is nearer to you, so it grows faster
  const shake = () => main && main.animate([{ transform: 'none' }, { transform: 'translate(-12px,7px)' }, { transform: 'translate(10px,-8px)' },
    { transform: 'translate(-6px,5px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'none' }], 480);

  // The timeline, in ms: out of the word 120–700, aims at 900, pushes in 1000–1300, fires at 1350,
  // the water hits the glass at 1470. Under water until 2100; the surface falls past the bottom by 2900;
  // the wet glass dries by 3400. The figure goes home 2800–3400.
  const HIT = 1470, D0 = 2100, DD = 800, LV0 = -220, LV1 = H + 140;
  const level = now => LV0 + (LV1 - LV0) * span(now, D0, D0 + DD) ** 2;
  const NR = FW * .06; // the nozzle's radius in the picture
  let t0, now = 0, last = 0, raf, over = false, hit = false, lit = false, parked = false, slow = 0, mask;
  function frame(ts) {
    if (over) return;
    if (t0 == null) t0 = ts;
    now = ts - t0;
    const dt = Math.min(50, now - last); last = now;
    const still = now >= 1650 && now < 2800;
    if (lit && !(still && parked)) c.clearRect(0, 0, W, H);
    lit = now > 120 && now < 3400;
    if (now > 1000 && now < HIT) { // the room goes quiet before the shot
      const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, diag * .62);
      v.addColorStop(0, 'rgba(70,44,24,0)'); v.addColorStop(1, `rgba(70,44,24,${.16 * ease(span(now, 1000, 1300))})`);
      c.fillStyle = v; c.fillRect(0, 0, W, H);
    }
    if (now < 120) {}
    else if (now < 700) genie(rest, 1 - ease(span(now, 120, 700)), false, OUT);
    else if (now < 900) stand(rest, .05 * Math.sin(Math.PI * span(now, 700, 900)));
    else if (now < 1000) stand(aim, .06 * (1 - back(span(now, 900, 1000))));
    else if (now < HIT) {
      const k = 1 + .45 * ease(span(now, 1000, 1300)), j = now > 1220 ? .012 * FW * Math.sin(now * 1.7) : 0;
      zoom(k, j);
      nozzle(NR * k * (2 * k - 1), j);
    }
    else if (now < 1650) zoom(1 + .45 * (1 - back(span(now, HIT, 1650))), 0);
    else if (still) { if (!parked) stand(aim, 0); }
    else if (now < 3400) genie(aim, ease(span(now, 2800, 3400)), true, IN);
    parked = still;
    sink.classList.toggle('glow', now > 3100 && now < 3450);   // the text takes the chalk in, then dries

    if (now >= 1350 && now < 3400) {
      const u = span(now, 1350, HIT), lv = level(now);
      if (now < HIT) { soak.style.visibility = ''; soak.style.clipPath = `circle(${10 + diag * u ** 2.1}px at ${nx}px ${ny}px)`; }
      else {
        if (!hit) { hit = true; soak.style.clipPath = 'none'; shake(); }
        if (dt > 45 && ++slow == 3) soak.style.webkitBackdropFilter = soak.style.backdropFilter = 'none';
        const o = Math.max(0, lv + 40), m = `linear-gradient(transparent ${lv + 40 - o}px,#000 ${lv + 70 - o}px)`;
        soak.style.transform = `translateY(${o}px)`;
        if (m != mask) soak.style.webkitMaskImage = soak.style.maskImage = mask = m;
        if (lv + 40 > H) soak.remove();
      }
      sea.draw({ jet: u, t: (now - HIT) / 1000, hx: nx, hy: ny, d0: LV0, d1: LV1, dt: (D0 - HIT) / 1000, dd: DD / 1000,
        fade: 1 - span(now, 3150, 3400), now });
    } else if (now >= 3400 && L3.isConnected) L3.remove();
    if (now < 3900) raf = requestAnimationFrame(frame); else end();
  }
  // A tap, a key or a scroll ends it early (but not a click on the word that started it).
  const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
  function end(e) {
    if (over || (e && e.type == 'pointerdown' && word.contains(e.target))) return;
    over = true; cancelAnimationFrame(raf);
    events.forEach(e => removeEventListener(e, end));
    sink.classList.remove('glow');
    for (const el of [L1, soak, L3]) { el.style.transition = 'opacity .3s'; el.style.opacity = 0; }
    setTimeout(() => { [L1, soak, L3].forEach(el => el.remove()); busy = false; }, 350);
  }
  setTimeout(() => events.forEach(e => addEventListener(e, end, { passive: true })), 50);
  raf = requestAnimationFrame(frame);
}
}
