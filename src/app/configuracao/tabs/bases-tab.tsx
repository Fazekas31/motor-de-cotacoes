"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type { Base, Regional } from "@/domain/cotacao/types";
import { excluirBaseAction, salvarBaseAction } from "@/lib/configuracao/actions";

export function BasesTab({
  bases,
  regionais,
  onNotify,
}: {
  bases: Base[];
  regionais: Regional[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [editId, setEditId] = useState("");
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState("");
  const [publico, setPublico] = useState("interno");
  const [regionaisSel, setRegionaisSel] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  function carregar(base: Base) {
    setEditId(base.id);
    setNome(base.nome);
    setPublico(base.publico);
    setRegionaisSel(base.regionais);
    setEditando(true);
  }

  function limpar() {
    setEditId("");
    setNome("");
    setPublico("interno");
    setRegionaisSel([]);
    setEditando(false);
  }

  function toggleRegional(regId: string) {
    setRegionaisSel((prev) =>
      prev.includes(regId) ? prev.filter((r) => r !== regId) : [...prev, regId],
    );
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const res = await salvarBaseAction({
      id: editId,
      nome,
      publico,
      regionais: regionaisSel,
    });
    setSalvando(false);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Base salva com sucesso.");
    limpar();
    router.refresh();
  }

  async function handleExcluir(id: string) {
    const res = await excluirBaseAction(id);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Base removida.");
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
            {editando ? `Editar base (${editId})` : "Nova base"}
          </h2>
          {editando && (
            <button
              type="button"
              onClick={limpar}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Criar nova
            </button>
          )}
        </div>

        <div>
          <label htmlFor="base-id" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Identificador (slug)
          </label>
          <input
            id="base-id"
            required
            disabled={editando}
            value={editId}
            onChange={(e) => setEditId(e.target.value)}
            placeholder="ex: ligados-sp"
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm disabled:bg-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="base-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Nome
            </label>
            <input
              id="base-nome"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ligados SP"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="base-publico" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Público
            </label>
            <input
              id="base-publico"
              required
              value={publico}
              onChange={(e) => setPublico(e.target.value)}
              placeholder="interno / parceiro"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#1E293B] mb-2">
            Regionais que esta base atende
          </span>
          <div className="space-y-1.5">
            {regionais.map((r) => (
              <label
                key={r.id}
                className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={regionaisSel.includes(r.id)}
                  onChange={() => toggleRegional(r.id)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span className="font-semibold text-[#0F172A]">{r.nome}</span>
                <span className="text-[#64748B]">({r.ufs.join(", ")})</span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{salvando ? "Salvando..." : editando ? "Atualizar base" : "Salvar base"}</span>
        </button>
      </form>

      <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
            <tr>
              <th className="px-4 py-3">Base</th>
              <th className="px-4 py-3">Público</th>
              <th className="px-4 py-3">Regionais</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {bases.map((base) => (
              <tr key={base.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#0F172A]">{base.nome}</p>
                  <p className="text-xs text-[#64748B]">{base.id}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#475569]">{base.publico}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {base.regionais.map((r) => (
                      <span
                        key={r}
                        className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#1E293B]"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => carregar(base)}
                      aria-label={`Editar ${base.nome}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                    >
                      <PencilSimple size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExcluir(base.id)}
                      aria-label={`Excluir ${base.nome}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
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
