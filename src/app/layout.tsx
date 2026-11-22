import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["600", "700", "800", "900"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Sublime | Camisetas personalizadas e uniformes em Palmas - TO",
    template: "%s | Sublime",
  },
  description:
    "Referência em uniformes profissionais! Camisetas personalizadas, uniformes esportivos, uniformes profissionais e camisetas para pesca em Palmas - TO.",
  keywords: [
    "uniformes Palmas",
    "camisetas personalizadas",
    "uniformes esportivos",
    "camisa de pesca",
    "uniformes profissionais",
    "Sublime",
    "Tocantins",
  ],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Sublime",
    images: ["/images/hero.png"],
  },
  icons: { icon: "/icons/logo.jpg", apple: "/icons/logo.jpg" },
};

export const viewport: Viewport = {
  themeColor: "#111111",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
