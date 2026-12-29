// Writes the HTML pages from one shared shell: node build.mjs
import { writeFile } from "node:fs/promises";

const EMAIL = "qmonaagency@gmail.com";
const ADDRESS = "House #2, Block #K (Main Road), South Banasree, Dhaka 1219, Bangladesh";

const head = (label, title, lead = "") => `<header class="head reveal"><p class="label">${label}</p><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ""}</header>`;

const feed = (id, label, title, attrs = "") => `<section class="wrap" hidden>${head(label, title)}<div id="${id}" ${attrs}></div></section>`;
const stats = `<div class="grid3 stats" id="stats"></div>`;
const pricing = feed("pricing", "Pricing", "Plans", 'class="grid3"');
const blogPage = `<section class="blog-hero"><h1>Ideas and notes on building digital products</h1><p>What we learn while designing and building websites, software, mobile apps and AI products.</p><div id="post-feature"></div></section>
<section class="wrap blog-sec blog-browse" hidden><div class="blog-head"><header class="head reveal"><p class="label">Our blogs &amp; insights</p><h2>Browse All Blogs</h2></header></div><div id="posts" class="blog-grid even" data-limit="100"></div></section>`;
const blog = (limit) => `<section class="wrap blog-sec" hidden><div class="blog-head">${head("Blogs &amp; Articles", "Our Latest Blogs")}${limit < 10 ? `<a class="blog-all" href="/blog">View all blogs <span>↗</span></a>` : ""}</div><div id="posts" class="blog-grid" data-limit="${limit}"></div></section>`;
const faqs = `<section class="wrap faq-section" hidden>${head("FAQs", "Frequently Asked Questions", "Quick answers about how we work, what we build and how to get started.")}<div id="faqs"></div></section>`;
const detail = (kind) => `<article class="wrap detail" id="detail" data-kind="${kind}"><p class="empty">Loading…</p></article>`;

const hero = `<section class="hero dark">
  <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <p class="intro">We design and build websites, software, mobile apps and AI products for startups and growing businesses.</p>
  <h1><span>Ideas, shaped into</span><span>working products</span></h1>
  <div class="tags"><p>What we do</p><ul id="hero-tags"></ul></div>
</section>
<div class="marquee" aria-hidden="true"><div id="marquee"></div></div>`;

const about = `<section class="about"><div class="wrap">
  <div class="about-top reveal">
    <p class="about-label"><b>01</b>About Qmona</p>
    <div><h2>We design and build websites, software, mobile apps and AI products for startups and growing businesses.</h2>
    <p>A Dhaka-based team working with local and international clients.</p></div>
  </div>
  <div class="stats" id="stats"></div>
</div></section>`;

const why = `<section class="wrap">${head("Why Qmona", "Why Work With Us")}
  <div class="grid3">
    <article class="card reveal"><h3>Scope first</h3><p>We agree on goals, priorities and a realistic plan before building.</p></article>
    <article class="card reveal"><h3>Regular demos</h3><p>We build in short iterations, so you see progress and can steer it.</p></article>
    <article class="card reveal"><h3>Clean hand-over</h3><p>Documentation and hand-over are part of the work, so your team can carry on.</p></article>
  </div></section>`;

const work = (limit) => `<section class="wrap">${head("Featured Projects", "Our Recent Work", "A look at the products we have designed and the problems they set out to solve.")}
  <div class="stack" id="projects" data-limit="${limit}"></div>
  ${limit ? `<p class="center"><a class="btn" href="/projects">All projects</a></p>` : ""}</section>`;

const services = `<section class="dark"><div class="wrap">${head("Our Services", "Services We Provide")}<div id="services"></div></div></section>`;

const process_ = `<section class="wrap proc">${head("Our Process", "From Idea To Launch", "How we take your idea from first call to launch, one clear stage at a time.")}<div class="proc-grid"><div class="proc-media" aria-hidden="true"></div><ol class="proc-steps" id="process"></ol></div></section>`;

const contact = `<section class="contact-hero">
  <h1>Let’s work together!</h1>
  <p>A new product, a redesign or just a question: tell us what you need and we will reply by email.</p>
  <div class="split sheet">
    <aside><img src="/logo-full.svg" alt="Qmona" width="120"><h2>Let’s Work Together!</h2><img class="sheet-art" src="/work/menza.png" alt="Menza app screens, a Qmona concept"></aside>
    <form id="form">
      <label>Full name *<input name="full_name" required minlength="2" autocomplete="name" placeholder="Your name"></label>
      <label>Company name<input name="company" autocomplete="organization" placeholder="Company name"></label>
      <label class="full">Email *<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label>
      <label class="full">How can we help? *<select name="topic" data-options="inquiry_topic" required></select></label>
      <label class="full">Message *<textarea name="message" rows="4" required minlength="10" placeholder="Leave us a message…"></textarea></label>
      <label class="full check"><input type="checkbox" name="privacy_acknowledged" required><span>I have read the <a href="/legal?s=privacy" target="_blank" rel="noopener">privacy notice</a>.</span></label>
      <input name="hp_website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <p class="full"><button class="btn solid">Send message ↗</button></p>
      <p class="full" id="status" role="status"></p>
    </form>
  </div>` + `</section>`;

const band = `<section class="cta dark">${head("Contact Us", "Have Any Project Idea?", "Tell us what you want to build and we will reply by email.")}
  <a class="band" href="/contact" aria-label="Start a project"><div>${"<span>Start a project</span><span>${EMAIL}</span>".replace("${EMAIL}", EMAIL).repeat(3)}</div></a></section>`;

const OFFER_TITLE = "We’d like to build your website for free";
const OFFER_TEXT = "Tell us about your business and what you need. We will get in touch to talk it through.";
const offerBanner = `<section class="offer-wrap"><div class="offer reveal"><div><p class="label">A free offer</p><h2>${OFFER_TITLE}</h2><p>${OFFER_TEXT}</p></div><a class="btn solid" href="/contact">Get your free website</a></div></section>`;
const offerPopup = `<div class="offer-pop" id="offer-pop" role="dialog" aria-modal="true" aria-labelledby="offer-title" hidden><div class="offer-card" tabindex="-1"><button class="offer-x" type="button" aria-label="Close">×</button><p class="label">A free offer</p><h2 id="offer-title">${OFFER_TITLE}</h2><p>${OFFER_TEXT}</p><div class="offer-actions"><a class="btn solid" href="/contact">Get your free website</a><button class="btn offer-later" type="button">Maybe later</button></div></div></div>`;

const pages = {
  index: ["Qmona — Design & Software Studio", hero + offerBanner + about + work(4) + services + process_ + blog(2) + faqs + band],
  about: ["About — Qmona", about + process_ + band],
  services: ["Services — Qmona", services + process_ + faqs + band],
  projects: ["Projects — Qmona", work(0) + band],
  contact: ["Contact — Qmona", contact + faqs],
  blog: ["Blog — Qmona", blogPage + band],
  service: ["Service — Qmona", detail("services") + band],
  project: ["Project — Qmona", detail("projects") + band],
  post: ["Article — Qmona", detail("blog/posts") + band],
  legal: ["Legal — Qmona", detail("legal")],
  404: ["Page not found — Qmona", `<section class="wrap">${head("404", "Page not found")}<p class="center"><a class="btn" href="/">Back to home</a></p></section>`],
};

const links = [["/", "Home"], ["/about", "About"], ["/services", "Services"], ["/projects", "Projects"], ["/blog", "Blog"], ["/contact", "Contact"]];

for (const [name, [title, main]] of Object.entries(pages)) {
  await writeFile(new URL(`public/${name}.html`, import.meta.url), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<link rel="icon" href="/logo-icon.svg">
<meta name="description" content="Qmona Agency designs and builds websites, software, mobile apps and AI products.">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&display=swap">
<link rel="stylesheet" href="/styles.css">
<script src="/lenis.min.js" defer></script>
<script src="/app.js" defer></script>
<script src="/motion.js" defer></script>
${name === "index" ? `<script src="/offer.js" defer></script>` : ""}
<script src="/track.js" defer></script>
<script src="/tag-manager.js" defer></script>
<script src="https://go.repliqer.com/t/w/site.js" data-site="vghjPz3E6zoiyv0al5UtS-3_faNQ44ZW" data-cfasync="false" async></script>
</head>
<body class="p-${name}">
<p class="notch">Available for new projects</p>
<div class="top"><p>Dhaka, Bangladesh<br><time id="clock"></time></p><a class="logo" href="/" aria-label="Qmona home"><img class="l1" src="/logo-full.svg" alt="Qmona" width="140"><img class="l2" src="/logo-full-dark.svg" alt="Qmona" width="140"></a>
  <button id="menu-btn" aria-expanded="false" aria-controls="menu" aria-label="Menu"><i></i><i></i></button></div>
<nav id="menu"><ul>${links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join("")}</ul><div class="menu-foot"><a class="menu-mail" href="mailto:${EMAIL}">${EMAIL}</a><div id="socials"></div></div></nav>
<main>${main}</main>
${name === "index" ? offerPopup : ""}
<footer class="wrap site-foot"><div class="foot-brand"><a class="logo" href="/" aria-label="Qmona home"><img class="l1" src="/logo-full.svg" alt="Qmona" width="360"></a>
<p class="foot-lead">Stay connected with us</p>
<form class="foot-form" id="foot-form"><input type="email" name="email" required placeholder="Enter your email…" aria-label="Your email"><button aria-label="Continue to the contact form">→</button></form></div>
<ul class="foot-links">${links.map(([href, label]) => `<li><a href="${href}"><span data-t="${label}">${label}</span></a></li>`).join("")}</ul>
<ul class="foot-links">${[["/contact", "Start a project"], ["/#faqs", "FAQs"], ["mailto:" + EMAIL, "Email us"], ["/legal?s=privacy", "Privacy policy"], ["#cookies", "Cookie settings"], ["https://qmona.com", "qmona.com"]].map(([href, label]) => `<li><a href="${href}"><span data-t="${label}">${label}</span></a></li>`).join("")}</ul>
<div class="foot-contact"><p>${ADDRESS}</p><a class="foot-mail" href="mailto:${EMAIL}">${EMAIL}</a></div>
<div class="foot-social" id="foot-socials"><a href="mailto:${EMAIL}" aria-label="Email us" title="Email us"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.500 6.500 8.500-6.500"/></svg></a><a href="https://qmona.com" aria-label="qmona.com" title="qmona.com"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg></a></div>
<p class="copy">Copyright © Qmona Agency ${new Date().getFullYear()}</p><p class="foot-end">Based in Dhaka, Bangladesh</p></footer>
<a class="wa" href="https://wa.me/8801636828200?text=Hello%20Qmona%2C%20I%20would%20like%20to%20start%20a%20project." target="_blank" rel="noopener" aria-label="Start a project on WhatsApp"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg><span>Start a project</span></a>
</body>
</html>
`);
}
