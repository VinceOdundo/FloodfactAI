import type { Metadata } from "next";
import { login } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default function Login() {
  return (
    <main className="mx-auto w-full max-w-sm px-5 py-16">
      <Logo suffix="desk" />
      <h1 className="mt-10 mb-6 text-2xl">Sign in</h1>
      <ActionForm action={login} submit="Sign in" className="space-y-4">
        <label className="block font-medium">Email<input className="field mt-1.5" type="email" name="email" autoComplete="username" required /></label>
        <label className="block font-medium">Password<input className="field mt-1.5" type="password" name="password" autoComplete="current-password" required /></label>
      </ActionForm>
    </main>
  );
}
