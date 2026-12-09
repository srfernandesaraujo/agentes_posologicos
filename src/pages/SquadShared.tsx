import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { ArrowLeft, Eye, Loader2, LogOut, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MISSION_STATUS } from "@/components/squads/MissionPanel";
import { OfficeSection } from "@/components/squads/office/OfficeSection";
import { TeamChatPanel } from "@/components/squads/TeamChatPanel";
import { TeamMemoryPanel } from "@/components/squads/TeamMemoryPanel";
import { SharedMissionControls } from "@/components/squads/SharedMissionControls";
import { TemplateFormFields, missingRequired } from "@/components/squads/TemplateFormFields";
import { CostCapField, fmtUsd } from "@/components/squads/CostCapField";
import { sanitizeMarkdownTables } from "@/lib/markdownTables";
import { TEAM_ROLE_LABEL, useLeaveSquad, useSharedMission, useSharedSquad } from "@/hooks/useSquadTeam";
import { useSquadActions, useSquadTemplates, type MissionStatus } from "@/hooks/useSquads";

const MEMORY_LABEL: Record<string, string> = { preference: "Preferência", correction: "Evitar", decision: "Decisão", fact: "Fato" };
const TASK_LABEL: Record<string, string> = { pending: "Na fila", running: "Trabalhando", done: "Pronta", failed: "Falhou" };
const DELIV_LABEL: Record<string, string> = { done: "Concluído", in_review: "Em revisão do dono", approved: "Aprovado", changes_requested: "Ajustes pedidos" };

function Markdown({ children }: { children: string }) {
  return (
    <div className="prose prose-invert max-w-none prose-sm prose-headings:text-white prose-p:text-white/80 prose-li:text-white/80 prose-strong:text-white prose-table:text-white/80">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{sanitizeMarkdownTables(children)}</ReactMarkdown>
    </div>
  );
}

/** Squad de outra pessoa, visto por um colega (editor ou leitor). Só leitura; tudo vem da função `squad-team`. */
export default function SquadShared() {
  const { squadId } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useSharedSquad(squadId);
  const leave = useLeaveSquad();
  const [selected, setSelected] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const mission = useSharedMission(squadId, selected);
  const qc = useQueryClient();
  const { data: templates = [] } = useSquadTemplates();
  const { startMission } = useSquadActions();
  const [values, setValues] = useState<Record<string, string>>({});
  const [cap, setCap] = useState(0.5);
  const [tab, setTab] = useState("missoes");

  useEffect(() => { if (!selected && data?.missions.length) setSelected(data.missions[0].id); }, [data?.missions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-white/40" /></div>;
  if (isError || !data) {
    return (
      <div className="p-8 text-center text-white/60">
        {(error as Error | null)?.message || "Squad não encontrado"}. <Link to="/squads" className="underline">Voltar para a lista</Link>
      </div>
    );
  }
  const { squad, agents, missions, memories, people, role, quota } = data;
  const template = templates.find((t) => t.slug === squad.template_slug);
  // O teto da missão do editor nunca passa do que sobra da cota dele (o servidor também garante isso).
  const capMax = template ? Math.min(template.maxCapUsd, Math.floor((quota?.remainingUsd ?? 0) * 20 + 1e-9) / 20) : 0;
  const canStart = role === "editor" && !!template && capMax >= 0.05;
  const startNew = async () => {
    if (!template) return;
    const missing = missingRequired(template.formFields, values);
    if (missing.length) { toast.error(`Preencha: ${missing.join(", ")}`); return; }
    try {
      const { mission: m, piiFindings, secretFindings } = await startMission.mutateAsync({ squadId: squad.id, formData: values, costCapUsd: Math.min(cap, capMax) });
      if (piiFindings.length) toast.warning("Identificadores pessoais foram mascarados antes do envio ao modelo.");
      if (secretFindings?.length) toast.warning("Chaves, tokens ou senhas foram mascarados. Se eram reais, troque-os.");
      setValues({});
      await qc.invalidateQueries({ queryKey: ["squad-shared", squadId] });
      setSelected(m.id);
      setTab("missoes");
    } catch (e: any) { toast.error(e.message || "Não foi possível iniciar a missão"); }
  };
  const agentName = new Map(agents.map((a) => [a.id, a.name]));
  const detail = mission.data;

  const exit = async () => {
    if (!window.confirm("Sair deste squad? Você precisará de um novo convite para voltar.")) return;
    try { await leave.mutateAsync(squad.id); navigate("/squads"); } catch (e: any) { toast.error(e.message || "Não foi possível sair"); }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
      <div>
        <Link to="/squads" className="mb-3 inline-flex items-center gap-1 text-sm text-white/50 hover:text-white"><ArrowLeft className="h-4 w-4" /> Squads</Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{squad.name}</h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="outline" className="border-white/20 text-white/60"><Eye className="mr-1 h-3 w-3" /> Compartilhado com você · {TEAM_ROLE_LABEL[role]}</Badge>
              {agents.map((a) => <Badge key={a.id} variant="outline" className="border-white/10 text-white/50" title={a.role}>{a.name}</Badge>)}
            </div>
          </div>
          <Button variant="ghost" size="sm" className="gap-2 text-white/40 hover:text-red-300" onClick={exit}><LogOut className="h-4 w-4" /> Sair do squad</Button>
        </div>
        {squad.sensitivity === "dados_saude" && (
          <p className="mt-3 flex items-center gap-2 text-xs text-amber-300/80"><ShieldAlert className="h-4 w-4" /> Squad de saúde: o dono declarou que o conteúdo é anonimizado. Use só para o fim do squad.</p>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-white/5">
          <TabsTrigger value="missoes">Missões</TabsTrigger>
          {role === "editor" && <TabsTrigger value="nova">Nova missão</TabsTrigger>}
          {role === "editor" && <TabsTrigger value="conversa">Conversa</TabsTrigger>}
          <TabsTrigger value="memoria">Memória</TabsTrigger>
          <TabsTrigger value="equipe">Equipe</TabsTrigger>
        </TabsList>

        <TabsContent value="missoes" className="mt-6">
          {missions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/15 p-10 text-center text-white/60">Nenhuma missão ainda.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
              <ul className="space-y-1.5">
                {missions.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => { setSelected(m.id); setOpenId(null); }}
                      className={`w-full rounded-lg border p-3 text-left text-sm transition-colors ${selected === m.id ? "border-white/40 bg-white/10" : "border-white/10 bg-white/5 hover:border-white/25"}`}>
                      <div className="line-clamp-2 font-medium">{m.briefing}</div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                        <span>{MISSION_STATUS[m.status as MissionStatus]?.label || m.status}{m.mine ? " · sua" : ""}</span>
                        <span className="text-white/40">{new Date(m.created_at).toLocaleDateString("pt-BR")}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="min-w-0 space-y-6">
                {mission.isLoading || !detail ? <Loader2 className="h-6 w-6 animate-spin text-white/40" /> : (
                  <>
                    <OfficeSection agents={agents} events={detail.events} environment={squad.environment} />
                    {role === "editor" && detail.mission.mine && <SharedMissionControls key={detail.mission.id} squadId={squad.id} detail={detail} agents={agents} />}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={MISSION_STATUS[detail.mission.status as MissionStatus]?.className}>{MISSION_STATUS[detail.mission.status as MissionStatus]?.label || detail.mission.status}</Badge>
                        <span className="text-sm text-white/50">{detail.tasks.filter((t) => t.status === "done").length} de {detail.tasks.length} etapas</span>
                      </div>
                      <h3 className="text-lg font-semibold">{detail.mission.briefing}</h3>
                    </div>
                    <ul className="space-y-1.5">
                      {detail.tasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm">
                          <span className="min-w-0 truncate">{t.position}. {t.title} <span className="text-white/40">· {agentName.get(t.agent_id) || "Agente"}</span></span>
                          <span className="shrink-0 text-xs text-white/50">{TASK_LABEL[t.status] || t.status}</span>
                        </li>
                      ))}
                    </ul>
                    <div>
                      <h4 className="mb-2 text-sm font-semibold text-white/70">Entregas ({detail.deliverables.length})</h4>
                      {detail.deliverables.length === 0 ? <p className="text-sm text-white/40">As entregas aparecem aqui assim que um agente terminar.</p> : (
                        <div className="space-y-2">
                          {[...detail.deliverables].reverse().map((d) => {
                            const open = openId === d.id;
                            return (
                              <div key={d.id} className="rounded-lg border border-white/10 bg-white/5">
                                <button type="button" onClick={() => setOpenId(open ? null : d.id)} className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={open}>
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-sm font-medium">{d.title}{d.version > 1 && <span className="text-white/40"> · v{d.version}</span>}</div>
                                    <div className="text-xs text-white/40">{agentName.get(d.agent_id || "") || "Agente"} · {d.kind}</div>
                                  </div>
                                  <Badge variant="outline" className="border-white/20 text-white/60">{DELIV_LABEL[d.status] || d.status}</Badge>
                                </button>
                                {open && <div className="border-t border-white/10 p-4"><Markdown>{d.content}</Markdown></div>}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </TabsContent>

        {role === "editor" && (
          <TabsContent value="nova" className="mt-6 max-w-2xl space-y-6">
            {!template ? <Loader2 className="h-5 w-5 animate-spin text-white/40" /> : (
              <>
                {quota && <p className={`text-xs ${quota.state === "ok" ? "text-white/50" : quota.state === "warn" ? "text-amber-300" : "text-red-300"}`}>Sua cota do mês: {fmtUsd(quota.spentUsd)} de {fmtUsd(quota.capUsd)}. O teto da missão não passa do que sobra.</p>}
                {!canStart ? <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">Sua cota mensal restante é menor que o mínimo para abrir uma missão (US$ 0,05). Peça ao dono para aumentar.</p> : (
                  <>
                    <TemplateFormFields fields={template.formFields} values={values} onChange={(k, v) => setValues((pv) => ({ ...pv, [k]: v }))} />
                    <CostCapField value={Math.min(cap, capMax)} onChange={setCap} max={capMax} estimate={template.estimatedCostUsd} />
                    <Button onClick={startNew} disabled={startMission.isPending} className="gap-2">
                      {startMission.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Iniciar missão
                    </Button>
                  </>
                )}
              </>
            )}
          </TabsContent>
        )}

        {role === "editor" && <TabsContent value="conversa" className="mt-6"><TeamChatPanel squadId={squad.id} agents={agents} /></TabsContent>}

        <TabsContent value="memoria" className="mt-6 max-w-2xl">
          {role === "editor" ? <TeamMemoryPanel squadId={squad.id} /> : memories.length === 0 ? <p className="text-sm text-white/50">O squad ainda não guardou nada na memória.</p> : (
            <ul className="space-y-2">
              {memories.map((m) => (
                <li key={m.id} className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
                  <Badge variant="outline" className="shrink-0 border-white/20 text-xs text-white/70">{MEMORY_LABEL[m.kind] || m.kind}</Badge>
                  <span className="text-white/80">{m.content}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="equipe" className="mt-6 space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {agents.map((a) => (
              <div key={a.id} className="rounded-lg border border-white/10 bg-white/5 p-4"><div className="font-semibold">{a.name}</div><div className="text-sm text-white/50">{a.role}</div></div>
            ))}
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-white/70">Pessoas</h4>
            <ul className="space-y-1 text-sm text-white/70">
              {people.map((p, i) => <li key={i}>{p.name} <span className="text-white/40">· {TEAM_ROLE_LABEL[p.role]}</span></li>)}
            </ul>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
