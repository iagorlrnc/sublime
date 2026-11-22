import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";
import { PLATFORM_NAME, landingUrl } from "@/lib/tenant";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["600", "700", "800", "900"],
  display: "swap",
});

/** Metadados padrão da plataforma. Sites das empresas e painéis definem os próprios. */
export const metadata: Metadata = {
  metadataBase: new URL(landingUrl("/")),
  title: {
    default: `${PLATFORM_NAME} | Catálogo online, orçamento com PIX e provador 3D para confecções`,
    template: `%s | ${PLATFORM_NAME}`,
  },
  description:
    "Plataforma para confecções de uniformes: site com catálogo, orçamento em PDF com cobrança via PIX, provador virtual 3D e painel de gestão.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: PLATFORM_NAME,
  },
  icons: { icon: "/icons/plataforma.svg" },
};

export const viewport: Viewport = {
  themeColor: "#1d1fd8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
