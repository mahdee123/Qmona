import type { Request } from "express";

/** Small user-agent reader: enough to report device, browser and operating system, nothing more precise. */
export function describeClient(ua: string) {
  const tablet = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua);
  const device = tablet ? "Tablet" : /Mobi|iPhone|iPod|Android/i.test(ua) ? "Mobile" : "Desktop";
  const browser = /Edg(e|A|iOS)?\//.test(ua) ? "Edge"
    : /OPR\/|Opera/.test(ua) ? "Opera"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /FBAN|FBAV/.test(ua) ? "Facebook app"
    : /Instagram/.test(ua) ? "Instagram app"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari"
    : "Other";
  const os = /Windows/.test(ua) ? "Windows"
    : /iPhone|iPad|iPod/.test(ua) ? "iOS"
    : /Android/.test(ua) ? "Android"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS"
    : /CrOS/.test(ua) ? "ChromeOS"
    : /Linux/.test(ua) ? "Linux"
    : "Other";
  return { device, browser, os };
}

/** Approximate location from Cloudflare's IP geolocation headers. Empty when not supplied. */
export function describePlace(req: Request) {
  const header = (name: string) => Buffer.from(req.get(name) ?? "", "latin1").toString("utf8").trim().slice(0, 100);
  const code = header("cf-ipcountry").toUpperCase();
  return {
    // XX = unknown, T1 = Tor.
    country: /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : "",
    region: header("cf-region"),
    city: header("cf-ipcity"),
  };
}

const NETWORKS: [string, RegExp][] = [
  ["Google", /(^|\.)google\.[a-z.]+$|^google$|googlequicksearchbox/],
  ["Facebook", /(^|\.)(facebook\.com|fb\.com|fb\.me)$|^(facebook|fb)$/],
  ["LinkedIn", /(^|\.)(linkedin\.com|lnkd\.in)$|^linkedin$/],
  ["Instagram", /(^|\.)instagram\.com$|^(instagram|ig)$/],
];
const network = (value: string) => NETWORKS.find(([, re]) => re.test(value))?.[0];

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** UTM parameters win over the referrer; our own pages are not a traffic source. */
export function classifySource(utmSource: string, referrer: string, ownHosts: string[]) {
  let host = hostOf(referrer);
  if (ownHosts.includes(host)) host = "";
  const utm = utmSource.trim().toLowerCase();
  const source = utm ? (network(utm) ?? "Campaign") : host ? (network(host) ?? "Referral") : "Direct";
  return { source, referrer_host: host };
}
