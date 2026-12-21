import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles, RefreshCw, AlertTriangle, CheckCircle2, PlugZap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invokeFunction } from "@/lib/invokeFunction";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { KnowledgeBase, KnowledgeSource } from "@/hooks/useKnowledgeBases";

const db = supabase as any;

interface IndexResult { ok: boolean; indexed: number; failed: Array<{ name: string; error: string }>; remaining: number }

/** Roda a indexação da base inteira em rodadas (cada chamada tem limite de tempo) até não sobrar nenhuma fonte. */
export async function indexWholeBase(kbId: string, force = false, onRound?: (r: IndexResult) => void): Promise<{ indexed: number; failed: Array<{ name: string; error: string }> }> {
  let indexed = 0; const failed: Array<{ name: string; error: string }> = [];
  for (let round = 0; round < 12; round++) {
    const r = await invokeFunction<IndexResult>("knowledge-index", { action: "index_base", knowledge_base_id: kbId, force: force && round === 0 });
    indexed += r.indexed || 0;
    failed.push(...(r.failed || []));
    onRound?.(r);
    if (!r.remaining) break;
  }
  return { indexed, failed };
}

export function SmartSearchPanel({ kb, sources }: { kb: KnowledgeBase; sources: KnowledgeSource[] }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<null | "toggle" | "index" | "ping">(null);
  const ready = sources.filter((s) => s.status === "ready");
  const indexed = ready.filter((s) => s.index_status === "indexed");
  const failed = ready.filter((s) => s.index_status === "error");
  const pending = ready.filter((s) => s.index_status !== "indexed" && s.index_status !== "error");
  const chunks = indexed.reduce((n, s) => n + (s.chunk_count || 0), 0);
  const enabled = !!kb.rag_enabled;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["knowledge-sources", kb.id] });
    qc.invalidateQueries({ queryKey: ["knowledge-base"] });
  };

  const runIndex = async (force: boolean) => {
    setBusy("index");
    try {
      const { indexed: n, failed: f } = await indexWholeBase(kb.id, force);
      if (f.length) toast.error(`${f.length} fonte(s) com erro: ${f[0].name} — ${f[0].error}`);
      else toast.success(n ? `${n} fonte(s) indexada(s)` : "Tudo já estava indexado");
    } catch (e: any) { toast.error(e.message || "Não consegui indexar"); }
    finally { setBusy(null); refresh(); }
  };

  const toggle = async (value: boolean) => {
    setBusy("toggle");
    try {
      const { error } = await db.from("knowledge_bases").update({ rag_enabled: value }).eq("id", kb.id).eq("user_id", kb.user_id);
      if (error) throw error;
      refresh();
      if (value && (pending.length || failed.length)) { setBusy(null); await runIndex(false); return; }
      toast.success(value ? "Busca inteligente ligada" : "Busca inteligente desligada (volta ao modo antigo)");
    } catch (e: any) { toast.error(e.message || "Não consegui salvar"); }
    finally { setBusy((b) => (b === "toggle" ? null : b)); }
  };

  const ping = async () => {
    setBusy("ping");
    try {
      const r = await invokeFunction<{ ok: boolean; error?: string; dim?: number; model?: string }>("knowledge-index", { action: "ping" });
      if (r.ok) toast.success(`Conexão com a Gemini OK (${r.model}, ${r.dim} dimensões)`);
      else toast.error(r.error || "Falha na conexão");
    } catch (e: any) { toast.error(e.message || "Falha na conexão"); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[hsl(14,90%,58%)]/20"><Sparkles className="h-5 w-5 text-[hsl(14,90%,58%)]" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white">Busca inteligente por partes</h3>
              <Switch checked={enabled} disabled={busy !== null} onCheckedChange={toggle} />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-white/50">
              Cada fonte é lida por inteiro (PDF, Word, PowerPoint e texto), dividida em trechos e indexada. A cada pergunta, o agente recebe só os trechos que respondem à dúvida, de qualquer parte de qualquer documento.
              Desligada, o agente vê apenas os primeiros 2.000 caracteres de cada fonte (até 30 fontes). Arquivos enviados como PDF ou Word só passam a ser lidos depois da indexação.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="flex items-center gap-1.5 text-white"><CheckCircle2 className="h-4 w-4 text-green-400" /> {indexed.length} de {ready.length} fonte(s) indexada(s)</span>
          <span className="text-white/50">{chunks} trecho(s)</span>
          {pending.length > 0 && <span className="text-yellow-400">{pending.length} aguardando indexação</span>}
          {failed.length > 0 && <span className="flex items-center gap-1 text-red-400"><AlertTriangle className="h-4 w-4" /> {failed.length} com erro</span>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => runIndex(false)} disabled={busy !== null || (!pending.length && !failed.length)}>
            {busy === "index" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />} Indexar o que falta
          </Button>
          <Button size="sm" variant="outline" onClick={() => runIndex(true)} disabled={busy !== null || !ready.length}>Reindexar tudo</Button>
          <Button size="sm" variant="ghost" onClick={ping} disabled={busy !== null}>
            {busy === "ping" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <PlugZap className="mr-1.5 h-3.5 w-3.5" />} Testar conexão
          </Button>
        </div>
        {failed.length > 0 && (
          <ul className="mt-4 space-y-1 text-xs">
            {failed.map((s) => <li key={s.id} className="text-red-300"><span className="font-medium">{s.name}:</span> {s.index_error || "erro ao indexar"}</li>)}
          </ul>
        )}
        {enabled && pending.length > 0 && <p className="mt-3 text-xs text-white/40">Enquanto uma fonte não está indexada, o agente a vê só pelos primeiros 2.000 caracteres.</p>}
      </div>
    </div>
  );
}
