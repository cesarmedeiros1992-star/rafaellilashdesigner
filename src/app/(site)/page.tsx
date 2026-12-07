import Link from "next/link";
import { MapPin, Star, Crown, ShieldCheck, CalendarDays } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getLocations, getPlans, getServices, getSettings, publicAssetUrl } from "@/lib/data";
import { ButtonLink, buttonClass } from "@/components/ui/kit";
import { PlanCard } from "@/components/site/plan-card";
import { ServiceCard } from "@/components/site/service-card";

export default async function Home() {
  const supabase = await createClient();
  const [s, services, plans, locations, { data: gallery }, { data: reviews }] = await Promise.all([
    getSettings(),
    getServices(),
    getPlans(),
    getLocations(),
    supabase.from("gallery_items").select("id, public_path, caption").eq("published", true).order("sort_order").limit(8),
    supabase.from("reviews").select("id, author_name, rating, body").eq("published", true).order("created_at", { ascending: false }).limit(6),
  ]);
  const featured = services.filter((x) => x.kind === "application").slice(0, 3);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-nude to-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-14 pt-10 md:grid-cols-2 md:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">Lash Designer · Curitiba e Fazenda Rio Grande</p>
            <h1 className="mt-3 text-5xl font-semibold leading-[1.05] text-ink sm:text-6xl">
              Cílios que realçam a sua beleza natural
            </h1>
            <p className="mt-4 max-w-md text-lg text-ink/70">{s.tagline}. Técnica, cuidado e um olhar que dura.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/agendar" size="lg">
                <CalendarDays className="size-5" /> Agendar agora
              </ButtonLink>
              <ButtonLink href="/clube" variant="secondary" size="lg">
                <Crown className="size-5 text-gold" /> Clube de Assinatura
              </ButtonLink>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm text-ink/60">
              <ShieldCheck className="size-4 text-brand" /> Ficha de saúde e materiais hipoalergênicos
            </p>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-sm">
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#e9cfc6] via-nude to-[#f6ece7]" />
            <div className="absolute inset-6 rounded-full border border-gold/50" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicAssetUrl(s.logo_path) ?? "/icons/icon.svg"} alt="" className="absolute inset-16 rounded-full" />
          </div>
        </div>
      </section>

      {/* Serviços */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Serviços</p>
            <h2 className="text-4xl font-semibold">Técnicas para cada olhar</h2>
          </div>
          <Link href="/servicos" className="shrink-0 text-sm font-medium text-brand underline-offset-4 hover:underline">Ver todos</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((sv) => <ServiceCard key={sv.id} s={sv} />)}
        </div>
      </section>

      {/* Clube */}
      <section id="clube" className="bg-ink py-16 text-cream">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold"><Crown className="size-4" /> Clube de Assinatura</p>
            <h2 className="mt-2 text-4xl font-semibold sm:text-5xl">Extensão de cílios por assinatura</h2>
            <p className="mt-3 text-cream/75">Pague uma mensalidade e tenha suas manutenções garantidas todo mês, sem sinal e com prioridade na agenda.</p>
          </div>
          <div className="mt-10 grid gap-6 text-ink md:grid-cols-3">
            {plans.map((p) => <PlanCard key={p.id} plan={p} whatsapp={s.whatsapp} />)}
          </div>
          <p className="mt-6 text-center text-sm text-cream/60">
            <Link href="/clube" className="underline underline-offset-4">Como funciona o clube e regras</Link>
          </p>
        </div>
      </section>

      {/* Galeria */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Antes e depois</p>
        <h2 className="text-4xl font-semibold">Trabalhos recentes</h2>
        {gallery && gallery.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {gallery.map((g) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={g.id} src={publicAssetUrl(g.public_path)!} alt={g.caption ?? "Resultado de extensão de cílios"} loading="lazy"
                   className="aspect-square w-full rounded-2xl object-cover" />
            ))}
          </div>
        ) : (
          <a href={`https://instagram.com/${s.instagram}`} target="_blank" rel="noopener"
             className="mt-6 flex aspect-[3/1] items-center justify-center rounded-2xl border border-dashed border-nude-dark bg-nude/40 text-center text-ink/70">
            Veja os resultados no Instagram <strong className="ml-1">@{s.instagram}</strong>
          </a>
        )}
      </section>

      {/* Avaliações */}
      {reviews && reviews.length > 0 && (
        <section className="bg-nude/50 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-4xl font-semibold">Quem vem, volta</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {reviews.map((r) => (
                <figure key={r.id} className="rounded-2xl bg-white p-6 shadow-sm">
                  <div className="flex gap-0.5 text-gold" aria-label={`${r.rating} de 5 estrelas`}>
                    {Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="size-4 fill-current" />)}
                  </div>
                  <blockquote className="mt-3 text-ink/80">“{r.body}”</blockquote>
                  <figcaption className="mt-3 text-sm font-medium">{r.author_name}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Locais */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-4xl font-semibold">Dois endereços para você</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {locations.map((l) => (
            <div key={l.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-nude-dark/70 bg-white p-6">
              <div className="flex gap-3">
                <MapPin className="size-6 shrink-0 text-brand" />
                <div>
                  <h3 className="text-2xl font-semibold">{l.neighborhood}</h3>
                  <p className="text-ink/70">{l.city} - {l.state}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={l.maps_url ?? "#"} target="_blank" rel="noopener" className={buttonClass("secondary", "md")}>Abrir no Google Maps</a>
                <ButtonLink href={`/agendar?local=${l.id}`}>Agendar aqui</ButtonLink>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
