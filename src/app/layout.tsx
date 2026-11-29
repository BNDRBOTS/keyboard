import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RETROTERM — 3D Keyboard AI Terminal",
  description:
    "A 3D keyboard built with React Three Fiber. Chat in real time with an AI assistant through a retro CRT terminal overlay.",
};

export const viewport: Viewport = {
  themeColor: "#050806",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-black text-[#39ff88] antialiased">{children}</body>
    </html>
  );
}
