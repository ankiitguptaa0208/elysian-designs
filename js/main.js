/* =========================================================
   Elysian Designs — main.js (vanilla, no build step)
   ========================================================= */

// 1) Paste your free Web3Forms access key here (see README).
const FORM_ACCESS_KEY = "YOUR_KEY_HERE";

// 2) Optional hero frame sequence (most realistic, made from a video; see README).
//    If assets/frames/manifest.json exists it replaces the staged photos.
//    Set FRAMES_AUTODETECT to false to skip the check entirely.
const FRAMES_MANIFEST = "assets/frames/manifest.json";
const FRAMES_AUTODETECT = true;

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
  const canvas = hero.querySelector(".hero__canvas");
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
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  /* =========================================================
     HERO — the room assembles, step by step
     Timeline over hero progress p (0 → 1):
       hold stage 1, then 4 transitions (~0.2 each) with short holds,
       ending on a hold of stage 5.
     ========================================================= */
  const STAGES = ["Bare shell", "Walls and panelling", "Flooring and drapes", "The bed", "Styled and lit"];
  const TRANSITIONS = [[0.06, 0.26], [0.29, 0.49], [0.52, 0.72], [0.75, 0.95]];
  const BED_LAYER = 3;    // stage 4 settles into place from 24px below
  const LERP = 0.1;       // per-frame glide toward the scroll position

  let heroTop = 0, heroScroll = 1, heroBottom = 0;
  let target = 0, rendered = 0;
  let ready = false;       // stage images + masks decoded
  let framesMode = false;  // canvas image-sequence mode
  let running = false, lastTime = 0;
  let lastLabel = -1;
  const layerState = layers.map(() => "");

  function measure() {
    const rect = hero.getBoundingClientRect();
    heroTop = rect.top + window.scrollY;
    heroScroll = Math.max(1, hero.offsetHeight - window.innerHeight);
    heroBottom = heroTop + hero.offsetHeight;
    if (framesMode) sizeCanvas();
  }

  function readTarget() {
    return reduceMotion.matches ? 1 : clamp((window.scrollY - heroTop) / heroScroll);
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
    el.style.transform = "";
    el.style.opacity = state === "base" ? "1" : "0";
    el.style.visibility = state === "base" ? "visible" : "hidden";
  }

  function render(p) {
    camera.style.transform = "scale(" + (1.06 - 0.06 * p).toFixed(4) + ")";
    barFill.style.transform = "scaleX(" + p.toFixed(4) + ")";
    if (cue) cue.style.opacity = String(1 - smoothstep(0.03, 0.08, p));

    const t = TRANSITIONS.map(([a, b]) => clamp((p - a) / (b - a)));
    let base = 0;
    while (base < 4 && t[base] >= 1) base++;
    const tIn = base < 4 ? t[base] : 0;
    const incoming = tIn > 0 ? base + 1 : -1;
    const sweep = easeInOut(clamp(tIn / 0.9));    // how far the change has built across the room
    const alpha = easeInOut(clamp(tIn / 0.35));   // the built area becomes solid early
    setLabel(base + (incoming > 0 && sweep >= 0.5 ? 1 : 0));

    if (framesMode) { drawFrame(p); return; }
    if (!ready) return; // keep showing the empty room until everything is decoded

    for (let i = 0; i < layers.length; i++) {
      if (i === base) { showLayer(i, "base"); continue; }
      if (i !== incoming) { showLayer(i, "hidden"); continue; }
      // Incoming stage: masked to its changed areas, materialising in place.
      layerState[i] = "incoming";
      const el = layers[i];
      el.classList.add("is-incoming");
      el.style.visibility = "visible";
      el.style.opacity = alpha.toFixed(4);
      el.style.filter = sweep >= 0.999 ? "" : "blur(" + (6 * (1 - sweep)).toFixed(2) + "px) brightness(" + (1 + 0.15 * (1 - sweep)).toFixed(3) + ")";
      el.style.transform = i === BED_LAYER ? "translateY(" + (24 * (1 - sweep)).toFixed(2) + "px)" : "";
      el.style.setProperty("--s", sweep.toFixed(4));
      // At the very end, fill the rest of the mask so the hand-off to the full frame is seamless.
      el.style.setProperty("--fill", smoothstep(0.85, 1, tIn).toFixed(4));
    }
    bloom.style.opacity = easeInOut(t[3]).toFixed(4);
  }

  function updateHeader() {
    header.classList.toggle("is-solid", window.scrollY > heroBottom - header.offsetHeight - 1);
  }

  function tick(time) {
    if (lenis) lenis.raf(time);
    const dt = lastTime ? Math.min(64, time - lastTime) : 16.7;
    lastTime = time;
    target = readTarget();
    const k = 1 - Math.pow(1 - LERP, dt / 16.7);
    rendered += (target - rendered) * k;
    if (Math.abs(target - rendered) < 0.0002) rendered = target;
    render(rendered);
    updateHeader();
    if (lenis || rendered !== target) {
      window.requestAnimationFrame(tick);
    } else {
      running = false;
      lastTime = 0;
    }
  }

  function start() {
    if (running) return;
    running = true;
    window.requestAnimationFrame(tick);
  }

  measure();
  rendered = target = readTarget();
  render(rendered);
  updateHeader();
  start();

  window.addEventListener("scroll", start, { passive: true });
  window.addEventListener("resize", () => { measure(); start(); });
  window.addEventListener("load", () => { measure(); start(); });
  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) destroyLenis(); else initLenis();
    layerState.fill("");
    measure();
    rendered = target = readTarget();
    render(rendered);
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
  const maskUrls = [1, 2, 3, 4].map((k) => "assets/stages/mask-" + k + "-" + (k + 1) + ".webp");
  Promise.all([
    ...layers.map((l) => decodeImage(l.querySelector("img"))),
    ...maskUrls.map((src) => { const im = new Image(); im.src = src; return decodeImage(im); }),
  ]).then(() => {
    ready = true;
    hero.classList.add("is-ready");
    layerState.fill("");
    render(rendered);
    start();
  });

  /* ---------- Optional: canvas frame sequence ---------- */
  let frames = [];
  const ctx = canvas ? canvas.getContext("2d") : null;
  let lastDrawn = -1;

  function sizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(frameEl.offsetWidth * dpr);
    canvas.height = Math.round(frameEl.offsetHeight * dpr);
    lastDrawn = -1;
  }

  function drawFrame(p) {
    if (!frames.length) return;
    const want = Math.round(p * (frames.length - 1));
    // nearest frame that has finished loading
    let idx = -1;
    for (let d = 0; d < frames.length && idx < 0; d++) {
      if (frames[want - d] && frames[want - d].ready) idx = want - d;
      else if (frames[want + d] && frames[want + d].ready) idx = want + d;
    }
    if (idx < 0 || idx === lastDrawn) return;
    lastDrawn = idx;
    ctx.drawImage(frames[idx].img, 0, 0, canvas.width, canvas.height);
  }

  async function initFrames() {
    if (!FRAMES_AUTODETECT || reduceMotion.matches || !ctx) return;
    let manifest;
    try {
      const res = await fetch(FRAMES_MANIFEST, { cache: "no-cache" });
      if (!res.ok || !(res.headers.get("content-type") || "").includes("json")) return;
      manifest = await res.json();
    } catch (_) {
      return;
    }
    if (!manifest || !Array.isArray(manifest.frames) || !manifest.frames.length) return;
    const dir = FRAMES_MANIFEST.replace(/[^/]*$/, "");
    if (manifest.width && manifest.height) hero.style.setProperty("--ratio", manifest.width + " / " + manifest.height);
    frames = manifest.frames.map((name) => {
      const f = { img: new Image(), ready: false };
      f.img.decoding = "async";
      f.img.onload = () => { f.ready = true; if (framesMode) { lastDrawn = -1; start(); } };
      return f;
    });
    // first frame first, then the rest
    frames[0].img.onload = () => {
      frames[0].ready = true;
      framesMode = true;
      hero.classList.add("is-frames");
      canvas.hidden = false;
      measure();
      render(rendered);
      frames.forEach((f, i) => { if (i > 0) f.img.src = dir + manifest.frames[i]; });
    };
    frames[0].img.src = dir + manifest.frames[0];
  }
  initFrames();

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
