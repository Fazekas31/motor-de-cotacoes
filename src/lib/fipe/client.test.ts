import { describe, expect, it, vi } from "vitest";
import {
  buscarAnosFipe,
  buscarMarcasFipe,
  buscarModelosFipe,
  buscarValorFipe,
  parseValorFipeCentavos,
} from "./client";

describe("FIPE client - parseValorFipeCentavos", () => {
  it("converte strings monetarias da FIPE para inteiro em centavos", () => {
    expect(parseValorFipeCentavos("R$ 77.829,00")).toBe(7782900);
    expect(parseValorFipeCentavos("R$ 15.000,00")).toBe(1500000);
    expect(parseValorFipeCentavos("R$ 249,99")).toBe(24999);
    expect(parseValorFipeCentavos("R$ 0,00")).toBe(0);
    expect(parseValorFipeCentavos("invalido")).toBeNull();
  });
});

describe("FIPE client - chamadas HTTP e fallback gracioso", () => {
  it("lista marcas de carro usando endpoint /cars/brands", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ code: "26", name: "Hyundai" }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await buscarMarcasFipe("carro", fetchMock);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://fipe.parallelum.com.br/api/v2/cars/brands",
      expect.any(Object),
    );
    expect(res).toEqual({
      ok: true,
      dados: [{ code: "26", name: "Hyundai" }],
    });
  });

  it("lista modelos e anos usando os endpoints corretos por tipo", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ code: "100", name: "CB 500F" }]), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ code: "2018-1", name: "2018 Gasolina" }]), { status: 200 }),
      );

    const modelos = await buscarModelosFipe("moto", "26", fetchMock);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://fipe.parallelum.com.br/api/v2/motorcycles/brands/26/models",
      expect.any(Object),
    );
    expect(modelos).toEqual({ ok: true, dados: [{ code: "100", name: "CB 500F" }] });

    const anos = await buscarAnosFipe("moto", "26", "100", fetchMock);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://fipe.parallelum.com.br/api/v2/motorcycles/brands/26/models/100/years",
      expect.any(Object),
    );
    expect(anos).toEqual({ ok: true, dados: [{ code: "2018-1", name: "2018 Gasolina" }] });
  });

  it("busca detalhes do veiculo FIPE e converte valor para centavos", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          brand: "Hyundai",
          model: "Creta Attitude 1.6 16V Flex Aut.",
          modelYear: 2018,
          price: "R$ 77.829,00",
          codeFipe: "015149-1",
          referenceMonth: "dezembro de 2026",
        }),
        { status: 200 },
      ),
    );

    const res = await buscarValorFipe("carro", "26", "8000", "2018-1", fetchMock);
    expect(res).toEqual({
      ok: true,
      dados: {
        marca: "Hyundai",
        modelo: "Creta Attitude 1.6 16V Flex Aut.",
        ano_modelo: 2018,
        valor_fipe_centavos: 7782900,
        codigo_fipe: "015149-1",
        mes_referencia: "dezembro de 2026",
      },
    });
  });

  it("retorna erro estruturado em HTTP 429 (rate_limit) e erro de rede sem lancar excecao", async () => {
    const fetch429 = vi.fn().mockResolvedValue(new Response("Too Many Requests", { status: 429 }));
    const r429 = await buscarMarcasFipe("carro", fetch429);
    expect(r429).toEqual({
      ok: false,
      motivo: "rate_limit",
      mensagem: expect.any(String),
    });

    const fetchNetErr = vi.fn().mockRejectedValue(new Error("ECONNRESET"));
    const rNet = await buscarValorFipe("caminhao", "1", "2", "2020-3", fetchNetErr);
    expect(rNet).toEqual({
      ok: false,
      motivo: "rede",
      mensagem: expect.any(String),
    });
  });
});
