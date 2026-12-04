import React from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Bot, CarFront, FileCheck2, ShieldCheck, Wrench } from 'lucide-react';

const audiences = [
  { icon: CarFront, title: 'Para propietarios', text: 'Centralizá servicios, lecturas y documentos de los vehículos que administrás.', action: 'Organizá tu garaje', image: '/images/hero/owners-card.jpg', imageAlt: 'Propietario consulta en su teléfono el historial y los servicios de su vehículo', to: '/register?role=OWNER' },
  { icon: Wrench, title: 'Para talleres', text: 'Mantené las órdenes y evidencias de trabajo listas para consultar con contexto.', action: 'Registrá tu taller', image: '/images/hero/workshops-card.jpg', imageAlt: 'Un mecánico y su cliente revisan juntos información en una tablet', to: '/register?role=WORKSHOP_ADMIN' },
  { icon: ShieldCheck, title: 'Para compradores', text: 'Consultá sólo las secciones que el propietario decidió compartir en su pasaporte.', action: 'Revisá con contexto', image: '/images/hero/buyers-card.jpg', imageAlt: 'Un comprador consulta ENGRAIN en un teléfono junto al vehículo', to: '/#pasaporte' },
] as const;

const workflow = [
  [CarFront, 'Registrá tu vehículo', 'Sumá los datos que querés gestionar, con foto privada opcional.', '/images/hero/workflow-register-vehicle.png', 'Formulario ENGRAIN para registrar un vehículo'],
  [Wrench, 'Documentá cada intervención', 'Los mantenimientos, diagnósticos y evidencias quedan vinculados al historial.', '/images/hero/workflow-document-service.png', 'Historial ENGRAIN con intervenciones de mantenimiento documentadas'],
  [ShieldCheck, 'Compartí lo autorizado', 'Creá un pasaporte con enlaces controlados, vigencia y revocación.', '/images/hero/workflow-share-authorized.png', 'Pasaporte ENGRAIN con permisos para compartir información autorizada'],
] as const;

export const LandingPage: React.FC = () => (
  <div className="bg-carbon text-ink">
    <section className="relative isolate overflow-hidden bg-surface-sidebar">
      <img src="/assets/hero-car.webp" alt="Vehículo en carretera" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-75" />
      <div className="landing-hero-overlay absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(32,40,48,.96)_0%,rgba(32,40,48,.82)_48%,rgba(32,40,48,.35)_100%)]" />
      <div className="mx-auto grid min-h-[640px] max-w-7xl items-end gap-12 px-6 py-20 sm:items-center lg:grid-cols-[1.12fr_.88fr] lg:px-10">
        <div className="max-w-2xl py-10">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-[.16em] text-primary-200 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Gestión vehicular con contexto
          </p>
          <h1 className="max-w-xl font-display text-5xl font-extrabold leading-[1.04] tracking-tight text-white sm:text-6xl lg:text-7xl">La historia de tu vehículo, bien organizada.</h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-white/75">ENGRAIN reúne mantenimientos, diagnósticos y evidencia autorizada para que cada decisión parta de información clara.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/register" className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-lg shadow-black/20 transition-colors hover:bg-primary-600">Crear mi espacio</Link>
            <Link to="/login" className="inline-flex min-h-12 items-center rounded-xl border border-white/25 bg-white/5 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10">Ver la plataforma</Link>
          </div>
        </div>
        <aside className="landing-hero-card hidden rounded-2xl border border-white/15 bg-[#202830]/80 p-5 shadow-automotive-lg backdrop-blur-md lg:block">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div><p className="text-xs font-bold uppercase tracking-[.14em] text-primary-200">Expediente activo</p><p className="mt-1 text-lg font-bold text-white">Tu operación, en orden</p></div>
            <ShieldCheck className="h-5 w-5 text-accent" aria-label="Gestión confiable" />
          </div>
          <div className="mt-4 space-y-3">
            {['Historial consultable', 'Evidencia privada y autorizada', 'Pasaporte compartible'].map((item) => <div key={item} className="flex items-center gap-3 rounded-xl bg-white/[.07] px-3 py-3 text-sm font-medium text-white/85"><BadgeCheck className="h-4 w-4 text-primary-200" />{item}</div>)}
          </div>
        </aside>
      </div>
    </section>

    <section id="para-talleres" className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
      <div className="grid gap-8 lg:grid-cols-[.88fr_1.12fr] lg:items-end">
        <div><p className="eyebrow">Una plataforma, tres perspectivas</p><h2 className="section-title mt-4">Información útil para cada persona involucrada.</h2></div>
        <p className="max-w-2xl text-base leading-7 text-muted">El mismo vehículo se entiende mejor cuando propietario, taller y comprador pueden consultar lo pertinente, sin confundir el registro disponible con una certificación mecánica.</p>
      </div>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {audiences.map(({ icon: Icon, title, text, action, image, imageAlt, to }) => <article key={title} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-automotive transition-transform duration-200 hover:-translate-y-1"><div className="aspect-[16/10] overflow-hidden bg-carbon-100"><img src={image} alt={imageAlt} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /></div><div className="p-6"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600"><Icon size={21} /></div><h3 className="mt-5 text-lg font-extrabold text-ink">{title}</h3><p className="mt-3 text-sm leading-6 text-muted">{text}</p><Link to={to} className="mt-6 inline-flex text-sm font-bold text-primary-700 hover:text-primary-800">{action}<span aria-hidden="true" className="ml-1">→</span></Link></div></article>)}
      </div>
    </section>

    <section id="como-funciona" className="border-y border-line bg-white px-6 py-20 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl"><p className="eyebrow">Un flujo claro</p><h2 className="section-title mt-4">De un dato aislado a una historia que se puede entender.</h2></div>
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {workflow.map(([Icon, title, text, image, imageAlt], index) => <article key={title} className="overflow-hidden rounded-2xl border border-line bg-carbon-800"><div className="aspect-[16/9] overflow-hidden bg-carbon-100"><img src={image} alt={imageAlt} loading="lazy" decoding="async" className="h-full w-full object-cover" /></div><div className="relative p-6"><span className="absolute right-6 top-5 text-sm font-extrabold text-primary-600">0{index + 1}</span><Icon className="h-5 w-5 text-primary-600" aria-label={title} /><h3 className="mt-8 text-lg font-extrabold text-ink">{title}</h3><p className="mt-3 max-w-sm text-sm leading-6 text-muted">{text}</p></div></article>)}
        </div>
      </div>
    </section>

    <section id="pasaporte" className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-2 lg:items-center lg:px-10">
      <div className="overflow-hidden rounded-3xl bg-surface-sidebar shadow-automotive-lg"><img src="/images/hero/digital-vehicle-passport-privacy.png" alt="Pasaporte digital ENGRAIN con acceso controlado, enlace revocable y datos personales protegidos" loading="lazy" decoding="async" className="h-[350px] w-full object-cover opacity-95" /></div>
      <div><p className="eyebrow">Pasaporte digital</p><h2 className="section-title mt-4">Compartí un resumen, no tu vida privada.</h2><p className="mt-6 max-w-lg text-base leading-7 text-muted">Elegí qué secciones mostrar mediante un enlace que podés revocar. El pasaporte presenta el historial autorizado y señala sus límites de cobertura.</p><div className="mt-8 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-line bg-white p-4"><FileCheck2 className="h-5 w-5 text-primary-600" /><p className="mt-3 text-sm font-bold">Documentación ordenada</p><p className="mt-1 text-xs leading-5 text-muted">Registros y evidencias según permisos.</p></div><div className="rounded-xl border border-line bg-white p-4"><ShieldCheck className="h-5 w-5 text-primary-600" /><p className="mt-3 text-sm font-bold">Control de acceso</p><p className="mt-1 text-xs leading-5 text-muted">Vigencia y revocación desde el portal.</p></div></div><Link to="/login" className="mt-8 inline-flex min-h-11 items-center rounded-xl border border-primary-300 bg-primary-50 px-4 text-sm font-bold text-primary-700 hover:bg-primary-100">Conocer el pasaporte</Link></div>
    </section>

    <section className="bg-primary-50 px-6 py-20 lg:px-10">
      <div className="mx-auto grid max-w-7xl gap-8 rounded-3xl border border-primary-100 bg-white p-7 shadow-automotive lg:grid-cols-[1fr_.75fr] lg:p-10">
        <div><p className="eyebrow">Asistente ENGRAIN</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Una ayuda integrada para entender mejor cada registro.</h2><p className="mt-5 max-w-xl text-base leading-7 text-muted">El asistente organiza el contexto técnico disponible para priorizar una revisión humana. No certifica reparaciones ni sustituye el diagnóstico de un profesional.</p><Link to="/login" className="mt-7 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-600">Entrar al asistente</Link></div>
        <div className="rounded-2xl bg-surface-sidebar p-6 text-white"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10"><Bot className="h-5 w-5 text-accent" /></div><div><p className="text-sm font-bold">Contexto técnico disponible</p><p className="mt-0.5 text-xs text-white/60">Preparado para revisión humana</p></div></div><div className="mt-7 space-y-3">{['Registros relacionados', 'Alertas que requieren atención', 'Próximo paso sugerido'].map((label) => <div key={label} className="rounded-xl border border-white/10 bg-white/[.06] px-4 py-3 text-sm text-white/80">{label}</div>)}</div></div>
      </div>
    </section>

    <section className="bg-surface-sidebar px-6 py-20 text-center lg:px-10"><p className="mx-auto max-w-2xl text-sm font-bold uppercase tracking-[.16em] text-primary-200">Una operación más clara empieza con un mejor registro</p><h2 className="mx-auto mt-4 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl">Dale continuidad a la historia de cada vehículo.</h2><Link to="/register" className="mt-8 inline-flex min-h-12 items-center rounded-xl bg-primary px-5 text-sm font-bold text-white hover:bg-primary-600">Comenzar con ENGRAIN</Link></section>
  </div>
);
