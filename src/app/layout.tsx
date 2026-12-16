import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Veloce Proteção Veicular — Motor de Cotações",
  description:
    "Sistema comercial de proteção veicular: negociações, cotações com tabelas reais e propostas digitais.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${plusJakartaSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F8FAFC] text-[#1E293B] font-sans flex flex-col">
        {children}
      </body>
    </html>
  );
}
