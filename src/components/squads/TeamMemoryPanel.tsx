import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useTeamMemories, useTeamMemoryActions } from "@/hooks/useSquadTeam";

const KIND_LABEL: Record<string, string> = { preference: "Preferência", correction: "Evitar", decision: "Decisão", fact: "Fato" };

/** Memória do squad para o EDITOR: vê os itens ativos e as sugestões, confirma ou descarta sugestões e adiciona itens. Fixar e arquivar ficam com o dono. */
export function TeamMemoryPanel({ squadId }: { squadId: string }) {
  const { data = [], isLoading } = useTeamMemories(squadId);
  const act = useTeamMemoryActions(squadId);
  const [text, setText] = useState("");
  const suggested = data.filter((m) => m.status === "suggested");
  const active = data.filter((m) => m.status === "active");

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); if (ok) toast.success(ok); } catch (e: any) { toast.error(e.message || "Não foi possível salvar"); }
  };
  const add = () => run(async () => { await act.add.mutateAsync({ content: text.trim() }); setText(""); }, "Item guardado");

  if (isLoading) return <Loader2 className="h-5 w-5 animate-spin text-white/40" />;
  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Algo que o squad deve lembrar (ex.: usar sempre o estilo Vancouver)" aria-label="Novo item de memória"
          onKeyDown={(e) => { if (e.key === "Enter" && text.trim().length >= 3) add(); }} />
        <Button onClick={add} disabled={text.trim().length < 3 || act.add.isPending}>Guardar</Button>
      </div>
      {suggested.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-amber-300">Sugestões para revisar ({suggested.length})</h4>
          {suggested.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-sm">
              <span className="min-w-0 flex-1 text-white/80">{m.content}</span>
              <span className="flex gap-1">
                <Button size="sm" className="h-7 gap-1 text-xs" disabled={act.update.isPending} onClick={() => run(() => act.update.mutateAsync({ memoryId: m.id, status: "active" }), "Guardado")}><Check className="h-3.5 w-3.5" /> Guardar</Button>
                <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" disabled={act.update.isPending} onClick={() => run(() => act.update.mutateAsync({ memoryId: m.id, status: "archived" }), "Descartado")}><X className="h-3.5 w-3.5" /> Descartar</Button>
              </span>
            </div>
          ))}
        </div>
      )}
      {active.length === 0 ? <p className="text-sm text-white/50">O squad ainda não guardou nada na memória.</p> : (
        <ul className="space-y-2">
          {active.map((m) => (
            <li key={m.id} className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
              <Badge variant="outline" className="shrink-0 border-white/20 text-xs text-white/70">{KIND_LABEL[m.kind] || m.kind}</Badge>
              <span className="min-w-0 flex-1 text-white/80">{m.content}{m.created_by_name && <span className="ml-2 text-xs text-white/40">por {m.created_by_name}</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
