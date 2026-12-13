const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
};
// Projects the agency does not want on this site. They stay untouched in the admin panel.
const HIDDEN_PROJECTS = ["vendra", "discount-forest"];
const get = async (path) => {
  if (HIDDEN_PROJECTS.some((slug) => path === `projects/${slug}`)) throw new Error(404);
  const r = await fetch(`/api/v1/${path}`);
  if (!r.ok) throw new Error(r.status);
  const data = await r.json();
  if (path.startsWith("projects") && data.results) data.results = data.results.filter((p) => !HIDDEN_PROJECTS.includes(p.slug));
  return data;
};
const pad = (n) => String(n).padStart(2, "0");

const watcher = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); watcher.unobserve(e.target); }
}, { threshold: 0.1 });
const reveal = (node) => { node.classList.add("reveal"); watcher.observe(node); return node; };
document.querySelectorAll(".reveal").forEach(reveal);

const tick = () => { $("#clock").textContent = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }).format(new Date()); };
tick(); setInterval(tick, 15000);

const btn = $("#menu-btn");
const setMenu = (open) => { btn.setAttribute("aria-expanded", open); document.body.classList.toggle("open", open); };
btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));

const fail = (box) => box.replaceChildren(el("p", { className: "empty", textContent: "This content could not be loaded. Please try again later." }));

async function services() {
  const box = $("#services"), tags = $("#hero-tags"), marquee = $("#marquee");
  if (!box && !tags) return;
  try {
    const list = await get("services");
    tags?.append(...list.map((s) => el("li", { textContent: s.title })));
    if (marquee) for (let i = 0; i < 2; i++) marquee.append(...list.map((s, n) => el("span", {}, el("i", { textContent: ["◉", "◈", "▦", "≫", "◐", "✦"][n % 6] }), s.title)));
    box?.append(...list.map((s, i) => reveal(el("details", { open: i === 0, name: "service" },
      el("summary", {}, el("span", { textContent: s.title }), el("small", { textContent: pad(i + 1) })),
      el("p", { textContent: s.short_description }),
      el("ul", {}, ...s.capabilities.map((c) => el("li", { textContent: c.title }))),
      el("a", { className: "btn", href: `/service?s=${encodeURIComponent(s.slug)}`, textContent: "View details" })))));
  } catch { if (box) fail(box); }
}

const LOCAL_ART = { "menza-community-messaging-app": "/work/menza.png", "gym-management-crm-system": "/work/gym-management.jpg", "ai-financial-app": "/work/ai-financial-app.jpg", "ai-tourist-guide": "/work/ai-tourist-guide.jpg", "dot-connection-app": "/work/dot-connection.jpg", "fitness-and-diet-ai": "/work/fitness-diet-ai.jpg", "pos-system": "/work/pos-system.jpg", "jobsoccer": "/work/jobsoccer.jpg" };

// Colours a project card from its image: the strongest hue, darkened so white text stays readable.
function tint(card, img) {
  const ctx = Object.assign(document.createElement("canvas"), { width: 48, height: 36 }).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 48, 36);
  const data = ctx.getImageData(0, 0, 48, 36).data;
  const bins = Array.from({ length: 12 }, () => ({ weight: 0, hue: 0, sat: 0 }));
  let grey = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    if (d < 0.08 && max > 0.65 && max < 0.94) grey++; // light grey, not white
    if (d < 0.2) continue; // skip white, black and grey
    const h = ((max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60;
    const bin = bins[Math.floor(h / 30)];
    bin.weight += d; bin.hue += h * d; bin.sat += (d / max) * d;
  }
  // A picture that is mostly grey backdrop gets a grey card, whatever small colours sit on it.
  if (grey > data.length / 8) { card.style.background = "linear-gradient(135deg, hsl(220 5% 36%), hsl(220 7% 17%))"; return; }
  const top = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (!top.weight) return;
  const hue = Math.round(top.hue / top.weight), sat = Math.round(Math.min(0.65, top.sat / top.weight) * 100);
  card.style.background = `linear-gradient(135deg, hsl(${hue} ${sat}% 27%), hsl(${hue} ${sat}% 12%))`;
}

function projectCard(p, i) {
      // Stand-in until the thumbnail is uploaded in the admin panel, which then takes priority.
      const img = p.thumbnail?.url || LOCAL_ART[p.slug];
      const fact = (label, value) => value ? el("div", {}, el("dt", { textContent: label }), el("dd", { textContent: "/" + value })) : null;
      const card = el("a", { className: "project", href: `/project?s=${encodeURIComponent(p.slug)}` },
        el("div", { className: "p-main" },
          el("small", { textContent: `(${String(i + 1).padStart(3, "0")})` }),
          el("h3", { textContent: p.title }),
          el("p", { textContent: p.summary })),
        el("div", { className: "p-shot" },
          img ? el("img", { src: img, alt: p.thumbnail?.alt_text || `${p.title} app screens`, loading: "lazy" }) : el("div", { className: "art", textContent: p.title[0] })),
        el("div", { className: "p-info" },
          el("dl", {}, fact("Status", p.delivery_status), fact("Type", p.product_types.map((t) => t.name).join(", "))),
          el("p", { textContent: "Services" }),
          el("ul", {}, ...p.services.map((t) => el("li", { textContent: t.name })))));
  const picture = card.querySelector("img");
  picture?.addEventListener("load", () => {
    tint(card, picture);
    card.classList.toggle("tall", picture.naturalHeight > picture.naturalWidth);
    card.style.setProperty("--shot", `url("${picture.getAttribute("src")}")`);
  });
  return card;
}

// Slides one card to the left every few seconds; pauses while the visitor is pointing at or focused on it.
function carousel(track) {
  if (track.children.length < 3) return track.classList.add("few");
  track.prepend(track.lastElementChild);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return track.classList.add("few");
  let paused = false;
  for (const [event, value] of [["mouseenter", true], ["mouseleave", false], ["focusin", true], ["focusout", false]]) track.addEventListener(event, () => { paused = value; });
  setInterval(() => {
    if (paused || document.hidden) return;
    const step = track.children[2].offsetLeft - track.children[1].offsetLeft;
    const slide = track.animate([{ translate: "0" }, { translate: `${-step}px` }], { duration: 800, easing: "cubic-bezier(.6,0,.2,1)" });
    slide.onfinish = () => track.append(track.firstElementChild);
  }, 3500);
}

async function projects() {
  const box = $("#projects");
  if (!box) return;
  try {
    const limit = Number(box.dataset.limit);
    const { results } = await get(`projects?page_size=${limit || 100}`);
    if (!results.length) return box.append(el("p", { className: "empty", textContent: "Projects will appear here soon." }));
    box.append(...results.map((p, i) => {
      const card = projectCard(p, i);
      card.style.setProperty("--i", i % 4);
      return reveal(card);
    }));
  } catch { fail(box); }
}

// Process timeline: the picture beside it follows the stage being read.
async function steps() {
  const box = $("#process");
  if (!box) return;
  const media = box.parentElement.querySelector(".proc-media");
  try {
    const list = await get("process");
    const src = (i) => `/process/${(i % 4) + 1}.jpg`;
    box.append(...list.map((s, i) => el("li", {},
      el("small", { textContent: String(i + 1).padStart(3, "0") }), el("h3", { textContent: s.title }), el("p", { textContent: s.description }),
      el("img", { src: src(i), alt: "", loading: "lazy" }))));
    media.append(...list.map((_, i) => el("img", { src: src(i), alt: "" })));
    const items = [...box.children];
    let queued = false;
    const update = () => {
      queued = false;
      const line = innerHeight * 0.55;
      const active = items.reduce((found, li, i) => (li.getBoundingClientRect().top < line ? i : found), 0);
      items.forEach((li, i) => { li.classList.toggle("on", i === active); li.classList.toggle("done", i < active); });
      [...media.children].forEach((img, i) => img.classList.toggle("on", i === active));
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update);
    update();
  } catch { fail(box); }
}

async function form() {
  const f = $("#form");
  if (!f) return;
  const status = $("#status");
  try {
    const { options } = await get("forms/options");
    f.querySelectorAll("select[data-options]").forEach((sel) => {
      sel.append(new Option("Choose…", ""), ...(options[sel.dataset.options] ?? []).map((o) => new Option(o.label, o.value)));
    });
  } catch { status.textContent = "The form could not load. Please email us instead."; }
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = f.querySelector("button");
    button.disabled = true;
    status.textContent = "Sending…";
    try {
      const { csrfToken } = await get("auth/csrf");
      const body = { ...Object.fromEntries(new FormData(f)), inquiry_type: "contact", privacy_acknowledged: f.privacy_acknowledged.checked, source_page: location.pathname, analytics_opt_out: (() => { try { return localStorage.getItem("qm_consent") === "off"; } catch { return false; } })() };
      const r = await fetch("/api/v1/inquiries", { method: "POST", headers: { "content-type": "application/json", "x-csrftoken": csrfToken }, body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(Object.values(data.errors ?? {}).flat().join(" ") || data.detail);
      status.textContent = data.reference ? `${data.detail} Reference: ${data.reference}` : data.detail;
      f.reset();
    } catch (err) { status.textContent = err.message || "Something went wrong. Please email us instead."; }
    button.disabled = false;
  });
}

// Sections backed by admin content stay hidden until something is published.
// On localhost only, an empty one shows marked slots so the layout can be reviewed.
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
async function feed(id, path, render, slot) {
  const box = $("#" + id);
  if (!box) return;
  try {
    const data = await get(path);
    const list = data.results ?? data;
    if (list.length) box.append(...list.map((x) => reveal(render(x))));
    else if (local) box.append(...[1, 2, 3].map(() => reveal(el("div", { className: "card slot" }, el("strong", { textContent: slot }), el("p", { textContent: "Empty slot, shown on your computer only. Publish an entry in the admin panel to fill it." })))));
    else return;
    box.parentElement.hidden = false;
  } catch { /* optional section: leave it hidden */ }
}
const card = (...kids) => el("article", { className: "card" }, ...kids);
const text = (tag, value, className = "") => value ? el(tag, { textContent: value, className }) : null;
const photo = (m) => m?.url ? el("img", { src: m.url, alt: m.alt_text || "", loading: "lazy" }) : null;

feed("pricing", "pricing", (p) => card(text("p", p.badge, "label"), text("h3", p.name), text("p", p.price_amount ? [p.price_prefix, p.currency, p.price_amount].filter(Boolean).join(" ") : "Custom quote", "price"), text("p", p.description), el("ul", {}, ...(p.features ?? []).map((f) => text("li", f))), el("a", { className: "btn", href: "/contact", textContent: p.cta_label || "Start a project" })), "Pricing plan");
// Blog cards: picture, number and date, title, excerpt; each one opens its article.
async function posts() {
  const box = $("#posts");
  if (!box) return;
  const card = (p, i) => {
    const when = p.published_at ?? p.created_at;
    const n = el("span", { textContent: `(${String(i + 1).padStart(3, "0")})` });
    return reveal(el("a", { className: "blog-card", href: p.href ?? `/post?s=${encodeURIComponent(p.slug)}` },
      el("div", { className: "blog-img" }, el("img", { src: p.cover_image?.url ?? `/blog/${(i % 2) + 1}.jpg`, alt: p.cover_image?.alt_text ?? "", loading: "lazy" })),
      el("p", { className: "blog-meta" }, n, el("span", { textContent: when ? new Date(when).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Draft" })),
      el("h3", { textContent: p.title }), el("p", { textContent: p.excerpt ?? "" })));
  };
  try {
    let list = (await get("blog/posts?page_size=" + box.dataset.limit)).results ?? [];
    // Nothing published yet: show marked samples on this computer only, so the layout can be judged.
    const feature = $("#post-feature");
    if (!list.length && local) list = (feature ? DRAFTS : DRAFTS.slice(0, 2)).map((d) => ({ title: d.title, excerpt: d.excerpt, cover_image: { url: d.image }, href: `/post?s=${draftSlug(d)}` }));
    if (!list.length) { feature?.append(el("p", { className: "blog-soon", textContent: "Our first articles are coming soon." })); return; }
    const cards = list.map(card);
    if (feature) {
      const first = cards.shift();
      first.classList.add("featured");
      const [image, ...words] = first.children;
      first.append(image, el("div", { className: "blog-words" }, ...words, el("span", { className: "blog-more" }, "Learn more ", el("i", { textContent: "↗" }))));
      feature.append(first);
      if (!cards.length) return;
    }
    box.append(...cards);
    box.closest("section").hidden = false;
  } catch { /* optional section: leave it hidden */ }
}
posts();
feed("faqs", "faqs?home=true", (f) => el("details", { className: "faq" }, el("summary", { textContent: f.question }), text("p", f.answer)), "Question");

async function stats() {
  const box = $("#stats");
  if (!box) return;
  try {
    box.append(...(await get("credibility")).filter((c) => c.value).map((c) => reveal(el("div", {}, text("strong", c.value), text("h3", c.title), text("p", c.description)))));
  } catch { /* optional */ }
}

const rich = (tag, value) => {
  const parts = String(value ?? "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").split("**");
  return el(tag, {}, ...parts.map((part, i) => (i % 2 ? el("strong", { textContent: part }) : part)).filter(Boolean));
};
const blocks = (list) => (list ?? []).map((b) => {
  const plain = (s) => String(s ?? "").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  if (b.type === "heading") return el("h" + b.level, { textContent: plain(b.text) });
  if (b.type === "list") return el(b.style === "ordered" ? "ol" : "ul", {}, ...b.items.map((i) => rich("li", i)));
  if (b.type === "image") return photo(b.media ?? b.image);
  if (b.type === "divider") return el("hr");
  if (b.type === "quote") return text("blockquote", `“${plain(b.text)}”`);
  if (b.type === "callout") return Object.assign(rich("p", b.text), { className: "tip" });
  return b.text ? rich("p", b.text) : null;
});

// Draft articles, previewed on this computer until real posts are published; the live site never shows them.
const DRAFTS = [
  { title: "How To Plan Your First MVP", category: "Product Planning", image: "/blog/2.jpg",
    excerpt: "An MVP is the smallest version of a product that real people can use. Here is how to decide what goes into it.",
    intro: "A first version does not need every idea you have. It needs to solve one problem well enough that people will try it and tell you what is missing.",
    one: ["Start with the problem", "Write one sentence that says who has the problem and what they do about it today. Every feature should connect back to that sentence.", ["**Who it is for.** Name one group of users, not everyone.", "**What they need to finish.** Pick the single task that matters most.", "**How you will know.** Decide what you want to learn from the first release."]],
    two: ["Cut the feature list", "Sort your ideas into what the product cannot work without, what can wait and what you only assume people want.", ["Keep the core task", "Delay settings and extras", "Test assumptions before building them"], "a shorter list reaches real users sooner, and their feedback is worth more than guesses."],
    quote: "Build the smallest thing that can teach you something.",
    next: "Write down your one-sentence problem and your must-have list, then talk them through with the people who will build it." },
  { title: "What To Decide Before Building A Mobile App", category: "Mobile Apps", image: "/blog/1.jpg",
    excerpt: "A few early decisions shape the cost and timeline of an app. Settle them before any screen is designed.",
    intro: "Most changes that slow an app project down come from questions that could have been answered at the start.",
    one: ["Platforms and users", "Think about the phones your users carry and where they will use the app.", ["**Platforms.** Android, iOS or both.", "**Connection.** What should work without internet.", "**Accounts.** Whether people must sign in, and how."]],
    two: ["Content and control", "Decide who updates the information inside the app once it is live.", ["An admin panel for your team", "Rules for who can edit what", "A plan for notifications"], "if your team cannot update content, every small change needs a developer."],
    quote: "Clear decisions at the start are cheaper than changes at the end.",
    next: "List your answers, mark the ones you are unsure about and bring those to the first planning call." },
  { title: "Why Wireframes Come Before Visual Design", category: "UI/UX Design", image: "/process/2.jpg",
    excerpt: "Wireframes show what goes where before colour and style enter the discussion.",
    intro: "A wireframe is a plain sketch of a screen. Because it looks unfinished, people feel free to question it.",
    one: ["What a wireframe settles", "It answers structural questions while changes still take minutes.", ["**Order.** What the reader sees first.", "**Flow.** How one screen leads to the next.", "**Gaps.** Which states and messages are missing."]],
    two: ["How to review one", "Walk through a real task from start to finish rather than judging single screens.", ["Try the main task", "Try a mistake, such as a wrong password", "Check the smallest screen"], "problems found in a sketch do not have to be rebuilt in code."],
    quote: "Agree on the structure first, then make it beautiful.",
    next: "Before asking for colours, ask to walk through the wireframes with one real example." },
  { title: "Preparing For A Smooth Product Launch", category: "Launch & Support", image: "/process/4.jpg",
    excerpt: "Launch day goes better when accounts, content and responsibilities are ready in advance.",
    intro: "Releasing a product is a step in the work, not the end of it. A short checklist prevents most surprises.",
    one: ["Before launch day", "Collect everything the product needs to run in the real world.", ["**Access.** Domain, hosting and store accounts in your name.", "**Content.** Final text, images and legal pages.", "**Testing.** The main tasks tried on real devices."]],
    two: ["After it is live", "Watch closely for the first few weeks and keep a simple list of what users report.", ["Check errors daily", "Back up your data", "Decide who answers users"], "small issues are easy to fix when someone is looking for them."],
    quote: "A launch is where the learning starts.",
    next: "Agree who does what in the first week, and keep that list where everyone can see it." },
  { title: "Where AI Can Help A Small Business", category: "AI & Automation", image: "/process/3.jpg",
    excerpt: "AI is most useful on repeated tasks where a person still checks the result.",
    intro: "You do not need to add AI everywhere. Look for work that is frequent, slow and easy to verify.",
    one: ["Good places to start", "Choose a task your team already understands well.", ["**Drafting.** Replies and summaries that a person approves.", "**Sorting.** Routing requests to the right person.", "**Searching.** Finding answers in your own documents."]],
    two: ["What to check first", "Decide how mistakes will be caught before the tool is used with customers.", ["Keep a person in the loop", "Protect private information", "Measure the time it saves"], "a wrong answer that nobody checks costs more than the time it saved."],
    quote: "Automate the routine and keep the judgement human.",
    next: "Pick one repeated task, try it on a small scale and compare the result with how you work now." },
];
const draftSlug = (d) => d.title.toLowerCase().replace(/[^a-z]+/g, "-");
function samplePost(d) {
  const h = (t) => ({ type: "heading", level: 2, text: t });
  const p = (t) => ({ type: "paragraph", text: t });
  const list = (items) => ({ type: "list", items });
  return {
    title: d.title, excerpt: d.excerpt, cover_image: { url: d.image }, categories: [{ name: d.category }], sample: true,
    body: [h("Introduction"), p(d.intro),
      h(d.one[0]), p(d.one[1]), list(d.one[2]), { type: "image", media: { url: "/process/1.jpg" } },
      h(d.two[0]), p(d.two[1]), list(d.two[2]), { type: "callout", text: `**Why it matters:** ${d.two[3]}` },
      { type: "quote", text: d.quote },
      h("What To Do Next"), p(d.next)],
  };
}

function article(box, d) {
  const when = d.published_at ?? d.created_at;
  const tags = [d.categories?.[0]?.name, when ? new Date(when).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : d.sample && "Draft"].filter(Boolean);
  const hero = el("header", { className: "post-hero" }, el("div", {},
    el("a", { className: "back", href: "/blog", textContent: "← Back to blogs" }), el("h1", { textContent: d.title }), text("p", d.excerpt),
    el("p", { className: "post-tags" }, ...tags.map((t) => el("span", { textContent: t })))));
  if (d.cover_image?.url) hero.style.setProperty("--cover", `url("${encodeURI(d.cover_image.url)}")`);
  const url = encodeURIComponent(location.href);
  const share = [["X", "X", `https://twitter.com/intent/tweet?url=${url}`], ["f", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${url}`], ["in", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${url}`]];
  box.className = "post";
  document.body.classList.add("has-hero");
  box.replaceChildren(hero, el("div", { className: "post-body" }, ...blocks(d.body).filter(Boolean),
    el("div", { className: "post-share" },
      el("div", { className: "post-author" }, d.author?.avatar?.url ? photo(d.author.avatar) : el("img", { src: "/logo-icon.svg", alt: "" }),
        el("p", {}, el("strong", { textContent: d.author?.name ?? "Qmona Agency" }), text("small", d.author?.role_title ?? "Editorial"))),
      el("div", { className: "post-links" }, el("span", { textContent: "Share this post:" }), ...share.map(([short, name, href]) => el("a", { href, textContent: short, title: name, ariaLabel: `Share on ${name}`, target: "_blank", rel: "noopener" }))))));
}

// Project pages are laid out as a case study. Every block is skipped when the project has nothing for it.
function caseStudy(box, d) {
  const names = (list) => (list ?? []).map((x) => x.name).join(" / ");
  const cover = d.cover_image?.url || d.thumbnail?.url || LOCAL_ART[d.slug];
  const image = (src, className) => src ? el("img", { src, alt: `${d.title} screens`, className }) : null;
  const eyebrow = (value) => text("p", value, "label");
  const rows = [["Status", d.delivery_status], ["Industry", names(d.industries)], ["Scope of work", names(d.services)], ["Product type", names(d.product_types)], ["Technology", names(d.technologies)], ["Timeline", d.timeline], ["Client", d.client_name]].filter(([, v]) => v);
  const shots = (d.gallery ?? []).map((g) => (g.image ?? g.media ?? g)?.url).filter(Boolean);
  const results = (d.verified_results ?? []).length ? d.verified_results : (d.key_features ?? []).slice(0, 4); // the first four, in the admin panel's order
  box.classList.add("case");
  box.replaceChildren(...[
    el("a", { className: "back", href: "/projects", textContent: "← Back to projects" }),
    el("h1", { textContent: d.title }),
    el("div", { className: "case-top" },
      el("div", {}, eyebrow("Project overview"), el("dl", {}, ...rows.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v })))), text("p", d.summary, "muted")),
      image(cover, "case-cover")),
    d.challenge ? el("section", { className: "case-mid" }, eyebrow("The challenge"), el("p", { className: "statement", textContent: d.challenge })) : null,
    image(shots[0], "case-wide"),
    d.approach || d.solution ? el("section", { className: "case-mid" }, eyebrow("Our approach"), el("h2", { textContent: "How We Approach The Situation" }), text("p", d.approach, "muted")) : null,
    el("section", { className: "case-split phases approach" }, image(shots[1] ?? cover), el("ol", { id: "phases" })),
    d.solution ? el("section", { className: "case-split" }, image(shots[1]), el("div", {}, el("h3", { textContent: "The solution" }), el("p", { textContent: d.solution }))) : null,
    results.length ? el("section", {}, eyebrow(d.verified_results?.length ? "Results" : "What it includes"), el("h2", { textContent: d.verified_results?.length ? "The final results" : "Main Features" }),
      el("div", { className: "case-grid" }, ...results.map((r, i) => el("article", {}, el("small", { textContent: String(i + 1).padStart(3, "0") }), r.value ? el("strong", { textContent: r.value }) : null, el("h3", { textContent: r.title ?? r.label }), text("p", r.description))))) : null,
    ...shots.slice(2).map((u) => image(u, "case-wide")),
    el("p", { className: "center" }, el("a", { className: "btn solid", href: "/contact", textContent: "Start a project" })),
  ].filter(Boolean));
  const dark = box.querySelector(".case-grid article:nth-child(2)");
  if (dark && cover) dark.style.backgroundImage = `linear-gradient(#12080b99, #12080bf2), url("${encodeURI(cover)}")`;
  box.querySelectorAll("section, .case-top").forEach(reveal);
  // The agency's general working phases, labelled as such rather than as this project's history.
  get("process").then((steps) => $("#phases").append(...steps.map((p, i) => el("li", {}, el("small", { textContent: i === steps.length - 1 ? "Final phase" : `${["Initial", "Second", "Third", "Fourth", "Fifth"][i] ?? i + 1} phase` }), el("h3", { textContent: p.title }), el("p", { textContent: p.description }))))).catch(() => {});
}

// Used only where a capability has no description in the admin panel.
const CAPABILITY_NOTES = {
  "UX research & audits": "Learning how people use your product and where they get stuck.",
  "Wireframes & user flows": "Mapping screens and steps before any visual design starts.",
  "High-fidelity UI design": "Detailed screens with final layout, type, colour and states.",
  "Interactive prototypes": "Clickable versions you can try before development begins.",
  "Design systems": "Reusable components and rules that keep new screens consistent.",
  "Dashboard & admin UX": "Clear layouts for data, tables and everyday management tasks.",
  "Marketing websites": "Sites that explain what you do and help visitors get in touch.",
  "Landing pages": "Focused pages built around one offer or campaign.",
  "CMS & admin panels": "Tools that let your team edit content without a developer.",
  "Technical SEO": "Clean structure and metadata so search engines can read your site.",
  "Performance optimisation": "Reducing load times and unnecessary page weight.",
  "Analytics & integrations": "Connecting measurement tools and the services you already use.",
  "SaaS platforms & MVPs": "Web products, from a first usable version to a full platform.",
  "ERP & accounting": "Systems that connect operations, finance and records.",
  "POS & inventory": "Sales and stock tracking for shops and warehouses.",
  "CRM & HRM": "Managing customers, leads, staff and attendance.",
  "Role-based admin dashboards": "Each user sees only what their role allows.",
  "Reporting & exports": "Summaries and downloadable data for decisions and records.",
  "iOS & Android apps": "Mobile apps for both major platforms.",
  "Live streaming & voice rooms": "Real-time video and audio spaces for audiences.",
  "Video calling & chat": "One-to-one and group conversations inside your app.",
  "Virtual gifts, coins & wallets": "In-app currency, gifting and balance management.",
  "Subscriptions & in-app purchases": "Paid plans and purchases through the app stores.",
  "Push notifications": "Timely updates sent to users’ devices.",
  "AI product features": "Adding useful AI capabilities to your product.",
  "Assistants & chat interfaces": "Conversational tools that answer questions and guide users.",
  "Document processing": "Reading and organising information from documents.",
  "Workflow automation": "Removing repetitive manual steps between your tools.",
  "Data pipelines": "Moving and preparing data reliably between systems.",
  "Model & API integration": "Connecting AI models to your software through APIs.",
  "REST API design": "Clear, documented interfaces for your apps and partners.",
  "Third-party & payment integrations": "Connecting payment providers and outside services.",
  "Database architecture": "Organising data so it stays accurate and quick to query.",
  "Cloud deployment": "Setting up hosting and releasing your software.",
  "Maintenance & support": "Fixes and updates after launch.",
  "Dedicated ongoing development": "A continuing team to keep improving your product."
};

// Service pages: header, what's included, work process, related projects and FAQs.
function servicePage(box, d) {
  const n = (i) => String(i + 1).padStart(3, "0");
  const head = (label, title) => el("header", { className: "head" }, el("p", { className: "label", textContent: label }), el("h2", { textContent: title }));
  const section = (name, ...kids) => el("section", { className: name }, el("div", { className: "wrap" }, ...kids));
  const included = d.capabilities?.length ? section("svc-included", head("What We Offer", "What’s Included In This Service"),
    el("p", { className: "svc-intro", textContent: d.full_content ?? "" }),
    el("div", { className: "svc-grid" }, ...d.capabilities.map((c, i) => el("article", {}, el("small", { textContent: `(${n(i)})` }), el("h3", { textContent: c.title }), text("p", c.description || CAPABILITY_NOTES[c.title]))))) : null;
  const process = section("svc-process", head("Our Work Process", "How A Qmona Project Runs"), el("p", { className: "svc-lead", textContent: "Four clear stages, with regular demos so you can see progress and steer it." }), el("div", { className: "svc-steps", id: "svc-steps" }));
  const work = section("svc-work", el("div", { className: "work-head" }, head("Featured Projects", "Our Recent Work"), el("p", { textContent: "Products we have designed for this service." }), el("a", { className: "btn", href: "/projects", textContent: "View all projects ↗" })), el("div", { className: "slider" }, el("div", { className: "svc-row", id: "svc-row" })));
  const faqs = section("svc-faqs faq-section", head("FAQs", "Frequently Asked Questions"), el("p", { className: "faq-lead", textContent: "Quick answers about how we work, what we build and how to get started." }), el("div", { id: "faqs-svc", className: "faq-grid" }));
  work.hidden = faqs.hidden = true;
  box.className = "service";
  box.replaceChildren(...[
    el("header", { className: "svc-hero" }, el("a", { href: "/services", textContent: "← Back to services" }), el("h1", { textContent: d.title }),
      el("p", { textContent: d.short_description }), el("a", { className: "btn solid", href: "/contact", textContent: "Book a consultation ↗" })),
    included, process, work, faqs,
  ].filter(Boolean));
  get("process").then((list) => $("#svc-steps").append(...list.map((p, i) => el("article", {}, el("small", { textContent: n(i) }), el("h3", { textContent: p.title }), el("p", { textContent: p.description }))))).catch(() => {});
  get(`projects?services=${encodeURIComponent(d.slug)}&page_size=6`).then(({ results }) => {
    if (!results.length) return;
    const track = $("#svc-row");
    track.append(...results.map(projectCard));
    work.hidden = false;
    carousel(track);
  }).catch(() => {});
  get("faqs?home=true").then((list) => {
    if (!list.length) return;
    $("#faqs-svc").append(...list.map((f) => el("details", { className: "faq", name: "faq" }, el("summary", { textContent: f.question }), el("p", { textContent: f.answer }))));
    faqs.hidden = false;
  }).catch(() => {});
}

async function detailPage() {
  const box = $("#detail");
  if (!box) return;
  const kind = box.dataset.kind;
  const slug = new URLSearchParams(location.search).get("s") ?? "";
  try {
    const draft = local && kind === "blog/posts" && DRAFTS.find((x) => draftSlug(x) === slug);
    const d = draft ? samplePost(draft) : await get(`${kind}/${encodeURIComponent(slug)}`);
    const part = (title, body) => body ? [text("h2", title), text("p", body)] : [];
    const listPart = (title, items) => items?.length ? [text("h2", title), el("ul", {}, ...items.map((i) => text("li", typeof i === "string" ? i : [i.title, i.description].filter(Boolean).join(": "))))] : [];
    document.title = `${d.title} — Qmona`;
    if (kind === "projects") return caseStudy(box, d);
    if (kind === "blog/posts") return article(box, d);
    if (kind === "services") return servicePage(box, d);
    box.replaceChildren(...[
      text("p", d.tagline || d.delivery_status, "label"), text("h1", d.title), text("p", d.summary || d.short_description || d.excerpt, "lead"), photo(d.cover_image),
      ...part("Overview", d.full_content), ...part("Challenge", d.challenge), ...part("Approach", d.approach), ...part("Solution", d.solution),
      ...listPart("Key features", d.key_features), ...listPart("Capabilities", d.capabilities), ...listPart("Deliverables", d.deliverables),
      ...(d.gallery ?? []).map((g) => photo(g.image ?? g.media ?? g)), ...blocks(d.body),
      kind === "legal" ? null : el("p", {}, el("a", { className: "btn solid", href: "/contact", textContent: "Start a project" })),
    ].filter(Boolean));
  } catch {
    box.replaceChildren(text("h2", "Not found"), el("a", { className: "btn", href: "/", textContent: "Back to home" }));
  }
}

services(); projects(); steps(); form(); stats(); detailPage();

// Social links come from the admin panel.
get("site").then((d) => {
  const list = (d.socials ?? []).filter((x) => /^https?:/.test(x.url));
  for (const box of [$("#socials"), $("#foot-socials")]) box?.append(...list.map((x) => {
    const name = x.label || x.platform || "Link";
    return el("a", { href: x.url, textContent: name.slice(0, 2), title: name, ariaLabel: name, target: "_blank", rel: "noopener" });
  }));
}).catch(() => {});

// The footer email box carries the address over to the contact form; nothing is stored until that form is sent.
document.querySelector("#foot-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  sessionStorage.setItem("email", new FormData(e.target).get("email"));
  location.href = "/contact";
});
const carried = document.querySelector("#form [name=email]");
if (carried && sessionStorage.getItem("email")) { carried.value = sessionStorage.getItem("email"); sessionStorage.removeItem("email"); }

// Header: scrolls away going down, slides back in as soon as the reader scrolls up.
{
  let last = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY, body = document.body.classList;
    if (y <= 5) body.remove("stuck", "anim", "up");
    else if (y > 160 && !body.contains("stuck")) { body.add("stuck"); requestAnimationFrame(() => requestAnimationFrame(() => body.add("anim"))); }
    if (Math.abs(y - last) < 6) return; // ignore tiny jitters
    body.toggle("up", y < last && body.contains("stuck"));
    last = y;
  }, { passive: true });
}
