import { useMemo, useState } from "react";
import { Copy, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listTemplates } from "../../../supabase/functions/_shared/squadTemplates";
import { CHAT_MODE_RULES, MEETING_RULES } from "../../../supabase/functions/_shared/squadChatCore";
import { MEETING_LIVE_RULES } from "../../../supabase/functions/_shared/squadMeetingCore";

const ROOMS: Record<string, string> = { dir: "Direção", ops: "Operação", lib: "Biblioteca", meet: "Reunião", copa: "Copa" };

function copy(text: string) {
  navigator.clipboard?.writeText(text).then(() => toast.success("Copiado"), () => toast.error("Não consegui copiar"));
}

function Collapsible({ title, hint, text }: { title: string; hint?: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03]">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-white/80">
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <span className="font-medium">{title}</span>
        {hint && <span className="text-xs text-white/40">{hint}</span>}
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/10 p-3">
          <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded bg-black/30 p-3 text-xs leading-relaxed text-white/80">{text}</pre>
          <Button size="sm" variant="outline" onClick={() => copy(text)}><Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar</Button>
        </div>
      )}
    </div>
  );
}

/**
 * Instruções (system prompt) de cada agente dos squads, só leitura, para o admin. A fonte é a receita de cada template
 * (squadTemplates.ts): o squad do usuário recebe uma cópia dela quando é criado.
 */
export function SquadPromptsPanel() {
  const templates = useMemo(() => listTemplates(), []);
  const [slug, setSlug] = useState(templates[0]?.slug ?? "");
  const template = templates.find((t) => t.slug === slug) ?? templates[0];
  const [agentSlug, setAgentSlug] = useState<string>("");
  if (!template) return <p className="text-sm text-white/50">Nenhum template de squad encontrado.</p>;
  const agent = template.agents.find((a) => a.slug === agentSlug) ?? template.agents[0];
  const steps = template.steps.filter((s) => s.agent === agent.slug);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Instruções dos agentes dos squads</h2>
        <p className="text-sm text-white/50">
          Somente leitura. Cada squad criado por um usuário recebe uma cópia destas instruções no momento da criação; se uma receita for alterada depois, os squads já criados continuam com a cópia antiga.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {templates.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => { setSlug(t.slug); setAgentSlug(""); }}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${t.slug === template.slug ? "border-white/30 bg-white/15 text-white" : "border-white/10 text-white/50 hover:text-white/80"}`}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <div className="space-y-1">
          {template.agents.map((a) => (
            <button
              key={a.slug}
              type="button"
              onClick={() => setAgentSlug(a.slug)}
              className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${a.slug === agent.slug ? "border-white/30 bg-white/10" : "border-white/10 hover:bg-white/[0.04]"}`}
            >
              <div className="text-sm font-medium text-white">{a.name}</div>
              <div className="text-xs text-white/50">{a.role}</div>
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-white">{agent.name}</h3>
            <span className="text-sm text-white/50">{agent.role}</span>
            <Badge variant="outline" className="text-xs text-white/60">{ROOMS[agent.room] ?? agent.room}</Badge>
            <span className="text-xs text-white/40">{agent.systemPrompt.length.toLocaleString("pt-BR")} caracteres</span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-white/40">Instruções do agente (system prompt)</p>
              <Button size="sm" variant="outline" onClick={() => copy(agent.systemPrompt)}><Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar</Button>
            </div>
            <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-black/30 p-3 text-xs leading-relaxed text-white/85">{agent.systemPrompt}</pre>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-white/40">Etapas em que este agente trabalha na missão ({steps.length})</p>
            {steps.length === 0 && <p className="text-xs text-white/40">Este agente não tem etapa própria na missão (participa da conversa e das reuniões).</p>}
            {steps.map((s, i) => <Collapsible key={i} title={s.title} hint={s.deliverable ? `entrega: ${s.deliverable.title}` : undefined} text={s.instructions} />)}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-white/40">Regras que o sistema acrescenta por cima, conforme o modo</p>
            <Collapsible title="Conversa (canal #time e mensagem direta)" text={CHAT_MODE_RULES} />
            <Collapsible title="Reunião" text={MEETING_RULES} />
            <Collapsible title="Reunião ao vivo" text={MEETING_LIVE_RULES} />
            <p className="text-xs text-white/40">
              Na missão, o sistema também junta as skills aprovadas escolhidas para o pedido, a memória do time e o briefing da etapa, que mudam a cada execução e por isso não aparecem aqui.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
