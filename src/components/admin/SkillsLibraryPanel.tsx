import { useEffect, useState } from "react";
import { invokeFunction } from "@/lib/invokeFunction";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, CheckCircle2, Archive, FileText, Copy, Upload, Search, Sparkles, RefreshCw, X, AlertTriangle, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { SKILL_TOOLS } from "../../../supabase/functions/_shared/skillTools";
import { normalizeAsserts } from "../../../supabase/functions/_shared/skillAsserts";
import { DataToolsPanel } from "./DataToolsPanel";
import { MarkdownField } from "./MarkdownField";

// As tabelas library_skills/library_skill_files ainda não estão em types.ts: cliente sem tipagem.
const db = supabase as any;

interface Skill {
  id: string; slug: string; name: string; description: string; instructions_md: string;
  agent_slugs: string[] | null; tools?: string[] | null; asserts?: unknown[] | null; category: string | null;
  status: "draft" | "approved" | "archived"; source: "manual" | "generated";
  usage_count: number; updated_at: string; version?: number; generation_meta?: any; ab_result?: any;
}
interface SkillFile { id?: string; path: string; content: string; sort_order: number }

interface SkillRequest {
  id: string; topic: string; details: string | null; origin: "manual" | "auto";
  status: "pending" | "generating" | "done" | "failed" | "dismissed"; skill_id: string | null; error: string | null; created_at: string;
}
const REQ_LABEL: Record<string, string> = { pending: "Na fila", generating: "Gerando…", done: "Pronta (rascunho)", failed: "Falhou", dismissed: "Descartada" };

const STATUS_LABEL: Record<string, string> = { draft: "Rascunho", approved: "Aprovada", archived: "Arquivada" };

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function SkillsLibraryPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Skill | null>(null);
  const [files, setFiles] = useState<SkillFile[]>([]);
  const [saving, setSaving] = useState(false);
  const [scope, setScope] = useState("");
  const [toolsText, setToolsText] = useState("");
  const [assertsText, setAssertsText] = useState("");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [abPrompt, setAbPrompt] = useState("");
  const [abBusy, setAbBusy] = useState(false);
  const [abResult, setAbResult] = useState<any>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [genTopic, setGenTopic] = useState("");
  const [genDetails, setGenDetails] = useState("");
  const [genBusy, setGenBusy] = useState(false);
  const [filter, setFilter] = useState<"all" | Skill["status"]>("all");
  const [search, setSearch] = useState("");

  const { data: dataToolNames = [] } = useQuery({
    queryKey: ["skill-data-tool-names"],
    queryFn: async () => {
      const { data } = await db.from("skill_data_tools").select("name").eq("status", "approved");
      return (data || []).map((d: any) => d.name as string);
    },
  });
  const knownTool = (x: string) => !!SKILL_TOOLS[x] || dataToolNames.includes(x);

  const { data: skills, isLoading } = useQuery({
    queryKey: ["library-skills"],
    queryFn: async () => {
      const { data, error } = await db.from("library_skills").select("*").order("updated_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Skill[];
    },
  });

  const { data: requests } = useQuery({
    queryKey: ["library-skill-requests"],
    queryFn: async () => {
      const { data, error } = await db.from("library_skill_requests").select("*")
        .neq("status", "dismissed").order("created_at", { ascending: false }).limit(15);
      if (error) throw error;
      return (data || []) as SkillRequest[];
    },
    // Enquanto algo está sendo gerado, atualiza sozinho (e traz a skill nova para a lista).
    refetchInterval: (q) => (q.state.data as SkillRequest[] | undefined)?.some((r) => r.status === "pending" || r.status === "generating") ? 5000 : false,
  });
  // Uso por agente nos últimos 30 dias: { skill_id: { agent_key: n } }
  const { data: usageBySkill } = useQuery({
    queryKey: ["library-skill-usage"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const { data } = await db.from("library_skill_usage").select("skill_id, agent_key").gte("created_at", since).limit(5000);
      const map: Record<string, Record<string, number>> = {};
      for (const r of (data || []) as any[]) {
        map[r.skill_id] ??= {};
        map[r.skill_id][r.agent_key] = (map[r.skill_id][r.agent_key] || 0) + 1;
      }
      return map;
    },
  });
  const agentLabel = (k: string) => k.startsWith("custom:") ? "agente personalizado" : k.startsWith("squad:") ? `squad (${k.slice(6)})` : k;

  const runAb = async () => {
    if (!editing?.id) return;
    setAbBusy(true);
    try {
      const r = await invokeFunction<{ result: any }>("skill-ab-test", { skillId: editing.id, prompt: abPrompt });
      setAbResult(r.result);
      qc.invalidateQueries({ queryKey: ["library-skills"] });
    } catch (e: any) { toast.error(e.message || "Erro no teste"); } finally { setAbBusy(false); }
  };

  const activeCount = requests?.filter((r) => r.status === "pending" || r.status === "generating").length ?? 0;
  useEffect(() => { qc.invalidateQueries({ queryKey: ["library-skills"] }); }, [activeCount]);

  const startGeneration = async () => {
    setGenBusy(true);
    try {
      await invokeFunction("skill-generate", { topic: genTopic, details: genDetails });
      toast.success("Geração iniciada. A skill aparece como rascunho em 1–2 minutos.");
      setGenOpen(false); setGenTopic(""); setGenDetails("");
      qc.invalidateQueries({ queryKey: ["library-skill-requests"] });
    } catch (e: any) { toast.error(e.message || "Erro ao iniciar"); } finally { setGenBusy(false); }
  };
  const retry = async (r: SkillRequest) => {
    try { await invokeFunction("skill-generate", { requestId: r.id }); qc.invalidateQueries({ queryKey: ["library-skill-requests"] }); }
    catch (e: any) { toast.error(e.message); }
  };
  const dismiss = async (r: SkillRequest) => {
    await db.from("library_skill_requests").update({ status: "dismissed" }).eq("id", r.id);
    qc.invalidateQueries({ queryKey: ["library-skill-requests"] });
  };

  const openNew = () => {
    setEditing({ id: "", slug: "", name: "", description: "", instructions_md: "", agent_slugs: null, category: null,
      status: "draft", source: "manual", usage_count: 0, updated_at: "" });
    setFiles([]); setScope(""); setToolsText(""); setAssertsText("");
  };

  const openEdit = async (s: Skill) => {
    const { data } = await db.from("library_skill_files").select("*").eq("skill_id", s.id).order("sort_order");
    setFiles((data || []) as SkillFile[]);
    setScope((s.agent_slugs || []).join(", ")); setToolsText((s.tools || []).join(", "));
    setAssertsText(s.asserts && s.asserts.length ? JSON.stringify(s.asserts, null, 2) : "");
    setAbResult(s.ab_result || null); setAbPrompt(s.ab_result?.prompt || "");
    setEditing(s);
  };

  const save = async (status?: Skill["status"]) => {
    if (!editing) return;
    if (!editing.name.trim() || !editing.description.trim() || !editing.instructions_md.trim()) {
      toast.error("Nome, descrição e instruções são obrigatórios"); return;
    }
    let assertsParsed: unknown[] = [];
    if (assertsText.trim()) {
      try { assertsParsed = JSON.parse(assertsText); } catch { toast.error("Asserts: JSON inválido"); return; }
      if (!Array.isArray(assertsParsed)) { toast.error("Asserts: precisa ser uma lista"); return; }
      const valid = normalizeAsserts(assertsParsed).length;
      if (valid !== assertsParsed.length) { toast.error(`Asserts: ${assertsParsed.length - valid} regra(s) inválida(s) (tipo desconhecido, regex inválida ou campos faltando)`); return; }
    }
    setSaving(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const newStatus = status ?? editing.status;
      const payload: any = {
        name: editing.name.trim(),
        slug: editing.slug.trim() || slugify(editing.name),
        description: editing.description.trim(),
        instructions_md: editing.instructions_md,
        category: editing.category || null,
        agent_slugs: scope.trim() ? scope.split(",").map((x) => x.trim()).filter(Boolean) : null,
        tools: toolsText.trim() ? toolsText.split(",").map((x) => x.trim()).filter(Boolean) : null,
        asserts: assertsParsed,
        status: newStatus,
      };
      if (newStatus === "approved" && editing.status !== "approved") {
        payload.approved_by = auth.user?.id; payload.approved_at = new Date().toISOString();
      }
      let id = editing.id;
      if (id) {
        payload.version = (editing.version || 1) + 1;
        const { error } = await db.from("library_skills").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await db.from("library_skills").insert({ ...payload, created_by: auth.user?.id }).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      await db.from("library_skill_files").delete().eq("skill_id", id);
      const rows = files.filter((f) => f.path.trim() && f.content.trim())
        .map((f, i) => ({ skill_id: id, path: f.path.trim(), content: f.content, sort_order: i }));
      if (rows.length) {
        const { error } = await db.from("library_skill_files").insert(rows);
        if (error) throw error;
      }
      toast.success(newStatus === "approved" ? "Skill aprovada e ativa" : "Skill salva");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["library-skills"] });
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally { setSaving(false); }
  };

  const duplicate = async (s: Skill) => {
    const { data } = await db.from("library_skill_files").select("*").eq("skill_id", s.id).order("sort_order");
    setFiles(((data || []) as SkillFile[]).map(({ path, content, sort_order }) => ({ path, content, sort_order })));
    setScope((s.agent_slugs || []).join(", ")); setToolsText((s.tools || []).join(", "));
    setAssertsText(s.asserts && s.asserts.length ? JSON.stringify(s.asserts, null, 2) : "");
    setEditing({ ...s, id: "", slug: `${s.slug}-copia`, name: `${s.name} (cópia)`, status: "draft", source: "manual", usage_count: 0 });
  };

  // Importa um SKILL.md: frontmatter opcional (--- name: / description: ---) + corpo como instruções.
  const importMd = async (file: File) => {
    const text = await file.text();
    const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    const meta = (k: string) => m?.[1].match(new RegExp(`^${k}:\s*(.+)$`, "mi"))?.[1].trim().replace(/^["']|["']$/g, "") || "";
    const name = meta("name") || file.name.replace(/\.md$/i, "");
    setFiles([]); setScope(""); setAssertsText("");
    setEditing({ id: "", slug: slugify(name), name, description: meta("description"), instructions_md: (m ? m[2] : text).trim(),
      agent_slugs: null, category: null, status: "draft", source: "manual", usage_count: 0, updated_at: "" });
  };

  const remove = async (s: Skill) => {
    if (!confirm(`Excluir a skill "${s.name}"?`)) return;
    const { error } = await db.from("library_skills").delete().eq("id", s.id);
    if (error) toast.error(error.message); else { toast.success("Skill excluída"); qc.invalidateQueries({ queryKey: ["library-skills"] }); }
  };

  if (toolsOpen) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">Ferramentas de dados</h3>
          <Button variant="outline" onClick={() => setToolsOpen(false)}>Voltar às skills</Button>
        </div>
        <DataToolsPanel />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-white/50 max-w-2xl">
          Biblioteca de skills: instruções, fórmulas e arquivos de consulta que os agentes carregam sob demanda.
          Só skills <b>aprovadas</b> são usadas. O agente vê apenas a descrição e abre a skill quando o pedido pede.
        </p>
        <div className="flex gap-2 shrink-0">
          <label className="inline-flex">
            <input type="file" accept=".md,text/markdown,text/plain" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importMd(f); e.target.value = ""; }} />
            <span className="inline-flex items-center h-10 px-4 rounded-md border border-white/15 text-sm cursor-pointer hover:bg-white/5">
              <Upload className="h-4 w-4 mr-1.5" /> Importar .md
            </span>
          </label>
          <Button variant="outline" onClick={() => setToolsOpen((v) => !v)}>Ferramentas de dados</Button>
          <Button variant="outline" onClick={() => setGenOpen(true)}><Sparkles className="h-4 w-4 mr-1.5" /> Gerar com IA</Button>
          <Button onClick={openNew}><Plus className="h-4 w-4 mr-1.5" /> Nova skill</Button>
        </div>
      </div>

      {!!requests?.filter((r) => r.status !== "done").length && (
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 space-y-1.5">
          <p className="text-xs uppercase tracking-wide text-white/40">Geração de skills</p>
          {requests.filter((r) => r.status !== "done").map((r) => (
            <div key={r.id} className="flex items-center gap-2 text-sm">
              {(r.status === "pending" || r.status === "generating") && <Loader2 className="h-3.5 w-3.5 animate-spin text-white/50" />}
              {r.status === "failed" && <AlertTriangle className="h-3.5 w-3.5 text-red-400" />}
              <span className="text-white/80 truncate">{r.topic}</span>
              <Badge variant="outline" className="text-[10px]">{REQ_LABEL[r.status]}</Badge>
              <span className="text-[10px] text-white/30">{r.origin === "auto" ? "detectada no chat" : "pedido manual"}</span>
              {r.error && <span className="text-xs text-red-300/80 truncate">{r.error}</span>}
              <span className="flex-1" />
              {r.status === "failed" && <Button size="icon" variant="ghost" title="Tentar de novo" onClick={() => retry(r)}><RefreshCw className="h-3.5 w-3.5" /></Button>}
              {r.status !== "generating" && <Button size="icon" variant="ghost" title="Descartar" onClick={() => dismiss(r)}><X className="h-3.5 w-3.5" /></Button>}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-white/40" />
          <Input className="pl-8 w-64" placeholder="Buscar skill…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {(["all", "draft", "approved", "archived"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {f === "all" ? "Todas" : STATUS_LABEL[f]}
            {" "}({f === "all" ? skills?.length ?? 0 : skills?.filter((s) => s.status === f).length ?? 0})
          </Button>
        ))}
      </div>

      {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-white/50" /> : !skills?.length ? (
        <p className="text-white/40 text-sm">Nenhuma skill ainda.</p>
      ) : (
        <div className="grid gap-2">
          {skills.filter((s) => (filter === "all" || s.status === filter) &&
            (!search.trim() || `${s.name} ${s.description} ${s.slug}`.toLowerCase().includes(search.trim().toLowerCase()))).map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <button className="text-left flex-1 min-w-0" onClick={() => openEdit(s)}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-white">{s.name}</span>
                  <Badge variant="outline" className="text-[10px]">{STATUS_LABEL[s.status]}</Badge>
                  {s.source === "generated" && <Badge variant="outline" className="text-[10px]">Gerada por IA</Badge>}
                  <span className="text-xs text-white/40">v{s.version || 1} · {s.usage_count} usos · {s.agent_slugs?.length ? s.agent_slugs.join(", ") : "todos os agentes"}</span>
                </div>
                <p className="text-sm text-white/50 truncate">{s.description}</p>
                {usageBySkill?.[s.id] && (
                  <p className="text-[11px] text-white/35 truncate">
                    30 dias: {Object.entries(usageBySkill[s.id]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${agentLabel(k)} (${n})`).join(" · ")}
                  </p>
                )}
                {s.ab_result && (
                  <p className="text-[11px] text-white/35">
                    Teste A/B: {s.ab_result.winner === "with_skill" ? "com a skill venceu" : s.ab_result.winner === "without_skill" ? "sem a skill venceu" : "empate"}
                    {" "}({s.ab_result.score_with}/10 vs {s.ab_result.score_without}/10)
                  </p>
                )}
              </button>
              <Button size="icon" variant="ghost" title="Duplicar" onClick={() => duplicate(s)}><Copy className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" title="Excluir" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Gerar skill com IA</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Tema (ex.: Ajuste de dose de vancomicina por clearance)" value={genTopic} onChange={(e) => setGenTopic(e.target.value)} />
            <Textarea rows={4} placeholder="Orientações opcionais: público, nível de detalhe, protocolo a seguir…" value={genDetails} onChange={(e) => setGenDetails(e.target.value)} />
            <p className="text-xs text-white/40">
              O agente master pesquisa no PubMed (temas clínicos), escreve instruções, fórmulas e arquivos de apoio, e salva como <b>rascunho</b>.
              Nada fica ativo até você revisar e aprovar.
            </p>
            <div className="flex justify-end">
              <Button disabled={genBusy || genTopic.trim().length < 5} onClick={startGeneration}>
                {genBusy ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Sparkles className="h-4 w-4 mr-1.5" />} Gerar rascunho
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Editar skill" : "Nova skill"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              {editing.source === "generated" && editing.status !== "approved" && (
                <div className="rounded-md border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100 flex gap-2">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <b>Gerada por IA — revise antes de aprovar.</b> Confira fórmulas, condutas e citações. Trechos marcados com
                    "[conhecimento geral — verificar]" não vieram de fonte pesquisada; veja o arquivo <code>fontes.md</code>.
                    {editing.generation_meta?.unverified_pmids_removed > 0 && (
                      <> O sistema removeu {editing.generation_meta.unverified_pmids_removed} citação(ões) de PMID não verificada(s).</>
                    )}
                  </div>
                </div>
              )}
              <Input placeholder="Nome (ex.: Cálculo de dose pediátrica)" value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              <Textarea rows={2} placeholder="Descrição: QUANDO usar esta skill (é o que o roteador lê para decidir)"
                value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              <Input placeholder="Agentes (slugs separados por vírgula). Vazio = todos os agentes" value={scope}
                onChange={(e) => setScope(e.target.value)} />
              <div className="space-y-1">
                <Input placeholder="Ferramentas determinísticas (opcional, separadas por vírgula)" value={toolsText}
                  onChange={(e) => setToolsText(e.target.value)} />
                <p className="text-[11px] text-white/40">
                  Cálculo: {Object.values(SKILL_TOOLS).map((t) => t.name).join(", ")}. Dados externos: {dataToolNames.join(", ") || "nenhuma ativa"}. O cálculo e a consulta rodam em código; o modelo só extrai os termos do pedido.
                  {toolsText.split(",").map((x) => x.trim()).filter((x) => x && !knownTool(x)).length > 0 && (
                    <span className="text-amber-400"> Ferramenta desconhecida: {toolsText.split(",").map((x) => x.trim()).filter((x) => x && !knownTool(x)).join(", ")}</span>
                  )}
                </p>
              </div>
              <div className="space-y-1">
                <Textarea rows={5} className="font-mono text-xs" value={assertsText} onChange={(e) => setAssertsText(e.target.value)}
                  placeholder={'Asserts (JSON, opcional): regras conferidas por código na resposta. Ex.: [{"type":"secoes_obrigatorias","secoes":["Objetivos","Avaliação"]}]'} />
                <p className="text-[11px] text-white/40">
                  Tipos: secoes_obrigatorias, limite_caracteres, regex_obrigatorio, regex_proibido, max_ocorrencias, ids_nos_dados. Qualquer regra aceita "quando" (regex: só vale se a resposta casar) e "message". Se falhar, o sistema pede uma correção antes de responder.
                </p>
              </div>
              <MarkdownField key={`instr-${editing.id}`} rows={12} placeholder="Instruções (SKILL.md): passo a passo, regras, procedimentos…"
                value={editing.instructions_md} onChange={(v) => setEditing({ ...editing, instructions_md: v })} />

              {editing.id && (
                <div className="rounded-md border border-white/10 p-3 space-y-2">
                  <span className="text-sm font-medium flex items-center gap-1.5"><FlaskConical className="h-4 w-4" /> Teste A/B (com × sem a skill)</span>
                  <p className="text-xs text-white/40">Escreva um pedido típico. O sistema responde com e sem a skill (salve antes se editou) e um juiz às cegas compara.</p>
                  <Textarea rows={3} placeholder="Ex.: Calcule a ASC de um paciente de 70 kg e 170 cm para carboplatina…" value={abPrompt} onChange={(e) => setAbPrompt(e.target.value)} />
                  <Button size="sm" variant="outline" disabled={abBusy || abPrompt.trim().length < 5} onClick={runAb}>
                    {abBusy ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <FlaskConical className="h-4 w-4 mr-1.5" />} {abBusy ? "Testando (até 1 min)…" : "Rodar teste"}
                  </Button>
                  {abResult && (
                    <div className="text-sm space-y-2">
                      <p>
                        <b>{abResult.winner === "with_skill" ? "Com a skill venceu" : abResult.winner === "without_skill" ? "Sem a skill venceu" : "Empate"}</b>
                        {" "}— com skill {abResult.score_with}/10 · sem skill {abResult.score_without}/10
                      </p>
                      <p className="text-white/60">{abResult.reasoning}</p>
                      {typeof abResult.asserts_total === "number" && abResult.asserts_total > 0 && (
                        <div className="text-xs rounded border border-white/10 p-2 space-y-1">
                          <p className="text-white/70">
                            <b>Regras objetivas da skill ({abResult.asserts_total}), conferidas por código:</b>{" "}
                            com skill {abResult.asserts_with?.length ? <span className="text-red-400">{abResult.asserts_with.length} violação(ões)</span> : <span className="text-emerald-400">nenhuma violação</span>}
                            {abResult.repaired ? " (após 1 correção automática, como no chat)" : ""}
                            {" · "}sem skill {abResult.asserts_without?.length ? <span className="text-amber-400">{abResult.asserts_without.length} violação(ões)</span> : <span className="text-emerald-400">nenhuma violação</span>}
                          </p>
                          {[...(abResult.asserts_with || []).map((m: string) => `Com skill: ${m}`), ...(abResult.asserts_without || []).map((m: string) => `Sem skill: ${m}`)].map((m: string, i: number) => (
                            <p key={i} className="text-white/50">• {m}</p>
                          ))}
                        </div>
                      )}
                      {Array.isArray(abResult.checks) && abResult.checks.length > 0 && (
                        <details><summary className="cursor-pointer text-white/50">Conferências do juiz ({abResult.checks.length})</summary>
                          <ul className="mt-1 space-y-0.5 text-xs text-white/70">
                            {abResult.checks.map((c: any, i: number) => (
                              <li key={i}>
                                <b>{c.resposta}</b> · {c.item}: informado {String(c.informado)} → recalculado {String(c.recalculado)}{" "}
                                <span className={c.status === "ok" ? "text-emerald-400" : c.status === "erro" ? "text-red-400" : "text-white/40"}>
                                  [{c.status === "nao_verificado" ? "não verificado" : c.status}]
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      <details><summary className="cursor-pointer text-white/50">Resposta com a skill</summary><pre className="whitespace-pre-wrap text-xs text-white/70 mt-1">{abResult.answer_with}</pre></details>
                      <details><summary className="cursor-pointer text-white/50">Resposta sem a skill</summary><pre className="whitespace-pre-wrap text-xs text-white/70 mt-1">{abResult.answer_without}</pre></details>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium flex items-center gap-1.5"><FileText className="h-4 w-4" /> Arquivos de apoio</span>
                  <Button size="sm" variant="outline" onClick={() => setFiles([...files, { path: "", content: "", sort_order: files.length }])}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Arquivo
                  </Button>
                </div>
                {files.map((f, i) => (
                  <div key={i} className="rounded-md border border-white/10 p-2 space-y-2">
                    <div className="flex gap-2">
                      <Input placeholder="caminho (ex.: referencias/formulas.md)" value={f.path}
                        onChange={(e) => setFiles(files.map((x, j) => j === i ? { ...x, path: e.target.value } : x))} />
                      <Button size="icon" variant="ghost" onClick={() => setFiles(files.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    <MarkdownField key={`${editing.id}-${i}`} rows={8} placeholder="Conteúdo do arquivo" value={f.content}
                      onChange={(v) => setFiles(files.map((x, j) => j === i ? { ...x, content: v } : x))} />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 justify-end pt-2">
                {editing.status === "approved" && (
                  <Button variant="outline" disabled={saving} onClick={() => save("archived")}><Archive className="h-4 w-4 mr-1.5" /> Arquivar</Button>
                )}
                <Button variant="outline" disabled={saving} onClick={() => save(editing.status === "approved" ? "approved" : "draft")}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />} Salvar
                </Button>
                {editing.status !== "approved" && (
                  <Button disabled={saving} onClick={() => save("approved")}><CheckCircle2 className="h-4 w-4 mr-1.5" /> Salvar e aprovar</Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
