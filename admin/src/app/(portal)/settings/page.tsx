"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useMe } from "@/components/shell";
import { Badge, Card, Load, Table, Title } from "@/components/ui";
import { api, errorText, useApi, type Page } from "@/lib/api";
import { dateTime } from "@/lib/format";

/** A form that sends its fields, then says what happened. */
function SaveForm({ onSubmit, button = "Save", reset, children }: { onSubmit: (data: FormData) => Promise<unknown>; button?: string; reset?: boolean; children: ReactNode }) {
  const [message, setMessage] = useState({ text: "", ok: true });
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await onSubmit(new FormData(form));
      setMessage({ text: "Saved.", ok: true });
      if (reset) form.reset();
    } catch (err) {
      setMessage({ text: errorText(err), ok: false });
    }
    setBusy(false);
  }
  return (
    <form method="post" onSubmit={submit} className="max-w-xl space-y-3 text-sm">
      {children}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={busy}>{button}</button>
        {message.text && <span role="status" className={message.ok ? "text-green-700" : "text-red-600"}>{message.text}</span>}
      </div>
    </form>
  );
}

const Field = ({ label, name, type = "text", value, required, hint }: { label: string; name: string; type?: string; value?: string | number; required?: boolean; hint?: string }) => (
  <label className="block">{label}<input className="input mt-1" name={name} type={type} defaultValue={value} required={required} autoComplete={type === "password" ? "new-password" : "off"} />{hint && <span className="text-xs text-muted">{hint}</span>}</label>
);
const Check = ({ label, name, value }: { label: string; name: string; value: boolean }) => (
  <label className="flex items-start gap-2"><input type="checkbox" name={name} defaultChecked={value} className="mt-1" />{label}</label>
);
const Area = ({ label, name, value }: { label: string; name: string; value: string[] }) => (
  <label className="block">{label}<textarea className="input mt-1" name={name} rows={3} defaultValue={value.join("\n")} /></label>
);
const lines = (v: FormDataEntryValue | null) => String(v ?? "").split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
const ROLES = [["super_admin", "Super Admin: everything"], ["inquiry_manager", "Inquiry Manager: analytics and leads"], ["content_editor", "Content Editor: website content only"]] as const;

interface Settings { tracking_enabled: boolean; consent_banner: boolean; cookie_days: number; retention_months: number; excluded_ips: string[]; email_new_lead: boolean; notification_emails: string[]; alert_daily_visitors: number; alert_by_email: boolean }
interface User { id: string; username: string; email: string; role: string; is_active: boolean; last_login: string | null }

function Profile() {
  const { me, reload } = useMe();
  return (
    <>
      <Card title="Admin profile">
        <SaveForm onSubmit={async (d) => { await api("/auth/me", { method: "PATCH", body: Object.fromEntries(d) }); reload(); }}>
          <Field label="First name" name="first_name" value={me.first_name} />
          <Field label="Last name" name="last_name" value={me.last_name} />
          <Field label="Email" name="email" type="email" value={me.email} required />
        </SaveForm>
      </Card>
      <Card title="Change password">
        <SaveForm reset button="Change password" onSubmit={(d) => api("/auth/change-password", { method: "POST", body: Object.fromEntries(d) })}>
          <Field label="Current password" name="current_password" type="password" required />
          <Field label="New password (at least 10 characters)" name="password" type="password" required />
        </SaveForm>
      </Card>
    </>
  );
}

function Users() {
  const { me } = useMe();
  const state = useApi<Page<User>>("/auth/users?page_size=100");
  const [error, setError] = useState("");
  const change = async (path: string, method: string, body: unknown) => {
    setError("");
    try { await api(`/auth/users/${path}`, { method, body }); state.reload(); } catch (e) { setError(errorText(e)); }
  };
  const newPassword = (u: User) => {
    const password = window.prompt(`New password for ${u.email} (at least 10 characters)`);
    if (password) void change(`${u.id}/set-password`, "POST", { password });
  };
  return (
    <Card title="Users and permissions">
      {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}
      <Load state={state}>
        {(data) => (
          <Table rows={data.results} keyOf={(u) => u.id} columns={[
            { label: "User", cell: (u) => <>{u.username}<span className="block text-xs text-muted">{u.email}</span></> },
            { label: "Role", cell: (u) => <select className="input" aria-label={`Role of ${u.username}`} value={u.role} disabled={u.id === me.id} onChange={(e) => change(u.id, "PATCH", { role: e.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> },
            { label: "State", cell: (u) => <Badge tone={u.is_active ? "green" : "gray"}>{u.is_active ? "Active" : "Disabled"}</Badge> },
            { label: "Last sign-in", cell: (u) => dateTime(u.last_login) },
            { label: "Actions", cell: (u) => u.id !== me.id && <span className="flex gap-2"><button className="btn" onClick={() => change(u.id, "PATCH", { is_active: !u.is_active })}>{u.is_active ? "Disable" : "Enable"}</button><button className="btn" onClick={() => newPassword(u)}>Set password</button></span> },
          ]} />
        )}
      </Load>
      <h3 className="mt-6 mb-3 font-medium">Add a team member</h3>
      <SaveForm reset button="Add user" onSubmit={async (d) => { await api("/auth/users", { method: "POST", body: Object.fromEntries(d) }); state.reload(); }}>
        <Field label="Username" name="username" required />
        <Field label="Email" name="email" type="email" required />
        <label className="block">Role<select className="input mt-1" name="role" defaultValue="inquiry_manager">{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <Field label="Temporary password (at least 10 characters)" name="password" type="password" required />
      </SaveForm>
    </Card>
  );
}

function SiteSettings() {
  const state = useApi<Settings>("/manage/analytics/settings");
  const save = async (body: Partial<Settings>) => { await api("/manage/analytics/settings", { method: "PATCH", body }); state.reload(); };
  return (
    <Load state={state}>
      {(s) => (
        <>
          <Card title="Website tracking, cookies and privacy">
            <SaveForm onSubmit={(d) => save({ tracking_enabled: d.has("tracking_enabled"), consent_banner: d.has("consent_banner"), cookie_days: Number(d.get("cookie_days")) })}>
              <Check label="Collect visitor statistics" name="tracking_enabled" value={s.tracking_enabled} />
              <Check label="Ask visitors for cookie consent. When off, nobody gets a cookie and returning visitors are not recognised." name="consent_banner" value={s.consent_banner} />
              <Field label="Keep the visitor cookie for (days, up to 395)" name="cookie_days" type="number" value={s.cookie_days} required />
              <p className="text-muted">Always on: no raw IP addresses in statistics, no typed form content, and Global Privacy Control / Do Not Track are respected.</p>
            </SaveForm>
          </Card>
          <Card title="Data retention">
            <SaveForm onSubmit={(d) => save({ retention_months: Number(d.get("retention_months")) })}>
              <Field label="Delete visitor data after (months, 1 to 60)" name="retention_months" type="number" value={s.retention_months} required hint="Also removes the IP address kept with older enquiries. The enquiries themselves stay." />
            </SaveForm>
          </Card>
          <Card title="Analytics exclusions">
            <SaveForm onSubmit={(d) => save({ excluded_ips: lines(d.get("excluded_ips")) })}>
              <Area label="IP addresses that are not counted (one per line)" name="excluded_ips" value={s.excluded_ips} />
              <p className="text-muted">Bots, and anyone signed in to this dashboard, are already excluded.</p>
            </SaveForm>
          </Card>
          <Card title="Contact form and activity notifications">
            <SaveForm onSubmit={(d) => save({ email_new_lead: d.has("email_new_lead"), notification_emails: lines(d.get("notification_emails")), alert_daily_visitors: Number(d.get("alert_daily_visitors")), alert_by_email: d.has("alert_by_email") })}>
              <Check label="Email us when a contact form is submitted" name="email_new_lead" value={s.email_new_lead} />
              <Area label="Send to (leave empty to use the server's configured addresses)" name="notification_emails" value={s.notification_emails} />
              <Field label="Alert when visits in one day reach (0 = off)" name="alert_daily_visitors" type="number" value={s.alert_daily_visitors} required />
              <Check label="Also email that alert" name="alert_by_email" value={s.alert_by_email} />
            </SaveForm>
          </Card>
        </>
      )}
    </Load>
  );
}

export default function SettingsPage() {
  const { me } = useMe();
  return (
    <>
      <Title>Settings</Title>
      <Profile />
      {me.capabilities.manage_users && (
        <>
          <Users />
          <SiteSettings />
        </>
      )}
    </>
  );
}
