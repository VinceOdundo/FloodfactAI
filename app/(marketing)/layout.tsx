import Link from "next/link";
import type { ReactNode } from "react";
import { MarketingHeader } from "@/components/marketing/header";
import { MapCredit } from "@/components/map/mukuru-map";
import { Brand } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { EMERGENCY } from "@/lib/config/emergency";
import { isDemoMode, showSamples } from "@/lib/config/env";
import { whatsappLink } from "@/lib/config/public";

const REPO = "https://github.com/VinceOdundo/FloodfactAI";
const LINKS = {
  "Use it": [["/report", "Report a flood or rumour"], ["/alerts", "Alerts"], ["/blog/flood-safety-basics", "Flood safety basics"], ["/blog", "Field notes"]],
  "How it works": [["/#river", "River map"], ["/#rules", "Test the rules"], ["/blog/how-classification-works", "From message to verdict"], [`${REPO}/blob/main/docs/DATA_SOURCES.md`, "Data sources"], [REPO, "Source code"]],
  Team: [["/login", "Staff sign in"], ["/blog/why-youth-ambassadors", "Youth ambassadors"]],
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  const whatsapp = whatsappLink("Hello FloodFact, I want to check a flood report");
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-surface focus:p-3">Skip to content</a>
      {isDemoMode() && (
        <p className="bg-[#f3d27a] text-[0.95rem] leading-snug text-brand-950">
          <span className="wrap block py-2.5">{showSamples()
            ? <><strong>Demonstration.</strong> The pilot has not started and the alerts here are samples.</>
            : <><strong>The pilot has not started.</strong> We are not sending warnings or taking reports yet.</>} In danger, call 999 or 112.</span>
        </p>
      )}
      <MarketingHeader />
      <main id="main" className="flex-1">{children}</main>

      <footer className="on-dark bg-brand-950 text-cream">
        <div className="wrap grid gap-10 pt-16 pb-14 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <p className="display max-w-xl text-4xl leading-[1.05] sm:text-5xl">Seen water rising, or a message you doubt?</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/report" className={buttonClass("primary", "lg", "bg-cream text-brand-950 hover:bg-white")}>Report it</Link>
              {whatsapp && <a href={whatsapp} rel="noopener" className={buttonClass("outline", "lg", "border-cream/45 text-cream hover:border-cream")}>Send it on WhatsApp</a>}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 border-t border-cream/20 sm:gap-x-10">
            {EMERGENCY.map((e) => (
              <div key={e.tel} className="border-b border-cream/20 py-3.5">
                <dt className="text-[0.95rem] text-cream-dim">{e.name}</dt>
                <dd><a href={`tel:${e.tel}`} className="inline-flex min-h-9 items-center text-xl font-semibold tabular-nums hover:underline sm:text-2xl">{e.number}</a></dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="border-t border-cream/15">
          <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-12 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div className="col-span-2 lg:col-span-1">
              <Brand />
              <p className="mt-4 max-w-xs text-[0.95rem] leading-relaxed text-cream-dim">Flood warnings and rumour checks for Mukuru kwa Reuben and Mukuru kwa Njenga, Nairobi.</p>
            </div>
            {Object.entries(LINKS).map(([title, links]) => (
              <nav key={title} aria-label={title}>
                <p className="text-[0.95rem] font-semibold">{title}</p>
                <ul className="mt-2">
                  {links.map(([href, label]) => (
                    <li key={href}><Link href={href} className="inline-flex min-h-9 items-center text-[0.95rem] text-cream-dim hover:text-cream hover:underline">{label}</Link></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="wrap flex flex-col gap-2 pb-10 text-cream-dim sm:flex-row sm:justify-between">
            <p className="max-w-xl text-2xs">Phone numbers are never published. They are stored apart from reports, and every time staff view one it is logged.</p>
            <MapCredit />
          </div>
        </div>
      </footer>
    </div>
  );
}
