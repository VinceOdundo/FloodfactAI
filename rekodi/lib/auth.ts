import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { checkPassword, hashPassword, sha256, token } from "@/lib/crypto";
import { one, pool } from "@/lib/db";
import { env } from "@/lib/env";

export type Role = "checker" | "editor" | "senior";
export interface Staff { id: string; email: string; name: string; role: Role }
const COOKIE = "rekodi_staff";
const HOURS = 12;
const secure = env.APP_URL.startsWith("https://");

export const currentStaff = cache(async (): Promise<Staff | null> => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  return one<Staff>(
    `select s.id, s.email, s.name, s.role from rekodi.staff_sessions t join rekodi.staff s on s.id = t.staff_id
     where t.token_hash = $1 and t.expires_at > now() and s.active`, [sha256(value)]);
});

export async function requireStaff(...roles: Role[]): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) redirect("/desk/login");
  if (roles.length && !roles.includes(staff.role)) throw new Error("Your role does not allow this");
  return staff;
}

let dummy: Promise<string> | undefined;

export async function signIn(email: string, password: string): Promise<Staff | null> {
  const row = await one<Staff & { password_hash: string }>("select id, email, name, role, password_hash from rekodi.staff where email = $1 and active", [email.toLowerCase()]);
  // Do the same work for unknown addresses, so timing does not reveal who has an account.
  const ok = await checkPassword(password, row?.password_hash ?? (await (dummy ??= hashPassword(token()))));
  if (!row || !ok) return null;
  const value = token();
  await pool.query("insert into rekodi.staff_sessions values ($1, $2, now() + make_interval(hours => $3))", [sha256(value), row.id, HOURS]);
  (await cookies()).set(COOKIE, value, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: HOURS * 3600 });
  return row;
}

export async function signOut() {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (value) await pool.query("delete from rekodi.staff_sessions where token_hash = $1", [sha256(value)]);
  jar.delete(COOKIE);
}
