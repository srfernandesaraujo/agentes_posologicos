import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Eye, Pencil, Clock } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

/** Separa a primeira linha `<!-- quando: ... -->` (condição de uso do arquivo) do restante do Markdown. */
export function splitWhenComment(src: string): { when: string | null; body: string } {
  const m = src.match(/^\s*<!--\s*quando:\s*([\s\S]*?)\s*-->\s*\n?/i);
  return m ? { when: m[1].trim(), body: src.slice(m[0].length) } : { when: null, body: src };
}

/** Markdown renderizado em estilo de documento (títulos, tabelas, checklists, destaques). Somente leitura. */
export function MarkdownView({ source, className = "" }: { source: string; className?: string }) {
  const { when, body } = splitWhenComment(source);
  return (
    <div className={`rounded-xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-5 ${className}`}>
      {when && (
        <div className="mb-4 inline-flex items-start gap-2 rounded-lg border border-sky-400/25 bg-sky-400/10 px-3 py-1.5 text-xs text-sky-200">
          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span><b className="font-semibold">Quando usar:</b> {when}</span>
        </div>
      )}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (p) => <h1 className="mb-3 mt-1 border-b border-white/10 pb-2 text-xl font-semibold tracking-tight text-white" {...p} />,
          h2: (p) => <h2 className="mb-2 mt-6 flex items-center gap-2 text-base font-semibold text-sky-300 before:h-4 before:w-1 before:rounded-full before:bg-sky-400/70 before:content-['']" {...p} />,
          h3: (p) => <h3 className="mb-1.5 mt-4 text-sm font-semibold uppercase tracking-wide text-white/80" {...p} />,
          p: (p) => <p className="my-2 text-sm leading-relaxed text-white/75" {...p} />,
          strong: (p) => <strong className="font-semibold text-white" {...p} />,
          em: (p) => <em className="text-white/80" {...p} />,
          ul: (p) => <ul className="my-2 space-y-1.5 pl-1 text-sm text-white/75 [&_ul]:mt-1.5 [&_ul]:pl-4" {...p} />,
          ol: (p) => <ol className="my-2 list-decimal space-y-1.5 pl-5 text-sm text-white/75 marker:text-sky-300" {...p} />,
          li: ({ className, children, ...p }: any) => {
            const task = typeof className === "string" && className.includes("task-list-item");
            return (
              <li className={task ? "flex list-none items-start gap-2" : "relative list-none pl-4 before:absolute before:left-0 before:top-[0.6em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-sky-400/60 before:content-['']"} {...p}>
                {children}
              </li>
            );
          },
          input: ({ checked }: any) => (
            <span className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${checked ? "border-emerald-400 bg-emerald-400/20 text-emerald-300" : "border-white/30 text-transparent"}`}>✓</span>
          ),
          table: (p) => <div className="my-3 overflow-x-auto rounded-lg border border-white/10"><table className="w-full border-collapse text-left text-xs" {...p} /></div>,
          thead: (p) => <thead className="bg-white/[0.07] text-white/90" {...p} />,
          th: (p) => <th className="border-b border-white/10 px-3 py-2 font-semibold" {...p} />,
          tr: (p) => <tr className="border-b border-white/5 last:border-0 even:bg-white/[0.025]" {...p} />,
          td: (p) => <td className="px-3 py-2 align-top text-white/75" {...p} />,
          blockquote: (p) => <blockquote className="my-3 rounded-r-lg border-l-4 border-amber-400/60 bg-amber-400/5 px-4 py-2 text-sm text-amber-100/90 [&_p]:my-1" {...p} />,
          code: ({ className, children, ...p }: any) => className
            ? <code className="block overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-emerald-200" {...p}>{children}</code>
            : <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.8em] text-sky-200" {...p}>{children}</code>,
          pre: (p) => <pre className="my-3" {...p} />,
          hr: () => <hr className="my-5 border-white/10" />,
          a: (p) => <a className="text-sky-300 underline underline-offset-2" target="_blank" rel="noreferrer" {...p} />,
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}

/** Campo de Markdown com duas abas: "Ler" (renderizado, padrão quando já há texto) e "Editar" (texto bruto). O arquivo salvo continua sendo Markdown. */
export function MarkdownField({
  value, onChange, rows = 12, placeholder,
}: { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  const [mode, setMode] = useState<"read" | "edit">(value.trim() ? "read" : "edit");
  const tab = (m: "read" | "edit", label: string, Icon: typeof Eye) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${mode === m ? "bg-sky-500/20 text-sky-200" : "text-white/50 hover:text-white/80"}`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
  return (
    <div className="space-y-2">
      <div className="inline-flex gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-1">
        {tab("read", "Ler", Eye)}
        {tab("edit", "Editar", Pencil)}
      </div>
      {mode === "read"
        ? (value.trim() ? <div className="max-h-[32rem] overflow-y-auto pr-1"><MarkdownView source={value} /></div> : <p className="text-sm text-white/40">Nada escrito ainda. Use "Editar".</p>)
        : <Textarea rows={rows} className="font-mono text-xs" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}
