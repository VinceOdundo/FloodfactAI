import type { Metadata } from "next";
import { PageTitle } from "@/components/ui";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Privacy" };
export const dynamic = "force-dynamic";

export default function Privacy() {
  return (
    <>
      <PageTitle title="Privacy">What you ask about politics is sensitive. We keep as little as we can, for as short as we can.</PageTitle>
      <div className="prose-page">
        <h2 className="!mt-2">What we keep</h2>
        <ul>
          <li><strong>Your WhatsApp number</strong>, encrypted, so we can reply. On this website, a random code in a cookie instead. Removed after 180 days without a message.</li>
          <li><strong>Your messages and files</strong>, for {env.RETENTION_DAYS} days. A picture or recording used in a published check stays with that check.</li>
          <li><strong>The claim itself</strong>, without your name or number, so we can count how many people asked.</li>
        </ul>
        <h2>What we never do</h2>
        <ul>
          <li>Guess or record which party you support.</li>
          <li>Sell or share your number, or tell anyone what you asked.</li>
          <li>Publish who sent us a claim.</li>
        </ul>
        <h2>Who handles it for us</h2>
        <p>WhatsApp carries your messages. When AI is switched on, message text and pictures go to Anthropic, directly or through Vercel, which may search the web for the claim. A speech service turns recordings into text. They receive the content, but not your number. Please leave out names and numbers of private people.</p>
        <h2>Delete it</h2>
        <p>Send <strong>delete my data</strong>, <strong>futa data yangu</strong> or <strong>stop</strong>. It happens immediately. Under Kenya&apos;s Data Protection Act you can also ask for a copy or complain to the Office of the Data Protection Commissioner.</p>
      </div>
    </>
  );
}
