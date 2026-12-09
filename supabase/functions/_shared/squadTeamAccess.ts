// Fase D: colegas humanos no squad. Lógica pura de acesso, sem banco nem rede, para poder ser testada.
// Modelo: o dono paga e usa as próprias chaves; o colega entra por link de uso único, com conta, como "editor" ou "leitor".
// O colega nunca lê as tabelas direto: tudo passa pela função `squad-team`, que confere o papel a cada ação (lista de permissão).
import { hashInviteToken, looksLikeInviteToken, newInviteToken } from "./squadMeetingAccess.ts";

export { hashInviteToken, looksLikeInviteToken, newInviteToken };

export type TeamRole = "owner" | "editor" | "viewer" | "none";
export type TeamInviteRole = "editor" | "viewer";

export const TEAM_MAX_MEMBERS = 5;
export const TEAM_MAX_ACTIVE_INVITES = 10;
export const TEAM_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const TEAM_DEFAULT_MEMBER_CAP_USD = 2;
export const TEAM_MAX_MEMBER_CAP_USD = 100;
export const TEAM_NAME_MAX = 40;

/** Ações permitidas por papel. Fora da lista é recusado. `accept_invite` e `invite_info` não passam por aqui (quem pede ainda não é membro). */
const ALLOWED: Record<TeamRole, ReadonlySet<string>> = {
  owner: new Set(["view", "mission", "memory_list", "create_invite", "revoke_invite", "list_members", "remove_member", "set_member_cap", "set_member_role", "ack_health"]),
  editor: new Set(["view", "mission", "leave", "chat_send", "chat_history", "memory_list", "memory_add", "memory_update", "mission_start", "mission_run", "mission_decide", "mission_answer"]),
  viewer: new Set(["view", "mission", "leave"]),
  none: new Set(),
};

export function canDoTeam(role: TeamRole, action: string): boolean {
  return ALLOWED[role]?.has(action) ?? false;
}

export function resolveTeamRole(userId: string, ownerId: string, members: { user_id: string; role: string }[]): TeamRole {
  if (userId && userId === ownerId) return "owner";
  const m = userId ? members.find((x) => x.user_id === userId) : undefined;
  if (m?.role === "editor") return "editor";
  if (m?.role === "viewer") return "viewer";
  return "none";
}

/** Qualquer valor desconhecido vira leitor: o papel mais fraco. */
export function normalizeTeamRole(v: unknown): TeamInviteRole {
  return v === "editor" ? "editor" : "viewer";
}

/** Squads com dados de saúde exigem a confirmação do dono antes de qualquer colega entrar. */
export function requiresHealthAck(sensitivity: string | null | undefined): boolean {
  return sensitivity === "dados_saude";
}

export function teamAccessAllowed(sensitivity: string | null | undefined, ackAt: string | null | undefined): boolean {
  return !requiresHealthAck(sensitivity) || !!ackAt;
}

export interface TeamInviteRow { squad_id: string; role: string; revoked_at: string | null; used_at: string | null; expires_at: string }
export type TeamInviteCheck = { ok: true; role: TeamInviteRole } | { ok: false; status: number; code: string; message: string };

/** O convite vale? Mesma mensagem para inexistente, revogado, expirado e já usado: não ajuda quem testa tokens. */
export function checkTeamInvite(
  inv: TeamInviteRow | null | undefined,
  squad: { id: string; sensitivity: string; team_health_ack_at: string | null } | null | undefined,
  now: number,
): TeamInviteCheck {
  const invalid: TeamInviteCheck = { ok: false, status: 404, code: "invite_invalid", message: "Este convite não é válido ou expirou." };
  if (!inv || !squad) return invalid;
  if (inv.squad_id !== squad.id) return invalid;
  if (inv.revoked_at || inv.used_at) return invalid;
  if (new Date(inv.expires_at).getTime() <= now) return invalid;
  if (!teamAccessAllowed(squad.sensitivity, squad.team_health_ack_at)) {
    return { ok: false, status: 409, code: "health_ack_missing", message: "O dono do squad ainda não liberou a entrada de colegas neste squad." };
  }
  return { ok: true, role: normalizeTeamRole(inv.role) };
}

/** Quem já é membro sempre pode reentrar; novos respeitam o limite. */
export function canAddMember(currentMembers: number, alreadyMember: boolean): boolean {
  return alreadyMember || currentMembers < TEAM_MAX_MEMBERS;
}

/** Cota mensal do editor: número entre 0 e o máximo, em centavos; lixo vira o padrão. */
export function clampMemberCap(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return TEAM_DEFAULT_MEMBER_CAP_USD;
  return Math.round(Math.min(TEAM_MAX_MEMBER_CAP_USD, Math.max(0, n)) * 100) / 100;
}

/** O editor ainda pode gastar? (usado no D3; já testado aqui). */
export function memberWithinCap(spentUsd: number, capUsd: number): boolean {
  return Number.isFinite(spentUsd) && spentUsd < capUsd;
}

/** Nome mostrado para o time. Sem colchetes nem quebra de linha: não dá para forjar "[Helena]: ..." no texto. */
export function teamDisplayName(...candidates: unknown[]): string {
  for (const c of candidates) {
    if (typeof c !== "string") continue;
    const t = c.replace(/[\[\]\r\n\t:<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, TEAM_NAME_MAX).trim();
    if (t.length >= 2) return t;
  }
  return "Colega";
}

/** Campos de uma mensagem do chat que o editor pode ver: sem custo, tokens, modelo nem provedor. */
export function editorSafeChatMessage<T extends Record<string, any>>(m: T) {
  const meta = (m.meta || {}) as Record<string, any>;
  const keep: Record<string, unknown> = {};
  for (const k of ["router", "cited", "memory", "cap", "truncated", "error", "masked_pii", "masked_secrets", "team_author", "meeting"]) {
    if (meta[k] !== undefined) keep[k] = meta[k];
  }
  return { id: m.id, thread: m.thread, author: m.author, agent_id: m.agent_id ?? null, content: m.content, created_at: m.created_at, meta: keep };
}

/** O editor só usa o canal #time: as conversas diretas do dono com os agentes continuam privadas. */
export function editorThreadAllowed(thread: unknown): boolean {
  return thread === undefined || thread === null || thread === "" || thread === "team";
}

export type MemberQuota = { spentUsd: number; capUsd: number; remainingUsd: number; state: "ok" | "warn" | "exceeded" };

/** Cota mensal do editor: aviso aos 80%, bloqueio ao atingir 100%. Cota 0 bloqueia sempre. */
export function memberQuota(spentUsd: number, capUsd: number): MemberQuota {
  const spent = Number.isFinite(spentUsd) && spentUsd > 0 ? spentUsd : 0;
  const cap = Number.isFinite(capUsd) && capUsd > 0 ? capUsd : 0;
  const state = spent >= cap ? "exceeded" : spent >= cap * 0.8 ? "warn" : "ok";
  return { spentUsd: Math.round(spent * 1e6) / 1e6, capUsd: cap, remainingUsd: Math.max(0, Math.round((cap - spent) * 1e6) / 1e6), state };
}

/** Maior teto de missão que o editor pode pedir: o que sobra da cota, em passos de US$ 0,05. Menos de US$ 0,05 = não abre missão. */
export function editorMissionCap(requestedUsd: number, remainingUsd: number): number {
  const remaining = Math.floor((Number.isFinite(remainingUsd) ? Math.max(0, remainingUsd) : 0) * 20 + 1e-9) / 20;
  const req = Number.isFinite(requestedUsd) ? requestedUsd : 0;
  const cap = Math.min(req, remaining);
  return cap >= 0.05 ? Math.round(cap * 100) / 100 : 0;
}

/** O editor só conduz (executa, aprova, responde) as missões que ele mesmo abriu: o custo dessas missões é da cota dele. */
export function editorOwnsMission(missionActorId: string | null | undefined, userId: string): boolean {
  return !!missionActorId && !!userId && missionActorId === userId;
}
