"use client";

import Link from "next/link";
import {useCallback, useEffect, useState} from "react";
import {BellRing, CalendarClock, MapPin} from "lucide-react";
import {Button} from "@/components/ui/button";
import {api, ApiError} from "@/lib/api";
import {formatDate, humanize, type Booking, type MarketplacePage} from "@/lib/marketplace";
import {useI18n} from "@/lib/i18n";
import {BookingChat} from "./booking-chat";
import {BookingContact} from "./booking-contact";
import {CustomerCompletionPanel} from "./day5-customer";

function BookingBadge({status}: {status: string}) {
  const terminal = ["REJECTED", "EXPIRED", "CANCELLED"].includes(status);
  return <span className={`rounded-full px-3 py-1 text-xs font-black ${terminal ? "bg-slate-200 text-slate-700" : "bg-emerald/10 text-forest"}`}>{humanize(status)}</span>;
}

export function MyBookings() {
  const {t} = useI18n();
  const [data, setData] = useState<MarketplacePage<Booking> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<MarketplacePage<Booking>>("/api/v1/bookings/mine"));
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401 ? "Sign in to view your protected demo bookings." : reason instanceof Error ? reason.message : "Unable to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <div className="card" role="status">{t("booking.loading")}</div>;
  if (error) return <div className="card border-red-200" role="alert"><h2 className="font-black text-danger">{t("booking.unavailable")}</h2><p className="mt-2 text-sm">{error}</p><Link href="/login" className="mt-5 inline-block font-bold text-forest">{t("nav.signIn")}</Link></div>;
  if (!data?.items.length) return <div className="card text-center"><BellRing className="mx-auto text-forest"/><h2 className="mt-4 text-xl font-black">{t("booking.none")}</h2><p className="mt-2 text-sm text-slate-600">Browse the simulated directory to create a test request.</p><Link href="/rescuers" className="mt-5 inline-block rounded-xl bg-forest px-5 py-3 text-sm font-bold text-white">{t("booking.browse")}</Link></div>;

  return <div className="space-y-3">{data.items.map((booking) => <Link
      key={booking.id}
      href={`/bookings/${booking.id}`}
      className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald/40 hover:bg-mist"
    >
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-xs font-black text-forest">
        {(booking.rescuer_display_name || "SP").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black text-forest">{booking.rescuer_display_name}</p>
        <p className="mt-0.5 text-xs text-slate-500">{booking.booking_reference} · {formatDate(booking.created_at)}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><MapPin size={12}/>LGD {booking.state_code ?? "—"} / {booking.district_code ?? "—"}</p>
      </div>
      <BookingBadge status={booking.status}/>
      <span className="text-xs font-bold text-forest">Open →</span>
    </Link>)}</div>;
}

export function BookingDetail({id, created = false}: {id: string; created?: boolean}) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBooking(await api<Booking>(`/api/v1/bookings/${encodeURIComponent(id)}`));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load this protected booking.");
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  async function cancel() {
    if (!booking || busy || !confirm("Cancel this simulated booking?")) return;
    setBusy(true);
    try {
      setBooking(await api<Booking>(`/api/v1/bookings/${booking.id}/cancel`, {method: "POST", body: JSON.stringify({note: "Cancelled by customer from web."})}));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Cancellation failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="card" role="status">Loading booking status…</div>;
  if (!booking) return <div className="card border-red-200" role="alert">{error || "Booking not found."}</div>;
  const cancellable = ["REQUESTED", "PENDING_RESCUER_RESPONSE", "ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(booking.status);
  return <div className="space-y-6">
    {created && <div className="rounded-2xl border border-emerald bg-green-50 p-4 text-sm leading-6 text-forest"><strong>Request sent.</strong> This is a simulated booking — no real catcher is dispatched and nothing is charged.</div>}

    <div>
      <p className="eyebrow">Step 4</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight">{booking.rescuer_display_name}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span>{booking.organization}</span><span className="text-slate-300">·</span>
        <span>{booking.booking_reference}</span>
        <BookingBadge status={booking.status}/>
      </p>
    </div>

    <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-4">
        <section className="card">
          <h2 className="text-lg font-black text-forest">Progress</h2>
          <ol className="mt-4 space-y-3">
            {booking.history.map((entry) => <li className="flex gap-3" key={entry.id}>
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald"/>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="text-sm text-forest">{humanize(entry.status)}</strong>
                  <time className="text-xs text-slate-400">{formatDate(entry.created_at)}</time>
                </div>
                {entry.note && <p className="mt-1 text-xs leading-5 text-slate-600">{entry.note}</p>}
              </div>
            </li>)}
          </ol>
          {booking.status === "ARRIVED" && <p className="mt-4 rounded-xl bg-green-50 p-3 text-xs font-bold leading-5 text-forest">The catcher marked the location as reached. GPS does not prove arrival with certainty.</p>}
          {booking.arrival_review_warning && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-900">Arrival location differed significantly from the approved location. Review the record before confirming completion.</p>}
        </section>

        <section className="card">
          <h2 className="text-lg font-black text-forest">Details</h2>
          <dl className="mt-3">
            <div className="flex justify-between gap-4 border-b border-dashed border-slate-200 py-2 text-sm"><dt className="text-slate-500">Submitted</dt><dd>{formatDate(booking.created_at)}</dd></div>
            <div className="flex justify-between gap-4 border-b border-dashed border-slate-200 py-2 text-sm"><dt className="text-slate-500">Response expires</dt><dd>{formatDate(booking.expires_at)}</dd></div>
            <div className="flex justify-between gap-4 border-b border-dashed border-slate-200 py-2 text-sm"><dt className="text-slate-500">Location</dt><dd className="text-right">{booking.manual_address ?? `${booking.latitude ?? "—"}, ${booking.longitude ?? "—"}`}</dd></div>
            <div className="flex justify-between gap-4 py-2 text-sm"><dt className="text-slate-500">Payment</dt><dd>{humanize(booking.payment_status).toLowerCase()} · demo</dd></div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-slate-600"><strong className="text-slate-700">Situation:</strong> {booking.customer_notes}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {cancellable && <Button className="bg-white text-danger ring-1 ring-red-200" type="button" disabled={busy} onClick={() => void cancel()}>{busy ? "Cancelling…" : "Cancel request"}</Button>}
            {["ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(booking.status) && <Link className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white" href={`/bookings/${booking.id}/tracking`}>Open tracking</Link>}
          </div>
          {error && <p className="mt-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
        </section>

        <CustomerCompletionPanel booking={booking} onRefresh={load}/>
      </div>

      <aside className="space-y-4">
        <BookingContact bookingId={booking.id}/>
        <BookingChat bookingId={booking.id}/>
        <div className="rounded-2xl bg-mist p-4 text-xs leading-5 text-slate-600">
          <strong className="text-slate-700">Privacy:</strong> exact coordinates are visible to the owner only. The catcher receives an approximate destination, and foreground tracking starts only after explicit consent.
        </div>
      </aside>
    </div>
  </div>;
}
