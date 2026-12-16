import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { obterUsuarioAtual } from "@/lib/auth/session";
import {
  buscarAnosFipe,
  buscarMarcasFipe,
  buscarModelosFipe,
  buscarValorFipe,
} from "@/lib/fipe/client";

const QuerySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("marcas"),
    tipo: z.enum(["carro", "moto", "caminhao"]),
  }),
  z.object({
    action: z.literal("modelos"),
    tipo: z.enum(["carro", "moto", "caminhao"]),
    marcaCode: z.string().min(1),
  }),
  z.object({
    action: z.literal("anos"),
    tipo: z.enum(["carro", "moto", "caminhao"]),
    marcaCode: z.string().min(1),
    modeloCode: z.string().min(1),
  }),
  z.object({
    action: z.literal("valor"),
    tipo: z.enum(["carro", "moto", "caminhao"]),
    marcaCode: z.string().min(1),
    modeloCode: z.string().min(1),
    anoCode: z.string().min(1),
  }),
]);

export async function GET(request: NextRequest) {
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    return NextResponse.json({ ok: false, motivo: "nao_autenticado", mensagem: "Sessão expirada." }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    action: sp.get("action") ?? undefined,
    tipo: sp.get("tipo") ?? undefined,
    marcaCode: sp.get("marcaCode") ?? undefined,
    modeloCode: sp.get("modeloCode") ?? undefined,
    anoCode: sp.get("anoCode") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, motivo: "parametros_invalidos", mensagem: "Parâmetros FIPE inválidos." },
      { status: 400 },
    );
  }

  const query = parsed.data;
  switch (query.action) {
    case "marcas":
      return NextResponse.json(await buscarMarcasFipe(query.tipo));
    case "modelos":
      return NextResponse.json(await buscarModelosFipe(query.tipo, query.marcaCode));
    case "anos":
      return NextResponse.json(await buscarAnosFipe(query.tipo, query.marcaCode, query.modeloCode));
    case "valor":
      return NextResponse.json(
        await buscarValorFipe(query.tipo, query.marcaCode, query.modeloCode, query.anoCode),
      );
  }
}
