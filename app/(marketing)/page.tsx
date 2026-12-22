import Image from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { MukuruMap, MapCredit, BUILDINGS, NEAR_RIVER } from "@/components/map/mukuru-map";
import { RiverReach } from "@/components/map/river-reach";
import { RainChart } from "@/components/marketing/rain-chart";
import { RuleTester } from "@/components/marketing/rule-tester";
import { buttonClass } from "@/components/ui/button";
import { getSortedBlogPosts } from "@/lib/content/blog";
import { getMukuruRain, type Rain } from "@/lib/data/rain";

export const revalidate = 900;

const REACH: [number, number, number, number] = [420, 330, 1000, 640];

const SOURCES = [
  { logo: "/logos/open-meteo.png", name: "Open-Meteo", does: "Recent and forecast rain, hour by hour, for the spot reported." },
  { logo: "/logos/esri.png", name: "Esri ArcGIS", does: "Whether that spot is on mapped flood-risk ground." },
  { logo: "/logos/anthropic-claude.svg", name: "Claude", does: "Reads the message in Kiswahili, Sheng or English. It never decides the verdict." },
  { logo: "/logos/voyage-ai.svg", name: "Voyage AI", does: "Compares the message with rumours already proved false." },
  { logo: "/logos/whatsapp.svg", name: "WhatsApp", does: "Carries reports in and answers back out." },
  { logo: "/logos/africas-talking.png", name: "Africa's Talking", does: "Does the same by SMS, for phones without data." },
];

export default async function HomePage() {
  preload("/geo/roofs.webp", { as: "image", fetchPriority: "high" });
  const rain = await getMukuruRain();
  const posts = getSortedBlogPosts().slice(0, 3);

  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-brand-950 text-cream lg:min-h-[min(48rem,calc(100svh-6.5rem))]">
        <div className="wrap relative z-10 pt-12 pb-10 sm:pt-20 lg:pt-24 lg:pb-44">
          <h1 className="display max-w-[11.5em] text-[2.9rem] leading-[0.98] sm:text-7xl lg:text-[5.6rem]">Flood warnings people can trust.</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-cream sm:text-xl">
            Send what you see, or a message you doubt. It is checked against rain, risk maps and people on the ground in Mukuru.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/report" className={buttonClass("primary", "lg", "bg-cream text-brand-950 hover:bg-white")}>Report a flood or rumour</Link>
            <Link href="/alerts" className={buttonClass("outline", "lg", "border-cream/50 bg-brand-950/60 text-cream hover:border-cream")}>See alerts</Link>
          </div>
        </div>
        <div className="relative h-80 sm:h-[26rem] lg:absolute lg:inset-0 lg:-z-10 lg:h-auto">
          <MukuruMap animate wards view="330 215 1080 690" label={`Map of ${BUILDINGS.toLocaleString("en-KE")} buildings in and around Mukuru, with the Ngong River running through them`} />
          <div aria-hidden className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-brand-950 to-transparent lg:inset-0 lg:h-auto lg:bg-linear-to-r lg:from-brand-950 lg:from-22% lg:via-brand-950/70 lg:via-48% lg:to-transparent lg:to-78%" />
        </div>
        <RainStrip rain={rain} />
      </section>

      <section id="river" className="wrap py-20 sm:py-28">
        <h2 className="display max-w-3xl text-4xl leading-[1.05] sm:text-6xl">How close is the river?</h2>
        <p className="mt-5 mb-12 max-w-2xl text-lg leading-relaxed text-foreground/80">
          Every shape on this map is a real building in or next to Mukuru. Move the slider to see which ones stand closest to the Ngong River.
        </p>
        <RiverReach view={REACH} counts={NEAR_RIVER} map={<MukuruMap tone="light" wards view={REACH.join(" ")} label="Map of buildings around the Ngong River in Mukuru" />} />
        <MapCredit className="mt-3 text-foreground/70 lg:text-right" />
      </section>

      <section id="rain" className="border-t border-foreground/15 bg-surface">
        <div className="wrap py-20 sm:py-24">
          <h2 className="display max-w-3xl text-4xl leading-[1.05] sm:text-5xl">{rainHeadline(rain)}</h2>
          {rain ? (
            <>
              <p className="mt-4 mb-8 max-w-2xl text-lg leading-relaxed text-foreground/80">
                This is the reading every report is checked against. We have no live river gauge to read, so we do not show a river level.
              </p>
              <RainChart rain={rain} />
              <p className="mt-4 text-sm text-foreground/70">
                Weather model data from <a className="underline underline-offset-2" href="https://open-meteo.com/" rel="noopener">Open-Meteo</a>, updated {rain.asOf.slice(11, 16)} Nairobi time.
              </p>
            </>
          ) : (
            <p className="mt-4 max-w-2xl text-lg text-foreground/80">The weather service is not answering. We would rather show nothing than guess.</p>
          )}
        </div>
      </section>

      <section id="rules" className="wrap py-20 sm:py-28">
        <h2 className="display max-w-3xl text-4xl leading-[1.05] sm:text-6xl">Try to fool it.</h2>
        <p className="mt-5 mb-12 max-w-2xl text-lg leading-relaxed text-foreground/80">
          These are the actual rules that decide every verdict, running here on your screen. Change the evidence and see what they say. Notice that a message does not become true because many people send it.
        </p>
        <RuleTester />
      </section>

      <section className="border-t border-foreground/15 bg-surface-muted">
        <div className="wrap grid gap-12 py-20 sm:py-24 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
          <div>
            <h2 className="display text-4xl leading-[1.05] sm:text-5xl">What each report is checked with</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-foreground/80">If a source is down, it counts as unknown. It never counts as good news.</p>
          </div>
          <dl className="border-t border-foreground/25">
            {SOURCES.map((s) => (
              <div key={s.name} className="grid grid-cols-[3rem_1fr] items-start gap-x-5 border-b border-foreground/15 py-5 sm:grid-cols-[3rem_10rem_1fr]">
                <span className="row-span-2 flex size-12 items-center justify-center rounded-md bg-surface p-2 sm:row-span-1"><Image src={s.logo} alt="" width={36} height={36} unoptimized loading="eager" className="max-h-full w-auto object-contain" /></span>
                <dt className="text-lg font-semibold sm:py-2.5">{s.name}</dt>
                <dd className="text-base leading-relaxed text-foreground/80 sm:py-2.5">{s.does}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap py-20 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="display text-4xl sm:text-5xl">Field notes</h2>
          <Link href="/blog" className="text-link flex min-h-11 items-center text-base">All field notes</Link>
        </div>
        <ul className="mt-8 grid border-t border-foreground/25 md:grid-cols-3 md:divide-x md:divide-foreground/15">
          {posts.map((p) => (
            <li key={p.slug} className="border-b border-foreground/15 md:border-0 md:px-7 md:first:pl-0 md:last:pr-0">
              <Link href={`/blog/${p.slug}`} className="group block py-6">
                <h3 className="text-xl leading-snug font-semibold group-hover:underline">{p.title}</h3>
                <p className="mt-3 text-base leading-relaxed text-foreground/75">{p.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function RainStrip({ rain }: { rain: Rain | null }) {
  if (!rain) return null;
  const items = [["Rain in Mukuru now", rain.now], ["Last 24 hours", rain.last24], ["Next 24 hours", rain.next24]] as const;
  return (
    <a href="#rain" className="group relative z-10 block border-t border-cream/20 bg-brand-950/85 lg:absolute lg:inset-x-0 lg:bottom-0">
      <dl className="wrap grid grid-cols-3 gap-4 py-4 sm:py-5">
        {items.map(([label, mm]) => (
          <div key={label} className="sm:flex sm:items-baseline sm:gap-4">
            <dt className="text-sm leading-tight text-cream-dim sm:text-base">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums group-hover:underline sm:mt-0 sm:text-2xl">{mm.toFixed(1)} mm</dd>
          </div>
        ))}
      </dl>
    </a>
  );
}

function rainHeadline(rain: Rain | null): string {
  if (!rain) return "Rain readings are unavailable";
  const day = rain.next24;
  if (day >= 50) return "Very heavy rain is forecast in the next day.";
  if (day >= 20) return "Heavy rain is forecast in the next day.";
  if (day >= 1) return "Some rain is forecast in the next day.";
  return rain.last24 >= 1 ? "It has rained, and little more is forecast today." : "Little or no rain in Mukuru today.";
}
