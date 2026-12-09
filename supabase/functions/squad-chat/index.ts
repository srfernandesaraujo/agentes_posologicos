// Conversa com o Time (Fase A). Ações (POST JSON, sempre autenticado como o dono do squad; Fase D: o colega EDITOR pode usar
// `send` e `history`, só no canal #time, com custo no teto do dono e na cota dele):
//   send     { squadId, thread, text }  → grava a mensagem do dono, roteia (no #time), pede a resposta dos agentes e grava tudo
//   history  { squadId }                → (editor) as últimas mensagens do #time, sem custo, e a cota do editor
//   usage    { squadId }                → gasto do mês, teto e estado da conversa
//   set_cap  { squadId, capUsd }        → teto mensal da conversa deste squad
//   clear    { squadId, thread? }       → apaga a conversa (uma conversa ou todas)
// `thread` é "team" (#time) ou o id de um agente do squad (mensagem direta).
// Função separada da `squad-engine`: uma resposta de chat é curta e não deve disputar tempo de execução com as missões.
// O agente só conversa: não executa, não altera entregas. Mensagens e respostas usam os mesmos filtros de dados das missões.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { screenInput, maskSecrets, buildMemoryContext, buildMemoryExtractionPrompt, parseMemoryExtraction, type MemoryItem } from "../_shared/squadCore.ts";
import { getTemplate } from "../_shared/squadTemplates.ts";
import { getOrderedKeysForUser, callWithFallback, callStreamingWithFallback, estimateCost, logAiUsage } from "../_shared/llmProvider.ts";
import { HttpError } from "../_shared/squadRunner.ts";
import { emitChatEvent, loadMissionContext, runMeetingNext, type AgentRow } from "../_shared/squadChatRunner.ts";
import { canDoTeam, editorSafeChatMessage, editorThreadAllowed, memberQuota, resolveTeamRole, teamAccessAllowed, teamDisplayName } from "../_shared/squadTeamAccess.ts";
import {
  CHAT_MAX_OUTPUT_TOKENS, CHAT_RATE_LIMIT_PER_MIN, CHAT_HISTORY_LIMIT, TEAM_THREAD,
  CHAT_MEMORY_MAX_PENDING, CHAT_CITED_CHARS, MEETING_CAP_USD, MEETING_MAX_PARTICIPANTS, pickMeetingParticipants,
  buildChatSystemPrompt, buildRouterPrompt, buildTranscriptMessage, capCrossing, chatBudget, cleanChatText, clampChatCap,
  clip, looksLikeTeaching, monthStartIso, parseMentions, parseRouterReply, routeByRules, type ChatAgent, type ChatLine,
} from "../_shared/squadChatCore.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Uma conversa é curta: se o modelo não responder neste prazo, o agente avisa em vez de pendurar a tela.
const FUNCTION_DEADLINE_MS = 70_000;
const ROUTER_DEADLINE_MS = 12_000;
// Roteador barato: onde o provedor tem um modelo pequeno conhecido, usa-o; nos demais vale o modelo padrão (já econômico).
const ROUTER_MODELS: Record<string, string> = { openai: "gpt-4o-mini", anthropic: "claude-3-5-haiku-20241022" };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user: authUser } } = await userClient.auth.getUser();
    if (!authUser) return json({ error: "Não autenticado" }, 401);
    // `authUser` é quem fez o pedido. `user` é o DONO do squad (chaves de API, custo, dono das linhas): igual a `authUser` para o dono
    // e trocado pelo dono quando um colega editor faz uma ação permitida (ver loadOwnedSquad).
    let user = authUser;

    const admin = createClient(supabaseUrl, serviceKey);
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    /** Carrega o squad e o papel de quem pede. Só o dono passa sem `teamAction`; o editor só nas ações da lista de permissão. */
    const loadOwnedSquad = async (squadId: string, teamAction?: string) => {
      if (!/^[0-9a-f-]{36}$/i.test(squadId)) throw new HttpError(404, "Squad não encontrado");
      const { data: squad } = await admin.from("squads").select("*").eq("id", squadId).maybeSingle();
      if (!squad) throw new HttpError(404, "Squad não encontrado");
      const template = getTemplate(squad.template_slug);
      let role: "owner" | "editor" = "owner";
      let member: { monthly_cap_usd: number | string } | null = null;
      if (squad.owner_id !== authUser.id) {
        const { data: ms } = await admin.from("squad_members").select("user_id, role, monthly_cap_usd").eq("squad_id", squad.id).eq("user_id", authUser.id);
        const r = resolveTeamRole(authUser.id, squad.owner_id, (ms || []) as { user_id: string; role: string }[]);
        if (r === "none" || !teamAccessAllowed(squad.sensitivity, squad.team_health_ack_at)) throw new HttpError(404, "Squad não encontrado");
        if (!teamAction || !canDoTeam(r, teamAction)) throw new HttpError(403, "Você não tem permissão para isso neste squad.", "forbidden");
        role = "editor";
        member = (ms || [])[0] as { monthly_cap_usd: number | string };
        user = { ...authUser, id: squad.owner_id };
      }
      if (!template) throw new HttpError(400, "Template do squad não existe mais");
      return { squad, template, role, member };
    };
    const memberSpend = async (squadId: string): Promise<number> => {
      const { data, error } = await admin.rpc("squad_member_month_spend", { p_squad: squadId, p_user: authUser.id, p_since: monthStartIso() });
      if (error) throw error;
      return Number(data || 0);
    };
    const displayNameOf = async (): Promise<string> => {
      const { data: prof } = await admin.from("profiles").select("display_name").eq("user_id", authUser.id).maybeSingle();
      const md = (authUser.user_metadata || {}) as Record<string, unknown>;
      return teamDisplayName(prof?.display_name, md.full_name, md.name);
    };

    if (action === "history") {
      const { squad, member } = await loadOwnedSquad(String(body?.squadId || ""), "chat_history");
      const { data: rows } = await admin.from("squad_chat_messages").select("*").eq("squad_id", squad.id).eq("thread", TEAM_THREAD).order("created_at", { ascending: false }).limit(100);
      const visible = (rows || []).reverse().filter((m: any) => !m.meta?.meeting?.hidden);
      return json({ messages: visible.map(editorSafeChatMessage), quota: member ? memberQuota(await memberSpend(squad.id), Number(member.monthly_cap_usd)) : null });
    }

    const monthSpend = async (squadId: string): Promise<number> => {
      const { data, error } = await admin.rpc("squad_chat_month_spend", { p_squad: squadId, p_since: monthStartIso() });
      if (error) throw error;
      return Number(data || 0);
    };
    const usageOf = (spent: number, cap: number) => ({ spentUsd: Math.round(spent * 1_000_000) / 1_000_000, capUsd: cap, ...chatBudget(spent, cap) });

    if (action === "usage") {
      const { squad } = await loadOwnedSquad(String(body?.squadId || ""));
      return json({ usage: usageOf(await monthSpend(squad.id), Number(squad.chat_monthly_cap_usd)) });
    }

    if (action === "set_cap") {
      const { squad } = await loadOwnedSquad(String(body?.squadId || ""));
      const cap = clampChatCap(body?.capUsd);
      const { error } = await admin.from("squads").update({ chat_monthly_cap_usd: cap }).eq("id", squad.id);
      if (error) throw error;
      return json({ usage: usageOf(await monthSpend(squad.id), cap) });
    }

    if (action === "clear") {
      const { squad } = await loadOwnedSquad(String(body?.squadId || ""));
      let q = admin.from("squad_chat_messages").delete().eq("squad_id", squad.id).eq("owner_id", user.id);
      if (body?.thread) q = q.eq("thread", String(body.thread));
      const { error } = await q;
      if (error) throw error;
      return json({ ok: true });
    }

    // `emit` só existe no envio em stream (SSE): cada mensagem gravada e cada trecho de resposta saem na hora para a tela.
    const handleSend = async (emit?: (ev: Record<string, unknown>) => void) => {
      const { squad, template, role, member } = await loadOwnedSquad(String(body?.squadId || ""), "chat_send");
      const isEditor = role === "editor";
      // O editor só usa o #time; as conversas diretas do dono com os agentes continuam privadas.
      if (isEditor && !editorThreadAllowed(body?.thread)) throw new HttpError(403, "Colegas conversam só no canal #time.", "forbidden");
      const speakerName = isEditor ? await displayNameOf() : "";
      const text = cleanChatText(body?.text);
      if (!text) throw new HttpError(400, "Escreva uma mensagem");

      const { data: agentRows } = await admin.from("squad_agents").select("id, slug, name, role, room, system_prompt, sort_order").eq("squad_id", squad.id).order("sort_order");
      const agents = (agentRows || []) as AgentRow[];
      const thread = isEditor ? TEAM_THREAD : String(body?.thread || TEAM_THREAD);
      if (thread !== TEAM_THREAD && !agents.some((a) => a.id === thread)) throw new HttpError(400, "Conversa inexistente");

      // Limite de ritmo: protege o custo contra envio em rajada.
      const { count: recent } = await admin.from("squad_chat_messages").select("id", { count: "exact", head: true })
        .eq("squad_id", squad.id).eq("author", "user").gte("created_at", new Date(Date.now() - 60_000).toISOString());
      if ((recent || 0) >= CHAT_RATE_LIMIT_PER_MIN) throw new HttpError(429, "Muitas mensagens em pouco tempo. Aguarde um minuto.", "chat_rate_limit");

      // Teto mensal da conversa (separado do teto das missões).
      const cap = Number(squad.chat_monthly_cap_usd);
      const spentBefore = await monthSpend(squad.id);
      if (chatBudget(spentBefore, cap).state === "exceeded") {
        throw new HttpError(402, "O teto mensal da conversa deste squad foi atingido. Aumente o teto para continuar.", "chat_cap_reached");
      }

      // Cota mensal do editor (sai do teto do dono; a cota limita quanto ESTE colega pode gastar).
      const memberSpentBefore = isEditor ? await memberSpend(squad.id) : 0;
      const memberCap = isEditor ? Number(member!.monthly_cap_usd) : 0;
      if (isEditor && memberQuota(memberSpentBefore, memberCap).state === "exceeded") {
        throw new HttpError(402, "Sua cota mensal neste squad acabou. Peça ao dono para aumentar.", "member_cap_reached");
      }

      const keys = await getOrderedKeysForUser(admin, user.id);
      if (!keys.length) throw new HttpError(400, isEditor ? "O dono do squad ainda não configurou uma chave de API." : "Nenhuma chave de API configurada. Adicione uma em Configurações para conversar com o time.");

      // Mesmos filtros das missões: dados pessoais conforme a sensibilidade do squad e, nos squads de código, segredos.
      const pii = screenInput(text, squad.sensitivity);
      const sec = template.maskSecrets ? maskSecrets(pii.text) : { text: pii.text, findings: [] as { type: string; count: number }[] };
      const clean = sec.text;
      const userMeta: Record<string, unknown> = {};
      if (isEditor) userMeta.team_author = { name: speakerName };
      if (pii.findings.length) userMeta.masked_pii = pii.findings;
      if (sec.findings.length) userMeta.masked_secrets = sec.findings;

      // Entrega citada pelo dono: o agente recebe o texto dela (recortado) junto com o resto do contexto.
      let cited: { id: string; title: string; version: number; content: string } | null = null;
      if (body?.deliverableId) {
        const { data: d } = await admin.from("squad_deliverables").select("id, title, version, content, squad_id, owner_id").eq("id", String(body.deliverableId)).maybeSingle();
        if (!d || d.squad_id !== squad.id || d.owner_id !== user.id) throw new HttpError(404, "Entrega não encontrada");
        cited = { id: d.id, title: d.title, version: d.version, content: d.content };
        userMeta.cited = { id: d.id, title: d.title, version: d.version };
      }

      // Histórico da conversa (antes de gravar a mensagem nova) e contexto compartilhado.
      const { data: histRows } = await admin.from("squad_chat_messages").select("author, agent_id, content, meta")
        .eq("squad_id", squad.id).eq("thread", thread).order("created_at", { ascending: false }).limit(CHAT_HISTORY_LIMIT);
      const nameById = new Map(agents.map((a) => [a.id, a.name]));
      const history: ChatLine[] = (histRows || []).reverse().map((h: any) => ({ author: h.author, agentName: h.agent_id ? nameById.get(h.agent_id) : undefined, content: h.content, userName: h.meta?.team_author?.name }));

      const { data: memRows } = await admin.from("squad_memories").select("id, kind, content, pinned, status, created_at")
        .eq("squad_id", squad.id).eq("owner_id", user.id).eq("status", "active");
      const memoryContext = buildMemoryContext(squad.memory || "", (memRows || []) as MemoryItem[]);

      const inserted: any[] = [];
      const insert = async (row: Record<string, unknown>) => {
        const { data, error } = await admin.from("squad_chat_messages").insert({ squad_id: squad.id, owner_id: user.id, actor_id: authUser.id, thread, ...row }).select().single();
        if (error) throw error;
        // O editor nunca recebe custo, tokens, modelo nem provedor.
        const out = isEditor ? editorSafeChatMessage(data) : data;
        inserted.push(out);
        emit?.({ type: "message", message: out });
        return data;
      };
      await insert({ author: "user", content: clean, meta: userMeta });

      // Quem responde: mensagem direta → o agente; #time → @menção, senão o roteador (modelo barato), senão regras.
      let responders: string[] = [];
      let totalCost = 0;
      if (thread !== TEAM_THREAD) {
        responders = [thread];
      } else {
        responders = parseMentions(clean, agents);
        if (!responders.length) {
          let via: "llm" | "rules" = "rules";
          let reason = "";
          let routerCost = 0;
          const rp = buildRouterPrompt(agents, clean);
          const routed = await callWithFallback(admin, keys, {
            systemPrompt: rp.system, messages: [{ role: "user", content: rp.user }], temperature: 0, mode: "text", maxTokens: 120,
            modelOverridePerProvider: ROUTER_MODELS, deadlineAt: Date.now() + ROUTER_DEADLINE_MS,
          });
          if (routed && routed.ok && routed.output) {
            routerCost = estimateCost(routed.model!, routed.tokensInput, routed.tokensOutput);
            await logAiUsage(admin, { userId: user.id, provider: routed.provider!, model: routed.model!, tokensInput: routed.tokensInput, tokensOutput: routed.tokensOutput, promptType: "squad_chat_router" });
            const parsed = parseRouterReply(routed.output, agents);
            if (parsed.ids.length) { responders = parsed.ids; via = "llm"; reason = parsed.reason; }
          }
          if (!responders.length) responders = routeByRules(clean, agents);
          totalCost += routerCost;
          const names = responders.map((id) => nameById.get(id)).filter(Boolean).join(" e ");
          await insert({
            author: "system", content: `Roteador: ${names}${reason ? ` (${reason})` : ""}`, cost_usd: routerCost,
            meta: { router: { agents: responders, via, reason } },
          });
        }
      }

      // Contexto do trabalho mais recente (uma vez só; cada agente recorta a parte dele).
      const contextFor = await loadMissionContext(admin, squad.id, user.id);
      const citedBlock = cited
        ? `Entrega citada pelo dono, "${cited.title}" (versão ${cited.version}). Responda sobre ela:\n${clip(String(cited.content || ""), CHAT_CITED_CHARS)}`
        : "";
      const missionContextFor = (agentId: string): string => [contextFor(agentId), citedBlock].filter(Boolean).join("\n\n");

      const deadlineAt = Date.now() + FUNCTION_DEADLINE_MS;
      const channel = thread === TEAM_THREAD ? "team" : "direct";

      // Quando o dono ensina algo duradouro ("use sempre Vancouver"), sugere um item de memória em paralelo às respostas.
      // Só sugere: o item entra como "suggested" e o dono confirma no próprio chat ou na aba Memória.
      const suggestMemory = async (): Promise<{ items: { id: string; kind: string; content: string }[]; cost: number } | null> => {
        try {
          const { data: existingRows } = await admin.from("squad_memories").select("content").eq("squad_id", squad.id).eq("owner_id", user.id).neq("status", "archived");
          const existing = (existingRows || []) as { content: string }[];
          const { count: pending } = await admin.from("squad_memories").select("id", { count: "exact", head: true })
            .eq("squad_id", squad.id).eq("owner_id", user.id).eq("status", "suggested");
          const room = Math.max(0, CHAT_MEMORY_MAX_PENDING - (pending || 0));
          if (!room) return null;
          const prompt = buildMemoryExtractionPrompt({
            source: "chat", ownerText: clean, existing,
            about: thread === TEAM_THREAD ? "canal #time" : `mensagem direta com ${nameById.get(thread)}`,
          });
          const res = await callWithFallback(admin, keys, {
            systemPrompt: prompt.system, messages: [{ role: "user", content: prompt.user }], temperature: 0.2, mode: "text", maxTokens: 800,
            deadlineAt: Date.now() + 25_000,
          });
          if (!res || !res.ok || !res.output) return null;
          const cost = estimateCost(res.model!, res.tokensInput, res.tokensOutput);
          await logAiUsage(admin, { userId: user.id, provider: res.provider!, model: res.model!, tokensInput: res.tokensInput, tokensOutput: res.tokensOutput, promptType: "squad_chat_memory" });
          const items = parseMemoryExtraction(res.output, existing).slice(0, room);
          if (!items.length) return { items: [], cost };
          const { data: rows, error } = await admin.from("squad_memories")
            .insert(items.map((m) => ({ squad_id: squad.id, owner_id: user.id, kind: m.kind, content: m.content, source: "auto", status: "suggested", ...(isEditor ? { created_by: authUser.id, created_by_name: speakerName } : {}) })))
            .select("id, kind, content");
          if (error) throw error;
          return { items: (rows || []) as { id: string; kind: string; content: string }[], cost };
        } catch (e) {
          console.warn("[squad-chat] suggestMemory failed:", (e as Error).message);
          return null;
        }
      };
      const memoryPromise = looksLikeTeaching(clean) ? suggestMemory() : Promise.resolve(null);
      // O escritório mostra quem está pensando e quem respondeu (eventos reais, sem missão).
      await Promise.all(responders.map((id) => emitChatEvent(admin, { squadId: squad.id, ownerId: user.id, type: "chat_thinking", agentId: id, room: agents.find((a) => a.id === id)?.room ?? null, text: "Pensando" })));
      const results = await Promise.all(responders.map(async (agentId) => {
        const agent = agents.find((a) => a.id === agentId)!;
        const system = buildChatSystemPrompt({
          agentSystemPrompt: agent.system_prompt, agentName: agent.name, team: agents.map((a) => ({ name: a.name, role: a.role })),
          memoryContext, missionContext: missionContextFor(agentId), channel,
        });
        const callParams = {
          systemPrompt: system, messages: [{ role: "user", content: buildTranscriptMessage(history, clean, isEditor ? speakerName : undefined) }],
          temperature: 0.5, maxTokens: CHAT_MAX_OUTPUT_TOKENS, deadlineAt,
        };
        const res = emit
          ? await callStreamingWithFallback(admin, keys, callParams, (text) => emit({ type: "delta", agentId: agent.id, text }))
          : await callWithFallback(admin, keys, { ...callParams, mode: "text" });
        return { agent, res };
      }));

      for (const { agent, res } of results) {
        if (!res || !res.ok || !res.output) {
          await insert({ author: "system", agent_id: agent.id, content: `${agent.name} não conseguiu responder agora (provedor de IA indisponível). Tente de novo em instantes.`, meta: { error: true } });
          await emitChatEvent(admin, { squadId: squad.id, ownerId: user.id, type: "chat_failed", agentId: agent.id, room: agent.room ?? null, text: "Sem resposta" });
          continue;
        }
        const cost = estimateCost(res.model!, res.tokensInput, res.tokensOutput);
        totalCost += cost;
        await logAiUsage(admin, { userId: user.id, provider: res.provider!, model: res.model!, tokensInput: res.tokensInput, tokensOutput: res.tokensOutput, promptType: "squad_chat" });
        const content = res.output.trim() + (res.finishReason === "length" ? " […]" : "");
        await insert({
          author: "agent", agent_id: agent.id, content, cost_usd: cost, tokens_input: res.tokensInput, tokens_output: res.tokensOutput,
          provider: res.provider, model: res.model, meta: res.finishReason === "length" ? { truncated: true } : {},
        });
        await emitChatEvent(admin, { squadId: squad.id, ownerId: user.id, type: "chat_replied", agentId: agent.id, room: agent.room ?? null, text: "Respondeu" });
      }

      // Sugestão de memória (se o dono ensinou algo): vira um cartão no chat; o custo da extração conta no teto da conversa.
      const mem = await memoryPromise;
      if (mem) {
        totalCost += mem.cost;
        await insert({
          author: "system", content: mem.items.length ? "Sugestão de memória" : "Nada novo para guardar na memória", cost_usd: mem.cost,
          meta: { memory: { items: mem.items } },
        });
      }

      // Aviso quando a conversa cruza 80% ou 100% do teto do mês.
      const spentAfter = spentBefore + totalCost;
      const crossing = capCrossing(spentBefore, spentAfter, cap);
      if (crossing) {
        await insert({
          author: "system", meta: { cap: crossing },
          content: crossing === "exceeded"
            ? "Teto mensal da conversa atingido. Aumente o teto para continuar conversando."
            : "A conversa deste mês passou de 80% do teto.",
        });
      }
      // O editor vê só a cota dele; o teto do dono (e quanto já foi gasto no total) não é mostrado.
      if (isEditor) return { messages: inserted, quota: memberQuota(memberSpentBefore + totalCost, memberCap) };
      return { messages: inserted, usage: usageOf(spentAfter, cap) };
    };

    if (action === "send") {
      if (!body?.stream) return json(await handleSend());
      // Envio em stream: responde já com SSE e roda o mesmo fluxo por trás. Erros viram um evento `error` (mesma mensagem do modo normal).
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const emit = (ev: Record<string, unknown>) => { try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}

`)); } catch { /* cliente desconectou */ } };
          try {
            const r = await handleSend(emit);
            emit({ type: "done", ...r });
          } catch (e) {
            const he = e instanceof HttpError;
            if (!he) console.error("[squad-chat] stream send failed:", (e as Error).message);
            emit({ type: "error", error: he ? (e as HttpError).message : "Erro interno ao conversar com o time", code: he ? (e as HttpError).code : undefined });
          }
          try { controller.close(); } catch { /* já fechado */ }
        },
      });
      return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" } });
    }

    // Reunião: o dono faz uma pergunta e até 4 agentes discutem em 2 rodadas; a diretora resume. Cada etapa é uma chamada
    // (meeting_start roda a rodada 1; meeting_next roda a 2 e depois o resumo), para nenhuma passar do tempo da função.
    if (action === "meeting_start" || action === "meeting_next") {
      const { squad, template } = await loadOwnedSquad(String(body?.squadId || ""));
      const { data: agentRows } = await admin.from("squad_agents").select("id, slug, name, role, room, system_prompt, sort_order").eq("squad_id", squad.id).order("sort_order");
      const agents = (agentRows || []) as AgentRow[];

      const cap = Number(squad.chat_monthly_cap_usd);
      const spentBefore = await monthSpend(squad.id);
      if (chatBudget(spentBefore, cap).state === "exceeded") {
        throw new HttpError(402, "O teto mensal da conversa deste squad foi atingido. Aumente o teto para continuar.", "chat_cap_reached");
      }
      const keys = await getOrderedKeysForUser(admin, user.id);
      if (!keys.length) throw new HttpError(400, "Nenhuma chave de API configurada. Adicione uma em Configurações para conversar com o time.");

      const inserted: any[] = [];
      const insert = async (row: Record<string, unknown>) => {
        const { data, error } = await admin.from("squad_chat_messages").insert({ squad_id: squad.id, owner_id: user.id, thread: TEAM_THREAD, ...row }).select().single();
        if (error) throw error;
        inserted.push(data);
        return data;
      };

      let meetingId = "";
      let question = "";
      let participants: string[] = [];
      if (action === "meeting_start") {
        const raw = cleanChatText(body?.question);
        if (!raw) throw new HttpError(400, "Escreva a pergunta da reunião");
        const { count: recent } = await admin.from("squad_chat_messages").select("id", { count: "exact", head: true })
          .eq("squad_id", squad.id).eq("author", "user").gte("created_at", new Date(Date.now() - 60_000).toISOString());
        if ((recent || 0) >= CHAT_RATE_LIMIT_PER_MIN) throw new HttpError(429, "Muitas mensagens em pouco tempo. Aguarde um minuto.", "chat_rate_limit");
        participants = pickMeetingParticipants(body?.participants, agents);
        if (!participants.length) throw new HttpError(400, "Escolha ao menos um agente para a reunião");
        const pii = screenInput(raw, squad.sensitivity);
        const sec = template.maskSecrets ? maskSecrets(pii.text) : { text: pii.text, findings: [] as { type: string; count: number }[] };
        question = sec.text;
        meetingId = crypto.randomUUID();
        const meta: Record<string, unknown> = { meeting: { id: meetingId, round: 0 } };
        if (pii.findings.length) meta.masked_pii = pii.findings;
        if (sec.findings.length) meta.masked_secrets = sec.findings;
        await insert({ author: "user", content: `Reunião: ${question}`, meta });
        const names = participants.map((id) => agents.find((a) => a.id === id)?.name).filter(Boolean).join(", ");
        await insert({
          author: "system", content: `Reunião aberta com ${names}: 2 rodadas e um resumo da coordenação.`,
          meta: { meeting: { id: meetingId, round: 0, participants, question } },
        });
        await emitChatEvent(admin, { squadId: squad.id, ownerId: user.id, type: "meeting_started", text: "Reunião aberta" });
      } else {
        meetingId = String(body?.meetingId || "");
        const { data: opening } = await admin.from("squad_chat_messages").select("meta").eq("squad_id", squad.id).eq("thread", TEAM_THREAD).eq("author", "system")
          .contains("meta", { meeting: { id: meetingId, round: 0 } }).order("created_at").limit(1).maybeSingle();
        const m = (opening?.meta as any)?.meeting;
        if (!m || !Array.isArray(m.participants)) throw new HttpError(404, "Reunião não encontrada");
        participants = pickMeetingParticipants(m.participants, agents);
        question = String(m.question || "");
      }

      const { data: memRows } = await admin.from("squad_memories").select("id, kind, content, pinned, status, created_at")
        .eq("squad_id", squad.id).eq("owner_id", user.id).eq("status", "active");
      const run = await runMeetingNext({
        admin, userId: user.id, squadId: squad.id, agents, keys, meetingId, question, participants, insert,
        memoryContext: buildMemoryContext(squad.memory || "", (memRows || []) as MemoryItem[]),
        contextFor: await loadMissionContext(admin, squad.id, user.id), deadlineAt: Date.now() + 60_000,
      });
      const spentAfter = spentBefore + run.cost;
      const crossing = capCrossing(spentBefore, spentAfter, cap);
      if (crossing) {
        await insert({
          author: "system", meta: { cap: crossing },
          content: crossing === "exceeded" ? "Teto mensal da conversa atingido. Aumente o teto para continuar conversando." : "A conversa deste mês passou de 80% do teto.",
        });
      }
      return json({ meetingId, stage: run.stage, done: run.done, messages: inserted, usage: usageOf(spentAfter, cap), meetingCapUsd: MEETING_CAP_USD, maxParticipants: MEETING_MAX_PARTICIPANTS });
    }

    throw new HttpError(400, "Ação desconhecida");
  } catch (e: any) {
    if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
    console.error("[squad-chat] error:", e);
    return json({ error: e?.message || "Erro interno" }, 500);
  }
});
