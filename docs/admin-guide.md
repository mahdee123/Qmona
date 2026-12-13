# Admin guide

Sign in at **https://qmona.com/admin** (local: http://localhost:3000/admin). There is no sign-up page: a Super Admin adds people
under Settings → Users, or on the server with `create-admin` (see `docs/deploy/README.md`).

## Roles
- **Super Admin** — everything, including users and settings.
- **Inquiry Manager** — analytics, leads and reports.
- **Content Editor** — website content only. Content editing has not been rebuilt in this dashboard yet.

## Screens
- **Overview** — the headline figures for the date range chosen at the top right.
- **Visitors** — anonymous ids with location, device and history; open one for its timeline.
- **Locations, Projects Analytics, Page Analytics, Traffic Sources** — where people come from and what they look at.
- **Leads** — every contact form. Set a status (New → Contacted → In Discussion → Converted / Rejected, or Spam), assign it,
  add private notes, see what the person viewed before writing, export CSV.
- **Reports** — eight reports, each exportable as CSV.
- **Settings** — profile and password; for Super Admins also users, tracking, cookies, retention, excluded addresses, alerts.

## Reading the numbers
- "Total visitors" counts visits. "Unique visitors" is an estimate for people who did not accept cookies: they get a new id
  each day, and returning visitors can only be recognised after "Accept".
- Signed-in staff, bots and excluded addresses are not counted. Ad blockers can also hide some visits.
- Location is approximate (from the internet address). Figures start on the day tracking was released.

## Campaign links
Add tags to links you share, for example `https://qmona.com/?utm_source=linkedin&utm_medium=social&utm_campaign=launch`.

## Data retention guidance
Keep inquiries only as long as needed for the relationship. Suggested routine: archive closed items monthly; delete spam and closed inquiries older than 24 months unless needed for contracts/accounting. Exports, deletions and logins are recorded in the Audit log.
