import type { Metadata } from "next";
import { Chat } from "@/components/chat";
import { env } from "@/lib/env";
import { EXAMPLES } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Check a claim" };

export default function Try() {
  return (
    <div className="grid gap-8 pt-8 lg:grid-cols-[1fr_18rem] lg:gap-12">
      <div>
        <h1 className="display mb-6 text-[2.6rem] sm:text-5xl">Check a claim</h1>
        <Chat examples={EXAMPLES} tall />
      </div>
      <aside className="space-y-6 text-[0.95rem] text-soft lg:pt-24">
        <div>
          <h2 className="text-base text-ink">What you can get back</h2>
          <ul className="mt-2 space-y-2.5">
            <li><strong className="text-ink">A verdict</strong>, if editors have already checked this claim.</li>
            <li><strong className="text-ink">The record</strong>, if an official document mentions it. This is not a verdict.</li>
            <li><strong className="text-ink">Not checked yet</strong>. It joins our checkers&apos; queue.</li>
          </ul>
        </div>
        <p>Send <strong className="text-ink">delete my data</strong> to remove everything you sent.</p>
        {env.WHATSAPP_NUMBER && <a className="link" href={`https://wa.me/${env.WHATSAPP_NUMBER}`}>Do this on WhatsApp</a>}
      </aside>
    </div>
  );
}
