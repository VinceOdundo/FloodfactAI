import "server-only";
import {
  createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual,
} from "node:crypto";
import { env } from "@/lib/env";

const derive = (purpose: string) => Buffer.from(hkdfSync("sha256", env.APP_SECRET, "rekodi", purpose, 32));
const hashKey = derive("contact-ref");
const encKey = derive("contact-address");
const signKey = derive("cookie");

export const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
export const token = () => randomBytes(32).toString("base64url");
export const contactRef = (channel: string, address: string) =>
  createHmac("sha256", hashKey).update(`${channel}:${address}`).digest("hex");
export const sign = (value: string) => createHmac("sha256", signKey).update(value).digest("base64url");

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", encKey, iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

export function decrypt(sealed: string): string {
  const raw = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", encKey, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}

const stretch = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key)
    )
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await stretch(password, salt)).toString("base64")}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [salt = "", key = ""] = stored.split(".");
  const expected = Buffer.from(key, "base64");
  const actual = await stretch(password, Buffer.from(salt, "base64"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Meta signs the raw request body. */
export function validMetaSignature(rawBody: string, header: string | null, secret: string): boolean {
  return !!header && safeEqual(header, "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex"));
}
