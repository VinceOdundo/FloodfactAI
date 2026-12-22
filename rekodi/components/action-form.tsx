"use client";
import { startTransition, useActionState } from "react";

export type ActionState = { error?: string; done?: string } | null;
export type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

/** Shows why an action was refused, next to the button, and keeps what was typed. */
export function ActionForm({ action, submit, quiet = false, className, children }: { action: Action; submit: string; quiet?: boolean; className?: string; children?: React.ReactNode }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form className={className} action={run}
      onSubmit={(e) => {
        // React clears a form after its action; submitting this way keeps the text when something is refused.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}>
      {children}
      <button className={quiet ? "btn-quiet" : "btn"} disabled={pending}>{pending ? "Working…" : submit}</button>
      {state?.error && <p role="alert" className="mt-2 font-medium text-stop">{state.error}</p>}
      {state?.done && <p role="status" className="mt-2 font-medium">{state.done}</p>}
    </form>
  );
}
