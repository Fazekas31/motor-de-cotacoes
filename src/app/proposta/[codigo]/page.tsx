import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  CalendarCheck,
  Car,
  CheckCircle,
  MapPin,
  Phone,
  RadioButton,
  ShieldCheck,
  User,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { BrandLogo } from "@/components/brand-logo";
import type { RetratoCotacao } from "@/lib/cotacao/snapshot";
import {
  dataHojeSaoPauloIso,
  formatarCentavos,
  formatarDataBr,
  formatarNumeroCotacao,
} from "@/lib/formatters";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PropostaActions } from "./proposta-actions";

interface CotacaoPublicaRow {
  numero: number;
  codigo_publico: string;
  status: "ok" | "fora_da_tabela";
  valida_ate: string | null;
  retrato: RetratoCotacao;
}

async function carregarPropostaPublica(codigo: string): Promise<CotacaoPublicaRow | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("cotacoes")
    .select("numero, codigo_publico, status, valida_ate, retrato")
    .eq("codigo_publico", codigo)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as unknown as CotacaoPublicaRow;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ codigo: string }>;
}): Promise<Metadata> {
  const { codigo } = await params;
  const row = await carregarPropostaPublica(codigo);
  if (!row) {
    return { title: "Proposta não encontrada · Veloce Proteção Veicular" };
  }
  return {
    title: `Proposta ${formatarNumeroCotacao(row.numero)} · ${row.retrato.veiculo.marca} ${row.retrato.veiculo.modelo} | Veloce Proteção Veicular`,
    description: `Documento oficial de cotação ${formatarNumeroCotacao(row.numero)} para ${row.retrato.cliente.nome}.`,
  };
}

export default async function PropostaPublicaPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const row = await carregarPropostaPublica(codigo);

  if (!row) {
    notFound();
  }

  const retrato = row.retrato;
  const validaAte = row.valida_ate ?? retrato.valida_ate;
  const hojeIso = dataHojeSaoPauloIso();
  const expirada = validaAte < hojeIso;

  const planoEscolhido =
    retrato.status === "ok"
      ? retrato.planos.find((p) => p.escolhido) ?? retrato.planos[0] ?? null
      : null;

  const veiculoResumo = `${retrato.veiculo.marca} ${retrato.veiculo.modelo} (${retrato.veiculo.ano_modelo})`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-4 px-3 sm:py-8 sm:px-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-[1200px] space-y-5">
        {/* Documento Oficial Header */}
        <header className="print-avoid-break overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm print:shadow-none">
          <div className="bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#1D4ED8] px-5 py-5 sm:px-8 sm:py-6 text-white">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <BrandLogo variant="light" size="md" />
              <div className="flex flex-wrap items-center gap-2 sm:text-right">
                <span className="inline-flex items-center rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-sm">
                  Proposta Oficial {formatarNumeroCotacao(row.numero)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    expirada
                      ? "bg-red-100 text-red-900"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  <CalendarCheck size={14} weight="bold" aria-hidden="true" />
                  <span>
                    {expirada
                      ? `Expirada em ${formatarDataBr(validaAte)}`
                      : `Válida até ${formatarDataBr(validaAte)}`}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Barra de ações interativas */}
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 sm:px-8 print:hidden">
            <PropostaActions
              numero={row.numero}
              vendedorNome={retrato.vendedor.nome}
              vendedorWhatsapp={retrato.vendedor.whatsapp}
              clienteNome={retrato.cliente.nome}
              veiculoResumo={veiculoResumo}
              planoEscolhidoNome={planoEscolhido?.nome ?? null}
              mensalidadeFinalTexto={
                planoEscolhido ? formatarCentavos(planoEscolhido.mensalidade_final_centavos) : null
              }
            />
          </div>

          {/* Resumo Cliente & Veículo */}
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
            <div className="p-5 sm:px-8 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                <User size={16} weight="bold" aria-hidden="true" />
                <span>Dados do proponente</span>
              </div>
              <div>
                <p className="text-lg font-bold text-[#0F172A]">{retrato.cliente.nome}</p>
                <p className="text-sm text-[#475569] mt-0.5">{retrato.cliente.celular}</p>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#475569]">
                <span>
                  Data da cotação: <strong className="text-[#0F172A]">{formatarDataBr(retrato.data_cotacao)}</strong>
                </span>
                <span>
                  Validade: <strong className="text-[#0F172A]">{formatarDataBr(validaAte)}</strong>
                </span>
              </div>
            </div>

            <div className="p-5 sm:px-8 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                <Car size={16} weight="bold" aria-hidden="true" />
                <span>Veículo avaliado</span>
              </div>
              <div>
                <p className="text-lg font-bold text-[#0F172A]">
                  {retrato.veiculo.marca} {retrato.veiculo.modelo}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#475569]">
                  <span>Ano: <strong className="text-[#0F172A]">{retrato.veiculo.ano_modelo}</strong></span>
                  {retrato.veiculo.placa && (
                    <span>Placa: <strong className="text-[#0F172A] uppercase">{retrato.veiculo.placa}</strong></span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={14} aria-hidden="true" />
                    UF: <strong className="text-[#0F172A]">{retrato.veiculo.uf}</strong>
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#475569]">
                <span>
                  Valor FIPE:{" "}
                  <strong className="text-[#0F172A] tabular-nums">
                    {formatarCentavos(retrato.veiculo.valor_fipe_centavos)}
                  </strong>
                </span>
                <span>
                  Regional: <strong className="text-[#0F172A]">{retrato.regional_nome}</strong>
                </span>
                {retrato.categoria_nome && (
                  <span>
                    Categoria: <strong className="text-[#0F172A]">{retrato.categoria_nome}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Fora da Tabela */}
        {retrato.status === "fora_da_tabela" && (
          <section className="print-avoid-break rounded-2xl border border-amber-300 bg-amber-50 p-6 sm:p-8 shadow-sm">
            <div className="flex items-start gap-3">
              <WarningCircle size={26} weight="fill" className="text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <h1 className="text-lg font-bold text-amber-950">
                  Veículo fora da cobertura padrão da tabela
                </h1>
                <p className="text-sm text-amber-900">{retrato.mensagem}</p>
                <div className="flex flex-wrap gap-4 pt-1 text-xs text-amber-900">
                  {retrato.teto_centavos !== null && (
                    <span>
                      Teto da categoria:{" "}
                      <strong className="tabular-nums">{formatarCentavos(retrato.teto_centavos)}</strong>
                    </span>
                  )}
                  {retrato.cobre_desde !== null && (
                    <span>Ano mínimo aceito: <strong>{retrato.cobre_desde}</strong></span>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Cotação dentro da tabela */}
        {retrato.status === "ok" && (
          <>
            {/* Condições gerais: Participação, Adesão, Rastreador, Cupom */}
            <section className="print-avoid-break rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm print:shadow-none">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#475569] mb-4">
                Condições do enquadramento
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <span className="text-xs text-[#475569]">Participação (Cota de evento)</span>
                  <p className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                    {formatarCentavos(retrato.participacao.valor_centavos)}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {retrato.participacao.tipo === "percentual" && retrato.participacao.bps
                      ? `${retrato.participacao.bps / 100}% sobre a tabela FIPE`
                      : "Valor fixo da faixa"}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <span className="text-xs text-[#475569]">Adesão do plano selecionado</span>
                  <p className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                    {formatarCentavos(retrato.adesao_final_centavos)}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                    {retrato.adesao_final_centavos !== retrato.adesao_original_centavos
                      ? `Valor original de tabela: ${formatarCentavos(retrato.adesao_original_centavos)}`
                      : "Valor padrão da tabela"}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <span className="text-xs text-[#475569]">Rastreador / Telemetria</span>
                  <p className="mt-1 text-base font-bold text-[#0F172A]">
                    {retrato.cobra_rastreador ? "Obrigatório para este veículo" : "Não obrigatório"}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {retrato.cobra_rastreador
                      ? "Instalação prevista conforme faixa de proteção"
                      : "Dispensado na faixa atual"}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <span className="text-xs text-[#475569]">Desconto comercial</span>
                  <p className="mt-1 text-base font-bold text-[#0F172A]">
                    {retrato.cupom_pct ? `Cupom de ${retrato.cupom_pct}% aplicado` : "Tabela vigente"}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Válido até {formatarDataBr(validaAte)}
                  </p>
                </div>
              </div>
            </section>

            {/* Planos cotados */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Planos disponíveis para o seu veículo
                </h2>
                <p className="text-xs text-[#475569]">
                  Faixa FIPE: <strong className="tabular-nums">{formatarCentavos(retrato.faixa[0])} – {formatarCentavos(retrato.faixa[1])}</strong>
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {retrato.planos.map((plano) => {
                  const adicionaisMarcados = plano.adicionais.filter((a) => a.marcado);
                  const precoAlterado =
                    plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;
                  const adesaoAlterada =
                    plano.adesao_final_centavos !== plano.adesao_original_centavos;

                  return (
                    <article
                      key={plano.plano}
                      className={`print-avoid-break flex flex-col rounded-2xl border p-6 bg-white shadow-sm print:shadow-none ${
                        plano.escolhido
                          ? "border-[#2563EB] ring-2 ring-[#2563EB]/20"
                          : "border-[#E2E8F0]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-xl font-bold text-[#0F172A]">{plano.nome}</h3>
                          <p className="text-xs text-[#475569] mt-1">{plano.descricao}</p>
                        </div>
                        {plano.escolhido ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white">
                            <CheckCircle size={14} weight="fill" aria-hidden="true" />
                            <span>Plano escolhido</span>
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-[#475569]">
                            <RadioButton size={13} aria-hidden="true" />
                            <span>Opção</span>
                          </span>
                        )}
                      </div>

                      {/* Bloco de Preços */}
                      <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-[#475569]">Mensalidade</span>
                          {precoAlterado && (
                            <span className="text-xs text-[#64748B] line-through tabular-nums">
                              {formatarCentavos(plano.mensalidade_original_centavos)}
                            </span>
                          )}
                        </div>
                        <p className="text-3xl font-bold text-[#0F172A] tabular-nums">
                          {formatarCentavos(plano.mensalidade_final_centavos)}
                          <span className="text-sm font-normal text-[#475569]">/mês</span>
                        </p>

                        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
                          <span className="text-[#475569]">Taxa de adesão</span>
                          <span className="font-bold text-[#0F172A] tabular-nums">
                            {adesaoAlterada && (
                              <span className="mr-1.5 font-normal text-[#64748B] line-through">
                                {formatarCentavos(plano.adesao_original_centavos)}
                              </span>
                            )}
                            {formatarCentavos(plano.adesao_final_centavos)}
                          </span>
                        </div>
                      </div>

                      {/* Adicionais contratados */}
                      {adicionaisMarcados.length > 0 && (
                        <div className="mt-4 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 space-y-1.5">
                          <p className="text-xs font-bold uppercase tracking-wide text-[#1E3A8A]">
                            Adicionais incluídos nesta proposta
                          </p>
                          <ul className="space-y-1 text-xs text-[#1E3A8A]">
                            {adicionaisMarcados.map((ad) => (
                              <li key={ad.id} className="flex items-center justify-between gap-2">
                                <span>+ {ad.nome}</span>
                                <span className="font-semibold tabular-nums">
                                  {formatarCentavos(ad.preco_centavos)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Serviços e coberturas congelados */}
                      <div className="mt-5 pt-4 border-t border-[#E2E8F0] space-y-2 flex-1">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                          Coberturas e serviços incluídos ({plano.servicos.length})
                        </p>
                        <ul className="space-y-2 text-sm text-[#1E293B]">
                          {plano.servicos.map((s) => (
                            <li key={s.id} className="flex items-start gap-2">
                              <ShieldCheck
                                size={17}
                                weight="fill"
                                className="text-[#2563EB] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{s.texto}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Rodapé do consultor + CTA */}
        <footer className="print-avoid-break rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm print:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                Consultor responsável
              </p>
              <p className="text-base font-bold text-[#0F172A]">{retrato.vendedor.nome}</p>
              {retrato.vendedor.whatsapp && (
                <p className="inline-flex items-center gap-1.5 text-sm text-[#475569]">
                  <Phone size={15} aria-hidden="true" />
                  <span>{retrato.vendedor.whatsapp}</span>
                </p>
              )}
            </div>

            <div className="text-xs text-[#475569] sm:text-right space-y-1">
              <p className="font-semibold text-[#0F172A]">Veloce Proteção Veicular</p>
              <p>
                Proposta {formatarNumeroCotacao(row.numero)} · Emitida em{" "}
                {formatarDataBr(retrato.data_cotacao)} · Condições garantidas até{" "}
                {formatarDataBr(validaAte)}.
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
