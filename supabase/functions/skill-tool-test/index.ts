// Teste de uma ferramenta de dados (Admin > Skills > Ferramentas de dados): executa a definição, mesmo ainda não salva,
// com parâmetros informados à mão. Só admin. Usa o mesmo executor do chat (domínios permitidos, segredos liberados, timeout).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { runDataCalls, type DataTool } from "../_shared/skillDataTools.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Não autenticado" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Sem permissão" }, 403);

    const { tool, params } = await req.json().catch(() => ({}));
    if (!tool || typeof tool !== "object" || typeof tool.url_template !== "string") return json({ error: "Definição da ferramenta inválida" }, 400);
    const def: DataTool = {
      name: String(tool.name || "teste"), title: String(tool.title || "Teste"), description: "",
      url_template: tool.url_template, auth: tool.auth || null,
      params: Array.isArray(tool.params) ? tool.params : [], result_path: String(tool.result_path || ""),
      fields: Array.isArray(tool.fields) ? tool.fields : [], max_items: Math.min(Math.max(Number(tool.max_items) || 5, 1), 20),
      cache_ttl_seconds: 0, timeout_ms: Math.min(Math.max(Number(tool.timeout_ms) || 6000, 500), 10000),
    };
    const { data: domainRows } = await admin.from("skill_tool_domains").select("domain");
    const r = await runDataCalls([def], [{ tool: def.name, params: params && typeof params === "object" ? params : {} }], {
      domains: (domainRows || []).map((d: any) => d.domain),
      getSecret: (n) => Deno.env.get(n),
    });
    return json({ block: r.block || "(sem retorno)" });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
