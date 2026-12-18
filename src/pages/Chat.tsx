import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "@/integrations/supabase/client";
import { useState, useRef, useEffect, createRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { mathRemarkPlugins, mathRehypePlugins } from "@/lib/markdownMath";
import { ChartBlock } from "@/components/chat/ChartRenderer";
import MindMapRenderer, { detectMindMap } from "@/components/chat/MindMapRenderer";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCredits } from "@/hooks/useCredits";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useUnlimitedAccess } from "@/hooks/useUnlimitedAccess";
import { useCustomAgent } from "@/hooks/useCustomAgents";
import { getIcon } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, ArrowLeft, Coins, Bot, User, Paperclip, X, FileText, AlertTriangle, MessageSquare, File, Settings2, MoreVertical, Trash2, Download, Pencil, Users } from "lucide-react";
import { SEO } from "@/components/seo/SEO";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { exportConversationPdf } from "@/lib/exportConversationPdf";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { InputTemplates } from "@/components/chat/InputTemplates";
import { ConversationPicker } from "@/components/chat/ConversationPicker";
import { AgentConversationsPicker } from "@/components/chat/AgentConversationsPicker";
import { MessageActions } from "@/components/chat/MessageActions";
import { OutputActions } from "@/components/chat/OutputActions";
import { ResponseFeedback } from "@/components/chat/ResponseFeedback";
import { ClinicalValidator } from "@/components/chat/ClinicalValidator";
import { DoseCalculator } from "@/components/chat/DoseCalculator";
import { extractPubmedIds, usePubmedEvidenceGrades, makeCitationLinkComponent } from "@/components/chat/EvidenceCitation";
import { useSubscription } from "@/hooks/useSubscription";
import { toast } from "sonner";
import { useNewUI } from "@/contexts/NewUIContext";
import { PkCurve } from "@/components/ds/PkCurve";
import { ChatContextPanel } from "@/components/chat/ChatContextPanel";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ResearchInterestsManager } from "@/components/pubmed/ResearchInterestsManager";
import { VoiceInput } from "@/components/chat/VoiceInput";
import { sanitizeMarkdownTables } from "@/lib/markdownTables";


// Alinhado com o custo real cobrado pelo servidor (agent-chat/index.ts deductCredits,
// isCustomAgent → serverCost = 1) — antes desalinhado em 0.5, o que nunca era cobrado
// de fato porque o Chat não enviava isCustomAgent ao backend (bug corrigido nesta sala).
const CUSTOM_AGENT_INTERACTION_COST = 1;


let tableRowIndex = 0;

const markdownComponents = {
  table: ({ children, ...props }: any) => {
    tableRowIndex = 0;
    return (
      <div className="my-4 overflow-x-auto rounded-lg border border-white/15">
        <table className="w-full text-sm border-collapse" {...props}>{children}</table>
      </div>
    );
  },
  thead: ({ children, ...props }: any) => (
    <thead className="bg-primary/15" {...props}>{children}</thead>
  ),
  tbody: ({ children, ...props }: any) => (
    <tbody {...props}>{children}</tbody>
  ),
  tr: ({ children, ...props }: any) => {
    const idx = tableRowIndex++;
    return (
      <tr className={`hover:bg-white/[0.06] transition-colors ${idx > 0 && idx % 2 === 0 ? 'bg-white/[0.03]' : ''}`} {...props}>{children}</tr>
    );
  },
  th: ({ children, ...props }: any) => (
    <th className="border-b border-r border-white/15 last:border-r-0 px-4 py-2.5 text-left text-sm font-semibold text-white/90 whitespace-nowrap" {...props}>{children}</th>
  ),
  td: ({ children, ...props }: any) => (
    <td className="border-b border-r border-white/10 last:border-r-0 px-4 py-2.5 text-sm text-white/70 tabular-nums" {...props}>{children}</td>
  ),
  h1: ({ children, ...props }: any) => (
    <h1 className="text-xl font-bold text-white mt-5 mb-2 border-b border-white/10 pb-2" {...props}>{children}</h1>
  ),
  h2: ({ children, ...props }: any) => (
    <h2 className="text-lg font-bold text-[hsl(174,62%,47%)] mt-4 mb-2" {...props}>{children}</h2>
  ),
  h3: ({ children, ...props }: any) => (
    <h3 className="text-base font-semibold text-white/90 mt-3 mb-1" {...props}>{children}</h3>
  ),
  h4: ({ children, ...props }: any) => (
    <h4 className="text-sm font-semibold text-white/80 mt-3 mb-1" {...props}>{children}</h4>
  ),
  p: ({ children, ...props }: any) => (
    <p className="text-sm text-white/70 leading-relaxed mb-2" {...props}>{children}</p>
  ),
  ul: ({ children, ...props }: any) => (
    <ul className="list-disc list-outside space-y-1 text-sm text-white/70 ml-5 mb-2" {...props}>{children}</ul>
  ),
  ol: ({ children, ...props }: any) => (
    <ol className="list-decimal list-outside space-y-1 text-sm text-white/70 ml-5 mb-2" {...props}>{children}</ol>
  ),
  li: ({ children, ...props }: any) => (
    <li className="text-sm text-white/70 leading-relaxed [&>p]:inline [&>p]:mb-0" {...props}>{children}</li>
  ),
  strong: ({ children, ...props }: any) => (
    <strong className="font-semibold text-white/90" {...props}>{children}</strong>
  ),
  em: ({ children, ...props }: any) => (
    <em className="italic text-white/60" {...props}>{children}</em>
  ),
  blockquote: ({ children, ...props }: any) => (
    <blockquote className="border-l-2 border-[hsl(174,62%,47%)] pl-3 my-2 text-white/50 italic" {...props}>{children}</blockquote>
  ),
  hr: (props: any) => (
    <hr className="border-white/10 my-4" {...props} />
  ),
  code: ({ inline, children, ...props }: any) =>
    inline ? (
      <code className="bg-white/10 px-1.5 py-0.5 rounded text-xs text-[hsl(174,62%,47%)]" {...props}>{children}</code>
    ) : (
      <code className="block bg-white/[0.05] rounded-lg p-3 text-xs text-white/70 overflow-x-auto my-2" {...props}>{children}</code>
    ),
};

function ChatMessageContent({ content }: { content: string }) {
  const pmids = extractPubmedIds(content);
  const { data: evidenceGrades } = usePubmedEvidenceGrades(pmids);
  const messageMarkdownComponents = {
    ...markdownComponents,
    a: makeCitationLinkComponent(evidenceGrades),
  };

  const parts: Array<{ type: "text" | "chart" | "mindmap"; content: string }> = [];
  const regex = /```chart\s*\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", content: content.slice(lastIndex, match.index) });
    }
    parts.push({ type: "chart", content: match[1].trim() });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) {
    parts.push({ type: "text", content: content.slice(lastIndex) });
  }

  // Check text parts for mind maps
  const finalParts: typeof parts = [];
  for (const part of parts) {
    if (part.type === "text" && detectMindMap(part.content)) {
      finalParts.push({ type: "mindmap", content: part.content });
      // Also render remaining non-tree text as markdown
      const nonTreeLines = part.content.split("\n").filter(l => !/[├└│┣┗┃][━─—]+/.test(l) && !/^🎯/.test(l.trim()));
      const remaining = nonTreeLines.join("\n").trim();
      if (remaining) {
        finalParts.push({ type: "text", content: remaining });
      }
    } else {
      finalParts.push(part);
    }
  }

  return (
    <>
      {finalParts.map((part, i) =>
        part.type === "chart" ? (
          <ChartBlock key={i} jsonString={part.content} />
        ) : part.type === "mindmap" ? (
          <MindMapRenderer key={i} content={part.content} />
        ) : (
          <ReactMarkdown key={i} remarkPlugins={mathRemarkPlugins} rehypePlugins={mathRehypePlugins} components={messageMarkdownComponents}>{sanitizeMarkdownTables(part.content)}</ReactMarkdown>
        )
      )}
    </>
  );
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export default function Chat() {
  const { agentId: rawAgentId } = useParams<{ agentId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { balance, refetch: refetchCredits } = useCredits();
  const { isAdmin } = useIsAdmin();
  const { hasUnlimitedAccess } = useUnlimitedAccess();
  const hasFreeAccess = isAdmin || hasUnlimitedAccess;
  const navigate = useNavigate();
  const newUI = useNewUI();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [roomId, setRoomId] = useState<string | null>(null);
  // Evita que o auto-select da sala mais recente sobrescreva uma escolha explícita
  // (deep-link por ?room=, ou "Nova conversa" pedindo explicitamente uma sala em branco).
  const roomInitializedRef = useRef(false);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [attachedConversations, setAttachedConversations] = useState<{ title: string; content: string }[]>([]);
  const [showConversationPicker, setShowConversationPicker] = useState(false);
  const [showAgentPicker, setShowAgentPicker] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isCustom = rawAgentId?.startsWith("custom-");
  const actualAgentId = isCustom ? rawAgentId!.replace("custom-", "") : rawAgentId;

  const { data: builtInAgent, isLoading: builtInLoading } = useQuery({
    queryKey: ["agent", actualAgentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select("id, slug, name, description, category, icon, credit_cost, active, created_at, temperature, model, provider, voice_id")
        .eq("id", actualAgentId!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!actualAgentId && !isCustom,
  });

  const { data: customAgent, isLoading: customLoading } = useCustomAgent(isCustom ? actualAgentId : undefined);

  const agent = isCustom
    ? customAgent
      ? { id: customAgent.id, name: customAgent.name, description: customAgent.description, category: "Personalizado", icon: "Bot", credit_cost: CUSTOM_AGENT_INTERACTION_COST, voice_id: (customAgent as any).voice_id }
      : null
    : builtInAgent;

  const agentLoading = isCustom ? customLoading : builtInLoading;

  const [showNoCreditsDialog, setShowNoCreditsDialog] = useState(false);

  useEffect(() => {
    if (!agentLoading && builtInAgent && !isCustom && !hasFreeAccess && balance < builtInAgent.credit_cost) {
      setShowNoCreditsDialog(true);
    }
  }, [builtInAgent, balance, agentLoading, hasFreeAccess, isCustom]);

  // Cria uma nova sala pessoal com este agente (virtual_rooms room_type='personal').
  // Persistente por padrão: sem pin, sem room_expires_at (nunca expira sozinha).
  const createNewRoom = async () => {
    if (!user || !actualAgentId || !agent) return null;
    const { data: newRoom } = await supabase
      .from("virtual_rooms" as any)
      .insert({
        user_id: user.id,
        agent_id: actualAgentId,
        room_type: "personal",
        name: agent.name,
        description: "",
        pin: null,
        is_active: true,
      })
      .select("id")
      .single();
    const newRoomId = (newRoom as any)?.id || null;
    if (newRoomId) {
      setRoomId(newRoomId);
      roomInitializedRef.current = true;
      queryClient.invalidateQueries({ queryKey: ["personal-rooms", actualAgentId, user.id] });
    }
    return newRoomId;
  };

  // Lista das salas pessoais deste usuário com este agente — a mesma consulta que
  // alimenta o ChatSidebar, usada aqui só para descobrir a sala "atual" por padrão
  // (a mais recente), continuando a conversa como numa sala do WhatsApp.
  const { data: personalRooms = [] } = useQuery({
    queryKey: ["personal-rooms", actualAgentId, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("virtual_rooms" as any)
        .select("id, created_at")
        .eq("user_id", user!.id)
        .eq("agent_id", actualAgentId!)
        .eq("room_type", "personal")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as { id: string; created_at: string }[];
    },
    enabled: !!user && !!actualAgentId,
  });

  // Troca de agente (ou deep-link ?room=) reseta a resolução da sala atual.
  useEffect(() => {
    if (!user || !actualAgentId) return;
    roomInitializedRef.current = false;
    const roomFromUrl = searchParams.get("room");
    if (roomFromUrl) {
      setRoomId(roomFromUrl);
      roomInitializedRef.current = true;
      setSearchParams({}, { replace: true });
    } else {
      setRoomId(null);
    }
  }, [user, actualAgentId, isCustom]);

  // Auto-seleciona a sala mais recente assim que a lista carrega, a menos que a
  // sala já tenha sido resolvida (via URL ou "Nova conversa" explícita).
  useEffect(() => {
    if (roomInitializedRef.current) return;
    if (personalRooms.length > 0) {
      setRoomId(personalRooms[0].id);
      roomInitializedRef.current = true;
    }
  }, [personalRooms]);

  const { data: messages = [] } = useQuery({
    queryKey: ["room-messages", roomId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("room_messages" as any)
        .select("id, role, content, created_at")
        .eq("room_id", roomId!)
        .order("created_at");
      if (error) throw error;
      return data as unknown as Message[];
    },
    enabled: !!roomId,
    refetchInterval: false,
  });

  const displayMessages = messages;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [displayMessages]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/msword",
      "application/vnd.ms-excel",
      "application/rtf",
      "text/rtf",
      "text/xml",
      "application/xml",
      "image/png",
      "image/jpeg",
      "image/gif",
      "image/webp",
      "text/plain",
      "text/csv",
    ];
    const valid = files.filter((f) => {
      if (allowed.includes(f.type) || f.type.startsWith("image/")) return true;
      // Accept by extension for types browsers may not recognize
      const ext = f.name.split('.').pop()?.toLowerCase();
      if (ext && ["rtf", "xml"].includes(ext)) return true;
      return false;
    });
    if (valid.length < files.length) {
      toast.error("Alguns arquivos não são suportados e foram ignorados.");
    }
    // Limit: max 50MB per file, max 3 files
    const sizeFiltered = valid.filter(f => {
      if (f.size > 50 * 1024 * 1024) {
        toast.error(`Arquivo ${f.name} excede 50MB e foi ignorado.`);
        return false;
      }
      return true;
    });
    setAttachedFiles((prev) => {
      const combined = [...prev, ...sizeFiltered];
      if (combined.length > 3) {
        toast.error("Máximo de 3 arquivos por mensagem.");
        return combined.slice(0, 3);
      }
      return combined;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!user || !agent) throw new Error("Sessão não encontrada");

      // Build files array for the edge function. Large files are uploaded to
      // Storage and sent as a signed URL to bypass the ~10MB body limit of
      // Supabase Edge Functions, preserving the agent's multimodal quality.
      const filesPayload: { name: string; type: string; base64?: string; url?: string }[] = [];
      const uploadedPaths: string[] = [];
      const INLINE_BASE64_LIMIT = 4 * 1024 * 1024; // <=4MB → enviar inline; acima, via Storage
      let textFileContext = "";
      if (attachedFiles.length > 0) {
        for (const f of attachedFiles) {
          const ext = f.name.split('.').pop()?.toLowerCase();
          const isTextBased = f.type === "text/csv" || f.type === "text/plain" || ext === "csv" || ext === "txt";
          const isSpreadsheet = f.type.includes("spreadsheet") || f.type.includes("excel") || ext === "xlsx" || ext === "xls";
          
          if (isTextBased) {
            // Read text files directly as context
            const content = await f.text();
            textFileContext += `\n\n[Arquivo: ${f.name}]\n${content.substring(0, 15000)}${content.length > 15000 ? "\n[... arquivo truncado: só os primeiros 15000 caracteres foram enviados]" : ""}`;
          } else if (isSpreadsheet && (ext === "xlsx" || ext === "xlsm")) {
            // .xlsx vira CSV aqui no navegador e segue como se fosse um CSV anexado (a planilha principal; as outras abas são avisadas).
            try {
              const { xlsxToCsv } = await import("@/lib/xlsxToCsv");
              const x = xlsxToCsv(new Uint8Array(await f.arrayBuffer()));
              const note = x.sheetCount > 1 ? ` Convertido de Excel: planilha "${x.sheetName}" de ${x.sheetCount}; só ela foi enviada.` : "";
              // A última linha começa com "[... " para o leitor de tabelas das funções descartá-la dos dados.
              const cut = x.csv.length > 15000;
              const tail = cut ? `\n[... arquivo truncado: só os primeiros 15000 caracteres foram enviados.${note}]` : note ? `\n[...${note}]` : "";
              textFileContext += `\n\n[Arquivo: ${f.name}]\n${x.csv.substring(0, 15000)}${tail}`;
            } catch (err: any) {
              textFileContext += `\n\n[Erro ao ler a planilha ${f.name}: ${err?.message || "falha desconhecida"}. Salve como CSV e envie de novo.]`;
            }
          } else if (isSpreadsheet) {
            textFileContext += `\n\n[Arquivo Excel anexado: ${f.name} (${(f.size / 1024).toFixed(1)}KB) - Arquivos .xls não são lidos; salve como .xlsx ou .csv e envie de novo]`;
          } else {
            const mime = f.type || `application/${ext}`;
            try {
              if (f.size <= INLINE_BASE64_LIMIT) {
                // Inline base64 (rápido, evita upload extra para arquivos pequenos)
                const base64 = await fileToBase64(f);
                filesPayload.push({ name: f.name, type: mime, base64 });
              } else {
                // Upload para Storage e envia signed URL (suporta arquivos grandes)
                const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${f.name.replace(/[^\w.\-]/g, "_")}`;
                const { error: upErr } = await supabase.storage
                  .from("chat-attachments")
                  .upload(path, f, { contentType: mime, upsert: false });
                if (upErr) throw upErr;
                uploadedPaths.push(path);
                const { data: signed, error: signErr } = await supabase.storage
                  .from("chat-attachments")
                  .createSignedUrl(path, 60 * 30); // 30 min
                if (signErr || !signed?.signedUrl) throw signErr || new Error("Falha ao gerar URL");
                filesPayload.push({ name: f.name, type: mime, url: signed.signedUrl });
              }
            } catch (err: any) {
              console.error(`Failed to prepare ${f.name}:`, err);
              textFileContext += `\n\n[Erro ao processar arquivo: ${f.name} — ${err?.message || "falha desconhecida"}]`;
            }
          }
        }
      }

      // Add attached conversations as context
      let conversationContext = "";
      if (attachedConversations.length > 0) {
        conversationContext = "\n\n" + attachedConversations.map(c => c.content).join("\n\n");
      }

      const fullInput = text + textFileContext + conversationContext;

      // Build conversation history from current displayed messages
      const conversationHistory = displayMessages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Cria a sala pessoal se ainda não existir (tanto para agente nativo quanto personalizado)
      let rid = roomId;
      if (!rid) {
        rid = await createNewRoom();
        if (!rid) throw new Error("Erro ao criar sala");
      }

      // Agentes que trabalham em fases sobre uma planilha: o arquivo é limpo após o envio e o histórico só guarda "📎 nome",
      // então a mensagem seguinte ("SIM" na fase 2, perguntas de acompanhamento) perderia os dados. Guardamos o último arquivo da sala e o reenviamos.
      let inputToSend = fullInput;
      const slugForData = !isCustom ? (builtInAgent as any)?.slug : null;
      if (rid && (slugForData === "analise-estatistica" || slugForData === "analisador-turma")) {
        const dataKey = `chatDataFile:${rid}`;
        try {
          if (textFileContext.includes("[Arquivo:")) sessionStorage.setItem(dataKey, textFileContext.slice(0, 60000));
          else {
            const prev = sessionStorage.getItem(dataKey);
            if (prev) inputToSend = fullInput + prev;
          }
        } catch { /* sessionStorage indisponível ou cheio: segue sem reenviar */ }
      }

      if (isCustom && !hasFreeAccess && balance < CUSTOM_AGENT_INTERACTION_COST) {
        throw new Error("Créditos insuficientes!");
      }

      const attachmentLabels = [
        ...attachedFiles.map(f => `📎 ${f.name}`),
        ...attachedConversations.map(c => `💬 ${c.title}`),
      ];
      const userContent = text + (attachmentLabels.length > 0 ? `\n\n${attachmentLabels.join(", ")}` : "");

      await supabase
        .from("room_messages" as any)
        .insert({
          room_id: rid, role: "user", content: userContent,
          sender_name: user.email || "Você", sender_email: user.email,
          source: "chat", is_broadcast: false, is_question: false, is_anonymous: false,
        });

      const cost = isCustom ? CUSTOM_AGENT_INTERACTION_COST : (builtInAgent?.credit_cost || 1);

      // Call the edge function via direct fetch so we can read the real
      // error body (supabase.functions.invoke swallows non-2xx response bodies).
      // Autenticado, sem isVirtualRoom/roomId — isVirtualRoom pula a cobrança
      // server-side (é o comportamento certo só para salas por PIN); sala pessoal
      // cobra por mensagem como o Chat sempre cobrou.
      const { data: { session: _sess } } = await supabase.auth.getSession();
      const token = _sess?.access_token;
      const fnUrl = `${SUPABASE_URL}/functions/v1/agent-chat`;
      const resp = await fetch(fnUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_PUBLISHABLE_KEY,
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          agentId: actualAgentId,
          input: inputToSend,
          conversationHistory,
          isCustomAgent: !!isCustom,
          creditCost: hasFreeAccess ? 0 : cost,
          ...(filesPayload.length > 0 ? { files: filesPayload } : {}),
        }),
      });
      const rawText = await resp.text();
      let data: any = null;
      try { data = rawText ? JSON.parse(rawText) : null; } catch { data = rawText; }
      if (!resp.ok) {
        const errorMsg =
          (data && typeof data === "object" && data.error) ||
          (typeof data === "string" && data) ||
          `Erro ao consultar o agente (HTTP ${resp.status})`;
        throw new Error(errorMsg);
      }

      const assistantContent = data?.output || "Sem resposta do agente.";

      await supabase
        .from("room_messages" as any)
        .insert({
          room_id: rid, role: "assistant", content: assistantContent,
          sender_name: "Assistente",
          source: "chat", is_broadcast: false, is_question: false, is_anonymous: false,
        });

      // Fire-and-forget: extract durable user facts (silent personalization)
      try {
        supabase.functions
          .invoke("extract-user-facts", { body: { userMessage: text } })
          .catch(() => { /* silent */ });
      } catch { /* silent */ }
    },
    onSuccess: () => {
      setInput("");
      setAttachedFiles([]);
      setAttachedConversations([]);
      queryClient.invalidateQueries({ queryKey: ["room-messages", roomId] });
      queryClient.invalidateQueries({ queryKey: ["personal-rooms", actualAgentId, user?.id] });
      refetchCredits();
    },
    onError: (err: any) => {
      toast.error(err.message || "Erro ao enviar mensagem");
    },
  });

  const handleSend = () => {
    const text = input.trim();
    if (!text && attachedFiles.length === 0 && attachedConversations.length === 0) return;
    if (!hasFreeAccess) {
      const cost = isCustom ? CUSTOM_AGENT_INTERACTION_COST : (builtInAgent?.credit_cost || 1);
      if (balance < cost) {
        toast.error("Créditos insuficientes!");
        navigate("/creditos");
        return;
      }
    }
    sendMutation.mutate(text || "(Arquivos anexados)");
  };

  const handleNewConversation = () => {
    roomInitializedRef.current = true; // impede o auto-select de reabrir a sala anterior
    setRoomId(null);
    setInput("");
    setAttachedFiles([]);
    setAttachedConversations([]);
  };

  const handleSelectRoom = (rid: string) => {
    roomInitializedRef.current = true;
    setRoomId(rid);
  };

  const handleDeleteSession = async () => {
    if (!roomId) return;
    // room_messages tem ON DELETE CASCADE em room_id, não precisa apagar à parte.
    await supabase.from("virtual_rooms" as any).delete().eq("id", roomId);
    setShowDeleteDialog(false);
    handleNewConversation();
    queryClient.invalidateQueries({ queryKey: ["personal-rooms", actualAgentId, user?.id] });
    toast.success("Conversa excluída com sucesso");
  };

  const handleExportPdf = () => {
    if (!roomId || displayMessages.length === 0) {
      toast.error("Nenhuma mensagem para exportar");
      return;
    }
    exportConversationPdf(agent?.name || "Agente", displayMessages);
    toast.success("PDF exportado com sucesso");
  };

  const handleRenameSession = async () => {
    if (!roomId || !renameValue.trim()) return;
    await supabase.from("virtual_rooms" as any).update({ name: renameValue.trim() }).eq("id", roomId);
    setShowRenameDialog(false);
    queryClient.invalidateQueries({ queryKey: ["personal-rooms", actualAgentId, user?.id] });
    toast.success("Título atualizado");
  };

  if (agentLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[hsl(174,62%,47%)] border-t-transparent" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="container py-12 text-center">
        <p className="text-white/50">Agente não encontrado</p>
      </div>
    );
  }

  const AgentIcon = getIcon(agent.icon || "Bot");
  const v2 = newUI.enabled;

  return (
    <>
    <SEO
      title={`${agent.name} — Agentes Posológicos`}
      description={agent.description?.slice(0, 155) || `Converse com o agente ${agent.name} na plataforma Agentes Posológicos.`}
      path={`/chat/${actualAgentId}`}
    />
    {/* No credits dialog */}
    <Dialog open={showNoCreditsDialog} onOpenChange={setShowNoCreditsDialog}>
      <DialogContent className="border-white/10 bg-[hsl(220,25%,10%)] text-white max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="h-5 w-5 text-[hsl(38,92%,50%)]" />
            Créditos insuficientes
          </DialogTitle>
          <DialogDescription className="text-white/50">
            Você precisa de pelo menos {agent.credit_cost} crédito(s) para usar este agente. Seu saldo atual é {balance}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 mt-2">
          <Button variant="outline" onClick={() => { setShowNoCreditsDialog(false); navigate("/agentes"); }} className="flex-1 border-white/20 bg-transparent text-white hover:bg-white/10">
            Voltar
          </Button>
          <Button onClick={() => { setShowNoCreditsDialog(false); navigate("/creditos"); }} className="flex-1 bg-[hsl(14,90%,58%)] hover:bg-[hsl(14,90%,52%)] text-white border-0">
            <Coins className="h-4 w-4 mr-2" />
            Comprar Créditos
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    {/* Delete confirmation dialog */}
    <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
      <DialogContent className="border-white/10 bg-[hsl(220,25%,10%)] text-white max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-white">Excluir conversa</DialogTitle>
          <DialogDescription className="text-white/50">
            Tem certeza que deseja excluir esta conversa? Esta ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setShowDeleteDialog(false)} className="border-white/20 bg-transparent text-white hover:bg-white/10">
            Cancelar
          </Button>
          <Button onClick={handleDeleteSession} className="bg-red-600 hover:bg-red-700 text-white border-0">
            <Trash2 className="h-4 w-4 mr-2" />
            Excluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Rename dialog */}
    <Dialog open={showRenameDialog} onOpenChange={setShowRenameDialog}>
      <DialogContent className="border-white/10 bg-[hsl(220,25%,10%)] text-white max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-white">Renomear conversa</DialogTitle>
          <DialogDescription className="text-white/50">
            Digite o novo título para esta conversa.
          </DialogDescription>
        </DialogHeader>
        <Input
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          placeholder="Novo título..."
          className="border-white/20 bg-white/5 text-white placeholder:text-white/30"
          onKeyDown={(e) => e.key === "Enter" && handleRenameSession()}
        />
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setShowRenameDialog(false)} className="border-white/20 bg-transparent text-white hover:bg-white/10">
            Cancelar
          </Button>
          <Button onClick={handleRenameSession} disabled={!renameValue.trim()} className="bg-[hsl(174,62%,47%)] hover:bg-[hsl(174,62%,40%)] text-white border-0">
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <div className="flex h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <ChatSidebar
        agentId={actualAgentId!}
        agentName={agent?.name || "Agente"}
        isCustom={!!isCustom}
        currentRoomId={roomId}
        onSelectRoom={handleSelectRoom}
        onNewConversation={handleNewConversation}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main chat area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Chat header */}
        <div className={`border-b border-white/10 backdrop-blur-xl px-4 py-3 ${v2 ? "bg-[hsl(var(--pos-base))]/85" : "bg-[hsl(220,25%,8%)]/80"}`}>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" aria-label="Voltar para agentes" onClick={() => navigate("/agentes")} className="text-white/60 hover:bg-white/10 hover:text-white">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${v2 ? "border border-[hsl(var(--dom-clinica))]/40 bg-[hsl(var(--dom-clinica))]/15" : isCustom ? "bg-[hsl(14,90%,58%)]/20" : "gradient-primary"}`}>
              <AgentIcon className={`h-5 w-5 ${v2 ? "text-[hsl(var(--dom-clinica))]" : isCustom ? "text-[hsl(14,90%,58%)]" : "text-white"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-display font-semibold truncate text-white text-base">{agent.name}</h1>
              <p className={`truncate text-xs ${v2 ? "font-mono uppercase tracking-[0.12em] text-[hsl(var(--dom-clinica))]" : "text-white/40"}`}>{v2 ? `Clínica · ${agent.category}` : agent.category}</p>
            </div>
            <div className="flex items-center gap-2">
              {!isCustom && builtInAgent?.slug === "especialista-pubmed" && (
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="sm" className="gap-1.5 text-[hsl(174,62%,47%)] hover:bg-white/10 text-xs">
                      <Settings2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Interesses de Pesquisa</span>
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="border-white/10 bg-[hsl(220,25%,10%)] w-full sm:max-w-lg overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle className="text-white">Configurações do PubMed</SheetTitle>
                    </SheetHeader>
                    <div className="mt-4">
                      <ResearchInterestsManager />
                    </div>
                  </SheetContent>
                </Sheet>
              )}
              {!isCustom && isAdmin && actualAgentId && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate(`/admin/agente/${actualAgentId}`)}
                  title="Ver/editar system prompt (Admin)"
                  className="gap-1.5 text-xs text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <Settings2 className="h-4 w-4" />
                  System prompt
                </Button>
              )}
              <div className={`flex items-center gap-1 text-sm text-white/50 ${v2 ? "font-mono text-xs" : ""}`}>
                <Coins className="h-4 w-4 text-[hsl(38,92%,50%)]" />
                {isCustom ? `${CUSTOM_AGENT_INTERACTION_COST}` : agent.credit_cost} crédito/uso
              </div>
              {roomId && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label="Mais opções da conversa" className="text-white/60 hover:bg-white/10 hover:text-white">
                      <MoreVertical className="h-5 w-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="border-white/10 bg-[hsl(220,25%,10%)] text-white">
                    <DropdownMenuItem onClick={() => { setRenameValue(""); setShowRenameDialog(true); }} className="text-white/80 focus:bg-white/10 focus:text-white">
                      <Pencil className="mr-2 h-4 w-4" />
                      Renomear
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleExportPdf} className="text-white/80 focus:bg-white/10 focus:text-white">
                      <Download className="mr-2 h-4 w-4" />
                      Exportar PDF
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setShowDeleteDialog(true)} className="text-red-400 focus:bg-red-500/10 focus:text-red-400">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Excluir conversa
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-4">
            {displayMessages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                {v2 && <PkCurve draw className="mb-6 w-full max-w-md opacity-70" height={80} />}
                <div className={`flex h-16 w-16 items-center justify-center rounded-2xl mb-4 ${v2 ? "border border-[hsl(var(--dom-clinica))]/40 bg-[hsl(var(--dom-clinica))]/15" : isCustom ? "bg-[hsl(14,90%,58%)]/20" : "gradient-primary"}`}>
                  <AgentIcon className={`h-8 w-8 ${v2 ? "text-[hsl(var(--dom-clinica))]" : isCustom ? "text-[hsl(14,90%,58%)]" : "text-white"}`} />
                </div>
                <h3 className="text-lg font-display font-semibold text-white mb-2">{agent.name}</h3>
                <p className="text-sm text-white/40 max-w-md">{agent.description}</p>
                <p className="mt-4 text-xs text-white/30">
                  {hasFreeAccess
                    ? "Acesso ilimitado."
                    : `Cada interação custará ${isCustom ? CUSTOM_AGENT_INTERACTION_COST : agent.credit_cost} crédito(s).`}
                </p>
                <p className="mt-2 text-xs text-white/20">
                  💡 Dica: Salve inputs frequentes como templates usando o ícone de bookmark
                </p>
              </div>
            )}
            {displayMessages.map((msg) => {
              const contentRef = createRef<HTMLDivElement>();
              return (
                <div
                  key={msg.id}
                  id={`msg-${msg.id}`}
                  className={`flex gap-3 animate-fade-in ${msg.role === "user" ? "justify-end" : ""}`}
                >
                  {msg.role === "assistant" && (
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${v2 ? "bg-[hsl(var(--dom-clinica))]/15" : isCustom ? "bg-[hsl(14,90%,58%)]/20" : "gradient-primary"}`}>
                      <Bot className={`h-4 w-4 ${v2 ? "text-[hsl(var(--dom-clinica))]" : isCustom ? "text-[hsl(14,90%,58%)]" : "text-white"}`} />
                    </div>
                  )}
                  <div className={`relative group ${msg.role === "assistant" ? "max-w-[85%]" : ""}`}>
                    {msg.role === "assistant" && (
                      <MessageActions content={msg.content} agentName={agent?.name || "Agente"} messageRef={contentRef} messageId={msg.id} voiceId={(agent as any)?.voice_id} />
                    )}
                    <div
                      ref={msg.role === "assistant" ? contentRef : undefined}
                      className={`rounded-2xl px-4 py-3 text-sm ${
                        msg.role === "user"
                          ? `${v2 ? "bg-gradient-to-br from-[#2DD4BF] to-[#38BDF8] font-medium text-[#04141a]" : "gradient-primary text-white"} rounded-br-md whitespace-pre-wrap max-w-[75%] ml-auto`
                          : `${v2 ? "bg-[hsl(var(--pos-base))] text-white/90" : "bg-white/[0.05] text-white/80"} border border-white/10 rounded-bl-md max-w-none`
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <>
                          <ChatMessageContent content={msg.content} />
                          <OutputActions content={msg.content} />
                          <ResponseFeedback
                            messageId={msg.id}
                            agentId={rawAgentId || ""}
                            roomId={roomId}
                          />
                        </>
                      ) : (
                        msg.content
                      )}
                    </div>
                  </div>
                  {msg.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                      <User className="h-4 w-4 text-white/60" />
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Attached files & conversations preview */}
        {(attachedFiles.length > 0 || attachedConversations.length > 0) && (
          <div className="border-t border-white/10 bg-[hsl(220,25%,8%)]/60 px-4 py-2">
            <div className="mx-auto max-w-3xl flex gap-2 flex-wrap">
              {attachedFiles.map((file, i) => (
                <div
                  key={`file-${i}`}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70"
                >
                  <FileText className="h-3.5 w-3.5 text-[hsl(174,62%,47%)]" />
                  <span className="max-w-[120px] truncate">{file.name}</span>
                  <button onClick={() => removeFile(i)} className="text-white/40 hover:text-white/80">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {attachedConversations.map((conv, i) => (
                <div
                  key={`conv-${i}`}
                  className="flex items-center gap-2 rounded-lg border border-[hsl(174,62%,47%)]/20 bg-[hsl(174,62%,47%)]/10 px-3 py-1.5 text-xs text-white/70"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[hsl(174,62%,47%)]" />
                  <span className="max-w-[160px] truncate">{conv.title}</span>
                  <button onClick={() => setAttachedConversations(prev => prev.filter((_, idx) => idx !== i))} className="text-white/40 hover:text-white/80">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className={`border-t border-white/10 backdrop-blur-xl px-4 py-4 ${v2 ? "bg-[hsl(var(--pos-base))]/85" : "bg-[hsl(220,25%,8%)]/80"}`}>
          <div className="mx-auto max-w-3xl flex gap-3 items-end">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.gif,.webp,.rtf,.xml"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Popover open={attachMenuOpen} onOpenChange={setAttachMenuOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-white/40 hover:text-white hover:bg-white/10"
                >
                  <Paperclip className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-48 p-1 border-white/10 bg-[hsl(220,25%,10%)]">
                <button
                  onClick={() => { fileInputRef.current?.click(); setAttachMenuOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  Arquivos
                </button>
                <button
                  onClick={() => { setShowConversationPicker(true); setAttachMenuOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <MessageSquare className="h-4 w-4" />
                  Conversas
                </button>
                <button
                  onClick={() => { setShowAgentPicker(true); setAttachMenuOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Users className="h-4 w-4" />
                  Agente completo
                </button>
              </PopoverContent>
            </Popover>
            <InputTemplates
              agentId={rawAgentId || ""}
              currentInput={input}
              onSelectTemplate={(content) => setInput(content)}
            />
            <VoiceInput
              onTranscript={(t) => setInput((prev) => (prev ? prev + " " + t : t))}
              disabled={sendMutation.isPending}
            />
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Descreva sua solicitação..."
              className={`min-h-[52px] max-h-32 resize-none border-white/10 bg-white/[0.05] text-white placeholder:text-white/30 focus-visible:ring-white/20 ${v2 ? "rounded-2xl" : ""}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <Button
              onClick={handleSend}
              disabled={(!input.trim() && attachedFiles.length === 0 && attachedConversations.length === 0) || sendMutation.isPending}
              className={`shrink-0 gap-2 border-0 ${v2 ? "rounded-2xl bg-gradient-to-br from-[#2DD4BF] to-[#38BDF8] font-semibold text-[#04141a] hover:opacity-90" : "bg-[hsl(14,90%,58%)] text-white hover:bg-[hsl(14,90%,52%)]"}`}
            >
              {sendMutation.isPending ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Gerar
            </Button>
          </div>
        </div>
      </div>

      {v2 && (
        <ChatContextPanel
          messages={displayMessages}
          costPerUse={isCustom ? CUSTOM_AGENT_INTERACTION_COST : agent.credit_cost}
          balance={balance}
          unlimited={!!hasFreeAccess}
          onJump={(id) => document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
        />
      )}
    </div>

    {/* Conversation Picker */}
    <ConversationPicker
      open={showConversationPicker}
      onClose={() => setShowConversationPicker(false)}
      onSelect={(conv) => setAttachedConversations(prev => [...prev, conv])}
      excludeAgentId={actualAgentId}
    />

    {/* Agent Conversations Picker */}
    <AgentConversationsPicker
      open={showAgentPicker}
      onClose={() => setShowAgentPicker(false)}
      onSelect={(agents) => setAttachedConversations(prev => [...prev, ...agents])}
      excludeAgentId={actualAgentId}
    />

    {/* Clinical Validator — Pro+ only, only for clinical agents */}
    <ClinicalValidatorMount input={input} category={agent?.category} />
    <DoseCalculatorMount category={agent?.category} />
    </>
  );
}

function ClinicalValidatorMount({ input, category }: { input: string; category?: string }) {
  const { subscribed } = useSubscription();
  const { hasUnlimitedAccess } = useUnlimitedAccess();
  const enabled =
    category === "Prática Clínica e Farmácia" &&
    (subscribed || hasUnlimitedAccess || true); // habilitado para todos enquanto em beta
  return <ClinicalValidator text={input} enabled={enabled} />;
}

function DoseCalculatorMount({ category }: { category?: string }) {
  const enabled = category === "Prática Clínica e Farmácia";
  return <DoseCalculator enabled={enabled} />;
}
