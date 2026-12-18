import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calculator, FileText, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export type SkillsMode = "auto" | "selected" | "off";

interface LibrarySkillMeta {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string | null;
  tools: string[] | null;
  validators: string[] | null;
  files_count: number;
}

const MODES: { id: SkillsMode; label: string; hint: string }[] = [
  { id: "auto", label: "Automático", hint: "O sistema escolhe, a cada pedido, entre todas as skills aprovadas da biblioteca." },
  { id: "selected", label: "Só as escolhidas", hint: "O agente só usa as skills marcadas abaixo (o sistema ainda decide quando aplicar cada uma)." },
  { id: "off", label: "Nenhuma", hint: "O agente não usa a biblioteca de skills." },
];

// Tabelas/colunas novas ainda nao estao em types.ts gerado: acesso sem tipagem forte.
const db = supabase as any;

/**
 * Skills da biblioteca (formato novo: instruções + arquivos de apoio + ferramentas + validadores) para um agente.
 * Serve ao editor do agente nativo (admin) e ao do agente personalizado (dono).
 */
export function AgentLibrarySkillsPanel({ agentType, agentId }: { agentType: "native" | "custom"; agentId: string }) {
  const queryClient = useQueryClient();
  const table = agentType === "native" ? "agents" : "custom_agents";

  const { data: catalog = [], isLoading: loadingCatalog } = useQuery({
    queryKey: ["library-skills-catalog"],
    queryFn: async () => {
      const { data, error } = await db.rpc("list_approved_library_skills");
      if (error) throw error;
      return (data || []) as LibrarySkillMeta[];
    },
  });

  const { data: mode = "auto" } = useQuery({
    queryKey: ["agent-skills-mode", agentType, agentId],
    queryFn: async () => {
      // agents.* nao e legivel pelo cliente (coluna system_prompt): o modo vem por RPC admin no nativo.
      if (agentType === "native") {
        const { data, error } = await db.rpc("admin_get_native_agent", { _agent_id: agentId });
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        return ((row?.skills_mode as SkillsMode) || "auto");
      }
      const { data, error } = await db.from(table).select("skills_mode").eq("id", agentId).single();
      if (error) throw error;
      return ((data?.skills_mode as SkillsMode) || "auto");
    },
  });

  const { data: linked = [] } = useQuery({
    queryKey: ["agent-library-skills", agentType, agentId],
    queryFn: async () => {
      const { data, error } = await db.from("agent_library_skills").select("skill_id, always_on").eq("agent_type", agentType).eq("agent_id", agentId);
      if (error) throw error;
      return (data || []) as Array<{ skill_id: string; always_on: boolean }>;
    },
  });

  const linkedSet = useMemo(() => new Set(linked.map((l) => l.skill_id)), [linked]);
  const alwaysSet = useMemo(() => new Set(linked.filter((l) => l.always_on).map((l) => l.skill_id)), [linked]);

  const setMode = useMutation({
    mutationFn: async (next: SkillsMode) => {
      const { error } = await db.from(table).update({ skills_mode: next }).eq("id", agentId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agent-skills-mode", agentType, agentId] }),
    onError: () => toast.error("Erro ao salvar o modo de skills"),
  });

  const toggle = useMutation({
    mutationFn: async ({ skillId, on }: { skillId: string; on: boolean }) => {
      if (on) {
        const { error } = await db.from("agent_library_skills").upsert(
          { agent_type: agentType, agent_id: agentId, skill_id: skillId, always_on: alwaysSet.has(skillId) },
          { onConflict: "agent_type,agent_id,skill_id" },
        );
        if (error) throw error;
      } else {
        const { error } = await db.from("agent_library_skills").delete().eq("agent_type", agentType).eq("agent_id", agentId).eq("skill_id", skillId);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agent-library-skills", agentType, agentId] }),
    onError: () => toast.error("Erro ao atualizar a skill"),
  });

  // "Sempre ligada": entra em toda conversa, sem depender da escolha do roteador. Em modo automático o vínculo só existe por causa dela.
  const toggleAlways = useMutation({
    mutationFn: async ({ skillId, on }: { skillId: string; on: boolean }) => {
      if (!on && mode !== "selected") {
        const { error } = await db.from("agent_library_skills").delete().eq("agent_type", agentType).eq("agent_id", agentId).eq("skill_id", skillId);
        if (error) throw error;
        return;
      }
      const { error } = await db.from("agent_library_skills").upsert(
        { agent_type: agentType, agent_id: agentId, skill_id: skillId, always_on: on },
        { onConflict: "agent_type,agent_id,skill_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agent-library-skills", agentType, agentId] }),
    onError: () => toast.error("Erro ao atualizar a skill"),
  });

  const categories = useMemo(() => [...new Set(catalog.map((s) => s.category || "Sem categoria"))].sort(), [catalog]);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-white">Skills da biblioteca</h3>
        <p className="mt-1 text-sm text-white/50">
          Skills completas, com instruções, arquivos de apoio, cálculos em código e validadores. Só entram as skills aprovadas pelo administrador.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode.mutate(m.id)}
            disabled={setMode.isPending}
            className={`rounded-lg border p-3 text-left transition-colors ${
              mode === m.id ? "border-[hsl(174,62%,47%)]/60 bg-[hsl(174,62%,47%)]/10" : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
            }`}
          >
            <p className={`text-sm font-medium ${mode === m.id ? "text-white" : "text-white/70"}`}>{m.label}</p>
            <p className="mt-1 text-xs text-white/40">{m.hint}</p>
          </button>
        ))}
      </div>

      {mode !== "off" && (
        <div className="space-y-4">
          <p className="text-xs text-white/40">
            {mode === "selected" ? `${linked.length} skill(s) escolhida(s). ` : ""}
            {alwaysSet.size} sempre ligada(s). "Sempre ligada" faz a skill (e suas ferramentas e asserts) entrar em toda conversa deste agente.
          </p>
          {loadingCatalog && <p className="text-sm text-white/40">Carregando skills...</p>}
          {!loadingCatalog && catalog.length === 0 && (
            <p className="text-sm text-white/40">Nenhuma skill aprovada na biblioteca ainda.</p>
          )}
          {categories.map((cat) => (
            <div key={cat} className="space-y-2">
              <h4 className="border-b border-white/10 pb-1 text-sm font-semibold text-white/70">{cat}</h4>
              <div className="grid gap-2">
                {catalog.filter((s) => (s.category || "Sem categoria") === cat).map((s) => {
                  const on = linkedSet.has(s.id);
                  const always = alwaysSet.has(s.id);
                  return (
                    <div
                      key={s.id}
                      className={`flex items-start gap-3 rounded-lg border p-3 ${
                        on || always ? "border-[hsl(174,62%,47%)]/50 bg-[hsl(174,62%,47%)]/10" : "border-white/10 bg-white/[0.02]"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${on || always ? "text-white" : "text-white/70"}`}>{s.name}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-white/40">{s.description}</p>
                        <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-white/35">
                          {s.files_count > 0 && <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" />{s.files_count} arquivo(s)</span>}
                          {!!s.tools?.length && <span className="inline-flex items-center gap-1"><Calculator className="h-3 w-3" />{s.tools.length} ferramenta(s)</span>}
                          {!!s.validators?.length && <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" />{s.validators.length} validador(es)</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5 text-xs">
                        {mode === "selected" && (
                          <label className="flex cursor-pointer items-center gap-1.5 text-white/60">
                            <input type="checkbox" checked={on} disabled={toggle.isPending || always} onChange={() => toggle.mutate({ skillId: s.id, on: !on })} />
                            Usar
                          </label>
                        )}
                        <label className="flex cursor-pointer items-center gap-1.5 text-white/60">
                          <input type="checkbox" checked={always} disabled={toggleAlways.isPending} onChange={() => toggleAlways.mutate({ skillId: s.id, on: !always })} />
                          Sempre ligada
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
