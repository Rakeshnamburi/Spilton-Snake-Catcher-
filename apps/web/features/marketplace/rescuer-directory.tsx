"use client";

import Link from "next/link";
import {FormEvent, useState} from "react";
import {List, LocateFixed, Map as MapIcon, Search, ShieldCheck} from "lucide-react";
import {LocationMap} from "@/components/location-map";
import {Button} from "@/components/ui/button";
import {LocationSelector, EMPTY_DIRECTORY_LOCATION, type DirectoryLocation} from "@/features/marketplace/location-selector";
import {api, ApiError} from "@/lib/api";
import {humanize, type MarketplacePage, type PublicRescuer} from "@/lib/marketplace";
import {estimateFare, formatInr} from "@/lib/pricing";

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "SP";
}

function coverageBadge(scope: string | null | undefined) {
  if (scope === "MANDAL") return <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-900">Serves your mandal</span>;
  if (scope === "DISTRICT") return <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-900">Same district</span>;
  if (scope === "STATE") return <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-600">Same state</span>;
  return null;
}

export function RescuerDirectory() {
  const [location, setLocation] = useState<DirectoryLocation>(EMPTY_DIRECTORY_LOCATION);
  const [latitude, setLatitude] = useState<number | undefined>();
  const [longitude, setLongitude] = useState<number | undefined>();
  const [accuracy, setAccuracy] = useState<number | undefined>();
  const [radius, setRadius] = useState(25);
  const [experience, setExperience] = useState(0);
  const [language, setLanguage] = useState("");
  const [mode, setMode] = useState<"list" | "map">("list");
  const [result, setResult] = useState<MarketplacePage<PublicRescuer> | null>(null);
  const [loading, setLoading] = useState(false);
  const [gpsState, setGpsState] = useState("");
  const [error, setError] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  function locate() {
    if (!navigator.geolocation) {
      setGpsState("Location is unavailable in this browser. Use the directory or type coordinates.");
      return;
    }
    setGpsState("Asking for location permission…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(Number(position.coords.latitude.toFixed(6)));
        setLongitude(Number(position.coords.longitude.toFixed(6)));
        setAccuracy(position.coords.accuracy);
        setGpsState(`Location captured (±${Math.round(position.coords.accuracy)} m). Please check it.`);
      },
      (reason) => setGpsState(reason.code === reason.PERMISSION_DENIED
        ? "Permission denied. You can still search by district or type coordinates."
        : "Location could not be captured. Try again or search by district."),
      {enableHighAccuracy: true, timeout: 12000, maximumAge: 30000},
    );
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const query = new URLSearchParams({radius_km: String(radius), min_experience: String(experience)});
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      query.set("latitude", String(latitude));
      query.set("longitude", String(longitude));
    }
    if (location.state_code) query.set("state_code", location.state_code);
    if (location.district_code) query.set("district_code", location.district_code);
    if (location.subdistrict_code) query.set("subdistrict_code", location.subdistrict_code);
    if (language.trim()) query.set("language", language.trim());
    try {
      setResult(await api<MarketplacePage<PublicRescuer>>(`/api/v1/rescuers/nearby?${query}`));
    } catch (reason) {
      setResult(null);
      setError(reason instanceof ApiError ? reason.message : "Could not search the directory.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="space-y-7">
    <div>
      <p className="eyebrow">Step 1</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Where are you?</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
        Type the name you know — village, town, mandal or district — or pick step by step.
      </p>
    </div>

    <form className="card space-y-5" onSubmit={search}>
      <LocationSelector value={location} onChange={setLocation}/>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={loading || (!location.state_code && !Number.isFinite(latitude))}>
          <Search size={16}/>{loading ? "Searching…" : "Search catchers"}
        </Button>
        <Button type="button" className="bg-white text-forest ring-1 ring-slate-200" onClick={locate}>
          <LocateFixed size={16}/>Use my location
        </Button>
        <button type="button" className="text-xs font-bold text-slate-500 underline" onClick={() => setShowFilters((value) => !value)}>
          {showFilters ? "Hide filters" : "More filters"}
        </button>
      </div>

      {gpsState && <p className="text-xs text-slate-600" role="status">{gpsState}</p>}

      {showFilters && <div className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-3">
        <label><span className="label">Maximum distance</span><select className="field" value={radius} onChange={(event) => setRadius(Number(event.target.value))}><option value={10}>10 km</option><option value={25}>25 km</option><option value={50}>50 km</option><option value={100}>100 km</option></select></label>
        <label><span className="label">Minimum experience</span><select className="field" value={experience} onChange={(event) => setExperience(Number(event.target.value))}><option value={0}>Any</option><option value={2}>2+ years</option><option value={5}>5+ years</option><option value={10}>10+ years</option></select></label>
        <label><span className="label">Language</span><input className="field" maxLength={60} placeholder="e.g. Telugu" value={language} onChange={(event) => setLanguage(event.target.value)}/></label>
        <label><span className="label">Latitude (optional)</span><input className="field" type="number" min={-90} max={90} step="any" value={latitude ?? ""} onChange={(event) => setLatitude(event.target.value ? Number(event.target.value) : undefined)}/></label>
        <label><span className="label">Longitude (optional)</span><input className="field" type="number" min={-180} max={180} step="any" value={longitude ?? ""} onChange={(event) => setLongitude(event.target.value ? Number(event.target.value) : undefined)}/></label>
      </div>}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
    </form>

    {result && <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-black">{result.total} catcher{result.total === 1 ? "" : "s"} available</h2>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button className={`rounded-lg px-3.5 py-2 text-xs font-bold ${mode === "list" ? "bg-forest text-white" : "text-slate-600"}`} onClick={() => setMode("list")} type="button"><List className="mr-1.5 inline" size={14}/>List</button>
          <button className={`rounded-lg px-3.5 py-2 text-xs font-bold ${mode === "map" ? "bg-forest text-white" : "text-slate-600"}`} onClick={() => setMode("map")} type="button"><MapIcon className="mr-1.5 inline" size={14}/>Map</button>
        </div>
      </div>

      {mode === "map" && <div className="space-y-2"><LocationMap latitude={latitude} longitude={longitude} accuracy={accuracy} onChange={(lat, lng) => {setLatitude(lat); setLongitude(lng);}}/><p className="text-xs text-slate-500">This shows your search point only. Catcher home coordinates stay private.</p></div>}

      {!result.items.length ? <div className="card text-center">
        <h3 className="text-xl font-black">No catcher is available for this area yet</h3>
        <p className="mt-2 text-sm leading-6 text-slate-600">No profile passed the verification, availability, coverage and distance checks.</p>
        <p className="mt-2 text-sm leading-6 text-slate-600">If you picked a district created after 2022 — NTR, Tirupati or Palnadu in Andhra Pradesh, for example — the open location directory has no mandals or villages for it yet. Search a village name above, or choose a neighbouring district.</p>
        <Link className="mt-4 inline-flex rounded-xl bg-danger px-5 py-3 text-sm font-bold text-white" href="/emergency">Emergency contacts</Link>
      </div> : <div className="space-y-3">{result.items.map((rescuer) => {
        const fare = estimateFare(rescuer.distance_km);
        return <article key={rescuer.id} className="flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-sm font-black text-forest">{initials(rescuer.display_name)}</div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-black">{rescuer.display_name}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {rescuer.organization} · {humanize(rescuer.availability)} · {rescuer.languages.join(", ")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {coverageBadge(rescuer.coverage_scope)}
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-600">
                <ShieldCheck size={11}/>Verified
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">{rescuer.service_area}</p>
          </div>
          <div className="text-right">
            <div className="text-lg font-black leading-none text-forest">{formatInr(fare.total)}</div>
            <div className="mt-1 text-[11px] text-slate-500">
              {rescuer.distance_km != null ? `${rescuer.distance_km} km` : "directory match"}
              {rescuer.eta_minutes != null ? ` · ~${rescuer.eta_minutes} min` : ""}
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Link className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-forest hover:bg-mist" href={`/rescuers/${rescuer.id}`}>Profile</Link>
            <Link className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white hover:bg-forest/90" href={`/book/${rescuer.id}${rescuer.distance_km != null ? `?distance=${rescuer.distance_km}` : ""}`}>Book</Link>
          </div>
        </article>;
      })}</div>}

      <p className="text-xs leading-5 text-slate-500">
        Fare = ₹300 base + ₹25 per km. Demo estimate — nothing is charged. These are fictional demo profiles and no real rescuer is dispatched.
      </p>
    </section>}
  </div>;
}
