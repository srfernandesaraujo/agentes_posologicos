// Temas das perguntas dos alunos (painel de atendimento). A IA só AGRUPA: devolve, para cada tema, os números das perguntas que pertencem a ele.
// Quem conta e escolhe os exemplos é o código, então as contagens são exatas e nenhuma pergunta é inventada. Sem rede: testado em src/lib/attendanceThemes.test.ts.

export const MAX_THEMES = 12;
export const MAX_EXAMPLES = 3;

export interface Theme { name: string; count: number; share: number; examples: string[] }
export interface ThemeResult { themes: Theme[]; unclassified: number; analyzed: number }

const clean = (s: string) => String(s || "").replace(/\s+/g, " ").trim();

export function buildThemesPrompt(questions: string[], agentName: string): { system: string; user: string } {
  const list = questions.map((q, i) => `${i + 1}. ${clean(q).slice(0, 240)}`).join("\n");
  const system = [
    "Você organiza as perguntas que alunos fizeram a um tutor virtual de uma disciplina, para o professor ver o que mais preocupa a turma.",
    "Agrupe as perguntas por TEMA de conteúdo (ex.: 'Farmacocinética: absorção e biodisponibilidade', 'Interações com CYP3A4'), não por forma da pergunta.",
    `Crie no máximo ${MAX_THEMES} temas, com nomes curtos (até 8 palavras) em português. Uma pergunta entra em um único tema.`,
    "Perguntas sem relação com o conteúdo (cumprimentos, 'teste', pedidos sobre prazos ou nota) ficam fora de todos os temas.",
    "Não invente perguntas nem números: use só os números da lista recebida.",
    'Responda APENAS com JSON: {"themes":[{"name":"...","ids":[1,5,9]}]}',
  ].join("\n");
  const user = `Tutor: ${clean(agentName) || "Tutor"}\nPerguntas dos alunos (numeradas):\n${list}`;
  return { system, user };
}

export function parseJsonLoose<T = any>(raw: string): T | null {
  const t = String(raw || "").trim();
  if (!t) return null;
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  const body = fence ? fence[1] : t;
  const a = body.indexOf("{"), b = body.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(body.slice(a, b + 1)) as T; } catch { return null; }
}

/** Conta os temas a partir dos números devolvidos pela IA: ignora números inexistentes e repetidos e deixa cada pergunta em um tema só. */
export function aggregateThemes(parsed: any, questions: string[]): ThemeResult | null {
  const raw = parsed && Array.isArray(parsed.themes) ? parsed.themes : null;
  if (!raw) return null;
  const used = new Set<number>();
  const themes: Theme[] = [];
  for (const t of raw) {
    const name = clean(t?.name).slice(0, 80);
    if (!name || !Array.isArray(t?.ids)) continue;
    const ids: number[] = [];
    for (const v of t.ids) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 1 && n <= questions.length && !used.has(n)) { used.add(n); ids.push(n); }
    }
    if (!ids.length) continue;
    // exemplos: as perguntas mais longas costumam ser as mais informativas; mantém o texto original, só encurtado
    const examples = [...ids].sort((x, y) => questions[y - 1].length - questions[x - 1].length).slice(0, MAX_EXAMPLES).map((n) => clean(questions[n - 1]).slice(0, 200));
    themes.push({ name, count: ids.length, share: 0, examples });
  }
  if (!themes.length) return null;
  themes.sort((a, b) => b.count - a.count);
  const analyzed = questions.length;
  for (const t of themes) t.share = Math.round((t.count / analyzed) * 1000) / 10;
  return { themes: themes.slice(0, MAX_THEMES), unclassified: analyzed - used.size, analyzed };
}
