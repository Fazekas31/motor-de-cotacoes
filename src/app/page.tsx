import { SignOut, ShieldCheck, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { BrandLogo } from "@/components/brand-logo";
import { exigirAutenticacao } from "@/lib/auth/session";
import { sair } from "./login/actions";

export default async function HomePage() {
  const { perfil } = await exigirAutenticacao();

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <BrandLogo size="sm" />
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-sm text-[#1E293B]">
              <UserCircle size={20} className="text-[#2563EB]" aria-hidden="true" />
              <span className="font-medium">{perfil.nome}</span>
              <span className="rounded-full bg-[#E9EFF8] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8] capitalize">
                {perfil.role}
              </span>
            </div>
            <form action={sair}>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
              >
                <SignOut size={16} aria-hidden="true" />
                <span>Sair</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <ShieldCheck size={28} weight="duotone" className="text-[#2563EB] shrink-0" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">
                Bem-vindo(a), {perfil.nome}
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Sessão autenticada como <strong className="text-[#1E293B]">{perfil.role}</strong> ({perfil.email}).
                Base padrão: <strong className="text-[#1E293B]">{perfil.base_id ?? "Todas"}</strong>.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
