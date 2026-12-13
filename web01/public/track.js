// Visitor statistics for Qmona. Cookieless until the visitor accepts; never reads what is typed into forms.
(() => {
  const KEY = "qm_consent"; // "granted" | "denied" | "off"; absent = not asked yet
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const write = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private mode: ask again next time */ } };
  const signal = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
  const consent = () => (signal ? "denied" : read() ?? "unset");

  const path = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "") || "/";
  const slug = new URLSearchParams(location.search).get("s") ?? "";
  const TYPES = { "/": "home", "/projects": "projects", "/project": "project", "/services": "services", "/service": "service", "/about": "about", "/contact": "contact", "/blog": "blog", "/post": "post", "/legal": "legal" };
  const page = { path, page_type: TYPES[path] ?? "other", slug: /^[-\w]{1,200}$/.test(slug) && ["/project", "/service", "/post"].includes(path) ? slug : "" };
  const params = new URLSearchParams(location.search);
  const utm = Object.fromEntries(["source", "medium", "campaign", "term", "content"].map((k) => [k, params.get(`utm_${k}`)?.slice(0, k === "source" || k === "medium" ? 100 : 150)]).filter(([, v]) => v));
  const uuid = () => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

  const body = (events) => JSON.stringify({ consent: consent() === "off" ? "denied" : consent(), webdriver: navigator.webdriver === true, referrer: document.referrer.slice(0, 500), utm, events });
  let enabled = false;
  const config = fetch("/api/v1/collect/config").then((r) => r.json()).then((c) => { enabled = c.enabled === true; return c; });
  // One request at a time keeps the events in order. Actions taken before the settings arrive wait for them.
  let queue = config.catch(() => {});
  const send = (events) => {
    queue = queue.then(() => (enabled && consent() !== "off" ? fetch("/api/v1/collect", { method: "POST", headers: { "content-type": "application/json" }, body: body(events), keepalive: true }) : null)).catch(() => {});
  };

  const viewId = uuid();
  const view = () => send([{ id: viewId, type: "pageview", ...page }]);

  // Time the page was actually visible.
  let total = 0, since = document.hidden ? 0 : performance.now(), reported = 0;
  const visible = () => Math.round(total + (since ? performance.now() - since : 0));
  const engagement = (leaving) => {
    const ms = Math.min(visible(), 4 * 3600_000);
    if (!enabled || consent() === "off" || ms - reported < 1000) return;
    reported = ms;
    const events = [{ id: viewId, type: "engagement", engaged_ms: ms, ...page }];
    if (leaving && navigator.sendBeacon) navigator.sendBeacon("/api/v1/collect", new Blob([body(events)], { type: "application/json" }));
    else send(events);
  };
  addEventListener("visibilitychange", () => {
    if (document.hidden) { if (since) total += performance.now() - since; since = 0; engagement(true); }
    else since = performance.now();
  });
  addEventListener("pagehide", () => engagement(true));
  setInterval(() => { if (!document.hidden) engagement(false); }, 15000);

  const action = (type, target) => send([{ id: uuid(), type, target: target.slice(0, 100), ...page }]);
  addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a) return;
    const href = a.getAttribute("href");
    if (href.startsWith("mailto:")) action("email_click", "email");
    else if (href.startsWith("tel:")) action("phone_click", "phone");
    else if (/wa\.me|whatsapp\.com/.test(href)) action("whatsapp_click", "whatsapp");
    else if (href === "/contact") action(path === "/project" ? "cta_click" : "contact_click", a.textContent.trim() || "contact");
  }, true);
  let started = false;
  addEventListener("focusin", (e) => {
    if (!started && e.target.closest?.("#form")) { started = true; action("form_start", "contact"); }
  });

  // --- Consent ---------------------------------------------------------------------------------------------------
  const make = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  function banner(settings) {
    document.querySelector(".consent")?.remove();
    const choose = (value) => () => {
      const before = consent();
      write(value);
      box.remove();
      if (value === "off") return;
      if (before === "off") view();
      else if (value === "granted") send([]); // sets the id; this page view is already counted
      else send([]); // removes the id if there was one
    };
    const box = make("div", { className: "consent", role: "dialog", ariaLabel: "Cookie choice" },
      make("p", {}, "We count visits without cookies. If you accept, one first-party cookie lets us recognise return visits and, if you send us a message, see which pages you read. ",
        make("a", { href: "/legal?s=privacy", textContent: "Privacy notice" })),
      make("div", {},
        make("button", { type: "button", className: "btn solid", textContent: "Accept", onclick: choose("granted") }),
        make("button", { type: "button", className: "btn", textContent: "Decline", onclick: choose("denied") }),
        ...(settings ? [make("button", { type: "button", className: "btn", textContent: "Turn statistics off", onclick: choose("off") })] : [])));
    document.body.append(box);
  }
  addEventListener("click", (e) => {
    if (!e.target.closest?.('a[href="#cookies"]')) return;
    e.preventDefault();
    banner(true);
  });

  view(); // queued first, so it is always recorded before anything the visitor does
  config.then((c) => { if (enabled && c.banner && !signal && !read()) banner(false); }).catch(() => {});
})();
