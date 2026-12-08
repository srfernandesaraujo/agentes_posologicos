import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, CheckCircle2, Archive, FileText, Copy, Upload, Search } from "lucide-react";
import { toast } from "sonner";

// As tabelas library_skills/library_skill_files ainda não estão em types.ts: cliente sem tipagem.
const db = supabase as any;

interface Skill {
  id: string; slug: string; name: string; description: string; instructions_md: string;
  agent_slugs: string[] | null; category: string | null;
  status: "draft" | "approved" | "archived"; source: "manual" | "generated";
  usage_count: number; updated_at: string; version?: number;
}
interface SkillFile { id?: string; path: string; content: string; sort_order: number }

const STATUS_LABEL: Record<string, string> = { draft: "Rascunho", approved: "Aprovada", archived: "Arquivada" };

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function SkillsLibraryPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Skill | null>(null);
  const [files, setFiles] = useState<SkillFile[]>([]);
  const [saving, setSaving] = useState(false);
  const [scope, setScope] = useState("");
  const [filter, setFilter] = useState<"all" | Skill["status"]>("all");
  const [search, setSearch] = useState("");

  const { data: skills, isLoading } = useQuery({
    queryKey: ["library-skills"],
    queryFn: async () => {
      const { data, error } = await db.from("library_skills").select("*").order("updated_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Skill[];
    },
  });

  const openNew = () => {
    setEditing({ id: "", slug: "", name: "", description: "", instructions_md: "", agent_slugs: null, category: null,
      status: "draft", source: "manual", usage_count: 0, updated_at: "" });
    setFiles([]); setScope("");
  };

  const openEdit = async (s: Skill) => {
    const { data } = await db.from("library_skill_files").select("*").eq("skill_id", s.id).order("sort_order");
    setFiles((data || []) as SkillFile[]);
    setScope((s.agent_slugs || []).join(", "));
    setEditing(s);
  };

  const save = async (status?: Skill["status"]) => {
    if (!editing) return;
    if (!editing.name.trim() || !editing.description.trim() || !editing.instructions_md.trim()) {
      toast.error("Nome, descrição e instruções são obrigatórios"); return;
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
    setScope((s.agent_slugs || []).join(", "));
    setEditing({ ...s, id: "", slug: `${s.slug}-copia`, name: `${s.name} (cópia)`, status: "draft", source: "manual", usage_count: 0 });
  };

  // Importa um SKILL.md: frontmatter opcional (--- name: / description: ---) + corpo como instruções.
  const importMd = async (file: File) => {
    const text = await file.text();
    const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    const meta = (k: string) => m?.[1].match(new RegExp(`^${k}:\s*(.+)$`, "mi"))?.[1].trim().replace(/^["']|["']$/g, "") || "";
    const name = meta("name") || file.name.replace(/\.md$/i, "");
    setFiles([]); setScope("");
    setEditing({ id: "", slug: slugify(name), name, description: meta("description"), instructions_md: (m ? m[2] : text).trim(),
      agent_slugs: null, category: null, status: "draft", source: "manual", usage_count: 0, updated_at: "" });
  };

  const remove = async (s: Skill) => {
    if (!confirm(`Excluir a skill "${s.name}"?`)) return;
    const { error } = await db.from("library_skills").delete().eq("id", s.id);
    if (error) toast.error(error.message); else { toast.success("Skill excluída"); qc.invalidateQueries({ queryKey: ["library-skills"] }); }
  };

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
          <Button onClick={openNew}><Plus className="h-4 w-4 mr-1.5" /> Nova skill</Button>
        </div>
      </div>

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
              </button>
              <Button size="icon" variant="ghost" title="Duplicar" onClick={() => duplicate(s)}><Copy className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" title="Excluir" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Editar skill" : "Nova skill"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <Input placeholder="Nome (ex.: Cálculo de dose pediátrica)" value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              <Textarea rows={2} placeholder="Descrição: QUANDO usar esta skill (é o que o roteador lê para decidir)"
                value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              <Input placeholder="Agentes (slugs separados por vírgula). Vazio = todos os agentes" value={scope}
                onChange={(e) => setScope(e.target.value)} />
              <Textarea rows={12} className="font-mono text-xs" placeholder="Instruções (SKILL.md): passo a passo, regras, procedimentos…"
                value={editing.instructions_md} onChange={(e) => setEditing({ ...editing, instructions_md: e.target.value })} />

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
                    <Textarea rows={5} className="font-mono text-xs" placeholder="Conteúdo do arquivo" value={f.content}
                      onChange={(e) => setFiles(files.map((x, j) => j === i ? { ...x, content: e.target.value } : x))} />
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
