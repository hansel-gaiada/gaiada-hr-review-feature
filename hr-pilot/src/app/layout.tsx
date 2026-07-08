import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gaiada · People & Performance",
  description: "Gaia Digital Agency — mid-year assessment portal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col" style={{ background: "var(--surface-page)" }}>
        {children}
      </body>
    </html>
  );
}
