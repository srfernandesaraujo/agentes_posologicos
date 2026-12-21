// Análise de temas das perguntas dos alunos de um agente customizado (painel de atendimento). Só o dono do agente (ou admin) chama.
// Lê as perguntas pela função agent_attendance_stats (que checa o dono), pede à IA só o agrupamento e guarda o resultado em cache.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callWithFallback, getOrderedKeysWithAdminFallback } from "../_shared/llmProvider.ts";
import { aggregateThemes, buildThemesPrompt, parseJsonLoose } from "../_shared/attendanceThemes.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const MIN_QUESTIONS = 5;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Não autenticado" }, 401);

    const body = await req.json().catch(() => ({}));
    const agentId = String(body.agent_id || "");
    const days = [7, 30, 90].includes(Number(body.days)) ? Number(body.days) : 30;
    if (!agentId) return json({ error: "agent_id obrigatório" }, 400);

    // A função checa se quem chama é o dono do agente (ou admin); com o cliente do usuário, auth.uid() é ele.
    const { data: stats, error } = await userClient.rpc("agent_attendance_stats", { p_agent_id: agentId, p_days: days, p_with_questions: true });
    if (error) return json({ error: error.message }, error.message.includes("permiss") ? 403 : 400);
    const questions: string[] = (stats?.questions || []).filter((q: unknown) => typeof q === "string" && q.trim().length > 3);
    const total = Number(stats?.total_questions || 0);
    if (questions.length < MIN_QUESTIONS) return json({ error: `Poucas perguntas no período (${questions.length}). A análise precisa de pelo menos ${MIN_QUESTIONS}.` }, 200);

    const { data: agent } = await admin.from("custom_agents").select("name, user_id").eq("id", agentId).maybeSingle();
    const keys = await getOrderedKeysWithAdminFallback(admin, agent?.user_id || user.id);
    if (!keys.length) return json({ error: "Nenhuma chave de IA disponível para a análise." }, 200);

    const { system, user: prompt } = buildThemesPrompt(questions, agent?.name || "");
    const res = await callWithFallback(admin, keys, {
      systemPrompt: system, messages: [{ role: "user", content: prompt }], temperature: 0.2, mode: "json", maxTokens: 4000, timeoutMs: 90000,
    });
    if (!res?.ok) return json({ error: `A IA não respondeu: ${res?.errorText || "nenhum provedor disponível"}` }, 200);
    const result = aggregateThemes(parseJsonLoose(res.output || ""), questions);
    if (!result) return json({ error: "A IA devolveu uma resposta que não consegui ler. Tente de novo." }, 200);

    const payload = { ...result, total_in_period: total, model: res.model || null };
    const generatedAt = new Date().toISOString();
    await admin.from("agent_attendance_analysis").upsert(
      { agent_id: agentId, days, owner_id: agent?.user_id || user.id, result: payload, question_count: questions.length, generated_at: generatedAt },
      { onConflict: "agent_id,days" },
    );
    return json({ ok: true, result: payload, generated_at: generatedAt });
  } catch (e) {
    console.error("agent-attendance-analysis error:", (e as Error).message);
    return json({ error: (e as Error).message }, 500);
  }
});
