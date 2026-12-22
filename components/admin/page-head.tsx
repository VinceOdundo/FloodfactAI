import type { ReactNode } from "react";

export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {children && <p className="mt-1.5 max-w-2xl text-base leading-relaxed text-foreground/75">{children}</p>}
      </div>
      {action}
    </header>
  );
}
