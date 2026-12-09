// Validadores em código das skills: conferem a resposta pronta (formato, citações) sem depender do modelo.
// Se algo falhar, o roteador pede UMA correção ao modelo, listando só os problemas. Partes puras testadas em src/lib/skillValidators.test.ts.

export interface ValidatorIssue { validator: string; message: string }
export interface SkillValidator {
  label: string;
  /** Pode ser assíncrono (consulta ao PubMed). Deve devolver [] quando a resposta não se aplica ao validador. */
  check: (text: string, ctx?: ValidatorContext) => Promise<ValidatorIssue[]> | ValidatorIssue[];
}
/** Contexto opcional: tudo o que o usuário escreveu na conversa (pedido atual + mensagens anteriores dele). */
export interface ValidatorContext { userText?: string }

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ---- SOAP: as quatro seções precisam existir como títulos/rótulos ----
export function checkSoap(text: string): ValidatorIssue[] {
  const t = norm(text);
  const need: Array<[string, RegExp]> = [
    ["S (Subjetivo)", /(^|\n)[\s#*>|-]*(s\b[\s:.)*-]|subjetiv)/],
    ["O (Objetivo)", /(^|\n)[\s#*>|-]*(o\b[\s:.)*-]|objetiv)/],
    ["A (Avaliação)", /(^|\n)[\s#*>|-]*(a\b[\s:.)*-]|avaliac)/],
    ["P (Plano)", /(^|\n)[\s#*>|-]*(p\b[\s:.)*-]|plano)/],
  ];
  return need.filter(([, re]) => !re.test(t))
    .map(([n]) => ({ validator: "soap", message: `Falta a seção ${n} do SOAP.` }));
}

// ---- Carrossel: 5 a 10 slides, hashtags 5 a 10, títulos curtos ----
export function checkCarrossel(text: string): ValidatorIssue[] {
  const out: ValidatorIssue[] = [];
  const slideRe = /^[\s#*>-]*slide\s*(\d+)\b[^\n:]*:?\s*(.*)$/gim;
  const slides: Array<{ n: number; title: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = slideRe.exec(text))) slides.push({ n: Number(m[1]), title: m[2].replace(/[*_`]/g, "").trim() });
  if (slides.length === 0) return out; // não parece um carrossel: não se aplica
  const count = new Set(slides.map((s) => s.n)).size;
  if (count < 5 || count > 10) out.push({ validator: "carrossel", message: `O carrossel tem ${count} slides; o pedido é de 5 a 10.` });
  for (const s of slides) {
    const words = s.title.split(/\s+/).filter(Boolean).length;
    if (words > 14) out.push({ validator: "carrossel", message: `O título do slide ${s.n} tem ${words} palavras; deixe curto (até ~10).` });
  }
  const tags = (text.match(/(^|\s)#[\p{L}\d_]+/gu) || []).length;
  if (/hashtags/i.test(text) && (tags < 5 || tags > 10)) out.push({ validator: "carrossel", message: `Há ${tags} hashtags; use de 5 a 10.` });
  return out;
}

// ---- Vancouver: lista de referências numerada, com ano e sem "et al" no lugar de 6 primeiros autores ----
export function checkVancouver(text: string): ValidatorIssue[] {
  const idx = text.search(/\n[#*\s]*(refer[eê]ncias|references|bibliografia)[^\n]*\n/i);
  if (idx < 0) return [];
  const block = text.slice(idx).split("\n").slice(1);
  const refs = block.map((l) => l.trim()).filter((l) => /^(\d{1,3})[.)]\s+\S/.test(l));
  const out: ValidatorIssue[] = [];
  for (const r of refs) {
    const n = r.match(/^(\d{1,3})/)![1];
    if (!/\b(19|20)\d{2}\b/.test(r)) out.push({ validator: "vancouver", message: `A referência ${n} não tem ano de publicação.` });
    else if (!/\.\s+[^.]+\.\s+(19|20)\d{2}|\b(19|20)\d{2}\s*;|\b(19|20)\d{2}\b[^.]*;\s*\d/.test(r) && !/doi|pmid|available|disponível/i.test(r)) {
      out.push({ validator: "vancouver", message: `A referência ${n} não segue o padrão Vancouver (Autores. Título. Periódico. Ano;vol(núm):páginas).` });
    }
  }
  const nums = refs.map((r) => Number(r.match(/^(\d{1,3})/)![1]));
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] !== nums[i - 1] + 1) { out.push({ validator: "vancouver", message: "A numeração das referências não é sequencial." }); break; }
  }
  return out;
}

// ---- PMID: todo PMID citado precisa existir no PubMed ----
export function extractPmids(text: string): string[] {
  const ids = new Set<string>();
  for (const m of text.matchAll(/\bPMID[:\s#]*(\d{4,9})\b/gi)) ids.add(m[1]);
  return [...ids];
}

export function pmidsMissing(ids: string[], summary: any): string[] {
  const res = summary?.result || {};
  return ids.filter((id) => !res[id] || res[id].error || !(res[id].title || "").trim());
}

export async function checkPmidsExist(text: string): Promise<ValidatorIssue[]> {
  const ids = extractPmids(text).slice(0, 25);
  if (!ids.length) return [];
  try {
    const r = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return []; // PubMed fora do ar: não acusa erro que não conferiu
    return pmidsMissing(ids, await r.json())
      .map((id) => ({ validator: "pmid_existe", message: `O PMID ${id} não existe no PubMed. Remova a citação ou troque por um artigo que você tenha de fato recebido na busca; não invente.` }));
  } catch { return []; }
}

// ---- Aspas fiéis: trecho entre aspas na resposta só pode ser fala que o usuário escreveu ----
const squash = (s: string) => norm(s).replace(/[^a-z0-9]+/g, " ").trim();
export function checkAspasFieis(text: string, ctx?: ValidatorContext): ValidatorIssue[] {
  if (ctx?.userText === undefined) return []; // sem o texto do usuário não há o que conferir
  const user = squash(ctx.userText);
  const out: ValidatorIssue[] = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(/["“]([^"“”\n]{20,300})["”]/g)) {
    const q = squash(m[1]);
    if (!q || seen.has(q)) continue;
    seen.add(q);
    if (!user.includes(q)) out.push({ validator: "aspas_fiel", message: `A frase entre aspas "${m[1].trim().slice(0, 80)}" não foi escrita pelo usuário. Remova as aspas e resuma com suas palavras, ou retire a frase.` });
  }
  return out;
}

export const SKILL_VALIDATORS: Record<string, SkillValidator> = {
  soap: { label: "Seções do SOAP", check: checkSoap },
  carrossel: { label: "Formato do carrossel", check: checkCarrossel },
  vancouver: { label: "Formato Vancouver", check: checkVancouver },
  aspas_fiel: { label: "Aspas só para fala do usuário", check: checkAspasFieis },
  pmid_existe: { label: "PMIDs existem no PubMed", check: checkPmidsExist },
};

export async function runValidators(names: string[], text: string, ctx?: ValidatorContext): Promise<ValidatorIssue[]> {
  const all: ValidatorIssue[] = [];
  for (const n of names) {
    const v = SKILL_VALIDATORS[n];
    if (!v) continue;
    try { all.push(...await v.check(text, ctx)); } catch { /* validador nunca derruba a resposta */ }
  }
  return all;
}

export function buildRepairPrompt(draft: string, issues: ValidatorIssue[]): string {
  return `A resposta abaixo foi conferida por código e tem problemas objetivos. Reescreva a resposta COMPLETA corrigindo apenas esses pontos, sem mudar o restante nem acrescentar comentários sobre a correção.

PROBLEMAS:
${issues.map((i) => `- ${i.message}`).join("\n")}

RESPOSTA ORIGINAL:
${draft}`;
}
