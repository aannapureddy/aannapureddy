/* Issue: "A Platformer You Can Diff" (bear-io, part 1). Three widgets, vanilla JS, no requests
   beyond this post's own files.
   1. fixed-step  a port of bear-core's FixedStepper: screen frames vs 60 Hz simulation steps
   2. level-text  the seven real level files, as text or as tiles, with a minimap
   3. sound-board the game's real WAVs, the Python line that made each, and their waveforms */
(function () {
  "use strict";
  const SCRIPT_SRC = document.currentScript && document.currentScript.src;
  if (!SCRIPT_SRC) return;
  const SVGNS = "http://www.w3.org/2000/svg";
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = (n) => n.toLocaleString("en-US");

  function svgEl(name, attrs, parent) {
    const n = document.createElementNS(SVGNS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function onTheme(fn) {
    new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", fn);
  }
  function mount(id, build) {
    const fig = document.querySelector('[data-widget="' + id + '"]');
    if (!fig) return;
    const stage = fig.querySelector(".widget__stage");
    Promise.resolve()
      .then(() => build(fig, stage))
      .then(() => fig.classList.add("is-live"))
      .catch((e) => console.warn("widget " + id + ":", e));
  }

  // ------------------------------------------------------------------ 1. fixed-step
  // Same constants and loop as crates/core/src/stepper.rs.
  const SIM_HZ = 60, STEP = 1 / SIM_HZ, MAX_STEPS = 5, EPS = 1e-9;
  function runStepper(frames) {
    let acc = 0;
    return frames.map((dt) => {
      if (!isFinite(dt) || dt <= 0) return 0;
      acc += Math.min(dt, MAX_STEPS * STEP);
      let n = 0;
      while (acc + EPS >= STEP) { acc -= STEP; n++; }
      return n;
    });
  }

  mount("fixed-step", (fig, stage) => {
    const MODES = [
      { k: "30", label: "30 Hz", hz: 30 },
      { k: "60", label: "60 Hz", hz: 60 },
      { k: "120", label: "120 Hz", hz: 120 },
      { k: "144", label: "144 Hz", hz: 144 },
      { k: "stall", label: "Tab stall" },
    ];
    const root = document.createElement("div");
    root.className = "bw-root";
    const ctr = document.createElement("div");
    ctr.className = "widget__controls";
    ctr.setAttribute("role", "group");
    ctr.setAttribute("aria-label", "Display refresh rate");
    const svg = svgEl("svg", { viewBox: "0 0 720 230", class: "bw-svg", role: "img" });
    const info = document.createElement("p");
    info.className = "bw-info";
    info.setAttribute("aria-live", "polite");
    const pat = document.createElement("p");
    pat.className = "bw-info fs-pattern";
    root.append(ctr, svg, info, pat);
    stage.appendChild(root);

    const btns = MODES.map((m) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = m.label;
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => draw(m.k));
      ctr.appendChild(b);
      return b;
    });

    let L = 14, R = 706, VW = 720;
    const TOP = 48, BOT = 140;
    let cur = "144";
    function draw(k) {
      cur = k;
      VW = stage.clientWidth && stage.clientWidth < 560 ? 440 : 720;
      R = VW - 14;
      svg.setAttribute("viewBox", "0 0 " + VW + " 230");
      MODES.forEach((m, i) => btns[i].setAttribute("aria-pressed", String(m.k === k)));
      svg.textContent = "";
      const stall = k === "stall";
      const hz = stall ? 60 : MODES.find((m) => m.k === k).hz;
      const frames = stall
        ? [].concat(Array(6).fill(1 / 60), [1.0], Array(6).fill(1 / 60))
        : Array(Math.round(0.2 * hz)).fill(1 / hz);
      const steps = runStepper(frames);
      // display widths: a stall frame is drawn as a fixed-width break, not to scale
      const disp = frames.map((d) => (d > 0.2 ? 0.07 : d));
      const total = disp.reduce((a, b) => a + b, 0);
      const U = (R - L) / total;
      svgEl("rect", { x: L - 6, y: TOP - 14, width: R - L + 12, height: 28, rx: 6, class: "fs-lane" }, svg);
      svgEl("rect", { x: L - 6, y: BOT - 14, width: R - L + 12, height: 28, rx: 6, class: "fs-lane" }, svg);
      const t1 = svgEl("text", { x: L - 6, y: TOP - 22, class: "fs-lbl" }, svg); t1.textContent = "Screen frames (blue ticks)";
      const t2 = svgEl("text", { x: L - 6, y: BOT - 22, class: "fs-lbl" }, svg); t2.textContent = "Simulation steps (dots)";
      if (!stall) {
        for (let j = 1; j * STEP <= 0.2 + 1e-9; j++) {
          const x = L + j * STEP * U;
          svgEl("line", { x1: x, x2: x, y1: BOT + 18, y2: BOT + 30, class: "fs-ideal" }, svg);
        }
        for (const s of [0, 0.05, 0.1, 0.15, 0.2]) {
          const anchor = s === 0 ? "start" : s === 0.2 ? "end" : "middle";
          const tx = svgEl("text", { x: L + s * U, y: 222, "text-anchor": anchor, class: "fs-ax" }, svg);
          tx.textContent = s === 0 ? "0 ms" : Math.round(s * 1000) + " ms";
        }
        const n = svgEl("text", { x: L - 6, y: BOT + 50, class: "fs-ax" }, svg);
        n.textContent = "dashes: where each 1/60 s tick falls in real time";
      }
      let x = L, made = 0;
      frames.forEach((d, i) => {
        const w = disp[i] * U;
        if (d > 0.2) {
          svgEl("rect", { x: x + 2, y: TOP - 12, width: w - 4, height: 24, rx: 4, class: "fs-drop" }, svg);
          const tt = svgEl("text", { x: x + w / 2, y: TOP + 5, "text-anchor": "middle", class: "fs-dropt" }, svg);
          tt.textContent = "1 s stall";
        }
        x += w;
        svgEl("line", { x1: x, x2: x, y1: TOP - 10, y2: TOP + 10, class: "fs-frame" }, svg);
        const n = steps[i];
        for (let s = 0; s < n; s++) {
          const dx = (s - (n - 1) / 2) * 9;
          svgEl("line", { x1: x, y1: TOP + 10, x2: x + dx, y2: BOT - 6, class: "fs-link" }, svg);
          svgEl("circle", { cx: x + dx, cy: BOT, r: 4.5, class: "fs-step" }, svg);
        }
        made += n;
        if (d > 0.2) {
          const tt = svgEl("text", { x: Math.min(x, R - 60), y: BOT + 36, "text-anchor": "middle", class: "fs-dropt" }, svg);
          tt.textContent = n + " run · " + (Math.round(d * SIM_HZ) - n) + " dropped";
        }
      });
      svg.setAttribute("aria-label", stall
        ? "A 60 Hz display with a one-second stall: the long frame runs only five steps."
        : hz + " Hz display: " + frames.length + " frames run " + made + " simulation steps in 0.2 seconds.");
      if (stall) {
        info.innerHTML = "The tab freezes for a full second. Catching up would mean 60 steps in one frame, " +
          "and slow frames would cause more catching up. Instead the stepper runs <b>5</b> and drops the rest: the game just pauses.";
      } else {
        info.innerHTML = "<b>" + hz + " Hz</b>: " + frames.length + " frames in 0.2 s ran <b>" + made +
          "</b> simulation steps. Twelve steps per 0.2 s at any refresh rate, so a jump is the same jump everywhere.";
      }
      pat.innerHTML = "steps per frame: " + steps.slice(0, 24).map((n) => (n ? "<b>" + n + "</b>" : "0")).join(" ") +
        (steps.length > 24 ? " …" : "");
    }
    draw("144");
    if ("ResizeObserver" in window) {
      let lastNarrow = VW === 440;
      new ResizeObserver(() => {
        const narrow = stage.clientWidth < 560;
        if (narrow !== lastNarrow) { lastNarrow = narrow; draw(cur); }
      }).observe(stage);
    }
  });

  // ------------------------------------------------------------------ 2. level-text
  const GLYPH = {
    ".": "empty air", "#": "solid ground", "=": "one-way awning: land on it from above", "~": "deadly water (a pit)",
    "%": "swimmable water", "<": "lock chamber edge (water rises and falls)", ">": "lock chamber edge (water rises and falls)",
    "|": "lock gate", "b": "fragile crate", "s": "secret wall (cracked): dash or ground-pound it", "?": "crate with a Durpin",
    "!": "crate with a Milk Bottle", "&": "crate with a Baby Binky", "u": "crate with an Umbrella", "D": "Durpin power-up",
    "V": "Milk Bottle", "P": "Baby Binky", "U": "Umbrella", "S": "player start", "F": "checkpoint flag", "*": "coffee bean",
    "g": "Golden Bean (hidden find)", "x": "keycap hint: press X", "y": "keycap hint: duck", "z": "keycap hint: ground-pound",
    "w": "keycap hint: glide", "G": "boss door", "K": "boss: the Giant Burping Octopus", "Q": "boss: the Giant Burping Geoduck",
    "R": "boss: the Rat King", "X": "boss: the Lockmaster", "E": "boss: the Tech CEO", "3": "boss: the Mountain",
    "d": "where the boss fight's Durpin drops", "H": "wave finale: waves of Sleepies", "[": "barge track end", "]": "barge track end",
    "^": "lift track top", "v": "lift track bottom", "C": "crab", "O": "octopus", "W": "spider", "N": "sailor (lobs anchors)",
    "L": "hanging lamp", "r": "rat", "Z": "a pack of three rats", "Y": "seagull", "t": "swarm of tech-bros on scooters",
    "J": "Sleepy", "T": "tech-bro", "B": "barista (throws lattes)", "M": "fishmonger (throws fish you can stand on)",
    "j": "Sleepy, jogger", "k": "Sleepy, caffeinated", "p": "Sleepy in pajamas (long nap)", "c": "crow", "i": "delivery drone",
    "n": "slide-deck consultant", "l": "marmot", "1": "mountain goat", "2": "steam vent", "A": "avalanche run start/end",
    "o": "loose boulder (rockfall)", "I": "ice", "(": "wind gust, pushes left", ")": "wind gust, pushes right",
    "}": "conveyor belt, right", "{": "conveyor belt, left", "m": "standing desk (a spring)", "a": "seal", "e": "barnacle crab",
    "q": "pufferfish", "f": "leaping salmon (lands right)", "h": "leaping salmon (lands left)",
  };
  const CLASS = {};
  const put = (chars, c) => [...chars].forEach((ch) => (CLASS[ch] = c));
  put("#s", "solid"); put("b?!&u", "crate"); put("=", "oneway"); put("~", "pit"); put("%<>", "water"); put("|", "gate");
  put("*", "bean"); put("g", "gold"); put("DVPU", "power"); put("SFGxyzwdH", "mark"); put("KQRXE3", "boss");
  put("COWNrZYtJTBMjkpcinl12aeq", "enemy"); put("[]^vfhAoI(){}mL", "mover");
  const COLORS = {
    pit: "#1f4e8c", water: "#3b8fd6", gate: "#8a94a6", bean: "#b8762a", gold: "#e3a900", power: "#2f9e6b",
    enemy: "#e5484d", boss: "#c2255c", mover: "#8e6cd9",
  };
  const LEGEND = [["solid", "ground"], ["crate", "crates"], ["water", "water"], ["bean", "beans"], ["gold", "Golden Beans"],
    ["enemy", "enemies"], ["boss", "bosses"], ["power", "power-ups"], ["mover", "movers and hazards"], ["mark", "flags, doors, hints"]];

  mount("level-text", (fig, stage) =>
    fetch(new URL("levels.json", SCRIPT_SRC)).then((r) => r.json()).then((levels) => {
      const root = document.createElement("div");
      root.className = "bw-root";
      const ctr = document.createElement("div");
      ctr.className = "widget__controls";
      const sel = document.createElement("select");
      sel.setAttribute("aria-label", "Level");
      levels.forEach((lv, i) => {
        const o = document.createElement("option");
        o.value = i; o.textContent = (i + 1) + " · " + lv.name; sel.appendChild(o);
      });
      const bText = document.createElement("button"); bText.type = "button"; bText.textContent = "Text";
      const bTile = document.createElement("button"); bTile.type = "button"; bTile.textContent = "Tiles";
      const range = document.createElement("input");
      range.type = "range"; range.min = 0; range.value = 0; range.className = "bw-grow";
      range.setAttribute("aria-label", "Scroll through the level");
      ctr.append(sel, bText, bTile, range);
      const view = document.createElement("div"); view.className = "lt-view";
      const cv = document.createElement("canvas"); view.appendChild(cv);
      cv.setAttribute("role", "img");
      const mini = document.createElement("canvas"); mini.className = "lt-mini";
      mini.setAttribute("aria-hidden", "true");
      const info = document.createElement("p"); info.className = "bw-info widget__readout"; info.setAttribute("aria-live", "polite");
      const legend = document.createElement("div"); legend.className = "lt-legend";
      root.append(ctr, view, mini, info, legend);
      stage.appendChild(root);

      let lvl = 0, mode = "text", off = 0, cols = 60, cw = 10, ch = 16, pal = {};
      function readPal() {
        const cs = getComputedStyle(fig);
        const g = (v) => cs.getPropertyValue(v).trim();
        pal = Object.assign({}, COLORS, { fg: g("--fg"), muted: g("--muted"), accent: g("--accent-ink") || g("--accent"),
          bg: g("--bg-2"), line: g("--line"), surface: g("--surface"), mono: g("--font-mono") || "monospace" });
        pal.solid = pal.fg; pal.crate = "#a0703a"; pal.oneway = pal.fg; pal.mark = pal.accent;
      }
      function colorOf(c) { const k = CLASS[c]; return k ? pal[k] : pal.muted; }
      function legendHtml() {
        legend.innerHTML = LEGEND.map(([k, label]) => '<span><i style="background:' + (pal[k] || pal.fg) + (k === "solid" ? ";opacity:.55" : "") + '"></i>' + label + "</span>").join("");
      }
      function layout() {
        const lv = levels[lvl];
        const rows = lv.rows.length;
        const W = view.clientWidth || 600;
        ch = Math.max(8, Math.min(mode === "text" ? 17 : 14, Math.floor(380 / rows)));
        cw = mode === "text" ? Math.max(6, Math.round(ch * 0.62)) : ch;
        cols = Math.min(lv.rows[0].length, Math.floor(W / cw));
        range.max = Math.max(0, lv.rows[0].length - cols);
        off = Math.max(0, Math.min(off, +range.max));
        range.value = off;
        const dpr = window.devicePixelRatio || 1;
        cv.width = Math.round(W * dpr); cv.height = Math.round(rows * ch * dpr);
        cv.style.height = rows * ch + "px";
        cv.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
        const mw = view.clientWidth || 600, mh = Math.max(24, Math.round(mw * rows / lv.rows[0].length));
        mini.width = Math.round(mw * dpr); mini.height = Math.round(mh * dpr);
        mini.style.height = mh + "px";
        mini.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
        mini.dataset.w = mw; mini.dataset.h = mh;
        cv.setAttribute("aria-label", lv.name + " level file, " + rows + " rows by " + lv.rows[0].length + " columns, shown as " + mode);
        draw();
      }
      function cell(ctx, c, x, y, w, h, tiles) {
        const k = CLASS[c];
        if (c === ".") { if (!tiles) { ctx.fillStyle = pal.muted; ctx.globalAlpha = .35; ctx.fillRect(x + w / 2 - .75, y + h / 2, 1.5, 1.5); ctx.globalAlpha = 1; } return; }
        if (!tiles) { ctx.fillStyle = colorOf(c); ctx.fillText(c, x + w / 2, y + h / 2 + 1); return; }
        ctx.fillStyle = colorOf(c);
        if (k === "solid") { ctx.globalAlpha = c === "s" ? .35 : .55; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; }
        else if (k === "crate") { ctx.fillRect(x + .5, y + .5, w - 1, h - 1); }
        else if (k === "oneway") { ctx.globalAlpha = .6; ctx.fillRect(x, y, w, Math.max(2, h * .25)); ctx.globalAlpha = 1; }
        else if (k === "pit" || k === "water") { ctx.fillRect(x, y, w, h); }
        else if (k === "bean" || k === "gold") { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * .22, h * .3, 0, 0, 7); ctx.fill(); }
        else if (k === "enemy" || k === "boss") { ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, (k === "boss" ? .5 : .36) * w, 0, 7); ctx.fill(); }
        else if (k === "power") { ctx.fillRect(x + w * .2, y + h * .2, w * .6, h * .6); }
        else if (k === "mark") { ctx.fillRect(x + w * .42, y, Math.max(1.5, w * .16), h); }
        else { ctx.globalAlpha = .8; ctx.fillRect(x + w * .15, y + h * .35, w * .7, h * .3); ctx.globalAlpha = 1; }
      }
      function draw() {
        const lv = levels[lvl], rows = lv.rows.length;
        const ctx = cv.getContext("2d");
        const W = view.clientWidth || 600;
        ctx.clearRect(0, 0, W, rows * ch);
        ctx.font = Math.round(ch * 0.82) + "px " + pal.mono;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const tiles = mode === "tiles";
        for (let r = 0; r < rows; r++) {
          const line = lv.rows[r];
          for (let i = 0; i < cols; i++) cell(ctx, line[off + i] || ".", i * cw, r * ch, cw, ch, tiles);
        }
        // minimap
        const m = mini.getContext("2d"), mw = +mini.dataset.w, mh = +mini.dataset.h;
        const sx = mw / lv.rows[0].length, sy = mh / rows;
        m.clearRect(0, 0, mw, mh);
        m.fillStyle = pal.bg; m.fillRect(0, 0, mw, mh);
        for (let r = 0; r < rows; r++) {
          const line = lv.rows[r];
          for (let c = 0; c < line.length; c++) {
            const g = line[c]; if (g === ".") continue;
            const k = CLASS[g];
            m.fillStyle = colorOf(g);
            m.globalAlpha = k === "solid" ? .5 : 1;
            m.fillRect(c * sx, r * sy, Math.max(sx, k === "solid" || k === "water" || k === "pit" ? sx : 1.5), Math.max(sy, 1));
          }
        }
        m.globalAlpha = 1;
        m.strokeStyle = pal.accent; m.lineWidth = 2;
        m.strokeRect(off * sx + 1, 1, cols * sx - 2, mh - 2);
      }
      function setMode(md) {
        mode = md;
        bText.setAttribute("aria-pressed", String(md === "text"));
        bTile.setAttribute("aria-pressed", String(md === "tiles"));
        layout();
      }
      function describe(e) {
        const rect = cv.getBoundingClientRect();
        const c = Math.floor((e.clientX - rect.left) / cw), r = Math.floor((e.clientY - rect.top) / ch);
        const lv = levels[lvl];
        if (r < 0 || r >= lv.rows.length || c < 0 || c >= cols) return;
        const g = lv.rows[r][off + c];
        info.textContent = "'" + g + "' at column " + (off + c) + ", row " + r + ": " + (GLYPH[g] || "?");
      }
      sel.addEventListener("change", () => { lvl = +sel.value; off = 0; layout(); info.textContent = summary(); });
      bText.addEventListener("click", () => setMode("text"));
      bTile.addEventListener("click", () => setMode("tiles"));
      range.addEventListener("input", () => { off = +range.value; draw(); });
      let drag = null;
      view.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, off, moved: false }; view.classList.add("is-drag"); describe(e); });
      window.addEventListener("pointerup", () => { drag = null; view.classList.remove("is-drag"); });
      view.addEventListener("pointermove", (e) => {
        if (drag) {
          const d = Math.round((drag.x - e.clientX) / cw);
          if (d) { off = Math.max(0, Math.min(+range.max, drag.off + d)); range.value = off; draw(); }
        } else describe(e);
      });
      mini.addEventListener("click", (e) => {
        const rect = mini.getBoundingClientRect();
        const c = Math.round(((e.clientX - rect.left) / rect.width) * levels[lvl].rows[0].length - cols / 2);
        off = Math.max(0, Math.min(+range.max, c)); range.value = off; draw();
      });
      function summary() {
        const lv = levels[lvl], flat = lv.rows.join("");
        const n = (re) => (flat.match(re) || []).length;
        return lv.name + ": " + lv.rows[0].length + " × " + lv.rows.length + " characters · " + n(/\*/g) + " beans · " +
          n(/g/g) + " Golden Beans · " + n(/F/g) + " flags. Drag the map or hover a character.";
      }
      readPal(); legendHtml(); setMode("text");
      info.textContent = summary();
      onTheme(() => { readPal(); legendHtml(); draw(); });
      if (window.ResizeObserver) { let w0 = 0; new ResizeObserver(() => { const w = view.clientWidth; if (w !== w0) { w0 = w; layout(); } }).observe(view); }
    })
  );

  // ------------------------------------------------------------------ 3. sound-board
  const SOUNDS = [
    ["jump", "Jump", 'tone("square", 300, 640, 0.17, 0.7, duty=0.4, curve=1.8)'],
    ["bean", "Coffee bean", 'seq(note("square", "B5", 0.05, 0.6, curve=1.2), note("square", "E6", 0.11, 0.6, curve=1.6))'],
    ["stomp", "Stomp", 'mix(noise(0.08, rate=5000, vol=0.6, seed=2), tone("square", 220, 70, 0.14, 0.8, duty=0.25))'],
    ["zap", "Murpin's zap", 'mix(tone("saw", 1900, 260, 0.24, 0.8, curve=1.4), noise(0.12, rate=9000, vol=0.35, seed=4))'],
    ["dash", "Bear's dash", 'mix(noise(0.22, vol=0.7, sweep=(1500, 9000), curve=1.6, seed=5), tone("saw", 320, 120, 0.2, 0.4))'],
    ["burp_crab", "Crab burp", "burp(150, 62, 0.36)"],
    ["burp_octopus", "Octopus burp", "burp(105, 44, 0.5, vib=0.07, seed=5)"],
    ["burp_boss", "Boss burp", 'mix(burp(78, 30, 0.95, vib=0.09, grit=0.5, seed=21), tone("sine", 52, 26, 0.95, 0.7, curve=1.1))'],
    ["tell_gull", "Gull's warning", 'mix(tone("saw", 1500, 2300, 0.34, 0.7, vib=0.1, vib_hz=19, curve=0.0, release=0.05), tone("square", 760, 1150, 0.34, 0.3, duty=0.2, vib=0.1, vib_hz=19, curve=0.0))'],
    ["music_level", "Market theme", 'render_track(124, 8, LEVEL_CHORDS, LEVEL_LEAD, "walk", "level", lead_duty=0.5)'],
  ];
  function parseWav(buf) {
    const v = new DataView(buf);
    let p = 12, rate = 0, bits = 8, data = null;
    while (p + 8 <= v.byteLength) {
      const id = String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3));
      const len = v.getUint32(p + 4, true);
      if (id === "fmt ") { rate = v.getUint32(p + 12, true); bits = v.getUint16(p + 22, true); }
      if (id === "data") { data = new Uint8Array(buf, p + 8, Math.min(len, v.byteLength - p - 8)); break; }
      p += 8 + len + (len & 1);
    }
    return { rate, bits, data, bytes: buf.byteLength };
  }

  mount("sound-board", (fig, stage) => {
    const root = document.createElement("div"); root.className = "bw-root";
    const grid = document.createElement("div"); grid.className = "sb-grid";
    grid.setAttribute("role", "group"); grid.setAttribute("aria-label", "Sounds");
    const code = document.createElement("pre"); code.className = "sb-code";
    const svg = svgEl("svg", { viewBox: "0 0 720 120", class: "sb-wave", role: "img", "aria-label": "Waveform" });
    const info = document.createElement("p"); info.className = "bw-info widget__readout"; info.setAttribute("aria-live", "polite");
    root.append(grid, code, svg, info);
    stage.appendChild(root);
    const cache = {};
    const audio = new Audio();
    let current = null, raf = 0, head = null;
    function load(name) {
      if (!cache[name]) cache[name] = fetch(new URL("audio/" + name + ".wav", SCRIPT_SRC)).then((r) => r.arrayBuffer()).then(parseWav);
      return cache[name];
    }
    function wave(w) {
      svg.textContent = "";
      const N = 360, d = w.data, per = d.length / N;
      let top = "", bot = "";
      for (let i = 0; i < N; i++) {
        let lo = 255, hi = 0;
        const a = Math.floor(i * per), b = Math.max(a + 1, Math.floor((i + 1) * per));
        for (let j = a; j < b && j < d.length; j++) { const s = d[j]; if (s < lo) lo = s; if (s > hi) hi = s; }
        const x = (i / (N - 1)) * 720;
        top += (i ? "L" : "M") + x.toFixed(1) + "," + (60 - ((hi - 128) / 128) * 56).toFixed(1);
        bot = "L" + x.toFixed(1) + "," + (60 - ((lo - 128) / 128) * 56).toFixed(1) + bot;
      }
      svgEl("line", { x1: 0, x2: 720, y1: 60, y2: 60, class: "sb-axis" }, svg);
      svgEl("path", { d: top + bot + "Z", class: "sb-path" }, svg);
      head = svgEl("line", { x1: 0, x2: 0, y1: 2, y2: 118, class: "sb-head", opacity: 0 }, svg);
    }
    function tick() {
      if (!head || audio.paused || !audio.duration) { if (head) head.setAttribute("opacity", 0); return; }
      const x = (audio.currentTime / audio.duration) * 720;
      head.setAttribute("x1", x); head.setAttribute("x2", x); head.setAttribute("opacity", 1);
      raf = requestAnimationFrame(tick);
    }
    function select(i, play) {
      const [name, label, recipe] = SOUNDS[i];
      [...grid.children].forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
      code.textContent = recipe;
      return load(name).then((w) => {
        wave(w);
        const secs = w.data.length / w.rate;
        info.textContent = label + " · " + secs.toFixed(2) + " s · " + fmt(w.rate) + " Hz · " + w.bits + "-bit mono · " + (w.bytes / 1024).toFixed(1) + " KB";
        svg.setAttribute("aria-label", "Waveform of " + label + ", " + secs.toFixed(2) + " seconds");
        if (!play) return;
        if (current === name && !audio.paused) { audio.pause(); return; }
        current = name;
        audio.src = new URL("audio/" + name + ".wav", SCRIPT_SRC).href;
        audio.currentTime = 0;
        audio.play().then(() => { cancelAnimationFrame(raf); if (!reduce()) tick(); }).catch(() => {});
      });
    }
    SOUNDS.forEach(([name, label], i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = label + "<small>" + name + ".wav</small>";
      b.addEventListener("click", () => select(i, true));
      grid.appendChild(b);
    });
    return select(7, false);
  });
})();
