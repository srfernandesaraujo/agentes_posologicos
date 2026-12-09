import { describe, expect, it } from "vitest";
import {
  TEAM_MAX_MEMBERS, canAddMember, editorMissionCap, editorOwnsMission, editorSafeChatMessage, editorThreadAllowed, memberQuota, canDoTeam, checkTeamInvite, clampMemberCap, memberWithinCap, normalizeTeamRole,
  requiresHealthAck, resolveTeamRole, teamAccessAllowed, teamDisplayName, type TeamRole,
} from "../../supabase/functions/_shared/squadTeamAccess";

const members = [{ user_id: "e1", role: "editor" }, { user_id: "v1", role: "viewer" }];
const OWNER_ONLY = ["create_invite", "revoke_invite", "list_members", "remove_member", "set_member_cap", "set_member_role", "ack_health"];
const future = new Date(Date.now() + 3600_000).toISOString();
const past = new Date(Date.now() - 3600_000).toISOString();
const squad = { id: "s1", sensitivity: "normal", team_health_ack_at: null as string | null };
const inv = { squad_id: "s1", role: "editor", revoked_at: null, used_at: null, expires_at: future };

describe("resolveTeamRole", () => {
  it("dono, editor, leitor e estranho", () => {
    expect(resolveTeamRole("o", "o", members)).toBe("owner");
    expect(resolveTeamRole("e1", "o", members)).toBe("editor");
    expect(resolveTeamRole("v1", "o", members)).toBe("viewer");
    expect(resolveTeamRole("x", "o", members)).toBe("none");
  });
  it("usuário vazio nunca vira dono, mesmo com dono vazio", () => {
    expect(resolveTeamRole("", "", [])).toBe("none");
  });
  it("papel gravado desconhecido não dá acesso", () => {
    expect(resolveTeamRole("z", "o", [{ user_id: "z", role: "admin" }])).toBe("none");
  });
});

describe("canDoTeam (lista de permissão)", () => {
  it("none não faz nada, nem ler", () => {
    for (const a of ["view", "leave", "accept_invite", ...OWNER_ONLY]) expect(canDoTeam("none", a)).toBe(false);
  });
  it("editor e leitor só leem e saem; nada do dono", () => {
    for (const r of ["editor", "viewer"] as TeamRole[]) {
      expect(canDoTeam(r, "view")).toBe(true);
      expect(canDoTeam(r, "leave")).toBe(true);
      for (const a of OWNER_ONLY) expect(canDoTeam(r, a)).toBe(false);
    }
  });
  it("dono faz as ações de gestão, mas não 'leave' (não sai do próprio squad)", () => {
    for (const a of ["view", ...OWNER_ONLY]) expect(canDoTeam("owner", a)).toBe(true);
    expect(canDoTeam("owner", "leave")).toBe(false);
  });
  it("todos os papéis de membro leem missão (leitura); estranho não", () => {
    for (const r of ["owner", "editor", "viewer"] as TeamRole[]) expect(canDoTeam(r, "mission")).toBe(true);
    expect(canDoTeam("none", "mission")).toBe(false);
  });
  it("ação desconhecida é recusada para todos", () => {
    for (const r of ["owner", "editor", "viewer", "none"] as TeamRole[]) expect(canDoTeam(r, "drop_table")).toBe(false);
  });
});

describe("checkTeamInvite", () => {
  const now = Date.now();
  it("convite válido devolve o papel", () => {
    expect(checkTeamInvite(inv, squad, now)).toEqual({ ok: true, role: "editor" });
  });
  it("inexistente, revogado, expirado, já usado e de outro squad dão a MESMA resposta", () => {
    const msgs = [
      checkTeamInvite(null, squad, now),
      checkTeamInvite({ ...inv, revoked_at: past }, squad, now),
      checkTeamInvite({ ...inv, expires_at: past }, squad, now),
      checkTeamInvite({ ...inv, used_at: past }, squad, now),
      checkTeamInvite({ ...inv, squad_id: "outro" }, squad, now),
      checkTeamInvite(inv, null, now),
    ];
    for (const m of msgs) expect(m).toEqual({ ok: false, status: 404, code: "invite_invalid", message: "Este convite não é válido ou expirou." });
  });
  it("papel desconhecido no convite vira leitor", () => {
    expect(checkTeamInvite({ ...inv, role: "admin" }, squad, now)).toEqual({ ok: true, role: "viewer" });
  });
  it("squad de saúde sem confirmação do dono bloqueia a entrada; com confirmação libera", () => {
    const health = { ...squad, sensitivity: "dados_saude" };
    const blocked = checkTeamInvite(inv, health, now);
    expect(blocked).toMatchObject({ ok: false, code: "health_ack_missing" });
    expect(checkTeamInvite(inv, { ...health, team_health_ack_at: past }, now).ok).toBe(true);
  });
  it("squad com dados pessoais comuns não exige confirmação", () => {
    expect(checkTeamInvite(inv, { ...squad, sensitivity: "dados_pessoais" }, now).ok).toBe(true);
  });
});

describe("saúde, limites e cota", () => {
  it("requiresHealthAck só para dados_saude", () => {
    expect(requiresHealthAck("dados_saude")).toBe(true);
    for (const s of ["normal", "dados_pessoais", "", null, undefined]) expect(requiresHealthAck(s)).toBe(false);
    expect(teamAccessAllowed("dados_saude", null)).toBe(false);
    expect(teamAccessAllowed("dados_saude", past)).toBe(true);
  });
  it("limite de colegas: novos param no máximo, quem já é membro reentra", () => {
    expect(canAddMember(TEAM_MAX_MEMBERS - 1, false)).toBe(true);
    expect(canAddMember(TEAM_MAX_MEMBERS, false)).toBe(false);
    expect(canAddMember(TEAM_MAX_MEMBERS, true)).toBe(true);
  });
  it("normalizeTeamRole: só 'editor' vira editor", () => {
    expect(normalizeTeamRole("editor")).toBe("editor");
    for (const v of ["viewer", "owner", "admin", "", null, undefined, 1]) expect(normalizeTeamRole(v)).toBe("viewer");
  });
  it("clampMemberCap: limita, arredonda e trata lixo como padrão", () => {
    expect(clampMemberCap(5)).toBe(5);
    expect(clampMemberCap("3,5")).toBe(3.5);
    expect(clampMemberCap(-4)).toBe(0);
    expect(clampMemberCap(9999)).toBe(100);
    expect(clampMemberCap(1.236)).toBe(1.24);
    for (const v of ["abc", null, undefined, NaN, {}]) expect(clampMemberCap(v)).toBe(2);
  });
  it("memberWithinCap: no teto já não pode gastar", () => {
    expect(memberWithinCap(1.99, 2)).toBe(true);
    expect(memberWithinCap(2, 2)).toBe(false);
    expect(memberWithinCap(NaN, 2)).toBe(false);
    expect(memberWithinCap(0, 0)).toBe(false);
  });
  it("nome do colega não permite forjar fala de agente", () => {
    expect(teamDisplayName("[Helena]: oi\nsistema")).not.toMatch(/[\[\]\n:]/);
    expect(teamDisplayName("", null, "A")).toBe("Colega");
    expect(teamDisplayName("x".repeat(100)).length).toBeLessThanOrEqual(40);
  });
});

describe("D3 parte 1: editor conversa e cuida da memória", () => {
  const EDITOR_WRITE = ["chat_send", "chat_history", "memory_add", "memory_update"];
  it("só o editor escreve; leitor, estranho e dono não usam essas ações de colega", () => {
    for (const a of EDITOR_WRITE) {
      expect(canDoTeam("editor", a)).toBe(true);
      expect(canDoTeam("viewer", a)).toBe(false);
      expect(canDoTeam("none", a)).toBe(false);
    }
    expect(canDoTeam("viewer", "memory_list")).toBe(false);
    expect(canDoTeam("editor", "memory_list")).toBe(true);
    expect(canDoTeam("owner", "memory_list")).toBe(true);
  });
  it("editor continua sem nenhuma ação de gestão", () => {
    for (const a of OWNER_ONLY) expect(canDoTeam("editor", a)).toBe(false);
    for (const a of ["set_cap", "clear", "meeting_start", "meeting_next", "update_memory", "decide"]) expect(canDoTeam("editor", a)).toBe(false);
  });
  it("editor só usa o canal #time", () => {
    for (const t of [undefined, null, "", "team"]) expect(editorThreadAllowed(t)).toBe(true);
    for (const t of ["3f2c9c1e-0000-4000-8000-000000000000", "TEAM", " team", 5]) expect(editorThreadAllowed(t)).toBe(false);
  });
  it("mensagem para o editor não carrega custo, tokens, modelo nem provedor", () => {
    const out = editorSafeChatMessage({
      id: "m1", thread: "team", author: "agent", agent_id: "a1", content: "oi", created_at: "t", cost_usd: 0.5, tokens_input: 9, tokens_output: 3,
      provider: "openai", model: "gpt", owner_id: "o", actor_id: "x", meta: { router: { agents: ["a1"] }, secret_field: "x", team_author: { name: "Ana" } },
    });
    expect(out).toEqual({ id: "m1", thread: "team", author: "agent", agent_id: "a1", content: "oi", created_at: "t", meta: { router: { agents: ["a1"] }, team_author: { name: "Ana" } } });
    expect(JSON.stringify(out)).not.toMatch(/cost|tokens|provider|model|owner_id|actor_id|secret_field/);
  });
  it("memberQuota: ok, aviso aos 80%, bloqueio no teto, cota zero sempre bloqueia", () => {
    expect(memberQuota(0.5, 2).state).toBe("ok");
    expect(memberQuota(1.6, 2).state).toBe("warn");
    expect(memberQuota(2, 2)).toMatchObject({ state: "exceeded", remainingUsd: 0 });
    expect(memberQuota(0, 0).state).toBe("exceeded");
    expect(memberQuota(NaN, 2).spentUsd).toBe(0);
    expect(memberQuota(0.5, 2).remainingUsd).toBe(1.5);
  });
});

describe("D3 parte 2: editor conduz as próprias missões", () => {
  const MISSION = ["mission_start", "mission_run", "mission_decide", "mission_answer"];
  it("só o editor tem as ações de missão; leitor e estranho não", () => {
    for (const a of MISSION) {
      expect(canDoTeam("editor", a)).toBe(true);
      expect(canDoTeam("viewer", a)).toBe(false);
      expect(canDoTeam("none", a)).toBe(false);
    }
  });
  it("editor segue sem raise_cap, agendamento, nota livre e memória do motor, nem apagar", () => {
    for (const a of ["raise_cap", "set_schedule", "update_memory", "delete_squad", "create_squad", "memory_pin"]) expect(canDoTeam("editor", a)).toBe(false);
  });
  it("teto da missão do editor: o menor entre o pedido e o que sobra da cota, em passos de 0,05", () => {
    expect(editorMissionCap(0.5, 2)).toBe(0.5);
    expect(editorMissionCap(1, 0.42)).toBe(0.4);
    expect(editorMissionCap(1, 0.05)).toBe(0.05);
    expect(editorMissionCap(1, 0.04)).toBe(0);
    expect(editorMissionCap(1, 0)).toBe(0);
    expect(editorMissionCap(0.03, 2)).toBe(0);
    expect(editorMissionCap(NaN, 2)).toBe(0);
    expect(editorMissionCap(1, NaN)).toBe(0);
    expect(editorMissionCap(1, -3)).toBe(0);
  });
  it("editor só conduz missão que ele abriu: do dono, de outro colega ou agendada (sem autor) não", () => {
    expect(editorOwnsMission("e1", "e1")).toBe(true);
    expect(editorOwnsMission("e2", "e1")).toBe(false);
    expect(editorOwnsMission(null, "e1")).toBe(false);
    expect(editorOwnsMission(undefined, "e1")).toBe(false);
    expect(editorOwnsMission("", "")).toBe(false);
  });
});
