"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type { Servico } from "@/domain/cotacao/types";
import {
  excluirServicoAction,
  salvarServicoAction,
} from "@/lib/configuracao/actions";

export function ServicosTab({
  servicos,
  onNotify,
}: {
  servicos: Servico[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [editId, setEditId] = useState("");
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState("cobertura");
  const [descricao, setDescricao] = useState("");
  const [salvando, setSalvando] = useState(false);

  function carregar(s: Servico) {
    setEditId(s.id);
    setNome(s.nome);
    setTipo(s.tipo);
    setDescricao(s.descricao ?? "");
    setEditando(true);
  }

  function limpar() {
    setEditId("");
    setNome("");
    setTipo("cobertura");
    setDescricao("");
    setEditando(false);
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const res = await salvarServicoAction({
      id: editId,
      nome,
      tipo,
      descricao,
    });
    setSalvando(false);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Serviço salvo com sucesso.");
    limpar();
    router.refresh();
  }

  async function handleExcluir(id: string) {
    const res = await excluirServicoAction(id);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Serviço removido.");
    if (editId === id) limpar();
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSalvar}
        className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            {editando ? `Editar serviço (${editId})` : "Novo serviço"}
          </h2>
          {editando && (
            <button
              type="button"
              onClick={limpar}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Criar novo
            </button>
          )}
        </div>

        <div>
          <label htmlFor="srv-id" className="block text-xs font-semibold text-[#1E293B] mb-1">
            ID
          </label>
          <input
            id="srv-id"
            required
            disabled={editando}
            value={editId}
            onChange={(e) => setEditId(e.target.value)}
            placeholder="ex: assistencia_24h"
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm disabled:bg-slate-100"
          />
        </div>

        <div>
          <label htmlFor="srv-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Nome
          </label>
          <input
            id="srv-nome"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="srv-tipo" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Tipo
          </label>
          <input
            id="srv-tipo"
            required
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            placeholder="cobertura / assistencia / beneficio"
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="srv-desc" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Descrição (opcional)
          </label>
          <textarea
            id="srv-desc"
            rows={2}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{salvando ? "Salvando..." : editando ? "Atualizar serviço" : "Salvar serviço"}</span>
        </button>
      </form>

      <div className="lg:col-span-8 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-4 py-3">Serviço</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {servicos.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{s.nome}</p>
                    <p className="text-xs text-[#64748B]">{s.id}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">{s.tipo}</td>
                  <td className="px-4 py-3 text-xs text-[#475569]">{s.descricao || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => carregar(s)}
                        aria-label={`Editar ${s.nome}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                      >
                        <PencilSimple size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExcluir(s.id)}
                        aria-label={`Excluir ${s.nome}`}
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
    </div>
  );
}
