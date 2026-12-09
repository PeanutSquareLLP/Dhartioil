import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { getResolvedSiteBrand } from "@/lib/site-identity/resolve";
import "./globals.css";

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
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}


