import type { Metadata, Viewport } from "next";
import { Fraunces, DM_Sans } from "next/font/google";
import "./globals.css";
import PwaInit from "@/components/PwaInit";
import IdbBanner from "@/components/IdbBanner";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["300", "400"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

const metadataBase = new URL(
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000"
);

export const metadata: Metadata = {
  metadataBase,
  title: "Focus & Flow",
  description: "A calm daily focus ritual. Three tasks. One session at a time.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Focus & Flow",
  },
  openGraph: {
    title: "Focus & Flow",
    description: "A calm daily focus ritual. Three tasks. One session at a time.",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2E7D8A" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1E1C" },
  ],
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${dmSans.variable} h-full antialiased`}
      // The inline theme script below sets data-theme before hydration, so the
      // client <html> legitimately differs from the SSR output. This suppresses
      // the attribute-mismatch warning on this one element only.
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("ff_theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full">
        <PwaInit />
        <IdbBanner />
        {children}
      </body>
    </html>
  );
}
