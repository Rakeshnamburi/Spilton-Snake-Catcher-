import {Dashboard} from "@/features/admin/dashboard";
export default function Admin(){return <><section className="pt-10"><div className="container-page"><p className="eyebrow">Owner console</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Administration overview</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Operational metrics from the protected API. Citizen contact details and precise locations are not included.</p></div></section><section className="bg-mist py-8"><div className="container-page"><Dashboard/></div></section></>}

