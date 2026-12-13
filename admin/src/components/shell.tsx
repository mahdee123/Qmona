"use client";

import { Bell, Briefcase, FileBarChart, Files, Globe2, Inbox, LayoutDashboard, LogOut, Menu, Route, Settings, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, useApi } from "@/lib/api";
import { PRESETS, dateTime, presetRange, type Preset, type Range } from "@/lib/format";
import { Empty } from "./ui";

export interface Me {
  id: string;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  role_display: string;
  capabilities: { manage_inquiries: boolean; manage_users: boolean };
}

const MeContext = createContext<{ me: Me; reload: () => void } | null>(null);
export const useMe = () => useContext(MeContext)!;
const RangeContext = createContext<Range>(presetRange("Last 30 days"));
export const useRange = () => useContext(RangeContext);
export const rangeQuery = (r: Range) => `from=${r.from}&to=${r.to}`;

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/visitors", label: "Visitors", icon: Users },
  { href: "/locations", label: "Locations", icon: Globe2 },
  { href: "/projects", label: "Projects Analytics", icon: Briefcase },
  { href: "/pages", label: "Page Analytics", icon: Files },
  { href: "/sources", label: "Traffic Sources", icon: Route },
  { href: "/leads", label: "Leads", icon: Inbox },
  { href: "/reports", label: "Reports", icon: FileBarChart },
  { href: "/settings", label: "Settings", icon: Settings },
];
/** Screens that follow the date filter in the header. */
const DATED = /^\/($|visitors$|locations|projects|pages|sources|reports)/;

interface Notice { id: string; title: string; link: string; created_at: string; is_read: boolean }

function Notifications() {
  const { data, reload } = useApi<{ unread: number; results: Notice[] }>("/manage/notifications");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setInterval(reload, 60_000);
    return () => clearInterval(timer);
  }, [reload]);
  const toggle = async () => {
    setOpen(!open);
    if (!open && data?.unread) await api("/manage/notifications/read", { method: "POST" }).catch(() => {});
    else if (open) reload();
  };
  return (
    <div className="relative">
      <button className="btn relative" onClick={toggle} aria-label={`Notifications, ${data?.unread ?? 0} unread`} aria-expanded={open}>
        <Bell size={16} />
        {!!data?.unread && <span className="absolute -top-1.5 -right-1.5 rounded-full bg-accent px-1.5 text-xs text-white">{data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 max-h-96 w-80 overflow-auto rounded-xl border border-line bg-white shadow-lg">
          {!data?.results.length && <Empty>No notifications yet.</Empty>}
          {data?.results.map((n) => (
            <Link key={n.id} href={n.link || "/"} onClick={() => { setOpen(false); reload(); }} className={`block border-b border-line px-4 py-3 text-sm hover:bg-page ${n.is_read ? "" : "bg-accent-soft"}`}>
              {n.title}
              <span className="block text-xs text-muted">{dateTime(n.created_at)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, error, reload } = useApi<Me>("/auth/me");
  const [range, setRange] = useState<Range>(() => presetRange("Last 30 days"));
  const [open, setOpen] = useState(false);

  useEffect(() => { if (error) router.replace("/login"); }, [error, router]);
  useEffect(() => setOpen(false), [pathname]);
  if (!me) return <p className="p-10 text-center text-muted">Loading…</p>;

  const allowed = me.capabilities.manage_inquiries;
  const logout = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  };

  return (
    <MeContext.Provider value={{ me, reload }}>
      <RangeContext.Provider value={range}>
        <div className="lg:flex">
          <aside className={`${open ? "block" : "hidden"} fixed inset-y-0 z-40 w-60 shrink-0 overflow-auto border-r border-line bg-white p-4 lg:sticky lg:top-0 lg:block lg:h-screen`}>
            <div className="mb-6 flex items-center justify-between">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/admin/logo-full.svg" alt="Qmona" width={110} />
              <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <nav className="space-y-1">
              {NAV.map(({ href, label, icon: Icon }) => {
                const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-accent-soft text-accent" : "text-muted hover:bg-page"}`}>
                    <Icon size={17} /> {label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-8 border-t border-line pt-4 text-sm">
              <p className="truncate font-medium">{me.first_name || me.username}</p>
              <p className="text-muted">{me.role_display}</p>
              <button className="btn mt-3 w-full" onClick={logout}><LogOut size={15} /> Sign out</button>
            </div>
          </aside>
          <div className="min-w-0 flex-1">
            <header className="flex flex-wrap items-center justify-end gap-2 border-b border-line bg-white px-4 py-3">
              <button className="btn mr-auto lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={16} /></button>
              {allowed && DATED.test(pathname) && (
                <>
                  <select className="input !w-auto" aria-label="Date range" value={range.preset} onChange={(e) => setRange(presetRange(e.target.value as Preset, range))}>
                    {PRESETS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                  {range.preset === "Custom" && (["from", "to"] as const).map((key) => (
                    <input key={key} type="date" className="input !w-auto" aria-label={key === "from" ? "From date" : "To date"} value={range[key]} onChange={(e) => e.target.value && setRange({ ...range, [key]: e.target.value })} />
                  ))}
                </>
              )}
              {allowed && <Notifications />}
            </header>
            <main className="mx-auto max-w-7xl space-y-5 p-4 lg:p-8">
              {allowed || pathname === "/settings" ? children : <div className="card"><Empty>Your role does not include analytics or leads. Ask a Super Admin for access.</Empty></div>}
            </main>
          </div>
        </div>
      </RangeContext.Provider>
    </MeContext.Provider>
  );
}
