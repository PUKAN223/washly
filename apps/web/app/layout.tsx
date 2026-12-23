import "./globals.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorker } from "@/components/Pwa";
import Splash from "@/components/Splash";
import NetBanner from "@/components/NetBanner";
import NoZoom from "@/components/NoZoom";

// LINE Seed Sans TH (SIL Open Font License), self-hosted so phones and the iPad get it too.
const thai = localFont({
  src: [
    { path: "./fonts/LINESeedSansTH_Rg.ttf", weight: "400" },
    { path: "./fonts/LINESeedSansTH.ttf", weight: "700" },
    { path: "./fonts/LINESeedSansTH_XBd.ttf", weight: "800" },
  ],
  variable: "--font-thai", display: "swap",
});

export const metadata: Metadata = { title: { default: "WASHLY", template: "%s · WASHLY" }, description: "ระบบซักผ้าอัจฉริยะ จองและติดตามเครื่องซักผ้าได้จากทุกที่", applicationName: "WASHLY", manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: "WASHLY", statusBarStyle: "default" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, themeColor: "#f8f9fb", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={thai.variable}>
      <body className="font-sans antialiased"><AuthProvider>{children}<Splash /></AuthProvider><Toaster /><NetBanner /><NoZoom /><ServiceWorker /></body>
    </html>
  );
}
