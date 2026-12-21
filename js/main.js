/* =========================================================
   Elysian Designs — main.js (vanilla, no build step)
   ========================================================= */

// 1) Paste your free Web3Forms access key here (see README).
const FORM_ACCESS_KEY = "YOUR_KEY_HERE";

// 2) Optional hero video. If this file exists, it replaces the image reveal.
//    Set HERO_VIDEO_AUTODETECT to false to skip the check entirely.
const HERO_VIDEO_SRC = "assets/hero.mp4";
const HERO_VIDEO_AUTODETECT = true;

(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Footer year ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Header: border once scrolled ---------- */
  const header = document.getElementById("site-header");
  const onHeaderScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  onHeaderScroll();
  window.addEventListener("scroll", onHeaderScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  const toggle = document.querySelector(".nav__toggle");
  const menu = document.getElementById("nav-menu");

  function setMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
  }
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  /* =========================================================
     HERO — scroll-driven room transformation
     One rAF per scroll burst, one custom property (--p).
     ========================================================= */
  const hero = document.querySelector(".hero");
  const stageLabel = hero.querySelector(".hero__stage-label");
  const stageNum = hero.querySelector(".hero__stage-num");
  const video = hero.querySelector(".hero__video");

  const STAGES = [
    [0.00, "Bare shell"],
    [0.14, "Walls and panelling"],
    [0.30, "Flooring"],
    [0.45, "The bed"],
    [0.60, "Lighting"],
    [0.76, "Styling"],
    [0.93, "Ready to move in"],
  ];

  let ticking = false;
  let lastP = -1;
  let lastStage = -1;
  let videoReady = false;
  let pendingTime = null;

  function stageFor(p) {
    let i = 0;
    while (i < STAGES.length - 1 && p >= STAGES[i + 1][0]) i++;
    return i;
  }

  function setStage(i) {
    if (i === lastStage) return;
    lastStage = i;
    stageLabel.textContent = STAGES[i][1];
    stageNum.textContent = String(i + 1).padStart(2, "0") + " / " + String(STAGES.length).padStart(2, "0");
    stageLabel.classList.remove("is-changing");
    void stageLabel.offsetWidth; // restart the small fade-in
    stageLabel.classList.add("is-changing");
  }

  function scrubVideo(p) {
    if (!videoReady || !video.duration) return;
    const t = Math.min(video.duration - 0.05, p * video.duration);
    if (video.seeking) { pendingTime = t; return; }
    if (Math.abs(video.currentTime - t) > 0.01) video.currentTime = t;
  }

  function update() {
    ticking = false;
    let p;
    if (reduceMotion.matches) {
      p = 1;
    } else {
      const rect = hero.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      p = distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : 1;
    }
    if (Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    hero.style.setProperty("--p", p.toFixed(4));
    setStage(stageFor(p));
    scrubVideo(p);
  }

  function requestUpdate() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  reduceMotion.addEventListener("change", () => { lastP = -1; requestUpdate(); });
  update();

  /* Optional video mode: use assets/hero.mp4 if it exists */
  async function initHeroVideo() {
    if (!HERO_VIDEO_AUTODETECT || reduceMotion.matches || !video) return;
    try {
      const res = await fetch(HERO_VIDEO_SRC, { method: "HEAD", cache: "no-store" });
      const type = res.headers.get("content-type") || "";
      if (!res.ok || type.includes("text/html")) return; // missing: keep the image reveal
    } catch (_) {
      return;
    }
    video.addEventListener("loadeddata", () => {
      videoReady = true;
      hero.classList.add("is-video");
      video.hidden = false;
      lastP = -1;
      requestUpdate();
    }, { once: true });
    video.addEventListener("seeked", () => {
      if (pendingTime !== null) { const t = pendingTime; pendingTime = null; video.currentTime = t; }
    });
    video.muted = true;
    video.preload = "auto";
    video.src = HERO_VIDEO_SRC;
    video.load();
  }
  initHeroVideo();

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
