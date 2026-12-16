"use client";

import { useState } from "react";
import { Check, Copy, Printer, WhatsappLogo } from "@phosphor-icons/react";
import { construirLinkWhatsApp, formatarNumeroCotacao } from "@/lib/formatters";

interface PropostaActionsProps {
  numero: number;
  vendedorNome: string;
  vendedorWhatsapp: string;
  clienteNome: string;
  veiculoResumo: string;
  planoEscolhidoNome: string | null;
  mensalidadeFinalTexto: string | null;
}

export function PropostaActions({
  numero,
  vendedorNome,
  vendedorWhatsapp,
  clienteNome,
  veiculoResumo,
  planoEscolhidoNome,
  mensalidadeFinalTexto,
}: PropostaActionsProps) {
  const [copiado, setCopiado] = useState(false);

  function montarUrlAtual() {
    if (typeof window === "undefined") return "";
    return window.location.href;
  }

  function handleWhatsApp() {
    const url = montarUrlAtual();
    const detalhePlano =
      planoEscolhidoNome && mensalidadeFinalTexto
        ? ` no plano ${planoEscolhidoNome} (${mensalidadeFinalTexto}/mês)`
        : "";
    const mensagem = `Olá ${vendedorNome}! Sou ${clienteNome} e estou vendo a proposta ${formatarNumeroCotacao(
      numero,
    )} para o ${veiculoResumo}${detalhePlano}. Podemos seguir com a proteção? Link: ${url}`;

    const href = construirLinkWhatsApp(vendedorWhatsapp, mensagem);
    window.open(href, "_blank", "noopener,noreferrer");
  }

  async function handleCopiarLink() {
    const url = montarUrlAtual();
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  function handleImprimir() {
    window.print();
  }

  const temWhatsapp = vendedorWhatsapp.replace(/\D/g, "").length >= 8;

  return (
    <div className="print:hidden flex flex-col sm:flex-row sm:items-center gap-3">
      {temWhatsapp ? (
        <button
          type="button"
          onClick={handleWhatsApp}
          className="inline-flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full bg-[#16A34A] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#16A34A] cursor-pointer"
        >
          <WhatsappLogo size={20} weight="fill" aria-hidden="true" />
          <span>Falar com o vendedor no WhatsApp</span>
        </button>
      ) : null}

      <button
        type="button"
        onClick={handleCopiarLink}
        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#1E293B] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
      >
        {copiado ? (
          <Check size={18} className="text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy size={18} aria-hidden="true" />
        )}
        <span>{copiado ? "Link copiado!" : "Copiar link"}</span>
      </button>

      <button
        type="button"
        onClick={handleImprimir}
        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#1E293B] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
      >
        <Printer size={18} aria-hidden="true" />
        <span>Imprimir / Salvar PDF</span>
      </button>
    </div>
  );
}
