import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { SiteHeader } from "../components/SiteHeader";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Studentský kompas",
  description: "Přehled kolejí, spolubydlení, nájmu 1+kk a vlastního bytu v pěti městech. Kalkulačka a dotaz na ta čísla jsou na samostatných stránkách.",
};

export const viewport: Viewport = {
  themeColor: "#f3f4f1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="cs" className={`${jakarta.variable} antialiased`}>
      <body className="min-h-dvh bg-paper font-sans text-ink">
        <SiteHeader />
        {children}
        <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-8 text-sm font-semibold text-ink-soft">
          <p>Bez nabídky banky, realitky ani developera.</p>
          <p>Filip Jarolím</p>
        </footer>
      </body>
    </html>
  );
}
