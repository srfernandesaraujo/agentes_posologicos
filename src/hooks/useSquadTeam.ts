import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { invokeFunction } from "@/lib/invokeFunction";
import { useAuth } from "@/contexts/AuthContext";
import type { SquadAgent, SquadEvent } from "@/hooks/useSquads";

// Fase D: colegas humanos. Tudo passa pela função `squad-team`, que confere o papel a cada ação; o colega nunca lê as tabelas direto.

export type TeamRole = "owner" | "editor" | "viewer";
export const TEAM_ROLE_LABEL: Record<TeamRole, string> = { owner: "Dono", editor: "Editor", viewer: "Leitor" };

const call = <T,>(body: Record<string, unknown>) => invokeFunction<T>("squad-team", body);

export interface SharedSquadSummary {
  id: string; name: string; template_slug: string; environment: string; kind: "mission" | "continuous";
  sensitivity: "normal" | "dados_pessoais" | "dados_saude"; role: Exclude<TeamRole, "owner">; ownerName: string;
}

export function useSharedSquads() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["squad-shared-list", user?.id],
    enabled: !!user,
    queryFn: async () => (await call<{ squads: SharedSquadSummary[] }>({ action: "list_shared" })).squads,
  });
}

export interface SharedMissionSummary {
  id: string; briefing: string; status: string; trigger: string; created_at: string; completed_at: string | null;
  /** Missão aberta por este colega (só nelas o editor executa, aprova e responde). */
  mine?: boolean;
}
export interface SharedSquadView {
  role: TeamRole;
  squad: { id: string; name: string; kind: "mission" | "continuous"; environment: string; template_slug: string; sensitivity: string; created_at: string };
  agents: SquadAgent[];
  /** Cota mensal do editor (nulo para leitor e dono). */
  quota: MemberQuotaInfo | null;
  missions: SharedMissionSummary[];
  memories: { id: string; kind: string; content: string; pinned: boolean; created_at: string }[];
  people: { name: string; role: TeamRole }[];
}

export function useSharedSquad(squadId?: string) {
  return useQuery({
    queryKey: ["squad-shared", squadId],
    enabled: !!squadId,
    retry: false,
    queryFn: () => call<SharedSquadView>({ action: "view", squadId }),
  });
}

export interface SharedMissionDetail {
  mission: SharedMissionSummary;
  tasks: { id: string; agent_id: string; position: number; title: string; status: string; duration_ms: number | null }[];
  deliverables: { id: string; agent_id: string | null; title: string; kind: string; version: number; status: string; content: string; created_at: string }[];
  events: SquadEvent[];
  questions: { id: string; agent_id: string | null; question: string; options: string[]; why: string | null; status: "open" | "answered"; answer: string | null; created_at: string }[];
}

export function useSharedMission(squadId?: string, missionId?: string | null) {
  return useQuery({
    queryKey: ["squad-shared-mission", squadId, missionId],
    enabled: !!squadId && !!missionId,
    // Leitura sem Realtime (de propósito: não abrimos as tabelas): atualiza a cada 8 s enquanto a missão roda.
    refetchInterval: (q) => ((q.state.data as SharedMissionDetail | undefined)?.mission.status === "running" ? 8000 : false),
    queryFn: async () => {
      const r = await call<SharedMissionDetail>({ action: "mission", squadId, missionId });
      return { ...r, events: [...r.events].reverse() }; // a função devolve do mais novo para o mais antigo; o escritório quer em ordem
    },
  });
}

export interface InviteInfo { squadName: string; role: "editor" | "viewer"; ownerName: string; health: boolean; isOwner: boolean }

export function useInviteInfo(token: string, enabled: boolean) {
  return useQuery({
    queryKey: ["squad-invite-info", token],
    enabled,
    retry: false,
    queryFn: () => call<InviteInfo>({ action: "invite_info", token }),
  });
}

export function useAcceptSquadInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => call<{ squadId: string; role: TeamRole; name: string }>({ action: "accept_invite", token }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["squad-shared-list"] }),
  });
}

export function useLeaveSquad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (squadId: string) => call({ action: "leave", squadId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["squad-shared-list"] }),
  });
}

// ---------- gestão do dono ----------
export interface TeamMember { user_id: string; display_name: string; role: "editor" | "viewer"; monthly_cap_usd: number | string; joined_at: string }
export interface TeamInvite { id: string; role: "editor" | "viewer"; expires_at: string; created_at: string }
export interface TeamList { members: TeamMember[]; invites: TeamInvite[]; healthAckAt: string | null; needsHealthAck: boolean }

export function useSquadTeam(squadId?: string) {
  return useQuery({
    queryKey: ["squad-team", squadId],
    enabled: !!squadId,
    queryFn: () => call<TeamList>({ action: "list_members", squadId }),
  });
}

export function useSquadTeamActions(squadId: string) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["squad-team", squadId] });
  return {
    createInvite: useMutation({
      mutationFn: (role: "editor" | "viewer") => call<{ invite: { id: string; token: string; role: string; expires_at: string } }>({ action: "create_invite", squadId, role }),
      onSuccess: refresh,
    }),
    revokeInvite: useMutation({ mutationFn: (inviteId: string) => call({ action: "revoke_invite", squadId, inviteId }), onSuccess: refresh }),
    removeMember: useMutation({ mutationFn: (userId: string) => call({ action: "remove_member", squadId, userId }), onSuccess: refresh }),
    setCap: useMutation({ mutationFn: (v: { userId: string; capUsd: number }) => call({ action: "set_member_cap", squadId, ...v }), onSuccess: refresh }),
    setRole: useMutation({ mutationFn: (v: { userId: string; role: "editor" | "viewer" }) => call({ action: "set_member_role", squadId, ...v }), onSuccess: refresh }),
    ackHealth: useMutation({ mutationFn: () => call({ action: "ack_health", squadId, confirm: true }), onSuccess: refresh }),
  };
}

export const inviteUrl = (token: string) => `${window.location.origin}/squads/convite/${token}`;

// ---------- D3: o editor conversa no #time e cuida da memória ----------
export interface TeamChatMessage {
  id: string; thread: string; author: "user" | "agent" | "system"; agent_id: string | null; content: string; created_at: string;
  meta: Record<string, any>;
}
export interface MemberQuotaInfo { spentUsd: number; capUsd: number; remainingUsd: number; state: "ok" | "warn" | "exceeded" }

export function useTeamChat(squadId?: string, enabled = true) {
  return useQuery({
    queryKey: ["squad-team-chat", squadId],
    enabled: !!squadId && enabled,
    // Sem Realtime (de propósito: não abrimos as tabelas): atualiza a cada 4 s enquanto a aba está aberta.
    refetchInterval: 4000,
    queryFn: () => invokeFunction<{ messages: TeamChatMessage[]; quota: MemberQuotaInfo | null }>("squad-chat", { action: "history", squadId }),
  });
}

export function useTeamChatSend(squadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => invokeFunction<{ messages: TeamChatMessage[]; quota: MemberQuotaInfo }>("squad-chat", { action: "send", squadId, thread: "team", text }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["squad-team-chat", squadId] }),
  });
}

export interface TeamMemory { id: string; kind: string; content: string; pinned: boolean; status: "active" | "suggested"; source: string; created_at: string; created_by_name: string | null }

export function useTeamMemories(squadId?: string, enabled = true) {
  return useQuery({
    queryKey: ["squad-team-memories", squadId],
    enabled: !!squadId && enabled,
    queryFn: async () => (await call<{ memories: TeamMemory[] }>({ action: "memory_list", squadId })).memories,
  });
}

export function useTeamMemoryActions(squadId: string) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["squad-team-memories", squadId] });
  return {
    add: useMutation({ mutationFn: (v: { content: string; kind?: string }) => call({ action: "memory_add", squadId, ...v }), onSuccess: refresh }),
    update: useMutation({ mutationFn: (v: { memoryId: string; content?: string; kind?: string; status?: "active" | "archived" }) => call({ action: "memory_update", squadId, ...v }), onSuccess: refresh }),
  };
}
