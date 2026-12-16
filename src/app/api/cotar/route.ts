import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cotar } from "@/domain/cotacao/motor";
import { obterUsuarioAtual } from "@/lib/auth/session";
import { carregarCatalogo } from "@/lib/supabase/catalogo";

const SimularCotacaoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  base: z.string().min(1),
  uf: z.string().trim().length(2),
  tipo: z.enum(["carro", "moto", "caminhao"]),
  marca: z.string().trim().min(1),
  modelo: z.string().trim().min(1),
  ano_modelo: z.number().int().min(1950).max(2030),
  valor_fipe_centavos: z.number().int().positive(),
  plano: z.string().nullable().optional(),
  adicionais: z.record(z.string(), z.array(z.string())).optional().default({}),
  adesoes: z.record(z.string(), z.number().int().min(0)).optional().default({}),
  cupom_pct: z.union([z.literal(5), z.literal(10), z.literal(15)]).nullable().optional().default(null),
});

export async function POST(request: NextRequest) {
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    return NextResponse.json({ ok: false, mensagem: "Sessão expirada." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, mensagem: "JSON inválido." }, { status: 400 });
  }

  const parsed = SimularCotacaoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, mensagem: "Preencha veículo, UF, base e valor FIPE para simular." },
      { status: 400 },
    );
  }

  const catalogo = await carregarCatalogo();
  const resultado = cotar(
    {
      ...parsed.data,
      uf: parsed.data.uf.toUpperCase(),
    },
    catalogo,
  );

  const conflitosAdicionais: Record<string, string[]> = {};
  for (const ad of catalogo.adicionais) {
    conflitosAdicionais[ad.id] = ad.conflita_com;
  }

  return NextResponse.json({
    ok: true,
    resultado,
    conflitosAdicionais,
  });
}
