import { z } from "zod";
import type { TipoVeiculo } from "@/domain/cotacao/types";

const FIPE_BASE_URL = "https://fipe.parallelum.com.br/api/v2";

const ENDPOINT_POR_TIPO: Record<TipoVeiculo, "cars" | "motorcycles" | "trucks"> = {
  carro: "cars",
  moto: "motorcycles",
  caminhao: "trucks",
};

const FipeItemSchema = z.object({
  code: z.string(),
  name: z.string(),
});

const FipeItemListSchema = z.array(FipeItemSchema);

const FipeDetalhesSchema = z.object({
  brand: z.string(),
  model: z.string(),
  modelYear: z.number().int(),
  price: z.string(),
  codeFipe: z.string(),
  referenceMonth: z.string(),
});

export type FipeItem = z.infer<typeof FipeItemSchema>;

export interface FipeVeiculoDetalhes {
  marca: string;
  modelo: string;
  ano_modelo: number;
  valor_fipe_centavos: number;
  codigo_fipe: string;
  mes_referencia: string;
}

export type FipeErroMotivo = "rate_limit" | "indisponivel" | "rede";

export type FipeResultado<T> =
  | { ok: true; dados: T }
  | { ok: false; motivo: FipeErroMotivo; mensagem: string };

export type FetchLike = typeof fetch;

export function parseValorFipeCentavos(valorTexto: string): number | null {
  const match = /^\s*(?:R\$\s*)?([\d.]+),(\d{2})\s*$/.exec(valorTexto);
  if (!match) return null;

  const inteiroLimpo = match[1].replace(/\./g, "");
  if (!/^\d+$/.test(inteiroLimpo)) return null;

  const centavos = Number(inteiroLimpo) * 100 + Number(match[2]);
  return Number.isSafeInteger(centavos) ? centavos : null;
}

async function fetchFipeJson<T>(
  url: string,
  schema: z.ZodType<T>,
  fetchFn: FetchLike,
): Promise<FipeResultado<T>> {
  let response: Response;
  try {
    response = await fetchFn(url, {
      headers: { Accept: "application/json" },
    });
  } catch {
    return {
      ok: false,
      motivo: "rede",
      mensagem: "Nao foi possivel conectar a tabela FIPE. Digite o valor manualmente.",
    };
  }

  if (response.status === 429) {
    return {
      ok: false,
      motivo: "rate_limit",
      mensagem: "Limite de consultas FIPE atingido. Digite o valor manualmente.",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      motivo: "indisponivel",
      mensagem: `Tabela FIPE indisponivel (HTTP ${response.status}). Digite o valor manualmente.`,
    };
  }

  try {
    const raw: unknown = await response.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        motivo: "indisponivel",
        mensagem: "Resposta inesperada da tabela FIPE. Digite o valor manualmente.",
      };
    }
    return { ok: true, dados: parsed.data };
  } catch {
    return {
      ok: false,
      motivo: "indisponivel",
      mensagem: "Falha ao ler resposta da tabela FIPE. Digite o valor manualmente.",
    };
  }
}

export async function buscarMarcasFipe(
  tipo: TipoVeiculo,
  fetchFn: FetchLike = fetch,
): Promise<FipeResultado<FipeItem[]>> {
  const endpoint = ENDPOINT_POR_TIPO[tipo];
  return fetchFipeJson(
    `${FIPE_BASE_URL}/${endpoint}/brands`,
    FipeItemListSchema,
    fetchFn,
  );
}

export async function buscarModelosFipe(
  tipo: TipoVeiculo,
  marcaCode: string,
  fetchFn: FetchLike = fetch,
): Promise<FipeResultado<FipeItem[]>> {
  const endpoint = ENDPOINT_POR_TIPO[tipo];
  const safeMarca = encodeURIComponent(marcaCode);
  return fetchFipeJson(
    `${FIPE_BASE_URL}/${endpoint}/brands/${safeMarca}/models`,
    FipeItemListSchema,
    fetchFn,
  );
}

export async function buscarAnosFipe(
  tipo: TipoVeiculo,
  marcaCode: string,
  modeloCode: string,
  fetchFn: FetchLike = fetch,
): Promise<FipeResultado<FipeItem[]>> {
  const endpoint = ENDPOINT_POR_TIPO[tipo];
  const safeMarca = encodeURIComponent(marcaCode);
  const safeModelo = encodeURIComponent(modeloCode);
  return fetchFipeJson(
    `${FIPE_BASE_URL}/${endpoint}/brands/${safeMarca}/models/${safeModelo}/years`,
    FipeItemListSchema,
    fetchFn,
  );
}

export async function buscarValorFipe(
  tipo: TipoVeiculo,
  marcaCode: string,
  modeloCode: string,
  anoCode: string,
  fetchFn: FetchLike = fetch,
): Promise<FipeResultado<FipeVeiculoDetalhes>> {
  const endpoint = ENDPOINT_POR_TIPO[tipo];
  const safeMarca = encodeURIComponent(marcaCode);
  const safeModelo = encodeURIComponent(modeloCode);
  const safeAno = encodeURIComponent(anoCode);

  const res = await fetchFipeJson(
    `${FIPE_BASE_URL}/${endpoint}/brands/${safeMarca}/models/${safeModelo}/years/${safeAno}`,
    FipeDetalhesSchema,
    fetchFn,
  );

  if (!res.ok) return res;

  const valorCentavos = parseValorFipeCentavos(res.dados.price);
  if (valorCentavos === null) {
    return {
      ok: false,
      motivo: "indisponivel",
      mensagem: "Valor FIPE invalido retornado pela API. Digite o valor manualmente.",
    };
  }

  return {
    ok: true,
    dados: {
      marca: res.dados.brand,
      modelo: res.dados.model,
      ano_modelo: res.dados.modelYear,
      valor_fipe_centavos: valorCentavos,
      codigo_fipe: res.dados.codeFipe,
      mes_referencia: res.dados.referenceMonth,
    },
  };
}
