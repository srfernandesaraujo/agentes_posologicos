import { beforeEach, describe, expect, it } from "vitest";
import {
  _clearDataToolCache, buildDataExtractionPrompt, buildUrl, hostAllowed, isAllowedSecret, isPrivateHost, parseDataCalls,
  pickPath, renderDataResult, runDataCalls, sanitizeDataParams, type DataTool,
} from "../../supabase/functions/_shared/skillDataTools";

const tmdb: DataTool = {
  name: "tmdb_buscar_filme", title: "TMDB: buscar filmes", description: "busca filmes",
  url_template: "https://api.themoviedb.org/3/search/movie?query={{query}}&language=pt-BR",
  auth: { in: "query", name: "api_key", secret: "TMDB_API_KEY" },
  params: [{ name: "query", type: "string", description: "termos", required: true }],
  result_path: "results",
  fields: [{ label: "ID TMDB", path: "id" }, { label: "Titulo", path: "title" }, { label: "Sinopse", path: "overview", max_chars: 20 }],
  max_items: 2, cache_ttl_seconds: 60, timeout_ms: 3000,
};
const sample = { results: [{ id: 1, title: "Contagion", overview: "Um virus se espalha pelo mundo inteiro" }, { id: 2, title: "Outbreak" }, { id: 3, title: "Ignorado" }] };
const okFetch = (log: string[]) => async (url: string) => { log.push(url); return { ok: true, status: 200, text: async () => JSON.stringify(sample) }; };

describe("segurança", () => {
  it("segredos: só TOOL_* e TMDB_API_KEY", () => {
    expect(isAllowedSecret("TMDB_API_KEY")).toBe(true);
    expect(isAllowedSecret("TOOL_CROSSREF")).toBe(true);
    expect(isAllowedSecret("SUPABASE_SERVICE_ROLE_KEY")).toBe(false);
    expect(isAllowedSecret("API_ENCRYPTION_KEY")).toBe(false);
  });
  it("hosts privados e IPs literais são recusados", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "8.8.8.8", "foo.internal", "[::1]"]) expect(isPrivateHost(h)).toBe(true);
    expect(isPrivateHost("api.themoviedb.org")).toBe(false);
  });
  it("domínio permitido: exato ou subdomínio, nunca sufixo falso", () => {
    expect(hostAllowed("api.themoviedb.org", ["api.themoviedb.org"])).toBe(true);
    expect(hostAllowed("x.api.themoviedb.org", ["api.themoviedb.org"])).toBe(true);
    expect(hostAllowed("evilapi.themoviedb.org.attacker.com", ["api.themoviedb.org"])).toBe(false);
    expect(hostAllowed("notapi.themoviedb.org", ["api.themoviedb.org"])).toBe(false);
  });
});

describe("parâmetros e URL", () => {
  it("sanitiza, exige obrigatórios e codifica", () => {
    expect(sanitizeDataParams(tmdb, {}).missing).toEqual(["query"]);
    const { params } = sanitizeDataParams(tmdb, { query: "  vírus   & pandemia " });
    expect(buildUrl(tmdb.url_template, params).url).toContain("query=v%C3%ADrus%20%26%20pandemia");
    expect(buildUrl("https://a.com/{{x}}", {}).error).toBeTruthy();
  });
  it("enum só aceita opção válida", () => {
    const t: DataTool = { ...tmdb, params: [{ name: "tipo", type: "enum", description: "", required: true, options: ["a", "b"] }] };
    expect(sanitizeDataParams(t, { tipo: "B" }).params.tipo).toBe("b");
    expect(sanitizeDataParams(t, { tipo: "c" }).missing).toEqual(["tipo"]);
  });
});

describe("resultado", () => {
  it("pickPath com lista", () => {
    expect(pickPath({ a: { b: [{ n: "x" }, { n: "y" }] } }, "a.b[].n")).toBe("x, y");
    expect(pickPath({ a: 1 }, "b.c")).toBeUndefined();
  });
  it("renderiza só os campos declarados, limita itens e trunca", () => {
    const r = renderDataResult(tmdb, sample);
    expect(r.count).toBe(2);
    expect(r.text).toContain("ID TMDB: 1");
    expect(r.text).not.toContain("Ignorado");
    expect(r.text).toContain("Sinopse: Um virus se espalha…");
  });
});

describe("extração", () => {
  it("só aceita ferramentas permitidas e limita chamadas", () => {
    const raw = JSON.stringify({ calls: [{ tool: "tmdb_buscar_filme", params: { query: "a" } }, { tool: "outra", params: {} }] });
    expect(parseDataCalls(raw, ["tmdb_buscar_filme"])).toHaveLength(1);
    expect(parseDataCalls("lixo", ["x"])).toEqual([]);
    expect(buildDataExtractionPrompt([tmdb], "aula sobre pandemia", "")).toContain("tmdb_buscar_filme");
  });
});

describe("execução", () => {
  beforeEach(() => _clearDataToolCache());
  const opts = (log: string[], domains = ["api.themoviedb.org"], secret: string | undefined = "SEGREDO") =>
    ({ domains, getSecret: () => secret, fetchImpl: okFetch(log) as any });

  it("consulta, injeta o segredo só na chamada e nunca no texto do prompt", async () => {
    const log: string[] = [];
    const r = await runDataCalls([tmdb], [{ tool: "tmdb_buscar_filme", params: { query: "pandemia" } }], opts(log));
    expect(log[0]).toContain("api_key=SEGREDO");
    expect(r.block).toContain("<DADOS_CONSULTADOS>");
    expect(r.block).not.toContain("SEGREDO");
    expect(r.dataText).toContain("Contagion");
  });
  it("usa cache na segunda chamada igual", async () => {
    const log: string[] = [];
    const call = [{ tool: "tmdb_buscar_filme", params: { query: "pandemia" } }];
    await runDataCalls([tmdb], call, opts(log));
    await runDataCalls([tmdb], call, opts(log));
    expect(log).toHaveLength(1);
  });
  it("domínio fora da lista, sem chave e http viram aviso, sem chamada", async () => {
    const log: string[] = [];
    const call = [{ tool: "tmdb_buscar_filme", params: { query: "x" } }];
    expect((await runDataCalls([tmdb], call, opts(log, ["outro.com"]))).block).toContain("não está na lista permitida");
    expect((await runDataCalls([tmdb], call, { domains: ["api.themoviedb.org"], getSecret: () => undefined, fetchImpl: okFetch(log) as any })).block).toContain("chave de acesso não configurada");
    const http = { ...tmdb, url_template: "http://api.themoviedb.org/x?q={{query}}" };
    expect((await runDataCalls([http], call, opts(log))).block).toContain("só HTTPS");
    const bad = { ...tmdb, auth: { in: "query" as const, name: "k", secret: "SUPABASE_SERVICE_ROLE_KEY" } };
    expect((await runDataCalls([bad], call, opts(log))).block).toContain("segredo não permitido");
    expect(log).toHaveLength(0);
  });
  it("erro HTTP e falha de rede não derrubam", async () => {
    const call = [{ tool: "tmdb_buscar_filme", params: { query: "x" } }];
    const err = await runDataCalls([tmdb], call, { domains: ["api.themoviedb.org"], getSecret: () => "k", fetchImpl: (async () => ({ ok: false, status: 500, text: async () => "" })) as any });
    expect(err.block).toContain("erro 500");
    const boom = await runDataCalls([tmdb], call, { domains: ["api.themoviedb.org"], getSecret: () => "k", fetchImpl: (async () => { throw new Error("x"); }) as any });
    expect(boom.block).toContain("<CONSULTAS_NAO_REALIZADAS>");
  });
});
