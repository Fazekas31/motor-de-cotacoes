"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  FileText,
  Funnel,
  GearSix,
  House,
  List,
  PlusCircle,
  SignOut,
  UserCircle,
  X,
} from "@phosphor-icons/react";
import { BrandLogo } from "@/components/brand-logo";
import { sair } from "@/app/login/actions";
import type { PerfilUsuario } from "@/lib/auth/session";

interface NavItem {
  href: string;
  label: string;
  matchExact?: boolean;
  icon: "house" | "funnel" | "plus" | "file" | "gear";
}

function renderIcon(icon: NavItem["icon"], active: boolean) {
  const weight = active ? "fill" : "regular";
  switch (icon) {
    case "house":
      return <House size={19} weight={weight} aria-hidden="true" />;
    case "funnel":
      return <Funnel size={19} weight={weight} aria-hidden="true" />;
    case "plus":
      return <PlusCircle size={19} weight={weight} aria-hidden="true" />;
    case "file":
      return <FileText size={19} weight={weight} aria-hidden="true" />;
    case "gear":
      return <GearSix size={19} weight={weight} aria-hidden="true" />;
  }
}

export function AppShell({
  perfil,
  children,
}: {
  perfil: PerfilUsuario;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { href: "/", label: "Início", matchExact: true, icon: "house" },
    { href: "/negociacoes", label: "Funil", matchExact: true, icon: "funnel" },
    { href: "/negociacoes/nova", label: "Nova negociação", icon: "plus" },
    { href: "/cotacoes", label: "Cotações", icon: "file" },
    ...(perfil.role === "administrador"
      ? [{ href: "/configuracao", label: "Configuração", icon: "gear" as const }]
      : []),
  ];

  function isActive(item: NavItem) {
    if (item.matchExact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E8F0] bg-white">
        <div className="flex h-16 items-center border-b border-[#E2E8F0] px-5">
          <Link href="/" className="focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded-lg">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <nav aria-label="Menu principal" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
                  active
                    ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                    : "text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]"
                }`}
              >
                {renderIcon(item.icon, active)}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <UserCircle size={28} weight="duotone" className="text-[#2563EB] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#0F172A]">{perfil.nome}</p>
              <p className="truncate text-xs text-[#475569] capitalize">
                {perfil.role}
                {perfil.base_id ? ` · Base ${perfil.base_id}` : ""}
              </p>
            </div>
          </div>

          <form action={sair}>
            <button
              type="submit"
              className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
            >
              <SignOut size={16} aria-hidden="true" />
              <span>Sair da conta</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Topbar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 lg:hidden">
        <Link href="/" className="focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded-lg">
          <BrandLogo size="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/negociacoes/nova"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
          >
            <PlusCircle size={16} aria-hidden="true" />
            <span>Cotar</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] cursor-pointer"
          >
            {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-[#E2E8F0] bg-white px-4 py-3 space-y-1 lg:hidden">
          {navItems.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium min-h-[44px] ${
                  active
                    ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                    : "text-[#475569] hover:bg-slate-100"
                }`}
              >
                {renderIcon(item.icon, active)}
                <span>{item.label}</span>
              </Link>
            );
          })}
          <div className="pt-2 mt-2 border-t border-[#E2E8F0] flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#0F172A]">{perfil.nome}</p>
              <p className="truncate text-xs text-[#475569] capitalize">{perfil.role}</p>
            </div>
            <form action={sair}>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#1E293B] cursor-pointer"
              >
                <SignOut size={16} aria-hidden="true" />
                <span>Sair</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
