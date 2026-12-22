import { ArrowRight } from "lucide-react";
import { setDemoRole } from "@/lib/actions/auth";

const ROLES = [
  { role: "admin" as const, action: "View as admin", does: "Reports, cases waiting for a person, the ward map and pilot results." },
  { role: "ambassador" as const, action: "View as youth ambassador", does: "The phone app: nearby reports to check and water levels to log." },
];

export function DemoRoleSwitcher() {
  return (
    <div>
      <p className="text-base text-foreground/80">This is a demonstration with sample data, so no password is needed.</p>
      <ul className="mt-5 border-t border-foreground/25">
        {ROLES.map((r) => (
          <li key={r.role} className="border-b border-foreground/25">
            <form action={setDemoRole.bind(null, r.role)}>
              <button type="submit" className="group flex w-full items-center justify-between gap-6 py-5 text-left">
                <span><span className="block text-xl font-semibold group-hover:underline">{r.action}</span><span className="mt-1 block text-base leading-relaxed text-foreground/80">{r.does}</span></span>
                <ArrowRight aria-hidden className="size-6 shrink-0 transition-transform group-hover:translate-x-1" />
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
