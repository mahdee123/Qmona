// Scroll and text motion: smooth scrolling (Lenis, self-hosted) and word-by-word text reveals.
// Nothing here changes content. Skipped entirely when the visitor prefers reduced motion.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;
  root.classList.add("motion");

  // Smooth scroll, desktop pointers only (touch keeps native momentum).
  if (window.Lenis && matchMedia("(min-width: 768px) and (pointer: fine)").matches) {
    const lenis = new Lenis({ duration: 0.9, easing: (t) => 1 - Math.pow(1 - t, 3), smoothWheel: true });
    const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.('a[href^="#"]');
      const id = a?.getAttribute("href");
      if (id && id.length > 1 && document.querySelector(id)) { e.preventDefault(); lenis.scrollTo(id, { offset: -80 }); }
    });
  }

  // Split a heading into masked words; text nodes only, so inline markup survives.
  const split = (node) => {
    if (node.dataset.split) return;
    node.dataset.split = "1";
    node.setAttribute("aria-label", node.textContent.replace(/\s+/g, " ").trim());
        let n = 0;
    const walk = (parent) => {
      for (const child of [...parent.childNodes]) {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) return frag.append(" ");
            const w = document.createElement("span"), i = document.createElement("i");
            w.className = "mo-w"; w.setAttribute("aria-hidden", "true");
            i.textContent = part; i.style.setProperty("--i", n++);
            w.append(i); frag.append(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      }
    };
    walk(node);
    node.classList.add("mo-split");
  };

  const seen = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } });
  }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });

  const targets = "main h1, main h2, .hero h1, .hero .intro, .lead, .about-top p";
  const run = () => document.querySelectorAll(targets).forEach((n) => { if (!n.dataset.split && n.textContent.trim()) { split(n); seen.observe(n); } });
  run();
  // Headings that the page script adds later (detail pages) are picked up too.
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });

  // Count up figures when they scroll into view (only numbers that are already on the page).
  const count = (el) => {
    const m = el.textContent.trim().match(/^(\D*)([\d,.]+)(.*)$/);
    if (!m) return;
    const target = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length;
    if (!isFinite(target) || target === 0) return;
    const t0 = performance.now(), dur = 1800;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur), v = target * (1 - Math.pow(1 - p, 3));
      el.textContent = m[1] + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
      if (p < 1) requestAnimationFrame(tick); else el.textContent = m[0];
    };
    requestAnimationFrame(tick);
  };
  const stat = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { stat.unobserve(e.target); count(e.target); } }), { threshold: 0.6 });
  const watchStats = () => document.querySelectorAll("#stats strong:not([data-c])").forEach((s) => { s.dataset.c = "1"; stat.observe(s); });
  watchStats();
  new MutationObserver(watchStats).observe(document.body, { childList: true, subtree: true });
})();
