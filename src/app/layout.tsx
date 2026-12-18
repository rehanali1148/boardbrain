import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/authContext";
import RoleSwitcherBar from "@/components/navigation/RoleSwitcherBar";
import DesktopSidebar from "@/components/navigation/DesktopSidebar";
import MobileDock from "@/components/navigation/MobileDock";
import RoleGuard from "@/components/navigation/RoleGuard";
import { Analytics } from "@vercel/analytics/next";
import RegisterSW from "@/components/pwa/RegisterSW";

export const metadata: Metadata = {
  metadataBase: new URL("https://boardbrain.schoolos.com.pk"),
  // "./" resolves to each page's own path, so every page names itself as the main URL
  // (Search Console flagged "Duplicate without user-selected canonical", Dec 2026).
  alternates: { canonical: "./" },
  title: "BoardBrain | Your Board Exam AI Guru - Matric (BSEK, AKU-EB) & Inter (BIEK)",
  description: "BoardBrain: syllabus-based Pakistani Board (BSEK Karachi & AKU-EB) academic intelligence platform and AI Guru for Matric (Class 9-10) and Inter (Class XI-XII, BIEK Karachi) students and teachers.",
  openGraph: {
    siteName: "BoardBrain",
    title: "BoardBrain | Free Matric & Inter AI Guru for Karachi Boards",
    description: "Free Class 9-12 past papers (BSEK, AKU-EB, BIEK), practice and an AI Guru that explains in English and Urdu.",
    images: [{ url: "/og-boardbrain.png", width: 1200, height: 630, alt: "BoardBrain - free Matric past papers and AI Guru" }],
    locale: "en_PK",
    type: "website",
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/boardbrain-icon.png",
    apple: "/boardbrain-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B1120",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-brand-emerald selection:text-slate-950">
        <AuthProvider>
          <div className="flex flex-col min-h-screen">
            <RoleSwitcherBar />
            <div className="flex flex-1 w-full max-w-7xl mx-auto">
              <DesktopSidebar />
              <main className="flex-1 w-full min-w-0 pb-20 md:pb-8 p-4 md:p-6 overflow-x-hidden">
                <RoleGuard>{children}</RoleGuard>
              </main>
            </div>
            <MobileDock />
          </div>
        </AuthProvider>
        <Analytics />
        <RegisterSW />

      </body>
    </html>
  );
}
