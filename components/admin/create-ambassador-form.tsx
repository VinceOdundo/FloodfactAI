"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createAmbassador, type CreateAmbassadorState } from "@/lib/actions/admin";
import type { PilotAreaOption } from "@/lib/data/queries/admin";

const initialState: CreateAmbassadorState = { error: null, ok: false };

export function CreateAmbassadorForm({ pilotAreas }: { pilotAreas: PilotAreaOption[] }) {
  const [state, formAction, pending] = useActionState(createAmbassador, initialState);

  if (state.ok) {
    return (
      <div className="border-l-[6px] border-safe bg-surface p-5 text-base">
        <p className="font-medium text-safe">Ambassador account created.</p>
        <p className="mt-2 text-foreground/70">
          Share these sign-in details now. They will not be shown again. The ambassador should
          change the password after signing in at <span className="font-mono">/login</span>.
        </p>
        <dl className="mt-2 space-y-1 font-mono text-base">
          <div>
            <dt className="inline text-foreground/75">email: </dt>
            <dd className="inline">{state.email}</dd>
          </div>
          <div>
            <dt className="inline text-foreground/75">password: </dt>
            <dd className="inline">{state.tempPassword}</dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="text-base font-semibold" htmlFor="fullName">
          Full name
        </label>
        <input
          id="fullName"
          name="fullName"
          required
          className="mt-1 field"
        />
      </div>
      <div>
        <label className="text-base font-semibold" htmlFor="phoneE164">
          Phone number
        </label>
        <input
          id="phoneE164"
          name="phoneE164"
          type="tel"
          placeholder="+254712345678"
          required
          className="mt-1 field"
        />
      </div>
      <div>
        <label className="text-base font-semibold" htmlFor="pilotAreaId">
          Ward
        </label>
        <select
          id="pilotAreaId"
          name="pilotAreaId"
          required
          className="mt-1 field"
        >
          {pilotAreas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </select>
      </div>
      {state.error && <p className="text-base font-medium text-verified">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Add ambassador"}
      </Button>
    </form>
  );
}
