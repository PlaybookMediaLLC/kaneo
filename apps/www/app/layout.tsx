import { brand } from "@kaneo/branding";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@/components/landing/analytics";
import { MessengerWidget } from "@/components/landing/messenger-widget";
import { ThemeSync } from "@/components/landing/theme-sync";
import { home } from "@/lib/home";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import "./globals.css";

// Geist through next/font: preloaded, with a fallback sized to its metrics, so text doesn't
// reflow when the web font arrives (it moved whole pages on slow phones).
const geist = localFont({
  src: "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: "Arial",
});

const siteTitle = home.seo.title;
const siteDescription = home.seo.description;

export const viewport: Viewport = {
  themeColor: "#090909",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://kaneo.app"),
  title: {
    default: siteTitle,
    template: "%s | Kaneo",
  },
  description: siteDescription,
  keywords: [
    brand.name,
    "customer support software",
    "shared inbox",
    "help center",
    "feedback board",
    "product roadmap",
    "changelog",
    "AI support agent",
  ],
  applicationName: "Kaneo",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "https://kaneo.app",
    siteName: "Kaneo",
    title: siteTitle,
    description: siteDescription,
    images: [
      {
        url: "/images/og/site.png",
        width: 1200,
        height: 630,
        alt: "Kaneo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/images/og/site.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
  category: "productivity",
  creator: "Kaneo",
  publisher: "Kaneo",
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Kaneo",
    url: "https://kaneo.app",
    logo: "https://kaneo.app/logo-512.png",
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Kaneo",
    url: "https://kaneo.app",
    inLanguage: "en",
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Kaneo",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: siteDescription,
    url: "https://kaneo.app",
    image: "https://kaneo.app/images/og/site.png",
    offers: [
      { name: "Starter", price: "10" },
      { name: "Growth", price: "40" },
      { name: "Business", price: "120" },
    ].map((offer) => ({
      "@type": "Offer",
      name: `Kaneo ${offer.name}`,
      price: offer.price,
      priceCurrency: "USD",
      url: "https://kaneo.app/pricing",
    })),
  },
];

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`dark ${geist.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          // eslint-disable-next-line react/no-danger -- Apply the theme before the page paints, including when JavaScript bundles load slowly.
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var stored = null;
                try {
                  stored = localStorage.getItem('${THEME_STORAGE_KEY}');
                } catch (e) {}
                var isDark = stored !== 'light';
                document.documentElement.classList.toggle('dark', isDark);
                document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
              })();
            `,
          }}
        />
      </head>
      <body>
        <ThemeSync />
        {children}
        <MessengerWidget />
        <Analytics />
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger -- JSON-LD structured data must be inlined as a script tag for search engines to parse.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
