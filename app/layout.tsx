import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { Toaster } from "@/components/ui/sonner";
import { THEME_KEY } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "VPD Center – Barazimi i arkave", template: "%s – VPD Center" },
  description: "Kalkulatori për barazimin e arkave në VPD Center",
};

/** Runs before the first paint, so light mode never flashes dark. */
const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.classList.remove("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sq" className={`${geistSans.variable} dark antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
        {/* On phones it sits above the sticky save bar. */}
        <Toaster
          theme="dark"
          containerAriaLabel="Njoftime"
          position="bottom-right"
          mobileOffset={{ bottom: 88 }}
        />
      </body>
    </html>
  );
}
