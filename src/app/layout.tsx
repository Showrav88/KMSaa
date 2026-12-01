import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Apparel KMS Portal",
  description: "Self-learning apparel & accessories classification engine",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}