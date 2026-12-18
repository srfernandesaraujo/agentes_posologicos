import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeAsserts, runAsserts } from "../../supabase/functions/_shared/skillAsserts";

// Confere os asserts das migrações de skills "profissionais" (seed_skill_*): todos devem ser válidos para o executor
// (tipo conhecido, regex compilável) e se comportar como esperado em exemplos reais.
const dir = join(__dirname, "../../supabase/migrations");
const files = readdirSync(dir).filter((f) => /seed_skills?_(ensino|aula|pesquisa)/.test(f));

function loadAsserts(sql: string): Array<{ slug: string; rules: any[] }> {
  const out: Array<{ slug: string; rules: any[] }> = [];
  for (const m of sql.matchAll(/INSERT INTO public\.library_skills[\s\S]*?VALUES \(\s*'([a-z0-9-]+)'[\s\S]*?\$(a\d*|ast)\$([\s\S]*?)\$\2\$::jsonb/g)) {
    out.push({ slug: m[1], rules: JSON.parse(m[3]) });
  }
  return out;
}

describe("asserts das skills seed", () => {
  const all = files.flatMap((f) => loadAsserts(readFileSync(join(dir, f), "utf-8")));
  it("encontrou skills", () => expect(all.length).toBeGreaterThanOrEqual(15));
  it.each(all.map((a) => [a.slug, a.rules] as const))("%s: todas as regras são válidas", (_slug, rules) => {
    expect(normalizeAsserts(rules)).toHaveLength(rules.length);
  });

  const rules = (slug: string) => normalizeAsserts(all.find((a) => a.slug === slug)!.rules);

  it("rubricas: soma dos pesos = pontuação total", () => {
    const ok = "**Pontuação total**: 10\n#### Tabela de Critérios\n| **A** (4 pts) | x |\n| **B** (3 pts) | x |\n| **C** (3 pts) | x |\n#### Alinhamento Curricular\n#### 📄 Versão para o Aluno\nvale 10 pts";
    expect(runAsserts(rules("rubricas-de-avaliacao-profissional"), ok)).toEqual([]);
    const bad = ok.replace("(3 pts) | x |\n#### Alin", "(2 pts) | x |\n#### Alin");
    const issues = runAsserts(rules("rubricas-de-avaliacao-profissional"), bad);
    expect(issues.some((i) => i.message.includes("soma dos pesos"))).toBe(true);
  });
  it("rubricas: acusa seções ausentes e bloco de código", () => {
    const issues = runAsserts(rules("rubricas-de-avaliacao-profissional"), "#### Tabela de Critérios\n```\n| x |\n```");
    expect(issues.length).toBeGreaterThanOrEqual(2);
  });
  it("questões: gabarito por questão, matriz e proibidas", () => {
    const r = rules("questoes-de-prova-qualidade");
    const ok = "### Questão 1 — Lembrar\n**Enunciado**: x\n**🔑 Gabarito**: A\n**💡 Comentário**: y\n### Questão 2 — Aplicar\n**🔑 Gabarito**: B\n**💡 Comentário**: z\n### 📊 Matriz de Cobertura\n| a |";
    expect(runAsserts(r, ok)).toEqual([]);
    const bad = "### Questão 1 — Lembrar\nd) Todas as alternativas estão corretas\n**🔑 Gabarito**: A\n**💡 Comentário**: y\n### Questão 2\nsem gabarito";
    expect(runAsserts(r, bad).length).toBeGreaterThanOrEqual(2);
  });
  it("concurso: dupla negação e alternativa proibida", () => {
    const r = rules("item-writing-concurso");
    expect(runAsserts(r, "**Questão 1** Não é incorreto afirmar que x. ( ) Certo ( ) Errado\nGabarito: Certo")).toHaveLength(1);
    expect(runAsserts(r, "**Questão 1** x\nGabarito: A")).toEqual([]);
  });
  it("mapas mentais: 4 entregas, limite de flashcards e profundidade", () => {
    const r = rules("mapas-mentais-e-revisao-espacada");
    const tree = "🎯 **TEMA**\n┣━━ 📌 **A**\n┃   ┣━━ a1\n┃   ┃   ┣━━ a11\n┃   ┃   ┃   ┣━━ a111\n┃   ┃   ┃   ┃   ┣━━ a1111 (5º nível)";
    const body = (n: number) => `### Mapa Mental\n${tree}\n### Resumo Esquemático\nx\n### Flashcards\n` + Array.from({ length: n }, (_, i) => `| ${i + 1} | p | r | 🟢 |`).join("\n") + "\n### Revisão Espaçada\n| 1ª | Hoje | mapa | leitura |";
    const issues = runAsserts(r, body(31)).map((i) => i.message);
    expect(issues.some((m) => m.includes("30 flashcards"))).toBe(true);
    expect(issues.some((m) => m.includes("4 níveis"))).toBe(true);
    expect(runAsserts(r, body(30).replace("┃   ┃   ┃   ┃   ┣━━ a1111 (5º nível)", "")).length).toBe(0);
  });
  it("metodologias ativas: roteiro completo e lista com numeração na mesma linha", () => {
    const r = rules("roteiro-metodologia-ativa-executavel");
    const ok = "ROTEIRO PEDAGÓGICO EXECUTÁVEL\nCRONOGRAMA\nESTRATÉGIA DE AGRUPAMENTO\nCRITÉRIOS DE AVALIAÇÃO\nFECHAMENTO E CONSOLIDAÇÃO";
    expect(runAsserts(r, ok)).toEqual([]);
    expect(runAsserts(r, "ROTEIRO PEDAGÓGICO EXECUTÁVEL\nCRONOGRAMA")).toHaveLength(1);
    expect(runAsserts(r, "Qual dessas metodologias prefere?\n1.\n**PBL**")).toHaveLength(1);
  });
  it("lote 2: tutor, feedback, adaptação, simulador e paciente", () => {
    const tutor = rules("tutor-farmacologia-resposta-fundamentada");
    expect(runAsserts(tutor, "Resposta. Para refletir: a? Para aprofundar: b? Para refletir: c?").length).toBe(1);
    expect(runAsserts(tutor, "⚠️ Essa pergunta não possui resposta nas aulas. texto")).toHaveLength(1);
    expect(runAsserts(tutor, "⚠️ Essa pergunta não possui resposta nas aulas. texto\n**Referências externas utilizadas:** x")).toEqual([]);
    const fb = rules("feedback-estruturado-instrumentos");
    expect(runAsserts(fb, "📋 FEEDBACK ESTRUTURADO\nPontos de Destaque Oportunidades de Desenvolvimento Recomendações Prioritárias Nota metodológica")).toEqual([]);
    expect(runAsserts(fb, "📋 FEEDBACK ESTRUTURADO\nPontos de Destaque")).toHaveLength(1);
    const ad = rules("adaptacao-inclusiva-plano-completo");
    expect(runAsserts(ad, "OBJETIVOS DE APRENDIZAGEM ADAPTADOS apenas")).toHaveLength(1);
    expect(runAsserts(ad, "OBJETIVOS DE APRENDIZAGEM ADAPTADOS ESTRATÉGIAS PEDAGÓGICAS INCLUSIVAS TECNOLOGIAS ASSISTIVAS PLATAFORMAS DIGITAIS ACESSÍVEIS TIPOS DE MÍDIA CRONOGRAMA ADAPTADO AVALIAÇÃO INCLUSIVA DICAS PRÁTICAS BASE LEGAL")).toEqual([]);
    const sim = rules("simulacao-clinica-caso-com-erro-oculto");
    expect(runAsserts(sim, "DOSSIÊ DO PACIENTE\nPRESCRIÇÃO EVOLUÇÃO")).toHaveLength(1);
    const pac = rules("paciente-virtual-consistencia-e-feedback");
    expect(runAsserts(pac, "**Queixa Principal (QP):** dor")).toHaveLength(1);
    expect(runAsserts(pac, "Oi doutor, vim porque estou com dor no peito.")).toEqual([]);
    expect(runAsserts(pac, "FEEDBACK DA SIMULAÇÃO CLÍNICA\nDados coletados")).toHaveLength(1);
  });
  it("analisador de turma: relatório completo", () => {
    const r = rules("analise-de-turma-com-numeros-calculados");
    expect(runAsserts(r, "RELATÓRIO EXECUTIVO DE SAÚDE DA TURMA\nVISÃO GERAL MAPA DE LACUNAS ALERTA DE RISCO MATRIZ DE AGRUPAMENTO ESTRATÉGICO PLANO DE ADAPTAÇÃO DA PRÓXIMA AULA PRESCRIÇÃO PEDAGÓGICA IMEDIATA")).toEqual([]);
    expect(runAsserts(r, "RELATÓRIO EXECUTIVO DE SAÚDE DA TURMA\nVISÃO GERAL")).toHaveLength(1);
  });
  it("lote 4 (pesquisa): amostral, revisão sistemática, escrita e referencial", () => {
    const am = rules("amostra-calculo-auditavel");
    const okAm = "Cenário identificado: x\nParâmetros utilizados | informado pelo usuário\nSubstituição passo a passo\nResultado\nInterpretação";
    expect(runAsserts(am, okAm)).toEqual([]);
    expect(runAsserts(am, "Cenário identificado: x\nParâmetros utilizados | valor")).toHaveLength(2);
    expect(runAsserts(am, "Arredondei para baixo o n")).toHaveLength(1);
    const rs = rules("revisao-sistematica-prisma-grade");
    expect(runAsserts(rs, "1. PERGUNTA ESTRUTURADA\nCRITÉRIOS DE ELEGIBILIDADE\nESTRATÉGIA DE BUSCA\nOs resultados devem ser validados com as buscas reais nas bases\nPROSPERO")).toEqual([]);
    expect(runAsserts(rs, "PERGUNTA ESTRUTURADA\nESTRATÉGIA DE BUSCA")).toHaveLength(2);
    expect(runAsserts(rs, "| Certeza geral | ⊕⊕⊕◯ |")).toHaveLength(1);
    const ec = rules("escrita-cientifica-revisao-fiel");
    expect(runAsserts(ec, "DIAGNÓSTICO DO MANUSCRITO\nEstrutura IMRAD ... Rigor metodológico\nRESUMO PONTOS FORTES PRIORIDADES DE REVISÃO")).toEqual([]);
    expect(runAsserts(ec, "DIAGNÓSTICO DO MANUSCRITO\nEstrutura IMRAD")).toHaveLength(1);
    const rt = rules("referencial-teorico-sem-referencia-inventada");
    expect(runAsserts(rt, "MAPA CONCEITUAL\nAUTORES E OBRAS SEMINAIS\nAutores de Referência\n⚠️ Verifique a existência dos dados\nESTRATÉGIA DE BUSCA\nESTRUTURA PROPOSTA")).toEqual([]);
    expect(runAsserts(rt, "MAPA CONCEITUAL\nAutores de Referência\nESTRATÉGIA DE BUSCA")).toHaveLength(2);
  });
  it("ajuste da revisão sistemática: menu de continuidade com as 5 opções", () => {
    const sql = readFileSync(join(dir, "20261218181000_adjust_skill_revisao_sistematica_menu_prospero.sql"), "utf-8");
    const m = sql.match(/asserts = \$a\$([\s\S]*?)\$a\$::jsonb/)!;
    const r = normalizeAsserts(JSON.parse(m[1]));
    const menu = "1. Avançar para a próxima fase\n2. Aprofundar algum aspecto\n3. Revisar critérios ou estratégia\n4. Gerar checklist PRISMA completo\n5. Orientar sobre redação da seção de métodos";
    const base = "PERGUNTA ESTRUTURADA\nCRITÉRIOS DE ELEGIBILIDADE\nESTRATÉGIA DE BUSCA\nOs resultados devem ser validados com as buscas reais\nPROSPERO\n";
    expect(runAsserts(r, base + menu)).toEqual([]);
    expect(runAsserts(r, base + "1. Avançar para a próxima fase\n2. Aprofundar\n3. Revisar critérios").length).toBe(1);
  });
  it("assert do menu tolerante e com mensagem que lista o que faltou", () => {
    const sql = readFileSync(join(dir, "20261218182000_adjust_assert_menu_revisao_sistematica.sql"), "utf-8");
    const r = normalizeAsserts(JSON.parse(sql.match(/asserts = \$a\$([\s\S]*?)\$a\$::jsonb/)![1]));
    const menu = "1. Avançar para a próxima fase\n2. Aprofundar algum aspecto\n3. Revisar critérios ou estratégia\n4. Gerar o checklist PRISMA\n5. Orientar a redação da seção de Métodos";
    expect(runAsserts(r, "PERGUNTA ESTRUTURADA\n" + menu).filter((i) => i.message.includes("menu"))).toEqual([]);
    const bad = runAsserts(r, "PERGUNTA ESTRUTURADA\n1. Avançar\n2. Aprofundar\n3. Revisar critérios").filter((i) => i.message.includes("menu"));
    expect(bad[0].message).toContain("faltando: checklist PRISMA; redação da seção");
  });
  it("lote 5 (estatística): plano sem resultados, p com 3 casas, só ```chart", () => {
    const r = rules("analise-estatistica-numeros-calculados");
    const fase1 = "RESUMO DOS DADOS RECEBIDOS\n| Variável | Tipo |\n...\n✅ **O plano de análise estatística está aprovado?**";
    expect(runAsserts(r, fase1)).toEqual([]);
    expect(runAsserts(r, "RESUMO DOS DADOS RECEBIDOS\nO teste deu p = 0,012\n✅ plano de análise aprovado?").length).toBe(1);
    expect(runAsserts(r, "RESUMO DOS DADOS RECEBIDOS\n| a |").length).toBe(1);
    const fase2 = "TESTES DE NORMALIDADE\np = 0,031\n⚠️ ALERTAS METODOLÓGICOS\n📝 TEMPLATE PARA SEÇÃO\n5. Adaptar resultados para revista internacional\n```chart\n{}\n```";
    expect(runAsserts(r, fase2)).toEqual([]);
    expect(runAsserts(r, fase2.replace("p = 0,031", "p = 0,03124")).length).toBe(1);
    expect(runAsserts(r, fase2 + "\n```\nx\n```").length).toBe(1);
    expect(runAsserts(r, "TESTES DE NORMALIDADE\np < 0,001").length).toBe(2);
  });
  it("lote 5 (PubMed): seções, link, sem fator de impacto numérico, menu", () => {
    const r = rules("pubmed-analise-bibliografica-fiel");
    const ok = "ANÁLISE BIBLIOGRÁFICA ESPECIALIZADA\nPERGUNTA DE PESQUISA\nARTIGOS MAIS RELEVANTES\nhttps://pubmed.ncbi.nlm.nih.gov/12345678/\nSÍNTESE INTEGRATIVA\nRECOMENDAÇÃO DE LEITURA PRIORITÁRIA\nLIMITAÇÕES E GAPS\nSUGESTÕES PARA APROFUNDAMENTO\n1. Refinar a busca";
    expect(runAsserts(r, ok)).toEqual([]);
    expect(runAsserts(r, ok + "\nA revista tem fator de impacto de 12,5.").length).toBe(1);
    expect(runAsserts(r, ok.replace("https://pubmed.ncbi.nlm.nih.gov/12345678/", "")).length).toBe(1);
    expect(runAsserts(r, "ANÁLISE BIBLIOGRÁFICA ESPECIALIZADA\nARTIGOS MAIS RELEVANTES").length).toBeGreaterThanOrEqual(2);
  });
  it("lote 6: revisor de artigo (soma do score, tetos, indicadores inventados)", () => {
    const r = rules("parecer-de-revisao-pontuacao-coerente");
    const secs = "PARECER DE REVISÃO ACADÊMICA\nANÁLISE IMRAD\nCHECKLIST METODOLÓGICO\nPergunta de pesquisa clara ✅ Delineamento adequado ✅ Amostra justificada ❌ Critérios de inclusão ✅ Análise estatística coerente ✅ Limitações discutidas ❌ Conflito de interesses ✅\nANÁLISE DE ESCRITA\nSUGESTÃO DE REVISTAS\nPLANO DE REVISÃO PRIORIZADO\nGerar carta de submissão (cover letter)";
    const score = (total: string) => `1) SCORE DE PUBLICABILIDADE: ${total}/100\nDistribuição: Estrutura 16/20 | Metodologia 18/25 | Resultados 14/20 | Discussão 15/20 | Escrita 11/15\n`;
    expect(runAsserts(r, score("74") + secs)).toEqual([]);
    const bad = runAsserts(r, score("80") + secs);
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("soma");
    expect(runAsserts(r, score("74").replace("16/20", "26/20") + secs).length).toBeGreaterThanOrEqual(1);
    expect(runAsserts(r, score("74") + secs + "\nPLoS ONE, fator de impacto 3,7").length).toBe(1);
    expect(runAsserts(r, score("74") + secs + "\nRevista X, Qualis A1").length).toBe(1);
  });
  it("lote 6: tradutor (números idênticos, contagem de palavras)", () => {
    const r = rules("traducao-academica-fiel");
    const user = "Reduziu a pressão em 12,5% (p = 0,03) em 1.250 pacientes.";
    const mk = (body: string, n: number) => `### 📝 Tradução\n${body}\n---\n### 🔬 Notas Terminológicas\n| Termo Original | Tradução |\n### ✅ Análise de Conformidade\n| Limite de palavras | ✅ | ${n} palavras |\n### 💡 Sugestões de Melhoria\n1. Revisar outra seção`;
    const good = "It reduced blood pressure by 12.5% (p = 0.03) in 1,250 patients.";
    expect(runAsserts(r, mk(good, 12), { userText: user })).toEqual([]);
    const bad = runAsserts(r, mk(good.replace("12.5", "15.2"), 12), { userText: user });
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("15.2");
    expect(runAsserts(r, mk(good, 40), { userText: user })).toHaveLength(1);
  });
  it("lote 6: narrativa Lattes (números só dos dados, sem exagero)", () => {
    const r = rules("narrativa-academica-fiel-aos-dados");
    const data = "Doutorado em 2015 na USP; coordenei o projeto de 2018 a 2021; orientei 4 alunos";
    const ok = "NARRATIVA ACADÊMICA PROFISSIONAL\nFORMATO: Memorial. Concluí o doutorado em 2015 e coordenei projeto entre 2018 e 2021.\nGerar versão em outro formato";
    expect(runAsserts(r, ok, { userText: data })).toEqual([]);
    expect(runAsserts(r, ok + " Publiquei mais de 30 artigos.", { userText: data })).toHaveLength(1);
    expect(runAsserts(r, ok + " Sou referência nacional na área.", { userText: data })).toHaveLength(1);
    expect(runAsserts(r, ok + " Publiquei mais de 30 artigos.", {})).toEqual([]); // anexo (PDF): não confere
  });
  it("lote 6: editais (seções, números do edital, estimativa, status)", () => {
    const r = rules("esqueleto-de-projeto-aderente-ao-edital");
    const edital = "Duração de até 24 meses; valor máximo de R$ 150.000,00";
    const sec = (extra: string) => `ESQUELETO DE PROJETO – PRONTO PARA SUBMISSÃO\nEDITAL ANALISADO: ${extra}\nJUSTIFICATIVA E RELEVÂNCIA\nMATRIZ DE OBJETIVOS\nESTRUTURA METODOLÓGICA\nCRONOGRAMA\nORÇAMENTO (estimativa a validar)\nMATRIZ DE CONFORMIDADE\n| Duração | Atende |\n1. Refinar justificativa`;
    expect(runAsserts(r, sec("duração 24 meses, teto R$ 150.000,00"), { userText: edital })).toEqual([]);
    const bad = runAsserts(r, sec("duração 36 meses"), { userText: edital });
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("36");
    expect(runAsserts(r, sec("duração 24 meses").replace("(estimativa a validar)", ""), { userText: edital })).toHaveLength(1);
  });
  it("lote 7: analista qualitativo (trechos literais e rigor)", () => {
    const r = rules("analise-qualitativa-trechos-literais");
    const user = "P1: Eu sentia muito medo de errar a dose na primeira semana. P2: Ninguém me explicou como funcionava o sistema de prescrição.";
    const rigor = "CRITÉRIOS DE RIGOR QUALITATIVO\n| Credibilidade | Triangulação | ⬜ Aplicar |\n| Transferibilidade |\n| Dependabilidade |\n| Confirmabilidade |\n| Saturação |\n1. Analisar mais dados";
    const tab = (t: string) => `| Dado (trecho) | Código | Observação |\n|---|---|---|\n| "${t}" | medo | nota |\n\n${rigor}`;
    expect(runAsserts(r, tab("Eu sentia muito medo de errar a dose"), { userText: user })).toEqual([]);
    const bad = runAsserts(r, tab("Eu tinha pavor de cometer erros de dose"), { userText: user });
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("pavor");
    expect(runAsserts(r, rigor.replace("| Saturação |\n", ""), { userText: user }).length).toBe(1);
    const temas = `| Tema | Definição | Códigos | Exemplos de Dados |\n|---|---|---|---|\n| Medo | def | medo | "Ninguém me explicou como funcionava o sistema" |\n\n${rigor}`;
    expect(runAsserts(r, temas, { userText: user })).toEqual([]);
  });
  it("lote 7: revisor de apresentações (média das notas, minutos e limite)", () => {
    const r = rules("revisao-apresentacao-notas-e-tempo");
    const diag = (geral: string) => `### 📊 Diagnóstico da Apresentação\n| Aspecto | Nota (0-10) | Observação |\n|---|---|---|\n| **Estrutura narrativa** | 7 | a |\n| **Clareza do objetivo** | 8 | a |\n| **Fluxo lógico** | 6 | a |\n| **Densidade por slide** | 5 | a |\n| **Impacto visual (estimado)** | 7 | a |\n| **Adequação ao público** | 8 | a |\n| **Gestão do tempo** | 6 | a |\n**Nota geral**: ${geral}/10\n### ⚠️ Pontos Críticos\n### ✅ Pontos Fortes\n1. Simular perguntas`;
    expect(runAsserts(r, diag("6,7"))).toEqual([]);
    const bad = runAsserts(r, diag("8,5"));
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("média");
    const rot = (total: string, lim: string) => `### 🎯 Roteiro Otimizado\n**Slide 1** (~2 min)\n**Slide 2** (~5 min)\n**Slide 3** (~3 min)\n**Tempo total do roteiro: ${total} min (limite: ${lim} min)**\n### 🎤 Dicas de Oratória\n### 🛠️ Ferramentas Recomendadas\n| Necessidade | Ferramenta Gratuita | Alternativa Paga |\nSimular perguntas`;
    expect(runAsserts(r, rot("10", "15"))).toEqual([]);
    expect(runAsserts(r, rot("12", "15"))).toHaveLength(1);
    expect(runAsserts(r, rot("10", "8"))).toHaveLength(1);
  });
  it("lote 7: mentor de carreira (indicadores inventados, 12 meses)", () => {
    const r = rules("mentoria-carreira-sem-indicador-inventado");
    const meses = Array.from({ length: 12 }, (_, i) => `| ${i + 1} | a | b | c | d |`).join("\n");
    const plano = `ESTRATÉGIA DE PUBLICAÇÃO\n| 1 | Artigo original | perfil clínico | conferir no Sucupira | 6 |\nESTRATÉGIA DE FINANCIAMENTO\n| Universal | CNPq | conferir no edital vigente |\nCRONOGRAMA 12 MESES\n| Mês | Ação |\n|---|---|\n${meses}\nGESTÃO DE TEMPO E BEM-ESTAR\n2. Simular barema`;
    expect(runAsserts(r, plano)).toEqual([]);
    expect(runAsserts(r, plano.replace("conferir no Sucupira", "A1-A2")).length).toBe(1);
    expect(runAsserts(r, plano.replace("conferir no edital vigente", "Até R$ 200 mil")).length).toBe(1);
    expect(runAsserts(r, plano.replace("| 12 | a | b | c | d |", "")).length).toBe(1);
    expect(runAsserts(r, plano + "\nA revista tem fator de impacto 4,2").length).toBe(1);
  });
  it("lote 7: propriedade intelectual (sem custo nem duração, bases atuais)", () => {
    const r = rules("propriedade-intelectual-prazos-calculados");
    const f1 = "AVALIAÇÃO DOS REQUISITOS DE PATENTEABILIDADE\nNovidade 🟡 Atividade inventiva 🟡 Aplicação industrial 🟢\nVERIFICAÇÃO DE EXCEÇÕES\nALERTA DE GRACE PERIOD\nTIPO DE PROTEÇÃO RECOMENDADO\nProcure o NIT e um agente de propriedade industrial. Aprofundar análise de patenteabilidade";
    expect(runAsserts(r, f1)).toEqual([]);
    expect(runAsserts(r, f1 + "\nDepósito INPI: ~R$ 175").length).toBe(1);
    expect(runAsserts(r, f1 + "\nExame técnico: 4-8 anos").length).toBe(1);
    expect(runAsserts(r, f1 + "\npatft.uspto.gov").length).toBe(1);
    expect(runAsserts(r, f1.replace("NIT", "núcleo")).length).toBe(1);
  });
});
