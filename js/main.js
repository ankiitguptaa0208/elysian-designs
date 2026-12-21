/* =========================================================
   Elysian Designs — main.js (vanilla, no build step)
   ========================================================= */

// 1) Paste your free Web3Forms access key here (see README).
const FORM_ACCESS_KEY = "YOUR_KEY_HERE";

// 2) Optional hero video (see README). If this file exists, the first scroll
//    plays it instead of the built-in photo animation. Set to "" to skip the check.
const HERO_VIDEO = "assets/hero.mp4";

// 3) Length of the built-in photo animation, in milliseconds.
const HERO_PLAY_MS = 4000;

(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = window.matchMedia("(pointer: coarse)");
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------- Footer year ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Elements ---------- */
  const header = document.getElementById("site-header");
  const hero = document.querySelector(".hero");
  const camera = hero.querySelector(".hero__camera");
  const frameEl = hero.querySelector(".hero__frame");
  const layers = Array.from(hero.querySelectorAll(".hero__layer"));
  const bloom = hero.querySelector(".hero__bloom");
  const videoEl = hero.querySelector(".hero__video");
  const stageLabel = hero.querySelector(".hero__stage-label");
  const stageNum = hero.querySelector(".hero__stage-num");
  const barFill = hero.querySelector(".hero__bar-fill");
  const cue = hero.querySelector(".hero__cue");

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  function initLenis() {
    if (lenis || !window.Lenis || reduceMotion.matches || coarsePointer.matches) return;
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
  }
  function destroyLenis() {
    if (!lenis) return;
    lenis.destroy();
    lenis = null;
  }
  initLenis();

  // In-page links: glide with Lenis, landing below the fixed nav.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && phase === "playing") finish(); // jumping away: show the finished room
    if (!a || !lenis || a.classList.contains("skip-link")) return;
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(id === "#top" ? 0 : target, { offset: id === "#top" ? 0 : -header.offsetHeight });
    history.pushState(null, "", id);
  });

  /* ---------- Mobile menu ---------- */
  const toggle = document.querySelector(".nav__toggle");
  const menu = document.getElementById("nav-menu");

  function setMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
    if (lenis) open ? lenis.stop() : !locked && lenis.start();
  }
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  /* =========================================================
     HERO — the room assembles, step by step
     The page opens on the bare room. The visitor's first scroll (wheel,
     swipe or arrow/space key) plays the whole transformation once while
     the page is held still; normal scrolling resumes when it ends.
     It plays assets/hero.mp4 if that file exists, otherwise the built-in
     photo animation below, over HERO_PLAY_MS.
     Timeline over progress p (0 → 1): a short hold on stage 1, then 4 steps
     with short holds, ending on stage 5.

     Each step k → k+1 has:
       rest   – the next photo, masked to what changed (walls, floor…),
                revealed with a soft directional sweep or a fade
       pieces – objects cut out of the next photo (assets/stages/piece-*),
                each with its own motion: sconces pop on, drapes unfurl,
                the bed drops in and settles, the chandelier lowers and
                swings, lamps grow, bedding drops onto the bed…
       plates – the wall/ceiling behind a moving object, so the spot it
                lands on never shows the previous stage
     When a step completes, the full next photo takes over (identical pixels).
     Piece ids and boxes match PIECES in scripts/build-stages.js.
     ========================================================= */
  const STAGES = ["Bare shell", "Walls and panelling", "Flooring and drapes", "The bed", "Styled and lit"];
  const TRANSITIONS = [[0.06, 0.26], [0.29, 0.49], [0.52, 0.72], [0.75, 0.95]];

  // box: [x0, y0, x1, y1] as fractions of the photo; t: [start, end] within the step
  const STEPS = [
    { // 1 → 2: walls and panelling
      rest: { fx: "sweep", dir: "to left", edge: 0.12, t: [0, 0.7] },
      plates: [
        { file: "plate-1-2-sconce-r.webp", piece: "sconce-r", box: [0.8208, 0.227, 1, 0.5631], follows: "rest", at: [0.913, 0.395] },
        { file: "plate-1-2-sconce-l.webp", piece: "sconce-l", box: [0.4714, 0.2525, 0.6547, 0.5697], follows: "rest", at: [0.563, 0.41] },
      ],
      pieces: [
        { id: "sconce-r", fx: "pop", t: [0.34, 0.6], origin: "91.3% 39.5%" },
        { id: "sconce-l", fx: "pop", t: [0.62, 0.88], origin: "56.3% 41%" },
      ],
    },
    { // 2 → 3: flooring and drapes
      rest: { fx: "sweep", dir: "to top", edge: 0.1, t: [0, 0.62] },
      pieces: [
        { id: "rod", fx: "sweep", dir: "to right", edge: 0.15, box: [0.06, 0.03, 0.335, 0.166], t: [0.3, 0.52] },
        { id: "drape-l", fx: "unfurl", edge: 0.1, box: [0.06, 0.08, 0.165, 0.861], t: [0.45, 0.82] },
        { id: "drape-r", fx: "unfurl", edge: 0.1, box: [0.21, 0.12, 0.33, 0.801], t: [0.55, 0.92] },
      ],
    },
    { // 3 → 4: the bed
      rest: { fx: "fade", t: [0.75, 1] },
      shadow: true,
      pieces: [
        { id: "rug", fx: "sweep", dir: "to right", edge: 0.2, box: [0.325, 0.841, 0.915, 1], t: [0, 0.32] },
        { id: "ns-l", fx: "rise", box: [0.49, 0.648, 0.58, 0.701], t: [0.2, 0.42] },
        { id: "ns-r", fx: "rise", box: [0.874, 0.668, 0.974, 0.845], t: [0.26, 0.5] },
        { id: "bed", fx: "drop", dy: -16, t: [0.4, 0.9] },
      ],
    },
    { // 4 → 5: styled and lit
      rest: { fx: "fade", t: [0.7, 1] },
      lights: [0.68, 0.86],
      pieces: [
        { id: "ceiling", fx: "sweep", dir: "to bottom", edge: 0.25, box: [0.071, 0, 1, 0.211], t: [0.32, 0.58] },
        { id: "chandelier", fx: "lower", edge: 0.04, box: [0.489, 0, 0.655, 0.229], origin: "57% 0%", t: [0, 0.42] },
        { id: "chair", fx: "sweep", dir: "to right", edge: 0.35, box: [0.16, 0.6, 0.38, 0.861], t: [0.3, 0.6] },
        { id: "lamp-l", fx: "grow", origin: "54.5% 67%", t: [0.44, 0.62] },
        { id: "lamp-r", fx: "grow", origin: "93% 70%", t: [0.5, 0.68] },
        { id: "bedding", fx: "settle", origin: "63% 90%", t: [0.55, 0.9] },
      ],
    },
  ];
  const FLICKER = [[0, 0], [0.12, 0.85], [0.22, 0.1], [0.36, 0.95], [0.46, 0.4], [0.62, 1], [1, 1]];

  let heroBottom = 0;
  let progress = 0;        // 0 = bare room, 1 = finished room
  let phase = "idle";      // idle → playing → done
  let locked = false;      // page held still while the hero plays
  let playStart = 0;
  let video = null;        // the <video> once assets/hero.mp4 is ready
  let ready = false;       // stage images, masks and plates decoded
  let running = false;
  let lastLabel = -1, activeStep = -2;
  const layerState = layers.map(() => "");

  function measure() {
    heroBottom = hero.getBoundingClientRect().bottom + window.scrollY;
  }

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutBack = (t, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
  const local = (t, [a, b]) => clamp((t - a) / (b - a));
  const pct = (v) => (v * 100).toFixed(2) + "%";

  // Position along a gradient direction for a box (0 = where the sweep starts)
  function axisRange(dir, box) {
    const [x0, y0, x1, y1] = box || [0, 0, 1, 1];
    if (dir === "to right") return [x0, x1];
    if (dir === "to left") return [1 - x1, 1 - x0];
    if (dir === "to bottom") return [y0, y1];
    return [1 - y1, 1 - y0]; // to top
  }
  function axisPoint(dir, [x, y]) {
    return dir === "to right" ? x : dir === "to left" ? 1 - x : dir === "to bottom" ? y : 1 - y;
  }
  // Sweep stops for progress s across a box, with a soft edge of width e
  function sweepStops(s, dir, box, e) {
    const [lo, hi] = axisRange(dir, box);
    const front = lo + s * (hi - lo + e);
    return [front - e, front];
  }
  function sweepMask(dir, maskUrl) {
    return "linear-gradient(" + dir + ", #000 var(--a), transparent var(--b)), url(\"" + maskUrl + "\")";
  }

  /* Build the step elements (pieces, plates, shadow) once the photos are decoded */
  const stepEls = [];
  function buildSteps() {
    STEPS.forEach((step, si) => {
      const layer = layers[si + 1];
      const src = layer.querySelector("img").currentSrc || layer.querySelector("img").src;
      const wrap = document.createElement("div");
      wrap.className = "hero__step";
      wrap.setAttribute("aria-hidden", "true");
      const tag = (si + 1) + "-" + (si + 2);
      const els = { wrap, plates: [], pieces: [], shadow: null };

      (step.plates || []).forEach((pl) => {
        const img = document.createElement("img");
        img.className = "hero__plate";
        img.alt = "";
        img.src = "assets/stages/" + pl.file;
        const [x0, y0, x1, y1] = pl.box;
        Object.assign(img.style, { left: pct(x0), top: pct(y0), width: pct(x1 - x0), height: pct(y1 - y0) });
        els.plates.push({ el: img, cfg: pl });
      });

      if (step.shadow) {
        const sh = document.createElement("div");
        sh.className = "hero__shadow";
        wrap.appendChild(sh);
        els.shadow = sh;
      }

      step.pieces.forEach((pc) => {
        const el = document.createElement("div");
        el.className = "hero__piece";
        const maskUrl = "assets/stages/piece-" + tag + "-" + pc.id + ".webp";
        const sweeping = ["sweep", "unfurl", "rise", "lower"].includes(pc.fx);
        const dir = pc.fx === "unfurl" || pc.fx === "lower" ? "to bottom" : pc.fx === "rise" ? "to top" : pc.dir;
        const mask = sweeping ? sweepMask(dir, maskUrl) : "url(\"" + maskUrl + "\")";
        el.style.webkitMaskImage = mask;
        el.style.maskImage = mask;
        if (sweeping) { el.style.webkitMaskComposite = "source-in"; el.style.maskComposite = "intersect"; }
        if (pc.origin) el.style.transformOrigin = pc.origin;
        const img = document.createElement("img");
        img.alt = "";
        img.src = src;
        el.appendChild(img);
        // its clean plate (if any) sits directly beneath it, above earlier pieces
        els.plates.filter((pl) => pl.cfg.piece === pc.id).forEach((pl) => wrap.appendChild(pl.el));
        wrap.appendChild(el);
        els.pieces.push({ el, cfg: pc, dir, edge: pc.edge || 0.18 });
      });

      // Stacking: just above the incoming stage layer
      layer.after(wrap);
      stepEls.push(els);
    });
  }

  function setLabel(i) {
    if (i === lastLabel) return;
    const first = lastLabel === -1;
    lastLabel = i;
    stageLabel.textContent = STAGES[i];
    stageNum.textContent = "0" + (i + 1) + " / 05";
    if (!first && stageLabel.animate && !reduceMotion.matches) {
      stageLabel.animate(
        [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
        { duration: 420, easing: "cubic-bezier(.22,.61,.36,1)" }
      );
    }
  }

  function showLayer(i, state) {
    if (layerState[i] === state) return;
    layerState[i] = state;
    const el = layers[i];
    el.classList.remove("is-incoming");
    el.style.filter = "";
    el.style.opacity = state === "base" ? "1" : "0";
    el.style.visibility = state === "base" ? "visible" : "hidden";
  }

  function flicker(u) {
    for (let i = 1; i < FLICKER.length; i++) {
      const [a, va] = FLICKER[i - 1], [b, vb] = FLICKER[i];
      if (u <= b) return va + (vb - va) * ((u - a) / (b - a));
    }
    return 1;
  }

  // One moving piece at local progress u (0 → 1)
  function renderPiece(pc, u) {
    const { el, cfg } = pc;
    if (u <= 0) { el.style.visibility = "hidden"; return; }
    el.style.visibility = "visible";
    let opacity = 1, transform = "", filter = "";
    const setSweep = (s) => {
      const [a, b] = sweepStops(s, pc.dir, cfg.box, pc.edge);
      el.style.setProperty("--a", pct(a));
      el.style.setProperty("--b", pct(b));
    };
    switch (cfg.fx) {
      case "sweep":
      case "rise":
        setSweep(easeInOut(u));
        filter = "brightness(" + (1 + 0.12 * (1 - u)).toFixed(3) + ")";
        break;
      case "unfurl": { // drapes falling open from the rod
        setSweep(easeOutCubic(u));
        const sway = Math.sin(u * 9) * (1 - u) * 0.6;
        transform = "skewX(" + sway.toFixed(3) + "deg)";
        el.style.transformOrigin = "50% 0%";
        break;
      }
      case "pop": // sconces: pop onto the wall with a glint
        opacity = smoothstep(0, 0.3, u);
        transform = "scale(" + (0.55 + 0.45 * easeOutBack(u)).toFixed(4) + ")";
        filter = "brightness(" + (1 + 0.9 * (1 - smoothstep(0.3, 1, u))).toFixed(3) + ")";
        break;
      case "grow": // lamps rise up from the nightstands
        opacity = smoothstep(0, 0.35, u);
        transform = "scaleY(" + (0.35 + 0.65 * easeOutBack(u, 1.6)).toFixed(4) + ")";
        break;
      case "drop": { // the bed drops in and settles
        const e = easeOutBack(u, 1.15);
        opacity = smoothstep(0, 0.06, u);
        const squash = u > 0.45 ? 1 - 0.012 * Math.sin(clamp((u - 0.45) / 0.35) * Math.PI) : 1;
        transform = "translateY(" + (cfg.dy * (1 - e)).toFixed(3) + "%) scaleY(" + squash.toFixed(4) + ")";
        el.style.transformOrigin = "60% 95%";
        filter = u < 0.45 ? "blur(" + (1.2 * (1 - u / 0.45)).toFixed(2) + "px)" : "";
        break;
      }
      case "lower": { // the chandelier lowers on its chain and swings to rest
        setSweep(easeOutCubic(clamp(u * 1.5)));
        const y = -7 * (1 - easeOutCubic(u));
        const swing = 3.2 * Math.sin(u * 15) * Math.pow(1 - u, 2);
        transform = "translateY(" + y.toFixed(3) + "%) rotate(" + swing.toFixed(3) + "deg)";
        break;
      }
      case "settle": { // bedding drops onto the mattress and settles
        const e = easeOutBack(u, 1.1);
        opacity = smoothstep(0, 0.07, u);
        transform = "translateY(" + (-5 * (1 - e)).toFixed(3) + "%) scale(" + (1.025 - 0.025 * easeOutCubic(u)).toFixed(4) + ")";
        break;
      }
    }
    el.style.opacity = opacity.toFixed(4);
    el.style.transform = transform;
    el.style.filter = filter;
  }

  function render(p) {
    camera.style.transform = "scale(" + (1.06 - 0.06 * p).toFixed(4) + ")";
    barFill.style.transform = "scaleX(" + p.toFixed(4) + ")";
    if (cue) cue.style.opacity = String(1 - smoothstep(0.03, 0.08, p));

    const t = TRANSITIONS.map(([a, b]) => clamp((p - a) / (b - a)));
    let base = 0;
    while (base < 4 && t[base] >= 1) base++;
    const tIn = base < 4 ? t[base] : 0;
    const step = tIn > 0 ? base : -1;           // active step index, or -1 when holding
    setLabel(base + (step >= 0 && tIn >= 0.5 ? 1 : 0));

    if (video) return;  // the video carries the picture
    if (!ready) return; // keep showing the empty room until everything is decoded

    for (let i = 0; i < layers.length; i++) {
      if (i === base) showLayer(i, "base");
      else if (i !== base + 1 || step < 0) showLayer(i, "hidden");
    }
    if (activeStep !== step) {
      stepEls.forEach((s, i) => { s.wrap.style.visibility = i === step ? "visible" : "hidden"; });
      activeStep = step;
    }

    // Lights: the room dims slightly during the last step, then the lights flicker on
    const lightsU = local(t[3], STEPS[3].lights);
    const dim = smoothstep(0, 0.25, t[3]) * (1 - smoothstep(0, 0.4, lightsU));
    frameEl.style.filter = dim > 0.001 && t[3] < 1 ? "brightness(" + (1 - 0.12 * dim).toFixed(3) + ")" : "";
    bloom.style.opacity = (t[3] >= 1 ? 1 : flicker(lightsU)).toFixed(4);

    if (step < 0) return;
    const cfg = STEPS[step];
    const els = stepEls[step];

    // Rest of the change on the incoming photo
    const layer = layers[step + 1];
    layerState[step + 1] = "incoming";
    layer.classList.add("is-incoming");
    layer.style.visibility = "visible";
    const ru = local(tIn, cfg.rest.t);
    let restS = 1;
    if (cfg.rest.fx === "sweep") {
      restS = easeInOut(ru);
      layer.style.opacity = ru > 0 ? "1" : "0";
      layer.style.setProperty("--dir", cfg.rest.dir);
      layer.style.setProperty("--e", pct(cfg.rest.edge));
      layer.style.setProperty("--s", restS.toFixed(4));
      layer.style.filter = restS < 0.999 ? "blur(" + (2.5 * (1 - restS)).toFixed(2) + "px) brightness(" + (1 + 0.1 * (1 - restS)).toFixed(3) + ")" : "";
    } else {
      layer.style.setProperty("--s", "1");
      layer.style.opacity = easeInOut(ru).toFixed(4);
      layer.style.filter = "";
    }
    // At the very end, fill in the rest of the frame for a seamless hand-off
    layer.style.setProperty("--fill", smoothstep(0.9, 1, tIn).toFixed(4));

    // Clean plates appear when the surface behind them is built
    els.plates.forEach(({ el, cfg: pl }) => {
      let cover;
      if (pl.follows === "rest") {
        const [, front] = sweepStops(restS, cfg.rest.dir, null, cfg.rest.edge);
        cover = clamp((front - axisPoint(cfg.rest.dir, pl.at)) / cfg.rest.edge);
      } else {
        const host = els.pieces.find((x) => x.cfg.id === pl.follows);
        const hu = local(tIn, host.cfg.t);
        const [, front] = sweepStops(easeInOut(hu), host.dir, host.cfg.box, host.edge);
        cover = hu <= 0 ? 0 : clamp((front - axisPoint(host.dir, pl.at)) / host.edge);
      }
      el.style.opacity = cover.toFixed(4);
    });

    // Objects
    els.pieces.forEach((pc) => renderPiece(pc, local(tIn, pc.cfg.t)));

    // Contact shadow under the bed as it lands
    if (els.shadow) {
      const bed = els.pieces.find((x) => x.cfg.id === "bed");
      const u = local(tIn, bed.cfg.t);
      const o = u <= 0 ? 0 : smoothstep(0.05, 0.5, u) * (1 - smoothstep(0.6, 1, u));
      els.shadow.style.opacity = o.toFixed(4);
      els.shadow.style.transform = "scaleX(" + (0.7 + 0.3 * easeOutCubic(u)).toFixed(4) + ")";
    }
  }

  function updateHeader() {
    header.classList.toggle("is-solid", window.scrollY > heroBottom - header.offsetHeight - 1);
  }

  function tick(time) {
    if (lenis) lenis.raf(time);
    if (phase === "playing") {
      if (video) {
        progress = video.duration ? clamp(video.currentTime / video.duration) : 0;
      } else if (ready) { // the clock starts once every photo is decoded
        if (!playStart) playStart = time;
        progress = clamp((time - playStart) / HERO_PLAY_MS);
      }
      render(progress);
      if (!video && progress >= 1) finish();
    }
    updateHeader();
    if (lenis || phase === "playing") window.requestAnimationFrame(tick);
    else running = false;
  }

  function start() {
    if (running) return;
    running = true;
    window.requestAnimationFrame(tick);
  }

  /* ---------- Play once, on the first scroll ---------- */
  function lockScroll(on) {
    locked = on;
    if (lenis) on ? lenis.stop() : lenis.start();
  }

  function play(lock) {
    if (phase !== "idle") return;
    phase = "playing";
    playStart = 0;
    hero.classList.add("is-playing");
    if (lock) lockScroll(true);
    if (video) {
      video.currentTime = 0;
      const pr = video.play();
      if (pr) pr.catch(() => dropVideo()); // blocked: fall back to the photos
    }
    start();
  }

  function finish() {
    if (phase === "done") return;
    phase = "done";
    progress = 1;
    if (video && !video.ended) { video.pause(); if (video.duration) video.currentTime = video.duration; }
    render(1);
    hero.classList.remove("is-playing");
    if (locked) lockScroll(false);
    start();
  }

  const isField = (el) => el && el.closest && el.closest("input, textarea, select, [contenteditable]");
  const SCROLL_KEYS = ["ArrowDown", "PageDown", "End", " ", "Spacebar"];

  // A scroll gesture: the first one plays the hero; any during playback are held.
  function onIntent(e, down) {
    if (phase === "done" || document.body.classList.contains("menu-open")) return;
    if (phase === "idle") {
      if (!down || window.scrollY > 4) return;
      play(true);
    }
    if (locked && e.cancelable) e.preventDefault();
  }

  window.addEventListener("wheel", (e) => onIntent(e, e.deltaY > 0), { passive: false, capture: true });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && phase === "playing") { finish(); return; } // skip
    if (!SCROLL_KEYS.includes(e.key) || isField(e.target)) return;
    if ((e.key === " " || e.key === "Spacebar") && e.target.closest && e.target.closest("button, a")) return;
    onIntent(e, true);
  }, { capture: true });
  let touchY = null;
  window.addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (touchY === null) return;
    onIntent(e, touchY - e.touches[0].clientY > 6);
  }, { passive: false });
  window.addEventListener("touchend", () => { touchY = null; }, { passive: true });

  // Any other way the page moves (scrollbar drag, a #link, restored position):
  // play without holding the page.
  window.addEventListener("scroll", () => {
    if (phase === "idle" && window.scrollY > 4) play(false);
    start();
  }, { passive: true });

  measure();
  if (reduceMotion.matches) phase = "done";
  progress = phase === "done" ? 1 : 0;
  render(progress);
  updateHeader();
  start();

  window.addEventListener("resize", () => { measure(); start(); });
  window.addEventListener("load", () => { measure(); start(); });
  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) { destroyLenis(); finish(); } else initLenis();
    layerState.fill("");
    measure();
    render(progress);
    start();
  });

  /* Wait until every stage image and mask is decoded, then enable the effect. */
  function decodeImage(img) {
    if (!img.decode) return Promise.resolve();
    return img.decode().catch(() => new Promise((res) => {
      if (img.complete) return res();
      img.addEventListener("load", res, { once: true });
      img.addEventListener("error", res, { once: true });
    }));
  }
  const extraUrls = [];
  STEPS.forEach((step, si) => {
    const tag = (si + 1) + "-" + (si + 2);
    extraUrls.push("assets/stages/mask-" + tag + ".webp");
    step.pieces.forEach((pc) => extraUrls.push("assets/stages/piece-" + tag + "-" + pc.id + ".webp"));
    (step.plates || []).forEach((pl) => extraUrls.push("assets/stages/" + pl.file));
  });
  Promise.all([
    ...layers.map((l) => decodeImage(l.querySelector("img"))),
    ...extraUrls.map((src) => { const im = new Image(); im.src = src; return decodeImage(im); }),
  ]).then(() => {
    buildSteps();
    ready = true;
    hero.classList.add("is-ready");
    layerState.fill("");
    activeStep = -2;
    render(progress);
    start();
  });

  /* ---------- Optional: hero video (assets/hero.mp4) ---------- */
  function dropVideo() {
    if (!video) return;
    video.pause();
    video.hidden = true;
    video = null;
    hero.classList.remove("is-video");
    hero.style.removeProperty("--ratio");
    layerState.fill("");
    activeStep = -2;
    playStart = 0;
    render(progress);
  }

  async function initVideo() {
    if (!HERO_VIDEO || !videoEl || phase !== "idle") return;
    try {
      const res = await fetch(HERO_VIDEO, { method: "HEAD", cache: "no-cache" });
      if (!res.ok || !(res.headers.get("content-type") || "").startsWith("video")) return;
    } catch (_) {
      return;
    }
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.preload = "auto";
    videoEl.addEventListener("loadeddata", () => {
      if (phase !== "idle") return; // the photos already started; keep them
      hero.style.setProperty("--ratio", videoEl.videoWidth + " / " + videoEl.videoHeight);
      videoEl.hidden = false;
      video = videoEl;
      hero.classList.add("is-video");
      measure();
    }, { once: true });
    videoEl.addEventListener("ended", () => { if (video) finish(); });
    videoEl.addEventListener("error", () => dropVideo());
    videoEl.src = HERO_VIDEO;
    videoEl.load();
  }
  initVideo();

  /* =========================================================
     Portfolio — before / after slider (native range input)
     ========================================================= */
  document.querySelectorAll(".ba").forEach((ba) => {
    const range = ba.querySelector(".ba__range");
    const sync = () => {
      ba.style.setProperty("--pos", range.value + "%");
      range.setAttribute("aria-valuetext", range.value + "% before, " + (100 - range.value) + "% after");
    };
    range.addEventListener("input", sync);
    sync();
  });

  /* =========================================================
     Contact form — Web3Forms
     ========================================================= */
  const form = document.getElementById("contact-form");
  if (!form) return;

  const statusEl = form.querySelector(".form__status");
  const submitBtn = form.querySelector('button[type="submit"]');
  const btnLabel = submitBtn.querySelector(".btn__label");
  const BTN_TEXT = btnLabel.textContent;

  const rules = {
    name: (v) => (v.trim().length >= 2 ? "" : "Please enter your name."),
    phone: (v) => {
      const digits = v.replace(/[\s\-()]/g, "").replace(/^(\+91|0091|0)/, "");
      return /^[6-9]\d{9}$/.test(digits) ? "" : "Please enter a valid 10-digit Indian mobile number.";
    },
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Please enter a valid email address."),
    city: (v) => (v.trim() ? "" : "Which city is your home in?"),
    space_type: (v) => (v ? "" : "Please choose a space type."),
    budget: (v) => (v ? "" : "Please choose a budget range."),
  };

  function validateField(el) {
    const rule = rules[el.name];
    if (!rule) return true;
    const msg = rule(el.value);
    const errEl = document.getElementById(el.getAttribute("aria-describedby"));
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    if (errEl) errEl.textContent = msg;
    return !msg;
  }

  Object.keys(rules).forEach((name) => {
    const el = form.elements[name];
    el.addEventListener("blur", () => { if (el.value) validateField(el); });
    el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") validateField(el); });
    el.addEventListener("change", () => { if (el.getAttribute("aria-invalid") === "true") validateField(el); });
  });

  function showStatus(kind, html) {
    statusEl.className = "form__status is-" + kind;
    statusEl.innerHTML = html;
  }

  function setLoading(on) {
    submitBtn.disabled = on;
    submitBtn.setAttribute("aria-busy", String(on));
    btnLabel.textContent = on ? "Sending…" : BTN_TEXT;
    const spinner = submitBtn.querySelector(".btn__spinner");
    if (on && !spinner) submitBtn.insertAdjacentHTML("afterbegin", '<span class="btn__spinner" aria-hidden="true"></span>');
    if (!on && spinner) spinner.remove();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    statusEl.textContent = "";
    statusEl.className = "form__status";

    let firstInvalid = null;
    Object.keys(rules).forEach((name) => {
      const el = form.elements[name];
      if (!validateField(el) && !firstInvalid) firstInvalid = el;
    });
    if (firstInvalid) { firstInvalid.focus(); return; }

    if (!FORM_ACCESS_KEY || FORM_ACCESS_KEY === "YOUR_KEY_HERE") {
      showStatus("info",
        "<strong>The form is not configured yet.</strong> Your message was not sent. " +
        'Please call <a href="tel:+919876543210">+91 98765 43210</a> or ' +
        '<a href="https://wa.me/919876543210" target="_blank" rel="noopener">message us on WhatsApp</a> for now.');
      return;
    }

    const data = Object.fromEntries(new FormData(form).entries());
    if (data.botcheck) return; // bot filled the hidden trap
    delete data.botcheck;
    const payload = Object.assign({
      access_key: FORM_ACCESS_KEY,
      subject: "New design call request from " + data.name,
      from_name: "Elysian Designs website",
    }, data);

    setLoading(true);
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        form.reset();
        form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
        showStatus("success", "<strong>Thank you, we have your request.</strong> A designer will call you within one working day.");
      } else {
        throw new Error(json.message || "Request failed");
      }
    } catch (err) {
      showStatus("error",
        "<strong>Sorry, something went wrong and your message was not sent.</strong> Please try again, or call " +
        '<a href="tel:+919876543210">+91 98765 43210</a>.');
    } finally {
      setLoading(false);
    }
  });
})();
