"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { submitObservation } from "@/lib/actions/ambassador";

export function ConfirmFloodingForm({ reportId }: { reportId: string }) {
  const [state, action, pending] = useActionState<{ error: string | null; ok: boolean }, FormData>(submitObservation, { error: null, ok: false });

  if (state.ok) return <p role="status" className="border-l-[6px] border-safe pl-4 text-xl font-semibold">Thanks — logged on the ground.</p>;

  return (
    <form action={action}>
      <input type="hidden" name="reportId" value={reportId} />
      <input type="hidden" name="observationType" value="visual_confirmation" />
      <h2 className="text-xl font-semibold">What did you see there?</h2>
      <p className="mt-1 text-base leading-relaxed text-foreground/80">Only answer if you looked yourself. Your answer counts for more than any other source.</p>
      <div className="mt-4 grid gap-3">
        <Button type="submit" size="lg" name="confirmed" value="true" disabled={pending} variant="danger">Yes, flooding confirmed</Button>
        <Button type="submit" size="lg" name="confirmed" value="false" disabled={pending} variant="outline">No flooding seen</Button>
      </div>
      {state.error && <p role="alert" className="mt-4 border-l-4 border-verified bg-verified-bg px-4 py-3 text-base">{state.error}</p>}
    </form>
  );
}
