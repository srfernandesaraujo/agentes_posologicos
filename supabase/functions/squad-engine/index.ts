// Motor do Escritório de Agentes. Ações (POST JSON, sempre autenticado como o dono do squad):
//   list_templates                                   → templates e seus formulários
//   create_squad   { templateSlug, name? }           → cria o squad e os agentes a partir do template
//   start_mission  { squadId, formData, costCapUsd? }→ valida o formulário, cria missão e tarefas
//   run_next       { missionId }                     → executa UMA tarefa (job curto, estado salvo ao fim)
//   run_all        { missionId }                     → encadeia tarefas até o limite de tempo; devolve hasMore
//   raise_cap      { missionId, costCapUsd }         → aumenta o teto e retoma uma missão pausada
//   decide         { missionId, decision, comment? } → "approve" ou "changes" na entrega final
//   (Fase D) o colega EDITOR pode start_mission, run_next, run_all, decide e answer_question, só nas missões que ele abriu, com o
//   teto da missão limitado ao que sobra da cota mensal dele; as demais ações seguem só do dono.
//   answer_question{ questionId, answer }            → responde uma pergunta do squad e retoma a missão
//   update_memory  { squadId, memory }               → memória/preferências do squad
//   memory_add     { squadId, content, kind? }       → item de memória manual (já ativo)
//   memory_update  { memoryId, content?, kind?, pinned?, status? } → confirma/descarta sugestão, edita, fixa, arquiva
//   set_schedule   { squadId, ... }                  → agendamento de squads contínuos
// Cada passo grava eventos em squad_events; o escritório visual só lê esses eventos.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkForm, clampCap, screenInput, maskPii, maskSecrets, isDuplicateMemory, MEMORY_KINDS, MEMORY_MAX_CHARS, type MemoryKind } from "../_shared/squadCore.ts";
import { getTemplate, listTemplates } from "../_shared/squadTemplates.ts";
import { canDoTeam, editorMissionCap, editorOwnsMission, memberQuota, resolveTeamRole, teamAccessAllowed, teamDisplayName } from "../_shared/squadTeamAccess.ts";
import { monthStartIso } from "../_shared/squadChatCore.ts";
import { HttpError, answerQuestion, createMission, decideMission, emit, loadOwnedMission, runNext } from "../_shared/squadRunner.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// A plataforma encerra a edge function (erro 546) se ela passar do limite de tempo. Não começa etapa nova depois de
// RUN_ALL_BUDGET_MS, e toda chamada ao modelo recebe só o tempo que sobra até FUNCTION_DEADLINE_MS.
const RUN_ALL_BUDGET_MS = 45_000;
const FUNCTION_DEADLINE_MS = 125_000;
const MAX_MEMORY_CHARS = 6000;
const MAX_MEMORY_ITEMS = 100;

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
    // `authUser` é quem fez o pedido. `user` é o DONO do squad (chaves, custo, dono das linhas): igual a `authUser` para o dono e
    // trocado pelo dono quando um colega EDITOR faz uma ação permitida (ver authorizeSquad). Ações só do dono seguem com `user` = quem pediu.
    let user = authUser;

    const admin = createClient(supabaseUrl, serviceKey);
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    const loadOwnedSquad = async (squadId: string) => {
      const { data: squad } = await admin.from("squads").select("*").eq("id", squadId).maybeSingle();
      if (!squad || squad.owner_id !== user.id) throw new HttpError(404, "Squad não encontrado");
      const template = getTemplate(squad.template_slug);
      if (!template) throw new HttpError(400, "Template do squad não existe mais");
      return { squad, template };
    };

    /** Squad + papel de quem pede. O editor só passa nas ações da lista de permissão e vira "o dono" para as chaves e o custo. */
    const authorizeSquad = async (squadId: string, teamAction: string) => {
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
        if (!canDoTeam(r, teamAction)) throw new HttpError(403, "Você não tem permissão para isso neste squad.", "forbidden");
        role = "editor";
        member = (ms || [])[0] as { monthly_cap_usd: number | string };
        user = { ...authUser, id: squad.owner_id };
      }
      if (!template) throw new HttpError(400, "Template do squad não existe mais");
      return { squad, template, role, member };
    };
    /** Missão + papel. O editor só conduz as missões que ele abriu (o custo delas é da cota dele). */
    const authorizeMission = async (missionId: string, teamAction: string) => {
      if (!/^[0-9a-f-]{36}$/i.test(missionId)) throw new HttpError(404, "Missão não encontrada");
      const { data: mission } = await admin.from("squad_missions").select("*").eq("id", missionId).maybeSingle();
      if (!mission) throw new HttpError(404, "Missão não encontrada");
      const ctx = await authorizeSquad(mission.squad_id, teamAction);
      if (ctx.role === "editor" && !editorOwnsMission(mission.actor_id, authUser.id)) throw new HttpError(403, "Você só conduz as missões que você abriu.", "forbidden");
      return { mission, ...ctx };
    };
    const memberSpend = async (squadId: string): Promise<number> => {
      const { data, error } = await admin.rpc("squad_member_month_spend", { p_squad: squadId, p_user: authUser.id, p_since: monthStartIso() });
      if (error) throw error;
      return Number(data || 0);
    };
    const actorName = async (): Promise<string> => {
      const { data: prof } = await admin.from("profiles").select("display_name").eq("user_id", authUser.id).maybeSingle();
      const md = (authUser.user_metadata || {}) as Record<string, unknown>;
      return teamDisplayName(prof?.display_name, md.full_name, md.name);
    };
    /** Editor sem cota: a missão dele pausa (o dono pode continuar aumentando o teto) e a chamada é recusada. */
    const guardEditorQuota = async (mission: any, member: { monthly_cap_usd: number | string } | null) => {
      if (!member) return;
      if (memberQuota(await memberSpend(mission.squad_id), Number(member.monthly_cap_usd)).state !== "exceeded") return;
      if (mission.status === "running") {
        await admin.from("squad_missions").update({ status: "paused" }).eq("id", mission.id).eq("status", "running");
        await emit(admin, mission, { type: "budget_paused", text: "A cota mensal do colega acabou. Missão pausada: o dono pode continuar aumentando o teto da missão." });
      }
      throw new HttpError(402, "Sua cota mensal neste squad acabou. A missão ficou pausada; peça ao dono para continuar.", "member_cap_reached");
    };

    if (action === "list_templates") {
      return json({
        templates: listTemplates().map((t) => ({
          slug: t.slug, name: t.name, kind: t.kind, sensitivity: t.sensitivity, environment: t.environment,
          defaultCapUsd: t.defaultCapUsd, maxCapUsd: t.maxCapUsd, estimatedCostUsd: t.estimatedCostUsd,
          formFields: t.formFields,
          agents: t.agents.map((a) => ({ slug: a.slug, name: a.name, role: a.role, room: a.room })),
        })),
      });
    }

    if (action === "create_squad") {
      const template = getTemplate(String(body?.templateSlug || ""));
      if (!template) throw new HttpError(400, "Template inexistente");
      const name = String(body?.name || template.name).trim().slice(0, 80) || template.name;
      const { data: squad, error } = await admin.from("squads").insert({
        owner_id: user.id, template_slug: template.slug, name, kind: template.kind,
        sensitivity: template.sensitivity, environment: template.environment, default_cost_cap_usd: template.defaultCapUsd,
      }).select().single();
      if (error) throw error;
      const { error: agErr } = await admin.from("squad_agents").insert(
        template.agents.map((a, i) => ({
          squad_id: squad.id, owner_id: user.id, slug: a.slug, name: a.name, role: a.role, room: a.room,
          system_prompt: a.systemPrompt, sort_order: i,
        })),
      );
      if (agErr) { await admin.from("squads").delete().eq("id", squad.id); throw agErr; }
      return json({ squad });
    }

    if (action === "start_mission") {
      const { squad, template, role, member } = await authorizeSquad(String(body?.squadId || ""), "mission_start");
      const isEditor = role === "editor";
      let editorRemaining = 0;
      if (isEditor) {
        const q = memberQuota(await memberSpend(squad.id), Number(member!.monthly_cap_usd));
        if (q.state === "exceeded") throw new HttpError(402, "Sua cota mensal neste squad acabou. Peça ao dono para aumentar.", "member_cap_reached");
        editorRemaining = q.remainingUsd;
      }
      const form = checkForm(template.formFields, (body?.formData && typeof body.formData === "object" ? body.formData : {}) as Record<string, unknown>);
      if (!form.ok) throw new HttpError(400, `Preencha: ${form.missing.join(", ")}`);

      // Squads de saúde: mascara identificadores antes de qualquer envio a modelo.
      const piiFindings: { type: string; count: number }[] = [];
      const secretFindings: { type: string; count: number }[] = [];
      // Squads de código: chaves, tokens e senhas colados também são mascarados antes de qualquer envio.
      const screen = (v: string) => {
        const pii = screenInput(v, squad.sensitivity);
        if (!template.maskSecrets) return { text: pii.text, pii: pii.findings, secrets: [] as { type: string; count: number }[] };
        const sec = maskSecrets(pii.text);
        return { text: sec.text, pii: pii.findings, secrets: sec.findings };
      };
      const briefScreen = screen(form.briefing);
      const maskedBrief = { text: briefScreen.text };
      piiFindings.push(...briefScreen.pii);
      secretFindings.push(...briefScreen.secrets);
      const formData: Record<string, string> = {};
      for (const [k, v] of Object.entries(form.clean)) {
        const m = screen(v);
        formData[k] = m.text;
        if (!template.formFields.find((f) => f.key === k)?.isBriefing) { piiFindings.push(...m.pii); secretFindings.push(...m.secrets); }
      }

      let cap = clampCap(body?.costCapUsd ?? squad.default_cost_cap_usd, template);
      // O teto da missão do editor nunca passa do que sobra da cota dele: é o que faz a missão pausar sozinha quando a cota acaba.
      if (isEditor) {
        cap = editorMissionCap(cap, editorRemaining);
        if (!cap) throw new HttpError(402, "Sua cota mensal restante é menor que o mínimo para abrir uma missão (US$ 0,05).", "member_cap_reached");
      }
      const mission = await createMission(admin, { squad, template, userId: user.id, briefing: maskedBrief.text, formData, capUsd: cap, trigger: "manual" });
      if (isEditor) await admin.from("squad_missions").update({ actor_id: authUser.id }).eq("id", mission.id);
      if (piiFindings.length) {
        await emit(admin, mission, { type: "pii_masked", text: "Dados pessoais foram mascarados antes do envio ao modelo.", payload: { findings: piiFindings } });
      }
      if (secretFindings.length) {
        await emit(admin, mission, { type: "secrets_masked", text: "Chaves, tokens ou senhas foram mascarados antes do envio ao modelo.", payload: { findings: secretFindings } });
      }
      // O editor recebe só o necessário para acompanhar (sem custo, tokens nem formulário bruto).
      const outMission = isEditor ? { id: mission.id, squad_id: mission.squad_id, briefing: mission.briefing, status: mission.status, created_at: mission.created_at } : mission;
      return json({ mission: outMission, piiFindings, secretFindings });
    }

    if (action === "run_next") {
      const { mission, member } = await authorizeMission(String(body?.missionId || ""), "mission_run");
      await guardEditorQuota(mission, member);
      return json(await runNext(admin, mission.id, user.id, Date.now() + FUNCTION_DEADLINE_MS));
    }

    if (action === "run_all") {
      const auth = await authorizeMission(String(body?.missionId || ""), "mission_run");
      await guardEditorQuota(auth.mission, auth.member);
      const missionId = auth.mission.id;
      const started = Date.now();
      const deadlineAt = started + FUNCTION_DEADLINE_MS;
      let last = await runNext(admin, missionId, user.id, deadlineAt);
      let ran = last.state === "task_done" ? 1 : 0;
      while (last.state === "task_done" && Date.now() - started < RUN_ALL_BUDGET_MS) {
        last = await runNext(admin, missionId, user.id, deadlineAt);
        if (last.state === "task_done") ran++;
      }
      // hasMore: ainda há tarefas a executar (o chamador deve chamar run_all de novo).
      return json({ ...last, tasksRun: ran, hasMore: last.state === "task_done" });
    }

    if (action === "raise_cap") {
      const mission = await loadOwnedMission(admin, String(body?.missionId || ""), user.id);
      const { template } = await loadOwnedSquad(mission.squad_id);
      const newCap = clampCap(body?.costCapUsd, template);
      if (newCap <= Number(mission.cost_usd)) throw new HttpError(400, "O novo teto precisa ser maior que o custo já gasto");
      await admin.from("squad_missions").update({
        cost_cap_usd: newCap, warned_80: false, ...(mission.status === "paused" ? { status: "running" } : {}),
      }).eq("id", mission.id);
      await emit(admin, mission, { type: "budget_raised", text: `Teto ajustado para US$ ${newCap.toFixed(2)}.`, payload: { cap_usd: newCap } });
      return json({ ok: true, costCapUsd: newCap });
    }

    if (action === "decide") {
      const decision = body?.decision === "approve" ? "approve" : body?.decision === "changes" ? "changes" : null;
      if (!decision) throw new HttpError(400, "Decisão inválida");
      const { mission, role } = await authorizeMission(String(body?.missionId || ""), "mission_decide");
      return json(await decideMission(admin, mission.id, user.id, decision, String(body?.comment || ""), role === "editor" ? await actorName() : undefined));
    }

    if (action === "answer_question") {
      const questionId = String(body?.questionId || "");
      const { data: q } = /^[0-9a-f-]{36}$/i.test(questionId) ? await admin.from("squad_questions").select("mission_id").eq("id", questionId).maybeSingle() : { data: null };
      if (!q) throw new HttpError(404, "Pergunta não encontrada");
      const { role } = await authorizeMission(q.mission_id, "mission_answer");
      return json(await answerQuestion(admin, questionId, user.id, String(body?.answer || ""), role === "editor" ? await actorName() : undefined));
    }

    if (action === "update_memory") {
      const { squad } = await loadOwnedSquad(String(body?.squadId || ""));
      const memory = String(body?.memory ?? "").slice(0, MAX_MEMORY_CHARS);
      await admin.from("squads").update({ memory }).eq("id", squad.id);
      return json({ ok: true });
    }

    const cleanMemory = (v: unknown): string => maskSecrets(maskPii(String(v ?? "")).text).text.replace(/\s+/g, " ").trim().slice(0, MEMORY_MAX_CHARS);
    const cleanKind = (v: unknown): MemoryKind => ((MEMORY_KINDS as string[]).includes(String(v)) ? (String(v) as MemoryKind) : "preference");

    if (action === "memory_add") {
      const { squad } = await loadOwnedSquad(String(body?.squadId || ""));
      const content = cleanMemory(body?.content);
      if (content.length < 3) throw new HttpError(400, "Escreva o item da memória");
      const { data: existing } = await admin.from("squad_memories").select("content").eq("squad_id", squad.id).neq("status", "archived");
      if ((existing || []).length >= MAX_MEMORY_ITEMS) throw new HttpError(400, `Limite de ${MAX_MEMORY_ITEMS} itens. Arquive algum antes de adicionar.`);
      if (isDuplicateMemory(content, existing || [])) throw new HttpError(409, "Esse item já está na memória");
      const { data: row, error } = await admin.from("squad_memories").insert({
        squad_id: squad.id, owner_id: user.id, kind: cleanKind(body?.kind), content, source: "manual", status: "active",
      }).select().single();
      if (error) throw error;
      return json({ memory: row });
    }

    if (action === "memory_update") {
      const { data: mem } = await admin.from("squad_memories").select("*").eq("id", String(body?.memoryId || "")).maybeSingle();
      if (!mem || mem.owner_id !== user.id) throw new HttpError(404, "Item de memória não encontrado");
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body?.content !== undefined) {
        const content = cleanMemory(body.content);
        if (content.length < 3) throw new HttpError(400, "O item não pode ficar vazio");
        patch.content = content;
      }
      if (body?.kind !== undefined) patch.kind = cleanKind(body.kind);
      if (typeof body?.pinned === "boolean") patch.pinned = body.pinned;
      if (body?.status !== undefined) {
        if (!["active", "archived"].includes(String(body.status))) throw new HttpError(400, "Estado inválido");
        patch.status = body.status;
      }
      const { data: row, error } = await admin.from("squad_memories").update(patch).eq("id", mem.id).select().single();
      if (error) throw error;
      // Sugestão confirmada: o escritório mostra a diretora anotando na memória.
      if (mem.status === "suggested" && patch.status === "active" && mem.mission_id) {
        const { data: mission } = await admin.from("squad_missions").select("id, squad_id, owner_id").eq("id", mem.mission_id).maybeSingle();
        if (mission) await emit(admin, mission, { type: "memory_saved", text: "Anotado na memória" });
      }
      return json({ memory: row });
    }

    if (action === "set_schedule") {
      const { squad, template } = await loadOwnedSquad(String(body?.squadId || ""));
      if (template.kind !== "continuous") throw new HttpError(400, "Só squads contínuos têm agendamento");
      const frequency = body?.frequency === "daily" ? "daily" : "weekly";
      const hour = Number(body?.runHour);
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new HttpError(400, "Hora inválida (0 a 23, horário de Brasília)");
      const dow = frequency === "weekly" ? Number(body?.runDayOfWeek) : null;
      if (frequency === "weekly" && (!Number.isInteger(dow) || (dow as number) < 0 || (dow as number) > 6)) throw new HttpError(400, "Dia da semana inválido");
      const form = checkForm(template.formFields, (body?.formData && typeof body.formData === "object" ? body.formData : {}) as Record<string, unknown>);
      if (!form.ok) throw new HttpError(400, `Preencha: ${form.missing.join(", ")}`);
      const monthly = Math.min(Math.max(Number(body?.monthlyCapUsd) || 20, 1), 200);
      const { data: sched, error } = await admin.from("squad_schedules").upsert({
        squad_id: squad.id, owner_id: user.id, enabled: body?.enabled !== false, frequency, run_hour: hour,
        run_day_of_week: dow, form_data: form.clean, cost_cap_usd: clampCap(body?.costCapUsd, template), monthly_cap_usd: monthly,
      }, { onConflict: "squad_id" }).select().single();
      if (error) throw error;
      return json({ schedule: sched });
    }

    throw new HttpError(400, "Ação desconhecida");
  } catch (e: any) {
    if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
    console.error("[squad-engine] error:", e);
    return json({ error: e?.message || "Erro interno" }, 500);
  }
});
