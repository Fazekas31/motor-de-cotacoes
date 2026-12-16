"use client";

import { useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";

export interface VeiculoListaResumo {
  lista_id: string;
  categoria: string;
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes_count: number;
  versoes_amostra: string[];
}

export function VeiculosTab({ registros }: { registros: VeiculoListaResumo[] }) {
  const [busca, setBusca] = useState("");
  const [listaFiltro, setListaFiltro] = useState("todas");

  const listas = Array.from(new Set(registros.map((r) => r.lista_id))).sort();

  const filtrados = registros.filter((r) => {
    if (listaFiltro !== "todas" && r.lista_id !== listaFiltro) return false;
    const q = busca.trim().toLowerCase();
    if (!q) return true;
    const alvo = [
      r.lista_id,
      r.categoria,
      r.marca,
      ...r.familias,
      ...r.versoes_amostra,
    ]
      .join(" ")
      .toLowerCase();
    return alvo.includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4 text-xs text-[#1E3A8A]">
        Lista importada do catálogo (somente consulta): {registros.length} grupos marca/categoria indexados para enquadramento automático.
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlass
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Consultar marca, família, categoria ou versão..."
            aria-label="Consultar veículos importados"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm"
          />
        </div>

        <select
          value={listaFiltro}
          onChange={(e) => setListaFiltro(e.target.value)}
          aria-label="Filtrar por lista"
          className="min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          <option value="todas">Todas as listas ({listas.length})</option>
          {listas.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="max-h-[560px] overflow-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569] sticky top-0">
              <tr>
                <th className="px-4 py-3">Lista</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Marca</th>
                <th className="px-4 py-3">Ano mín.</th>
                <th className="px-4 py-3">Famílias / Versões</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtrados.slice(0, 150).map((r) => (
                <tr key={`${r.lista_id}-${r.categoria}-${r.marca}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs font-medium text-[#475569]">{r.lista_id}</td>
                  <td className="px-4 py-3 text-xs capitalize text-[#0F172A]">{r.categoria}</td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{r.marca}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#475569]">
                    {r.ano_minimo ?? "Sem limite"}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {r.familias.length > 0 && (
                      <span className="block font-medium text-[#1E293B]">
                        Famílias: {r.familias.join(", ")}
                      </span>
                    )}
                    <span>{r.versoes_count} versões específicas</span>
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
