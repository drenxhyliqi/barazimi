import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "VPD Store – Barazimi i arkës", template: "%s – VPD Store" },
  description: "Kalkulatori për barazimin e arkës në VPD Store",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sq" className={`${geistSans.variable} antialiased`}>
      <body>
        <AppShell>{children}</AppShell>
        <Toaster theme="light" richColors containerAriaLabel="Njoftime" position="top-center" />
      </body>
    </html>
  );
}
