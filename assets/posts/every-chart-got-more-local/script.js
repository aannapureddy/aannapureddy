/* Issue: "Every Country's Chart Got More Local" — five widgets on real explore-spotify data.
   1. no1-world   weekly #1 song per country on a tile map, with a week scrubber
   2. local-map   share of each country's streams from songs not on the Global chart, by year
   3. hit-spread  the order in which countries first charted a hit, replayed by day
   4. xmas-map    share of December streams from holiday songs, by year
   5. sound-print stream-weighted audio features per country vs the Global chart
   Vanilla JS, SVG, theme-aware through CSS variables. No network requests besides our JSON. */
(function () {
  "use strict";
  const SCRIPT_SRC = document.currentScript && document.currentScript.src;
  if (!SCRIPT_SRC) return;
  const SVGNS = "http://www.w3.org/2000/svg";
  const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;


  // ---------------------------------------------------------------- shared tile map
  // Hand-made tile cartogram of the 68 Top 200 countries: [column, row].
  const TILES = {
    ca: [0, 1], us: [0, 2], mx: [0, 3], do: [2, 3], gt: [0, 4], hn: [1, 4], sv: [0, 5], ni: [1, 5],
    cr: [1, 6], pa: [2, 6], ec: [1, 7], co: [2, 7], pe: [1, 8], bo: [2, 8], br: [3, 8],
    cl: [1, 9], py: [2, 9], uy: [3, 9], ar: [2, 10],
    is: [6, 0], no: [8, 0], se: [9, 0], fi: [10, 0],
    ie: [6, 1], gb: [7, 1], ee: [10, 1],
    nl: [7, 2], dk: [8, 2], lt: [9, 2], lv: [10, 2], ru: [11, 2],
    be: [7, 3], de: [8, 3], pl: [9, 3], ua: [10, 3],
    fr: [6, 4], lu: [7, 4], ch: [8, 4], cz: [9, 4], sk: [10, 4],
    pt: [5, 5], es: [6, 5], at: [9, 5], hu: [10, 5], ro: [11, 5],
    ma: [6, 6], it: [8, 6], bg: [11, 6], tr: [12, 6],
    gr: [11, 7], il: [12, 7], eg: [11, 8], sa: [13, 8], ae: [14, 8], za: [11, 10],
    kr: [18, 3], jp: [19, 3], hk: [17, 4], tw: [18, 4],
    in: [15, 5], th: [16, 5], vn: [17, 5], ph: [18, 5],
    my: [16, 6], sg: [16, 7], id: [17, 7], au: [18, 9], nz: [19, 10],
  };
  const NAMES = {
    ae: "United Arab Emirates", ar: "Argentina", at: "Austria", au: "Australia", be: "Belgium", bg: "Bulgaria",
    bo: "Bolivia", br: "Brazil", ca: "Canada", ch: "Switzerland", cl: "Chile", co: "Colombia", cr: "Costa Rica",
    cz: "Czech Republic", de: "Germany", dk: "Denmark", do: "Dominican Republic", ec: "Ecuador", ee: "Estonia",
    eg: "Egypt", es: "Spain", fi: "Finland", fr: "France", gb: "United Kingdom", gr: "Greece", gt: "Guatemala",
    hk: "Hong Kong", hn: "Honduras", hu: "Hungary", id: "Indonesia", ie: "Ireland", il: "Israel", in: "India",
    is: "Iceland", it: "Italy", jp: "Japan", kr: "South Korea", lt: "Lithuania", lu: "Luxembourg", lv: "Latvia",
    ma: "Morocco", mx: "Mexico", my: "Malaysia", ni: "Nicaragua", nl: "Netherlands", no: "Norway",
    nz: "New Zealand", pa: "Panama", pe: "Peru", ph: "Philippines", pl: "Poland", pt: "Portugal", py: "Paraguay",
    ro: "Romania", ru: "Russia", sa: "Saudi Arabia", se: "Sweden", sg: "Singapore", sk: "Slovakia",
    sv: "El Salvador", th: "Thailand", tr: "Turkey", tw: "Taiwan", ua: "Ukraine", us: "United States",
    uy: "Uruguay", vn: "Vietnam", za: "South Africa", global: "Global",
  };
  const COLS = 20, ROWS = 11, S = 40, PAD = 3;

  function el(name, attrs, parent) {
    const n = document.createElementNS(SVGNS, name);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  const addDays = (iso, d) => new Date(Date.parse(iso + "T00:00:00Z") + d * 864e5).toISOString().slice(0, 10);

  /** Draws the tile map; returns { tiles: {cc: {g, rect, label}}, svg }. onPick(cc) on hover/tap/focus. */
  function tileMap(container, label, onPick) {
    const svg = el("svg", { viewBox: `0 -26 ${COLS * S} ${ROWS * S + 26}`, role: "group", "aria-label": label, class: "tm" });
    const defs = el("defs", {}, svg);
    const pid = "hatch-" + Math.random().toString(36).slice(2, 8);
    const pat = el("pattern", { id: pid, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("rect", { width: 6, height: 6, class: "tm__hatch-bg" }, pat);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "tm__hatch-line" }, pat);
    // region captions
    [["Americas", 0, -8], ["Europe", 6, -8], ["Middle East & Africa", 12, 9.62 * S], ["Asia–Pacific", 15, 2.62 * S]].forEach(([t, c, y]) => {
      const tx = el("text", { x: c * S + PAD, y, class: "tm__region" }, svg);
      tx.textContent = t;
    });
    const tiles = {};
    for (const cc in TILES) {
      const [cx, cy] = TILES[cc];
      const g = el("g", { class: "tm__tile", tabindex: "0", role: "img", "data-cc": cc, transform: `translate(${cx * S},${cy * S})` }, svg);
      const rect = el("rect", { x: PAD, y: PAD, width: S - 2 * PAD, height: S - 2 * PAD, rx: 6 }, g);
      const hatch = el("rect", { x: PAD, y: PAD, width: S - 2 * PAD, height: S - 2 * PAD, rx: 6, fill: `url(#${pid})`, class: "tm__hatch" }, g);
      const text = el("text", { x: S / 2, y: S / 2 + 4, "text-anchor": "middle", class: "tm__code" }, g);
      text.textContent = cc.toUpperCase();
      const pick = () => onPick && onPick(cc);
      g.addEventListener("pointerenter", pick);
      g.addEventListener("click", pick);
      g.addEventListener("focus", pick);
      tiles[cc] = { g, rect, hatch, text };
    }
    container.appendChild(svg);
    return { svg, tiles };
  }

  function mount(id, file, build) {
    const fig = document.querySelector(`[data-widget="${id}"]`);
    if (!fig) return;
    const stage = fig.querySelector(".widget__stage");
    fetch(new URL(file, SCRIPT_SRC))
      .then((r) => { if (!r.ok) throw new Error(file + " " + r.status); return r.json(); })
      .then((data) => {
        const root = h("div", "w-root");
        build(root, data, fig);
        stage.appendChild(root);
        fig.classList.add("is-live");
      })
      .catch((e) => console.warn(`widget ${id}:`, e));
  }

  // ---------------------------------------------------------------- 1. #1 around the world
  mount("no1-world", "no1.json", (root, data) => {
    const N = data.weeks.length;
    const cs = data.countries;
    const weeks = data.w.map((s) => s.split(".").map((v) => (v === "" ? -1 : parseInt(v, 16))));
    // Per week: songs ranked by number of countries; the top 3 get sticky colour slots.
    const slots = [];
    let prev = [null, null, null];
    for (let i = 0; i < N; i++) {
      const count = new Map();
      for (const v of weeks[i]) if (v >= 0) count.set(v, (count.get(v) || 0) + 1);
      const top = [...count.entries()].filter((e) => e[1] >= 2).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3).map((e) => e[0]);
      const next = prev.map((s) => (top.includes(s) ? s : null));
      for (const s of top) if (!next.includes(s)) next[next.indexOf(null)] = s;
      slots.push({ slot: next, count });
      prev = next;
    }

    const controls = h("div", "widget__controls");
    const play = h("button", "w-play", "▶ Play");
    play.type = "button";
    play.setAttribute("aria-pressed", "false");
    const range = h("input");
    Object.assign(range, { type: "range", min: 0, max: N - 1, step: 1 });
    range.className = "w-range";
    range.setAttribute("aria-label", "Week");
    const when = h("span", "widget__readout w-when");
    controls.append(play, range, when);

    const legend = h("div", "w-legend");
    const mapBox = h("div", "w-map");
    const info = h("p", "w-info");
    info.setAttribute("aria-live", "polite");
    let cur = 0, picked = null;
    const tm = tileMap(mapBox, "Tile map of 68 countries coloured by their weekly #1 song", (cc) => { picked = cc; showInfo(); });
    root.append(controls, legend, mapBox, info);

    function songText(i) { const s = data.songs[i]; return `<b>${esc(s[0])}</b> <span>${esc(s[1])}</span>`; }
    function showInfo() {
      const g = data.g[cur];
      let t = g >= 0 ? `<span class="w-k">Global #1</span> ${songText(g)}` : "";
      if (picked && TILES[picked]) {
        const ix = cs.indexOf(picked);
        const v = ix >= 0 ? weeks[cur][ix] : -1;
        t = `<span class="w-k">${esc(NAMES[picked])}</span> ` + (v >= 0 ? songText(v) : "<span>no chart this week</span>");
      }
      info.innerHTML = t;
    }
    function render(i) {
      cur = i;
      const { slot, count } = slots[i];
      const row = weeks[i];
      for (const cc in tm.tiles) {
        const ix = cs.indexOf(cc);
        const v = ix >= 0 ? row[ix] : -1;
        const k = slot.indexOf(v);
        const t = tm.tiles[cc];
        t.g.setAttribute("class", "tm__tile " + (v < 0 ? "is-none" : k >= 0 ? "is-c" + (k + 1) : "is-other"));
        t.g.setAttribute("aria-label", `${NAMES[cc]}: ${v >= 0 ? data.songs[v][0] + " by " + data.songs[v][1] : "no chart"}`);
      }
      let other = 0, otherSongs = 0;
      count.forEach((n, s) => { if (!slot.includes(s)) { other += n; otherSongs++; } });
      legend.innerHTML = slot.map((s, k) => s == null ? "" :
        `<span class="w-chip"><i class="sw is-c${k + 1}"></i>${esc(data.songs[s][0])} <em>${esc(data.songs[s][1])} · ${count.get(s)}</em></span>`).join("") +
        (other ? `<span class="w-chip"><i class="sw is-other"></i>${otherSongs} other #1${otherSongs > 1 ? "s" : ""} <em>· ${other}</em></span>` : "");
      when.textContent = "Week of " + fmtDate(data.weeks[i]);
      range.value = i;
      showInfo();
    }
    let timer = null;
    function stop() { clearInterval(timer); timer = null; play.textContent = "▶ Play"; play.setAttribute("aria-pressed", "false"); }
    play.addEventListener("click", () => {
      if (timer) return stop();
      if (cur >= N - 1) render(0);
      play.textContent = "❚❚ Pause";
      play.setAttribute("aria-pressed", "true");
      timer = setInterval(() => { if (cur >= N - 1) return stop(); render(cur + 1); }, 160);
    });
    range.addEventListener("input", () => { stop(); render(+range.value); });
    mapBox.addEventListener("pointerleave", () => { picked = null; showInfo(); });
    const start = data.weeks.indexOf("2017-07-17");
    render(start >= 0 ? start : 0);
  });

  // ---------------------------------------------------------------- 2. how a hit spreads
  mount("hit-spread", "spread.json", (root, data) => {
    const hits = data.hits;
    const controls = h("div", "widget__controls");
    const btns = hits.map((hit, i) => {
      const b = h("button", "", esc(hit.short));
      b.type = "button";
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      b.addEventListener("click", () => select(i));
      return b;
    });
    controls.append(...btns);
    const controls2 = h("div", "widget__controls");
    const play = h("button", "w-play", "▶ Replay");
    play.type = "button";
    const range = h("input");
    range.type = "range";
    range.className = "w-range";
    range.setAttribute("aria-label", "Days since the first country charted it");
    const day = h("span", "widget__readout w-when");
    controls2.append(play, range, day);
    const head = h("p", "w-info w-head");
    const mapBox = h("div", "w-map");
    const curveBox = h("div", "w-curve");
    const info = h("p", "w-info");
    info.setAttribute("aria-live", "polite");
    let hit = null, cur = 0, picked = null, maxDay = 0;
    const tm = tileMap(mapBox, "Tile map: countries light up on the day the song first entered their Top 200", (cc) => { picked = cc; showInfo(); });
    root.append(controls, head, controls2, mapBox, curveBox, info);

    // cumulative curve
    const cmq = matchMedia("(max-width: 560px)");
    let CW = 800;
    const CH = 120, ML = 34, MR = 10, MT = 10, MB = 22;
    const curve = el("svg", { role: "img", class: "w-curve__svg" }, curveBox);
    const gAxis = el("g", { class: "cv__axis" }, curve);
    const area = el("path", { class: "cv__area" }, curve);
    const line = el("path", { class: "cv__line" }, curve);
    const gMark = el("g", { class: "cv__mark" }, curve);
    const head1 = el("line", { class: "cv__head", y1: MT, y2: CH - MB }, curve);
    const x = (d) => ML + (d / maxDay) * (CW - ML - MR);
    const y = (n) => CH - MB - (n / 68) * (CH - MT - MB);

    cmq.addEventListener("change", () => select(hits.indexOf(hit)));
    function counted() { return Object.entries(hit.arr).filter(([, a]) => !a[1]); }
    function select(i) {
      btns.forEach((b, k) => b.setAttribute("aria-pressed", k === i ? "true" : "false"));
      stop();
      hit = hits[i];
      CW = cmq.matches ? 440 : 800;
      curve.setAttribute("viewBox", `0 0 ${CW} ${CH}`);
      const lastCounted = Math.max(...counted().map(([, a]) => a[0]));
      maxDay = Math.max(30, Math.ceil((lastCounted + 10) / 10) * 10);
      range.min = 0; range.max = maxDay; range.step = 1;
      head.innerHTML = `<b>${esc(hit.name)}</b> <span>${esc(hit.artists)}</span> · first charted in <b>${esc(NAMES[hit.origin])}</b> on ${fmtDate(hit.origin_date)}`;
      curve.setAttribute("aria-label", `Countries charting ${hit.name} by day since it first charted`);
      // axis + step curve
      gAxis.innerHTML = ""; gMark.innerHTML = "";
      [0, 34, 68].forEach((n) => {
        el("line", { x1: ML, x2: CW - MR, y1: y(n), y2: y(n), class: "cv__grid" }, gAxis);
        if (n) el("text", { x: ML - 6, y: y(n) + 4, "text-anchor": "end" }, gAxis).textContent = n;
      });
      const span = cmq.matches ? maxDay * 1.8 : maxDay;
      const tickStep = span > 300 ? 100 : span > 120 ? 50 : span > 60 ? 20 : 10;
      for (let d = 0; d <= maxDay; d += tickStep) el("text", { x: d ? x(d) : x(0) - 4, y: CH - 6, "text-anchor": d ? "middle" : "start" }, gAxis).textContent = d === 0 ? "day 0" : d;
      const arr = counted().map(([, a]) => a[0]).sort((a, b) => a - b);
      let p = `M${x(0)},${y(0)}`, n = 0;
      for (const d of arr) { p += `H${x(d)}V${y(++n)}`; }
      p += `H${x(maxDay)}`;
      line.setAttribute("d", p);
      area.setAttribute("d", p + `V${y(0)}H${x(0)}Z`);
      if (hit.global_day != null && hit.global_day <= maxDay) {
        el("line", { x1: x(hit.global_day), x2: x(hit.global_day), y1: MT, y2: CH - MB, class: "cv__gline" }, gMark);
        const t = el("text", { x: x(hit.global_day) + 5, y: MT + 10 }, gMark);
        t.textContent = "Global chart";
      }
      if (hit.half != null) {
        const half = Math.ceil(hit.reached / 2);
        el("circle", { cx: x(hit.half), cy: y(half), r: 4, class: "cv__half" }, gMark);
      }
      render(maxDay);
    }
    function render(d) {
      cur = d;
      let n = 0, fresh = [];
      for (const cc in tm.tiles) {
        const a = hit.arr[cc];
        const t = tm.tiles[cc];
        let cls = "tm__tile ";
        let label = `${NAMES[cc]}: `;
        if (!a) { cls += "is-none"; label += "never charted it"; }
        else if (a[0] > d) { cls += "is-wait"; label += "not yet"; }
        else if (a[1]) { cls += "is-censored"; label += "charted, not counted (" + (a[2] || "censored").replace("_", " ") + ")"; }
        else {
          n++;
          const f = Math.min(1, a[0] / Math.max(1, hit.all || maxDay));
          cls += "is-on";
          t.rect.style.setProperty("--mix", Math.round(f * 100) + "%");
          if (a[0] > d - Math.max(3, maxDay / 40)) { cls += " is-fresh"; fresh.push(NAMES[cc]); }
          label += "day " + a[0];
        }
        if (cc === hit.origin) cls += " is-origin";
        t.g.setAttribute("class", cls);
        t.g.setAttribute("aria-label", label);
      }
      range.value = d;
      head1.setAttribute("x1", x(d)); head1.setAttribute("x2", x(d));
      day.textContent = `Day ${d} · ${n} ${n === 1 ? "country" : "countries"}`;
      showInfo(fresh);
    }
    function showInfo(fresh) {
      if (picked && TILES[picked]) {
        const a = hit.arr[picked];
        let s = `<span class="w-k">${esc(NAMES[picked])}</span> `;
        if (!a) s += "never put it in its Top 200";
        else if (a[1]) s += `charted it on ${fmtDate(addDays(hit.origin_date, a[0]))}, but isn't counted: ${a[2] === "data_start" ? "its chart data starts later" : a[2] === "after_gap" ? "it follows a gap in the data" : "its chart data starts after the song first charted"}`;
        else s += a[0] === 0 ? `day 0, ${fmtDate(hit.origin_date)}` : `day ${a[0]}, ${fmtDate(addDays(hit.origin_date, a[0]))}`;
        info.innerHTML = s;
      } else if (fresh && fresh.length && cur < maxDay) {
        info.innerHTML = `<span class="w-k">Just arrived</span> ${esc(fresh.slice(0, 6).join(", "))}${fresh.length > 6 ? ` +${fresh.length - 6}` : ""}`;
      } else if (cur >= maxDay) {
        info.innerHTML = `<span class="w-k">${hit.reached} countries</span> half of them within ${hit.half} day${hit.half === 1 ? "" : "s"}, the last after ${hit.all}${hit.global_day != null ? ` · Global Top 200 on day ${hit.global_day}` : ""}`;
      } else info.innerHTML = "&nbsp;";
    }
    let raf = null;
    let timer = null;
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(timer);
      raf = timer = null; play.textContent = "▶ Replay";
    }
    play.addEventListener("click", () => {
      if (raf || timer) return stop();
      play.textContent = "❚❚ Pause";
      const from = cur >= maxDay ? 0 : cur;
      const dur = 6000 * (1 - from / maxDay);
      const t0 = performance.now();
      if (reduceMotion()) {
        // no continuous animation: step in coarse jumps
        let d = from;
        const step = () => {
          d = Math.min(maxDay, d + Math.ceil(maxDay / 12)); render(d);
          if (d < maxDay) timer = setTimeout(step, 450); else stop();
        };
        render(from); timer = setTimeout(step, 450);
        return;
      }
      const tick = (now) => {
        const d = Math.min(maxDay, Math.round(from + (maxDay - from) * ((now - t0) / dur)));
        render(d);
        if (d < maxDay) raf = requestAnimationFrame(tick); else stop();
      };
      raf = requestAnimationFrame(tick);
    });
    range.addEventListener("input", () => { stop(); render(+range.value); });
    mapBox.addEventListener("pointerleave", () => { picked = null; showInfo(); });
    select(0);
  });

  // ---------------------------------------------------------------- 3. the sound of a country
  mount("sound-print", "sound.json", (root, data) => {
    const FEAT = {
      dance: ["Danceability", (v) => v.toFixed(2)],
      energy: ["Energy", (v) => v.toFixed(2)],
      valence: ["Valence (happiness)", (v) => v.toFixed(2)],
      acoustic: ["Acousticness", (v) => v.toFixed(2)],
      tempo: ["Tempo", (v) => Math.round(v) + " bpm"],
      major: ["Major key", (v) => Math.round(v * 100) + "%"],
    };
    const keys = data.keys;
    const REG = ["Latin America", "Europe", "North America", "Oceania", "Asia", "Middle East", "Africa"];
    const rows = data.rows.map((r) => {
      const o = { cc: r[0], region: r[1], cov: r[2] };
      keys.forEach((k, i) => (o[k] = r[3 + i]));
      return o;
    });
    const glob = rows.find((r) => r.cc === "global");
    const ctry = rows.filter((r) => r.cc !== "global" && REG.includes(r.region));
    const spread = {};
    keys.forEach((k) => (spread[k] = Math.max(...ctry.map((r) => Math.abs(r[k] - glob[k])))));

    const controls = h("div", "widget__controls");
    const btns = keys.map((k, i) => {
      const b = h("button", "", FEAT[k][0].replace(" (happiness)", ""));
      b.type = "button";
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      b.addEventListener("click", () => { feat = k; btns.forEach((x, j) => x.setAttribute("aria-pressed", j === i ? "true" : "false")); draw(); });
      return b;
    });
    controls.append(...btns);
    const sel = h("select", "w-select");
    sel.setAttribute("aria-label", "Country");
    sel.innerHTML = ctry.slice().sort((a, b) => NAMES[a.cc].localeCompare(NAMES[b.cc])).map((r) => `<option value="${r.cc}">${esc(NAMES[r.cc])}</option>`).join("");
    const plot = h("div", "w-plot");
    const card = h("div", "w-print");
    root.append(controls, plot, card);

    const mq = matchMedia("(max-width: 560px)");
    let W = 800;
    const RH = 66, MT = 10, MB = 34, ML = 12, MR = 12;
    const H = MT + REG.length * RH + MB;
    const svg = el("svg", { role: "img", class: "sp" }, plot);
    mq.addEventListener("change", () => draw());
    let feat = "dance", selected = "py";
    sel.addEventListener("change", () => { selected = sel.value; draw(); });

    function draw() {
      svg.innerHTML = "";
      W = mq.matches ? 460 : 800;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const vals = ctry.map((r) => r[feat]).concat(glob[feat]);
      let lo = Math.min(...vals), hi = Math.max(...vals);
      const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
      const x = (v) => ML + ((v - lo) / (hi - lo)) * (W - ML - MR);
      svg.setAttribute("aria-label", `${FEAT[feat][0]} of each country's Top 200 streams, grouped by region, against the Global chart`);
      // global line
      el("line", { x1: x(glob[feat]), x2: x(glob[feat]), y1: MT - 6, y2: H - MB + 4, class: "sp__glob" }, svg);
      const gl = el("text", { x: x(glob[feat]), y: H - 8, "text-anchor": "middle", class: "sp__globt" }, svg);
      gl.textContent = "Global " + FEAT[feat][1](glob[feat]);
      // axis ends
      const tl = el("text", { x: ML, y: H - 8, class: "sp__axis" }, svg); tl.textContent = "← lower";
      const tr = el("text", { x: W - MR, y: H - 8, "text-anchor": "end", class: "sp__axis" }, svg); tr.textContent = "higher →";
      const sorted = ctry.slice().sort((a, b) => a[feat] - b[feat]);
      const ext = new Set([sorted[0].cc, sorted[sorted.length - 1].cc]);
      REG.forEach((reg, ri) => {
        const cy = MT + ri * RH + RH / 2;
        el("line", { x1: ML, x2: W - MR, y1: cy, y2: cy, class: "sp__row" }, svg);
        const t = el("text", { x: ML, y: cy - 20, class: "sp__reg" }, svg); t.textContent = reg;
        const small = mq.matches;
        const regEnd = ML + reg.length * (small ? 10.5 : 9.5);
        const pts = ctry.filter((r) => r.region === reg).sort((a, b) => a[feat] - b[feat]);
        // greedy beeswarm: each dot takes the offset closest to the row line that doesn't overlap
        const placed = [];
        pts.forEach((r) => {
          const px = x(r[feat]);
          let dy = 0;
          for (const cand of [0, -9, 9, -18, 18, -4.5, 4.5, -13.5, 13.5]) {
            if (placed.every(([qx, qy]) => (qx - px) ** 2 + (qy - cand) ** 2 >= (mq.matches ? 10 : 11.5) ** 2)) { dy = cand; break; }
            dy = cand;
          }
          placed.push([px, dy]);
          const g = el("g", { class: "sp__pt" + (r.cov < 0.3 ? " is-low" : "") + (r.cc === selected ? " is-sel" : ""), tabindex: "0", role: "button", "aria-label": `${NAMES[r.cc]} ${FEAT[feat][1](r[feat])}` }, svg);
          el("circle", { cx: px, cy: cy + dy, r: r.cc === selected ? 8 : 6 }, g);
          if (r.cc === selected || ext.has(r.cc)) {
            const name = NAMES[r.cc];
            const half = name.length * (small ? 4.6 : 4);
            const anchor = px > W - 90 ? "end" : px < 90 ? "start" : "middle";
            const left = anchor === "end" ? px - 2 * half : anchor === "start" ? px : px - half;
            const clash = left < regEnd;
            const lt = !clash
              ? el("text", { x: px, y: cy - 27, "text-anchor": anchor, class: "sp__lab" }, g)
              : px - 6 >= regEnd
                ? el("text", { x: px - 6, y: cy - 27, class: "sp__lab" }, g)
                : el("text", { x: Math.max(ML, px - 8), y: cy + Math.max(dy, 0) + 24, class: "sp__lab" }, g);
            lt.textContent = name;
          }
          const pick = () => { if (selected !== r.cc) { selected = r.cc; draw(); svg.querySelector(".is-sel").focus({ preventScroll: true }); } };
          g.addEventListener("click", pick);
          g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
        });
      });
      sel.value = selected;
      drawCard();
    }
    function drawCard() {
      const r = ctry.find((c) => c.cc === selected);
      const bars = keys.map((k) => {
        const d = r[k] - glob[k];
        const w = Math.min(50, (Math.abs(d) / spread[k]) * 50);
        const sign = d >= 0 ? "+" : "−";
        const dTxt = k === "tempo" ? `${sign}${Math.abs(d).toFixed(1)}` : k === "major" ? `${sign}${Math.abs(d * 100).toFixed(1)} pts` : `${sign}${Math.abs(d).toFixed(3)}`;
        return `<div class="pr__row${k === feat ? " is-cur" : ""}"><span class="pr__k">${FEAT[k][0].replace(" (happiness)", "")}</span>` +
          `<span class="pr__bar"><i style="${d >= 0 ? "left:50%" : `left:${50 - w}%`};width:${w}%" class="${d >= 0 ? "up" : "down"}"></i></span>` +
          `<span class="pr__v">${FEAT[k][1](r[k])} <em>${dTxt}</em></span></div>`;
      }).join("");
      card.innerHTML = `<div class="pr__head"><label class="pr__pick"><span class="w-k">Fingerprint</span></label></div>` +
        `<div class="pr__note">${esc(NAMES[r.cc])} vs the Global chart · ${Math.round(r.cov * 100)}% of its Top 200 streams have audio features${r.cov < 0.3 ? " (low: read with care)" : ""}</div>${bars}`;
      card.querySelector(".pr__pick").appendChild(sel);
    }
    draw();
  });
  // ---------------------------------------------------------------- 4/5. one value per country per year
  // Shared by "local-map" (share of streams from songs not on the Global chart) and
  // "xmas-map" (share of December streams from holiday songs).
  function shadeMap(id, cfg) {
    mount(id, "maps.json", (root, data) => {
      const years = data.years;
      const vals = data[cfg.key];
      let yi = cfg.startYear != null ? years.indexOf(cfg.startYear) : years.length - 1;
      let picked = null;
      const bar = h("div", "widget__controls");
      const btns = years.map((y, i) => {
        const b = h("button", "", cfg.yearLabel ? cfg.yearLabel(y) : String(y));
        b.type = "button";
        b.addEventListener("click", () => { yi = i; render(); });
        bar.appendChild(b);
        return b;
      });
      const legend = h("div", "sm-legend");
      legend.innerHTML = `<span>${esc(cfg.lo)}</span><i class="sm-ramp sm-ramp--${cfg.tone}"></i><span>${esc(cfg.hi)}</span>` +
        `<span class="sm-none"><i></i>no data</span>`;
      const mapBox = h("div", "w-map");
      const info = h("p", "w-info");
      root.append(bar, legend, mapBox, info);
      const map = tileMap(mapBox, cfg.label, (cc) => { picked = cc; showInfo(); });
      mapBox.addEventListener("pointerleave", () => { picked = null; showInfo(); });
      const val = (cc, i = yi) => (vals[cc] ? vals[cc][i] : null);

      function render() {
        btns.forEach((b, i) => b.setAttribute("aria-pressed", i === yi ? "true" : "false"));
        for (const cc in map.tiles) {
          const t = map.tiles[cc], v = val(cc);
          const p = v == null ? null : Math.round(8 + 92 * Math.min(1, v / cfg.max));
          t.g.classList.toggle("is-shade", p != null);
          t.g.classList.toggle("is-none", p == null);
          t.g.classList.toggle("is-dark", p != null && p >= 55);
          t.g.style.setProperty("--p", p == null ? "0%" : p + "%");
          t.g.setAttribute("aria-label", `${NAMES[cc]}: ${v == null ? "no data" : cfg.fmt(v)}`);
        }
        showInfo();
      }
      function showInfo() {
        if (picked) {
          info.innerHTML = cfg.detail(picked, val(picked), years[yi], (i) => val(picked, i), data);
          return;
        }
        const xs = Object.keys(vals).map((cc) => val(cc)).filter((v) => v != null).sort((a, b) => a - b);
        const med = xs.length ? xs[Math.floor((xs.length - 1) / 2)] * 0.5 + xs[Math.ceil((xs.length - 1) / 2)] * 0.5 : null;
        info.innerHTML = cfg.summary(years[yi], med, xs.length, data, yi);
      }
      render();
    });
  }
  const pct = (v, d = 0) => (v * 100).toFixed(d) + "%";
  const pctSmall = (v) => (v < 0.01 ? (v * 100).toFixed(1) + "%" : pct(v));

  shadeMap("local-map", {
    key: "local", tone: "c2", max: 0.9, startYear: 2017, lo: "0%", hi: "90% local",
    label: "Share of each country's Top 200 streams from songs not on the Global chart",
    fmt: (v) => pct(v) + " local",
    summary: (y, med, n) => `<span class="w-k">${y}</span> In the median country, <b>${pct(med)}</b> of Top 200 streams went to songs that weren't on that week's Global chart <span>(${n} countries)</span>`,
    detail: (cc, v, y, at) => {
      const first = [0, 1, 2, 3, 4].map(at).findIndex((x) => x != null);
      const since = first >= 0 && first < 4 ? ` <span>· ${2017 + first}: ${pct(at(first))}</span>` : "";
      return `<span class="w-k">${esc(NAMES[cc])}</span> ${v == null ? "no chart that year" : `<b>${pct(v)}</b> local in ${y}`}${since}`;
    },
  });

  shadeMap("xmas-map", {
    key: "xmas", tone: "c1", max: 0.45, startYear: 2020, lo: "0%", hi: "45%+ holiday songs",
    yearLabel: (y) => "Dec " + y,
    label: "Share of each country's December Top 200 streams from holiday songs",
    fmt: (v) => pctSmall(v) + " holiday songs",
    summary: (y, med, n, data, yi) => `<span class="w-k">December ${y}</span> Global chart: <b>${pct(data.xglobal[yi])}</b> of streams were holiday songs. Median country: <b>${pct(med)}</b>`,
    detail: (cc, v, y, at, data) => {
      if (v == null) return `<span class="w-k">${esc(NAMES[cc])}</span> no December chart in ${y}`;
      const top = data.xtop[cc] && data.xtop[cc][[2017, 2018, 2019, 2020, 2021].indexOf(y)];
      return `<span class="w-k">${esc(NAMES[cc])}</span> <b>${pctSmall(v)}</b> of December ${y} streams${top ? ` <span>· biggest: ${esc(top)}</span>` : ""}`;
    },
  });
})();
