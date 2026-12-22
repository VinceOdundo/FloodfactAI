import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand/logo";
import { MukuruMap } from "@/components/map/mukuru-map";
import { isDemoMode, showSamples } from "@/lib/config/env";
import { DemoRoleSwitcher } from "./demo-role-switcher";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-12">
        <Link href="/" className="flex min-h-11 items-center self-start"><Brand /></Link>
        <div className="my-auto w-full max-w-md py-12">
          <h1 className="display text-5xl">Staff sign in</h1>
          <p className="mt-3 text-lg text-foreground/80">For the response team and youth ambassadors.</p>
          <div className="mt-9">{showSamples() ? <DemoRoleSwitcher /> : isDemoMode()
            ? <p className="border-t border-foreground/25 pt-5 text-lg leading-relaxed">Sign in opens when the pilot starts. <Link className="text-link" href="/">Back to the site</Link></p>
            : <LoginForm />}</div>
        </div>
      </div>
      <div className="hidden overflow-hidden bg-brand-950 lg:block"><MukuruMap animate wards view="600 300 700 700" /></div>
    </main>
  );
}
