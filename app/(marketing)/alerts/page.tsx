import type { Metadata } from "next";
import Link from "next/link";
import { AlertsFeed } from "@/components/alerts/alerts-feed";
import { MapCredit, MukuruMap } from "@/components/map/mukuru-map";
import { EMERGENCY } from "@/lib/config/emergency";
import { isDemoMode, showSamples } from "@/lib/config/env";
import { whatsappLink } from "@/lib/config/public";
import { getPublicAlertFeed } from "@/lib/data/queries/public";
import { getMukuruRain } from "@/lib/data/rain";

// Alerts must be current, so this page is never served from a build-time copy.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verified alerts",
  description: "Checked flood warnings for Mukuru kwa Reuben and Mukuru kwa Njenga, in English and Kiswahili.",
};

const WARDS = [{ slug: "mukuru-kwa-reuben", name: "Mukuru kwa Reuben" }, { slug: "mukuru-kwa-njenga", name: "Mukuru kwa Njenga" }];

export default async function AlertsPage() {
  const [alerts, rain] = await Promise.all([getPublicAlertFeed(), getMukuruRain()]);
  const whatsapp = whatsappLink("I want flood alerts for my ward");
  const worst = WARDS.map((w) => {
    const mine = alerts.filter((a) => a.pilotAreaName === w.name);
    return { ...w, count: mine.length, level: mine.some((a) => a.classification === "verified_warning") ? "warning" : mine.length ? "risk" : "none" };
  });
  const fill = Object.fromEntries(worst.filter((w) => w.level !== "none").map((w) => [w.slug, w.level === "warning" ? "var(--verified)" : "var(--elevated)"]));

  return (
    <div className="wrap grid gap-x-16 gap-y-10 pt-12 pb-20 sm:pt-16 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <header className="lg:col-span-2">
        <h1 className="display text-5xl sm:text-7xl">Verified alerts</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-foreground/80">
          Flood warnings for Mukuru, checked before they are sent. Each one shows what it was checked against.
        </p>
      </header>
      <AlertsFeed alerts={alerts} wards={WARDS.map((w) => w.name)} sample={showSamples()} started={!isDemoMode() || showSamples()} />
      <aside className="space-y-10 lg:sticky lg:top-24 lg:self-start">
        <section aria-label="Wards">
          <div className="aspect-[8/7] overflow-hidden bg-surface-muted">
            <MukuruMap tone="light" wards wardFill={fill} view="880 390 700 616" label={`Ward map. ${worst.map((w) => `${w.name}: ${w.count} alerts`).join(". ")}`} />
          </div>
          <dl className="mt-2">
            {worst.map((w) => (
              <div key={w.slug} className="flex justify-between gap-4 border-b border-border py-2.5">
                <dt className="font-medium">{w.name}</dt>
                <dd className="text-foreground/75">{w.level === "none" ? (isDemoMode() ? "Not started" : "No alerts") : `${showSamples() ? "Sample: " : ""}${w.level === "warning" ? "warning in force" : "elevated risk"}`}</dd>
              </div>
            ))}
          </dl>
          <MapCredit className="mt-2 text-foreground/70" />
        </section>
        <section>
          <h2 className="text-xl font-semibold">In danger now</h2>
          <ul className="mt-2">
            {EMERGENCY.map((e) => (
              <li key={e.tel} className="border-b border-border">
                <a href={`tel:${e.tel}`} className="flex min-h-13 items-center justify-between gap-4 hover:underline"><span>{e.name}</span><strong className="text-lg tabular-nums">{e.number}</strong></a>
              </li>
            ))}
          </ul>
        </section>
        {rain && (
          <section>
            <h2 className="text-xl font-semibold">Rain in Mukuru</h2>
            <p className="mt-2 leading-relaxed text-foreground/80">
              {rain.last24.toFixed(1)} mm in the last 24 hours and {rain.next24.toFixed(1)} mm forecast in the next. <Link href="/#rain" className="text-link">See it hour by hour</Link>
            </p>
          </section>
        )}
        {whatsapp && <p><a className="text-link" href={whatsapp} rel="noopener">Ask for alerts on WhatsApp</a></p>}
      </aside>
    </div>
  );
}
