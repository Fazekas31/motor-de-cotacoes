"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type { Regional } from "@/domain/cotacao/types";
import {
  excluirRegionalAction,
  salvarRegionalAction,
} from "@/lib/configuracao/actions";
import { ESTADOS_BRASIL } from "@/lib/formatters";

export function RegionaisTab({
  regionais,
  onNotify,
}: {
  regionais: Regional[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [editId, setEditId] = useState("");
  const [editandoExistente, setEditandoExistente] = useState(false);
  const [nome, setNome] = useState("");
  const [ufs, setUfs] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  function carregarParaEdicao(reg: Regional) {
    setEditId(reg.id);
    setNome(reg.nome);
    setUfs(reg.ufs);
    setEditandoExistente(true);
  }

  function limpar() {
    setEditId("");
    setNome("");
    setUfs([]);
    setEditandoExistente(false);
  }

  function toggleUf(uf: string) {
    setUfs((prev) =>
      prev.includes(uf) ? prev.filter((item) => item !== uf) : [...prev, uf],
    );
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const res = await salvarRegionalAction({ id: editId, nome, ufs });
    setSalvando(false);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Regional salva com sucesso.");
    limpar();
    router.refresh();
  }

  async function handleExcluir(id: string) {
    const res = await excluirRegionalAction(id);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Regional removida.");
    if (editId === id) limpar();
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSalvar}
        className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            {editandoExistente ? `Editar regional (${editId})` : "Nova regional"}
          </h2>
          {editandoExistente && (
            <button
              type="button"
              onClick={limpar}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Criar nova
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-id" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Identificador (slug)
            </label>
            <input
              id="reg-id"
              required
              disabled={editandoExistente}
              value={editId}
              onChange={(e) => setEditId(e.target.value)}
              placeholder="ex: sudeste"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="reg-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Nome da regional
            </label>
            <input
              id="reg-nome"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Sudeste"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#1E293B] mb-2">
            UFs atendidas ({ufs.length})
          </span>
          <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
            {ESTADOS_BRASIL.map((uf) => {
              const ativo = ufs.includes(uf);
              return (
                <button
                  key={uf}
                  type="button"
                  onClick={() => toggleUf(uf)}
                  className={`min-h-[32px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    ativo
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-slate-100"
                  }`}
                >
                  {uf}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{salvando ? "Salvando..." : editandoExistente ? "Atualizar regional" : "Salvar regional"}</span>
        </button>
      </form>

      <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
            <tr>
              <th className="px-4 py-3">Regional</th>
              <th className="px-4 py-3">Estados (UFs)</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {regionais.map((reg) => (
              <tr key={reg.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#0F172A]">{reg.nome}</p>
                  <p className="text-xs text-[#64748B]">{reg.id}</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {reg.ufs.map((uf) => (
                      <span
                        key={uf}
                        className="rounded bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8]"
                      >
                        {uf}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => carregarParaEdicao(reg)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                      aria-label={`Editar ${reg.nome}`}
                    >
                      <PencilSimple size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExcluir(reg.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label={`Excluir ${reg.nome}`}
                    >
                      <Trash size={15} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
