import type { Metadata } from "next";
import type { ReactNode } from "react";
import journey from "../../content/journey.json";
import "./globals.css";

const { title, subtitle } = journey.profile;

export const metadata: Metadata = {
  title,
  description: subtitle,
  openGraph: { title, description: subtitle },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
