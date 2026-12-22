"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { resolveEscalation } from "@/lib/actions/admin";

export function ResolveEscalationForm({ escalationId }: { escalationId: string }) {
  const [state, formAction, pending] = useActionState<{ error: string | null; ok: boolean }, FormData>(
    resolveEscalation,
    { error: null, ok: false }
  );

  if (state.ok) {
    return (
      <div role="status">
        <p className="text-lg font-semibold text-safe">Resolved.</p>
        {state.error && <p className="mt-1 text-base font-medium text-verified">{state.error}</p>}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="escalationId" value={escalationId} />
      <textarea
        name="resolutionNotes"
        required
        aria-label="What did you find?"
        placeholder="What did you find?"
        rows={3}
        className="field"
      />
      <textarea
        name="reply"
        aria-label="Reply to the person who reported this"
        placeholder="Reply to the reporter (optional). Sent on the channel they used."
        rows={2}
        className="field"
      />
      {state.error && <p className="text-base font-medium text-verified">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Resolving…" : "Mark resolved"}
      </Button>
    </form>
  );
}
