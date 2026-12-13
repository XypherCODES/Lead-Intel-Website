import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lead Intel: local business leads, installed for you",
  description:
    "Lead Intel finds local businesses, checks their websites and socials, and drafts outreach. Open source. We install it on your computer in one click; you bring your own AI key.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
