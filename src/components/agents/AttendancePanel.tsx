import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, MessageCircleQuestion, Users, Clock, CalendarDays, SearchX, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invokeFunction } from "@/lib/invokeFunction";
import { Button } from "@/components/ui/button";

const db = supabase as any;
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const PERIODOS = [7, 30, 90];

interface Stats {
  days: number; total_questions: number; students: number; rooms: number;
  by_hour: number[]; by_weekday: number[]; by_day: Array<{ d: string; n: number }>;
  retrieval_total: number; retrieval_low: number;
  low_coverage: Array<{ question: string; similarity: number; at: string }>;
}
interface Theme { name: string; count: number; share: number; examples: string[] }
interface Analysis { themes: Theme[]; unclassified: number; analyzed: number; total_in_period: number }

const fmtDate = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function Bars({ values, labels, highlight }: { values: number[]; labels: string[]; highlight: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-36 items-end gap-1">
      {values.map((v, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${labels[i]}: ${v} pergunta(s)`}>
          <span className="text-[10px] text-white/40">{v || ""}</span>
          <div className={`w-full rounded-t ${i === highlight && v > 0 ? "bg-[hsl(14,90%,58%)]" : "bg-white/20"}`} style={{ height: `${Math.max(v ? 4 : 1, (v / max) * 100)}%` }} />
          <span className="text-[10px] text-white/40">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, hint }: { icon: any; label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center gap-2 text-xs text-white/50"><Icon className="h-3.5 w-3.5" /> {label}</div>
      <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-white/40">{hint}</div>}
    </div>
  );
}

export function AttendancePanel({ agentId }: { agentId: string }) {
  const qc = useQueryClient();
  const [days, setDays] = useState(30);
  const [analyzing, setAnalyzing] = useState(false);

  const stats = useQuery({
    queryKey: ["attendance-stats", agentId, days],
    queryFn: async (): Promise<Stats> => {
      const { data, error } = await db.rpc("agent_attendance_stats", { p_agent_id: agentId, p_days: days, p_with_questions: false });
      if (error) throw error;
      return data as Stats;
    },
  });

  const analysis = useQuery({
    queryKey: ["attendance-analysis", agentId, days],
    queryFn: async () => {
      const { data } = await db.from("agent_attendance_analysis").select("result, generated_at, question_count").eq("agent_id", agentId).eq("days", days).maybeSingle();
      return (data || null) as { result: Analysis; generated_at: string; question_count: number } | null;
    },
  });

  const analyze = async () => {
    setAnalyzing(true);
    try {
      const r = await invokeFunction<{ ok?: boolean; error?: string }>("agent-attendance-analysis", { agent_id: agentId, days });
      if (!r.ok) toast.error(r.error || "Não consegui analisar");
      else toast.success("Análise atualizada");
      qc.invalidateQueries({ queryKey: ["attendance-analysis", agentId, days] });
    } catch (e: any) { toast.error(e.message || "Não consegui analisar"); }
    finally { setAnalyzing(false); }
  };

  const s = stats.data;
  const peakHour = s ? s.by_hour.indexOf(Math.max(...s.by_hour)) : -1;
  const peakDay = s ? s.by_weekday.indexOf(Math.max(...s.by_weekday)) : -1;
  const a = analysis.data?.result;
  const empty = !!s && s.total_questions === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Painel de atendimento</h2>
          <p className="text-xs text-white/40">Perguntas feitas pelos alunos nas salas com código (PIN) deste agente. Horários em Brasília. Só você vê estes dados, sem nomes de alunos.</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-white/10 bg-white/5 p-1">
          {PERIODOS.map((p) => (
            <button key={p} onClick={() => setDays(p)} className={`rounded-md px-3 py-1 text-xs ${days === p ? "bg-white/15 text-white" : "text-white/50 hover:text-white"}`}>{p} dias</button>
          ))}
        </div>
      </div>

      {stats.isLoading && <div className="flex items-center gap-2 py-10 text-sm text-white/50"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</div>}
      {stats.error && <p className="text-sm text-red-300">Não consegui carregar: {(stats.error as any).message}. Se o erro mencionar a função agent_attendance_stats, falta rodar a migração do painel.</p>}

      {s && empty && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center text-sm text-white/50">
          Nenhuma pergunta de aluno nos últimos {days} dias. Crie uma sala com código (PIN) para este agente e compartilhe com a turma.
        </div>
      )}

      {s && !empty && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi icon={MessageCircleQuestion} label="Perguntas" value={s.total_questions} hint={`${(s.total_questions / Math.max(1, s.students)).toFixed(1).replace(".", ",")} por aluno`} />
            <Kpi icon={Users} label="Alunos ativos" value={s.students} hint={`${s.rooms} sala(s)`} />
            <Kpi icon={Clock} label="Horário de pico" value={peakHour >= 0 ? `${String(peakHour).padStart(2, "0")}h` : "—"} hint={peakHour >= 0 ? `${s.by_hour[peakHour]} pergunta(s) nessa hora` : undefined} />
            <Kpi icon={CalendarDays} label="Dia mais ativo" value={peakDay >= 0 ? DIAS[peakDay] : "—"} hint={peakDay >= 0 ? `${s.by_weekday[peakDay]} pergunta(s)` : undefined} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="mb-4 text-sm font-medium text-white">Perguntas por hora do dia</h3>
              <Bars values={s.by_hour} labels={s.by_hour.map((_, h) => (h % 3 === 0 ? String(h) : ""))} highlight={peakHour} />
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="mb-4 text-sm font-medium text-white">Perguntas por dia da semana</h3>
              <Bars values={s.by_weekday} labels={DIAS.map((d) => d.slice(0, 3))} highlight={peakDay} />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-medium text-white"><Sparkles className="h-4 w-4 text-[hsl(14,90%,58%)]" /> Temas mais perguntados</h3>
                <p className="text-xs text-white/40">
                  {analysis.data
                    ? `Atualizada em ${fmtDate(analysis.data.generated_at)} · ${a?.analyzed} de ${a?.total_in_period} perguntas do período`
                    : "A IA agrupa as perguntas por tema; as contagens são feitas por código."}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={analyze} disabled={analyzing}>
                {analyzing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />} {analysis.data ? "Atualizar análise" : "Analisar temas"}
              </Button>
            </div>
            {a ? (
              <ul className="space-y-3">
                {a.themes.map((t) => (
                  <li key={t.name}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-white">{t.name}</span>
                      <span className="shrink-0 text-xs text-white/50">{t.count} ({String(t.share).replace(".", ",")}%)</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded bg-white/10"><div className="h-1.5 rounded bg-[hsl(14,90%,58%)]" style={{ width: `${Math.min(100, t.share)}%` }} /></div>
                    {t.examples.length > 0 && <p className="mt-1 text-xs text-white/40">Ex.: {t.examples.map((e) => `“${e}”`).join(" · ")}</p>}
                  </li>
                ))}
                {a.unclassified > 0 && <li className="text-xs text-white/40">{a.unclassified} pergunta(s) sem tema de conteúdo (cumprimentos, testes, dúvidas administrativas).</li>}
              </ul>
            ) : (
              <p className="text-sm text-white/40">Ainda não há análise para este período.</p>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-medium text-white"><SearchX className="h-4 w-4 text-yellow-400" /> O aluno perguntou e a base provavelmente não tem</h3>
            {s.retrieval_total === 0 ? (
              <p className="text-sm text-white/40">Este recurso usa a busca inteligente da base de conhecimento. Ligue-a na base deste agente (aba Busca inteligente) e, a partir daí, as perguntas passam a ser medidas.</p>
            ) : (
              <>
                <p className="mb-3 text-xs text-white/40">{s.retrieval_low} de {s.retrieval_total} perguntas medidas tiveram baixa semelhança com qualquer trecho da base. É um indício, não uma certeza: confira a pergunta antes de incluir material novo. Bases pequenas, lidas por inteiro, não entram nesta medida.</p>
                {s.low_coverage.length === 0 ? <p className="text-sm text-green-400">Nenhuma pergunta com semelhança baixa neste período.</p> : (
                  <ul className="space-y-2">
                    {s.low_coverage.map((q, i) => (
                      <li key={i} className="flex items-start justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
                        <span className="text-white/80">{q.question}</span>
                        <span className="shrink-0 text-xs text-white/40">{fmtDate(q.at)} · sim. {String(q.similarity).replace(".", ",")}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
