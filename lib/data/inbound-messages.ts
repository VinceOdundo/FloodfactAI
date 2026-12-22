import "server-only";
import { isDemoMode } from "@/lib/config/env";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Providers redeliver webhooks. The first delivery to insert the message id
 * owns it; every later one gets false and must do nothing.
 */
export async function claimInboundMessage(channel: "whatsapp" | "sms", messageId: string): Promise<boolean> {
  if (isDemoMode()) return true;
  const { error } = await createServiceClient()
    .from("inbound_messages")
    .insert({ channel, provider_message_id: messageId });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error(`Could not record inbound message: ${error.message}`);
}

/** Undo a claim when the report could not be saved, so the provider's retry is processed. */
export async function releaseInboundMessage(channel: "whatsapp" | "sms", messageId: string): Promise<void> {
  if (isDemoMode()) return;
  await createServiceClient()
    .from("inbound_messages")
    .delete()
    .eq("channel", channel)
    .eq("provider_message_id", messageId);
}
