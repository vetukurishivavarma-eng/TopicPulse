import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SwRegister } from "@/components/SwRegister";
import { env } from "@/lib/env";
import "./globals.css";

const DESCRIPTION =
  "TopicPulse turns breaking news into real-time, actionable market alerts for gold, silver, crude, indices and Indian stocks. Track what you own. Know what matters. Act first.";

export const metadata: Metadata = {
  metadataBase: new URL(env.appUrl),
  title: {
    default: "TopicPulse — News that moves your money",
    template: "%s · TopicPulse",
  },
  description: DESCRIPTION,
  applicationName: "TopicPulse",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  keywords: [
    "market alerts",
    "stock market news India",
    "gold price news",
    "crude oil news",
    "Nifty alerts",
    "portfolio news impact",
    "TopicPulse",
  ],
  openGraph: {
    title: "TopicPulse — News that moves your money",
    description: "Real-time news impact alerts for gold, silver, crude, indices and Indian stocks.",
    siteName: "TopicPulse",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "TopicPulse — News that moves your money",
    description: "Real-time news impact alerts for gold, silver, crude, indices and Indian stocks.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#070b14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
