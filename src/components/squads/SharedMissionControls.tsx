import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QuestionCard } from "@/components/squads/MissionPanel";
import { driveMission, useSquadActions, type SquadAgent, type SquadQuestion } from "@/hooks/useSquads";
import type { SharedMissionDetail } from "@/hooks/useSquadTeam";

/**
 * Controles do EDITOR numa missão que ele abriu: mantém a missão andando enquanto a página está aberta, responde perguntas do squad,
 * aprova ou pede ajustes. Tudo passa pelo `squad-engine`, que confere o papel e que a missão é dele. Sem custo na tela.
 */
export function SharedMissionControls({ squadId, detail, agents }: { squadId: string; detail: SharedMissionDetail; agents: SquadAgent[] }) {
  const qc = useQueryClient();
  const { decide, answerQuestion } = useSquadActions();
  const [changeText, setChangeText] = useState("");
  const [asking, setAsking] = useState(false);
  const driving = useRef<string | null>(null);
  const { mission } = detail;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["squad-shared-mission", squadId, mission.id] });
    qc.invalidateQueries({ queryKey: ["squad-shared", squadId] });
  };

  // Mantém a missão andando enquanto a página está aberta. Se fechar, o agendador do sistema retoma depois.
  useEffect(() => {
    if (mission.status !== "running" || driving.current === mission.id) return;
    driving.current = mission.id;
    driveMission(mission.id)
      .catch((e) => toast.error(e.message || "A missão parou. O sistema vai retomar em alguns minutos."))
      .finally(() => { driving.current = null; refresh(); });
  }, [mission.id, mission.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const openQuestions = detail.questions.filter((q) => q.status === "open");
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); refresh(); } catch (e: any) { toast.error(e.message || "Não foi possível concluir"); }
  };
  const agentName = (id: string | null) => agents.find((a) => a.id === id)?.name || "O time";

  return (
    <div className="space-y-4">
      {mission.status === "running" && <p className="flex items-center gap-2 text-sm text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> O time está trabalhando. Mantenha esta página aberta.</p>}
      {mission.status === "paused" && (
        <p role="status" className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
          Missão pausada: o teto da missão ou a sua cota mensal acabou. Peça ao dono do squad para continuar.
        </p>
      )}
      {openQuestions.map((q) => (
        <QuestionCard key={q.id} q={q as unknown as SquadQuestion} agentName={agentName(q.agent_id)} busy={answerQuestion.isPending}
          onAnswer={(answer) => run(() => answerQuestion.mutateAsync({ questionId: q.id, missionId: mission.id, squadId, answer }), "Resposta enviada, o squad vai continuar")} />
      ))}
      {mission.status === "awaiting_approval" && (
        <div className="space-y-3 rounded-lg border border-white/15 bg-white/5 p-4">
          <p className="text-sm text-white/80">A entrega final está pronta. Leia abaixo e decida.</p>
          {asking ? (
            <div className="space-y-2">
              <Textarea value={changeText} onChange={(e) => setChangeText(e.target.value)} rows={3} maxLength={4000} placeholder="O que precisa ser ajustado?" aria-label="Ajustes pedidos" />
              <div className="flex gap-2">
                <Button size="sm" disabled={!changeText.trim() || decide.isPending}
                  onClick={() => run(async () => { await decide.mutateAsync({ missionId: mission.id, squadId, decision: "changes", comment: changeText }); setChangeText(""); setAsking(false); }, "Pedido de ajustes enviado ao squad")}>Enviar ajustes</Button>
                <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button size="sm" disabled={decide.isPending} onClick={() => run(() => decide.mutateAsync({ missionId: mission.id, squadId, decision: "approve" }), "Entrega aprovada")}>Aprovar</Button>
              <Button size="sm" variant="outline" className="border-white/20 bg-transparent" onClick={() => setAsking(true)}>Pedir ajustes</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
