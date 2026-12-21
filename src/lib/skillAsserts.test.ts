import { describe, expect, it } from "vitest";
import { normalizeAsserts, runAsserts } from "../../supabase/functions/_shared/skillAsserts";

describe("skillAsserts", () => {
  it("normaliza: ignora tipo desconhecido e regex inválida", () => {
    const r = normalizeAsserts([
      { type: "limite_caracteres", max: 10 },
      { type: "regex_proibido", pattern: "([", message: "x" },
      { type: "nada" },
      { type: "secoes_obrigatorias", secoes: ["Objetivo"] },
    ]);
    expect(r.map((x) => x.type)).toEqual(["limite_caracteres", "secoes_obrigatorias"]);
    expect(normalizeAsserts("lixo")).toEqual([]);
  });
  it("seções obrigatórias ignoram acento e caixa", () => {
    const rules = normalizeAsserts([{ type: "secoes_obrigatorias", secoes: ["Avaliação", "Cronograma"] }]);
    expect(runAsserts(rules, "## avaliacao\n...\n## CRONOGRAMA")).toEqual([]);
    expect(runAsserts(rules, "## Avaliação")[0].message).toContain("Cronograma");
  });
  it("limite de caracteres, regex e máximo de ocorrências", () => {
    const rules = normalizeAsserts([
      { type: "limite_caracteres", max: 20 },
      { type: "regex_proibido", pattern: "todas as anteriores", message: "Sem 'todas as anteriores'." },
      { type: "regex_obrigatorio", pattern: "gabarito", message: "Falta o gabarito." },
      { type: "max_ocorrencias", pattern: "^## Filme", flags: "im", max: 3, message: "No máximo 3 filmes" },
    ]);
    const msgs = runAsserts(rules, "texto muito longo com todas as anteriores\n## Filme 1\n## Filme 2\n## Filme 3\n## Filme 4").map((i) => i.message);
    expect(msgs.some((m) => m.includes("máximo é 20"))).toBe(true);
    expect(msgs).toContain("Sem 'todas as anteriores'.");
    expect(msgs).toContain("Falta o gabarito.");
    expect(msgs.some((m) => m.startsWith("No máximo 3 filmes"))).toBe(true);
  });
  it("ids_nos_dados: só vale com dados consultados e acusa IDs inventados", () => {
    const rules = normalizeAsserts([{ type: "ids_nos_dados", pattern: "ID TMDB:\\s*(\\d+)" }]);
    const text = "Contagion (ID TMDB: 1)\nFilme falso (ID TMDB: 999)";
    expect(runAsserts(rules, text)).toEqual([]);
    const issues = runAsserts(rules, text, { dataText: "ID TMDB: 1\nTitulo: Contagion" });
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain("999");
  });
  it("quando: a regra só vale se a resposta casar com a condição", () => {
    const rules = normalizeAsserts([{ type: "secoes_obrigatorias", secoes: ["Cronograma"], quando: "PLANO COMPLETO" }]);
    expect(runAsserts(rules, "só uma proposta")).toEqual([]);
    expect(runAsserts(rules, "PLANO COMPLETO sem a seção")).toHaveLength(1);
    expect(normalizeAsserts([{ type: "limite_caracteres", max: 5, quando: "([" }])).toEqual([]);
  });
  it("soma_igual: pesos somam a pontuação total; sem dados, não se aplica", () => {
    const rules = normalizeAsserts([{
      type: "soma_igual", quando: "Tabela de Critérios", escopo: "Tabela de Critérios([\\s\\S]*?)(?:Versão|$)",
      pattern: "\\((\\d+(?:[.,]\\d+)?)\\s*pts\\)", alvo_pattern: "Pontuação total:\\s*(\\d+)", message: "Pesos não somam o total",
    }]);
    const ok = "Pontuação total: 10\nTabela de Critérios\n| A (4 pts) |\n| B (3,5 pts) |\n| C (2,5 pts) |\nVersão para o aluno (valor 2 pts)";
    expect(runAsserts(rules, ok)).toEqual([]);
    const bad = ok.replace("2,5 pts", "1 pts");
    expect(runAsserts(rules, bad)[0].message).toContain("8,5");
    expect(runAsserts(rules, "Tabela de Critérios sem pesos\nPontuação total: 10")).toEqual([]);
  });
  it("contagem_igual: toda questão tem gabarito", () => {
    const rules = normalizeAsserts([{ type: "contagem_igual", pattern: "^###\\s*Quest[aã]o\\s+\\d+", pattern_b: "^\\**Gabarito", flags: "im", message: "Questão sem gabarito" }]);
    expect(runAsserts(rules, "### Questão 1\n**Gabarito**: A\n### Questão 2\n**Gabarito**: B")).toEqual([]);
    expect(runAsserts(rules, "### Questão 1\n**Gabarito**: A\n### Questão 2\nsem")).toHaveLength(1);
    expect(runAsserts(rules, "sem questões")).toEqual([]);
  });
});

describe("numeros_da_origem e palavras_declaradas", () => {
  const rule = (extra: object) => normalizeAsserts([{ type: "numeros_da_origem", message: "Números inventados", ...extra }]);
  it("aceita número igual em português e inglês e acusa valor trocado", () => {
    const r = rule({ inicio: "Tradução", fim: "Notas" });
    const user = "A redução foi de 12,5% (p = 0,03) em 1.250 pacientes";
    expect(runAsserts(r, "Tradução\nReduction of 12.5% (p = 0.03) in 1,250 patients\nNotas", { userText: user })).toEqual([]);
    const bad = runAsserts(r, "Tradução\nReduction of 15.2% (p = 0.03) in 1,250 patients\nNotas 99", { userText: user });
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("15.2");
    expect(bad[0].message).not.toContain("99"); // fora da região
  });
  it("ignora números pequenos e a lista de ignorar; sem texto do usuário não se aplica", () => {
    const r = rule({ ignorar: ["200"] });
    expect(runAsserts(r, "Bio de 200 palavras, 3 projetos", { userText: "dados" })).toEqual([]);
    expect(runAsserts(r, "Mais de 40 publicações", { userText: "dados" })).toHaveLength(1);
    expect(runAsserts(r, "Mais de 40 publicações", {})).toEqual([]);
  });
  it("palavras declaradas batem com a contagem real", () => {
    const r = normalizeAsserts([{ type: "palavras_declaradas", inicio: "Tradução", fim: "Notas", pattern: "Limite de palavras[^\\n]*?(\\d+) palavras", message: "Contagem errada" }]);
    const body = Array.from({ length: 100 }, (_, i) => `word${i}`).join(" ");
    expect(runAsserts(r, `Tradução\n${body}\nNotas\nLimite de palavras | ✅ | 100 palavras`)).toEqual([]);
    expect(runAsserts(r, `Tradução\n${body}\nNotas\nLimite de palavras | ✅ | 150 palavras`)).toHaveLength(1);
    expect(runAsserts(r, `Tradução\n${body}\nNotas`)).toEqual([]);
  });
});

describe("trechos_do_usuario, comparacao_numerica e fator na soma", () => {
  const trechos = normalizeAsserts([{ type: "trechos_do_usuario", cabecalho: "Unidade de Registro|Dado \\(trecho\\)", message: "Trecho inventado" }]);
  const user = "P1: Eu sentia muito medo de errar a dose na primeira semana de trabalho. P2: Ninguém me explicou como funcionava o sistema.";
  const tabela = (c1: string, c2: string) => `| Dado (trecho) | Código |\n|---|---|\n| "${c1}" | medo |\n| ${c2} | falta de orientação |\n| [trecho] | x |`;
  it("aceita trecho literal, com [...] e acusa trecho inventado", () => {
    expect(runAsserts(trechos, tabela("eu sentia muito medo de errar a dose", "Ninguém me explicou [...] o sistema"), { userText: user })).toEqual([]);
    const bad = runAsserts(trechos, tabela("eu sentia muito medo de errar a dose", "Os colegas nunca ajudavam ninguém"), { userText: user });
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("Os colegas nunca");
    expect(runAsserts(trechos, tabela("qualquer coisa inventada aqui", "x"), {})).toEqual([]); // sem texto do usuário (anexo)
  });
  it("comparação numérica", () => {
    const r = normalizeAsserts([{ type: "comparacao_numerica", pattern_a: "Tempo total do roteiro:?\\s*(\\d+)", pattern_b: "limite:?\\s*(\\d+)", op: "<=", message: "O roteiro passa do tempo" }]);
    expect(runAsserts(r, "Tempo total do roteiro: 18 min (limite: 20 min)")).toEqual([]);
    expect(runAsserts(r, "Tempo total do roteiro: 25 min (limite: 20 min)")).toHaveLength(1);
    expect(runAsserts(r, "sem os campos")).toEqual([]);
  });
  it("soma com fator (média das notas)", () => {
    const r = normalizeAsserts([{ type: "soma_igual", pattern: "\\|\\s*(\\d+(?:,\\d)?)\\s*\\|", alvo_pattern: "Nota geral:?\\**\\s*(\\d+(?:,\\d)?)", alvo_fator: 3, tolerancia: 0.2, message: "Média errada" }]);
    expect(runAsserts(r, "| a | 6 |\n| b | 7 |\n| c | 8 |\nNota geral: 7,0/10")).toEqual([]);
    expect(runAsserts(r, "| a | 6 |\n| b | 7 |\n| c | 8 |\nNota geral: 8,0/10")).toHaveLength(1);
  });
  it("limite por bloco (palavras por slide e caracteres por descrição)", () => {
    const r = normalizeAsserts([{ type: "limite_por_bloco", separador: "SLIDE\\s+(\\d+)\\s+de", de: "Texto principal:", ate: "Direção visual", max_palavras: 8, message: "Slide com texto demais" }]);
    const ok = "SLIDE 1 de 2\nTexto principal: Uma frase curta aqui\nDireção visual: layout com muitas palavras que não contam para o limite do texto";
    expect(runAsserts(r, ok)).toEqual([]);
    const bad = ok + "\nSLIDE 2 de 2\nTexto principal: um dois três quatro cinco seis sete oito nove dez\nDireção visual: x";
    const issues = runAsserts(r, bad);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain("bloco 2: 10 palavras");
    const c = normalizeAsserts([{ type: "limite_por_bloco", separador: "Descrição:", ate: "Timestamps", max_caracteres: 20, message: "Descrição longa" }]);
    expect(runAsserts(c, "Descrição: curta\nTimestamps")).toEqual([]);
    expect(runAsserts(c, "Descrição: " + "a".repeat(40) + "\nTimestamps")).toHaveLength(1);
    expect(runAsserts(c, "sem blocos")).toEqual([]);
  });

  it("numeros_da_origem com somente: só conta os trechos que casam (valores em R$)", () => {
    const r = normalizeAsserts([{ type: "numeros_da_origem", inicio: "OFERTA", fim: "GARANTIA", somente: "R\\$\\s*\\d[\\d.,]*|\\d+\\s*x\\b", ignorar: ["100"], min_digitos: 1, message: "preço inventado" }]);
    const ctx = { userText: "Preço: R$ 497 em até 12x" };
    expect(runAsserts(r, "OFERTA\nR$ 497 ou 12x. Inclui 9 módulos e 5 casos.\nGARANTIA", ctx)).toEqual([]);
    expect(runAsserts(r, "OFERTA\nDe R$ 697 por R$ 497.\nGARANTIA", ctx)).toHaveLength(1);
  });
});

describe("numeros_da_origem com incluir_dados", () => {
  const r = normalizeAsserts([{ type: "numeros_da_origem", inicio: "AJUSTE", somente: "\\d+(?:[.,]\\d+)?\\s*(?:mg|mL/min)", incluir_dados: true, ignorar: ["30-59"], min_digitos: 2, message: "dose sem origem" }]);
  const dados = "Bula: reduce to 50 mg when creatinine clearance below 30 mL/min";
  it("número que está nos dados consultados passa; o inventado reprova", () => {
    expect(runAsserts(r, "AJUSTE: 50 mg se ClCr < 30 mL/min", { userText: "paciente com ClCr 25", dataText: dados })).toEqual([]);
    expect(runAsserts(r, "AJUSTE: 75 mg se ClCr < 30 mL/min", { userText: "paciente com ClCr 25", dataText: dados })).toHaveLength(1);
  });
  it("sem consulta (dataText vazio) só vale o que o usuário disse", () => {
    expect(runAsserts(r, "AJUSTE: 50 mg", { userText: "paciente com ClCr 25" })).toHaveLength(1);
    expect(runAsserts(r, "AJUSTE: 50 mg", { userText: "tomo 50 mg ao dia" })).toEqual([]);
  });
  it("sem o texto do usuário (arquivo anexo) ainda confere pelos dados", () => {
    expect(runAsserts(r, "AJUSTE: 75 mg", { dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, "AJUSTE: 50 mg", { dataText: dados })).toEqual([]);
  });
});
