import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Link2, Loader2, ShieldAlert, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { inviteUrl, useSquadTeam, useSquadTeamActions, type TeamMember } from "@/hooks/useSquadTeam";
import type { Squad } from "@/hooks/useSquads";

const ROLE_TEXT = { editor: "Editor", viewer: "Leitor" } as const;

function CapField({ m, onSave, busy }: { m: TeamMember; onSave: (v: number) => void; busy: boolean }) {
  const [v, setV] = useState(String(Number(m.monthly_cap_usd)));
  return (
    <div className="flex items-center gap-1.5 text-xs text-white/50">
      <span>Cota/mês US$</span>
      <Input value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" aria-label={`Cota mensal de ${m.display_name}`} className="h-7 w-16 px-2 text-xs" />
      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={busy} onClick={() => onSave(Number(v.replace(",", ".")))}>Salvar</Button>
    </div>
  );
}

/** Painel do dono: convidar colegas, ver quem entrou, trocar papel e cota, remover. Colegas (editor/leitor) nunca veem este painel. */
export function TeamPanel({ squad }: { squad: Squad }) {
  const { data, isLoading } = useSquadTeam(squad.id);
  const act = useSquadTeamActions(squad.id);
  const [fresh, setFresh] = useState<{ id: string; url: string; role: "editor" | "viewer" } | null>(null);
  const [ack, setAck] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); } catch (e: any) { toast.error(e.message || "Não foi possível concluir"); }
  };
  const make = async (role: "editor" | "viewer") => {
    try {
      const { invite } = await act.createInvite.mutateAsync(role);
      setFresh({ id: invite.id, url: inviteUrl(invite.token), role });
    } catch (e: any) { toast.error(e.message || "Não foi possível criar o link"); }
  };
  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast.success("Link copiado"); }
    catch { toast.error("Não consegui copiar. Selecione o link e copie à mão."); }
  };

  if (isLoading || !data) return <Loader2 className="h-5 w-5 animate-spin text-white/40" />;
  const blocked = data.needsHealthAck && !data.healthAckAt;
  const invites = data.invites.filter((i) => i.id !== fresh?.id);

  return (
    <section aria-label="Colegas do squad" className="mt-8 max-w-2xl space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-white/70">Colegas neste squad</h3>
        <p className="mt-1 text-xs text-white/50">
          Convide até 5 pessoas com conta no Posologia. Você paga o uso dos agentes com as suas chaves. Editor e leitor veem este squad e nada mais seu.
          O leitor só acompanha. O editor conversa no #time, cuida da memória e abre e conduz as próprias missões, gastando da sua cota mensal; o teto de cada missão dele não passa do que sobra da cota.
        </p>
      </div>

      {blocked && (
        <div className="space-y-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-medium text-amber-200"><ShieldAlert className="h-4 w-4" /> Squad de dados de saúde</p>
          <p className="text-xs text-amber-100/80">Antes de convidar alguém, confirme que o conteúdo que entra neste squad é anonimizado e que seus colegas têm autorização para vê-lo. A responsabilidade (inclusive pela LGPD) é sua.</p>
          <label className="flex items-start gap-2 text-xs text-white/80">
            <Checkbox checked={ack} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" />
            <span>Confirmo que o conteúdo é anonimizado e que os colegas convidados estão autorizados a vê-lo.</span>
          </label>
          <Button size="sm" disabled={!ack || act.ackHealth.isPending} onClick={() => run(() => act.ackHealth.mutateAsync(), "Convites liberados")}>Liberar convites</Button>
        </div>
      )}

      {!blocked && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1.5" disabled={act.createInvite.isPending} onClick={() => make("editor")}>
              {act.createInvite.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} Link de editor
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5 border-white/20 bg-transparent" disabled={act.createInvite.isPending} onClick={() => make("viewer")}>
              <Link2 className="h-3.5 w-3.5" /> Link de leitor
            </Button>
          </div>
          <p className="text-xs text-white/40">Cada link vale 7 dias e só pode ser usado por uma pessoa.</p>
        </div>
      )}

      {fresh && (
        <div className="space-y-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3">
          <p className="text-xs text-emerald-200">Link de {ROLE_TEXT[fresh.role].toLowerCase()} criado. Copie agora: ele não aparece de novo.</p>
          <div className="flex gap-2">
            <Input readOnly value={fresh.url} onFocus={(e) => e.currentTarget.select()} aria-label="Link do convite" className="h-8 text-xs" />
            <Button size="sm" variant="outline" className="h-8 gap-1 border-white/20 bg-transparent" onClick={() => copy(fresh.url)}><Copy className="h-3.5 w-3.5" /> Copiar</Button>
          </div>
        </div>
      )}

      {data.members.length > 0 && (
        <ul className="space-y-2">
          {data.members.map((m) => (
            <li key={m.user_id} className="space-y-2 rounded-lg border border-white/10 bg-white/5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm"><span className="font-medium">{m.display_name}</span><Badge variant="outline" className="border-white/20 text-xs text-white/60">{ROLE_TEXT[m.role]}</Badge></div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={act.setRole.isPending}
                    onClick={() => run(() => act.setRole.mutateAsync({ userId: m.user_id, role: m.role === "editor" ? "viewer" : "editor" }), "Papel alterado")}>
                    Tornar {m.role === "editor" ? "leitor" : "editor"}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs text-white/50 hover:text-red-300" disabled={act.removeMember.isPending}
                    onClick={() => run(() => act.removeMember.mutateAsync(m.user_id), "Colega removido")}><Trash2 className="h-3.5 w-3.5" /> Remover</Button>
                </div>
              </div>
              {m.role === "editor" && <CapField m={m} busy={act.setCap.isPending} onSave={(v) => run(() => act.setCap.mutateAsync({ userId: m.user_id, capUsd: v }), "Cota atualizada")} />}
            </li>
          ))}
        </ul>
      )}

      {invites.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-xs font-semibold text-white/50">Convites ativos</h4>
          {invites.map((i) => (
            <div key={i.id} className="flex items-center justify-between rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/60">
              <span>{ROLE_TEXT[i.role]} · vale até {new Date(i.expires_at).toLocaleDateString("pt-BR")}</span>
              <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-xs" onClick={() => run(() => act.revokeInvite.mutateAsync(i.id), "Convite revogado")}><X className="h-3 w-3" /> Revogar</Button>
            </div>
          ))}
        </div>
      )}
      {data.members.length === 0 && invites.length === 0 && !fresh && !blocked && (
        <p className="flex items-center gap-1.5 text-xs text-white/40"><Check className="h-3.5 w-3.5" /> Ninguém foi convidado ainda.</p>
      )}
    </section>
  );
}
