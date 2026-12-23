import Link from "next/link";
import {ArrowRight, BellRing, Lock, MapPin, ShieldCheck} from "lucide-react";

const safety = [
  {n: "1", title: "Stay back", text: "Do not touch, trap or try to identify the snake."},
  {n: "2", title: "Share your location", text: "District and mandal are enough to find a catcher."},
  {n: "3", title: "Keep your number private", text: "Chat in the app. Calls go through a masked line."},
];

const fares = [
  {label: "Base callout", value: "₹300"},
  {label: "Per kilometre", value: "₹25"},
  {label: "Shown before you confirm", value: "Yes"},
];

export default function Home() {
  return <>
    <section className="py-14 sm:py-20">
      <div className="container-page">
        <p className="eyebrow">Verified local catchers</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl">
          A snake in the house?<br />Get a catcher to your door.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
          Tell us where you are. We show catchers who cover your mandal, what they charge,
          and how soon they can reach you.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/rescuers" className="rounded-xl bg-forest px-6 py-3.5 text-sm font-bold text-white hover:bg-forest/90">
            Book a snake catcher
          </Link>
          <Link href="/safety" className="rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-forest hover:bg-mist">
            What should I do now?
          </Link>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {safety.map((item) => (
            <article key={item.n} className="rounded-2xl border border-slate-200 bg-mist p-5">
              <h2 className="text-sm font-bold text-slate-700">{item.n} · {item.title}</h2>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">{item.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-black text-forest">What you pay</h2>
            <dl className="mt-3">
              {fares.map((row) => (
                <div key={row.label} className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm last:border-0">
                  <dt className="text-slate-500">{row.label}</dt>
                  <dd className="font-bold">{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-slate-500">In this demo nothing is charged.</p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-black text-forest">Why people trust it</h2>
            <ul className="mt-3 space-y-3 text-sm leading-6 text-slate-600">
              <li className="flex gap-3"><ShieldCheck className="mt-0.5 shrink-0 text-emerald" size={18}/>Every catcher is reviewed by the owner before they can accept work.</li>
              <li className="flex gap-3"><Lock className="mt-0.5 shrink-0 text-emerald" size={18}/>Your number stays hidden; calls go through a masked line that unlocks on arrival.</li>
              <li className="flex gap-3"><MapPin className="mt-0.5 shrink-0 text-emerald" size={18}/>State → district → mandal → village, from the national LGD directory.</li>
              <li className="flex gap-3"><BellRing className="mt-0.5 shrink-0 text-emerald" size={18}/>Updates when the catcher accepts, arrives and completes.</li>
            </ul>
            <Link href="/rescuers" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-forest">
              Find a catcher <ArrowRight size={16}/>
            </Link>
          </article>
        </div>

        <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="text-sm font-bold text-danger">Suspected snakebite? Call 112 now and go to a hospital.</p>
          <p className="mt-1 text-sm leading-6 text-red-900/80">
            Do not wait for a catcher, and never cut, suck or tie a tourniquet.
          </p>
          <Link href="/emergency" className="mt-3 inline-block text-sm font-bold text-danger underline">Emergency information</Link>
        </div>
      </div>
    </section>
  </>;
}
