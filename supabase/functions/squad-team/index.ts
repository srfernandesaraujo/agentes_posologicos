// Fase D: colegas humanos no squad. Ações (POST JSON, sempre autenticado). O papel de quem pede (dono, editor, leitor) é conferido
// em `canDoTeam` (squadTeamAccess.ts) antes de qualquer ação; quem não é dono nem membro recebe o mesmo 404 de um squad que não existe.
//   invite_info   { token }                       → mostra o squad e o papel do convite, sem entrar
//   accept_invite { token }                       → entra pelo link (conta obrigatória; convite de uso único)
//   list_shared   {}                              → squads em que o usuário é colega (editor ou leitor)
//   view          { squadId }                     → o squad visto por dono, editor ou leitor (campos seguros, sem custo)
//   mission       { squadId, missionId }          → tarefas, entregas e eventos de uma missão (leitura)
//   create_invite { squadId, role } | revoke_invite { squadId, inviteId } | list_members { squadId }
//   remove_member { squadId, userId } | set_member_cap { squadId, userId, capUsd } | set_member_role { squadId, userId, role }
//   ack_health    { squadId, confirm: true }      → dono confirma anonimização e autorização (obrigatório em squads de saúde)
//   memory_list   { squadId }                     → (dono, editor) memória ativa e sugestões pendentes
//   memory_add    { squadId, content, kind? }     → (editor) item de memória manual, já ativo, com o nome de quem criou
//   memory_update { squadId, memoryId, content?, kind?, status? } → (editor) confirmar (active), descartar (archived) ou editar
//   leave         { squadId }                     → o colega sai
// Todas só do dono, exceto view e leave. D1 não dá ao colega nenhuma escrita no squad.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { HttpError } from "../_shared/squadRunner.ts";
import { isDuplicateMemory, maskPii, maskSecrets, MEMORY_KINDS, MEMORY_MAX_CHARS } from "../_shared/squadCore.ts";
import {
  TEAM_INVITE_TTL_MS, TEAM_MAX_ACTIVE_INVITES, memberQuota, TEAM_MAX_MEMBERS, canAddMember, canDoTeam, checkTeamInvite, clampMemberCap, hashInviteToken,
  looksLikeInviteToken, newInviteToken, normalizeTeamRole, requiresHealthAck, resolveTeamRole, teamAccessAllowed, teamDisplayName,
} from "../_shared/squadTeamAccess.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

const UUID = /^[0-9a-f-]{36}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user: authUser } } = await userClient.auth.getUser();
    if (!authUser) return json({ error: "Não autenticado" }, 401);

    const admin = createClient(supabaseUrl, serviceKey);
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    const displayNameOf = async (): Promise<string> => {
      const { data: prof } = await admin.from("profiles").select("display_name").eq("user_id", authUser.id).maybeSingle();
      const md = (authUser.user_metadata || {}) as Record<string, unknown>;
      return teamDisplayName(prof?.display_name, md.full_name, md.name);
    };

    /** Convite pelo token: valida e devolve a linha do convite e do squad. Mesma mensagem para qualquer falha de token. */
    const loadInvite = async (token: unknown) => {
      if (!looksLikeInviteToken(token)) throw new HttpError(404, "Este convite não é válido ou expirou.", "invite_invalid");
      const { data: inv } = await admin.from("squad_invites").select("id, squad_id, role, revoked_at, used_at, expires_at")
        .eq("token_hash", await hashInviteToken(token)).maybeSingle();
      const { data: squad } = inv ? await admin.from("squads").select("id, name, owner_id, sensitivity, team_health_ack_at").eq("id", inv.squad_id).maybeSingle() : { data: null };
      const check = checkTeamInvite(inv, squad, Date.now());
      if (!check.ok) throw new HttpError(check.status, check.message, check.code);
      return { inv: inv!, squad: squad!, role: check.role };
    };

    // ---------- antes de ser membro: olhar e aceitar o convite ----------
    if (action === "invite_info") {
      const { squad, role } = await loadInvite(body?.token);
      const { data: ownerProf } = await admin.from("profiles").select("display_name").eq("user_id", squad.owner_id).maybeSingle();
      return json({
        squadName: squad.name, role, ownerName: teamDisplayName(ownerProf?.display_name, "O dono"),
        health: requiresHealthAck(squad.sensitivity), isOwner: squad.owner_id === authUser.id,
      });
    }
    if (action === "accept_invite") {
      const { inv, squad, role } = await loadInvite(body?.token);
      // O dono abrindo o próprio link só volta para o squad (e o convite não é consumido).
      if (squad.owner_id === authUser.id) return json({ squadId: squad.id, role: "owner", name: squad.name });

      const { data: members } = await admin.from("squad_members").select("user_id, role").eq("squad_id", squad.id);
      const existing = (members || []).find((x: any) => x.user_id === authUser.id);
      if (existing) return json({ squadId: squad.id, role: existing.role, name: squad.name });
      if (!canAddMember((members || []).length, false)) throw new HttpError(409, `Este squad já tem ${TEAM_MAX_MEMBERS} colegas.`, "team_full");

      // Reserva atômica: só uma chamada consome o convite (dois cliques ou duas pessoas com o mesmo link não entram os dois).
      const { data: claimed } = await admin.from("squad_invites").update({ used_at: new Date().toISOString(), used_by: authUser.id })
        .eq("id", inv.id).is("used_at", null).is("revoked_at", null).select("id");
      if (!claimed || !claimed.length) throw new HttpError(404, "Este convite não é válido ou expirou.", "invite_invalid");

      const name = await displayNameOf();
      const { error: insErr } = await admin.from("squad_members").insert({ squad_id: squad.id, user_id: authUser.id, role, display_name: name });
      if (insErr) {
        // Não entrou: devolve o convite para não queimar o link.
        await admin.from("squad_invites").update({ used_at: null, used_by: null }).eq("id", inv.id);
        throw insErr;
      }
      return json({ squadId: squad.id, role, name: squad.name });
    }

    if (action === "list_shared") {
      const { data: mine } = await admin.from("squad_members").select("squad_id, role").eq("user_id", authUser.id);
      const ids = (mine || []).map((m: any) => m.squad_id);
      if (!ids.length) return json({ squads: [] });
      const { data: sq } = await admin.from("squads").select("id, name, template_slug, environment, kind, sensitivity, team_health_ack_at, owner_id").in("id", ids);
      const roleOf = new Map((mine || []).map((m: any) => [m.squad_id, m.role]));
      const visible = (sq || []).filter((s: any) => teamAccessAllowed(s.sensitivity, s.team_health_ack_at));
      const ownerIds = [...new Set(visible.map((s: any) => s.owner_id))];
      const { data: profs } = ownerIds.length ? await admin.from("profiles").select("user_id, display_name").in("user_id", ownerIds) : { data: [] };
      const ownerName = new Map((profs || []).map((p: any) => [p.user_id, p.display_name]));
      return json({
        squads: visible.map((s: any) => ({
          id: s.id, name: s.name, template_slug: s.template_slug, environment: s.environment, kind: s.kind, sensitivity: s.sensitivity,
          role: roleOf.get(s.id), ownerName: teamDisplayName(ownerName.get(s.owner_id), "Dono"),
        })),
      });
    }

    // ---------- daqui em diante a ação é sobre um squad existente ----------
    const squadId = String(body?.squadId || "");
    if (!UUID.test(squadId)) throw new HttpError(404, "Squad não encontrado");
    const { data: squad } = await admin.from("squads").select("id, name, owner_id, sensitivity, kind, environment, template_slug, team_health_ack_at, created_at").eq("id", squadId).maybeSingle();
    if (!squad) throw new HttpError(404, "Squad não encontrado");
    const { data: members } = await admin.from("squad_members").select("user_id, role, monthly_cap_usd").eq("squad_id", squadId);
    const role = resolveTeamRole(authUser.id, squad.owner_id, (members || []) as { user_id: string; role: string }[]);
    if (!canDoTeam(role, action)) {
      if (role === "none") throw new HttpError(404, "Squad não encontrado");
      throw new HttpError(403, "Você não tem permissão para isso neste squad.", "forbidden");
    }
    // Colega de squad de saúde sem a liberação do dono não faz nada (mesma resposta de um squad que não existe).
    if (action !== "leave" && role !== "owner" && !teamAccessAllowed(squad.sensitivity, squad.team_health_ack_at)) throw new HttpError(404, "Squad não encontrado");
    const nowIso = () => new Date().toISOString();

    if (action === "view" || action === "mission") {
      // Colega sem a liberação de saúde do dono não vê nada (mesma resposta de um squad que não existe).
      if (role !== "owner" && !teamAccessAllowed(squad.sensitivity, squad.team_health_ack_at)) throw new HttpError(404, "Squad não encontrado");
    }
    if (action === "view") {
      const { data: people } = await admin.from("squad_members").select("display_name, role").eq("squad_id", squadId).order("joined_at");
      const { data: ownerProf } = await admin.from("profiles").select("display_name").eq("user_id", squad.owner_id).maybeSingle();
      const { data: agents } = await admin.from("squad_agents").select("id, slug, name, role, room, sort_order").eq("squad_id", squadId).order("sort_order");
      // Sem custo, tokens, formulário bruto nem erros internos: só o que o colega precisa para acompanhar.
      const { data: missions } = await admin.from("squad_missions").select("id, briefing, status, trigger, created_at, completed_at, actor_id").eq("squad_id", squadId).order("created_at", { ascending: false }).limit(30);
      // Cota do editor (o teto do dono e o gasto total não são mostrados) e quais missões são dele.
      const me = (members || []).find((m: any) => m.user_id === authUser.id) as { monthly_cap_usd: number | string } | undefined;
      let quota = null;
      if (role === "editor" && me) {
        const { data: spent } = await admin.rpc("squad_member_month_spend", { p_squad: squadId, p_user: authUser.id, p_since: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString() });
        quota = memberQuota(Number(spent || 0), Number(me.monthly_cap_usd));
      }
      const { data: memories } = await admin.from("squad_memories").select("id, kind, content, pinned, created_at").eq("squad_id", squadId).eq("status", "active").order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(100);
      return json({
        role,
        squad: { id: squad.id, name: squad.name, kind: squad.kind, environment: squad.environment, template_slug: squad.template_slug, sensitivity: squad.sensitivity, created_at: squad.created_at },
        agents: agents || [], quota, memories: memories || [],
        missions: (missions || []).map(({ actor_id, ...m }: any) => ({ ...m, mine: !!actor_id && actor_id === authUser.id })),
        people: [{ name: teamDisplayName(ownerProf?.display_name, "Dono"), role: "owner" }, ...((people || []) as any[]).map((p) => ({ name: p.display_name, role: p.role }))],
      });
    }
    if (action === "mission") {
      const missionId = String(body?.missionId || "");
      if (!UUID.test(missionId)) throw new HttpError(404, "Missão não encontrada");
      // A missão precisa ser DESTE squad: o squadId do pedido já foi autorizado, o missionId não.
      const { data: mission } = await admin.from("squad_missions").select("id, briefing, status, trigger, created_at, completed_at, actor_id").eq("id", missionId).eq("squad_id", squadId).maybeSingle();
      if (!mission) throw new HttpError(404, "Missão não encontrada");
      const { actor_id: missionActor, ...missionSafe } = mission as any;
      const { data: questions } = await admin.from("squad_questions").select("id, agent_id, question, options, why, status, answer, created_at").eq("mission_id", missionId).order("created_at");
      const { data: tasks } = await admin.from("squad_tasks").select("id, agent_id, position, title, status, duration_ms").eq("mission_id", missionId).order("position");
      const { data: deliverables } = await admin.from("squad_deliverables").select("id, agent_id, title, kind, version, status, content, created_at").eq("mission_id", missionId).eq("squad_id", squadId).order("created_at");
      const { data: events } = await admin.from("squad_events").select("id, mission_id, agent_id, type, text, room, payload, created_at").eq("mission_id", missionId).eq("squad_id", squadId).order("id", { ascending: false }).limit(300);
      return json({ mission: { ...missionSafe, mine: !!missionActor && missionActor === authUser.id }, tasks: tasks || [], deliverables: deliverables || [], events: events || [], questions: questions || [] });
    }

    // ---------- memória (editor e dono): a escrita do editor passa por aqui, com os mesmos filtros do motor ----------
    const MAX_MEMORY_ITEMS = 100;
    const cleanMemory = (v: unknown): string => maskSecrets(maskPii(String(v ?? "")).text).text.replace(/\s+/g, " ").trim().slice(0, MEMORY_MAX_CHARS);
    const cleanKind = (v: unknown): string => ((MEMORY_KINDS as string[]).includes(String(v)) ? String(v) : "preference");
    const memSafe = (m: Record<string, any>) => ({
      id: m.id, kind: m.kind, content: m.content, pinned: m.pinned, status: m.status, source: m.source, created_at: m.created_at, created_by_name: m.created_by_name ?? null,
    });
    if (action === "memory_list") {
      if (role !== "owner" && !teamAccessAllowed(squad.sensitivity, squad.team_health_ack_at)) throw new HttpError(404, "Squad não encontrado");
      const { data } = await admin.from("squad_memories").select("id, kind, content, pinned, status, source, created_at, created_by_name")
        .eq("squad_id", squadId).in("status", ["active", "suggested"]).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(150);
      return json({ memories: (data || []).map(memSafe) });
    }
    if (action === "memory_add") {
      const content = cleanMemory(body?.content);
      if (content.length < 3) throw new HttpError(400, "Escreva o item da memória");
      const { data: existing } = await admin.from("squad_memories").select("content").eq("squad_id", squadId).neq("status", "archived");
      if ((existing || []).length >= MAX_MEMORY_ITEMS) throw new HttpError(400, `Limite de ${MAX_MEMORY_ITEMS} itens. Peça ao dono para arquivar algum.`);
      if (isDuplicateMemory(content, existing || [])) throw new HttpError(409, "Esse item já está na memória");
      const { data: row, error } = await admin.from("squad_memories").insert({
        squad_id: squadId, owner_id: squad.owner_id, kind: cleanKind(body?.kind), content, source: "manual", status: "active",
        created_by: authUser.id, created_by_name: await displayNameOf(),
      }).select().single();
      if (error) throw error;
      return json({ memory: memSafe(row) });
    }
    if (action === "memory_update") {
      const { data: mem } = await admin.from("squad_memories").select("*").eq("id", String(body?.memoryId || "")).eq("squad_id", squadId).maybeSingle();
      if (!mem) throw new HttpError(404, "Item de memória não encontrado");
      const patch: Record<string, unknown> = { updated_at: nowIso() };
      if (body?.content !== undefined) {
        const content = cleanMemory(body.content);
        if (content.length < 3) throw new HttpError(400, "O item não pode ficar vazio");
        patch.content = content;
      }
      if (body?.kind !== undefined) patch.kind = cleanKind(body.kind);
      // Editor confirma, descarta ou edita. Fixar no topo e arquivar o que já está ativo ficam com o dono (aqui só "active" e "archived" de sugestões).
      if (body?.status !== undefined) {
        const st = String(body.status);
        if (st !== "active" && st !== "archived") throw new HttpError(400, "Estado inválido");
        if (st === "archived" && mem.status !== "suggested") throw new HttpError(403, "Só o dono arquiva itens já ativos.", "forbidden");
        patch.status = st;
      }
      const { data: row, error } = await admin.from("squad_memories").update(patch).eq("id", mem.id).select().single();
      if (error) throw error;
      return json({ memory: memSafe(row) });
    }

    if (action === "leave") {
      await admin.from("squad_members").delete().eq("squad_id", squadId).eq("user_id", authUser.id);
      return json({ ok: true });
    }

    // ---------- só o dono daqui para baixo ----------
    if (action === "ack_health") {
      if (body?.confirm !== true) throw new HttpError(400, "Confirmação necessária.", "confirm_required");
      if (!requiresHealthAck(squad.sensitivity)) return json({ ok: true });
      await admin.from("squads").update({ team_health_ack_at: nowIso() }).eq("id", squadId);
      return json({ ok: true });
    }

    if (action === "create_invite") {
      if (!teamAccessAllowed(squad.sensitivity, squad.team_health_ack_at)) {
        throw new HttpError(409, "Este squad trata dados de saúde. Confirme antes que o conteúdo é anonimizado e que seus colegas têm autorização para vê-lo.", "health_ack_missing");
      }
      const { count } = await admin.from("squad_invites").select("id", { count: "exact", head: true })
        .eq("squad_id", squadId).is("revoked_at", null).is("used_at", null).gt("expires_at", nowIso());
      if ((count || 0) >= TEAM_MAX_ACTIVE_INVITES) throw new HttpError(409, `Já existem ${TEAM_MAX_ACTIVE_INVITES} convites ativos. Revogue algum para criar outro.`);
      if ((members || []).length >= TEAM_MAX_MEMBERS) throw new HttpError(409, `Este squad já tem ${TEAM_MAX_MEMBERS} colegas.`, "team_full");
      const token = newInviteToken();
      const invRole = normalizeTeamRole(body?.role);
      const expiresAt = new Date(Date.now() + TEAM_INVITE_TTL_MS).toISOString();
      const { data: row, error } = await admin.from("squad_invites").insert({
        squad_id: squadId, token_hash: await hashInviteToken(token), role: invRole, created_by: authUser.id, expires_at: expiresAt,
      }).select("id").single();
      if (error) throw error;
      return json({ invite: { id: row.id, token, role: invRole, expires_at: expiresAt } });
    }
    if (action === "revoke_invite") {
      const { data: gone } = await admin.from("squad_invites").update({ revoked_at: nowIso() })
        .eq("id", String(body?.inviteId || "")).eq("squad_id", squadId).is("used_at", null).select("id");
      if (!gone || !gone.length) throw new HttpError(404, "Convite não encontrado");
      return json({ ok: true });
    }
    if (action === "list_members") {
      const { data: list } = await admin.from("squad_members").select("user_id, display_name, role, monthly_cap_usd, joined_at").eq("squad_id", squadId).order("joined_at");
      const { data: invites } = await admin.from("squad_invites").select("id, role, expires_at, created_at")
        .eq("squad_id", squadId).is("revoked_at", null).is("used_at", null).gt("expires_at", nowIso()).order("created_at", { ascending: false });
      return json({ members: list || [], invites: invites || [], healthAckAt: squad.team_health_ack_at, needsHealthAck: requiresHealthAck(squad.sensitivity) });
    }
    if (action === "remove_member") {
      const { data: gone } = await admin.from("squad_members").delete().eq("squad_id", squadId).eq("user_id", String(body?.userId || "")).select("user_id");
      if (!gone || !gone.length) throw new HttpError(404, "Colega não encontrado");
      return json({ ok: true });
    }
    if (action === "set_member_cap") {
      const { data: upd } = await admin.from("squad_members").update({ monthly_cap_usd: clampMemberCap(body?.capUsd) })
        .eq("squad_id", squadId).eq("user_id", String(body?.userId || "")).select("user_id");
      if (!upd || !upd.length) throw new HttpError(404, "Colega não encontrado");
      return json({ ok: true });
    }
    if (action === "set_member_role") {
      const { data: upd } = await admin.from("squad_members").update({ role: normalizeTeamRole(body?.role) })
        .eq("squad_id", squadId).eq("user_id", String(body?.userId || "")).select("user_id");
      if (!upd || !upd.length) throw new HttpError(404, "Colega não encontrado");
      return json({ ok: true });
    }

    throw new HttpError(400, "Ação desconhecida");
  } catch (e: any) {
    if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
    console.error("[squad-team] error:", e);
    return json({ error: e?.message || "Erro interno" }, 500);
  }
});
