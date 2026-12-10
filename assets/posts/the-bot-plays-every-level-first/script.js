/* Issue: "The Bot Plays Every Level First" (bear-io, part 2). Five widgets, vanilla JS, no requests
   beyond this post's own files. All data was dumped from the real bear-core simulation.
   1. beam         the bot's beam search over the fish gap, round by round, then its winning line
   2. fish-gap     12,160 human-style tries at the fish gap (wait time x jump pattern)
   3. ghost-race   all 21 recorded bot runs replayed and raced, with the medal times
   4. level-table  the balance table, chartable by column
   5. hut          a Golden Bean hut, roofed (before) and open (shipped), with the bot's results */
(function () {
  "use strict";
  const SCRIPT_SRC = document.currentScript && document.currentScript.src;
  if (!SCRIPT_SRC) return;
  const BASE = SCRIPT_SRC.replace(/script\.js(\?.*)?$/, "");
  const SVGNS = "http://www.w3.org/2000/svg";
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = (n) => n.toLocaleString("en-US");
  const cache = {};
  const getJSON = (f) => (cache[f] = cache[f] || fetch(BASE + f).then((r) => {
    if (!r.ok) throw new Error(f + " " + r.status);
    return r.json();
  }));

  function el(tag, cls, parent, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function svgEl(name, attrs, parent) {
    const n = document.createElementNS(SVGNS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function button(label, parent, pressed) {
    const b = el("button", "", parent, label);
    b.type = "button";
    if (pressed != null) b.setAttribute("aria-pressed", String(pressed));
    return b;
  }
  function onTheme(fn) {
    new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", fn);
  }
  function tokens(node) {
    const cs = getComputedStyle(node);
    const g = (k) => cs.getPropertyValue(k).trim();
    return {
      bg: g("--bg-2"), surface: g("--surface"), fg: g("--fg"), fg2: g("--fg-2"), muted: g("--muted"), line: g("--line"),
      gold: g("--accent"), green: g("--accent-2"), bad: g("--bt-bad"), water: g("--bt-water"), ground: g("--bt-ground"),
      murpin: g("--bt-murpin"), spawn: g("--bt-spawn"), bear: g("--bt-bear"),
      mg: g("--bt-medal-gold"), ms: g("--bt-medal-silver"), mb: g("--bt-medal-bronze"),
      ui: g("--font-ui") || "sans-serif",
    };
  }
  function mount(id, build) {
    const fig = document.querySelector('[data-widget="' + id + '"]');
    if (!fig) return;
    const stage = fig.querySelector(".widget__stage");
    Promise.resolve()
      .then(() => build(fig, stage))
      .then(() => {
        const fb = stage.querySelector(".widget__fallback");
        if (fb) fb.remove();
        fig.classList.add("is-live");
      })
      .catch((e) => console.warn("widget " + id + ":", e));
  }
  // Canvas sized to its CSS box at device resolution; returns the 2D context and CSS size.
  function fitCanvas(cv, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.style.height = cssH + "px";
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  function watchWidth(node, fn) {
    let last = 0;
    if (!("ResizeObserver" in window)) return;
    new ResizeObserver(() => {
      const w = Math.round(node.clientWidth);
      if (w && Math.abs(w - last) > 4) { last = w; fn(); }
    }).observe(node);
  }
  const TILE = 16;

  // Draw tile `ch` at (x, y) with size s (CSS px).
  function drawTile(ctx, T, ch, x, y, s) {
    switch (ch) {
      case "#": ctx.fillStyle = T.ground; ctx.fillRect(x, y, s + 0.5, s + 0.5); break;
      case "s":
        ctx.fillStyle = T.ground; ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = T.bg; ctx.lineWidth = Math.max(1, s / 10);
        ctx.beginPath(); ctx.moveTo(x + s * 0.3, y + s * 0.1); ctx.lineTo(x + s * 0.55, y + s * 0.5); ctx.lineTo(x + s * 0.35, y + s * 0.9);
        ctx.moveTo(x + s * 0.55, y + s * 0.5); ctx.lineTo(x + s * 0.85, y + s * 0.6); ctx.stroke(); break;
      case "~": ctx.fillStyle = T.water; ctx.globalAlpha = 0.75; ctx.fillRect(x, y, s + 0.5, s + 0.5); ctx.globalAlpha = 1; break;
      case "=": ctx.fillStyle = T.green; ctx.fillRect(x, y, s + 0.5, Math.max(2, s * 0.3)); break;
      case "*": ctx.fillStyle = T.mb; ctx.beginPath(); ctx.ellipse(x + s / 2, y + s / 2, s * 0.18, s * 0.26, 0, 0, 7); ctx.fill(); break;
      case "g": ctx.fillStyle = T.mg; ctx.beginPath(); ctx.ellipse(x + s / 2, y + s / 2, s * 0.28, s * 0.38, 0, 0, 7); ctx.fill(); break;
      case "?": case "!": case "B": case "D": case "U":
        ctx.fillStyle = T.mb; ctx.globalAlpha = 0.8; ctx.fillRect(x + 1, y + 1, s - 2, s - 2); ctx.globalAlpha = 1; break;
      case "F": ctx.fillStyle = T.muted; ctx.fillRect(x + s * 0.45, y, Math.max(1.5, s * 0.1), s);
        ctx.fillStyle = T.green; ctx.fillRect(x + s * 0.55, y + s * 0.05, s * 0.35, s * 0.25); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ 1. beam
  mount("beam", async (fig, stage) => {
    const [D, LV] = await Promise.all([getJSON("beam.json"), getJSON("levels.json")]);
    const rows = LV.find((l) => l.slug === "market").rows;
    const NG = D.gens.length; // 66 kept rounds
    const cum = []; D.stats.reduce((a, s, i) => (cum[i] = a + s[0]), 0);
    const X0 = 97 * TILE, X1 = 157 * TILE, R0 = 3, R1 = 12; // world window, rows shown
    const root = el("div", "bt-root", stage);
    const ctr = el("div", "bt-row", root);
    const play = button("▶ Play", ctr);
    const range = el("input", "bt-grow", ctr);
    Object.assign(range, { type: "range", min: 1, max: NG, value: 1 });
    range.setAttribute("aria-label", "Search round");
    const rep = button("Replay the winning line", ctr);
    const cv = el("canvas", "bt-canvas", root);
    cv.setAttribute("role", "img");
    const info = el("p", "bt-info", root);
    info.setAttribute("aria-live", "polite");
    const key = el("div", "bt-key", root);
    key.innerHTML = '<span><i style="background:var(--accent)"></i>a state the search kept</span>' +
      '<span><i style="background:var(--accent);opacity:.3"></i>the round before</span>' +
      '<span><i class="sq" style="background:var(--accent-2)"></i>winning line</span>' +
      '<span><i class="sq" style="background:var(--bt-murpin)"></i>Murpin</span>' +
      '<span><i class="sq" style="background:var(--bt-bad)"></i>fishmonger</span>' +
      '<span><i class="sq" style="background:var(--bt-water)"></i>water</span>';

    let mode = "search", g = 0, k = 0, timer = 0, T = tokens(fig);
    const lead = (i) => { let m = 0; const a = D.gens[i]; for (let j = 0; j < a.length; j += 2) m = Math.max(m, a[j] * 4); return m; };

    function draw() {
      const W = root.clientWidth || 600;
      const narrow = W < 560;
      const viewCols = narrow ? 22 : 44;
      const s = W / (viewCols * TILE); // CSS px per world px
      const H = (R1 - R0) * TILE * s;
      const ctx = fitCanvas(cv, W, H);
      const vw = viewCols * TILE;
      const focus = mode === "search" ? lead(g) - vw * 0.62 : D.path[Math.min(k, D.path.length / 2 - 1) * 2] * 2 - vw * 0.5;
      const cam = Math.max(X0, Math.min(X1 - vw, focus));
      const wx = (x) => (x - cam) * s, wy = (y) => (y - R0 * TILE) * s;
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
      const c0 = Math.floor(cam / TILE), c1 = Math.ceil((cam + vw) / TILE);
      for (let r = R0; r < R1; r++) {
        for (let c = c0; c <= c1; c++) {
          const ch = rows[r] && rows[r][c];
          if (ch && ch !== "." && ch !== "M") drawTile(ctx, T, ch, wx(c * TILE), wy(r * TILE), TILE * s);
        }
      }
      const fi = mode === "search" ? 0 : Math.min(k, D.mongers.length - 1);
      // fishmongers (14 x 16 hitboxes at their recorded positions)
      const m = D.mongers[fi];
      ctx.fillStyle = T.bad;
      for (let j = 0; j < m.length; j += 2) ctx.fillRect(wx(m[j] * 2), wy(m[j + 1] * 2), 14 * s, 16 * s);
      if (mode === "search") {
        const dot = Math.max(2, 2.6 * s);
        const paint = (i, alpha) => {
          const a = D.gens[i];
          ctx.globalAlpha = alpha; ctx.fillStyle = T.gold;
          for (let j = 0; j < a.length; j += 2) { ctx.beginPath(); ctx.arc(wx(a[j] * 4), wy(a[j + 1] * 4), dot, 0, 7); ctx.fill(); }
          ctx.globalAlpha = 1;
        };
        if (g > 0) paint(g - 1, 0.28);
        paint(g, 0.95);
        if (g === NG - 1) drawPath(ctx, wx, wy, s, D.path.length / 2);
        const st = D.stats[g];
        info.innerHTML = "Round <b>" + (g + 1) + "</b> of " + NG + ": tried <b>" + fmt(st[0]) + "</b> moves, <b>" + fmt(st[1]) +
          "</b> hurt or died, kept <b>" + fmt(st[2]) + "</b>. Front-runner at column <b>" + Math.floor(lead(g) / TILE) +
          "</b> · " + fmt(cum[g]) + " moves so far." +
          (g === NG - 1 ? " Next round, the second move tried reaches column 152: <b>" + fmt(cum[NG]) + "</b> moves in all." : "");
      } else {
        const n = Math.min(k + 1, D.path.length / 2);
        // fish and floating fish
        const f = D.fish[fi];
        for (let j = 0; j < f.length; j += 3) {
          const flop = f[j + 2] === 1;
          ctx.fillStyle = flop ? T.fg2 : T.muted;
          ctx.fillRect(wx(f[j] * 2), wy(f[j + 1] * 2), (flop ? 24 : 12) * s, 6 * s);
        }
        drawPath(ctx, wx, wy, s, n);
        const px = D.path[(n - 1) * 2] * 2, py = D.path[(n - 1) * 2 + 1] * 2;
        ctx.fillStyle = T.murpin; ctx.fillRect(wx(px - 7), wy(py - 8), 14 * s, 16 * s);
        const frame = n * 2, mv = D.plan[Math.min(D.plan.length - 1, Math.floor((frame - 1) / 8))];
        info.innerHTML = "The winning line, replayed: frame <b>" + frame + "</b> of " + D.frames + " (" + (frame / 60).toFixed(1) +
          " s) · move <b>" + mv + "</b>. Pale bars are fish: in the air, or floating where they land.";
      }
    }
    function drawPath(ctx, wx, wy, s, n) {
      ctx.strokeStyle = T.green; ctx.lineWidth = Math.max(2, 2.2 * s); ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = wx(D.path[i * 2] * 2), y = wy(D.path[i * 2 + 1] * 2);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    function stop() { clearInterval(timer); timer = 0; play.textContent = "▶ Play"; }
    function setRound(i) { mode = "search"; g = i; range.value = i + 1; draw(); }
    function replay() {
      stop(); mode = "replay"; k = 0;
      if (reduce()) { k = D.path.length / 2 - 1; draw(); return; }
      play.textContent = "❚❚ Pause";
      timer = setInterval(() => { k++; draw(); if (k >= D.path.length / 2 - 1) stop(); }, 1000 / 30);
    }
    play.addEventListener("click", () => {
      if (timer) return stop();
      if (mode === "replay") return replay();
      if (g >= NG - 1) g = -1;
      if (reduce()) return setRound(NG - 1);
      play.textContent = "❚❚ Pause";
      timer = setInterval(() => { if (g >= NG - 1) { replay(); return; } setRound(g + 1); }, 160);
    });
    range.addEventListener("input", () => { stop(); setRound(+range.value - 1); });
    rep.addEventListener("click", replay);
    onTheme(() => { T = tokens(fig); draw(); });
    watchWidth(root, draw);
    setRound(22);
  });

  // ------------------------------------------------------------------ 2. fish-gap
  mount("fish-gap", async (fig, stage) => {
    const D = await getJSON("fishgap.json");
    const NW = D.rows.length, NP = D.rows[0].length; // 95 waits, 128 patterns
    const JX = [2030, 2036, 2041, 2045], H1 = [10, 14, 18, 24], DD = [0, 4, 8, 14], H2 = [14, 24];
    const pat = (p) => ({ jx: JX[p >> 5], h1: H1[(p >> 3) & 3], d: DD[(p >> 1) & 3], h2: H2[p & 1] });
    const perPat = Array.from({ length: NP }, (_, p) => D.rows.reduce((a, r) => a + (r[p] === "1"), 0));
    const perWait = D.rows.map((r) => [...r].filter((c) => c === "1").length);
    let order = [...Array(NP).keys()];
    const root = el("div", "bt-root", stage);
    const ctr = el("div", "bt-row", root);
    const bNat = button("Patterns in test order", ctr, true);
    const bSort = button("Sorted by success", ctr, false);
    const cv = el("canvas", "bt-canvas", root);
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", "Heatmap: " + D.ok + " of " + D.total + " tries cross.");
    cv.tabIndex = 0;
    const info = el("p", "bt-info", root);
    info.setAttribute("aria-live", "polite");
    const key = el("div", "bt-key", root);
    key.innerHTML = '<span><i class="sq" style="background:var(--accent)"></i>crossed</span>' +
      '<span><i class="sq" style="background:var(--accent-2)"></i>share that cross at that wait</span>' +
      "<span>across: frames waited at the edge (0 to 3.1 s) · down: 128 jump patterns</span>";
    let T = tokens(fig), geo = null, hover = null;
    const base = () => "<b>" + fmt(D.ok) + "</b> of " + fmt(D.total) + " tries cross (" + Math.round((100 * D.ok) / D.total) +
      "%). <b>" + D.waits_any + "</b> of " + NW + " waiting times have at least one way across. Hover or tap a cell.";

    function draw() {
      const W = root.clientWidth || 600;
      const left = 0, top = 14, strip = 8, axis = 22;
      const cw = (W - left) / NW, ch = W < 560 ? 2.1 : 2.4;
      const H = top + strip + 6 + NP * ch + axis;
      const ctx = fitCanvas(cv, W, H);
      geo = { left, top: top + strip + 6, cw, ch };
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
      // per-wait success strip: darker = more of the 128 patterns cross
      for (let w = 0; w < NW; w++) {
        ctx.globalAlpha = perWait[w] / NP; ctx.fillStyle = T.green; ctx.fillRect(left + w * cw, top, cw + 0.4, strip); ctx.globalAlpha = 1;
      }
      ctx.font = "11px " + T.ui; ctx.fillStyle = T.muted; ctx.textBaseline = "alphabetic";
      ctx.fillText("share of patterns that cross, by wait", 2, top - 3);
      ctx.fillStyle = T.gold;
      order.forEach((p, row) => {
        for (let w = 0; w < NW; w++) if (D.rows[w][p] === "1") ctx.fillRect(left + w * cw, geo.top + row * ch, cw + 0.4, ch + 0.2);
      });
      if (order[0] === 0) { // band separators between the four run-up spots
        ctx.strokeStyle = T.line; ctx.lineWidth = 1;
        for (let b = 1; b < 4; b++) { const y = geo.top + b * 32 * ch; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(W, y); ctx.stroke(); }
      }
      if (hover) {
        ctx.strokeStyle = T.fg; ctx.lineWidth = 1.5;
        ctx.strokeRect(left + hover.w * cw - 1, geo.top + hover.row * ch - 1, cw + 2, ch + 2);
        ctx.globalAlpha = 0.25; ctx.fillStyle = T.fg; ctx.fillRect(left + hover.w * cw, top, cw, strip); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = T.muted; ctx.font = "11px " + T.ui;
      const yA = geo.top + NP * ch + 15;
      for (const s of [0, 1, 2, 3]) {
        const x = left + (s * 60 / 2) * cw;
        ctx.textAlign = s === 0 ? "left" : "center";
        ctx.fillText(s + " s", Math.min(x, W - 12), yA);
      }
      ctx.textAlign = "left";
    }
    function pick(ev) {
      const r = cv.getBoundingClientRect();
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      const w = Math.floor((x - geo.left) / geo.cw), row = Math.floor((y - geo.top) / geo.ch);
      if (w < 0 || w >= NW || row < 0 || row >= NP) { hover = null; info.innerHTML = base(); draw(); return; }
      hover = { w, row };
      const p = order[row], q = pat(p), ok = D.rows[w][p] === "1";
      info.innerHTML = "Wait <b>" + (w * 2 / 60).toFixed(2) + " s</b>, run up to x = " + q.jx + ", hold the first hop " + q.h1 +
        " frames, pause " + q.d + ", hold the second " + q.h2 + ": <b>" + (ok ? "across" : "in the water") + "</b>. At this wait " +
        perWait[w] + " of " + NP + " patterns cross.";
      draw();
    }
    cv.addEventListener("pointermove", pick);
    cv.addEventListener("pointerdown", pick);
    cv.addEventListener("pointerleave", () => { hover = null; info.innerHTML = base(); draw(); });
    function setOrder(sorted) {
      order = [...Array(NP).keys()];
      if (sorted) order.sort((a, b) => perPat[b] - perPat[a] || a - b);
      bNat.setAttribute("aria-pressed", String(!sorted)); bSort.setAttribute("aria-pressed", String(sorted));
      hover = null; info.innerHTML = base(); draw();
    }
    bNat.addEventListener("click", () => setOrder(false));
    bSort.addEventListener("click", () => setOrder(true));
    onTheme(() => { T = tokens(fig); draw(); });
    watchWidth(root, draw);
    info.innerHTML = base();
    draw();
  });

  // ------------------------------------------------------------------ 3. ghost-race
  const HEROES = [["murpin", "Murpin", "--bt-murpin"], ["spawn", "Spawn", "--bt-spawn"], ["bear", "Bear", "--bt-bear"]];
  const FACTORS = [["gold", 1.6, "mg"], ["silver", 2.4, "ms"], ["bronze", 3.6, "mb"]];
  const clock = (s) => Math.floor(s / 60) + ":" + (s % 60).toFixed(1).padStart(4, "0");
  mount("ghost-race", async (fig, stage) => {
    const [G, LV] = await Promise.all([getJSON("ghosts.json"), getJSON("levels.json")]);
    const root = el("div", "bt-root", stage);
    const ctr = el("div", "bt-row", root);
    const sel = el("select", "", ctr);
    sel.setAttribute("aria-label", "Level");
    LV.forEach((l, i) => { const o = el("option", "", sel, i + 1 + " · " + l.name); o.value = l.slug; });
    const play = button("▶ Race", ctr);
    const cv = el("canvas", "bt-canvas", root);
    cv.setAttribute("role", "img");
    const lanes = svgEl("svg", { class: "bt-lanes", role: "img" }, root);
    lanes.style.width = "100%"; lanes.style.display = "block";
    const info = el("p", "bt-info", root);
    info.setAttribute("aria-live", "polite");
    let T = tokens(fig), lv = LV[0], t = 0, raf = 0, last = 0;

    function data() {
      const d = G[lv.slug];
      const par = Math.min(...HEROES.map(([h]) => d[h].demo));
      const fin = HEROES.map(([h]) => d[h].ticks / 60);
      return { d, par: par / 60, fin, end: Math.max(...fin) };
    }
    function draw() {
      const W = root.clientWidth || 600;
      const cols = lv.rows[0].length, nr = lv.rows.length;
      const cw = W / cols, chh = Math.max(cw, 76 / nr);
      const H = nr * chh;
      const ctx = fitCanvas(cv, W, H);
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
      for (let r = 0; r < nr; r++) {
        const row = lv.rows[r];
        for (let c = 0; c < cols; c++) {
          const ch = row[c];
          if (ch === "#" || ch === "s") { ctx.fillStyle = T.ground; ctx.fillRect(c * cw, r * chh, cw + 0.4, chh + 0.4); }
          else if (ch === "~") { ctx.fillStyle = T.water; ctx.fillRect(c * cw, r * chh, cw + 0.4, chh + 0.4); }
          else if (ch === "=") { ctx.fillStyle = T.muted; ctx.fillRect(c * cw, r * chh, cw + 0.4, Math.max(1, chh * 0.35)); }
        }
      }
      const { d, par, fin } = data();
      const tick = t * 60, idx = Math.floor(tick / 16);
      HEROES.forEach(([h, , v], i) => {
        const p = d[h].p, n = p.length / 2, j = Math.min(n - 1, idx);
        const col = getComputedStyle(fig).getPropertyValue(v).trim();
        ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; ctx.beginPath();
        for (let q = 0; q <= j; q++) {
          const x = (p[q * 2] * 4 / TILE) * cw, y = (p[q * 2 + 1] * 4 / TILE) * chh;
          q ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
        const x = (p[j * 2] * 4 / TILE) * cw, y = (p[j * 2 + 1] * 4 / TILE) * chh;
        ctx.fillStyle = col; ctx.strokeStyle = T.surface; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.stroke();
      });
      // lanes + medal timeline (SVG, 640 user units wide, scaled)
      const narrow = W < 560;
      const VW = narrow ? 400 : 640, LW = narrow ? 70 : 92, R = VW - 12, laneH = 26;
      const tMax = par * 3.6 * 1.04, X = (s) => LW + (s / tMax) * (R - LW);
      lanes.setAttribute("viewBox", "0 0 " + VW + " " + (laneH * 3 + (narrow ? 90 : 74)));
      lanes.textContent = "";
      const fs = narrow ? 13 : 13;
      HEROES.forEach(([h, name, v], i) => {
        const y = 6 + i * laneH, col = getComputedStyle(fig).getPropertyValue(v).trim();
        const tx = svgEl("text", { x: 0, y: y + 15, "font-size": fs, "font-weight": 600, fill: T.fg }, lanes); tx.textContent = name;
        svgEl("rect", { x: LW, y: y + 4, width: R - LW, height: 14, rx: 4, fill: T.bg, stroke: T.line }, lanes);
        const done = Math.min(t, fin[i]);
        svgEl("rect", { x: LW, y: y + 4, width: Math.max(0, X(done) - LW), height: 14, rx: 4, fill: col, opacity: 0.85 }, lanes);
        if (t >= fin[i]) {
          const lab = svgEl("text", { x: X(fin[i]) + 5, y: y + 15, "font-size": fs - 1, fill: T.fg2 }, lanes);
          lab.textContent = clock(fin[i]);
        }
      });
      const ya = 6 + 3 * laneH + 4;
      svgEl("line", { x1: LW, x2: R, y1: ya + 10, y2: ya + 10, stroke: T.line }, lanes);
      FACTORS.forEach(([name, f, k], i) => {
        const x = X(par * f);
        svgEl("line", { x1: x, x2: x, y1: 4, y2: ya + 16, stroke: T[k], "stroke-width": 2, "stroke-dasharray": "4 3" }, lanes);
        svgEl("circle", { cx: x, cy: ya + 10, r: 6, fill: T[k] }, lanes);
        const lab = svgEl("text", { x: Math.min(x, VW - 40), y: ya + 34 + (narrow && i === 1 ? 16 : 0), "font-size": fs - 1, "text-anchor": "middle", fill: T.fg2 }, lanes);
        lab.textContent = name + " " + clock(par * f);
      });
      svgEl("line", { x1: X(t), x2: X(t), y1: 2, y2: ya + 18, stroke: T.fg, "stroke-width": 1.5 }, lanes);
      const t0 = svgEl("text", { x: narrow ? 0 : LW, y: ya + (narrow ? 72 : 56), "font-size": fs - 2, fill: T.muted }, lanes);
      t0.textContent = "par " + clock(par) + " (Bear) · medal lines at par × 1.6, 2.4, 3.6";
      const gm = par * 1.6 / fin[0];
      info.innerHTML = "<b>" + lv.name + "</b>: Bear's bot finishes in <b>" + clock(fin[2]) + "</b>, Murpin's in <b>" + clock(fin[0]) +
        "</b>. Gold needs <b>" + clock(par * 1.6) + "</b>, which is " + gm.toFixed(2) + "× Murpin's no-hit robot time." +
        " Recordings: " + HEROES.map(([h]) => fmt(d[h].bytes)).join(", ") + " bytes.";
      lanes.setAttribute("aria-label", info.textContent);
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; play.textContent = "▶ Race"; }
    function run() {
      const { end } = data();
      if (reduce()) { t = end; draw(); return; }
      t = 0; last = performance.now(); play.textContent = "❚❚ Stop";
      const step = (now) => {
        t = Math.min(end, t + ((now - last) / 1000) * 8); last = now; draw();
        if (t < end) raf = requestAnimationFrame(step); else stop();
      };
      raf = requestAnimationFrame(step);
    }
    play.addEventListener("click", () => (raf ? stop() : run()));
    sel.addEventListener("change", () => { stop(); lv = LV.find((l) => l.slug === sel.value); t = data().end; draw(); });
    onTheme(() => { T = tokens(fig); draw(); });
    watchWidth(root, draw);
    t = data().end;
    draw();
  });

  // ------------------------------------------------------------------ 4. level-table
  // From tools/level_stats.py (level columns) and the recordings (bot times; gold = 1.6 x the fastest).
  const LEVELS = [
    ["Pike Place Market", 512, 5, 99, 4.7, 147, 3, 91.3, 69.2],
    ["The Docks", 512, 5, 100, 4.5, 141, 3, 92.5, 71.3],
    ["Pioneer Square", 496, 6, 132, 5.4, 156, 3, 90.7, 70.7],
    ["Beacon Hill", 312, 6, 70, 6.7, 42, 3, 82.0, 67.8],
    ["Ballard Locks", 300, 5, 61, 5.3, 34, 2, 60.3, 51.1],
    ["Bellevue", 300, 5, 62, 5.0, 55, 2, 66.2, 51.0],
    ["Mt. Rainier", 300, 5, 62, 5.7, 44, 2, 63.9, 45.5],
  ];
  const PAR = [4152, 4288, 4240, 4072, 3072, 3064, 2736];
  mount("level-table", (fig, stage) => {
    const COLS = [
      { k: "cols", label: "Columns", v: (r) => r[1], f: (v) => fmt(v) },
      { k: "gap", label: "Longest stretch between flags", short: "Flag gap", v: (r) => r[3], f: (v) => v + " cols", limit: 140 },
      { k: "foes", label: "Foes per 100 columns", short: "Foes/100", v: (r) => r[4], f: (v) => v.toFixed(1) },
      { k: "bpc", label: "Beans per column", short: "Beans/col", v: (r) => r[5] / r[1], f: (v) => v.toFixed(2) },
      { k: "finds", label: "Golden Bean huts", short: "Huts", v: (r) => r[6], f: (v) => String(v) },
      { k: "murpin", label: "Murpin's bot time", short: "Murpin", v: (r) => r[7], f: (v) => clock(v) },
      { k: "bear", label: "Bear's bot time (par)", short: "Bear", v: (r) => r[8], f: (v) => clock(v) },
      { k: "gold", label: "Gold time", short: "Gold", v: (r, i) => (PAR[i] * 1.6) / 60, f: (v) => clock(v) },
    ];
    const root = el("div", "bt-root", stage);
    const wrap = el("div", "lvt-wrap", root);
    const tbl = el("table", "lvt", wrap);
    const thead = el("thead", "", tbl), tr = el("tr", "", thead);
    el("th", "", tr, "Level").scope = "col";
    const btns = COLS.map((c, i) => {
      const th = el("th", "", tr); th.scope = "col";
      const b = button(c.short || c.label, th, false); b.title = c.label;
      b.addEventListener("click", () => select(i));
      return b;
    });
    const tbody = el("tbody", "", tbl);
    const cells = LEVELS.map((r, i) => {
      const row = el("tr", "", tbody);
      el("td", "", row, r[0]);
      return COLS.map((c) => el("td", "", row, c.f(c.v(r, i))));
    });
    const chartT = el("p", "bt-info", root);
    const chart = el("div", "lvt-chart", root);
    const bars = LEVELS.map((r) => {
      const b = el("div", "lvt-bar", chart);
      el("span", "", b, r[0]);
      const t = el("span", "", b); const i = el("i", "", t);
      const v = el("b", "", b);
      return { i, v };
    });
    function select(ci) {
      const c = COLS[ci];
      btns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === ci)));
      cells.forEach((row) => row.forEach((td, i) => td.classList.toggle("is-sel", i === ci)));
      const vals = LEVELS.map((r, i) => c.v(r, i));
      const max = Math.max(...vals, c.limit || 0);
      bars.forEach((b, i) => {
        b.i.style.width = ((100 * vals[i]) / max).toFixed(1) + "%";
        b.i.classList.toggle("is-flag", !!c.limit && vals[i] > c.limit);
        b.v.textContent = c.f(vals[i]);
      });
      const notes = {
        gap: "A test keeps every level at or under 140 columns between checkpoints. The Market used to have 278.",
        foes: "Enemy density ramps from 4.5 to 6.7 per 100 columns; Beacon Hill is the short, busy one.",
        bpc: "Levels 4 to 7 carry about half the beans per column of the first three: an open question.",
        finds: "Every level hides two or three Golden Bean huts; three levels hid none before the balance pass.",
        murpin: "The first three levels take the bot about 1.5 minutes each; the last four, 1 to 1.4.",
        bear: "Bear's dash makes his recordings the fastest on every level, so his time is the par.",
        gold: "Gold is 1.6 × Bear's par, which is only 1.14 to 1.36 × Murpin's own robot time.",
        cols: "The first three levels are long; the last four are about 300 columns each.",
      };
      chartT.innerHTML = "<b>" + c.label + "</b>. " + (notes[c.k] || "");
    }
    select(3);
  });

  // ------------------------------------------------------------------ 5. hut
  // Pike Place Market, columns 88 to 103, rows 5 to 10 (the first Golden Bean hut is at 94 to 96).
  const HUT = [
    "................",
    "**.............*",
    "===...........==",
    "......##........",
    "......#gs..F....",
    "################",
  ];
  const HUT_RES = {
    open: [["Murpin", true, "1.3 s: hop onto the cracked block, pound through"], ["Spawn", true, "1.3 s: the same route"], ["Bear", true, "0.4 s: dash into the wall"]],
    roof: [["Murpin", false, "out of reach: no room above the wall to pound"], ["Spawn", false, "out of reach"], ["Bear", true, "0.4 s: dash into the wall"]],
  };
  mount("hut", (fig, stage) => {
    const root = el("div", "bt-root", stage);
    const ctr = el("div", "bt-row", root);
    const bOpen = button("Shipped: open above the wall", ctr, true);
    const bRoof = button("Before: roof over the wall", ctr, false);
    const svg = svgEl("svg", { class: "hut-svg", viewBox: "0 0 512 192", role: "img" }, root);
    svg.style.width = "100%"; svg.style.display = "block"; svg.style.maxWidth = "720px"; svg.style.margin = "0 auto";
    const res = el("div", "hut-res", root);
    const info = el("p", "bt-info", root);
    let state = "open", T = tokens(fig);
    const S = 32; // px per tile in the SVG

    function draw() {
      svg.textContent = "";
      svgEl("rect", { x: 0, y: 0, width: 512, height: 192, rx: 10, fill: T.bg }, svg);
      const defs = svgEl("defs", {}, svg);
      const mk = svgEl("marker", { id: "hutah", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
      svgEl("path", { d: "M0,0 L10,5 L0,10 z", fill: T.fg }, mk);
      HUT.forEach((row, r) => {
        [...row].forEach((ch, c) => {
          let t = ch;
          if (state === "roof" && r === 3 && c === 8) t = "#";
          const x = c * S, y = r * S;
          if (t === "#") svgEl("rect", { x, y, width: S, height: S, fill: T.ground, stroke: T.bg, "stroke-width": 1 }, svg);
          else if (t === "s") {
            svgEl("rect", { x, y, width: S, height: S, fill: T.ground, stroke: T.bad, "stroke-width": 2, "stroke-dasharray": "4 3" }, svg);
            svgEl("path", { d: `M${x + 10} ${y + 4} L${x + 18} ${y + 16} L${x + 12} ${y + 28} M${x + 18} ${y + 16} L${x + 27} ${y + 19}`, stroke: T.bg, "stroke-width": 2.5, fill: "none" }, svg);
          } else if (t === "g") svgEl("ellipse", { cx: x + 16, cy: y + 16, rx: 9, ry: 12, fill: T.mg, stroke: T.fg, "stroke-width": 1 }, svg);
          else if (t === "*") svgEl("ellipse", { cx: x + 16, cy: y + 16, rx: 5, ry: 7, fill: T.mb }, svg);
          else if (t === "=") svgEl("rect", { x, y, width: S, height: 9, fill: T.green }, svg);
          else if (t === "F") { svgEl("rect", { x: x + 14, y, width: 3, height: S, fill: T.muted }, svg); svgEl("rect", { x: x + 17, y: y + 2, width: 11, height: 8, fill: T.green }, svg); }
        });
      });
      if (state === "roof") svgEl("rect", { x: 8 * S, y: 3 * S, width: S, height: S, fill: "none", stroke: T.bad, "stroke-width": 2.5 }, svg);
      const lab = (x, y, text, col, anchor) => {
        const t = svgEl("text", { x, y, "font-size": 15, "font-weight": 600, fill: col || T.fg, "text-anchor": anchor || "middle", "paint-order": "stroke", stroke: T.bg, "stroke-width": 4 }, svg);
        t.textContent = text;
      };
      // Murpin and Spawn's route (pound) and Bear's (dash)
      const path = (d, col, dash) => svgEl("path", { d, stroke: col, "stroke-width": 3, fill: "none", "stroke-dasharray": dash || "none", "marker-end": "url(#hutah)" }, svg);
      if (state === "open") {
        path(`M ${12.5 * S} ${4.3 * S} Q ${10.0 * S} ${1.2 * S} ${8.62 * S} ${3.62 * S}`, T.murpin, "6 4");
        path(`M ${8.3 * S} ${2.3 * S} V ${4.3 * S}`, T.murpin);
        lab(8.05 * S, 2.6 * S, "2. jump, ground-pound", T.murpin, "end");
        lab(11.6 * S, 1.05 * S, "1. hop onto the cracked block", T.murpin, "middle");
      } else {
        path(`M ${12.5 * S} ${4.3 * S} Q ${10.6 * S} ${1.3 * S} ${9.15 * S} ${2.95 * S}`, T.murpin, "6 4");
        lab(8.5 * S, 1.6 * S, "roof over the wall: nowhere to pound from", T.bad);
      }
      path(`M ${13.6 * S} ${4.72 * S} H ${9.15 * S}`, T.bear);
      const bl = svgEl("text", { x: 12.2 * S, y: 5.62 * S, "font-size": 13, "font-weight": 700, fill: T.surface, "text-anchor": "middle" }, svg);
      bl.textContent = "Bear: dash ←";
      lab(5.85 * S, 4.62 * S, "Golden Bean ▸", T.fg, "end");
      svgEl("text", { x: 8, y: 18, "font-size": 12, fill: T.muted, "font-family": "ui-monospace, monospace" }, svg).textContent =
        state === "open" ? "level text: ##. over #gs" : "level text: ### over #gs";
      res.textContent = "";
      HUT_RES[state].forEach(([n, ok, note]) => {
        const d = el("div", ok ? "ok" : "no", res);
        el("b", "", d, (ok ? "✓ " : "✗ ") + n);
        el("span", "", d, note);
      });
      info.innerHTML = state === "open"
        ? "As shipped: one roof tile removed. Any hero can land on the cracked block and ground-pound through it."
        : "Before PR #231: the roof covered the cracked block. Only a dash breaks it from the side, and only Bear dashes. All 18 huts were like this.";
      svg.setAttribute("aria-label", info.textContent);
    }
    function set(s) { state = s; bOpen.setAttribute("aria-pressed", String(s === "open")); bRoof.setAttribute("aria-pressed", String(s === "roof")); draw(); }
    bOpen.addEventListener("click", () => set("open"));
    bRoof.addEventListener("click", () => set("roof"));
    onTheme(() => { T = tokens(fig); draw(); });
    draw();
  });
})();
