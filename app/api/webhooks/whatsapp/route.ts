import { NextResponse, after } from "next/server";
import type { NextRequest } from "next/server";
import { env, isDemoMode } from "@/lib/config/env";
import { MEDIA_LABEL, parseWhatsAppMessages, toMediaRef, type InboundMessage } from "@/lib/core/whatsapp-inbound";
import { claimInboundMessage, releaseInboundMessage } from "@/lib/data/inbound-messages";
import { createReport } from "@/lib/data/reports";
import { runClassificationPipeline } from "@/lib/pipeline/classify";
import { runHumanReviewIntake } from "@/lib/pipeline/media-intake";
import { sendWhatsAppMessage } from "@/lib/providers/whatsapp";
import { constantTimeEqual, verifyMetaWebhookSignature } from "@/lib/security/hmac";

const HELP_REPLY =
  "FloodFact AI: tuma ujumbe, picha, sauti au video kuhusu mafuriko, pamoja na jina la eneo. / " +
  "Send a text, photo, voice note or video about flooding, with the name of the area.";

/** Meta's one-time webhook verification handshake. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  if (
    params.get("hub.mode") === "subscribe" &&
    challenge &&
    token &&
    env.WHATSAPP_VERIFY_TOKEN &&
    constantTimeEqual(token, env.WHATSAPP_VERIFY_TOKEN)
  ) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * Inbound messages. Each one is de-duplicated and saved before we answer, so
 * a crash afterwards never loses a report; evidence gathering and replies run
 * in `after()`. A failure to save returns 500 so that Meta redelivers.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  if (env.WHATSAPP_APP_SECRET) {
    const signature = request.headers.get("x-hub-signature-256");
    if (!verifyMetaWebhookSignature(rawBody, signature, env.WHATSAPP_APP_SECRET)) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
  } else if (env.NODE_ENV === "production" && !isDemoMode()) {
    // Without the secret anyone could forge flood reports.
    return new NextResponse("WHATSAPP_APP_SECRET is not configured", { status: 503 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: true }); // Malformed: a retry would be no better.
  }

  let failed = false;
  for (const message of parseWhatsAppMessages(payload)) {
    try {
      if (!(await claimInboundMessage("whatsapp", message.id))) continue;
    } catch (err) {
      console.error("Failed to claim WhatsApp message:", err);
      failed = true;
      continue;
    }
    try {
      await accept(message);
    } catch (err) {
      console.error("Failed to save WhatsApp message:", err);
      await releaseInboundMessage("whatsapp", message.id).catch(() => undefined);
      failed = true;
    }
  }

  return NextResponse.json({ ok: !failed }, { status: failed ? 500 : 200 });
}

async function accept(message: InboundMessage): Promise<void> {
  const { phoneE164 } = message;

  switch (message.kind) {
    case "unsupported":
      inBackground(() => sendWhatsAppMessage(phoneE164, HELP_REPLY));
      return;

    case "text": {
      const id = await createReport({ sourceChannel: "whatsapp", rawText: message.text, phoneE164 });
      inBackground(() => runClassificationPipeline(id));
      return;
    }

    case "media": {
      const label = MEDIA_LABEL[message.mediaType];
      const id = await createReport({
        sourceChannel: "whatsapp",
        rawText: message.caption ?? `[${label}, no caption]`,
        phoneE164,
        mediaUrls: [toMediaRef(message.mediaType, message.mediaId)],
        // Not "flood" until a person has looked: flood reports corroborate each other.
        hazardType: "other",
      });
      inBackground(() => runHumanReviewIntake(id, `${label} received on WhatsApp. Needs a person to review it.`));
      return;
    }

    case "location": {
      const point = { lat: message.lat, lon: message.lon };
      const id = await createReport({
        sourceChannel: "whatsapp",
        rawText: message.label ? `[Location shared: ${message.label}]` : "[Location shared]",
        phoneE164,
        point,
        hazardType: "other",
      });
      inBackground(() => runHumanReviewIntake(id, "Location shared on WhatsApp with no description.", point));
      return;
    }
  }
}

function inBackground(work: () => Promise<unknown>): void {
  after(async () => {
    try {
      await work();
    } catch (err) {
      // The report is already saved; the escalation sweep picks up stuck ones.
      console.error("WhatsApp background work failed:", err);
    }
  });
}
