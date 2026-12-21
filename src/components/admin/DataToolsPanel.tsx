import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Trash2, PlayCircle, Globe } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invokeFunction } from "@/lib/invokeFunction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { isAllowedSecret } from "../../../supabase/functions/_shared/skillDataTools";

const db = supabase as any;

interface DataToolRow {
  id: string; name: string; title: string; description: string; extraction_hint: string | null;
  url_template: string; auth: { in: "query" | "header"; name: string; secret: string; prefix?: string; optional?: boolean } | null;
  params: unknown[]; result_path: string; fields: unknown[]; max_items: number; cache_ttl_seconds: number; timeout_ms: number;
  status: "draft" | "approved" | "disabled";
}
const STATUS: Record<string, string> = { draft: "Rascunho", approved: "Ativa", disabled: "Desativada" };

const EMPTY: DataToolRow = {
  id: "", name: "", title: "", description: "", extraction_hint: "", url_template: "https://", auth: null,
  params: [{ name: "query", type: "string", description: "termos de busca", required: true }],
  result_path: "", fields: [{ label: "Título", path: "title" }], max_items: 5, cache_ttl_seconds: 600, timeout_ms: 6000, status: "draft",
};

/** Ferramentas de dados (consultas HTTP) criadas pelo admin. A execução é feita por código no servidor, só em domínios permitidos. */
export function DataToolsPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<DataToolRow | null>(null);
  const [paramsText, setParamsText] = useState("");
  const [fieldsText, setFieldsText] = useState("");
  const [authText, setAuthText] = useState("");
  const [testParams, setTestParams] = useState("{}");
  const [testOut, setTestOut] = useState("");
  const [busy, setBusy] = useState(false);
  const [newDomain, setNewDomain] = useState("");

  const { data: tools = [], isLoading } = useQuery({
    queryKey: ["skill-data-tools"],
    queryFn: async () => {
      const { data, error } = await db.from("skill_data_tools").select("*").order("name");
      if (error) throw error;
      return (data || []) as DataToolRow[];
    },
  });
  const { data: domains = [] } = useQuery({
    queryKey: ["skill-tool-domains"],
    queryFn: async () => {
      const { data, error } = await db.from("skill_tool_domains").select("domain").order("domain");
      if (error) throw error;
      return (data || []).map((d: any) => d.domain as string);
    },
  });

  const open = (t: DataToolRow) => {
    setEditing(t);
    setParamsText(JSON.stringify(t.params, null, 2));
    setFieldsText(JSON.stringify(t.fields, null, 2));
    setAuthText(t.auth ? JSON.stringify(t.auth, null, 2) : "");
    setTestOut(""); setTestParams(JSON.stringify(Object.fromEntries(((t.params as any[]) || []).map((p) => [p.name, ""])), null, 0));
  };

  /** Monta a definição a partir do formulário; devolve texto de erro se algo estiver inválido. */
  const build = (): { def?: DataToolRow; error?: string } => {
    if (!editing) return { error: "Nada em edição" };
    let params: unknown[]; let fields: unknown[]; let auth: DataToolRow["auth"] = null;
    try { params = JSON.parse(paramsText || "[]"); fields = JSON.parse(fieldsText || "[]"); if (authText.trim()) auth = JSON.parse(authText); }
    catch { return { error: "Parâmetros, campos ou autenticação não são JSON válido" }; }
    if (!Array.isArray(params) || !Array.isArray(fields)) return { error: "Parâmetros e campos precisam ser listas" };
    if (!/^[a-z][a-z0-9_]{2,60}$/.test(editing.name)) return { error: "Nome: minúsculas, números e _ (3 a 60 caracteres, começando por letra)" };
    if (!editing.url_template.startsWith("https://")) return { error: "A URL precisa começar com https://" };
    if (auth && !isAllowedSecret(auth.secret)) return { error: "Segredo não permitido: use TMDB_API_KEY ou um nome que comece com TOOL_ (cadastrado nas variáveis do Supabase)" };
    return { def: { ...editing, params, fields, auth } };
  };

  const save = async (status?: DataToolRow["status"]) => {
    const { def, error } = build();
    if (!def) { toast.error(error); return; }
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const payload: any = {
        name: def.name, title: def.title.trim() || def.name, description: def.description.trim(), extraction_hint: def.extraction_hint?.trim() || null,
        url_template: def.url_template.trim(), auth: def.auth, params: def.params, result_path: def.result_path.trim(), fields: def.fields,
        max_items: def.max_items, cache_ttl_seconds: def.cache_ttl_seconds, timeout_ms: def.timeout_ms, status: status ?? def.status, updated_at: new Date().toISOString(),
      };
      if (!payload.description) { toast.error("A descrição (quando usar) é obrigatória"); return; }
      const res = def.id
        ? await db.from("skill_data_tools").update(payload).eq("id", def.id)
        : await db.from("skill_data_tools").insert({ ...payload, created_by: auth.user?.id });
      if (res.error) throw res.error;
      toast.success("Ferramenta salva");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["skill-data-tools"] });
    } catch (e: any) { toast.error(e.message || "Erro ao salvar"); } finally { setBusy(false); }
  };

  const remove = async (t: DataToolRow) => {
    if (!confirm(`Excluir a ferramenta "${t.name}"? Skills que a citam deixam de consultá-la.`)) return;
    await db.from("skill_data_tools").delete().eq("id", t.id);
    qc.invalidateQueries({ queryKey: ["skill-data-tools"] });
  };

  const test = async () => {
    const { def, error } = build();
    if (!def) { toast.error(error); return; }
    let params: unknown;
    try { params = JSON.parse(testParams || "{}"); } catch { toast.error("Parâmetros de teste não são JSON"); return; }
    setBusy(true); setTestOut("");
    try {
      const r = await invokeFunction<{ block: string }>("skill-tool-test", { tool: def, params });
      setTestOut(r.block);
    } catch (e: any) { setTestOut(`Erro: ${e.message}`); } finally { setBusy(false); }
  };

  const addDomain = async () => {
    const d = newDomain.trim().toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) { toast.error("Domínio inválido (ex.: api.exemplo.com)"); return; }
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await db.from("skill_tool_domains").insert({ domain: d, created_by: auth.user?.id });
    if (error) { toast.error(error.message); return; }
    setNewDomain(""); qc.invalidateQueries({ queryKey: ["skill-tool-domains"] });
  };
  const removeDomain = async (d: string) => {
    if (!confirm(`Remover o domínio ${d}? Ferramentas que o usam deixam de funcionar.`)) return;
    await db.from("skill_tool_domains").delete().eq("domain", d);
    qc.invalidateQueries({ queryKey: ["skill-tool-domains"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-white/50 max-w-2xl">
          Consultas a APIs externas que as skills podem usar (TMDB, PubMed, bases públicas…). O modelo escolhe os termos; a chamada é feita pelo servidor,
          só em domínios da lista abaixo, só por HTTPS, com segredo guardado nas variáveis do Supabase (nunca no banco).
        </p>
        <Button onClick={() => open({ ...EMPTY })}><Plus className="h-4 w-4 mr-1.5" /> Nova ferramenta</Button>
      </div>

      <div className="rounded-lg border border-white/10 p-3 space-y-2">
        <p className="text-xs uppercase tracking-wide text-white/40 flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" /> Domínios permitidos</p>
        <div className="flex flex-wrap gap-2">
          {domains.map((d) => (
            <Badge key={d} variant="outline" className="gap-1.5">{d}
              <button onClick={() => removeDomain(d)} aria-label={`Remover ${d}`}><Trash2 className="h-3 w-3 text-white/40 hover:text-red-400" /></button>
            </Badge>
          ))}
          {domains.length === 0 && <span className="text-xs text-white/40">Nenhum domínio: nenhuma ferramenta consegue consultar.</span>}
        </div>
        <div className="flex gap-2 max-w-md">
          <Input placeholder="api.exemplo.com" value={newDomain} onChange={(e) => setNewDomain(e.target.value)} />
          <Button variant="outline" onClick={addDomain}>Adicionar</Button>
        </div>
      </div>

      {isLoading && <Loader2 className="h-5 w-5 animate-spin text-white/50" />}
      <div className="grid gap-2">
        {tools.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white">{t.title} <span className="font-mono text-xs text-white/40">{t.name}</span></p>
              <p className="text-xs text-white/40 truncate">{t.description}</p>
            </div>
            <Badge variant={t.status === "approved" ? "default" : "outline"}>{STATUS[t.status]}</Badge>
            <Button size="sm" variant="outline" onClick={() => open(t)}>Editar</Button>
            <Button size="icon" variant="ghost" onClick={() => remove(t)} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4">
          <div className="w-full max-w-3xl space-y-3 rounded-xl border border-white/10 bg-[hsl(220,25%,10%)] p-5">
            <h3 className="text-lg font-semibold text-white">{editing.id ? "Editar ferramenta de dados" : "Nova ferramenta de dados"}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="nome_tecnico (ex.: tmdb_buscar_filme)" value={editing.name} disabled={!!editing.id}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              <Input placeholder="Título (ex.: TMDB: buscar filmes)" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <Textarea rows={2} placeholder="Descrição: QUANDO usar esta ferramenta (o modelo lê isto para decidir)" value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            <Textarea rows={2} placeholder="Dica para montar os parâmetros (opcional)" value={editing.extraction_hint || ""}
              onChange={(e) => setEditing({ ...editing, extraction_hint: e.target.value })} />
            <Input className="font-mono text-xs" placeholder="https://api.exemplo.com/busca?q={{query}}" value={editing.url_template}
              onChange={(e) => setEditing({ ...editing, url_template: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs text-white/40">Parâmetros (JSON): name, type (string|number|enum), description, required, options</p>
                <Textarea rows={6} className="font-mono text-xs" value={paramsText} onChange={(e) => setParamsText(e.target.value)} />
              </div>
              <div>
                <p className="mb-1 text-xs text-white/40">Autenticação (JSON, opcional): in (query|header), name, secret, prefix</p>
                <Textarea rows={6} className="font-mono text-xs" placeholder={'{"in":"query","name":"api_key","secret":"TMDB_API_KEY"}'} value={authText} onChange={(e) => setAuthText(e.target.value)} />
              </div>
            </div>
            <Input className="font-mono text-xs" placeholder="Caminho da lista no JSON de resposta (ex.: results). Vazio = a própria resposta" value={editing.result_path}
              onChange={(e) => setEditing({ ...editing, result_path: e.target.value })} />
            <div>
              <p className="mb-1 text-xs text-white/40">Campos que vão para o agente (JSON): label, path (aceita a.b e lista[].campo), max_chars, match (regex: só os trechos do texto longo ao redor das ocorrências)</p>
              <Textarea rows={6} className="font-mono text-xs" value={fieldsText} onChange={(e) => setFieldsText(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-white/40">Itens por consulta
                <Input type="number" min={1} max={20} value={editing.max_items} onChange={(e) => setEditing({ ...editing, max_items: Number(e.target.value) })} /></label>
              <label className="text-xs text-white/40">Cache (segundos)
                <Input type="number" min={0} max={86400} value={editing.cache_ttl_seconds} onChange={(e) => setEditing({ ...editing, cache_ttl_seconds: Number(e.target.value) })} /></label>
              <label className="text-xs text-white/40">Tempo limite (ms)
                <Input type="number" min={500} max={10000} value={editing.timeout_ms} onChange={(e) => setEditing({ ...editing, timeout_ms: Number(e.target.value) })} /></label>
            </div>

            <div className="space-y-2 rounded-md border border-white/10 p-3">
              <p className="text-sm font-medium text-white/80">Testar com parâmetros reais</p>
              <Input className="font-mono text-xs" value={testParams} onChange={(e) => setTestParams(e.target.value)} placeholder='{"query":"pandemia"}' />
              <Button variant="outline" size="sm" onClick={test} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <PlayCircle className="h-4 w-4 mr-1.5" />} Executar teste
              </Button>
              {testOut && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded bg-black/40 p-2 text-xs text-white/70">{testOut}</pre>}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button variant="outline" disabled={busy} onClick={() => save("draft")}>Salvar como rascunho</Button>
              <Button disabled={busy} onClick={() => save("approved")}>Salvar e ativar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
