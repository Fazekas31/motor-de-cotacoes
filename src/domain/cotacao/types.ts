export type TipoVeiculo = "carro" | "moto" | "caminhao";

export type CupomPct = 5 | 10 | 15;

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export interface Base {
  id: string;
  nome: string;
  publico: string;
  regionais: string[];
}

export interface Categoria {
  id: string;
  nome: string;
  tipo_veiculo: TipoVeiculo;
  desempate: number;
}

export interface Servico {
  id: string;
  nome: string;
  tipo: string;
  descricao?: string;
}

export interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

export interface PlanoServicoRef {
  servico: string;
  detalhe?: string;
}

export interface PlanoAdicionalRef {
  adicional: string;
  preco_centavos: number;
}

export interface PlanoComposicao {
  servicos: PlanoServicoRef[];
  adicionais: PlanoAdicionalRef[];
}

export interface Plano {
  id: string;
  nome: string;
  descricao: string;
  tipo_veiculo: TipoVeiculo;
  ordem: number;
  regionais: string[];
  composicao: Record<string, PlanoComposicao>;
}

export type ParticipacaoTabela =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export interface FaixaPreco {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: ParticipacaoTabela;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number>;
}

export interface TabelaPreco {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  teto_centavos: Record<string, number>;
  faixas: FaixaPreco[];
}

export interface MarcaLista {
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
}

export type ListaVeiculosPorCategoria = Record<string, MarcaLista[]>;

export interface Catalogo {
  regionais: Regional[];
  bases: Base[];
  categorias: Categoria[];
  servicos: Servico[];
  adicionais: Adicional[];
  planos: Plano[];
  tabelas: TabelaPreco[];
  listas_de_veiculos: Record<string, ListaVeiculosPorCategoria>;
}

export interface CotacaoInput {
  data: string;
  base: string;
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  plano?: string | null;
  adicionais?: Record<string, string[]> | null;
  adesoes?: Record<string, number> | null;
  cupom_pct?: number | null;
}

export type CodigoErro =
  | "entrada_invalida"
  | "base_inexistente"
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoForaDaTabela =
  | "nao_coberto"
  | "ano_nao_coberto"
  | "sem_faixa"
  | "acima_do_teto";

export interface ParticipacaoCalculada {
  tipo: "fixa" | "percentual";
  bps: number | null;
  valor_centavos: number;
}

export interface ServicoResolvido {
  id: string;
  nome: string;
  detalhe: string | null;
  texto: string;
}

export interface AdicionalCotado {
  id: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
}

export interface PlanoCotado {
  plano: string;
  nome: string;
  descricao: string;
  selecionado: boolean;
  servicos: ServicoResolvido[];
  qtd_servicos: number;
  adicionais_disponiveis: AdicionalCotado[];
  adicionais_marcados: string[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: CupomPct | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

export interface CotacaoOk {
  status: "ok";
  regional: string;
  tabela: string;
  categoria: string;
  faixa: [number, number];
  participacao: ParticipacaoCalculada;
  cobra_rastreador: boolean;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  cupom_pct: CupomPct | null;
  planos: PlanoCotado[];
  valida_ate: string;
}

export interface CotacaoForaDaTabela {
  status: "fora_da_tabela";
  regional: string;
  tabela: string;
  categoria: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
}

export interface CotacaoErro {
  status: "erro";
  codigo: CodigoErro;
  mensagem: string;
}

export type CotacaoResultado = CotacaoOk | CotacaoForaDaTabela | CotacaoErro;
