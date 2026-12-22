import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { latestChecks } from "@/lib/site";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/try", "/checks", "/record", "/methodology", "/neutrality", "/corrections", "/privacy"];
  return [...pages.map((p) => ({ url: env.APP_URL + p })), ...(await latestChecks(5000)).map((c) => ({ url: `${env.APP_URL}/checks/${c.slug}`, lastModified: c.published_at }))];
}
