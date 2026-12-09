import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTeamChat, useTeamChatSend, useTeamMemoryActions, type TeamChatMessage } from "@/hooks/useSquadTeam";
import type { SquadAgent } from "@/hooks/useSquads";

/** Chat do #time para o colega EDITOR: todos veem a mesma conversa, com o nome de cada pessoa. Sem custo na tela; só a cota do próprio editor. */
export function TeamChatPanel({ squadId, agents }: { squadId: string; agents: SquadAgent[] }) {
  const { data, isLoading } = useTeamChat(squadId);
  const send = useTeamChatSend(squadId);
  const mem = useTeamMemoryActions(squadId);
  const [text, setText] = useState("");
  const [decided, setDecided] = useState<Record<string, "ok" | "no">>({});
  const endRef = useRef<HTMLDivElement>(null);
  const agentName = new Map(agents.map((a) => [a.id, a.name]));
  const messages = data?.messages || [];
  const quota = data?.quota || send.data?.quota || null;
  const blocked = quota?.state === "exceeded";

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length, send.isPending]);

  const submit = async () => {
    const t = text.trim();
    if (!t || send.isPending) return;
    try { await send.mutateAsync(t); setText(""); } catch (e: any) { toast.error(e.message || "Não foi possível enviar"); }
  };
  const decide = async (memoryId: string, status: "active" | "archived") => {
    try {
      await mem.update.mutateAsync({ memoryId, status });
      setDecided((p) => ({ ...p, [memoryId]: status === "active" ? "ok" : "no" }));
    } catch (e: any) { toast.error(e.message || "Não foi possível salvar"); }
  };

  const render = (m: TeamChatMessage) => {
    if (m.author === "system") {
      const items = (m.meta?.memory?.items || []) as { id: string; kind: string; content: string }[];
      if (m.meta?.memory) {
        if (!items.length) return null;
        return (
          <div key={m.id} className="space-y-1.5 rounded-lg border border-dashed border-amber-400/30 p-3 text-sm">
            <div className="text-xs text-amber-300/90">Sugestão de memória</div>
            {items.map((it) => (
              <div key={it.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-white/80">{it.content}</span>
                {decided[it.id] ? <span className="text-xs text-white/40">{decided[it.id] === "ok" ? "Guardado" : "Descartado"}</span> : (
                  <span className="flex gap-1">
                    <Button size="sm" className="h-7 text-xs" disabled={mem.update.isPending} onClick={() => decide(it.id, "active")}>Guardar</Button>
                    <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={mem.update.isPending} onClick={() => decide(it.id, "archived")}>Descartar</Button>
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      }
      return <div key={m.id} className="flex justify-center"><span className="rounded-full border border-dashed border-white/15 px-3 py-1 text-center text-xs text-white/50">{m.content}</span></div>;
    }
    if (m.author === "user") {
      const name = (m.meta?.team_author?.name as string | undefined) || "Dono";
      return (
        <div key={m.id} className="space-y-0.5">
          <div className="text-xs text-white/50">{name}</div>
          <div className="whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-white/10 px-3.5 py-2 text-sm">{m.content}</div>
        </div>
      );
    }
    return (
      <div key={m.id} className="space-y-0.5">
        <div className="text-xs font-medium text-teal-300">{agentName.get(m.agent_id || "") || "Agente"}</div>
        <div className="whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-teal-900/40 px-3.5 py-2 text-sm text-white/90">{m.content}</div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl space-y-3">
      <p className="text-xs text-white/50">Canal #time, compartilhado com o dono e os colegas. Escreva com @Nome para chamar um agente; sem isso o time escolhe quem responde. Você vê só a sua cota.</p>
      <div className="max-h-[55vh] min-h-[220px] space-y-3 overflow-y-auto rounded-lg border border-white/10 bg-white/5 p-4" aria-live="polite">
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-white/40" /> : messages.length === 0 ? <p className="text-sm text-white/40">Ninguém falou ainda. Comece a conversa.</p> : messages.map(render)}
        {send.isPending && <p className="flex items-center gap-2 text-xs text-white/50"><Loader2 className="h-3.5 w-3.5 animate-spin" /> O time está respondendo...</p>}
        <div ref={endRef} />
      </div>
      {quota && (
        <p className={`text-xs ${quota.state === "ok" ? "text-white/40" : quota.state === "warn" ? "text-amber-300" : "text-red-300"}`}>
          {quota.state === "exceeded" ? "Sua cota mensal neste squad acabou. Peça ao dono para aumentar." : `Sua cota do mês: US$ ${quota.spentUsd.toFixed(2)} de US$ ${quota.capUsd.toFixed(2)}${quota.state === "warn" ? " (perto do limite)" : ""}.`}
        </p>
      )}
      <div className="flex gap-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} placeholder="Escreva para o time..." aria-label="Mensagem para o time" disabled={blocked}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
        <Button onClick={submit} disabled={!text.trim() || send.isPending || blocked} className="self-end gap-1.5" aria-label="Enviar">
          {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
