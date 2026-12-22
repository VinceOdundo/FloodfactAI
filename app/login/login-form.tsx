"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signInWithPassword } from "@/lib/actions/auth";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<{ error: string | null }, FormData>(signInWithPassword, {
    error: null,
  });

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label htmlFor="email" className="block text-base font-semibold">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className="field mt-2"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-base font-semibold">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          className="field mt-2"
        />
      </div>
      {state.error && (
        <p role="alert" className="border-l-4 border-verified bg-verified-bg px-4 py-3 text-base">
          {state.error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
