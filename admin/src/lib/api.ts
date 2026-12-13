"use client";

import { useCallback, useEffect, useState } from "react";

/** Browser API client: same-origin /api/v1 with the session cookie and double-submit CSRF token. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public errors: Record<string, string[]> = {}) {
    super(message);
  }
}

const cookie = (name: string) => decodeURIComponent(document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1] ?? "");

export async function api<T = unknown>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    if (!cookie("csrftoken")) await fetch("/api/v1/auth/csrf");
    headers["X-CSRFToken"] = cookie("csrftoken");
  }
  const res = await fetch(`/api/v1${path}`, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.detail ?? "The server had a problem. Please try again.", data?.errors);
  return data as T;
}

export const errorText = (e: unknown) => {
  if (e instanceof ApiError) return Object.values(e.errors).flat().join(" ") || e.message;
  return "Could not reach the server.";
};

/** GET with loading and error state. Pass null to skip. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: path !== null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    setState((s) => ({ data: s.data, loading: true }));
    api<T>(path).then(
      (data) => live && setState({ data, loading: false }),
      (e: unknown) => live && setState({ error: errorText(e), loading: false }),
    );
    return () => { live = false; };
  }, [path, version]);
  return { ...state, reload: useCallback(() => setVersion((v) => v + 1), []) };
}

export interface Page<T> {
  count: number;
  total_pages: number;
  page: number;
  results: T[];
}
