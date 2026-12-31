# Progress

Read `AGENTS.md` and `docs/plan.md` first. This file records what is done, the checks actually run, decisions, limits and the
next action. Keep it free of secrets and private infrastructure details (public repository).

## Current state (2026-11-12)
**Live.** The release is deployed and answering on `qmona.com`, `www.qmona.com` and `api.qmona.com`. Deployed release: commit `b0ac5c9`
(the first push, `28ef61f`, was missing the seed JSON files because a `.gitignore` rule was too broad; found by the first image build and fixed).
Remaining: the owner switches Cloudflare SSL/TLS to **Full (strict)**, rotates the credentials that were shared in chat, and rehearses a restore.

## Completed

### Phase 1–2: audit, fresh repository
- Audited the Django app (9 apps, 33 models, ~55 routes), the Next.js dependencies on it (cookie names `sessionid`/`csrftoken`,
  `/api/v1/` paths with trailing slashes, error and pagination shapes) and the target server.
- Started a fresh git repository (the old history was moved outside the project, not published). Public-safe docs written.

### Phase 3–7: backend (Express, TypeScript strict, Mongoose, Atlas)
- Auth, CSRF, sessions, roles, rate limits, users, audit log, media library, services, industries, portfolio, blog, CMS (pages,
  sections with validated schemas and style presets, FAQ, testimonials, team, pricing, process, credibility, navigation,
  socials, legal, form options, site profile), inquiries with Gmail notification, dashboard, preview, revalidation, seed, create-admin.
- Decisions: see `docs/decisions.md`.

### Phase 8: frontend
- Edits: default ports (API 4000), wording, string ids for users, e2e id pattern, env example, Dockerfile build args, `.dockerignore`.

### Phase 9: Docker and gateway
- `backend/Dockerfile` (multi-stage, non-root, healthcheck), `compose.yaml` (no published ports, external `proxy` network,
  host-mounted uploads, env file outside the release), `deploy/gateway/qmona.conf`, `deploy/.env.production.example`.

## Checks run (2026-11-12)

| Check | Result |
|---|---|
| `backend: npm run typecheck` | pass |
| `backend: npm test` (Vitest + supertest on the Atlas `*_test` database) | **73 passed** in 6 files: auth 17, media 10, content 16, CMS 12, inquiries 16, seed 2 |
| `backend: npm run build` (tsc) and running the compiled `dist` in production mode (Secure cookies, health, seed) | pass |
| `frontend: npm run typecheck`, `npm run lint`, `npm test` (7 unit tests), `npm run build` | pass |
| Playwright browser tests against the live local stack (website + API + Atlas dev database) | **5 passed**: editor logs in, publishes a project that appears on the public site, role limits, contact form validation and submission, public API leaks no internal fields |
| Real email | the contact-form test sent one real notification through Gmail SMTP; the inquiry shows `notification_status: sent` |
| Public pages against the seeded database | `/`, `/about`, `/services`, `/work`, `/industries`, `/contact`, `/support`, `/blog`, `/privacy`, `/admin/login` all 200 |

Tests that exist for: successful and failed sign-in, deactivated accounts, sessions ending on disable/password change, CSRF and
Origin rejection, login and inquiry rate limits, role checks on every management area, input validation and field errors,
upload type sniffing / SVG sanitising / path safety / size limits / in-use protection, publication and confidentiality rules,
partial updates, duplicate and honeypot inquiries, email failure and retry, CSV formula escaping, audit trail, seed idempotence.

### Phase 11 (partly): server preparation, done 2026-11-12
- Removed the unused leftovers of the earlier Django-era attempt (no containers or volumes existed for it).
- Created the project directory with `.env.production` (mode 600, outside the release) and an empty `data/uploads` directory.
- Installed the Cloudflare Origin Certificate files in the reverse proxy's ssl directory (key mode 600).
- The reverse proxy was **not** reloaded and no site config was added yet; the health script showed the existing sites healthy before and after.

### Phase 10–13: publish, deploy, switch traffic, verify (2026-11-12)
- Pushed `main` to GitHub over SSH. Cloned and checked out the release on the server, built both images there, both containers healthy.
- First admin created with a generated password (delivered through a private file, then deleted); default content seeded
  (no projects, testimonials, pricing, statistics or team members).
- Gateway: site config installed, `nginx -t` passed, reloaded with the validated reload script. Health script now includes Qmona.
- Smoke tests against the real domains (through Cloudflare):

| Check | Result |
|---|---|
| `qmona.com`, `www`, `/services`, `/work`, `/about`, `/contact`, `/support`, `/blog`, `/privacy`, `/admin/login`, `sitemap.xml`, `robots.txt` | 200 |
| Unknown path | 404; `/api/revalidate` from the internet → 404 (internal only) |
| `api.qmona.com/api/v1/health` | healthy, database connected (Atlas, database `qmona`) |
| Origin tested directly, bypassing Cloudflare | 200 on all three hostnames |
| Admin sign-in, session cookie, CSRF, sign-out ends the session | pass |
| Image upload, served from `api.qmona.com/media/...`, delete | pass |
| Contact form → stored, notification email `sent`, duplicate submission detected | pass (test record deleted) |
| Visitor address seen by the API (audit trail) | a real public address, not an internal Docker one (`TRUST_PROXY=2` is right) |
| Backend container force-recreated | upload still served, admin session still valid, container healthy again |
| Other sites (SilverGym, Dayflow) via the gateway health script | healthy before and after |

## Limits and notes
- **Cloudflare caches uploaded images**: a deleted image can keep showing from Cloudflare's edge for a while (the origin returns 404).
  File names are random, so replacing an image always produces a new URL; no action needed.
- `/terms` returns 404 until a Terms page is written in the admin (no legal text is invented; nothing links to it yet).
- Backup/restore was documented but **not rehearsed**. Enable Atlas backups and test `mongorestore` into a separate database.
- Cloudflare SSL/TLS mode **Full (strict)** is switched by the owner; traffic already works through Cloudflare with the origin certificate installed.
- Credentials that were pasted into a chat (Atlas database password, Gmail app password) should be rotated; update the server env file and
  restart the backend (`docker compose --env-file ../.env.production up -d --force-recreate backend`).
- Projects, pricing, testimonials, statistics, team: unpublished until the agency verifies content (evidence rules).

## Next action
Owner: Cloudflare Full (strict), rotate the two credentials, sign in to `/admin`, change the generated password, add real content.

## Work section aligned with the reference (2026-12-01) — local only, not committed or deployed
- Project detail page (`/work/<slug>`) now ends with the contact form (pre-filled with the project, service and industry), after
  the related projects, as on the reference. List page (`/work`) already had the pill filter, search and 2-column grid.
- Projects are flexible to publish (decision D-010): only title, slug and summary are required; client name and links now default
  to visible in the admin form (budget stays off); `AGENTS.md` section 2 and the admin note were reworded accordingly.
- Seed data: the Work page gets testimonials (hidden until a verified testimonial exists, no sample content) and the FAQ for fresh
  installs. The seed only fills pages without sections, so on the existing site add them once in Admin → Pages → Work.
- Checks run: frontend typecheck, lint, 7 unit tests and production build pass; backend typecheck and seed tests pass.
  Browser check on the dev database with 4 temporary sample projects (published through the admin API, with gallery images):
  list shows all 4, the service pill filter and search narrow the list, detail pages render (also the minimal one with only
  title/summary), the form is pre-filled, no console errors. The sample projects, images, sections and test admin were deleted.
- Limits: not tested through the admin UI by hand (API used); desktop and one mobile screenshot only; no new automated test.
- Next action: owner reviews locally, then commit/deploy; add the testimonials and FAQ sections to the live Work page in the admin.

### Deployed 2026-12-01: release `33772d2` (Work section + flexible projects)
Server updated with the runbook's update steps; both containers healthy. Checks: API health `healthy`/`connected`; `/`, `/work`, `/services`,
`/contact`, `/admin/login` all 200 on qmona.com; the gateway health script shows every site OK. The live database still has no projects.
Previous release for rollback: `b0ac5c9`. Owner to-do: add the Testimonials and FAQ sections to the Work page in the admin (optional),
then upload the first real projects.

### New public website (`web01/`) prepared for qmona.com (2026-12-13) — local only, not committed or deployed
- Static site in `web01/`, served by a new `web` service (nginx) that forwards `/api` and `/media` to the backend. The reverse
  proxy config now points qmona.com at it. `/admin` returns 404 there; the admin code is kept (owner will build a new panel).
  Old addresses (`/work`, `/services/<slug>`, `/blog/<slug>`, `/privacy`, `/terms`) redirect.
- Checks run: image build, `nginx -t`, status codes and redirects, five pages in a headless browser against the local backend
  (no console errors, no broken images). Not tested: a real form submission, the gateway config, anything on the server.
- Limits: page text and the new project images are in the code, not the admin; content renders in the browser (weaker search
  indexing than the Next.js site). The design closely follows a paid third-party template: owner was advised to license or change it.
- To deploy: commit and push, check out the release on the server, `docker compose ... up -d --build`, install
  `deploy/gateway/qmona.conf`, reload the gateway. Rollback: reinstall the previous `qmona.conf` and reload (keep `frontend` running).
- Next action: owner approves commit and deployment.

### Deployed 2026-12-13: release `47ebbd4` (new public website on qmona.com)
The `web` container was built and checked on the server before the reverse proxy was switched; backend and database untouched.
Checks: public pages and redirects on qmona.com, `/admin` 404, API health, nine pages in a headless browser (no console errors or
broken images), one labelled test enquiry accepted (email delivery to be confirmed by the owner), gateway health script all OK.
The old `frontend` container is left running for rollback; reinstall the previous gateway config (kept on the server) to return to it.
Owner to-do: confirm the test email, delete the test enquiry when the new panel exists, sort out the template licence.

## Analytics and lead dashboard (2026-12-13) — local only, not committed or deployed
- Backend: visit collection (`/collect`), analytics, reports (CSV), notifications, settings, retention job, self-service profile
  and password, enquiries linked to visits, new lead statuses, `migrate:lead-status` script.
- Website: `web01/public/track.js`, cookie choice banner and "Cookie settings" footer link; nginx forwards `/admin`.
- New app `admin/` (compose service `admin`): overview, visitors, locations with map, projects, pages, sources, leads, reports, settings.
- Checks run: backend typecheck, build, 83 tests pass; admin typecheck, lint, build pass. Local end-to-end in headless Chromium:
  browse, accept, send the form, then the lead shows source, location fields and the page-by-page journey; all screens load with
  no errors; click, form-start and time-on-page events recorded.
- Not checked: Docker images and `nginx -t` (Docker was not running locally); Cloudflare location headers (only simulated in
  tests); anything on the server.
- Limits: no content editing in the new app yet; no phone link on the site, so phone clicks stay empty; the public form has no
  phone or budget field.
- To release: commit, then on the server check out, `docker compose ... up -d --build`, run `migrate:lead-status:prod`
  (dry run first, then `--apply`). No gateway change. Owner: enable Cloudflare "Add visitor location headers", approve
  `docs/privacy-analytics-draft.md` and add it to the Privacy page, confirm the admin account.
- Next action: owner reviews locally, then approves commit and deployment.

### Deployed 2026-12-13: release `9cfd4a0` (visitor analytics and lead dashboard)
Backend, web and the new `qmona-admin` container built and started on the server; the old `frontend` container is left running.
Lead-status migration: nothing to convert. Checks: all containers up and backend healthy, `nginx -t` passed, gateway health
script all OK; public pages and `/admin/login` load on qmona.com; the analytics API refuses anonymous requests. A temporary test
visit recorded country and browser correctly and was deleted. City and region are not supplied yet (Cloudflare setting). No test
enquiry was sent. Noticed, not from this release: project cards log a cross-origin canvas error, so their colour tint is skipped.
Rollback: previous release `8456df0`; previous images are tagged `pre-analytics` on the server.
Owner to-do: enable Cloudflare "Add visitor location headers"; approve the privacy wording and add it to the Privacy page.

### Deployed 2026-12-23: releases `d3b1698` and `b250b67` (website only; only the `web` container was rebuilt)
- `d3b1698`: the Repliqer site script was added to the head of every public page, after `app.js` and `track.js` (nothing removed).
  Checked: the script appears once on `/`, `/contact` and `/projects`. Not verified: that Repliqer itself receives data.
- `b250b67`: smooth scrolling (Lenis, self-hosted `lenis.min.js`, desktop mouse only), word-by-word heading and intro reveals,
  and a count-up for stats already on the page (`motion.js` plus styles at the end of `styles.css`). Skipped when the visitor prefers
  reduced motion. Checked: local headless browser on the home page (words split and animate, layout intact); on the server the
  container is up, the gateway health script is OK, `/`, `/contact`, `/motion.js` and `/lenis.min.js` return 200.
  Not verified: the live site in a browser, the count-up (no stats data locally), and the API-backed sections with real content.
- Blog: the live API returns 0 published posts, so the Blog page shows no posts until one is published.
Rollback: previous release `9cfd4a0`/`d3b1698` (checkout the commit and rebuild `web`).

### 2026-12-30: Google Tag Manager on the public website (deployed 2026-12-31, release `033e20b`)
- Added `web01/public/tag-manager.js` (container `GTM-N4PJFX3C`, Consent Mode: denied unless the visitor accepted in the cookie
  banner) and one script line in `web01/build.mjs`; pages rebuilt. Other scripts unchanged.
- Checked: syntax check, and the script line appears once on every page. Not verified: in a browser, or that Google receives data.
- Deployed: only the `web` container was rebuilt. `/`, `/contact`, `/projects` and `/tag-manager.js` return 200 and API health is OK.
  Rollback: `0f1af90`.
- Next: test with Tag Assistant and update the Privacy page wording to mention Google Tag Manager.
