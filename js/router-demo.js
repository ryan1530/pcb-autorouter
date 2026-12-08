/* 소개용 자동배선 시연. 2층 격자 A*로 넷을 차례로 배선하고, 그 과정을 캔버스에 애니메이션으로 그립니다.
   실제 PCB AutoRouter 엔진이 아니라 개념을 보여 주기 위한 간이 구현입니다. */
(function () {
  const W = 60, H = 34, CELL_MM = 0.5;
  const COL = { top: "#ff5a5f", bot: "#4da3ff", pad: "#ffd24a", chip: "#15171c", chipEdge: "#2b2f38" };

  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  /* ---- 이진 힙 ---- */
  class Heap {
    constructor() { this.k = []; this.v = []; }
    get size() { return this.k.length; }
    push(key, val) {
      const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
      while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
    }
    pop() {
      const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop();
      if (k.length) {
        k[0] = lk; v[0] = lv; let i = 0;
        for (;;) {
          let l = 2 * i + 1, r = l + 1, m = i;
          if (l < k.length && k[l] < k[m]) m = l;
          if (r < k.length && k[r] < k[m]) m = r;
          if (m === i) break;
          [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m;
        }
      }
      return top;
    }
  }

  /* ---- 배치 + 배선 ---- */
  function build(seed, netCount) {
    const R = rng(seed), chips = [];
    for (let t = 0; t < 400 && chips.length < 5; t++) {
      const w = 6 + Math.floor(R() * 4), h = 5 + Math.floor(R() * 5);
      const x = 3 + Math.floor(R() * (W - w - 6)), y = 3 + Math.floor(R() * (H - h - 6));
      if (chips.some(c => x < c.x + c.w + 7 && x + w + 7 > c.x && y < c.y + c.h + 5 && y + h + 5 > c.y)) continue;
      chips.push({ x, y, w, h, name: "U" + (chips.length + 1), pins: [] });
    }
    chips.forEach(c => {
      for (let y = c.y + 1; y < c.y + c.h - 1; y += 2) {
        c.pins.push({ x: c.x - 1, y, chip: c }); c.pins.push({ x: c.x + c.w, y, chip: c });
      }
    });
    // 넷: 서로 다른 칩의 핀을 짝짓기
    const all = chips.flatMap(c => c.pins);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const nets = [], used = new Set();
    for (const a of all) {
      if (nets.length >= netCount) break;
      if (used.has(a)) continue;
      const cands = all.filter(b => !used.has(b) && b !== a && b.chip !== a.chip);
      if (!cands.length) continue;
      cands.sort((p, q) => (Math.abs(p.x - a.x) + Math.abs(p.y - a.y)) - (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)));
      const b = cands[Math.floor(R() * Math.min(3, cands.length))];
      used.add(a); used.add(b); nets.push({ id: nets.length + 1, a, b, path: null });
    }
    return { chips, nets, used };
  }

  function route(model) {
    const { chips, nets, used } = model, N = W * H;
    const occ = [new Int16Array(N), new Int16Array(N)];        // 0 빈칸, -1 몸체/미사용 핀, >0 넷
    chips.forEach(c => { for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) occ[0][y * W + x] = occ[1][y * W + x] = -1; });
    chips.forEach(c => c.pins.forEach(p => { if (!used.has(p)) occ[0][p.y * W + p.x] = occ[1][p.y * W + p.x] = -1; }));
    nets.forEach(n => [n.a, n.b].forEach(p => { occ[0][p.y * W + p.x] = occ[1][p.y * W + p.x] = n.id; }));

    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    const VIA = 3.5;
    const order = [...nets].sort((p, q) => (Math.abs(p.a.x - p.b.x) + Math.abs(p.a.y - p.b.y)) - (Math.abs(q.a.x - q.b.x) + Math.abs(q.a.y - q.b.y)));
    let failed = 0;

    for (const net of order) {
      const free = (l, x, y) => x >= 0 && y >= 0 && x < W && y < H && (occ[l][y * W + x] === 0 || occ[l][y * W + x] === net.id);
      const gx = net.b.x, gy = net.b.y;
      const h = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
      const S = N * 2, g = new Float32Array(S).fill(1e9), prev = new Int32Array(S).fill(-1), closed = new Uint8Array(S);
      const heap = new Heap();
      for (let l = 0; l < 2; l++) { const s = (net.a.y * W + net.a.x) * 2 + l; g[s] = 0; heap.push(h(net.a.x, net.a.y), s); }
      let end = -1;
      while (heap.size) {
        const s = heap.pop(); if (closed[s]) continue; closed[s] = 1;
        const l = s & 1, c = s >> 1, x = c % W, y = (c / W) | 0;
        if (x === gx && y === gy) { end = s; break; }
        for (const [dx, dy, cost] of DIRS) {
          const nx = x + dx, ny = y + dy;
          if (!free(l, nx, ny)) continue;
          if (dx && dy && !(free(l, x + dx, y) && free(l, x, y + dy))) continue;   // 모서리 끼어들기 금지
          // 층 방향 선호: Top = 가로, Bottom = 세로
          const pen = (l === 0 ? (dy && !dx ? .6 : 0) : (dx && !dy ? .6 : 0));
          const ns = (ny * W + nx) * 2 + l, ng = g[s] + cost + pen;
          if (ng < g[ns]) { g[ns] = ng; prev[ns] = s; heap.push(ng + h(nx, ny), ns); }
        }
        if (free(1 - l, x, y) && free(l, x, y)) {                                  // 비아
          const ns = c * 2 + (1 - l), ng = g[s] + VIA;
          if (ng < g[ns]) { g[ns] = ng; prev[ns] = s; heap.push(ng + h(x, y), ns); }
        }
      }
      if (end < 0) { failed++; net.path = null; continue; }
      const pts = [];
      for (let s = end; s >= 0; s = prev[s]) { const c = s >> 1; pts.push({ x: c % W, y: (c / W) | 0, l: s & 1 }); }
      pts.reverse();
      pts.forEach(p => { occ[p.l][p.y * W + p.x] = net.id; });
      // 구간·비아로 분해
      // 진행 단위 = 칸(스텝). 구간마다 시작 스텝(off), 비아마다 발생 스텝(at)을 저장
      const segs = [], vias = []; let cur = [pts[0]], off = 0, len = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        if (a.l !== b.l) { segs.push({ l: a.l, pts: cur, off }); vias.push({ x: a.x, y: a.y, at: i }); cur = [b]; off = i; }
        else { cur.push(b); len += (a.x !== b.x && a.y !== b.y) ? 1.414 : 1; }
      }
      segs.push({ l: cur[0].l, pts: cur, off });
      net.path = { segs, vias, len, total: pts.length - 1 };
    }
    return failed;
  }

  function makeModel(seed) {
    // 전부 배선되고, 층 전환(비아)이 몇 개 보이는 배치를 찾을 때까지 시드를 바꿔 가며 시도
    let fallback = null;
    for (let t = 0; t < 60; t++) {
      const m = build(seed + t * 7919, 11);
      if (m.nets.length < 8 || route(m) !== 0) continue;
      const vias = m.nets.reduce((s, n) => s + n.path.vias.length, 0);
      if (vias >= 3 && vias <= 9) return m;
      fallback = fallback || m;
    }
    if (fallback) return fallback;
    const m = build(seed, 6); route(m); return m;
  }

  /* ---- 그리기 ---- */
  class Demo {
    constructor(canvas, hud) {
      this.cv = canvas; this.ctx = canvas.getContext("2d"); this.hud = hud;
      this.seed = 20240; this.show = { top: true, bot: true };
      this.progress = 0; this.raf = 0; this.running = false;
      this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.load(this.seed);
      new ResizeObserver(() => this.resize()).observe(canvas);
      this.resize();
    }
    load(seed) { this.model = makeModel(seed); this.progress = 0; this.updateHud(); this.draw(); }
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = this.cv.clientWidth;
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(w * H / W * dpr);
      this.k = this.cv.width / W; this.draw();
    }
    shuffle() { cancelAnimationFrame(this.raf); this.running = false; this.seed = (this.seed * 31 + 17) % 100000; this.load(this.seed); this.setBusy(false); }
    setBusy(b) { const r = document.getElementById("demoRun"); if (r) r.disabled = b; }
    run() {
      if (this.running) return;
      this.progress = 0; this.running = true; this.setBusy(true);
      const net = this.model.nets, totalLen = net.reduce((s, n) => s + (n.path ? n.path.total : 0), 0);
      const dur = this.reduced ? 1 : Math.min(6200, 1400 + totalLen * 38);
      const t0 = performance.now();
      const step = now => {
        const t = Math.min(1, (now - t0) / dur);
        this.progress = t;
        this.draw(); this.updateHud();
        if (t < 1) this.raf = requestAnimationFrame(step); else { this.running = false; this.setBusy(false); }
      };
      this.raf = requestAnimationFrame(step);
    }
    /* progress(0~1) → 넷별 그려진 길이 */
    drawnLen() {
      const nets = this.model.nets.filter(n => n.path), total = nets.reduce((s, n) => s + n.path.total, 0);
      let budget = this.progress * total; const out = new Map();
      for (const n of nets.sort((a, b) => a.path.total - b.path.total)) { out.set(n, Math.max(0, Math.min(n.path.total, budget))); budget -= n.path.total; }
      return out;
    }
    updateHud() {
      const d = this.drawnLen(); let done = 0, vias = 0, len = 0;
      for (const [n, l] of d) {
        if (this.progress <= 0) break;
        if (l >= n.path.total - 1e-6) done++;
        len += n.path.len * Math.min(1, l / n.path.total);
        vias += n.path.vias.filter(v => l >= v.at).length;
      }
      this.hud.nets.textContent = done + "/" + this.model.nets.length;
      this.hud.vias.textContent = vias;
      this.hud.len.textContent = Math.round(len * CELL_MM) + " mm";
    }
    draw() {
      const { ctx, k, model } = this; if (!k) return;
      ctx.clearRect(0, 0, this.cv.width, this.cv.height);
      const P = (x) => (x + .5) * k, lw = k * .34;
      // 칩
      model.chips.forEach(c => {
        ctx.fillStyle = COL.chip; ctx.strokeStyle = COL.chipEdge; ctx.lineWidth = Math.max(1, k * .08);
        ctx.beginPath(); ctx.roundRect(c.x * k, c.y * k, c.w * k, c.h * k, k * .5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.font = `600 ${k * .9}px ui-monospace, Consolas, monospace`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(c.name, (c.x + c.w / 2) * k, (c.y + c.h / 2) * k);
        ctx.beginPath(); ctx.arc((c.x + .8) * k, (c.y + .8) * k, k * .22, 0, 7); ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fill();
      });
      const drawn = this.drawnLen();
      // 에어와이어 (아직 안 그려진 넷)
      ctx.save(); ctx.setLineDash([k * .35, k * .45]); ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = Math.max(1, k * .08);
      model.nets.forEach(n => { const d = drawn.get(n) || 0; if (n.path && d >= n.path.total - 1e-6 && this.progress > 0) return;
        ctx.beginPath(); ctx.moveTo(P(n.a.x), P(n.a.y)); ctx.lineTo(P(n.b.x), P(n.b.y)); ctx.stroke(); });
      ctx.restore();
      // 선: 아래층 먼저
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = lw;
      for (const layer of [1, 0]) {
        if (!(layer === 0 ? this.show.top : this.show.bot)) continue;
        ctx.strokeStyle = layer === 0 ? COL.top : COL.bot; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = k * .9;
        ctx.globalAlpha = layer === 1 && this.show.top ? .85 : 1;
        ctx.beginPath();
        model.nets.forEach(n => {
          if (!n.path) return; const budget = drawn.get(n) || 0;
          for (const s of n.path.segs) {
            const own = s.pts.length - 1, useful = Math.min(own, Math.max(0, budget - s.off));
            if (useful <= 0 || s.l !== layer || s.pts.length < 2) continue;
            ctx.moveTo(P(s.pts[0].x), P(s.pts[0].y));
            const whole = Math.floor(useful);
            for (let i = 1; i <= whole; i++) ctx.lineTo(P(s.pts[i].x), P(s.pts[i].y));
            if (whole < own && useful > whole) { const a = s.pts[whole], b = s.pts[whole + 1], f = useful - whole; ctx.lineTo(P(a.x + (b.x - a.x) * f), P(a.y + (b.y - a.y) * f)); }
          }
        });
        ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      // 비아 (선이 거기까지 그려진 뒤)
      model.nets.forEach(n => {
        if (!n.path || !n.path.vias.length || this.progress === 0) return; const d = drawn.get(n) || 0;
        n.path.vias.filter(v => d >= v.at).forEach(v => { ctx.beginPath(); ctx.arc(P(v.x), P(v.y), k * .42, 0, 7); ctx.fillStyle = COL.pad; ctx.fill();
          ctx.beginPath(); ctx.arc(P(v.x), P(v.y), k * .17, 0, 7); ctx.fillStyle = "#050607"; ctx.fill(); });
      });
      // 핀
      model.chips.forEach(c => c.pins.forEach(p => { ctx.beginPath(); ctx.arc(P(p.x), P(p.y), k * .36, 0, 7); ctx.fillStyle = model.used.has(p) ? COL.pad : "#4a4d57"; ctx.fill(); }));
    }
  }

  window.RouterDemo = {
    init() {
      const cv = document.getElementById("demoCanvas"); if (!cv) return null;
      const demo = new Demo(cv, { nets: document.getElementById("hudNets"), vias: document.getElementById("hudVias"), len: document.getElementById("hudLen") });
      document.getElementById("demoRun").addEventListener("click", () => { if (demo.progress >= 1) { demo.progress = 0; } demo.run(); });
      document.getElementById("demoShuffle").addEventListener("click", () => demo.shuffle());
      [["layerTop", "top"], ["layerBot", "bot"]].forEach(([id, key]) => {
        const b = document.getElementById(id);
        b.addEventListener("click", () => { demo.show[key] = !demo.show[key]; b.setAttribute("aria-pressed", String(demo.show[key])); demo.draw(); });
      });
      // 화면에 들어오면 한 번 자동 실행
      new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { setTimeout(() => demo.run(), 500); o.disconnect(); } }, { threshold: .45 }).observe(cv);
      return demo;
    }
  };
})();
