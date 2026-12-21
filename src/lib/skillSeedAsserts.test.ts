import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeAsserts, runAsserts } from "../../supabase/functions/_shared/skillAsserts";
import { buildUrl, hostAllowed, renderDataResult, type DataTool } from "../../supabase/functions/_shared/skillDataTools";

// Confere os asserts das migrações de skills "profissionais" (seed_skill_*): todos devem ser válidos para o executor
// (tipo conhecido, regex compilável) e se comportar como esperado em exemplos reais.
const dir = join(__dirname, "../../supabase/migrations");
const files = readdirSync(dir).filter((f) => /seed_skills?_(ensino|aula|pesquisa|conteudo|clinicos|gestao|calculadora|ajuste)/.test(f));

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
  it("lote 8: roteiro de reels (dados marcados, 3 roteiros, duração)", () => {
    const r = rules("roteiro-reels-tempo-e-fonte");
    const ok = [
      "🎬 ROTEIRO: Mito do genérico",
      "| Duração estimada | 45 segundos |",
      "🎣 GANCHO (0-3 segundos)", "**Opção A**", "**Opção B**", "**Opção C**",
      "📜 ROTEIRO TIMESTAMPADO", "| 0:00-0:03 | cena | Você sabia? | texto |",
      "🏷️ OTIMIZAÇÃO PARA ALGORITMO", "**Hashtags (3 camadas):**", "- 🔴 Alto volume: #saude", "- 🟡 Nicho: #farmacia", "- 🟢 Micro: #generico",
      "**Melhor horário para postar:** teste no seu perfil",
      "🖼️ SUGESTÃO DE THUMBNAIL/CAPA", "📚 REFERÊNCIA CIENTÍFICA", "- Diretriz X (2023) — VERIFICAR antes de publicar", "⚠️ Disclaimer sugerido: conteúdo educativo",
      "💡 DICAS DE GRAVAÇÃO", "5. Gerar calendário semanal de conteúdo",
    ].join("\n");
    expect(runAsserts(r, ok)).toEqual([]);
    expect(runAsserts(r, ok + "\nGenéricos funcionam em 80% dos casos").length).toBe(1);
    expect(runAsserts(r, ok + "\nGenéricos funcionam em 80% dos casos (verificar)")).toEqual([]);
    expect(runAsserts(r, ok + "\nEsse remédio garante o resultado").length).toBe(1);
    expect(runAsserts(r, ok.replace("**Opção C**", "")).length).toBe(1);
    expect(runAsserts(r, ok + "\n🎬 ROTEIRO: B\n🎬 ROTEIRO: C\n🎬 ROTEIRO: D").length).toBe(1);
    expect(runAsserts(r, ok.replace("45 segundos", "120 segundos")).length).toBe(1);
  });
  it("lote 8: carrossel (slides, palavras por slide, hashtags, previsão)", () => {
    const r = rules("carrossel-instagram-slides-curtos");
    const slide = (n: number, total: number, txt = "Frase curta do slide") => `📄 SLIDE ${n} de ${total} — FUNÇÃO\n**Texto principal:**\n${txt}\n**Direção visual:**\n- Layout: coluna única com ícone grande no topo`;
    const build = (n: number, txt?: string) => ["🎨 DIREÇÃO VISUAL GERAL", ...Array.from({ length: n }, (_, i) => slide(i + 1, n, txt)), "📝 LEGENDA COMPLETA", "**Hashtags:** #saude #farmacia #uso #dicas #bula", "📱 VARIAÇÃO PARA STORIES", "📊 PREVISÃO DE PERFORMANCE", "| Saves | alto | tema útil |", "1. Criar outro carrossel sobre tema relacionado"].join("\n");
    expect(runAsserts(r, build(7))).toEqual([]);
    expect(runAsserts(r, build(11)).length).toBe(1);
    expect(runAsserts(r, build(4)).length).toBe(1);
    const longTxt = Array.from({ length: 60 }, (_, i) => `palavra${i}`).join(" ");
    const bad = runAsserts(r, build(7, longTxt));
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("palavras");
    expect(runAsserts(r, build(7).replace("#saude #farmacia #uso", Array.from({ length: 11 }, (_, i) => `#tag${i}`).join(" "))).length).toBe(1);
    expect(runAsserts(r, build(7).replace("| Saves | alto |", "| Saves | 1.200 |")).length).toBe(1);
    expect(runAsserts(r, build(7).replace("Frase curta do slide", "40% dos pacientes erram")).length).toBe(1);
  });
  it("lote 8: e-book (páginas, prova social, depoimento, aviso)", () => {
    const r = rules("ebook-lead-magnet-sem-promessa");
    const ok = ["📘 E-BOOK: Guia", "📊 FICHA TÉCNICA", "| Páginas estimadas | 12 |", "🎨 DIREÇÃO VISUAL", "📑 SUMÁRIO", "📖 CAPÍTULO 1: A", "Páginas estimadas: 6", "📖 CAPÍTULO 2: B", "Páginas estimadas: 6", "📄 PÁGINA DE CAPTURA", "**Headline:** x", "**Prova social sugerida:** depoimento real de leitores", "**CTA do botão:** Baixar", "**Campos do formulário:** nome e e-mail", "📧 SEQUÊNCIA DE 3 E-MAILS PÓS-DOWNLOAD", "E-mail 1", "E-mail 2", "E-mail 3", "Material educativo; não substitui a avaliação profissional. Verifique as referências.", "1. Expandir um capítulo específico"].join("\n");
    expect(runAsserts(r, ok, { userText: "tema: guia de adesão" })).toEqual([]);
    expect(runAsserts(r, ok.replace("| 12 |", "| 20 |")).length).toBe(1);
    expect(runAsserts(r, ok.replace("| Páginas estimadas | 12 |", "| Páginas estimadas | 34 |").replace(/Páginas estimadas: 6/g, "Páginas estimadas: 17")).length).toBe(1);
    expect(runAsserts(r, ok.replace("depoimento real de leitores", "mais de 2.500 downloads"), { userText: "tema: guia" }).length).toBe(1);
    expect(runAsserts(r, ok + "\n— Maria S., farmacêutica").length).toBe(1);
    expect(runAsserts(r, ok.replace("Material educativo; não substitui a avaliação profissional. Verifique", "Confira")).length).toBeGreaterThanOrEqual(1);
  });
  it("lote 8: newsletter (variações, preheader, descadastro, metas)", () => {
    const r = rules("newsletter-email-etico-e-medido");
    const ok = ["📧 E-MAIL: x", "🎯 SUBJECT LINES (3 variações A/B)", "| A | Assunto um | curiosidade | alta |", "| B | Assunto dois | benefício | média |", "| C | Assunto três | urgência | média |", "**Preview text (preheader):**", "Resumo curto da edição de hoje", "📝 CORPO DO E-MAIL", "P.S.: veja o artigo", "Para sair da lista, use o link de descadastramento no rodapé.", "📊 MÉTRICAS E SEGMENTAÇÃO", "| Taxa de abertura | definir com base no seu histórico | subject |", "**Segmentação sugerida:**", "**Melhor dia/horário:** teste", "🤖 AUTOMAÇÃO SUGERIDA", "1. Criar a próxima edição da newsletter"].join("\n");
    expect(runAsserts(r, ok)).toEqual([]);
    expect(runAsserts(r, ok.replace("definir com base no seu histórico", "25%")).length).toBe(1);
    expect(runAsserts(r, ok.replace("| C | Assunto três | urgência | média |", "| C | Assunto três | urgência | média |\n| D | Assunto quatro | x | y |")).length).toBe(1);
    expect(runAsserts(r, ok.replace("Resumo curto da edição de hoje", "x".repeat(95))).length).toBe(1);
    expect(runAsserts(r, ok.replace("Para sair da lista, use o link de descadastramento no rodapé.", "Obrigado.")).length).toBe(1);
  });
  it("lote 8: landing page (números só do usuário, depoimento, checklist)", () => {
    const r = rules("landing-page-copy-sem-promessa-falsa");
    const sec = (n: number, nome: string, corpo = "texto sem números") => `SEÇÃO ${n}: ${nome}\nObjetivo: x\n${corpo}`;
    const nomes = ["HERO", "PROBLEMA", "SOLUÇÃO", "BENEFÍCIOS", "MÓDULOS", "PARA QUEM É", "PARA QUEM NÃO É", "SOBRE O AUTOR", "PROVA SOCIAL", "BÔNUS", "OFERTA + PREÇO", "GARANTIA", "FAQ", "URGÊNCIA"];
    const build = (over: Record<string, string> = {}) => nomes.map((n, i) => sec(i + 1, n, over[n])).join("\n") + "\nVERSÃO MOBILE\nCHECKLIST DE CONVERSÃO\n| Pixel de rastreamento | ⬜ |\n1. Otimizar seção específica da landing page";
    const user = "Curso X por R$ 497 em 12x. Garantia de 7 dias. 300 alunos nas últimas turmas.";
    expect(runAsserts(r, build(), { userText: user })).toEqual([]);
    expect(runAsserts(r, build({ "OFERTA + PREÇO": "De R$ 997 por R$ 497" }), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build({ "OFERTA + PREÇO": "Por R$ 497 em 12x" }), { userText: user })).toEqual([]);
    expect(runAsserts(r, build({ GARANTIA: "Garantia de 30 dias" }), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build({ "PROVA SOCIAL": "Mais de 2.000 alunos" }), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build({ "PROVA SOCIAL": "300 alunos" }), { userText: user })).toEqual([]);
    expect(runAsserts(r, build({ HERO: "Aprenda em 30 dias" }), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build({ URGÊNCIA: "Restam 20 vagas" }), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build({ "PROVA SOCIAL": "“Mudou minha rotina” — Maria S., farmacêutica" }), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build().replace("| Pixel de rastreamento | ⬜ |", "| Pixel de rastreamento | ✅ |"), { userText: user }).length).toBe(1);
    expect(runAsserts(r, build().replace("GARANTIA", "GARANTIA").replace("BENEFÍCIOS\nObjetivo: x\ntexto sem números", "BENEFÍCIOS\nObjetivo: x\nRenda garantida para você"), { userText: user }).length).toBe(1);
  });
  it("lote 8: podcast (duração, show notes, 12 peças, audiogramas)", () => {
    const r = rules("podcast-roteiro-e-multiplicacao");
    const rows = Array.from({ length: 12 }, (_, i) => `| ${i + 1} | YouTube | Short | x | ⬜ |`).join("\n");
    const ok = ["🎙️ EPISÓDIO: x", "📊 FICHA TÉCNICA", "| Duração estimada | 43 minutos |", "📜 ROTEIRO TIMESTAMPADO", "| 40:00-42:00 | CTA | x | y |", "| 42:00-43:00 | Encerramento | x | y |", "📝 SHOW NOTES (SEO OTIMIZADO)", "**Título SEO:** x", "**Descrição (max 4000 caracteres):**", "Descrição curta do episódio.", "**Timestamps:**", "- 0:00 — intro", "🔄 TABELA DE MULTIPLICAÇÃO DE CONTEÚDO", rows, "🎵 3 AUDIOGRAMAS SUGERIDOS", "**Audiograma 1**", "- Frase-chave prevista no roteiro; confirmar após gravar", "**Audiograma 2**", "**Audiograma 3**", "Peça ao autor para verificar os dados científicos.", "1. Criar roteiro do próximo episódio (série temática)", "3. Gerar calendário mensal de episódios"].join("\n");
    expect(runAsserts(r, ok)).toEqual([]);
    expect(runAsserts(r, ok.replace("43 minutos", "45 minutos")).length).toBe(1);
    expect(runAsserts(r, ok.replace("43 minutos", "40 minutos")).length).toBe(1);
    expect(runAsserts(r, ok.replace("| 12 | YouTube | Short | x | ⬜ |", "")).length).toBe(1);
    expect(runAsserts(r, ok.replace("Descrição curta do episódio.", "a".repeat(4100))).length).toBe(1);
    expect(runAsserts(r, ok + "\nVocê vai chegar a 10 mil downloads").length).toBe(1);
    expect(runAsserts(r, ok.replace("prevista no roteiro; confirmar após gravar", "citação exata")).length).toBe(1);
  });
  it("lote 8: kit do YouTube (limites, capítulos, métricas)", () => {
    const r = rules("youtube-kit-sem-metrica-inventada");
    const ok = ["1) EMBALAGEM", "**Título 1:** Como usar o remédio certo", "**Título 2:** Erros comuns", "**Título 3:** Você faz isso?", "**Thumbnail:** rosto e texto curto", "2) ROTEIRO ESTRUTURADO", "Gancho", "Contexto", "Desenvolvimento", "Quebra de Padrão", "CTA", "3) METADADOS SEO", "**Descrição:** Resumo do vídeo.", "**Capítulos:**", "00:00 Intro", "01:10 Erro 1", "03:20 Erro 2", "**Tags:** saúde, remédio, farmácia", "", "4) ESTRATÉGIA DE PERFORMANCE", "Acompanhe o CTR no YouTube Studio e compare com seus vídeos anteriores.", "1. Adaptar para Shorts"].join("\n");
    expect(runAsserts(r, ok)).toEqual([]);
    expect(runAsserts(r, ok.replace("Como usar o remédio certo", "x".repeat(110))).length).toBe(1);
    expect(runAsserts(r, ok.replace("00:00 Intro", "00:05 Intro")).length).toBe(1);
    expect(runAsserts(r, ok.replace("01:10 Erro 1\n03:20 Erro 2\n", "")).length).toBe(1);
    expect(runAsserts(r, ok.replace("saúde, remédio, farmácia", "tag, ".repeat(120))).length).toBe(1);
    expect(runAsserts(r, ok.replace("Resumo do vídeo.", "y".repeat(5100))).length).toBe(1);
    expect(runAsserts(r, ok.replace("Acompanhe o CTR", "Meta de CTR de 5-8%. Acompanhe o CTR")).length).toBeGreaterThanOrEqual(1);
    expect(runAsserts(r, ok + "\nEsse tratamento reduz 40% do risco").length).toBe(1);
  });

  it("lote 9: auditor de prescrição", () => {
    const r = rules("auditoria-prescricao-sem-dado-inventado");
    const ok = ["RELATÓRIO DE AUDITORIA DE PRESCRIÇÃO", "1) RESUMO DA PRESCRIÇÃO ANALISADA", "| Medicamento | Dose | Via | Frequência |", "| Metformina | 850 mg | VO | 12/12h |", "2) ALERTAS DE SEGURANÇA", "🔴 CRÍTICO", "- Par: A + B", "  Mecanismo: x", "  Risco: y", "  Conduta: z", "🟡 MODERADO", "🟢 INFORMATIVO", "3) ANÁLISE DE DOSES", "4) DUPLICIDADES TERAPÊUTICAS", "5) PLANO DE INTERVENÇÃO FARMACÊUTICA", "6) REFERÊNCIAS E FONTES DE CONSULTA", "1. Analisar outra prescrição"].join("\n");
    const user = "Metformina 850 mg VO 12/12h";
    expect(runAsserts(r, ok, { userText: user })).toEqual([]);
    expect(runAsserts(r, ok.replace("850 mg", "1000 mg"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok.replace("  Conduta: z", ""), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok + "\nPMID: 12345678", { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok.replace("1. Analisar outra prescrição", ""), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok.replace("850 mg", "1000 mg"), {})).toEqual([]);
  });
  it("lote 9: conciliador (risco por linha e totais)", () => {
    const r = rules("conciliacao-medicamentosa-com-semaforo");
    const base = (tot: number, c: number, a: number, h: number, row = "| 2 | Insulina | 10 UI | 8 UI | Dose diferente | 🔴 | confirmar |") => ["### 🔄 Conciliação Medicamentosa — Quadro Comparativo", "| # | Medicamento | Uso | Atual | Discrepância | Risco | Ação |", "|---|---|---|---|---|---|---|", "| 1 | Losartana | 50 mg | 50 mg | nenhuma | 🟢 | ok |", row, "**Tipos de Discrepância Identificadas:**", "### 📊 Resumo da Conciliação", "| Indicador | Quantidade |", "|---|---|", `| Total de medicamentos analisados | ${tot} |`, `| Medicamentos conciliados (🟢) | ${c} |`, `| Discrepâncias com atenção (🟡) | ${a} |`, `| Discrepâncias de alto risco (🔴) | ${h} |`, "### 🔴 ALERTAS DE ALTA VIGILÂNCIA", "### ⚠️ Medicamentos que NÃO Devem ser Suspensos Abruptamente", "### 💡 Recomendações ao Prescritor", "1. Detalhar uma discrepância específica"].join("\n");
    expect(runAsserts(r, base(2, 1, 0, 1))).toEqual([]);
    expect(runAsserts(r, base(3, 1, 0, 1))).toHaveLength(1);
    expect(runAsserts(r, base(2, 1, 0, 1, "| 2 | Insulina | 10 UI | 8 UI | Dose diferente | alto | confirmar |"))).toHaveLength(1);
    expect(runAsserts(r, base(2, 1, 0, 1).replace("1. Detalhar uma discrepância específica", ""))).toHaveLength(1);
  });
  it("lote 9: farmacovigilância (Naranjo coerente)", () => {
    const r = rules("farmacovigilancia-naranjo-e-vigimed");
    const make = (pts: number[], total: number, cat: string, ident = "| Idade | 45 anos |") => ["### 📋 Algoritmo de Causalidade de Naranjo", "| # | Pergunta | Sim (+) | Não (-) | Desc (0) | Resposta | Pontos |", "|---|---|---|---|---|---|---|", ...pts.map((p, i) => `| ${i + 1} | Pergunta | +1 | 0 | 0 | Sim | ${p >= 0 ? "+" + p : p} |`), `**Pontuação Total: ${total} pontos**`, `**Classificação: ${cat}**`, "### 🏥 Classificação OMS de Gravidade", "### 🏷️ Código MedDRA Sugerido", "### 📋 Rascunho de Notificação — Padrão ANVISA/VigiMed", "**1. IDENTIFICAÇÃO DO PACIENTE**", ident, "**2. MEDICAMENTO SUSPEITO**", "**3. REAÇÃO ADVERSA**", "**4. MEDICAMENTOS CONCOMITANTES**", "**5. CAUSALIDADE**", "**⚠️ PRÓXIMOS PASSOS:**", "3. Notificações de RAM grave devem ser feitas em até 15 dias", "1. Avaliar outra suspeita de RAM"].join("\n");
    const user = "Paciente de 45 anos";
    const p7 = [1, 2, 1, 0, 2, 0, 0, 0, 1, 0];
    expect(runAsserts(r, make(p7, 7, "Provável"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make(p7, 8, "Provável"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(p7, 7, "Possível"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make([1, 2, 1, 2, 2, 0, 0, 0, 1, 0], 9, "Provável"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make([1, 2, 1, 0, 0, 0, 0, 0, 0, 0], 4, "Possível"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make([0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0, "Possível"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(p7, 7, "Provável", "| Lote | 48213 |"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(p7, 7, "Provável") + "\nMedDRA 10012735", { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(p7, 7, "Provável").replace("em até 15 dias", "conforme a norma"), { userText: user })).toHaveLength(1);
  });
  it("lote 9: cardiovascular (risco, classe e dados usados)", () => {
    const r = rules("risco-cardiovascular-e-interacoes-sem-dado-assumido");
    const head = (risco: string, classe: string, extra = "Dados usados: idade 55, PAS 140, HDL 45. Modelo: ASCVD (Pooled Cohort).") => ["RELATÓRIO DE INTERVENÇÃO CLÍNICA", "1) ESTRATIFICAÇÃO DE RISCO", `Risco estimado em 10 anos: ${risco}`, `Classificação: ${classe}`, extra, "2) MATRIZ DE ALERTAS DE INTERAÇÃO", "3) ANÁLISE DE POLIFARMÁCIA", "4) PLANO DE AÇÃO CONSOLIDADO", "Agora posso te ajudar com:"].join("\n");
    const user = "Homem 55 anos, PAS 140, colesterol total 210, HDL 45, não fuma, sem diabetes";
    expect(runAsserts(r, head("12,4%", "Intermediário"), { userText: user })).toEqual([]);
    expect(runAsserts(r, head("4,2%", "Baixo"), { userText: user })).toEqual([]);
    expect(runAsserts(r, head("23%", "Alto"), { userText: user })).toEqual([]);
    expect(runAsserts(r, head("**~38%**", "**Alto**"), { userText: user })).toEqual([]);
    expect(runAsserts(r, head("12,4%", "Intermediário").replace("PLANO DE AÇÃO", "PLANO DE ACTION"), { userText: user })).toEqual([]);
    expect(runAsserts(r, head("**~12%**", "**Alto**"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, head("12,4%", "Alto"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, head("4,2%", "Intermediário"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, head("23%", "Intermediário"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, head("Risco não calculado: faltam HDL e PAS", "—", "Dados faltantes."), { userText: user })).toEqual([]);
    expect(runAsserts(r, head("12,4%", "Intermediário", "Modelo: ASCVD."), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, head("12,4%", "Intermediário", "Dados usados: idade 55, PAS 160, HDL 45. Modelo: ASCVD."), { userText: user })).toHaveLength(1);
  });
  it("lote 9: educador de crônicas", () => {
    const r = rules("guia-paciente-cronico-sem-alterar-prescricao");
    const ok = ["SEU GUIA PERSONALIZADO DE TRATAMENTO", "1) ENTENDENDO SUA CONDIÇÃO", "2) SUA ROTINA DE MEDICAÇÃO", "| MANHÃ | Losartana | 50 mg | com água |", "| ALMOÇO | Nenhum medicamento neste horário |", "| NOITE | Nenhum medicamento neste horário |", "3) O QUE VOCÊ PODE SENTIR NOS PRIMEIROS DIAS", "4) O QUE VOCÊ NÃO DEVE FAZER", "5) SINAIS DE ALERTA – PROCURE ATENDIMENTO", "6) MENSAGEM FINAL DE ENCORAJAMENTO", "Agora posso te ajudar com:"].join("\n");
    const user = "Losartana 50 mg pela manhã";
    expect(runAsserts(r, ok, { userText: user })).toEqual([]);
    expect(runAsserts(r, ok.replace("50 mg", "100 mg"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok.replace("| ALMOÇO | Nenhum medicamento neste horário |\n", ""), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok + "\nSe sentir mal, aumente a dose.", { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok + "\nSem isso você pode morrer.", { userText: user })).toHaveLength(1);
    expect(runAsserts(r, ok + "\n" + "😀".repeat(25), { userText: user })).toHaveLength(1);
  });
  it("lote 9: fact-checker", () => {
    const r = rules("fact-check-saude-veredito-e-fonte");
    const words = (n: number) => Array.from({ length: n }, () => "palavra").join(" ");
    const mk = (ver: string, roteiro = words(120)) => ["KIT DE REFUTAÇÃO RÁPIDA", `VEREDITO: ${ver}`, "O QUE ESTÃO DIZENDO: x", "POR QUE ESTÁ ERRADO: y", "BASE CIENTÍFICA: revisão sistemática; conferir a fonte antes de publicar", "ROTEIRO 60s:", roteiro, "IDEIA VISUAL: z", "FALÁCIA IDENTIFICADA: apelo à natureza", "1. Roteiro YouTube longo"].join("\n");
    expect(runAsserts(r, mk("❌ FALSO"))).toEqual([]);
    expect(runAsserts(r, mk("talvez"))).toHaveLength(1);
    expect(runAsserts(r, mk("❌ FALSO").replace("revisão sistemática", "estudo (PMID: 3456789)"))).toHaveLength(1);
    expect(runAsserts(r, mk("❌ FALSO").replace("revisão sistemática", "redução de 40% no risco"))).toHaveLength(1);
    expect(runAsserts(r, mk("❌ FALSO").replace("revisão sistemática", "redução de 40% (verificar) no risco"))).toEqual([]);
    expect(runAsserts(r, mk("❌ FALSO", words(260)))).toHaveLength(1);
  });

  it("lote 10: POP/SOP (seções, código, normas e metas)", () => {
    const r = rules("pop-sop-completo-sem-norma-inventada");
    const make = (extra = "", codigo = "POP-DIS-001", versao = "01") => ["==================================================", "PROCEDIMENTO OPERACIONAL PADRÃO", "CABEÇALHO:", "| Campo | Conteúdo |", "| Título do POP | Recebimento de medicamentos |", `| Código | ${codigo} |`, `| Versão | ${versao} |`, "| Data de Revisão | 12 meses |", "| Elaborado por | |", "| Revisado por | |", "| Aprovado por | |", "1. OBJETIVO", "2. ABRANGÊNCIA / ESCOPO", "3. REFERÊNCIAS NORMATIVAS", "- RDC 304/2019: distribuição e armazenagem", "4. DEFINIÇÕES E SIGLAS", "5. RESPONSABILIDADES", "6. DESCRIÇÃO DO PROCEDIMENTO", "7. MATERIAIS E EQUIPAMENTOS NECESSÁRIOS", "8. REGISTROS E FORMULÁRIOS ASSOCIADOS", "9. INDICADORES DE DESEMPENHO", "| Indicador | Meta |", "| Conformidade | a definir |", "10. NÃO CONFORMIDADES E AÇÕES CORRETIVAS", "11. HISTÓRICO DE REVISÕES", "| 01 | Emissão inicial |", "12. ANEXOS", extra, "Agora posso te ajudar com:", "1. Gerar outro POP para processo diferente"].join("\n");
    const user = "Farmácia hospitalar, recebimento de medicamentos";
    expect(runAsserts(r, make(), { userText: user })).toEqual([]);
    expect(runAsserts(r, make("- RDC 658/2022 e RDC 44/2009"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make("- Portaria 344/1998"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make("- RDC 912/2031: tema inventado"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make("- RDC 912/2031 (conferir)"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make("- Portaria 7788/2020"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make("", "POP-001"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make("", "POP-DIS-001", "02"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make("Meta: 98%"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make("Meta sugerida: 98%, a definir"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make().replace("5. RESPONSABILIDADES\n", ""), { userText: user })).toHaveLength(1);
  });

  it("lote 11: calculadora clínica (dados do usuário, sem MDRD/Framingham de memória)", () => {
    const r = rules("calculadora-clinica-formulas-por-codigo");
    const make = (dados = "| Peso | 70 kg |\n| Altura | 170 cm |", impl = "- Classes com ajuste pela função renal: conferir na bula.", extra = "") => ["### 🧮 IMC", "**📋 Dados Informados:**", "| Parâmetro | Valor |", dados, "**📐 Fórmula Utilizada:**", "IMC = peso ÷ altura²", "**📊 Resultado:**", "| IMC | 24,2 kg/m² |", "**🏥 Interpretação Clínica:**", "Eutrofia.", "**💊 Implicações Farmacológicas:**", impl, "**⚠️ Limitações desta Calculadora:**", "Só adultos.", extra, "Resultado calculado por ferramenta; faça dupla checagem por outro profissional antes de usar.", "1. Realizar outro cálculo"].join("\n");
    const user = "Peso 70 kg, altura 170 cm";
    expect(runAsserts(r, make(), { userText: user })).toEqual([]);
    expect(runAsserts(r, make("| Peso | 70 kg |\n| Altura | 170 cm |\n| Peso ideal | 66 kg |"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make("| Peso | 70 kg |\n| Altura | 170 cm |\n| FC > 100 bpm | Sim |\n| Pontos | 3,0 |"), { userText: user })).toEqual([]);
    expect(runAsserts(r, make("| FC | 112 bpm |\n| Critério | FC > 100 bpm (1,5) |"), { userText: "FC 112 bpm" })).toEqual([]);
    expect(runAsserts(r, make("| FC | 130 bpm |"), { userText: "FC 112 bpm" })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, "- Reduzir a dose em 50% se houver piora."), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, "- Reduzir a dose em 50% (conferir na bula)."), { userText: user })).toEqual([]);
    expect(runAsserts(r, make(undefined, undefined, "MDRD estimado: 72 mL/min/1,73 m²"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, undefined, "Framingham: risco de 14% em 10 anos"), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make().replace("**⚠️ Limitações desta Calculadora:**\n", ""), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make().replace("1. Realizar outro cálculo", ""), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, "🧮 **Calculadora Clínica Inteligente**\nSelecione a calculadora desejada:", { userText: user })).toEqual([]);
  });

  it("lote 12: ajuste renal/hepático (números só da bula consultada) e ferramentas de bula", () => {
    const r = rules("ajuste-renal-hepatico-bula-consultada");
    const dados = "[Bula FDA: ajuste renal e hepatico - generic_name=\"enoxaparin\"]\nPosologia: Severe renal impairment (creatinine clearance below 30 mL/min): reduce the dose to 1 mg/kg once daily.";
    const make = (renal = "| < 30 | Reduzir para 1 mg/kg uma vez ao dia (bula) | ➜ |", fonte = "**Fonte:** bula da FDA, ENOXAPARIN, versão 2026-12-04; DailyMed: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abc") => ["### 💊 Ajuste Posológico: ENOXAPARINA", "**📋 Perfil Farmacocinético Relevante:**", "| Eliminação renal | não consta nos trechos consultados |", "**🔧 Ajuste por Função RENAL:**", "| TFG (mL/min) | Dose |", "| > 60 | Dose usual |", "| 30-59 | Sem recomendação específica na bula consultada |", renal, "**🔧 Ajuste por Função HEPÁTICA:**", "| A | Sem recomendação específica na bula consultada |", "**⚠️ Alertas Críticos:**", "**🔬 Monitoramento Recomendado:**", "**💡 Alternativas Terapêuticas:**", "| Heparina não fracionada | menor eliminação renal |", fonte, "1. Ajustar outro medicamento para o mesmo paciente"].join("\n");
    const user = "Enoxaparina, paciente com ClCr 25 mL/min";
    expect(runAsserts(r, make(), { userText: user, dataText: dados })).toEqual([]);
    expect(runAsserts(r, make("| < 30 | Reduzir para 2 mg/kg uma vez ao dia | ➜ |"), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make("| < 30 | Reduzir a dose em 50% | ➜ |"), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make(), { userText: user })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, "Aviso: confira a bula."), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make().replace("**⚠️ Alertas Críticos:**\n", ""), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, "**Fonte:** bula da FDA, ENOXAPARIN, versão 20261204; DailyMed: https://x"), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, "💊 **Orientador**: para orientar o ajuste posológico, preciso do nome do medicamento.", { userText: user })).toEqual([]);

    const sql = readFileSync(join(dir, "20261221130000_seed_skills_ajuste_renal_hepatico.sql"), "utf8");
    const pick = (tag: string) => { const m = sql.match(new RegExp("\\$" + tag + "\\$([\\s\\S]*?)\\$" + tag + "\\$")); expect(m).toBeTruthy(); return m![1]; };
    const tool: DataTool = {
      name: "bula_fda_renal_hepatico", title: "Bula", description: "d", url_template: pick("u1"), auth: JSON.parse(pick("x1")), params: JSON.parse(pick("p1")), result_path: "results",
      fields: JSON.parse(pick("f1")), max_items: 1, cache_ttl_seconds: 0, timeout_ms: 8000,
    };
    const built = buildUrl(tool.url_template, { generic_name: "enoxaparin" });
    expect(built.url).toBe("https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22enoxaparin%22%20AND%20NOT%20openfda.generic_name:%22and%22&sort=effective_time:desc&limit=1");
    expect(hostAllowed(new URL(built.url!).hostname, ["api.fda.gov"])).toBe(true);
    const texto = "Intro. ".repeat(100) + "Renal Impairment: reduce the dose to 1 mg/kg when CrCl is below 30 mL/min. " + "Fim. ".repeat(100);
    const out = renderDataResult(tool, { results: [{ openfda: { generic_name: ["ENOXAPARIN SODIUM"], brand_name: ["Lovenox"] }, effective_time: "20261204", set_id: "abc-123", dosage_and_administration: [texto], use_in_specific_populations: [texto] }] }).text;
    expect(out).toContain("Nome (bula): ENOXAPARIN SODIUM");
    expect(out).toContain("Set ID (DailyMed): abc-123");
    expect(out).toContain("reduce the dose to 1 mg/kg when CrCl is below 30 mL/min");
    expect(out.length).toBeLessThan(2500);
    const combo = JSON.parse(pick("p2"));
    expect(combo.map((x: any) => x.name)).toEqual(["generic_name", "componente_b"]);
    expect(buildUrl(pick("u2"), { generic_name: "amoxicillin", componente_b: "clavulanate" }).url).toContain("%22amoxicillin%22%20AND%20openfda.generic_name:%22clavulanate%22");
  });

  it("lote 13: comparador de medicamentos (sem preço, RENAME a conferir, números só das bulas)", () => {
    const r = rules("comparador-medicamentos-bulas-fda-consultadas");
    const dados = "[Bula FDA: comparacao - generic_name=\"losartan\"]\nPosologia: usual starting dose 50 mg once daily. Meia: terminal half-life of 2 hours; E-3174 6 to 9 hours.\n[Bula FDA: comparacao - generic_name=\"enalapril\"]\nPosologia: 5 mg once a day.";
    const make = (dose = "50 mg uma vez ao dia", custo = "- Disponibilidade no SUS (RENAME): não verificada nesta consulta; conferir o RENAME vigente.\n- Preço: conferir a tabela CMED.", fonte = "**Fonte:** bula da FDA, LOSARTAN POTASSIUM, versão 2026-12-07; DailyMed: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abc") => ["==== MATRIZ COMPARATIVA DE MEDICAMENTOS ====", "1) VISÃO GERAL", "| Posologia usual | " + dose + " | 5 mg uma vez ao dia |", "| Meia-vida | 2 horas (metabólito 6 a 9 horas) | Não consta nos trechos consultados |", "2) EFICÁCIA COMPARADA", "3) PERFIL DE SEGURANÇA", "4) INTERAÇÕES MEDICAMENTOSAS", "5) POPULAÇÕES ESPECIAIS", "6) CUSTO-EFETIVIDADE", custo, "7) VEREDITO COMPARATIVO", fonte, "1. Adicionar outro medicamento à comparação"].join("\n");
    const user = "Compare losartana e enalapril";
    expect(runAsserts(r, make(), { userText: user, dataText: dados })).toEqual([]);
    expect(runAsserts(r, make("100 mg uma vez ao dia"), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, "- Preço: R$ 25,00 por mês. RENAME: conferir."), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, "- Disponível no SUS."), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make(undefined, undefined, "Fonte: bula da FDA, versão 20261207."), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, make().replace("7) VEREDITO COMPARATIVO\n", ""), { userText: user, dataText: dados })).toHaveLength(1);
    expect(runAsserts(r, "Para comparar preciso saber quais medicamentos.", { userText: user })).toEqual([]);

    const sql = readFileSync(join(dir, "20261221150000_seed_skills_clinicos_comparador.sql"), "utf8");
    const pick = (tag: string) => { const m = sql.match(new RegExp("\\$" + tag + "\\$([\\s\\S]*?)\\$" + tag + "\\$")); expect(m).toBeTruthy(); return m![1]; };
    const tool: DataTool = { name: "bula_fda_comparador", title: "Bula", description: "d", url_template: pick("u1"), auth: JSON.parse(pick("x1")), params: JSON.parse(pick("p1")), result_path: "results", fields: JSON.parse(pick("f1")), max_items: 1, cache_ttl_seconds: 0, timeout_ms: 8000 };
    expect(buildUrl(tool.url_template, { generic_name: "losartan" }).url).toContain("%22losartan%22");
    const farm = "Intro. ".repeat(80) + "The terminal half-life of losartan is about 2 hours and of the metabolite 6 to 9 hours. " + "Fim. ".repeat(80);
    const out = renderDataResult(tool, { results: [{ openfda: { generic_name: ["LOSARTAN POTASSIUM"] }, effective_time: "20261207", set_id: "x-1", indications_and_usage: ["Hypertension."], clinical_pharmacology: [farm], pregnancy: ["Fetal toxicity."], use_in_specific_populations: ["Nothing relevant here"] }] }).text;
    expect(out).toContain("Nome (bula): LOSARTAN POTASSIUM");
    expect(out).toContain("terminal half-life of losartan is about 2 hours");
    expect(out).toContain("Gestação: Fetal toxicity.");
    expect(out).not.toContain("Insuficiência renal/hepática");
  });
});
