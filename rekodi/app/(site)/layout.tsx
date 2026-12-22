import Link from "next/link";
import { Logo } from "@/components/logo";
import { NavLinks } from "@/components/nav-links";
import { env } from "@/lib/env";

// Settings such as the WhatsApp number are read when the page is served, not when the app is built.
export const dynamic = "force-dynamic";

const MAIN: Array<[string, string]> = [["/try", "Check a claim"], ["/checks", "Published checks"], ["/record", "Search the record"], ["/methodology", "How we check"]];

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-paper focus:p-3">Skip to content</a>
      <header className="border-b border-line">
        <div className="wrap flex flex-wrap items-center gap-x-8 pt-2 sm:py-2">
          <Logo />
          {/* On phones the links scroll sideways, so nothing hides behind a menu button. */}
          <nav aria-label="Main" className="-mx-5 flex basis-full gap-6 overflow-x-auto px-5 sm:mx-0 sm:ml-auto sm:basis-auto sm:px-0"><NavLinks links={MAIN} /></nav>
        </div>
      </header>
      <main id="main" className="wrap grow pb-20">{children}</main>
      <footer className="on-ink bg-ink text-white">
        <div className="wrap flex flex-col gap-10 py-14 sm:flex-row sm:justify-between">
          <p className="max-w-md text-2xl leading-snug font-semibold tracking-tight">Rekodi does not back any party or candidate. We check claims from all sides by the same rules.</p>
          <nav aria-label="Footer" className="grid grid-cols-2 content-start gap-x-10 text-white/80 [&_a]:flex [&_a]:min-h-11 [&_a]:items-center [&_a:hover]:text-white [&_a:hover]:underline">
            <Link href="/corrections">Corrections</Link>
            <Link href="/neutrality">Neutrality report</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/desk">Staff sign in</Link>
            {env.WHATSAPP_NUMBER && <a href={`https://wa.me/${env.WHATSAPP_NUMBER}`}>WhatsApp us</a>}
          </nav>
        </div>
      </footer>
    </>
  );
}
