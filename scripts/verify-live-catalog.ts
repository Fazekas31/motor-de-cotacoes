import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { cotar } from "../src/domain/cotacao/motor";
import type { CotacaoInput } from "../src/domain/cotacao/types";
import { createSupabaseAdminClient } from "../src/lib/supabase/admin";
import { carregarCatalogo } from "../src/lib/supabase/catalogo";

function carregarEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main() {
  carregarEnvLocal();
  const admin = createSupabaseAdminClient();
  const catalogo = await carregarCatalogo(admin);

  const dadosPath = path.resolve(process.cwd(), "data", "dados.json");
  const dados = JSON.parse(fs.readFileSync(dadosPath, "utf8")) as {
    casos_de_conferencia: {
      casos: Array<{
        id: string;
        titulo: string;
        entrada: CotacaoInput;
        esperado: Record<string, unknown>;
      }>;
    };
  };

  for (const caso of dados.casos_de_conferencia.casos) {
    const res = cotar(caso.entrada, catalogo);
    assert.equal(res.status, caso.esperado.status, `${caso.id}: status divergente`);

    if (res.status === "ok") {
      assert.equal(res.regional, caso.esperado.regional, `${caso.id}: regional`);
      assert.equal(res.tabela, caso.esperado.tabela, `${caso.id}: tabela`);
      assert.equal(res.categoria, caso.esperado.categoria, `${caso.id}: categoria`);
      assert.deepEqual(res.faixa, caso.esperado.faixa, `${caso.id}: faixa`);
      assert.deepEqual(res.participacao, caso.esperado.participacao, `${caso.id}: participacao`);
      assert.equal(res.cobra_rastreador, caso.esperado.cobra_rastreador, `${caso.id}: rastreador`);
      assert.equal(
        res.adesao_final_centavos,
        caso.esperado.adesao_final_centavos,
        `${caso.id}: adesao_final`,
      );
      assert.equal(res.valida_ate, caso.esperado.valida_ate, `${caso.id}: valida_ate`);
      assert.deepEqual(
        res.planos.map((p) => ({
          plano: p.plano,
          selecionado: p.selecionado,
          qtd_servicos: p.qtd_servicos,
          adicionais_marcados: p.adicionais_marcados,
          mensalidade_original_centavos: p.mensalidade_original_centavos,
          adicionais_centavos: p.adicionais_centavos,
          mensalidade_final_centavos: p.mensalidade_final_centavos,
          adesao_original_centavos: p.adesao_original_centavos,
          adesao_final_centavos: p.adesao_final_centavos,
        })),
        caso.esperado.planos,
        `${caso.id}: planos`,
      );
    } else if (res.status === "fora_da_tabela") {
      assert.equal(res.regional, caso.esperado.regional, `${caso.id}: regional`);
      assert.equal(res.tabela, caso.esperado.tabela, `${caso.id}: tabela`);
      assert.equal(res.categoria, caso.esperado.categoria, `${caso.id}: categoria`);
      assert.equal(res.motivo, caso.esperado.motivo, `${caso.id}: motivo`);
      assert.equal(res.teto_centavos, caso.esperado.teto_centavos, `${caso.id}: teto`);
      assert.equal(res.cobre_desde, caso.esperado.cobre_desde, `${caso.id}: cobre_desde`);
    }

    console.log(`OK ${caso.id}: ${caso.titulo}`);
  }

  console.log("Todos os 10 casos de conferencia bateram ao centavo usando o catalogo real do Supabase!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
