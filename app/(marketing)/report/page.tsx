import type { Metadata } from "next";
import { ClassificationBadge } from "@/components/classification-badge";
import { EMERGENCY } from "@/lib/config/emergency";
import { whatsappLink } from "@/lib/config/public";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Report a flood or rumour" };

const VERDICTS = [
  ["verified_warning", "Several sources agree. Move to higher ground and avoid the place named."],
  ["elevated_risk", "There are signs of risk, but not enough to be sure. Watch closely and get ready to move."],
  ["false_information", "The evidence is against it. You get a correction you can forward."],
] as const;

export default function ReportPage() {
  const whatsapp = whatsappLink("I have a flood report for Mukuru");
  return (
    <div className="wrap grid gap-x-20 gap-y-14 pt-12 pb-20 sm:pt-16 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <div>
        <h1 className="display text-5xl leading-none sm:text-7xl">What is happening?</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-foreground/80">
          Tell us what you see, or paste a message you doubt. Kiswahili, Sheng and English all work.
        </p>
        <p className="mt-6 border-l-4 border-verified bg-verified-bg px-4 py-3 text-base leading-relaxed">
          <strong>Water coming into your home?</strong> Move first. Then call{" "}
          <a className="font-semibold underline underline-offset-2" href={`tel:${EMERGENCY[0].tel}`}>999</a> or{" "}
          <a className="font-semibold underline underline-offset-2" href={`tel:${EMERGENCY[1].tel}`}>112</a>.
        </p>
        <div className="mt-9"><ReportForm /></div>
      </div>
      <aside className="space-y-10 lg:pt-3">
        <section>
          <h2 className="text-xl font-semibold">What you can get back</h2>
          <ul className="mt-3 border-t border-foreground/25">
            {VERDICTS.map(([v, text]) => (
              <li key={v} className="border-b border-border py-4">
                <ClassificationBadge classification={v} />
                <p className="mt-1.5 text-base leading-relaxed text-foreground/80">{text}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-base leading-relaxed text-foreground/80">When the evidence is thin or does not agree, a person looks at your report before you get a verdict.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Your phone number</h2>
          <p className="mt-2 text-base leading-relaxed text-foreground/80">It is optional and never published. It is stored apart from your report, and every time staff view one it is logged.</p>
        </section>
        {whatsapp && (
          <section>
            <h2 className="text-xl font-semibold">On WhatsApp</h2>
            <p className="mt-2 text-base leading-relaxed text-foreground/80">Texts are checked automatically. A person reviews photos, videos and voice notes. <a className="text-link" href={whatsapp} rel="noopener">Send a WhatsApp report</a></p>
          </section>
        )}
      </aside>
    </div>
  );
}
