import { describe, it, expect } from "vitest";
import {
  planTasks, pickNextTask, pickReadyTasks, budgetState, clampCap, maskPii, screenInput, buildTaskUserMessage,
  checkForm, formDisplay, isScheduleDue, monthStartIso, buildRevisionInstructions,
  measureScript, parseDurationLimitSeconds, parseDurationRange, durationNote, reviewRequestsAdjustments,
  extractOwnerQuestion, buildOwnerRules,
  selectMemoriesForContext, buildMemoryContext, isDuplicateMemory, buildMemoryExtractionPrompt, parseMemoryExtraction,
  MEMORY_CONTEXT_LIMIT, MEMORY_MAX_CHARS,
  countTextWords, parseWordRange, wordsNote, maskSecrets, canRetryTask, MAX_TASK_ATTEMPTS,
  type SquadTemplate, type TaskLite,
} from "../../supabase/functions/_shared/squadCore";
import { TEMPLATE_APOIO_DECISAO_CLINICA, TEMPLATE_AUTOMACAO_WHATSAPP, TEMPLATE_CONTEUDO_YOUTUBE, TEMPLATE_INFRA_LOCAL, TEMPLATE_LIVROS, TEMPLATE_PESQUISA_CLINICA, TEMPLATE_SECRETARIADO, TEMPLATE_VIBE_CODING, getTemplate, listTemplates } from "../../supabase/functions/_shared/squadTemplates";

describe("planTasks", () => {
  it("gera um pipeline sequencial a partir do template de Conteúdo", () => {
    const tasks = planTasks(TEMPLATE_CONTEUDO_YOUTUBE);
    expect(tasks).toHaveLength(7);
    expect(tasks[0].dependsOnPosition).toBeNull();
    // Caio (2) e Íris (3) rodam em paralelo, ambos depois do roteiro (1); o parecer (4) espera os dois.
    expect(tasks.map((t) => t.dependsOnPositions)).toEqual([[], [0], [1], [1], [2, 3], [4], [5]]);
    expect(tasks.filter((t) => t.deliverable?.final)).toHaveLength(1);
    expect(tasks[tasks.length - 1].deliverable?.final).toBe(true);
  });

  it("rejeita etapa com agente inexistente", () => {
    const bad: SquadTemplate = { ...TEMPLATE_CONTEUDO_YOUTUBE, steps: [{ agent: "fantasma", title: "x", instructions: "y" }] };
    expect(() => planTasks(bad)).toThrow(/fantasma/);
  });

  it("todo template registrado tem agentes e etapas consistentes", () => {
    const t = getTemplate("conteudo-youtube")!;
    expect(() => planTasks(t)).not.toThrow();
    expect(t.maxCapUsd).toBeGreaterThanOrEqual(t.defaultCapUsd);
    expect(getTemplate("nao-existe")).toBeNull();
  });
});

describe("pickNextTask", () => {
  const t = (position: number, status: TaskLite["status"]): TaskLite => ({
    id: `t${position}`, position, status, depends_on_position: position === 0 ? null : position - 1,
  });
  it("começa pela primeira tarefa pendente", () => {
    const r = pickNextTask([t(0, "pending"), t(1, "pending")]);
    expect(r).toEqual({ kind: "task", task: expect.objectContaining({ id: "t0" }) });
  });
  it("só libera a tarefa cuja dependência terminou", () => {
    const r = pickNextTask([t(0, "done"), t(1, "pending"), t(2, "pending")]);
    expect(r).toEqual({ kind: "task", task: expect.objectContaining({ id: "t1" }) });
  });
  it("não inicia outra enquanto uma está rodando", () => {
    expect(pickNextTask([t(0, "done"), t(1, "running"), t(2, "pending")]).kind).toBe("busy");
  });
  it("sinaliza falha e conclusão", () => {
    expect(pickNextTask([t(0, "done"), t(1, "failed")]).kind).toBe("failed");
    expect(pickNextTask([t(0, "done"), t(1, "done")]).kind).toBe("finished");
  });
});

describe("paralelismo", () => {
  const mk = (position: number, status: TaskLite["status"], deps: number[]): TaskLite => ({
    id: `t${position}`, position, status, depends_on_position: deps[0] ?? null, depends_on_positions: deps,
  });
  const graph = (st: TaskLite["status"][]) => [mk(0, st[0], []), mk(1, st[1], [0]), mk(2, st[2], [0]), mk(3, st[3], [1, 2])];

  it("libera as duas irmãs ao mesmo tempo quando a dependência comum termina", () => {
    const r = pickReadyTasks(graph(["done", "pending", "pending", "pending"]));
    expect(r.kind).toBe("tasks");
    expect(r.kind === "tasks" && r.tasks.map((t) => t.id)).toEqual(["t1", "t2"]);
  });
  it("uma irmã rodando não impede de iniciar a outra", () => {
    const r = pickReadyTasks(graph(["done", "running", "pending", "pending"]));
    expect(r.kind === "tasks" && r.tasks.map((t) => t.id)).toEqual(["t2"]);
  });
  it("a etapa seguinte só sai quando TODAS as irmãs terminaram", () => {
    expect(pickReadyTasks(graph(["done", "done", "running", "pending"])).kind).toBe("busy");
    const r = pickReadyTasks(graph(["done", "done", "done", "pending"]));
    expect(r.kind === "tasks" && r.tasks.map((t) => t.id)).toEqual(["t3"]);
  });
  it("falha em uma irmã sinaliza falha", () => {
    expect(pickReadyTasks(graph(["done", "failed", "running", "pending"])).kind).toBe("failed");
  });
  it("sem dependências múltiplas, vale a dependência única (tarefas antigas)", () => {
    const old: TaskLite[] = [
      { id: "a", position: 0, status: "done", depends_on_position: null },
      { id: "b", position: 1, status: "pending", depends_on_position: 0, depends_on_positions: [] },
    ];
    const r = pickReadyTasks(old);
    expect(r.kind === "tasks" && r.tasks[0].id).toBe("b");
  });
  it("os três templates têm grupos paralelos válidos e a revisora espera o grupo", () => {
    for (const slug of ["conteudo-youtube", "edtech-metodologias-ativas", "mentoria-academica"]) {
      const tasks = planTasks(getTemplate(slug)!);
      expect(tasks.some((t) => t.dependsOnPositions.length === 1 && tasks.some((o) => o !== t && o.dependsOnPositions[0] === t.dependsOnPositions[0])), slug).toBe(true);
      const review = tasks.find((t) => t.title === "Parecer de revisão")!;
      expect(review.dependsOnPositions.length, slug).toBeGreaterThanOrEqual(1);
      for (const t of tasks) for (const d of t.dependsOnPositions) expect(d, slug).toBeLessThan(t.position);
    }
    const m = planTasks(getTemplate("mentoria-academica")!);
    expect(m.map((t) => t.dependsOnPositions)).toEqual([[], [0], [0], [0], [1, 2, 3], [4], [4], [4], [5, 6, 7]]);
    const e = planTasks(getTemplate("edtech-metodologias-ativas")!);
    expect(e.map((t) => t.dependsOnPositions)).toEqual([[], [0], [1], [1], [2, 3], [4], [4], [4], [5, 6, 7]]);
    for (const t of [...m, ...e].filter((x) => x.title.startsWith("Ajustes"))) expect(t.checks?.onlyIfAdjusts, t.title).toBe(true);
  });
});

describe("teto de custo", () => {
  it("classifica ok, aviso (80%) e estourado", () => {
    expect(budgetState(1, 4)).toBe("ok");
    expect(budgetState(3.2, 4)).toBe("warn");
    expect(budgetState(4, 4)).toBe("exceeded");
    expect(budgetState(0, 0)).toBe("exceeded");
  });
  it("clampCap usa padrão para valor inválido e respeita o máximo", () => {
    const tpl = { defaultCapUsd: 4, maxCapUsd: 20 };
    expect(clampCap(undefined, tpl)).toBe(4);
    expect(clampCap("abc", tpl)).toBe(4);
    expect(clampCap(-3, tpl)).toBe(4);
    expect(clampCap(7.5, tpl)).toBe(7.5);
    expect(clampCap(999, tpl)).toBe(20);
  });
});

describe("filtro de dados pessoais", () => {
  it("mascara CPF, e-mail, telefone, nascimento e prontuário", () => {
    const { text, findings } = maskPii(
      "Paciente CPF 123.456.789-09, email joao@exemplo.com, tel (84) 99876-5432, nascimento: 12/03/1980, prontuário nº 4455.12",
    );
    expect(text).not.toMatch(/123\.456\.789-09/);
    expect(text).not.toMatch(/joao@exemplo\.com/);
    expect(text).not.toMatch(/99876-5432/);
    expect(text).not.toMatch(/12\/03\/1980/);
    expect(text).not.toMatch(/4455\.12/);
    expect(text).toMatch(/nascimento: \[data removida\]/);
    expect(findings.map((f) => f.type).sort()).toEqual(["cpf", "email", "nascimento", "prontuario", "telefone"]);
  });
  it("não altera texto sem identificadores nem mexe em números comuns", () => {
    const s = "Dose de 500 mg a cada 8 horas por 7 dias, creatinina 1,2 em 2024.";
    expect(maskPii(s)).toEqual({ text: s, findings: [] });
  });
  it("só filtra em squads de dados de saúde", () => {
    const s = "contato maria@x.com";
    expect(screenInput(s, "normal").text).toBe(s);
    expect(screenInput(s, "dados_pessoais").text).toBe(s);
    expect(screenInput(s, "dados_saude").text).not.toMatch(/maria@x\.com/);
  });
});

describe("buildTaskUserMessage", () => {
  it("inclui missão, formulário, trabalho anterior e a tarefa atual", () => {
    const msg = buildTaskUserMessage({
      briefing: "Vídeo sobre varfarina",
      formData: { publico: "Pacientes", vazio: "" },
      step: { title: "Roteiro", instructions: "Escreva." },
      previous: [{ agentName: "Helena", title: "Plano", output: "plano aqui" }],
    });
    expect(msg).toContain("Vídeo sobre varfarina");
    expect(msg).toContain("publico: Pacientes");
    expect(msg).not.toContain("vazio");
    expect(msg).toContain("Plano (por Helena)");
    expect(msg.trim().endsWith("Escreva.")).toBe(true);
  });
  it("corta saídas anteriores muito longas", () => {
    const msg = buildTaskUserMessage({
      briefing: "x", formData: {}, step: { title: "t", instructions: "i" },
      previous: [{ agentName: "A", title: "T", output: "a".repeat(50000) }],
    });
    expect(msg.length).toBeLessThan(35000);
    expect(msg).toContain("trecho cortado");
  });
});

describe("templates registrados", () => {
  it.each(listTemplates().map((t) => [t.slug, t] as const))("%s tem formulário, pipeline e entrega final consistentes", (_slug, t) => {
    expect(t.formFields.filter((f) => f.isBriefing)).toHaveLength(1);
    expect(t.formFields.find((f) => f.isBriefing)!.required).toBe(true);
    for (const f of t.formFields) if (f.type === "select") expect(f.options?.length).toBeGreaterThan(1);
    const tasks = planTasks(t);
    expect(tasks.filter((x) => x.deliverable?.final)).toHaveLength(1);
    expect(tasks[tasks.length - 1].deliverable?.final).toBe(true);
    expect(t.agents.some((a) => a.slug === "revisora")).toBe(true);
  });
  it("a Mentoria é contínua e os de missão não", () => {
    expect(getTemplate("mentoria-academica")!.kind).toBe("continuous");
    expect(getTemplate("conteudo-youtube")!.kind).toBe("mission");
  });
});

describe("checkForm / formDisplay", () => {
  const t = TEMPLATE_CONTEUDO_YOUTUBE;
  it("aponta campos obrigatórios que faltam", () => {
    const r = checkForm(t.formFields, { tema: "  ", publico: "Estudantes" });
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["Tema do vídeo", "Duração"]);
  });
  it("aceita formulário completo, descarta chaves desconhecidas e opções inválidas", () => {
    const r = checkForm(t.formFields, { tema: "Varfarina", publico: "Estudantes", duracao: "8 a 12 min", hack: "x" });
    expect(r.ok).toBe(true);
    expect(r.briefing).toBe("Varfarina");
    expect(r.clean).not.toHaveProperty("hack");
    const bad = checkForm(t.formFields, { tema: "x", publico: "Qualquer coisa", duracao: "8 a 12 min" });
    expect(bad.ok).toBe(false);
    expect(bad.missing).toEqual(["Público"]);
  });
  it("formDisplay usa rótulos e omite o campo-título e os vazios", () => {
    const d = formDisplay(t.formFields, { tema: "Varfarina", publico: "Estudantes", tom: "" });
    expect(d).toEqual({ "Público": "Estudantes" });
  });
});

describe("agendamento", () => {
  // Brasília = UTC-3. 10:00 UTC = 07:00 em Brasília. 2026-11-02 é segunda-feira.
  const mon7 = new Date("2026-11-02T10:05:00Z");
  it("dispara na hora e dia certos (horário de Brasília)", () => {
    expect(isScheduleDue({ frequency: "weekly", run_hour: 7, run_day_of_week: 1, last_run_at: null }, mon7)).toBe(true);
    expect(isScheduleDue({ frequency: "weekly", run_hour: 7, run_day_of_week: 2, last_run_at: null }, mon7)).toBe(false);
    expect(isScheduleDue({ frequency: "daily", run_hour: 8, run_day_of_week: null, last_run_at: null }, mon7)).toBe(false);
  });
  it("considera o dia local: 01:00 UTC de terça ainda é segunda à noite em Brasília", () => {
    const monNight = new Date("2026-11-03T01:30:00Z"); // 22:30 de segunda em Brasília
    expect(isScheduleDue({ frequency: "weekly", run_hour: 22, run_day_of_week: 1, last_run_at: null }, monNight)).toBe(true);
  });
  it("não repete dentro do intervalo mínimo", () => {
    const recent = new Date("2026-11-02T09:55:00Z").toISOString();
    expect(isScheduleDue({ frequency: "daily", run_hour: 7, run_day_of_week: null, last_run_at: recent }, mon7)).toBe(false);
    const lastWeek = new Date("2026-10-26T10:00:00Z").toISOString();
    expect(isScheduleDue({ frequency: "weekly", run_hour: 7, run_day_of_week: 1, last_run_at: lastWeek }, mon7)).toBe(true);
  });
  it("início do mês em Brasília", () => {
    expect(monthStartIso(new Date("2026-11-15T12:00:00Z"))).toBe("2026-11-01T03:00:00.000Z");
    // 01:00 UTC do dia 1 ainda é o último dia do mês anterior em Brasília
    expect(monthStartIso(new Date("2026-11-01T01:00:00Z"))).toBe("2026-10-01T03:00:00.000Z");
  });
});

describe("revisão pedida pelo dono", () => {
  it("inclui o pedido e a entrega anterior", () => {
    const s = buildRevisionInstructions("Deixe mais curto", "TEXTO ANTIGO");
    expect(s).toContain("Deixe mais curto");
    expect(s).toContain("TEXTO ANTIGO");
  });
});

describe("contexto na mensagem da tarefa", () => {
  it("coloca a memória do squad antes da missão", () => {
    const msg = buildTaskUserMessage({
      briefing: "Tema X", formData: {}, context: "Prefiro tom formal", step: { title: "t", instructions: "i" }, previous: [],
    });
    expect(msg.indexOf("Prefiro tom formal")).toBeGreaterThanOrEqual(0);
    expect(msg.indexOf("Prefiro tom formal")).toBeLessThan(msg.indexOf("Tema X"));
  });
});

describe("medição de duração do roteiro", () => {
  const roteiro = `Ganchos
(CENA: Estudante olhando para um prato de couve refogada que ganha uma aura vilã.) NARRADOR (Bia): Imagina essa cena: você, estudioso, lendo sobre coagulação, e de repente, sua couve refogada vira a vilã! Drama? Talvez.

(TEMPO: 10-25 segundos) (CENA: Animação com a varfarina (a clássica) bloqueando a vitamina K.) NARRADOR (Bia): A varfarina é a rival da vitamina K. Ela altera o INR.

[Afirmações que precisam de checagem em fonte:]
A varfarina atua inibindo a recuperação da vitamina K. Muitas outras palavras aqui que não são faladas no vídeo.`;

  it("conta só as falas do narrador, sem cenas nem a seção de afirmações", () => {
    const m = measureScript(roteiro);
    expect(m.precise).toBe(true);
    // fala 1: 19 palavras; fala 2: 12 palavras
    expect(m.words).toBe(31);
  });
  it("cai para contagem aproximada quando não há marcação de narrador", () => {
    const m = measureScript("um texto simples sem marcadores com dez palavras no total ok");
    expect(m.precise).toBe(false);
    expect(m.words).toBe(11);
  });
  it("converte palavras em segundos nos dois ritmos", () => {
    const m = measureScript("NARRADOR: " + Array(150).fill("palavra").join(" "));
    expect(m.secondsNormal).toBe(60);
    expect(m.secondsFast).toBe(53);
  });
  it("interpreta o limite de duração do formulário", () => {
    expect(parseDurationLimitSeconds("Short (até 60 s)")).toBe(60);
    expect(parseDurationLimitSeconds("8 a 12 min")).toBe(720);
    expect(parseDurationLimitSeconds("Aula longa (20 min ou mais)")).toBeNull();
    expect(parseDurationLimitSeconds(undefined)).toBeNull();
  });
  it("classifica dentro, no limite e acima", () => {
    const mk = (words: number) => measureScript("NARRADOR: " + Array(words).fill("p").join(" "));
    expect(durationNote(mk(120), 60, "R")).toContain("dentro do limite");
    expect(durationNote(mk(160), 60, "R")).toContain("NO LIMITE");
    expect(durationNote(mk(200), 60, "R")).toContain("ACIMA do limite");
  });
});

describe("parecer pede ajustes?", () => {
  it("reconhece o veredito de ajustes em variações de formatação", () => {
    expect(reviewRequestsAdjustments("VEREDITO: AJUSTES NECESSÁRIOS\n1. ...")).toBe(true);
    expect(reviewRequestsAdjustments("**VEREDITO: AJUSTES NECESSÁRIOS**")).toBe(true);
    expect(reviewRequestsAdjustments("Veredito: **Ajustes** necessários")).toBe(true);
    expect(reviewRequestsAdjustments("VEREDITO: APROVADO")).toBe(false);
    expect(reviewRequestsAdjustments("")).toBe(false);
  });
});

describe("time e medições na mensagem da tarefa", () => {
  it("inclui a lista do time e as medições antes da tarefa", () => {
    const msg = buildTaskUserMessage({
      briefing: "x", formData: {}, step: { title: "t", instructions: "i" }, previous: [],
      team: [{ name: "Bia", role: "Roteirista" }], notes: ["Roteiro: 100 palavras"],
    });
    expect(msg).toContain("ÚNICAS pessoas");
    expect(msg).toContain("- Bia: Roteirista");
    expect(msg.indexOf("Roteiro: 100 palavras")).toBeLessThan(msg.indexOf("Sua tarefa agora"));
  });
});

describe("template de Conteúdo: verificações", () => {
  const tasks = planTasks(TEMPLATE_CONTEUDO_YOUTUBE);
  it("a revisora e a diretora recebem a medição de duração", () => {
    const review = tasks.find((t) => t.title === "Parecer de revisão")!;
    const final = tasks.find((t) => t.deliverable?.final)!;
    expect(review.checks?.measureDuration?.formKey).toBe("duracao");
    expect(final.checks?.measureDuration?.sourceTitles).toContain("Ajustes do roteiro");
  });
  it("a etapa de ajustes é condicional, vem depois do parecer e antes da entrega final", () => {
    const iReview = tasks.findIndex((t) => t.title === "Parecer de revisão");
    const iFix = tasks.findIndex((t) => t.title === "Ajustes do roteiro");
    const iFinal = tasks.findIndex((t) => t.deliverable?.final);
    expect(tasks[iFix].checks?.onlyIfAdjusts).toBe(true);
    expect(tasks[iFix].agentSlug).toBe("roteirista");
    expect(iReview).toBeLessThan(iFix);
    expect(iFix).toBeLessThan(iFinal);
  });
  it("todo prompt de agente proíbe inventar colegas", () => {
    for (const a of TEMPLATE_CONTEUDO_YOUTUBE.agents) expect(a.systemPrompt).toContain("Seu time");
  });
});

describe("contexto entre agentes não corta roteiro longo", () => {
  it("mantém inteiro um roteiro de ~12 mil caracteres", () => {
    const longo = "palavra ".repeat(1500);
    const msg = buildTaskUserMessage({
      briefing: "x", formData: {}, step: { title: "t", instructions: "i" },
      previous: [{ agentName: "Bia", title: "Roteiro", output: longo }],
    });
    expect(msg).not.toContain("trecho cortado");
    expect(msg.split("palavra").length - 1).toBe(1500);
  });
});

describe("faixa de duração e roteiro curto demais", () => {
  it("interpreta mínimo e máximo", () => {
    expect(parseDurationRange("8 a 12 min")).toEqual({ min: 480, max: 720 });
    expect(parseDurationRange("Short (até 60 s)")).toEqual({ min: null, max: 60 });
    expect(parseDurationRange("Aula longa (20 min ou mais)")).toBeNull();
  });
  it("avisa quando o roteiro está muito abaixo do mínimo (provável corte)", () => {
    const curto = measureScript("NARRADOR: " + Array(159).fill("p").join(" "));
    expect(durationNote(curto, { min: 480, max: 720 }, "Ajustes do roteiro")).toContain("ABAIXO do mínimo");
  });
  it("aceita roteiro dentro da faixa de 8 a 12 min", () => {
    const ok = measureScript("NARRADOR: " + Array(1500).fill("p").join(" "));
    expect(durationNote(ok, { min: 480, max: 720 }, "R")).toContain("dentro do limite");
  });
  it("sem NARRADOR, usa as falas entre aspas e ignora o resto", () => {
    const t = [
      '(BIA, sorrindo) "Você toma anticoagulante e morre de medo de comer um brócolis ou uma couve? Calma!" (Sugestão Caio: animação leve)',
      '(BIA) "Seja bem-vindo(a)! Anticoagulantes são medicamentos essenciais para muitas pessoas hoje."',
      '(BIA) "Vamos começar com a varfarina, um dos anticoagulantes mais conhecidos e antigos que existem."',
    ].join("\n\n");
    const m = measureScript(t);
    expect(m.precise).toBe(false);
    expect(m.words).toBeGreaterThan(30);
    expect(m.words).toBeLessThan(45);
  });
  it("a fala termina antes de uma sugestão do diretor de arte", () => {
    const t = "NARRADOR: Olá pessoal, hoje vamos falar de anticoagulantes. (Sugestão Caio: animação com uma balança e muitas outras palavras que não são faladas)";
    expect(measureScript(t).words).toBe(7);
  });
});

describe("perguntas ao dono", () => {
  const bloco = `[[PERGUNTA_AO_DONO]]
Pergunta: O material diz para manter a vitamina K constante e também para evitar vegetais verdes. Qual vale?
Opções: Manter constante, sem eliminar | Evitar vegetais verdes | Deixar a decisão para o médico
Por quê: Muda a mensagem principal do vídeo.
[[/PERGUNTA_AO_DONO]]`;

  it("extrai pergunta, opções e motivo", () => {
    const q = extractOwnerQuestion(bloco)!;
    expect(q.question).toContain("Qual vale?");
    expect(q.options).toEqual(["Manter constante, sem eliminar", "Evitar vegetais verdes", "Deixar a decisão para o médico"]);
    expect(q.why).toContain("mensagem principal");
    expect(q.cleaned).toBe("");
  });
  it("aceita bloco sem fechamento, opções em lista e sem rótulo de pergunta", () => {
    const q = extractOwnerQuestion("[[PERGUNTA_AO_DONO]]\nQual público devo considerar?\nOpções:\n- Pacientes\n- Estudantes");
    expect(q!.question).toBe("Qual público devo considerar?");
    expect(q!.options).toEqual(["Pacientes", "Estudantes"]);
  });
  it("devolve o texto restante quando a pergunta vem junto de conteúdo", () => {
    const q = extractOwnerQuestion("Segue o plano.\n\n" + bloco)!;
    expect(q.cleaned).toBe("Segue o plano.");
  });
  it("não vê pergunta onde não há bloco", () => {
    expect(extractOwnerQuestion("Plano normal sem dúvidas.")).toBeNull();
    expect(extractOwnerQuestion("[[PERGUNTA_AO_DONO]]\n\n[[/PERGUNTA_AO_DONO]]")).toBeNull();
  });
  it("limita a 4 opções", () => {
    const q = extractOwnerQuestion("[[PERGUNTA_AO_DONO]]\nPergunta: x?\nOpções: a | b | c | d | e | f\n[[/PERGUNTA_AO_DONO]]")!;
    expect(q.options).toHaveLength(4);
  });
  it("as regras mudam conforme possa ou não perguntar, e trazem as respostas anteriores", () => {
    const pode = buildOwnerRules({ canAsk: true, remaining: 2, qa: [] });
    expect(pode).toContain("PERGUNTA_AO_DONO");
    expect(pode).toContain("até 2 pergunta");
    const nao = buildOwnerRules({ canAsk: false, remaining: 0, qa: [{ question: "Q1?", answer: "Manter constante" }] });
    expect(nao).toContain("Não faça perguntas");
    expect(nao).toContain("Resposta do dono: Manter constante");
  });
  it("a mensagem da tarefa inclui as regras de perguntas antes da tarefa", () => {
    const msg = buildTaskUserMessage({
      briefing: "x", formData: {}, step: { title: "Plano", instructions: "i" }, previous: [],
      owner: { canAsk: true, remaining: 2, qa: [] },
    });
    expect(msg.indexOf("Perguntas ao dono")).toBeLessThan(msg.indexOf("Sua tarefa agora"));
  });
  it("todos os planos dos templates orientam a perguntar em caso de contradição", () => {
    for (const t of listTemplates()) {
      const plan = planTasks(t)[0];
      expect(plan.instructions, t.slug).toContain("pergunte ao dono");
    }
  });
});

describe("memória compartilhada", () => {
  const mem = (content: string, over: Record<string, unknown> = {}) => ({ kind: "preference" as const, content, status: "active" as const, created_at: "2026-11-01T00:00:00Z", ...over });

  it("só entram memórias ativas, fixadas primeiro e depois as mais recentes, até o limite", () => {
    const items = [
      mem("antiga", { created_at: "2026-10-01T00:00:00Z" }),
      mem("recente", { created_at: "2026-11-05T00:00:00Z" }),
      mem("fixada velha", { pinned: true, created_at: "2026-09-01T00:00:00Z" }),
      mem("sugerida", { status: "suggested" }),
      mem("arquivada", { status: "archived" }),
    ];
    expect(selectMemoriesForContext(items).map((m) => m.content)).toEqual(["fixada velha", "recente", "antiga"]);
    const many = Array.from({ length: 30 }, (_, i) => mem(`item ${i}`, { created_at: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z` }));
    expect(selectMemoriesForContext(many)).toHaveLength(MEMORY_CONTEXT_LIMIT);
  });

  it("o contexto junta notas livres e itens agrupados por tipo, com a regra de que não sobrepõem o material", () => {
    const ctx = buildMemoryContext("Tom didático.", [mem("Fechamento curto"), mem("Não usar exclamação no título", { kind: "correction" })]);
    expect(ctx).toContain("## Notas do dono\nTom didático.");
    expect(ctx).toContain("### Preferências\n- Fechamento curto");
    expect(ctx).toContain("### Correções recorrentes (evitar)\n- Não usar exclamação no título");
    expect(ctx).toContain("Não sobrepõem o material de apoio");
    expect(buildMemoryContext("", [])).toBe("");
    expect(buildMemoryContext("  ", [mem("x", { status: "suggested" })])).toBe("");
  });

  it("detecta duplicatas ignorando acento, caixa e pontuação, e um item contido no outro", () => {
    const ex = [{ content: "Fechamento com no máximo 4 frases." }];
    expect(isDuplicateMemory("fechamento com no maximo 4 frases", ex)).toBe(true);
    expect(isDuplicateMemory("Fechamento com no máximo 4 frases e convite para comentar", ex)).toBe(true);
    expect(isDuplicateMemory("Títulos sem ponto de exclamação", ex)).toBe(false);
  });

  it("o prompt de extração exclui o que vale só para o tema e proíbe dados pessoais e clínica", () => {
    const p = buildMemoryExtractionPrompt({ source: "changes", ownerText: "Encurte o fechamento.", about: "Pacote final", existing: [{ content: "Tom didático" }] });
    expect(p.system).toContain("MISSÕES FUTURAS");
    expect(p.system).toContain("sem nomes de pessoas reais");
    expect(p.system).toContain("Nunca registre orientações clínicas como fato");
    expect(p.user).toContain("Encurte o fechamento.");
    expect(p.user).toContain("- Tom didático");
  });

  it("lê a resposta do modelo com cercas de código, valida tipo, mascara dados pessoais e limita a 3", () => {
    const out = parseMemoryExtraction(
      "```json\n" + JSON.stringify([
        { kind: "preference", content: "Fechamento com no máximo 4 frases" },
        { kind: "inventado", content: "Escrever sempre em tópicos curtos" },
        { kind: "fact", content: "Contato do dono: ana@exemplo.com para dúvidas" },
        { kind: "decision", content: "Tom acolhedor e sem jargão" },
        { kind: "decision", content: "Quinto item que deve ser cortado pelo limite" },
        { kind: "fact", content: "curto" },
      ]) + "\n```",
    );
    expect(out).toHaveLength(3);
    expect(out[1].kind).toBe("preference");
    expect(out[2].content).not.toContain("ana@exemplo.com");
    expect(out.every((m) => m.content.length <= MEMORY_MAX_CHARS)).toBe(true);
  });

  it("devolve vazio para resposta sem array, JSON inválido, itens repetidos ou 'nada'", () => {
    expect(parseMemoryExtraction("Nada a registrar.")).toEqual([]);
    expect(parseMemoryExtraction("[{quebrado")).toEqual([]);
    expect(parseMemoryExtraction("[]")).toEqual([]);
    expect(parseMemoryExtraction('[{"kind":"preference","content":"Tom didático e direto"}]', [{ content: "tom didatico e direto" }])).toEqual([]);
  });
});

describe("medição de palavras", () => {
  it("conta palavras ignorando símbolos soltos, marcas de título e blocos de código", () => {
    expect(countTextWords("# Título do capítulo\n\nUma frase com sete palavras aqui. --- ***")).toBe(9);
    expect(countTextWords("antes ```js\nconst a = 1;\n``` depois")).toBe(2);
    expect(countTextWords("")).toBe(0);
  });
  it("lê faixas com milhar em ponto e 'ou mais'", () => {
    expect(parseWordRange("Médio (2.500 a 3.500 palavras)")).toEqual({ min: 2500, max: 3500 });
    expect(parseWordRange("Curto (1.000 a 1.500 palavras)")).toEqual({ min: 1000, max: 1500 });
    expect(parseWordRange("Longo (5.000 palavras ou mais)")).toEqual({ min: 5000, max: Infinity });
    expect(parseWordRange("800 a 1200")).toEqual({ min: 800, max: 1200 });
    expect(parseWordRange("sem número")).toBeNull();
    expect(parseWordRange(undefined)).toBeNull();
  });
  it("classifica dentro, um pouco fora e muito fora da faixa", () => {
    const r = { min: 1000, max: 1500 };
    expect(wordsNote(1200, r, "Capítulo")).toContain("dentro da faixa");
    expect(wordsNote(950, r, "Capítulo")).toContain("um pouco abaixo");
    expect(wordsNote(600, r, "Capítulo")).toContain("ABAIXO da faixa");
    expect(wordsNote(1550, r, "Capítulo")).toContain("um pouco acima");
    expect(wordsNote(2000, r, "Capítulo")).toContain("ACIMA da faixa");
    expect(wordsNote(6000, { min: 5000, max: Infinity }, "Capítulo")).toContain("5000 ou mais");
  });
});

describe("template de Livros", () => {
  const tasks = planTasks(TEMPLATE_LIVROS);
  it("capa e lançamento rodam em paralelo com a bíblia como base; a Nina espera o grupo; os ajustes são paralelos", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Plano do livro", "Bíblia do livro", "Capítulo", "Capa e identidade visual", "Nicho, sinopse e lançamento",
      "Parecer de revisão", "Ajustes do capítulo", "Ajustes da capa", "Ajustes do lançamento", "Entrega final",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [1], [1], [1], [2, 3, 4], [5], [5], [5], [6, 7, 8]]);
  });
  it("o parecer e a entrega final medem a extensão do capítulo", () => {
    expect(tasks[5].checks?.measureWords).toEqual({ sourceTitles: ["Capítulo"], formKey: "extensao" });
    expect(tasks[6].checks?.onlyIfAdjusts).toBe(true);
    expect(tasks[9].checks?.measureWords?.sourceTitles).toEqual(["Ajustes do capítulo", "Capítulo"]);
    const field = TEMPLATE_LIVROS.formFields.find((f) => f.key === "extensao")!;
    for (const o of field.options!) expect(parseWordRange(o), o).not.toBeNull();
  });
  it("a bíblia segue como contexto nas missões seguintes e é uma entrega que existe", () => {
    const cd = TEMPLATE_LIVROS.carryDeliverable!;
    expect(tasks.some((x) => x.deliverable?.title === cd.title)).toBe(true);
  });
  it("é squad de missão sem dados pessoais, no ambiente da editora", () => {
    expect(TEMPLATE_LIVROS.kind).toBe("mission");
    expect(TEMPLATE_LIVROS.sensitivity).toBe("normal");
    expect(TEMPLATE_LIVROS.environment).toBe("editora");
    expect(getTemplate("livros")).toBe(TEMPLATE_LIVROS);
  });
  it("a Nina do template confere a bíblia, e a Helena não fala como se fosse de vídeo", () => {
    const nina = TEMPLATE_LIVROS.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("bíblia do livro");
    const helena = TEMPLATE_LIVROS.agents.find((a) => a.slug === "diretora")!;
    expect(helena.systemPrompt).not.toContain("YouTube");
  });
});

describe("dados pessoais comuns (Secretariado e Mentoria)", () => {
  const s = "Falar com Ana Souza (ana@exemplo.com), CPF 123.456.789-09, tel (84) 99999-1234, prontuário nº 45678.";
  it("mascara CPF, telefone e prontuário, mas mantém nomes e e-mails", () => {
    const r = screenInput(s, "dados_pessoais");
    expect(r.text).toContain("Ana Souza");
    expect(r.text).toContain("ana@exemplo.com");
    expect(r.text).not.toContain("123.456.789-09");
    expect(r.text).not.toContain("99999-1234");
    expect(r.text).not.toContain("45678");
    expect(r.findings.map((f) => f.type).sort()).toEqual(["cpf", "prontuario", "telefone"]);
  });
  it("dados de saúde mascaram tudo, incluindo e-mail; squads normais não mascaram nada", () => {
    expect(screenInput(s, "dados_saude").text).not.toContain("ana@exemplo.com");
    expect(screenInput(s, "normal").text).toBe(s);
  });
  it("maskPii com lista de tipos só aplica as regras pedidas", () => {
    expect(maskPii(s, ["email"]).text).not.toContain("ana@exemplo.com");
    expect(maskPii(s, ["email"]).text).toContain("123.456.789-09");
  });
});

describe("template de Secretariado", () => {
  const tasks = planTasks(TEMPLATE_SECRETARIADO);
  it("é contínuo, de dados pessoais comuns, no escritório executivo", () => {
    expect(TEMPLATE_SECRETARIADO.kind).toBe("continuous");
    expect(TEMPLATE_SECRETARIADO.sensitivity).toBe("dados_pessoais");
    expect(TEMPLATE_SECRETARIADO.environment).toBe("escritorio-executivo");
    expect(getTemplate("secretariado")).toBe(TEMPLATE_SECRETARIADO);
  });
  it("triagem, ata e tendências rodam juntas depois do plano; a Nina espera as três; os ajustes são paralelos", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Plano do dia", "Triagem de correspondência", "Atas e pendências", "Resumo de tendências", "Parecer de revisão",
      "Ajustes da triagem", "Ajustes da ata", "Ajustes das tendências", "Resumo do dia",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [0], [0], [1, 2, 3], [4], [4], [4], [5, 6, 7]]);
    expect(tasks.filter((x) => x.title.startsWith("Ajustes")).every((x) => x.checks?.onlyIfAdjusts)).toBe(true);
  });
  it("o squad nunca envia: os agentes e a revisora tratam tudo como rascunho", () => {
    const teo = TEMPLATE_SECRETARIADO.agents.find((a) => a.slug === "correspondencia")!;
    expect(teo.systemPrompt).toContain("RASCUNHO, não enviado");
    expect(teo.systemPrompt).toContain("NUNCA envia");
    const nina = TEMPLATE_SECRETARIADO.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("afirma ter sido enviado");
    expect(tasks[8].instructions).toContain("nunca diz que algo foi enviado");
  });
  it("o resumo do dia deixa contexto para a próxima execução e o plano considera pendências herdadas", () => {
    expect(tasks[8].instructions).toContain("contexto para a próxima execução");
    expect(tasks[0].instructions).toContain("pendências herdadas");
  });
  it("os campos de e-mail, reunião e temas são opcionais e só o foco é obrigatório", () => {
    const req = TEMPLATE_SECRETARIADO.formFields.filter((f) => f.required).map((f) => f.key);
    expect(req).toEqual(["foco"]);
  });
});

describe("filtro de segredos", () => {
  const fake = {
    openai: "sk-proj-" + "a1B2c3D4e5F6g7H8i9J0",
    supabase: "sbp_" + "0123456789abcdef0123456789abcdef01234567",
    github: "ghp_" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8",
    aws: "AKIA" + "ABCDEFGHIJKLMNOP",
    jwt: "eyJhbGciOiJIUzI1NiJ9" + "." + "eyJzdWIiOiIxMjM0NTY3ODkwIn0" + "." + "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV",
  };
  it("mascara chaves conhecidas e nunca repete o segredo nos achados", () => {
    const src = [fake.openai, fake.supabase, fake.github, fake.aws, fake.jwt].join(" | ");
    const r = maskSecrets(src);
    for (const v of Object.values(fake)) expect(r.text).not.toContain(v);
    expect(r.text.match(/\[SEGREDO REMOVIDO/g)).toHaveLength(5);
    expect(JSON.stringify(r.findings)).not.toContain("sk-proj");
    expect(r.findings.map((f) => f.type)).toEqual(expect.arrayContaining(["token Supabase", "token JWT", "chave AWS", "token GitHub", "chave de API (sk-)"]));
  });
  it("mascara o valor de atribuições, mantendo o nome da variável", () => {
    const r = maskSecrets('const config = { apiKey: "abcd1234efgh5678", password: "minhaSenhaForte1" };\nDATABASE_SECRET=zzzz9999yyyy');
    expect(r.text).toContain("apiKey: \"[SEGREDO REMOVIDO]");
    expect(r.text).toContain("password: \"[SEGREDO REMOVIDO]");
    expect(r.text).toContain("DATABASE_SECRET=[SEGREDO REMOVIDO]");
    expect(r.text).not.toContain("abcd1234efgh5678");
  });
  it("não mascara referências a variáveis de ambiente nem placeholders", () => {
    const code = 'const key = process.env.SUPABASE_KEY;\napi_key = os.environ["API_KEY"]\nTOKEN=your-token-here\nSECRET=<coloque-aqui>\nconst token = import.meta.env.VITE_TOKEN';
    const r = maskSecrets(code);
    expect(r.text).toBe(code);
    expect(r.findings).toEqual([]);
  });
  it("remove blocos de chave privada inteiros", () => {
    const pk = "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA1234\nabcdEFGH\n-----END RSA PRIVATE KEY-----";
    const r = maskSecrets("antes\n" + pk + "\ndepois");
    expect(r.text).toBe("antes\n[SEGREDO REMOVIDO: chave privada]\ndepois");
  });
  it("texto comum e código sem segredo passam intactos", () => {
    const s = "Crie uma tela de login com e-mail e senha usando Supabase Auth. A senha tem 8 caracteres.";
    expect(maskSecrets(s).text).toBe(s);
  });
});

describe("template de Vibe Coding", () => {
  const tasks = planTasks(TEMPLATE_VIBE_CODING);
  it("é missão de código sem dados pessoais, com filtro de segredos, no loft de startup", () => {
    expect(TEMPLATE_VIBE_CODING.kind).toBe("mission");
    expect(TEMPLATE_VIBE_CODING.sensitivity).toBe("normal");
    expect(TEMPLATE_VIBE_CODING.maskSecrets).toBe(true);
    expect(TEMPLATE_VIBE_CODING.environment).toBe("loft-startup");
    expect(getTemplate("vibe-coding")).toBe(TEMPLATE_VIBE_CODING);
  });
  it("deploy e testes rodam juntos depois do código; a Nina espera os dois; os ajustes são paralelos", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Plano técnico", "Arquitetura e código", "Plano de deploy e scripts", "Testes e segurança", "Parecer de revisão",
      "Ajustes do código", "Ajustes do deploy", "Ajustes dos testes", "Entrega final",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [1], [1], [2, 3], [4], [4], [4], [5, 6, 7]]);
  });
  it("nenhum agente executa nada: todos os prompts proíbem executar e pedem NÃO EXECUTADO", () => {
    for (const a of TEMPLATE_VIBE_CODING.agents) {
      expect(a.systemPrompt, a.name).toContain("NÃO executa nada");
      expect(a.systemPrompt, a.name).toContain("NÃO EXECUTADO");
      expect(a.systemPrompt, a.name).toContain("Nunca peça nem escreva chaves");
    }
    const rafa = TEMPLATE_VIBE_CODING.agents.find((a) => a.slug === "devops")!;
    expect(rafa.systemPrompt).toContain("NUNCA executa nada");
    expect(tasks[8].instructions).toContain("NADA DO QUE ESTÁ AQUI FOI EXECUTADO");
  });
  it("o deploy passa por ambiente de teste e rollback, e a revisora confere isso", () => {
    expect(tasks[2].instructions).toContain("ambiente de TESTE");
    expect(tasks[2].instructions).toContain("rollback");
    const nina = TEMPLATE_VIBE_CODING.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("executado, testado, compilado ou publicado");
  });
  it("só os campos essenciais são obrigatórios", () => {
    expect(TEMPLATE_VIBE_CODING.formFields.filter((f) => f.required).map((f) => f.key)).toEqual(["projeto", "tipo", "stack", "alvo", "requisitos"]);
  });
});

describe("template de Pesquisa Clínica", () => {
  const T = TEMPLATE_PESQUISA_CLINICA;
  const tasks = planTasks(T);
  it("é missão com dados de saúde anonimizados, no laboratório", () => {
    expect(T.kind).toBe("mission");
    expect(T.sensitivity).toBe("dados_saude");
    expect(T.environment).toBe("laboratorio-pesquisa");
    expect(getTemplate("pesquisa-clinica")).toBe(T);
  });
  it("literatura, metodologia e ética rodam juntas; o protocolo espera as três; ajustes em paralelo e o protocolo ajustado por último", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Plano da pesquisa", "Literatura e estratégia de busca", "Desenho metodológico", "Checklist ético e regulatório", "Protocolo de pesquisa",
      "Parecer de revisão", "Ajustes da literatura", "Ajustes da metodologia", "Ajustes da ética", "Ajustes do protocolo", "Entrega final",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [0], [0], [1, 2, 3], [4], [5], [5], [5], [6, 7, 8], [9]]);
  });
  it("todos os agentes só citam o que o dono colou e nunca aprovam nem submetem nada", () => {
    for (const a of T.agents) {
      expect(a.systemPrompt, a.name).toContain("NÃO VERIFICADO");
      expect(a.systemPrompt, a.name).toContain("Nunca invente referência");
      expect(a.systemPrompt, a.name).toContain("Você não aprova, não submete e não registra nada");
    }
    expect(tasks[10].instructions).toContain("RASCUNHO DE APOIO");
  });
  it("a Nina confere referências inventadas, aprovação indevida e coerência com o protocolo", () => {
    const nina = T.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("aparece no material colado");
    expect(nina.systemPrompt).toContain("aprovação, isenção ou dispensa");
    expect(nina.systemPrompt).toContain("bate com o desenho e a ética");
  });
  it("sem literatura colada a Lia entrega só a estratégia e não sintetiza", () => {
    expect(tasks[1].instructions).toContain("Sem literatura fornecida");
    expect(T.formFields.find((f) => f.key === "literatura")!.required).toBeFalsy();
  });
  it("o protocolo ajustado só roda se o parecer pediu ajustes e alinha com as versões ajustadas", () => {
    const adj = T.steps.find((s) => s.title === "Ajustes do protocolo")!;
    expect(adj.checks?.onlyIfAdjusts).toBe(true);
    expect(adj.instructions).toContain("coerente");
  });
  it("só os campos essenciais são obrigatórios", () => {
    expect(T.formFields.filter((f) => f.required).map((f) => f.key)).toEqual(["pergunta", "tipo", "populacao", "objetivos"]);
  });
  it("dados de saúde: filtro mascara e-mail, CPF e telefone antes do envio ao modelo", () => {
    const r = screenInput("Coorte. Maria, CPF 123.456.789-09, tel (11) 91234-5678, maria@exemplo.com", "dados_saude");
    expect(r.text).not.toContain("123.456.789-09");
    expect(r.text).not.toContain("maria@exemplo.com");
  });
});

describe("template de Automação e WhatsApp", () => {
  const T = TEMPLATE_AUTOMACAO_WHATSAPP;
  const tasks = planTasks(T);
  it("é contínuo, com dados pessoais comuns, na central de atendimento", () => {
    expect(T.kind).toBe("continuous");
    expect(T.sensitivity).toBe("dados_pessoais");
    expect(T.environment).toBe("central-atendimento");
    expect(getTemplate("automacao-whatsapp")).toBe(T);
  });
  it("mensagens e regras rodam juntas depois do fluxo; os testes esperam os dois; ajustes em paralelo e os testes ajustados por último", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Plano do atendimento", "Fluxo da conversa", "Mensagens do fluxo", "Regras e integrações", "Cenários de teste",
      "Parecer de revisão", "Ajustes do fluxo", "Ajustes das mensagens", "Ajustes das regras", "Ajustes dos testes", "Pacote de atendimento",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [1], [1], [2, 3], [4], [5], [5], [5], [6, 7, 8], [9]]);
  });
  it("nenhum agente envia, integra ou testa: todos exigem NÃO EXECUTADO, revisão humana em mensagem clínica e saída para humano", () => {
    for (const a of T.agents) {
      expect(a.systemPrompt, a.name).toContain("NÃO envia mensagens");
      expect(a.systemPrompt, a.name).toContain("NÃO EXECUTADO");
      expect(a.systemPrompt, a.name).toContain("[REVISÃO HUMANA OBRIGATÓRIA]");
      expect(a.systemPrompt, a.name).toContain("saída para um humano");
      expect(a.systemPrompt, a.name).toContain("[CONFERIR política vigente]");
    }
    expect(tasks[10].instructions).toContain("NADA FOI ENVIADO, CONECTADO OU TESTADO");
  });
  it("a Nina confere saída para humano, urgência, mensagem clínica, opt-out e coerência com o fluxo", () => {
    const nina = T.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("saída para humano");
    expect(nina.systemPrompt).toContain("caminho para urgência");
    expect(nina.systemPrompt).toContain("opt-out");
    expect(nina.systemPrompt).toContain("batem com o fluxo");
  });
  it("o plano pergunta ao dono quando o pedido manda o robô orientar conduta clínica", () => {
    expect(tasks[0].instructions).toContain("oriente dose ou conduta clínica");
  });
  it("os testes ajustados só rodam se o parecer pediu ajustes e alinham com as versões ajustadas", () => {
    const adj = T.steps.find((s) => s.title === "Ajustes dos testes")!;
    expect(adj.checks?.onlyIfAdjusts).toBe(true);
    expect(adj.instructions).toContain("coerentes");
  });
  it("só os campos essenciais são obrigatórios", () => {
    expect(T.formFields.filter((f) => f.required).map((f) => f.key)).toEqual(["foco", "tipo", "negocio"]);
  });
  it("telefone e CPF colados são mascarados, nomes ficam", () => {
    const r = screenInput("Maria pediu retorno no 11 91234-5678, CPF 123.456.789-09", "dados_pessoais");
    expect(r.text).not.toContain("91234-5678");
    expect(r.text).not.toContain("123.456.789-09");
    expect(r.text).toContain("Maria");
  });
});

describe("template de Infraestrutura e Servidores Locais", () => {
  const T = TEMPLATE_INFRA_LOCAL;
  const tasks = planTasks(T);
  it("é missão sem dados pessoais, com filtro de segredos, na sala de servidores", () => {
    expect(T.kind).toBe("mission");
    expect(T.sensitivity).toBe("normal");
    expect(T.maskSecrets).toBe(true);
    expect(T.environment).toBe("sala-servidores");
    expect(getTemplate("infra-local")).toBe(T);
  });
  it("rede e backup rodam juntos depois do servidor; a Nina espera os dois; os ajustes são paralelos", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Plano de infraestrutura", "Arquitetura do servidor", "Rede e segurança", "Backup e recuperação", "Parecer de revisão",
      "Ajustes do servidor", "Ajustes da rede", "Ajustes do backup", "Entrega final",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [1], [1], [2, 3], [4], [4], [4], [5, 6, 7]]);
  });
  it("nenhum agente executa nada, todos exigem NÃO EXECUTADO, aviso de destrutivo e proíbem segredo real", () => {
    for (const a of T.agents) {
      expect(a.systemPrompt, a.name).toContain("NÃO executa nada");
      expect(a.systemPrompt, a.name).toContain("NÃO EXECUTADO");
      expect(a.systemPrompt, a.name).toContain("DESTRUTIVO: confirme antes");
      expect(a.systemPrompt, a.name).toContain("Nunca peça nem escreva senhas");
    }
    expect(tasks[8].instructions).toContain("NADA DO QUE ESTÁ AQUI FOI EXECUTADO");
  });
  it("firewall exige jeito de recuperar o acesso e o backup exige teste de restauração e cópia fora do local", () => {
    expect(tasks[2].instructions).toContain("recuperar o acesso");
    expect(tasks[3].instructions).toContain("RESTAURAÇÃO");
    expect(tasks[3].instructions).toContain("fora do local");
    const nina = T.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("teste de restauração");
    expect(nina.systemPrompt).toContain("exposto à internet sem autenticação");
  });
  it("o plano pergunta ao dono quando o pedido expõe serviço sem proteção", () => {
    expect(tasks[0].instructions).toContain("expõe serviço à internet sem proteção");
  });
  it("só os campos essenciais são obrigatórios", () => {
    expect(T.formFields.filter((f) => f.required).map((f) => f.key)).toEqual(["objetivo", "tipo", "hardware", "requisitos"]);
  });
  it("senha e chave coladas na configuração são mascaradas", () => {
    const r = maskSecrets("DB_PASSWORD=SuperSegredo123 e AWS_SECRET_ACCESS_KEY=abcd1234efgh5678ijkl");
    expect(r.text).not.toContain("SuperSegredo123");
  });
});

describe("novas tentativas de etapa", () => {
  it("a etapa pode recomeçar até o limite de tentativas e depois falha", () => {
    expect(MAX_TASK_ATTEMPTS).toBe(3);
    expect(canRetryTask(1)).toBe(true);
    expect(canRetryTask(2)).toBe(true);
    expect(canRetryTask(3)).toBe(false);
    expect(canRetryTask(7)).toBe(false);
  });
});

describe("template de Apoio à Decisão Clínica", () => {
  const T = TEMPLATE_APOIO_DECISAO_CLINICA;
  const tasks = planTasks(T);
  it("é missão com dados de saúde anonimizados, no hospital", () => {
    expect(T.kind).toBe("mission");
    expect(T.sensitivity).toBe("dados_saude");
    expect(T.environment).toBe("hospital-clinica");
    expect(getTemplate("apoio-decisao-clinica")).toBe(T);
  });
  it("evidência, farmacologia e segurança rodam juntas; o parecer espera as três; ajustes em paralelo e o parecer ajustado por último", () => {
    expect(tasks.map((x) => x.title)).toEqual([
      "Estruturação do caso", "Evidência disponível", "Análise farmacológica", "Segurança do paciente", "Parecer de apoio",
      "Parecer de revisão", "Ajustes da evidência", "Ajustes da farmacologia", "Ajustes da segurança", "Ajustes do parecer", "Entrega final",
    ]);
    expect(tasks.map((x) => x.dependsOnPositions)).toEqual([[], [0], [0], [0], [1, 2, 3], [4], [5], [5], [5], [6, 7, 8], [9]]);
  });
  it("todos os agentes têm as regras clínicas: sem diagnóstico, sem prescrição, sem dose de memória", () => {
    for (const a of T.agents) {
      expect(a.systemPrompt, a.name).toContain("NÃO diagnostica, NÃO prescreve e NÃO decide");
      expect(a.systemPrompt, a.name).toContain("[CONFERIR com protocolo local]");
      expect(a.systemPrompt, a.name).toContain("Nunca dê dose de memória");
      expect(a.systemPrompt, a.name).toContain("PRIMEIRO bloco");
    }
    expect(tasks[10].instructions).toContain("APOIO À DECISÃO");
  });
  it("a Nina confere fonte, dose, conta, urgência no topo e coerência com o parecer", () => {
    const nina = T.agents.find((a) => a.slug === "revisora")!;
    expect(nina.systemPrompt).toContain("tem fonte que o dono forneceu");
    expect(nina.systemPrompt).toContain("diagnostica, prescreve ou ordena conduta");
    expect(nina.systemPrompt).toContain("NO PRIMEIRO bloco do parecer");
    expect(nina.systemPrompt).toContain("bate com o que Lia, Davi e Caio entregaram");
  });
  it("o público (profissional ou estudante) é obrigatório e a Bia adapta a linguagem sem mudar o conteúdo", () => {
    expect(T.formFields.find((f) => f.key === "publico")).toMatchObject({ required: true, type: "select" });
    expect(T.agents.find((a) => a.slug === "parecer")!.systemPrompt).toContain("Estudante");
    expect(tasks[4].instructions).toContain("sem mudar o conteúdo clínico");
  });
  it("só os campos essenciais são obrigatórios", () => {
    expect(T.formFields.filter((f) => f.required).map((f) => f.key)).toEqual(["caso", "pergunta", "publico"]);
  });
});
