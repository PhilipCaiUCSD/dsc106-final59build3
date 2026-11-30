// Decoration and motion: the hero animation, sticky chapter bar, scroll reveals, line draw-on,
// and medal confetti. All of it is cosmetic: the page works without it, and motion is skipped
// for readers who ask their system for reduced motion.
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function decorInit() {
  heroCompare();
  topbar();
  scrollReveal();
  chartDrawOn();
}

// ---------------- Hero: drag to compare Athens 1896 with Rio 2016 ----------------
// Each side shows a photo if docs/img has one; otherwise its athletes drawn to scale, one dot each.
// Only numbers already stated in the intro appear here, so nothing gives away a later guess.
const HERO_ATHLETES = { then: 176, now: 11179 };
const PHOTO_CREDITS = {
  // Fill in when photos are added, e.g. then: "Athens 1896: Author, Public domain, via Wikimedia Commons",
  then: "", now: "",
};

function heroCompare() {
  const box = document.getElementById("compare");
  const divider = box.querySelector(".divider");
  let pos = 50;

  function set(p) {
    pos = Math.max(0, Math.min(100, p));
    box.style.setProperty("--pos", `${pos}%`);
    divider.setAttribute("aria-valuenow", Math.round(pos));
  }

  // Dots to scale, scattered with a fixed seed so the picture is the same on every visit.
  function drawDots() {
    box.querySelectorAll(".pane").forEach(fig => {
      const key = fig.classList.contains("then") ? "then" : "now";
      const canvas = fig.querySelector("canvas");
      const w = fig.clientWidth, h = fig.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr; canvas.height = h * dpr;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      let seed = key === "then" ? 11 : 29;
      const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const n = HERO_ATHLETES[key], r = key === "then" ? 2.6 : 1.25;
      ctx.fillStyle = key === "then" ? "rgba(232,205,160,.85)" : "rgba(170,210,255,.8)";
      for (let i = 0; i < n; i++) {
        ctx.beginPath(); ctx.arc(8 + rand() * (w - 16), 8 + rand() * (h - 70), r, 0, Math.PI * 2); ctx.fill();
      }
    });
    const anyDots = box.querySelector(".noimg");
    box.querySelector(".dot-note").hidden = !anyDots;
  }
  // Images that fail to load mark their side .noimg (inline onerror); redraw once everything settles.
  window.addEventListener("load", drawDots);
  window.addEventListener("resize", drawDots);
  drawDots();

  const credit = [PHOTO_CREDITS.then, PHOTO_CREDITS.now].filter(Boolean).join(" · ");
  document.getElementById("photo-credit").textContent = credit;

  const fromEvent = e => {
    const r = box.getBoundingClientRect();
    set((e.clientX - r.left) / r.width * 100);
  };
  let dragging = false;
  box.addEventListener("pointerdown", e => {
    dragging = true; box.setPointerCapture(e.pointerId); fromEvent(e);
    document.getElementById("compare-hint").classList.add("used");
  });
  box.addEventListener("pointermove", e => { if (dragging) fromEvent(e); });
  box.addEventListener("pointerup", () => { dragging = false; });
  box.addEventListener("pointercancel", () => { dragging = false; });
  divider.addEventListener("keydown", e => {
    const step = e.shiftKey ? 10 : 3;
    if (e.key === "ArrowLeft") { set(pos - step); e.preventDefault(); }
    if (e.key === "ArrowRight") { set(pos + step); e.preventDefault(); }
  });

  // A short sweep on load hints that the divider moves.
  if (!REDUCED) {
    const t0 = performance.now(), path = [50, 70, 32, 50];
    (function sweep(now) {
      if (dragging) return;
      const t = Math.min(1, (now - t0 - 700) / 2200);
      if (t < 0) return requestAnimationFrame(sweep);
      const seg = Math.min(2, Math.floor(t * 3)), u = t * 3 - seg, e = 0.5 - Math.cos(Math.PI * u) / 2;
      set(path[seg] + (path[seg + 1] - path[seg]) * e);
      if (t < 1) requestAnimationFrame(sweep);
    })(t0);
  }
}

// ---------------- Sticky chapter bar with reading progress ----------------
function topbar() {
  const bar = document.getElementById("topbar"), hero = document.querySelector(".hero");
  const progress = document.getElementById("progress");
  const onScroll = () => {
    bar.classList.toggle("show", window.scrollY > hero.offsetHeight - 80);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const links = new Map([...bar.querySelectorAll("[data-sec]")].map(a => [a.dataset.sec, a]));
  const chapterOf = { growth: "growth", spread: "spread", medals: "spread", bodies: "bodies", takeaways: "takeaways" };
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => a.classList.remove("on"));
    links.get(chapterOf[e.target.id])?.classList.add("on");
  }), { rootMargin: "-45% 0px -50% 0px" });
  Object.keys(chapterOf).forEach(id => { const s = document.getElementById(id); if (s) io.observe(s); });
}

// ---------------- Content slides up as it scrolls into view ----------------
function scrollReveal() {
  if (REDUCED) return;
  const items = [...document.querySelectorAll("main .viz > *")].filter(n => !n.classList.contains("gate"));
  items.forEach(n => n.classList.add("rv"));
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
  items.forEach(n => io.observe(n));
}

// ---------------- Lines draw themselves the first time a chart is seen ----------------
function chartDrawOn() {
  if (REDUCED) return;
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    drawOn(e.target);
  }), { threshold: 0.35 });
  ["#growth-chart", "#spread-chart", "#medal-chart"].forEach(s => { const n = document.querySelector(s); if (n) io.observe(n); });
}

function drawOn(el) {
  const DUR = 1600;
  const clear = function () { d3.select(this).style("stroke-dasharray", null).style("stroke-dashoffset", null).style("opacity", null); };
  d3.select(el).selectAll("path.series").each(function () {
    if (getComputedStyle(this).strokeDasharray !== "none") return;  // dashed lines keep their own pattern
    const len = this.getTotalLength();
    if (!len) return;
    d3.select(this).style("stroke-dasharray", `${len} ${len}`).style("stroke-dashoffset", len)
      .transition("draw").duration(DUR).ease(d3.easeCubicInOut).style("stroke-dashoffset", 0)
      .on("end interrupt", clear);
  });
  const dots = d3.select(el).selectAll("circle.dot");
  const xs = dots.nodes().map(n => +n.getAttribute("cx"));
  const [lo, hi] = d3.extent(xs);
  dots.style("opacity", 0).transition("draw")
    .delay(function () { return hi > lo ? DUR * (+this.getAttribute("cx") - lo) / (hi - lo) : 0; })
    .duration(250).style("opacity", 1).on("end interrupt", clear);
  d3.select(el).selectAll(".gap-area, .annotations").style("opacity", 0)
    .transition("draw").delay(DUR * 0.6).duration(600).style("opacity", null);
}

// ---------------- Confetti for a medal-worthy guess ----------------
function celebrate(anchor, tier) {
  if (!anchor) return;
  anchor.insertAdjacentHTML("afterbegin", `<span class="medal big ${tier} pop" aria-hidden="true"></span>`);
  if (REDUCED) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  document.body.appendChild(canvas);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const box = anchor.getBoundingClientRect();
  const colors = tier === "gold"
    ? ["#c9a227", "#f2d25c", "#fff0b3", "#d9822b", "#0b6fbf"]
    : ["#b8b8c2", "#e4e4ec", "#8f8f9c", "#0b6fbf"];
  const N = tier === "gold" ? 150 : 70;
  const bits = d3.range(N).map(() => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = 7 + Math.random() * 9;
    return { x: box.left + 28, y: box.top + 16, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, w: 5 + Math.random() * 5, h: 8 + Math.random() * 6,
      c: colors[Math.floor(Math.random() * colors.length)] };
  });
  const t0 = performance.now();
  (function tick(now) {
    const t = now - t0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.32; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.rot += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      ctx.globalAlpha = Math.max(0, 1 - t / 2200);
      ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.rot * 2)));
      ctx.restore();
    }
    if (t < 2200) requestAnimationFrame(tick); else canvas.remove();
  })(t0);
}
