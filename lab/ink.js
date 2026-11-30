/* Water the way Leonardo drew it, in brown ink on the page: bundles of fine lines that run
   together and curl into whirlpools, a pale wash where the paper is wet, bubbles drawn as
   little circles, and a surface that breaks into curls as it drains away.
   Ink(canvas, W, H, DPR) answers to the same draw(o) as Water. */
window.Ink = function (cv, W, H, DPR) {
  const c = cv.getContext('2d');
  if (!c) return null;
  cv.width = Math.ceil(W * DPR); cv.height = Math.ceil(H * DPR);
  c.scale(DPR, DPR);
  const S = Math.min(W, H), diag = Math.hypot(W, H);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const INK = '74,45,28';

  // The wash: a pale brown, uneven, painted once small and stretched over the screen.
  const wash = document.createElement('canvas');
  wash.width = Math.ceil(W / 10) + 2; wash.height = Math.ceil(H / 10) + 2;
  const wc = wash.getContext('2d');
  wc.fillStyle = 'rgba(150,108,66,.5)'; wc.fillRect(0, 0, wash.width, wash.height);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * wash.width, y = rnd() * wash.height, r = (.05 + .14 * rnd()) * Math.max(wash.width, wash.height);
    const g = wc.createRadialGradient(x, y, 0, x, y, r), a = .15 + .3 * rnd();
    g.addColorStop(0, `rgba(120,80,45,${a})`); g.addColorStop(1, 'rgba(120,80,45,0)');
    wc.fillStyle = g; wc.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  let V = null, B = [], bub = [], spray = [], T = 0, HX = 0, HY = 0, DT = .63, VX = 0, VY = 0, CORE = 9;
  function spawn(x, y, age) {
    return { x, y, n: 3 + (rnd() * 3 | 0), len: 8 + (rnd() * 8 | 0), age, a: .42 + .4 * rnd(), wd: .75 + .55 * rnd() };
  }
  function setup(o) {
    HX = o.hx; HY = o.hy; DT = o.dt;
    // Whirlpools: a big pair either side of where the jet strikes, smaller ones around them.
    V = [];
    const add = (fx, fy, s, r) => V.push({ x: HX + fx * W, y: HY + fy * H, s, rc: r * S, ph: rnd() * 6 });
    add(-.24, .07, 1, .13); add(.24, .07, -1, .13);
    add(-.40, -.30, -1, .09); add(.40, -.27, 1, .09);
    add(-.37, .36, -1, .09); add(.38, .34, 1, .09);
    add(.02, .38, 1, .07); add(-.06, -.36, -1, .07);
    for (const v of V) {
      v.x += (rnd() - .5) * .05 * W; v.y += (rnd() - .5) * .05 * H;
      v.g = v.s * 240 * 2 * v.rc; v.cx = v.x; v.cy = v.y;
    }
    const sp = Math.max(56, Math.sqrt(W * H / 230));
    for (let y = -sp / 2; y < H + sp / 2; y += sp)
      for (let x = -sp / 2; x < W + sp / 2; x += sp) B.push(spawn(x + rnd() * sp, y + rnd() * sp, .3));
    for (let i = 0; i < 64; i++)
      bub.push({ x: HX + (rnd() - .5) * .3 * S, y: HY + (rnd() - .35) * .16 * S, r: 1.4 + 5.5 * rnd() ** 2, v: 50 + 150 * rnd(), w: rnd() * 6, d: .03 + .45 * rnd() });
    for (let i = 0; i < 90; i++) spray.push({ a: rnd() * 6.283, d: rnd(), l: 3 + 9 * rnd(), k: rnd() });
  }
  // The flow: first a twisting burst out of the nozzle, then the whirlpools, then falling.
  function vel(x, y) {
    let vx = 0, vy = 0; CORE = 9;
    const b = sm(0, .3, T);
    if (b < 1) {
      const dx = x - HX, dy = y - HY, r = Math.hypot(dx, dy) + 1;
      vx += (1 - b) * (dx * 300 - dy * 210) / r; vy += (1 - b) * (dy * 300 + dx * 210) / r;
    }
    if (b > 0) {
      for (const v of V) {
        const dx = x - v.cx, dy = y - v.cy, q = dx * dx + dy * dy, k = v.g / (q + v.rc * v.rc) * b, ka = Math.abs(k) * .3;
        vx += -dy * k - dx * ka; vy += dx * k - dy * ka;
        const cr = q / (v.rc * v.rc); if (cr < CORE) CORE = cr;
      }
      vy += 160 * sm(DT - .1, DT + .4, T);
    }
    VX = vx; VY = vy;
  }
  function trace(P, x, y, dir, n, step) {
    for (let i = 0; i < n; i++) {
      vel(x, y); let l = Math.hypot(VX, VY) || 1;
      const mx = x + dir * VX / l * step * .5, my = y + dir * VY / l * step * .5;
      vel(mx, my); l = Math.hypot(VX, VY) || 1;
      x += dir * VX / l * step; y += dir * VY / l * step;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40 || CORE < .03) break;
      P.push(x, y);
    }
  }
  let lastT = null;
  return {
    clear() { c.clearRect(0, 0, W, H); },
    draw(o) {
      if (!V) setup(o);
      T = o.t;
      const dt = lastT == null ? 0 : clamp(T - lastT, 0, .05); lastT = T;
      const lv = o.d0 + (o.d1 - o.d0) * clamp((T - o.dt) / o.dd) ** 2;
      const ys = x => lv + 16 * Math.sin(x / 150 + 2.2 * T) + 9 * Math.sin(x / 63 - 3.4 * T + 1.1) + 4 * Math.sin(x / 29 + 5.3 * T);
      const rj = 10 + diag * clamp(o.jet) ** 2.1;
      for (const v of V) {
        v.cx = v.x + 14 * Math.sin(.8 * T + v.ph);
        v.cy = v.y + 11 * Math.cos(.7 * T + v.ph) + 450 * Math.max(0, T - o.dt) ** 2;
      }
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalAlpha = clamp(o.fade);
      // Where is there water: inside the burst before it lands, below the surface after.
      const wet = () => {
        c.beginPath();
        if (T < 0) c.arc(HX, HY, rj, 0, 6.2832);
        else {
          c.moveTo(-10, ys(-10));
          for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, ys(x));
          c.lineTo(W + 10, H + 10); c.lineTo(-10, H + 10); c.closePath();
        }
      };
      // The paper, wet: the wash under the water, and a stain above it that dries.
      if (T >= 0 && lv > -40) {
        const st = [0, .1, .2, .35, .6];
        const lvAt = a => o.d0 + (o.d1 - o.d0) * clamp((T - a - o.dt) / o.dd) ** 2;
        const top = lvAt(.6), bot = Math.max(lv, top + 1);
        const g2 = c.createLinearGradient(0, top, 0, bot);
        for (const a of st) g2.addColorStop(clamp((lvAt(a) - top) / (bot - top)), `rgba(140,98,58,${.12 * Math.exp(-a / .22)})`);
        c.fillStyle = g2; c.fillRect(0, top, W, bot - top + 32);     // runs a little under the surface: a darker edge
      }
      if (lv < H + 30) {
        c.save(); wet(); c.clip();
        c.globalAlpha = clamp(o.fade) * (T < 0 ? .22 : .18 + .2 * Math.exp(-T / .18));
        c.drawImage(wash, 0, 0, wash.width * 10, wash.height * 10);
        c.restore();
        // The lines of the water.
        c.save(); wet(); c.clip();
        c.lineCap = 'round'; c.lineJoin = 'round';
        const step = 7;
        for (let i = 0; i < B.length; i++) {
          let b = B[i];
          vel(b.x, b.y);
          const sp = Math.hypot(VX, VY) || 1;
          b.x += VX * dt * .5; b.y += VY * dt * .5; b.age += dt;
          if (b.x < -60 || b.x > W + 60 || b.y < -60 || b.y > H + 60 || CORE < .05) { b = B[i] = spawn(rnd() * W, rnd() * H, 0); continue; }
          const nx = -VY / sp, ny = VX / sp;
          const grow = clamp(b.age / .3), n = Math.max(2, Math.round(b.len * (.25 + .75 * grow)));
          const al = b.a * clamp(b.age / .12 + .2) * (1 + .4 * (1 - sm(0, .3, T))), bw = 1 + .3 * (1 - sm(0, .3, T));   // the burst is drawn harder
          for (let j = 0; j < b.n; j++) {
            const off = (j - (b.n - 1) / 2) * 4.6, x0 = b.x + nx * off, y0 = b.y + ny * off;
            const F = [], Bk = [];
            trace(F, x0, y0, 1, n, step); trace(Bk, x0, y0, -1, n, step);
            c.beginPath();
            if (Bk.length) { c.moveTo(Bk[Bk.length - 2], Bk[Bk.length - 1]); for (let k = Bk.length - 4; k >= 0; k -= 2) c.lineTo(Bk[k], Bk[k + 1]); c.lineTo(x0, y0); }
            else c.moveTo(x0, y0);
            for (let k = 0; k < F.length; k += 2) c.lineTo(F[k], F[k + 1]);
            const edge = j == 0 || j == b.n - 1 ? .65 : 1;
            c.strokeStyle = `rgba(${INK},${Math.min(1, al * edge)})`; c.lineWidth = b.wd * bw * (edge < 1 ? .85 : 1);
            c.stroke();
          }
        }
        // Bubbles, as he drew them: small circles, rising.
        if (T > 0) {
          c.lineWidth = 1;
          for (const p of bub) {
            const age = T - p.d;
            if (age < 0) continue;
            const y = p.y - p.v * age - 20 * age * age, x = p.x + 7 * Math.sin(p.w + age * 5);
            if (y < -10) continue;
            c.strokeStyle = `rgba(${INK},${.75 * clamp(age / .08) * clamp(1.6 - age)})`;
            c.beginPath(); c.arc(x, y, p.r, 0, 6.2832); c.stroke();
          }
        }
        c.restore();
      }
      // The edge of the burst, with its spray.
      if (T < 0) {
        c.strokeStyle = `rgba(${INK},.7)`; c.lineWidth = 1.5;
        c.beginPath();
        for (let k = 0; k <= 96; k++) {
          const a = k / 96 * 6.2832, r = rj + 5 * Math.sin(7 * a + T * 30) + 3 * Math.sin(13 * a - T * 20);
          k ? c.lineTo(HX + r * Math.cos(a), HY + r * Math.sin(a)) : c.moveTo(HX + r * Math.cos(a), HY + r * Math.sin(a));
        }
        c.stroke();
        c.lineWidth = 1.1;
        for (const s of spray) {
          const r = rj + 8 + 40 * s.d * (.4 + o.jet), ca = Math.cos(s.a), sa = Math.sin(s.a);
          c.strokeStyle = `rgba(${INK},${.6 * (1 - s.d)})`;
          c.beginPath();
          if (s.k < .5) { c.arc(HX + r * ca, HY + r * sa, 1 + 2 * s.k, 0, 6.2832); }
          else { c.moveTo(HX + r * ca, HY + r * sa); c.lineTo(HX + (r + s.l) * ca, HY + (r + s.l) * sa); }
          c.stroke();
        }
      }
      // The surface as it falls: three lines, and curls where it breaks.
      if (T >= 0 && lv > -40 && lv < H + 40) {
        c.lineCap = 'round';
        for (const [dy, lw, a] of [[0, 2.2, .85], [6, 1.2, .45], [13, 1, .25]]) {
          c.strokeStyle = `rgba(${INK},${a})`; c.lineWidth = lw;
          c.beginPath(); c.moveTo(-10, ys(-10) + dy);
          for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, ys(x) + dy);
          c.stroke();
        }
        c.lineWidth = 1.6; c.strokeStyle = `rgba(${INK},.8)`;
        let p = ys(-6), q = ys(0);
        for (let x = 6; x <= W + 6; x += 6) {
          const r = ys(x);
          if (q < p && q <= r && ys(x - 36) > q + 5 && ys(x + 24) > q + 5) {   // a crest at x - 6: it curls over to the left
            const xc = x - 6, R = 15 + 7 * Math.sin(xc * .07), cx = xc, cy = q + R;
            c.beginPath();
            for (let k = 0; k <= 40; k++) {
              const th = -Math.PI / 2 - k / 40 * 1.2 * 6.2832, rr = R * (1 - .6 * k / 40);
              const X = cx + rr * Math.cos(th), Y = cy + rr * Math.sin(th);
              k ? c.lineTo(X, Y) : c.moveTo(X, Y);
            }
            c.stroke();
          }
          p = q; q = r;
        }
      }
      c.restore();
    }
  };
};
