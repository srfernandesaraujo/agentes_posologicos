// Partes puras da geração de skills (testadas em src/lib/skillGenCore.test.ts).
import type { PubmedArticle } from "./pubmedSearch.ts";

export function slugify(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "skill";
}

/** Extrai o primeiro objeto JSON de uma resposta de modelo (aceita cercas ``` e texto em volta). */
export function parseJsonLoose<T = any>(raw: string): T | null {
  if (!raw) return null;
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)) as T; } catch { return null; }
}

/** Arquivo fontes.md montado por código (nunca pelo modelo) com o que o PubMed realmente devolveu. */
export function buildSourcesFile(articles: PubmedArticle[]): string {
  if (!articles.length) {
    return "# Fontes\n\nNenhuma fonte do PubMed foi encontrada para esta skill. Todo o conteúdo veio do conhecimento geral do modelo e **precisa ser verificado** contra bula, diretriz ou literatura antes de aprovar.\n";
  }
  const lines = articles.map((a) =>
    `- PMID ${a.pmid} — ${a.title} (${a.authors}; ${a.journal}, ${a.year}). Tipo: ${a.pubTypes.join(", ") || "não informado"}. ${a.url}`);
  return `# Fontes consultadas (PubMed)\n\nLista gerada por busca automática; revise a relevância de cada uma.\n\n${lines.join("\n")}\n`;
}

const SAFE_PATH = /^[a-z0-9][a-z0-9_\-./]{0,80}$/i;
export interface GeneratedSkill {
  name: string; slug: string; description: string; instructions_md: string;
  files: { path: string; content: string }[];
}

/** Valida e normaliza o JSON devolvido pelo modelo; devolve null se faltar o essencial. */
export function normalizeGenerated(obj: any): GeneratedSkill | null {
  if (!obj || typeof obj !== "object") return null;
  const name = String(obj.name || "").trim();
  const description = String(obj.description || "").trim();
  const instructions = String(obj.instructions_md || "").trim();
  if (!name || !description || instructions.length < 200) return null;
  const files = (Array.isArray(obj.files) ? obj.files : [])
    .filter((f: any) => f && SAFE_PATH.test(String(f.path || "")) && String(f.content || "").trim().length > 0 && String(f.path).toLowerCase() !== "fontes.md")
    .slice(0, 6)
    .map((f: any) => ({ path: String(f.path), content: String(f.content) }));
  return { name: name.slice(0, 120), slug: slugify(String(obj.slug || name)), description: description.slice(0, 400), instructions_md: instructions, files };
}
