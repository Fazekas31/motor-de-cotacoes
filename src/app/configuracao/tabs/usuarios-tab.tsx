"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Plus } from "@phosphor-icons/react";
import type { Base } from "@/domain/cotacao/types";
import type { PerfilUsuario } from "@/lib/auth/session";
import {
  atualizarPerfilAction,
  criarUsuarioAction,
} from "@/lib/configuracao/actions";

export function UsuariosTab({
  usuarios,
  bases,
  onNotify,
}: {
  usuarios: PerfilUsuario[];
  bases: Base[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [role, setRole] = useState<"vendedor" | "administrador">("vendedor");
  const [baseId, setBaseId] = useState(bases[0]?.id ?? "");
  const [criando, setCriando] = useState(false);

  async function handleCriarUsuario(e: FormEvent) {
    e.preventDefault();
    setCriando(true);
    const res = await criarUsuarioAction({
      nome,
      email,
      password,
      whatsapp,
      role,
      base_id: baseId || null,
    });
    setCriando(false);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Usuário criado e liberado para login.");
    setNome("");
    setEmail("");
    setPassword("");
    setWhatsapp("");
    router.refresh();
  }

  async function handleAtualizar(
    u: PerfilUsuario,
    patch: Partial<Pick<PerfilUsuario, "role" | "base_id" | "ativo" | "whatsapp" | "nome">>,
  ) {
    const res = await atualizarPerfilAction({
      id: u.id,
      nome: patch.nome ?? u.nome,
      whatsapp: patch.whatsapp ?? u.whatsapp,
      role: patch.role ?? u.role,
      base_id: patch.base_id !== undefined ? patch.base_id : u.base_id,
      ativo: patch.ativo ?? u.ativo,
    });
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify(`Perfil de ${u.nome} atualizado.`);
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCriarUsuario}
        className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-3.5"
      >
        <h2 className="text-base font-bold text-[#0F172A]">Novo usuário</h2>

        <div>
          <label htmlFor="usr-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Nome completo
          </label>
          <input
            id="usr-nome"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="usr-email" className="block text-xs font-semibold text-[#1E293B] mb-1">
            E-mail de acesso
          </label>
          <input
            id="usr-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="usr-pass" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Senha inicial (mín. 8 caracteres)
          </label>
          <input
            id="usr-pass"
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="usr-wpp" className="block text-xs font-semibold text-[#1E293B] mb-1">
            WhatsApp comercial
          </label>
          <input
            id="usr-wpp"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="11999990000"
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="usr-role" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Perfil
            </label>
            <select
              id="usr-role"
              value={role}
              onChange={(e) => setRole(e.target.value as "vendedor" | "administrador")}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
            >
              <option value="vendedor">Vendedor</option>
              <option value="administrador">Administrador</option>
            </select>
          </div>
          <div>
            <label htmlFor="usr-base" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Base padrão
            </label>
            <select
              id="usr-base"
              value={baseId}
              onChange={(e) => setBaseId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
            >
              <option value="">Sem base fixa</option>
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={criando}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{criando ? "Criando..." : "Criar usuário"}</span>
        </button>
      </form>

      <div className="lg:col-span-8 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-4 py-3">Usuário</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Base padrão</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {usuarios.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{u.nome}</p>
                    <p className="text-xs text-[#64748B]">{u.email}</p>
                    {u.whatsapp && <p className="text-xs text-[#475569]">WPP: {u.whatsapp}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Perfil de ${u.nome}`}
                      value={u.role}
                      onChange={(e) =>
                        void handleAtualizar(u, {
                          role: e.target.value as "vendedor" | "administrador",
                        })
                      }
                      className="min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold"
                    >
                      <option value="vendedor">Vendedor</option>
                      <option value="administrador">Administrador</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Base de ${u.nome}`}
                      value={u.base_id ?? ""}
                      onChange={(e) =>
                        void handleAtualizar(u, { base_id: e.target.value || null })
                      }
                      className="min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
                    >
                      <option value="">Sem base fixa</option>
                      {bases.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.nome}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void handleAtualizar(u, { ativo: !u.ativo })}
                      className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                        u.ativo
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {u.ativo ? "Ativo" : "Inativo"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
