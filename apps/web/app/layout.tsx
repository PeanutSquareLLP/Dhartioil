import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import localFont from "next/font/local";
import { getResolvedSiteBrand } from "@/lib/site-identity/resolve";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getResolvedSiteBrand();
  const iconUrl = brand.faviconUrl || "/favicon.ico";

  return {
    icons: {
      icon: [{ url: iconUrl }],
      apple: [{ url: iconUrl }],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let locale = "en";
  try {
    locale = await getLocale();
  } catch (error) {
    // Fallback if not inside next-intl context (e.g. in /admin)
  }

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}


