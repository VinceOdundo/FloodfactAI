import type { Metadata, Viewport } from "next";
import { env } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL),
  title: { default: "Rekodi: check political claims against the record", template: "%s | Rekodi" },
  description: "Send a political claim from WhatsApp. See what Kenya's official record says, with the page.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
