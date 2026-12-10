import type { SupabaseClient } from "@supabase/supabase-js"
import { runConversationInboundEmailAutoReply } from "./_conversationAutoReply.js"
import { applyInboundEmailSignaturePhoneIfMissing } from "./_customerContactGathering.js"
import { runOutOfOfficeEmailReply } from "./_emailOutOfOffice.js"

export type InboundEmailHookPayload = {
  userId: string
  customerId: string
  customerEmail: string
  conversationId?: string | null
  leadId?: string | null
  inboundBody: string
  subject?: string
}

/** OOO takes priority; conversation auto-reply runs when OOO is inactive. */
export async function runInboundEmailPostInsertHooks(
  supabase: SupabaseClient,
  opts: InboundEmailHookPayload,
): Promise<{ oooSent: boolean; convAutoReplyAttempted: boolean }> {
  void applyInboundEmailSignaturePhoneIfMissing(supabase, opts.userId, opts.customerId, {
    fromEmail: opts.customerEmail,
    subject: opts.subject,
    body: opts.inboundBody,
  }).catch((e) => {
    console.warn("[inbound-email-hooks] signature phone", e instanceof Error ? e.message : e)
  })

  const oooSent = await runOutOfOfficeEmailReply(supabase, opts)
  if (oooSent) return { oooSent: true, convAutoReplyAttempted: false }

  await runConversationInboundEmailAutoReply(supabase, opts)
  return { oooSent: false, convAutoReplyAttempted: true }
}
