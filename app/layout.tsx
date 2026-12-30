import type { Metadata, Viewport } from "next";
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

/** Lets the bottom bar reach the edge on phones without a home button; it adds its own space. */
export const viewport: Viewport = { viewportFit: "cover" };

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
        {/* On phones it sits above the bottom bar. */}
        <Toaster
          theme="dark"
          containerAriaLabel="Njoftime"
          position="bottom-right"
          mobileOffset={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}
        />
      </body>
    </html>
  );
}
