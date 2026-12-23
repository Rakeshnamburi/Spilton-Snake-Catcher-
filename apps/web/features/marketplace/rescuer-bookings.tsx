"use client";

import {useCallback, useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {api, ApiError} from "@/lib/api";
import {formatDate, humanize, type Booking, type MarketplacePage} from "@/lib/marketplace";

export function RescuerBookings() {
  const [data, setData] = useState<MarketplacePage<Booking> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await api<MarketplacePage<Booking>>("/api/v1/bookings/assigned"));
      setError("");
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 403 ? "A verified RESCUER account is required." : reason instanceof Error ? reason.message : "Unable to load assigned requests.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function respond(booking: Booking, action: "accept" | "reject") {
    setBusy(booking.id);
    setError("");
    try {
      await api(`/api/v1/bookings/${booking.id}/${action}`, {method: "POST", body: JSON.stringify({note: `Simulated ${action} action from rescuer dashboard.`})});
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 409 ? "This request changed before your response. The list has been refreshed." : reason instanceof Error ? reason.message : "Response failed.");
      await load();
    } finally {
      setBusy("");
    }
  }

  if (!data && !error) return <div className="card" role="status">Loading incoming demo requests…</div>;
  return <div className="space-y-5">
    <div>
      <p className="eyebrow">Catcher</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight">Incoming requests</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Accept or decline a job. Accepting sets you busy; the customer is told straight away.
      </p>
    </div>

    {error && <p className="card border-red-200 text-sm font-semibold text-danger" role="alert">{error}</p>}

    {data && !data.items.length && <div className="rounded-2xl border border-slate-200 bg-mist p-6 text-center">
      <p className="text-sm font-bold text-slate-700">No requests right now</p>
      <p className="mt-1 text-xs text-slate-500">You only receive jobs inside the mandals you cover, while you are available.</p>
    </div>}

    <div className="space-y-3">{data?.items.map((booking) => {
      const open = booking.status === "PENDING_RESCUER_RESPONSE";
      return <article key={booking.id} className={`rounded-2xl border bg-white p-4 ${open ? "border-l-4 border-l-danger border-slate-200" : "border-slate-200"}`}>
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-forest">{humanize(booking.status)}</h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-900">DEMO</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{booking.booking_reference} · {formatDate(booking.created_at)}</p>
            <p className="mt-1 text-xs text-slate-500">LGD {booking.state_code} / {booking.district_code}</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">{booking.customer_notes}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {open && <>
            <Button type="button" disabled={busy === booking.id} onClick={() => void respond(booking, "accept")}>Accept</Button>
            <Button type="button" disabled={busy === booking.id} className="bg-white text-danger ring-1 ring-red-200" onClick={() => void respond(booking, "reject")}>Decline</Button>
          </>}
          {["ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(booking.status) &&
            <a className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white" href={`/rescuer/bookings/${booking.id}`}>Open journey controls</a>}
        </div>
      </article>;
    })}</div>

    <div className="rounded-2xl bg-mist p-4 text-xs leading-5 text-slate-600">
      <strong className="text-slate-700">Privacy:</strong> you receive an approximate destination and the situation details only. Exact coordinates and contact details stay protected, and every action here is a simulation.
    </div>
  </div>;
}
