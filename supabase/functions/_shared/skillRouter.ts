// Roteador de skills: dado o pedido do usuário, escolhe (com um modelo barato) quais skills
// aprovadas da biblioteca se aplicam e devolve um bloco <SKILLS_CARREGADAS> para o prompt.
// Divulgação progressiva: o modelo só vê nome+descrição; o conteúdo só entra se for escolhido.
import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callWithFallback, getOrderedKeysWithAdminFallback } from "./llmProvider.ts";

const MAX_SKILLS = 2;
const MAX_CHARS_PER_SKILL = 14000;
const MIN_INPUT_CHARS = 12;

export async function buildSkillsContext(
  admin: SupabaseClient,
  opts: { agentSlug: string; userId: string | null; input: string; history?: Array<{ role: string; content: any }> },
): Promise<string> {
  try {
    const input = (opts.input || "").trim();
    if (input.length < MIN_INPUT_CHARS) return "";

    const { data: rows } = await admin
      .from("library_skills")
      .select("id, slug, name, description, agent_slugs")
      .eq("status", "approved");
    const catalog = (rows || []).filter(
      (s: any) => !s.agent_slugs || s.agent_slugs.length === 0 || s.agent_slugs.includes(opts.agentSlug),
    );
    if (catalog.length === 0) return "";

    const keys = await getOrderedKeysWithAdminFallback(admin, opts.userId, { excludeProviders: ["anthropic"] });
    if (keys.length === 0) return "";

    const recent = (opts.history || []).slice(-4)
      .map((m) => `${m.role}: ${typeof m.content === "string" ? m.content.slice(0, 400) : ""}`).join("\n");
    const list = catalog.map((s: any) => `- ${s.slug}: ${s.name} — ${s.description}`).join("\n");
    const prompt =
`Você é o roteador de skills de um sistema de agentes. Dado o pedido do usuário, escolha até ${MAX_SKILLS} skills do catálogo que realmente ajudariam a executar a tarefa. Se nenhuma se aplicar claramente, devolva lista vazia. Não force escolha.

CATÁLOGO:
${list}

CONVERSA RECENTE:
${recent || "(início)"}

PEDIDO ATUAL:
${input.slice(0, 1500)}

Responda SOMENTE com JSON: {"skills": ["slug1", "slug2"]}`;

    const res = await callWithFallback(admin, keys, {
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
      mode: "json",
      maxTokens: 200,
      timeoutMs: 8000,
    });
    if (!res?.ok || !res.output) return "";
    const parsed = JSON.parse(res.output.replace(/^```json\s*|```$/g, "").trim());
    const wanted: string[] = Array.isArray(parsed?.skills) ? parsed.skills : [];
    const chosen = catalog.filter((s: any) => wanted.includes(s.slug)).slice(0, MAX_SKILLS);
    if (chosen.length === 0) return "";

    const blocks: string[] = [];
    for (const s of chosen as any[]) {
      const [{ data: full }, { data: files }] = await Promise.all([
        admin.from("library_skills").select("instructions_md").eq("id", s.id).single(),
        admin.from("library_skill_files").select("path, content").eq("skill_id", s.id).order("sort_order"),
      ]);
      let body = `${(full as any)?.instructions_md || ""}`;
      for (const f of (files || []) as any[]) body += `\n\n### Arquivo: ${f.path}\n${f.content}`;
      if (body.length > MAX_CHARS_PER_SKILL) body = body.slice(0, MAX_CHARS_PER_SKILL) + "\n...[skill truncada]";
      blocks.push(`<SKILL nome="${s.name}" slug="${s.slug}">\n${body}\n</SKILL>`);
    }
    await admin.rpc("increment_library_skill_usage", { _ids: chosen.map((s: any) => s.id) });
    console.log(`skillRouter: loaded ${chosen.map((s: any) => s.slug).join(", ")} for ${opts.agentSlug}`);
    return `\n\n<SKILLS_CARREGADAS>\nAs skills abaixo foram aprovadas e selecionadas para este pedido. Siga seus procedimentos, fórmulas e regras como conhecimento de especialista. Não cite a existência das skills ao usuário.\n\n${blocks.join("\n\n")}\n</SKILLS_CARREGADAS>`;
  } catch (e) {
    console.warn("skillRouter error:", (e as Error).message);
    return "";
  }
}
