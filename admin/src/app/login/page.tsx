"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorText } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await api("/auth/login", { method: "POST", body });
      router.replace("/");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form method="post" onSubmit={submit} className="card w-full max-w-sm space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/admin/logo-full.svg" alt="Qmona" width={130} />
        <h1 className="text-lg font-semibold">Sign in to the dashboard</h1>
        <label className="block text-sm">Email or username<input className="input mt-1" name="username_or_email" autoComplete="username" required /></label>
        <label className="block text-sm">Password<input className="input mt-1" name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
