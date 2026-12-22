import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { VERDICT, VERDICTS } from "@/lib/core/verdicts";

export const metadata: Metadata = { title: "How we check" };

export default function Methodology() {
  return (
    <>
      <PageTitle title="How we check">Published verdicts are made by people and rest on official documents. These rules are built into the database, so nobody can skip them.</PageTitle>
      <div className="prose-page">
        <h2 className="!mt-2">From claim to verdict</h2>
        <ol>
          <li>Your message is compared with published checks. Names, places, figures and words like “not” must all agree before you get an existing verdict.</li>
          <li>If nobody has checked it, we search official documents. You get either an answer written by AI from those documents, or their exact words and the page. Both say that no person has checked the claim.</li>
          <li>The claim joins a queue. Claims that are spreading widely come first.</li>
          <li>A checker writes it up and attaches quotes. The system rejects any quote that is not on the cited page, word for word.</li>
          <li>Two editors who did not write it must approve. Claims about elections, violence or a person&apos;s reputation also need a senior editor.</li>
        </ol>
        <h2>What each verdict means</h2>
        <dl>{VERDICTS.map((v) => <div key={v} className="border-t border-line py-3 sm:grid sm:grid-cols-[13rem_1fr]"><dt className="font-semibold">{VERDICT[v].en}</dt><dd className="text-soft">{VERDICT[v].meaning}</dd></div>)}</dl>
        <h2>What computers do, and do not do</h2>
        <p>Software reads the words in a picture, writes out a voice note, separates a long message into claims and searches documents. It cannot publish a verdict.</p>
        <h2>When AI writes an answer</h2>
        <p>It says whether the record supports the claim, contradicts it, supports only part of it, or does not settle it. It always gives the context, and says what it could not find.</p>
        <ul>
          <li>It may use only Parliament&apos;s Hansard, sites of Kenyan public bodies, and four independent organisations: the World Bank, the IMF, Africa Check and PesaCheck.</li>
          <li>Our software compares every quote with its source, word for word, and looks for every figure in the claim or the sources. An answer that fails is written again once, then dropped.</li>
          <li>A finding for or against a claim needs a quote from an official source. A speech in Parliament proves that the words were said, not that they are true.</li>
          <li>A second AI reading looks for mistakes and one-sided wording before you see the answer.</li>
          <li>It never says that someone committed a crime unless a court ruling is quoted.</li>
        </ul>
        <p>AI can still be wrong. That is why each answer links to its sources, and why the claim still goes to our checkers.</p>
        <h2>What it cannot tell</h2>
        <p>Machines often mishear Sheng and mixed speech, so we show you what we heard before checking it. We do not claim to detect whether something was made with AI, or whose voice is in a recording. A person looks into those.</p>
        <h2>What we do not check</h2>
        <p>Opinions, predictions and private lives. We never forecast elections or say who to vote for.</p>
        <h2>When we are wrong</h2>
        <p>We publish a <Link className="link" href="/corrections">correction</Link>, keep the earlier version visible, and message people who received it on WhatsApp.</p>
      </div>
    </>
  );
}
