/* Issue: "The Wake Window Is a Guess" — three widgets that run Nodkin's prediction rules.
   1. blend     the age table against a baby's own median, by number of naps logged
   2. range     a fixed 15-minute range against one sized from the last two weeks of misses
   3. horizon   planned naps against simulated days, one to four naps ahead
   Every baby here is invented: a seeded random generator, no real sleep records.
   Vanilla JS and SVG, coloured through CSS variables. No network requests. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  // ------------------------------------------------------------ the app's rules
  const TABLE = [
    { from: 2, to: 2, w: [45, 75, 105] }, { from: 3, to: 3, w: [60, 90, 120] },
    { from: 4, to: 5, w: [90, 120, 150] }, { from: 6, to: 6, w: [120, 150, 180] },
    { from: 7, to: 9, w: [150, 180, 210] }, { from: 10, to: 12, w: [180, 210, 240] },
  ];
  const AGE_WEIGHT = 5, SHORT_NAP = 0.9, NAP = 60;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const half = (v) => Math.floor(v + 0.5 + 1e-9);
  const median = (a) => {
    const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  /** Minutes awake before the next nap: the baby's median and the table, weighed by naps logged. */
  function wakeWindow(w, n, med, short) {
    const share = n / (n + AGE_WEIGHT);
    let min = share * (n ? med : 0) + (1 - share) * w[1];
    if (short) min *= SHORT_NAP;
    return half(clamp(min, w[0], w[2]));
  }
  /** The miss that 80% don't exceed, rounded up to 5 minutes and kept between 15 and 45. */
  function marginFor(misses) {
    if (misses.length < 20) return 15;
    const s = [...misses].sort((a, b) => a - b);
    const miss = s[Math.floor((s.length * 80 + 99) / 100) - 1];
    return clamp(Math.floor((miss + 4) / 5) * 5, 15, 45);
  }

  // ------------------------------------------------------------ invented babies
  function rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    return { next, normal };
  }
  const W = [90, 120, 150]; // 4 to 5 months
  const counts = (m) => m >= 20 && m <= W[2] * 1.5;
  /** A baby whose own window sits somewhere near the table's, and wobbles by `sd` minutes. */
  function baby(r, sd) {
    const own = 120 + 12 * r.normal();
    return {
      awake: () => Math.round(Math.max(20, own + sd * r.normal())),
      nap: () => Math.round(clamp(NAP + 0.8 * sd * r.normal(), 30, 150)),
    };
  }
  const guess = (history) => wakeWindow(W, history.length, history.length ? median(history) : 0, false);

  /** One baby, 5 naps a day: sizes the range on 14 days, then judges it on the next 60 naps. */
  function rangeRun(sd, seed) {
    const r = rng(seed), b = baby(r, sd), days = 14 * 5, all = [], out = [];
    for (let i = 0; i < 2 * days + 60; i++) {
      const actual = b.awake();
      const miss = actual - guess(all.slice(-days).filter(counts));
      all.push(actual);
      if (i >= days) out.push(miss);
    }
    const margin = marginFor(out.slice(0, days).map(Math.abs));
    return { margin, misses: out.slice(days) };
  }
  /** Many babies, one day each, planned at the morning wake-up as the app plans the rest of a day. */
  function horizonRun(sd, seed, babies) {
    const r = rng(seed), rows = [[], [], [], []];
    let plan0 = null;
    for (let k = 0; k < babies; k++) {
      const b = baby(r, sd);
      const history = Array.from({ length: 70 }, b.awake).filter(counts);
      const naps = Array.from({ length: 70 }, b.nap);
      const w = guess(history), len = half(median(naps));
      let planned = 0, actual = 0;
      for (let i = 0; i < 4; i++) {
        planned += w; actual += b.awake();
        rows[i].push(actual - planned);
        planned += len; actual += b.nap();
      }
      plan0 = plan0 || [w, len];
    }
    return rows;
  }
  const within = (a, m) => a.filter((x) => Math.abs(x) <= m).length / a.length;
  const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.round(q * (s.length - 1))]; };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { wakeWindow, marginFor, rangeRun, horizonRun, within, median, TABLE };
    return;
  }

  // ------------------------------------------------------------ drawing helpers
  function el(name, attrs, parent, text) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  const clock = (min) => {
    const m = ((Math.round(min) % 1440) + 1440) % 1440, h = Math.floor(m / 60);
    return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
  const pct = (v) => Math.round(v * 100) + "%";
  function mount(id, build) {
    const fig = document.querySelector(`[data-widget="${id}"]`);
    if (!fig) return;
    const stage = fig.querySelector(".widget__stage");
    const root = document.createElement("div");
    root.className = "nap";
    try {
      stage.appendChild(root);
      const draw = build(root);
      let narrow = null;
      const layout = () => {
        const now = root.clientWidth < 560;
        if (now !== narrow) { narrow = now; draw(narrow); }
      };
      fig.classList.add("is-live");
      layout();
      new ResizeObserver(layout).observe(root);
    } catch (e) {
      root.remove(); fig.classList.remove("is-live");
      console.warn(`widget ${id}:`, e);
    }
  }
  const IRREGULAR = `<label class="nap__slider"><span>Awake time varies by about <b data-out></b></span>
    <input type="range" min="8" max="36" step="2" value="20" data-sd></label>`;

  // ------------------------------------------------------------ 1. blend
  mount("blend", (root) => {
    root.innerHTML = `
      <div class="nap__controls">
        <label class="nap__slider"><span>Age</span><select data-age>${TABLE.map((t, i) =>
          `<option value="${i}"${i === 2 ? " selected" : ""}>${t.from === t.to ? t.from : t.from + " to " + t.to} months</option>`).join("")}</select></label>
        <label class="nap__slider"><span>Awake periods logged <b data-n-out></b></span><input type="range" min="0" max="60" value="5" data-n></label>
        <label class="nap__slider"><span>This baby's median <b data-m-out></b></span><input type="range" data-m step="1"></label>
        <button type="button" aria-pressed="false" data-short>Last nap under 30 min</button>
      </div>
      <p class="nap__big" aria-live="polite"></p>
      <div class="nap__chart"></div>
      <p class="nap__note"></p>`;
    const q = (s) => root.querySelector(s);
    const age = q("[data-age]"), n = q("[data-n]"), m = q("[data-m]"), short = q("[data-short]");
    let narrow = false;
    const setAge = () => { const w = TABLE[age.value].w; m.min = w[0]; m.max = w[2]; m.value = w[1] - 20; };
    function draw(isNarrow) {
      if (typeof isNarrow === "boolean") narrow = isNarrow;
      const w = TABLE[age.value].w, N = +n.value, M = +m.value, isShort = short.getAttribute("aria-pressed") === "true";
      const r = wakeWindow(w, N, M, isShort), share = N / (N + AGE_WEIGHT);
      const raw = (share * M + (1 - share) * w[1]) * (isShort ? SHORT_NAP : 1), held = raw < w[0] - 0.5 || raw > w[2] + 0.5 ? ", held at the chart's limit" : "";
      q("[data-n-out]").textContent = N; q("[data-m-out]").textContent = M + " min";
      q(".nap__big").innerHTML = `Woke at 1:00 PM. Next nap around <b>${clock(780 + r)}</b>`;
      q(".nap__note").innerHTML = N
        ? `<b>${pct(share)}</b> this baby, <b>${pct(1 - share)}</b> age table${isShort ? ", then 10% sooner after a short nap" : ""}${held}: ${r} minutes awake.`
        : `Nothing logged, so it's all age table${isShort ? ", then 10% sooner after a short nap" : ""}${held}: ${r} minutes awake.`;
      const box = q(".nap__chart"); box.textContent = "";
      const VW = narrow ? 360 : 720, L = narrow ? 14 : 24, x = (v) => L + ((v - w[0]) / (w[2] - w[0])) * (VW - 2 * L);
      const svg = el("svg", { viewBox: `0 0 ${VW} 178`, role: "img", "aria-label": `Estimate ${r} minutes, between the table's ${w[1]} and this baby's ${N ? M : "unknown"} minutes` }, box);
      el("rect", { x: x(w[0]), y: 78, width: x(w[2]) - x(w[0]), height: 26, rx: 6, class: "nap-track" }, svg);
      const lo = clamp(r - 15, w[0], w[2]), hi = clamp(r + 15, w[0], w[2]);
      el("rect", { x: x(lo), y: 78, width: x(hi) - x(lo), height: 26, rx: 6, class: "nap-sleep" }, svg);
      const anchor = (v) => (x(v) < 80 ? "start" : x(v) > VW - 80 ? "end" : "middle");
      const pin = (v, up, cls, size, label) => {
        const y = up ? 46 : 136;
        el("line", { x1: x(v), x2: x(v), y1: up ? 52 : 104, y2: up ? 78 : 130, class: "nap-stem" }, svg);
        el("circle", { cx: x(v), cy: y, r: size, class: cls }, svg);
        el("text", { x: x(v), y: up ? 22 : 168, "text-anchor": anchor(v), class: "nap-lab" }, svg, label);
      };
      pin(w[1], true, "nap-table", 4 + 8 * Math.sqrt(1 - share), `Age table, ${w[1]} min`);
      if (N) pin(M, false, "nap-own", 4 + 8 * Math.sqrt(share), `This baby, ${M} min`);
      el("line", { x1: x(r), x2: x(r), y1: 72, y2: 110, class: "nap-mark" }, svg);
      el("text", { x: x(w[0]) + 7, y: 96, class: "nap-tick" }, svg, w[0]);
      el("text", { x: x(w[2]) - 7, y: 96, "text-anchor": "end", class: "nap-tick" }, svg, w[2]);
    }
    setAge();
    age.addEventListener("change", () => { setAge(); draw(); });
    n.addEventListener("input", draw); m.addEventListener("input", draw);
    short.addEventListener("click", () => { short.setAttribute("aria-pressed", short.getAttribute("aria-pressed") !== "true"); draw(); });
    return draw;
  });

  // ------------------------------------------------------------ 2. range
  mount("range", (root) => {
    root.innerHTML = `<div class="nap__controls">${IRREGULAR}<button type="button" data-new>Another baby</button></div>
      <div class="nap__chart"></div><p class="nap__note" aria-live="polite"></p>`;
    const q = (s) => root.querySelector(s), sd = q("[data-sd]");
    let narrow = false, seed = 11;
    function draw(isNarrow) {
      if (typeof isNarrow === "boolean") narrow = isNarrow;
      q("[data-out]").textContent = `${sd.value} min`;
      const { margin, misses } = rangeRun(+sd.value, seed);
      const box = q(".nap__chart"); box.textContent = "";
      const VW = narrow ? 360 : 720, MAX = 75, x = (v) => VW / 2 + (clamp(v, -MAX, MAX) / MAX) * (VW / 2 - 12);
      const R = narrow ? 4 : 5.5, base = 176;
      const svg = el("svg", { viewBox: `0 0 ${VW} 214`, role: "img", "aria-label": `60 naps: ${pct(within(misses, 15))} inside 15 minutes, ${pct(within(misses, margin))} inside ${margin} minutes` }, box);
      el("rect", { x: x(-margin), y: 26, width: x(margin) - x(-margin), height: base - 18, rx: 8, class: "nap-wide" }, svg);
      el("rect", { x: x(-15), y: 46, width: x(15) - x(-15), height: base - 38, rx: 6, class: "nap-fixed" }, svg);
      const cols = {};
      misses.forEach((v) => {
        const c = Math.round(x(v) / (R * 2 + 1)); cols[c] = (cols[c] || 0) + 1;
        const y = base - (cols[c] - 0.5) * (R * 2 + 1), a = Math.abs(v);
        el("circle", { cx: c * (R * 2 + 1), cy: y, r: R, class: a <= 15 ? "nap-in" : a <= margin ? "nap-mid" : "nap-out" }, svg);
      });
      el("line", { x1: 8, x2: VW - 8, y1: base, y2: base, class: "nap-axis" }, svg);
      [-60, -30, 0, 30, 60].forEach((v) => el("text", { x: x(v), y: 200, "text-anchor": "middle", class: "nap-tick" }, svg,
        v === 0 ? "on time" : v < 0 ? `${-v} early` : `${v} late`));
      el("text", { x: x(0), y: 17, "text-anchor": "middle", class: "nap-lab" }, svg, margin === 15 ? "Both ranges: ±15 min" : `Learned range: ±${margin} min`);
      q(".nap__note").innerHTML = `The fixed ±15 caught <b>${misses.filter((v) => Math.abs(v) <= 15).length} of 60</b> naps. ` +
        `The learned ±${margin} caught <b>${misses.filter((v) => Math.abs(v) <= margin).length} of 60</b>.`;
    }
    sd.addEventListener("input", draw);
    q("[data-new]").addEventListener("click", () => { seed += 1; draw(); });
    return draw;
  });

  // ------------------------------------------------------------ 3. horizon
  mount("horizon", (root) => {
    root.innerHTML = `<div class="nap__controls">${IRREGULAR}</div><div class="nap__chart"></div><p class="nap__note" aria-live="polite"></p>`;
    const q = (s) => root.querySelector(s), sd = q("[data-sd]");
    let narrow = false;
    function draw(isNarrow) {
      if (typeof isNarrow === "boolean") narrow = isNarrow;
      q("[data-out]").textContent = `${sd.value} min`;
      const rows = horizonRun(+sd.value, 5, 400);
      const box = q(".nap__chart"); box.textContent = "";
      const VW = narrow ? 360 : 720, L = narrow ? 58 : 100, Rt = narrow ? 48 : 80, H = 62, MAX = 120;
      const mid = L + (VW - L - Rt) / 2, x = (v) => mid + (clamp(v, -MAX, MAX) / MAX) * ((VW - L - Rt) / 2 - 6);
      const svg = el("svg", { viewBox: `0 0 ${VW} ${4 * H + 56}`, role: "img", "aria-label": "Share of naps within 30 minutes of plan: " + rows.map((a, i) => `${i + 1} ahead ${pct(within(a, 30))}`).join(", ") }, box);
      el("text", { x: VW - 2, y: 14, "text-anchor": "end", class: "nap-tick" }, svg, narrow ? "±30" : "within 30");
      el("text", { x: mid, y: 14, "text-anchor": "middle", class: "nap-tick" }, svg, "planned start");
      rows.forEach((a, i) => {
        const y = 26 + i * H, cy = y + H / 2, lo = quantile(a, 0.1), hi = quantile(a, 0.9);
        el("rect", { x: x(lo), y: y + 7, width: x(hi) - x(lo), height: H - 14, rx: 8, class: "nap-wide" }, svg);
        a.slice(0, 90).forEach((v, k) => el("circle", { cx: x(v), cy: cy + (((k * 0.618) % 1) - 0.5) * (H - 24), r: narrow ? 2 : 2.8, class: Math.abs(v) <= 30 ? "nap-in" : "nap-out" }, svg));
        el("text", { x: 2, y: cy + 5, class: "nap-lab" }, svg, narrow ? `Nap ${i + 1}` : i ? `${i + 1} naps ahead` : "Next nap");
        el("text", { x: VW - 2, y: cy + 6, "text-anchor": "end", class: "nap-num" }, svg, pct(within(a, 30)));
      });
      el("line", { x1: mid, x2: mid, y1: 22, y2: 26 + 4 * H, class: "nap-mark nap-mark--thin" }, svg);
      [-90, -45, 0, 45, 90].forEach((v) => { if (!narrow || v % 90 === 0) el("text", { x: x(v), y: 4 * H + 46, "text-anchor": "middle", class: "nap-tick" }, svg, v === 0 ? "on time" : v < 0 ? `${-v} early` : `${v} late`); });
      const med = rows.map((a) => Math.round(median(a.map(Math.abs))));
      q(".nap__note").innerHTML = `Typical miss: <b>${med[0]} min</b> for the next nap, then ${med[1]}, ${med[2]} and <b>${med[3]} min</b>.`;
    }
    sd.addEventListener("input", draw);
    return draw;
  });
})();
