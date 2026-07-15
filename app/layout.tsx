import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const imageUrl = `${protocol}://${host}/og.png`;

  return {
    title: "Obras Transparentes | Blumenau",
    description: "Proposta de portal cidadão para acompanhar as obras públicas de Blumenau.",
    icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
    openGraph: {
      title: "Obras Transparentes | Blumenau",
      description: "Acompanhe as obras públicas de Blumenau de um jeito simples e direto.",
      locale: "pt_BR",
      type: "website",
      images: [{ url: imageUrl, width: 1732, height: 909, alt: "Obras Transparentes — Blumenau perto de você" }],
    },
    twitter: { card: "summary_large_image", title: "Obras Transparentes | Blumenau", description: "Acompanhe as obras públicas de Blumenau.", images: [imageUrl] },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body></html>;
}
