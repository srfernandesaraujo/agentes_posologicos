import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Database, FileJson, FileText, Folder, FolderOpen, Image as ImageIcon, LayoutTemplate, ListChecks, Plus, ShieldCheck, Trash2, Wrench, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownField, MarkdownView } from "./MarkdownField";

export interface ExplorerFile { path: string; content: string; sort_order: number }
export interface ToolInfo { name: string; title?: string; description?: string; params?: string[]; kind: "cálculo" | "dados" | "desconhecida" }

export type TreeNode =
  | { type: "folder"; name: string; path: string; children: TreeNode[] }
  | { type: "file"; name: string; path: string; index: number };

/** Monta a árvore de pastas a partir dos caminhos dos arquivos ("dados/x.md" → pasta dados, arquivo x.md). Pastas primeiro, ordem alfabética. */
export function buildTree(files: Array<{ path: string }>): TreeNode[] {
  const root: TreeNode[] = [];
  files.forEach((f, index) => {
    const parts = f.path.split("/").map((p) => p.trim()).filter(Boolean);
    if (!parts.length) parts.push("(sem nome)");
    let level = root;
    let acc = "";
    parts.slice(0, -1).forEach((seg) => {
      acc = acc ? `${acc}/${seg}` : seg;
      let folder = level.find((n) => n.type === "folder" && n.name === seg) as Extract<TreeNode, { type: "folder" }> | undefined;
      if (!folder) { folder = { type: "folder", name: seg, path: acc, children: [] }; level.push(folder); }
      level = folder.children;
    });
    level.push({ type: "file", name: parts[parts.length - 1], path: f.path, index });
  });
  const sort = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, "pt-BR") : a.type === "folder" ? -1 : 1));
    nodes.forEach((n) => n.type === "folder" && sort(n.children));
  };
  sort(root);
  return root;
}

const folderIcon = (name: string, open: boolean) => {
  const cls = "h-4 w-4 shrink-0";
  const n = name.toLowerCase();
  if (/^(dados|data|referencias|referências)$/.test(n)) return <Database className={`${cls} text-amber-300`} />;
  if (/^(tools|ferramentas)$/.test(n)) return <Wrench className={`${cls} text-sky-300`} />;
  if (/^(checklist|checklists)$/.test(n)) return <ListChecks className={`${cls} text-emerald-300`} />;
  if (/^(modelos|templates)$/.test(n)) return <LayoutTemplate className={`${cls} text-fuchsia-300`} />;
  if (/^(assets|imagens)$/.test(n)) return <ImageIcon className={`${cls} text-pink-300`} />;
  if (/^(validadores|asserts)$/.test(n)) return <ShieldCheck className={`${cls} text-rose-300`} />;
  return open ? <FolderOpen className={`${cls} text-white/60`} /> : <Folder className={`${cls} text-white/60`} />;
};

type Sel = { kind: "skill" } | { kind: "file"; index: number } | { kind: "asserts" } | { kind: "tool"; name: string };

interface Props {
  skillName: string;
  instructions: string; onInstructions: (v: string) => void;
  files: ExplorerFile[]; onFiles: (f: ExplorerFile[]) => void;
  assertsText: string; onAsserts: (v: string) => void;
  tools: ToolInfo[];
}

/** Explorador no estilo de pastas: SKILL.md na raiz, pastas de apoio, ferramentas (somente leitura) e validadores (asserts). */
export function SkillExplorer({ skillName, instructions, onInstructions, files, onFiles, assertsText, onAsserts, tools }: Props) {
  const [sel, setSel] = useState<Sel>({ kind: "skill" });
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const tree = useMemo(() => buildTree(files), [files]);
  const toggle = (p: string) => setClosed((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });

  const row = (active: boolean) => `flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors ${active ? "bg-sky-500/15 text-sky-100 ring-1 ring-sky-400/40" : "text-white/70 hover:bg-white/5 hover:text-white"}`;

  const renderNodes = (nodes: TreeNode[], depth: number): JSX.Element[] => nodes.map((n) => {
    const pad = { paddingLeft: `${depth * 14}px` };
    if (n.type === "folder") {
      const open = !closed.has(n.path);
      return (
        <div key={`d-${n.path}`}>
          <button type="button" style={pad} className={row(false)} onClick={() => toggle(n.path)}>
            {open ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/40" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/40" />}
            {folderIcon(n.name, open)}<span className="truncate font-medium">{n.name}</span>
          </button>
          {open && renderNodes(n.children, depth + 1)}
        </div>
      );
    }
    const active = sel.kind === "file" && sel.index === n.index;
    return (
      <button key={`f-${n.index}`} type="button" style={{ paddingLeft: `${depth * 14 + 20}px` }} className={row(active)} onClick={() => setSel({ kind: "file", index: n.index })}>
        <FileText className="h-4 w-4 shrink-0 text-violet-300" /><span className="truncate" title={n.path}>{n.name}</span>
      </button>
    );
  });

  const addFile = () => {
    const base = "novo-arquivo.md";
    let path = base, k = 2;
    while (files.some((f) => f.path === path)) path = `novo-arquivo-${k++}.md`;
    onFiles([...files, { path, content: "", sort_order: files.length }]);
    setSel({ kind: "file", index: files.length });
  };

  const current = sel.kind === "file" ? files[sel.index] : null;
  const selTool = sel.kind === "tool" ? tools.find((t) => t.name === sel.name) : null;

  return (
    <div className="grid gap-3 md:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="rounded-xl border border-violet-400/25 bg-white/[0.02] p-3">
        <div className="mb-2 flex items-center gap-2 border-b border-white/10 pb-2">
          <BookOpen className="h-4 w-4 text-violet-300" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{skillName || "Nova skill"}</p>
            <p className="text-[11px] text-white/40">{files.length} arquivo(s) de apoio · {tools.length} ferramenta(s)</p>
          </div>
        </div>
        <div className="space-y-0.5">
          {renderNodes(tree, 0)}
          {tools.length > 0 && (
            <div>
              <button type="button" className={row(false)} onClick={() => toggle("__tools")}>
                {closed.has("__tools") ? <ChevronRight className="h-3.5 w-3.5 text-white/40" /> : <ChevronDown className="h-3.5 w-3.5 text-white/40" />}
                {folderIcon("tools", true)}<span className="font-medium">tools</span>
              </button>
              {!closed.has("__tools") && tools.map((t) => (
                <button key={t.name} type="button" style={{ paddingLeft: "34px" }} className={row(sel.kind === "tool" && sel.name === t.name)} onClick={() => setSel({ kind: "tool", name: t.name })}>
                  <FileJson className="h-4 w-4 shrink-0 text-sky-300" /><span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          )}
          <div>
            <button type="button" className={row(false)} onClick={() => toggle("__val")}>
              {closed.has("__val") ? <ChevronRight className="h-3.5 w-3.5 text-white/40" /> : <ChevronDown className="h-3.5 w-3.5 text-white/40" />}
              {folderIcon("validadores", true)}<span className="font-medium">validadores</span>
            </button>
            {!closed.has("__val") && (
              <button type="button" style={{ paddingLeft: "34px" }} className={row(sel.kind === "asserts")} onClick={() => setSel({ kind: "asserts" })}>
                <FileJson className="h-4 w-4 shrink-0 text-rose-300" /><span>asserts.json</span>
              </button>
            )}
          </div>
          <button type="button" className={`mt-1 ${row(sel.kind === "skill")}`} onClick={() => setSel({ kind: "skill" })}>
            <FileText className="h-4 w-4 shrink-0 text-violet-300" /><span className="font-semibold">skill.md</span>
          </button>
        </div>
        <Button size="sm" variant="outline" className="mt-3 w-full" onClick={addFile}><Plus className="mr-1 h-3.5 w-3.5" /> Arquivo de apoio</Button>
      </aside>

      <section className="min-w-0 space-y-2">
        {sel.kind === "skill" && (
          <>
            <Header icon={<FileText className="h-4 w-4 text-violet-300" />} title="skill.md" hint="Instruções principais: o que o agente lê quando a skill é carregada." />
            <MarkdownField key="skill-md" rows={18} placeholder="Instruções (SKILL.md): passo a passo, regras, procedimentos…" value={instructions} onChange={onInstructions} />
          </>
        )}
        {current && sel.kind === "file" && (
          <>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-violet-300" />
              <Input value={current.path} className="h-8 font-mono text-xs" placeholder="pasta/arquivo.md"
                onChange={(e) => onFiles(files.map((x, j) => j === sel.index ? { ...x, path: e.target.value } : x))} />
              <Button size="icon" variant="ghost" title="Excluir arquivo" onClick={() => { onFiles(files.filter((_, j) => j !== sel.index)); setSel({ kind: "skill" }); }}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <MarkdownField key={`file-${sel.index}-${files.length}`} rows={16} placeholder="Conteúdo do arquivo" value={current.content}
              onChange={(v) => onFiles(files.map((x, j) => j === sel.index ? { ...x, content: v } : x))} />
          </>
        )}
        {sel.kind === "asserts" && (
          <>
            <Header icon={<ShieldCheck className="h-4 w-4 text-rose-300" />} title="validadores/asserts.json" hint="Regras conferidas por código na resposta. Se falhar, o sistema pede uma correção antes de responder." />
            <Textarea rows={14} className="font-mono text-xs" value={assertsText} onChange={(e) => onAsserts(e.target.value)}
              placeholder={'[{"type":"secoes_obrigatorias","secoes":["Objetivos","Avaliação"]}]'} />
            <p className="text-[11px] text-white/40">
              Tipos: secoes_obrigatorias, limite_caracteres, regex_obrigatorio, regex_proibido, max_ocorrencias, ids_nos_dados, soma_igual, contagem_igual. Qualquer regra aceita "quando" (regex: só vale se a resposta casar) e "message".
            </p>
          </>
        )}
        {sel.kind === "tool" && (
          <>
            <Header icon={<Wrench className="h-4 w-4 text-sky-300" />} title={`tools/${sel.name}`} hint="Ferramenta executada por código (somente leitura). Para incluir ou tirar, edite o campo de ferramentas acima." />
            <MarkdownView source={[
              `# ${selTool?.title || sel.name}`,
              `**Tipo:** ${selTool?.kind === "cálculo" ? "cálculo determinístico" : selTool?.kind === "dados" ? "consulta de dados externos" : "não encontrada"}`,
              selTool?.description ? `\n${selTool.description}` : "",
              selTool?.params?.length ? `\n## Parâmetros\n${selTool.params.map((p) => `- ${p}`).join("\n")}` : "",
              "\n> O modelo só extrai os termos do pedido; a conta ou a consulta roda em código.",
            ].join("\n")} />
          </>
        )}
      </section>
    </div>
  );
}

function Header({ icon, title, hint }: { icon: JSX.Element; title: string; hint: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 font-mono text-sm text-white/90">{icon}{title}</div>
      <p className="mt-0.5 text-[11px] text-white/40">{hint}</p>
    </div>
  );
}
