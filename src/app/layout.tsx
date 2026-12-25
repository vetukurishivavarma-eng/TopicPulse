import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TopicPulse — News that moves your money",
    template: "%s · TopicPulse",
  },
  description:
    "TopicPulse turns breaking news into real-time, actionable market alerts for gold, silver, crude, indices and Indian stocks. Track what you own. Know what matters. Act first.",
  applicationName: "TopicPulse",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "TopicPulse — News that moves your money",
    description: "Real-time news impact alerts for gold, silver, crude, indices and Indian stocks.",
    siteName: "TopicPulse",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#070b14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">{children}</body>
    </html>
  );
}
