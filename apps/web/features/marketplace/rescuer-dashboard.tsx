"use client";

import Link from "next/link";
import {useCallback, useEffect, useState} from "react";
import {Activity, BellRing, ShieldCheck} from "lucide-react";
import {Button} from "@/components/ui/button";
import {api, ApiError} from "@/lib/api";
import {humanize, type AvailabilityStatus} from "@/lib/marketplace";

type Application = {
  id: string;
  public_display_name: string | null;
  organization_name: string | null;
  verification_status: string;
  availability: AvailabilityStatus;
  authorization_expiry: string | null;
  service_area_description: string;
  is_demo: boolean;
};
type Notification = {id: string; title: string; body: string; created_at: string; read_at: string | null};

export function RescuerDashboard() {
  const [profile, setProfile] = useState<Application | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [application, inbox] = await Promise.all([
        api<Application>("/api/v1/rescuers/me"),
        api<Notification[]>("/api/v1/notifications/mine?limit=10").catch(() => []),
      ]);
      setProfile(application);
      setNotifications(inbox);
      setError("");
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 404 ? "No rescuer application exists for this account." : reason instanceof Error ? reason.message : "Dashboard unavailable.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function availability(status: AvailabilityStatus) {
    setBusy(true);
    try {
      setProfile(await api<Application>("/api/v1/rescuers/me/availability", {method: "PATCH", body: JSON.stringify({status})}));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Availability update failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!profile && !error) return <div className="card" role="status">Loading rescuer dashboard…</div>;
  if (!profile) return <div className="card border-red-200" role="alert"><p>{error}</p><Link className="mt-5 inline-block font-bold text-forest" href="/rescuer/register">Start demo onboarding</Link></div>;
  const verified = profile.verification_status === "VERIFIED";
  const name = profile.public_display_name || profile.organization_name || "Catcher";

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="eyebrow">Catcher dashboard</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Hello, {name}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {humanize(profile.verification_status)} · {humanize(profile.availability).toLowerCase()}
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <p className="text-xs font-bold text-slate-500">Availability</p>
        <p className={`mt-0.5 text-base font-black ${profile.availability === "AVAILABLE" ? "text-forest" : "text-slate-500"}`}>
          {humanize(profile.availability)}
        </p>
      </div>
    </div>

    {!verified && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-bold text-amber-900">Your application is not live yet</p>
      <p className="mt-1 text-sm leading-6 text-amber-900/80">Requests start arriving only after the owner verifies your documents and organisation. Availability is locked until then.</p>
    </div>}

    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
        <p className="text-2xl font-black leading-none text-forest">{humanize(profile.verification_status)}</p>
        <p className="mt-1 text-xs text-slate-500">Verification</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
        <p className="text-2xl font-black leading-none text-forest">{humanize(profile.availability)}</p>
        <p className="mt-1 text-xs text-slate-500">Availability</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
        <p className="text-2xl font-black leading-none text-forest">{profile.authorization_expiry ? new Date(profile.authorization_expiry).toLocaleDateString("en-IN") : "—"}</p>
        <p className="mt-1 text-xs text-slate-500">Authorisation expiry</p>
      </div>
    </div>

    <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
      <section className="card">
        <h2 className="text-lg font-black text-forest">Availability</h2>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          An available profile goes offline automatically after a stale session. Accepting a job sets you busy.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["AVAILABLE", "BUSY", "OFFLINE"] as AvailabilityStatus[]).map((status) => <Button
            key={status}
            type="button"
            disabled={busy || !verified || profile.availability === status}
            className={status === "OFFLINE" ? "bg-white text-slate-600 ring-1 ring-slate-200" : ""}
            onClick={() => void availability(status)}
          >{humanize(status)}</Button>)}
        </div>
        {!verified && <p className="mt-3 text-xs font-semibold text-amber-800">Locked until the owner verifies your application.</p>}
        {error && <p className="mt-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
      </section>

      <section className="card">
        <h2 className="text-lg font-black text-forest">Your area</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{profile.service_area_description}</p>
        <p className="mt-3 text-xs text-slate-500">{profile.organization_name ?? "Independent"}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white" href="/rescuer/bookings">Incoming requests</Link>
          <Link className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-forest" href="/rescuer/earnings">Earnings</Link>
        </div>
      </section>
    </div>

    <section className="card">
      <h2 className="text-lg font-black text-forest">Updates</h2>
      {notifications.length
        ? <ul className="mt-3 divide-y divide-slate-100">{notifications.map((item) => <li className="py-3" key={item.id}>
            <strong className="text-sm">{item.title}</strong>
            <p className="mt-1 text-xs leading-5 text-slate-600">{item.body}</p>
          </li>)}</ul>
        : <p className="mt-3 text-sm text-slate-600">No notifications yet.</p>}
    </section>

    <div className="rounded-2xl bg-mist p-4 text-xs leading-5 text-slate-600">
      <strong className="text-slate-700">Demo workspace:</strong> availability and booking actions here never authorise real dispatch.
    </div>
  </div>;
}
