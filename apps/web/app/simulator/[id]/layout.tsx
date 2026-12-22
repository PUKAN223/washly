export const metadata = { title: "WASHLY Simulator", manifest: null, appleWebApp: { capable: true, statusBarStyle: "black-translucent" as const, title: "WASHLY" }, other: { "apple-mobile-web-app-capable": "yes" } };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, themeColor: "#0B1B33", viewportFit: "cover" as const };
export default function L({ children }: { children: React.ReactNode }) { return children; }
