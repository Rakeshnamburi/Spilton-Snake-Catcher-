"use client";

import {useRouter} from "next/navigation";
import {FormEvent, useEffect, useRef, useState} from "react";
import {AlertTriangle, LocateFixed} from "lucide-react";
import {LocationMap} from "@/components/location-map";
import {Button} from "@/components/ui/button";
import {EMPTY_DIRECTORY_LOCATION, LocationSelector, type DirectoryLocation} from "@/features/marketplace/location-selector";
import {api, ApiError} from "@/lib/api";
import type {Booking, PublicRescuer} from "@/lib/marketplace";
import {estimateFare, formatInr} from "@/lib/pricing";

export function BookingForm({rescuerId, distanceKm}: {rescuerId: string; distanceKm?: number}) {
  const router = useRouter();
  const idempotencyKey = useRef("");
  const [rescuer, setRescuer] = useState<PublicRescuer | null>(null);
  const [location, setLocation] = useState<DirectoryLocation>(EMPTY_DIRECTORY_LOCATION);
  const [latitude, setLatitude] = useState<number | undefined>();
  const [longitude, setLongitude] = useState<number | undefined>();
  const [accuracy, setAccuracy] = useState<number | undefined>();
  const [manualAddress, setManualAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [notes, setNotes] = useState("");
  const [injury, setInjury] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fare = estimateFare(distanceKm);

  useEffect(() => {
    api<PublicRescuer>(`/api/v1/rescuers/${encodeURIComponent(rescuerId)}`)
      .then(setRescuer)
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load the selected profile."));
  }, [rescuerId]);

  function locate() {
    if (!navigator.geolocation) {
      setMessage("GPS is unavailable. Manual address and directory selection remain usable.");
      return;
    }
    setMessage("Requesting location permission…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(Number(position.coords.latitude.toFixed(6)));
        setLongitude(Number(position.coords.longitude.toFixed(6)));
        setAccuracy(position.coords.accuracy);
        setMessage(`Captured with ±${Math.round(position.coords.accuracy)} m accuracy. Review the marker before continuing.`);
      },
      () => setMessage("Location permission was denied or timed out. Enter a manual address and select the LGD area."),
      {enableHighAccuracy: true, timeout: 12000, maximumAge: 30000},
    );
  }

  function review(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!location.state_code || !location.district_code) {
      setError("Select an imported LGD state and district.");
      return;
    }
    if (!manualAddress.trim() && (!Number.isFinite(latitude) || !Number.isFinite(longitude))) {
      setError("Enter a manual address or confirm coordinates.");
      return;
    }
    if (notes.trim().length < 10) {
      setError("Describe the situation in at least 10 characters.");
      return;
    }
    if (!confirmed) {
      setError("Confirm the demo and safety acknowledgement.");
      return;
    }
    setReviewing(true);
  }

  async function submit() {
    if (busy) return;
    if (!idempotencyKey.current) {
      idempotencyKey.current = crypto.randomUUID();
    }
    setBusy(true);
    setError("");
    try {
      const booking = await api<Booking>("/api/v1/bookings", {
        method: "POST",
        headers: {"Idempotency-Key": idempotencyKey.current},
        body: JSON.stringify({
          rescuer_id: rescuerId,
          state_code: location.state_code,
          district_code: location.district_code || undefined,
          subdistrict_code: location.subdistrict_code || undefined,
          village_code: location.village_code || undefined,
          manual_address: manualAddress.trim() || undefined,
          landmark: landmark.trim() || undefined,
          latitude,
          longitude,
          location_accuracy: accuracy,
          customer_notes: injury ? `[Injury reported — call 112 guidance shown] ${notes.trim()}` : notes.trim(),
          confirm_demo_and_safety: true,
        }),
      });
      router.push(`/bookings/${booking.id}?created=1`);
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401
        ? "Sign in as a citizen before submitting this demo request."
        : reason instanceof Error ? reason.message : "The demo request could not be created.");
    } finally {
      setBusy(false);
    }
  }

  if (!rescuer && !error) return <div className="card" role="status">Loading selected demo profile…</div>;
  if (!rescuer) return <div className="card border-red-200" role="alert">{error}</div>;

  if (reviewing) return <div className="space-y-6"><div className="rounded-2xl bg-danger p-5 text-sm font-bold text-white">DEMO BOOKING — this does not dispatch a real rescuer or replace emergency services.</div><section className="card"><p className="eyebrow">Final review</p><h2 className="mt-2 text-2xl font-black">Request to {rescuer.display_name}</h2><dl className="mt-6 grid gap-5 sm:grid-cols-2"><div><dt className="text-xs font-bold uppercase text-slate-500">Organization</dt><dd className="mt-1">{rescuer.organization}</dd></div><div><dt className="text-xs font-bold uppercase text-slate-500">Demo availability</dt><dd className="mt-1">{rescuer.availability}</dd></div><div><dt className="text-xs font-bold uppercase text-slate-500">LGD codes</dt><dd className="mt-1">{location.state_code} / {location.district_code}{location.village_code ? ` / ${location.village_code}` : ""}</dd></div><div><dt className="text-xs font-bold uppercase text-slate-500">Coordinates</dt><dd className="mt-1">{latitude === undefined ? "Manual location only" : `${latitude}, ${longitude}`}</dd></div><div className="sm:col-span-2"><dt className="text-xs font-bold uppercase text-slate-500">Location description</dt><dd className="mt-1">{manualAddress || "Coordinate location confirmed"}{landmark ? ` · ${landmark}` : ""}</dd></div><div className="sm:col-span-2"><dt className="text-xs font-bold uppercase text-slate-500">Situation</dt><dd className="mt-1 leading-6">{notes}</dd></div></dl><div className="mt-7 rounded-xl bg-mist p-4 text-sm"><strong>Charges are illustrative only.</strong> The estimated fare ({formatInr(fare.total)}) is a demo figure; this booking stores a ₹0.00 financial snapshot and collects nothing. Settle it as a simulated cash or online record after completion.</div><div className="mt-7 flex flex-wrap gap-3"><Button type="button" className="border border-slate-300 bg-white text-slate-700" onClick={() => setReviewing(false)}>Edit details</Button><Button type="button" disabled={busy} onClick={() => void submit()}>{busy ? "Submitting once…" : "Submit simulated request"}</Button></div>{error && <p className="mt-4 text-sm font-semibold text-danger" role="alert">{error}</p>}</section></div>;

  return <form className="space-y-6" onSubmit={review}>
    <div>
      <p className="eyebrow">Step 2</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight">Book {rescuer.display_name}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
        Tell us what you see and confirm the price. The amount is fixed before you send the request.
      </p>
    </div>

    {injury && <div className="rounded-2xl border-2 border-danger bg-red-50 p-5" role="alert">
      <div className="flex items-center gap-2"><AlertTriangle className="text-danger" size={20}/><h2 className="text-lg font-black text-danger">Call 112 and get medical care now</h2></div>
      <p className="mt-2 text-sm leading-6 text-red-950">Sending this request is not a substitute for emergency medical help. Do not wait for this app.</p>
    </div>}

    <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-4">
        <section className="card space-y-4">
          <h2 className="text-lg font-black text-forest">Where is the snake?</h2>
          <LocationSelector value={location} onChange={setLocation} required/>
          <label className="block"><span className="label">Describe the spot</span>
            <textarea className="field min-h-24" maxLength={500} value={manualAddress} onChange={(event) => setManualAddress(event.target.value)} placeholder="Building, street or how to reach you. Do not approach the snake."/>
          </label>
          <label className="block"><span className="label">Landmark (optional)</span>
            <input className="field" maxLength={200} value={landmark} onChange={(event) => setLandmark(event.target.value)}/>
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label><span className="label">Latitude</span><input className="field" type="number" step="any" min={-90} max={90} value={latitude ?? ""} onChange={(event) => setLatitude(event.target.value ? Number(event.target.value) : undefined)}/></label>
            <label><span className="label">Longitude</span><input className="field" type="number" step="any" min={-180} max={180} value={longitude ?? ""} onChange={(event) => setLongitude(event.target.value ? Number(event.target.value) : undefined)}/></label>
            <div className="flex items-end"><Button className="w-full" type="button" onClick={locate}><LocateFixed size={16}/>Use my location</Button></div>
          </div>
          {message && <p className="text-xs text-slate-600" role="status">{message}</p>}
          <LocationMap latitude={latitude} longitude={longitude} accuracy={accuracy} onChange={(lat, lng) => {setLatitude(lat); setLongitude(lng);}}/>
        </section>

        <section className="card space-y-4">
          <label className="block"><span className="label">What can you see?</span>
            <textarea className="field min-h-28" required minLength={10} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Describe it from a safe distance. Never approach, handle or photograph the snake."/>
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5">
            <input className="mt-0.5 h-4 w-4" type="checkbox" checked={injury} onChange={(event) => setInjury(event.target.checked)}/>
            <span className="text-sm"><strong className="block">Is anyone bitten or injured?</strong>
              <span className="mt-0.5 block text-xs text-slate-600">This shows medical guidance. It does not trigger any dispatch.</span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input className="mt-0.5 h-4 w-4" type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)}/>
            <span className="text-xs leading-5 text-slate-600">I understand this is a demo booking: no real catcher is dispatched, nothing is charged, and it is not a substitute for 112.</span>
          </label>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24">
        <section className="card bg-mist">
          <h2 className="text-base font-black text-forest">Price</h2>
          <div className="mt-3">
            <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2 text-sm"><span className="text-slate-500">Base callout</span><b>{formatInr(fare.baseFare)}</b></div>
            <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2 text-sm"><span className="text-slate-500">Travel{fare.distanceKm != null ? ` (~${fare.distanceKm} km)` : ""}</span><b>{fare.travelFare != null ? formatInr(fare.travelFare) : "by distance"}</b></div>
            <div className="flex items-center justify-between py-2.5 text-base font-black text-forest"><span>Total</span><span>{formatInr(fare.total)}{fare.travelFare == null ? "+" : ""}</span></div>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">Demo estimate only — nothing is charged.</p>
          <Button type="submit" className="mt-4 w-full">Review request</Button>
          {error && <p className="mt-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
        </section>
        <section className="card">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Catcher</p>
          <h3 className="mt-1 text-base font-black">{rescuer.display_name}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{rescuer.organization}</p>
          <p className="mt-2 text-xs leading-5 text-slate-500">{rescuer.service_area}</p>
        </section>
      </aside>
    </div>
  </form>;
}
