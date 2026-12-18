import { describe, expect, it } from "vitest";
import { analyzeTurma, buildTurmaBlock, guessScale } from "../../supabase/functions/_shared/turmaAnalysis";
import { toTable } from "../../supabase/functions/_shared/sheetAnalysis";
import { parseCsv } from "../../supabase/functions/_shared/fileText";

const csv = `Aluno;Q1;Q2;Q3;Média;Frequência
Ana;9;8;10;9;95
Bruno;4;3;5;4;90
Carla;7;6;8;7;70
Davi;10;9;9;9,3;100
Eva;2;5;3;3,3;80
Fabio;8;7;6;7;85`;

describe("turmaAnalysis", () => {
  it("escala provável", () => { expect(guessScale(1)).toBe(1); expect(guessScale(9.5)).toBe(10); expect(guessScale(87)).toBe(100); });
  const a = analyzeTurma(toTable(parseCsv(csv)))!;
  it("estatísticas por coluna", () => {
    const q1 = a.columns.find((c) => c.name === "Q1")!;
    expect(q1.mean).toBeCloseTo(6.667, 2);
    expect(q1.scale).toBe(10);
    expect(q1.belowPct).toBeCloseTo(33.3, 1); // Bruno (4) e Eva (2) abaixo de 6
    expect(a.freqColumn).toBe("Frequência");
  });
  it("mapa de lacunas pela média das colunas de avaliação, sem a coluna Média", () => {
    expect(a.columns.find((c) => c.name === "Média")!.aggregate).toBe(true);
    expect(a.text.indexOf("- Q")).toBeGreaterThan(-1);
  });
  it("risco: vermelho por nota ou frequência, verde para quem vai bem", () => {
    const lvl = (n: string) => a.students.find((s) => s.name === n)!.level;
    expect(lvl("Bruno")).toBe("red");
    expect(lvl("Eva")).toBe("red");
    expect(lvl("Carla")).toBe("red"); // frequência 70 < 75
    expect(lvl("Ana")).toBe("green");
    expect(a.students.find((s) => s.name === "Carla")!.reasons.join()).toContain("frequência");
  });
  it("grupos por quartil cobrem todos os alunos", () => {
    const g = a.groups;
    expect(g.reforco.length + g.intermediario.length + g.avancado.length).toBe(6);
    expect(g.reforco).toContain("Eva");
    expect(g.avancado).toContain("Davi");
  });
  it("sem notas suficientes ou sem colunas numéricas: não se aplica", () => {
    expect(analyzeTurma(toTable(parseCsv("Aluno;Obs\nA;x\nB;y\nC;z")))).toBeNull();
    expect(analyzeTurma(toTable(parseCsv("Aluno;Q1\nA;5\nB;6")))).toBeNull();
  });
  it("buildTurmaBlock lê o bloco de arquivo do chat e avisa truncamento", () => {
    const msg = `Analise a turma.\n\n[Arquivo: notas.csv]\n${csv}`;
    const b = buildTurmaBlock(msg);
    expect(b).toContain("<ANALISE_TURMA_CALCULADA>");
    expect(b).toContain("🔴 Bruno");
    expect(buildTurmaBlock("só texto")).toBe("");
    expect(buildTurmaBlock(`x\n\n[Arquivo: notas.csv]\n${csv}\n[... arquivo truncado]`)).toContain("cortado no envio");
    expect(buildTurmaBlock(`x\n\n[Arquivo: foto.png]\nabc`)).toBe("");
  });
  it("avisa quando a nota passa de 100", () => {
    const r = analyzeTurma(toTable(parseCsv("Aluno;P1;P2\nA;150;200\nB;100;120\nC;90;80\nD;60;70")))!;
    expect(r.warnings.join()).toContain("acima de 100");
  });
});

describe("buildTurmaBlock com texto anexado depois", () => {
  it("ignora parágrafos que não repetem o separador do arquivo", () => {
    const msg = `x\n\n[Arquivo: n.csv]\n${csv}\n\nConversa anexada: algo sem tabela`;
    expect(buildTurmaBlock(msg)).toContain("6 linhas");
  });
});
