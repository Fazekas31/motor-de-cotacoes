import { redirect } from "next/navigation";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { BrandLogo } from "@/components/brand-logo";
import { obterUsuarioAtual } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const atual = await obterUsuarioAtual();
  if (atual) {
    redirect("/");
  }

  const params = await searchParams;
  const nextPath = params.next ?? "/";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#F8FAFC] via-[#EFF6FF] to-[#E9EFF8] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <BrandLogo size="lg" />
          <p className="text-sm text-[#475569] max-w-xs">
            Acesse a plataforma comercial para cotar planos, emitir propostas e gerenciar negociações.
          </p>
        </div>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">Entrar na sua conta</h1>
              <p className="text-xs text-[#475569] mt-0.5">
                Ambiente protegido para equipe comercial e administração
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <ShieldCheck size={22} weight="duotone" aria-hidden="true" />
            </span>
          </div>

          <LoginForm nextPath={nextPath} />
        </section>

        <p className="text-center text-xs text-[#475569]">
          Veloce Proteção Veicular · Motor de Cotações
        </p>
      </div>
    </main>
  );
}
