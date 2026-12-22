import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PageScan } from "@/components/scan";
import { day, recordLink, VerdictLabel } from "@/components/ui";
import { pageLink, VERDICT, type LiveCheck } from "@/lib/core/verdicts";
import { one, rows } from "@/lib/db";
import { scan } from "@/lib/page-view";
import { env } from "@/lib/env";

const load = cache((slug: string) => one<LiveCheck>("select * from rekodi.live_checks where slug = $1", [slug]));

export async function generateMetadata({ params }: PageProps<"/checks/[slug]">): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c) return {};
  const image = `/checks/${c.slug}/card`;
  return {
    title: `${VERDICT[c.verdict].en}: ${c.claim_text}`,
    description: c.summary_en,
    alternates: { canonical: `/checks/${c.slug}` },
    openGraph: { type: "article", title: `${VERDICT[c.verdict].en}: ${c.claim_text}`, description: c.summary_en, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

export default async function Check({ params }: PageProps<"/checks/[slug]">) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const versions = await rows<{ id: number; verdict: LiveCheck["verdict"]; correction_note: string | null; published_at: Date }>(
    "select id, verdict, correction_note, published_at from rekodi.publications where check_id = $1 order by id desc", [c.check_id]);
  const scans = await Promise.all(c.evidence.map((e) => (e.documentId && e.page ? scan(e.documentId, e.page, e.quote) : null)));
  const url = `${env.APP_URL}/checks/${c.slug}`;
  const v = VERDICT[c.verdict];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ClaimReview",
    url,
    claimReviewed: c.claim_text,
    datePublished: c.first_published_at,
    dateModified: c.published_at,
    author: { "@type": "Organization", name: "Rekodi", url: env.APP_URL },
    reviewRating: { "@type": "Rating", alternateName: v.en, ...(v.rating && { ratingValue: v.rating, bestRating: 5, worstRating: 1 }) },
  };

  return (
    <article className="pt-10 sm:pt-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <p className="text-soft">Claim</p>
      <h1 className="mt-1 max-w-5xl text-3xl leading-tight font-bold sm:text-5xl sm:leading-[1.08]">{c.claim_text}</h1>
      <div className="mt-8 grid gap-10 border-t-2 border-ink pt-6 lg:grid-cols-[17rem_1fr] lg:gap-14">
        <div>
          <VerdictLabel verdict={c.verdict} large />
          <p className="mt-2 text-soft">{v.meaning}</p>
          <p className="mt-5 text-[0.95rem] text-soft">Published {day(c.first_published_at)}{versions.length > 1 && <>, corrected {day(c.published_at)}</>}</p>
          <a className="btn-quiet mt-5" href={`https://wa.me/?text=${encodeURIComponent(`${v.en}: ${c.claim_text}\n${url}`)}`} rel="noopener">Share on WhatsApp</a>
        </div>
        <div className="max-w-2xl">
          {c.correction_note && <p className="mb-6 rounded-md bg-mark p-4"><strong>Corrected.</strong> {c.correction_note}</p>}
          <p className="text-xl leading-relaxed">{c.summary_en}</p>
          <p lang="sw" className="mt-5 border-t border-line pt-5 text-lg leading-relaxed text-soft">{c.summary_sw}</p>
          {c.body && c.body.split(/\n{2,}/).map((p, i) => <p key={i} className="mt-5 leading-relaxed whitespace-pre-line">{p}</p>)}
        </div>
      </div>

      <section className="mt-14">
        <h2 className="text-2xl">The evidence</h2>
        <ol className="mt-4">
          {c.evidence.map((e, i) => (
            <li key={i} className="border-t border-line py-8">
              {!!scans[i]?.boxes.length && <div className="mb-6 max-w-4xl"><PageScan {...scans[i]} crop alt={`Page ${e.page} as printed, with the quote marked`} /></div>}
              <blockquote className="max-w-3xl font-record text-xl leading-relaxed">“{e.quote}”</blockquote>
              <p className="mt-3 text-[0.95rem] text-soft">{[e.speaker, e.title, e.page && `page ${e.page}`].filter(Boolean).join(", ")}{!e.isPrimary && ". Secondary source"}</p>
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem]">
                {e.documentId && <Link className="link" href={recordLink(e.documentId, e.page, e.quote)}>See the whole page</Link>}
                <a className="link" href={pageLink(e.url, e.page)} rel="noopener">{e.isPrimary ? "Official PDF" : "Open the source"}</a>
              </p>
            </li>
          ))}
        </ol>
      </section>

      {versions.length > 1 && (
        <section className="mt-10 border-t border-line pt-8">
          <h2 className="text-xl">Every version of this check</h2>
          <ul className="mt-3 space-y-2 text-soft">
            {versions.map((x) => <li key={x.id}>{day(x.published_at)}: {VERDICT[x.verdict].en}. {x.correction_note ?? "First published."}</li>)}
          </ul>
        </section>
      )}
    </article>
  );
}
