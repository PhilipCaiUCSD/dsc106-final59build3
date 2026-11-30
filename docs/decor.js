// Decoration and motion: the hero animation, sticky chapter bar, scroll reveals, line draw-on,
// and medal confetti. All of it is cosmetic: the page works without it, and motion is skipped
// for readers who ask their system for reduced motion.
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function decorInit(games) {
  heroAnimation(games);
  topbar();
  scrollReveal();
  chartDrawOn();
}

// ---------------- Hero: the Games filling up, one dot per ~12 athletes ----------------
function heroAnimation(games) {
  const canvas = document.getElementById("hero-canvas");
  const hero = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const summer = games.filter(g => g.Season === "Summer");
  const PER = 12, STEP_MS = 280;
  const WOMEN = [255, 140, 105], MEN = [125, 192, 255];
  const fmt = d3.format(",");
  const el = id => document.getElementById(id);
  let w = 0, h = 0, dots = [], step = -1, timer = null, running = false;

  function size() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener("resize", () => { size(); if (!running) frame(performance.now()); });

  // Dots crowd toward the right so the title on the left stays readable.
  const newDot = now => ({
    fx: 1 - Math.random() ** 1.7, fy: 0.06 + Math.random() * 0.88,
    r: 1.3 + Math.random() * 1.5, phase: Math.random() * Math.PI * 2,
    born: now, sx: Math.random(), mix: 0, target: 0, dying: null,
  });

  function setGames(i, now) {
    const g = summer[i];
    const n = Math.round(g.athletes / PER);
    const live = dots.filter(d => d.dying == null);
    if (live.length < n) for (let k = live.length; k < n; k++) dots.push(newDot(REDUCED ? now - 5000 : now));
    else live.slice(n).forEach(d => { d.dying = now; });
    const alive = dots.filter(d => d.dying == null);
    const women = Math.round(alive.length * g.womenShare);
    // Keep existing colours where possible: flip only as many dots as the share requires.
    let have = alive.filter(d => d.target === 1).length;
    for (const d of alive) {
      if (have < women && d.target === 0) { d.target = 1; have++; }
      else if (have > women && d.target === 1) { d.target = 0; have--; }
    }
    el("hs-year").textContent = g.Year;
    el("hs-city").textContent = typeof cityOf === "function" ? cityOf(g) : g.city;
    el("hs-ath").textContent = fmt(g.athletes);
    el("hs-cty").textContent = g.countries;
    el("hs-wom").textContent = fmtPctHero(g.womenShare);
    document.querySelectorAll(".hero-stats .num").forEach(n => {
      n.classList.remove("tick"); void n.offsetWidth; n.classList.add("tick");
    });
  }
  const fmtPctHero = v => `${Math.round(v * 100)}%`;
  const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

  function frame(now) {
    ctx.clearRect(0, 0, w, h);
    dots = dots.filter(d => d.dying == null || now - d.dying < 700);
    for (const d of dots) {
      d.mix += (d.target - d.mix) * 0.06;
      const t = ease((now - d.born) / 1300);
      const hx = d.fx * w + Math.sin(now / 2400 + d.phase) * 7;
      const hy = d.fy * h + Math.cos(now / 3100 + d.phase) * 5;
      // New athletes stream in from the bottom of the hero.
      const x = d.sx * w + (hx - d.sx * w) * t, y = h + 12 + (hy - h - 12) * t;
      const fade = d.dying == null ? 1 : 1 - (now - d.dying) / 700;
      const c = MEN.map((m, k) => Math.round(m + (WOMEN[k] - m) * d.mix));
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.78 * fade * (0.35 + 0.65 * t)})`;
      ctx.beginPath(); ctx.arc(x, y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    if (running) requestAnimationFrame(frame);
  }

  function play() {
    clearInterval(timer);
    dots = []; step = -1;
    el("hero-replay").hidden = true;
    if (REDUCED) {
      setGames(summer.length - 1, performance.now());
      dots.forEach(d => { d.mix = d.target; });
      frame(performance.now());
      return;
    }
    const advance = () => {
      step++;
      setGames(step, performance.now());
      if (step >= summer.length - 1) { clearInterval(timer); el("hero-replay").hidden = false; }
    };
    advance();
    timer = setInterval(advance, STEP_MS);
  }

  // Only animate while the hero is on screen.
  new IntersectionObserver(([e]) => {
    if (REDUCED) return;
    if (e.isIntersecting && !running) { running = true; requestAnimationFrame(frame); }
    else if (!e.isIntersecting) running = false;
  }).observe(hero);
  el("hero-replay").addEventListener("click", play);
  setTimeout(play, REDUCED ? 0 : 500);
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
