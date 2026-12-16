import { randomBytes } from "node:crypto";
import { z } from "zod";
import { adicionarDiasIso } from "@/domain/cotacao/math";
import type {
  AdicionalCotado,
  Catalogo,
  CotacaoForaDaTabela,
  CotacaoOk,
  CotacaoResultado,
  MotivoForaDaTabela,
  ParticipacaoCalculada,
  ServicoResolvido,
  TipoVeiculo,
} from "@/domain/cotacao/types";

export const novaCotacaoSchema = z.object({
  negociacao_id: z.string().uuid().optional().nullable(),
  cliente_nome: z.string().trim().min(2, "Informe o nome do cliente"),
  cliente_celular: z.string().trim().min(8, "Informe o celular com DDD"),
  cliente_email: z
    .union([z.string().trim().email("E-mail inválido"), z.literal("")])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  veiculo_placa: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val ? val.toUpperCase().replace(/[^A-Z0-9]/g, "") : "")),
  veiculo_tipo: z.enum(["carro", "moto", "caminhao"]),
  veiculo_marca: z.string().trim().min(1, "Informe a marca do veículo"),
  veiculo_modelo: z.string().trim().min(1, "Informe o modelo do veículo"),
  veiculo_ano: z.number().int().min(1950, "Ano inválido").max(2030, "Ano inválido"),
  veiculo_fipe_centavos: z.number().int().positive("Informe o valor FIPE em reais"),
  veiculo_uf: z
    .string()
    .trim()
    .length(2, "Informe a UF com 2 letras")
    .transform((val) => val.toUpperCase()),
  base_id: z.string().trim().min(1, "Selecione a base de atendimento"),
  data_cotacao: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data da cotação deve estar no formato AAAA-MM-DD"),
  plano_escolhido: z.string().trim().optional().nullable(),
  adicionais: z.record(z.string(), z.array(z.string())).optional().default({}),
  adesoes: z
    .record(z.string(), z.number().int().min(0, "Adesão combinada não pode ser negativa"))
    .optional()
    .default({}),
  cupom_pct: z
    .union([z.literal(5), z.literal(10), z.literal(15)])
    .optional()
    .nullable()
    .default(null),
  observacoes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type NovaCotacaoInput = z.input<typeof novaCotacaoSchema>;
export type NovaCotacaoParsed = z.output<typeof novaCotacaoSchema>;

export interface PlanoCongelado {
  plano: string;
  nome: string;
  descricao: string;
  servicos: ServicoResolvido[];
  adicionais: AdicionalCotado[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  escolhido: boolean;
}

export interface RetratoBase {
  versao: 1;
  data_cotacao: string;
  valida_ate: string;
  emitido_em: string;
  base_id: string;
  base_nome: string;
  vendedor: {
    id: string;
    nome: string;
    whatsapp: string;
  };
  cliente: {
    nome: string;
    celular: string;
    email: string | null;
  };
  veiculo: {
    placa: string;
    tipo: TipoVeiculo;
    marca: string;
    modelo: string;
    ano_modelo: number;
    valor_fipe_centavos: number;
    uf: string;
  };
}

export interface RetratoCotacaoOk extends RetratoBase {
  status: "ok";
  regional: string;
  regional_nome: string;
  tabela: string;
  tabela_nome: string;
  categoria: string;
  categoria_nome: string;
  faixa: [number, number];
  participacao: ParticipacaoCalculada;
  cobra_rastreador: boolean;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  cupom_pct: number | null;
  plano_escolhido: string | null;
  planos: PlanoCongelado[];
}

export interface RetratoCotacaoForaDaTabela extends RetratoBase {
  status: "fora_da_tabela";
  regional: string;
  regional_nome: string;
  tabela: string | null;
  tabela_nome: string | null;
  categoria: string | null;
  categoria_nome: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
  planos: [];
}

export type RetratoCotacao = RetratoCotacaoOk | RetratoCotacaoForaDaTabela;

export interface RegistroCotacaoPersistivel {
  codigo_publico: string;
  status: "ok" | "fora_da_tabela";
  data_cotacao: string;
  valida_ate: string;
  regional_id: string | null;
  tabela_id: string | null;
  categoria_id: string | null;
  motivo_fora_tabela: MotivoForaDaTabela | null;
  plano_escolhido: string | null;
  mensalidade_final_centavos: number | null;
  adesao_original_centavos: number | null;
  adesao_final_centavos: number | null;
  participacao_centavos: number | null;
  retrato: RetratoCotacao;
}

export function gerarCodigoPublico(): string {
  return randomBytes(6).toString("hex");
}

function montarPlanosCongelados(
  resultado: CotacaoOk,
  planoEscolhido: string | null,
): PlanoCongelado[] {
  return resultado.planos.map((planoCotado) => ({
    plano: planoCotado.plano,
    nome: planoCotado.nome,
    descricao: planoCotado.descricao,
    servicos: planoCotado.servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      detalhe: s.detalhe,
      texto: s.texto,
    })),
    adicionais: planoCotado.adicionais_disponiveis.map((ad) => ({
      id: ad.id,
      nome: ad.nome,
      preco_centavos: ad.preco_centavos,
      marcado: ad.marcado,
    })),
    mensalidade_original_centavos: planoCotado.mensalidade_original_centavos,
    adicionais_centavos: planoCotado.adicionais_centavos,
    cupom_pct: planoCotado.cupom_pct,
    mensalidade_final_centavos: planoCotado.mensalidade_final_centavos,
    adesao_original_centavos: planoCotado.adesao_original_centavos,
    adesao_final_centavos: planoCotado.adesao_final_centavos,
    escolhido: planoEscolhido !== null && planoCotado.plano === planoEscolhido,
  }));
}

export function montarRegistroCotacao(params: {
  entrada: NovaCotacaoParsed;
  resultado: Exclude<CotacaoResultado, { status: "erro" }>;
  catalogo: Catalogo;
  vendedor: { id: string; nome: string; whatsapp: string };
  emitidoEmIso?: string;
}): RegistroCotacaoPersistivel {
  const { entrada, resultado, catalogo, vendedor } = params;
  const emitidoEmIso = params.emitidoEmIso ?? new Date().toISOString();

  const regionalById = new Map(catalogo.regionais.map((r) => [r.id, r]));
  const baseById = new Map(catalogo.bases.map((b) => [b.id, b]));
  const tabelaById = new Map(catalogo.tabelas.map((t) => [t.id, t]));
  const categoriaById = new Map(catalogo.categorias.map((c) => [c.id, c]));

  const baseNome = baseById.get(entrada.base_id)?.nome ?? entrada.base_id;
  const validaAte =
    resultado.status === "ok"
      ? resultado.valida_ate
      : adicionarDiasIso(entrada.data_cotacao, 7);

  const baseRetrato: RetratoBase = {
    versao: 1,
    data_cotacao: entrada.data_cotacao,
    valida_ate: validaAte,
    emitido_em: emitidoEmIso,
    base_id: entrada.base_id,
    base_nome: baseNome,
    vendedor: {
      id: vendedor.id,
      nome: vendedor.nome,
      whatsapp: vendedor.whatsapp,
    },
    cliente: {
      nome: entrada.cliente_nome,
      celular: entrada.cliente_celular,
      email: entrada.cliente_email ?? null,
    },
    veiculo: {
      placa: entrada.veiculo_placa,
      tipo: entrada.veiculo_tipo,
      marca: entrada.veiculo_marca,
      modelo: entrada.veiculo_modelo,
      ano_modelo: entrada.veiculo_ano,
      valor_fipe_centavos: entrada.veiculo_fipe_centavos,
      uf: entrada.veiculo_uf,
    },
  };

  if (resultado.status === "ok") {
    const planoEscolhido =
      entrada.plano_escolhido &&
      resultado.planos.some((p) => p.plano === entrada.plano_escolhido)
        ? entrada.plano_escolhido
        : resultado.planos[0]?.plano ?? null;

    const planosCongelados = montarPlanosCongelados(resultado, planoEscolhido);
    const planoSelecionado =
      planosCongelados.find((p) => p.escolhido) ?? planosCongelados[0] ?? null;

    const retrato: RetratoCotacaoOk = {
      ...baseRetrato,
      status: "ok",
      regional: resultado.regional,
      regional_nome: regionalById.get(resultado.regional)?.nome ?? resultado.regional,
      tabela: resultado.tabela,
      tabela_nome: tabelaById.get(resultado.tabela)?.nome ?? resultado.tabela,
      categoria: resultado.categoria,
      categoria_nome: categoriaById.get(resultado.categoria)?.nome ?? resultado.categoria,
      faixa: [resultado.faixa[0], resultado.faixa[1]],
      participacao: { ...resultado.participacao },
      cobra_rastreador: resultado.cobra_rastreador,
      adesao_original_centavos: resultado.adesao_original_centavos,
      adesao_final_centavos: resultado.adesao_final_centavos,
      cupom_pct: resultado.cupom_pct,
      plano_escolhido: planoEscolhido,
      planos: planosCongelados,
    };

    return {
      codigo_publico: gerarCodigoPublico(),
      status: "ok",
      data_cotacao: entrada.data_cotacao,
      valida_ate: validaAte,
      regional_id: resultado.regional,
      tabela_id: resultado.tabela,
      categoria_id: resultado.categoria,
      motivo_fora_tabela: null,
      plano_escolhido: planoEscolhido,
      mensalidade_final_centavos: planoSelecionado?.mensalidade_final_centavos ?? null,
      adesao_original_centavos: resultado.adesao_original_centavos,
      adesao_final_centavos: resultado.adesao_final_centavos,
      participacao_centavos: resultado.participacao.valor_centavos,
      retrato,
    };
  }

  const fora: CotacaoForaDaTabela = resultado;
  const retratoFora: RetratoCotacaoForaDaTabela = {
    ...baseRetrato,
    status: "fora_da_tabela",
    regional: fora.regional,
    regional_nome: regionalById.get(fora.regional)?.nome ?? fora.regional,
    tabela: fora.tabela,
    tabela_nome: fora.tabela ? tabelaById.get(fora.tabela)?.nome ?? fora.tabela : null,
    categoria: fora.categoria,
    categoria_nome: fora.categoria
      ? categoriaById.get(fora.categoria)?.nome ?? fora.categoria
      : null,
    motivo: fora.motivo,
    mensagem: fora.mensagem,
    teto_centavos: fora.teto_centavos,
    cobre_desde: fora.cobre_desde,
    planos: [],
  };

  return {
    codigo_publico: gerarCodigoPublico(),
    status: "fora_da_tabela",
    data_cotacao: entrada.data_cotacao,
    valida_ate: validaAte,
    regional_id: fora.regional,
    tabela_id: fora.tabela,
    categoria_id: fora.categoria,
    motivo_fora_tabela: fora.motivo,
    plano_escolhido: null,
    mensalidade_final_centavos: null,
    adesao_original_centavos: null,
    adesao_final_centavos: null,
    participacao_centavos: null,
    retrato: retratoFora,
  };
}
