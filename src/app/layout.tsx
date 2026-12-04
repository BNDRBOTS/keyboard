import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import PwaRegister from "@/components/PwaRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "RETROTERM — 3D Keyboard AI Terminal",
  description:
    "A 3D keyboard built with React Three Fiber. Chat in real time with an AI assistant through a retro CRT terminal overlay.",
  manifest: "/manifest.webmanifest",
  applicationName: "KEYS-9000",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KEYS-9000",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#050806",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-black text-[#39ff88] antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
