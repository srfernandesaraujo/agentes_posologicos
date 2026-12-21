// Ferramentas determinísticas das skills: funções puras (sem LLM) que o roteador executa por código.
// O modelo só EXTRAI os parâmetros do pedido; a conta é feita aqui. Módulo sem dependências do Deno
// para poder ser testado com vitest e listado no painel admin.
//
// Fórmulas e referências estão documentadas em cada ferramenta. Nada aqui substitui o julgamento clínico:
// todo resultado sai com a fórmula, as entradas e o pedido de dupla checagem.

export interface ToolParam {
  name: string;
  label: string;
  type: "number" | "enum";
  unit?: string;
  options?: string[];
  min?: number; // plausibilidade: fora do intervalo, a ferramenta recusa e pede confirmação
  max?: number;
  description: string;
}

export interface ToolOutput {
  ok: true;
  results: string[]; // linhas "Rótulo = valor unidade"
  formula: string;
  warnings: string[];
}
export type ToolRun = ToolOutput | { ok: false; error: string };

export interface SkillTool {
  name: string;
  title: string;
  description: string;
  params: ToolParam[];
  /** Rótulos dos dados que ainda faltam para calcular (vazio = pode calcular). */
  missing(p: Record<string, any>): string[];
  run(p: Record<string, any>): ToolRun;
}

const has = (v: any) => v !== undefined && v !== null && v !== "" && !(typeof v === "number" && Number.isNaN(v));
const fmt = (n: number, d = 2) => n.toFixed(d).replace(".", ",");
const need = (p: Record<string, any>, fields: Array<[string, string]>) => fields.filter(([k]) => !has(p[k])).map(([, label]) => label);

// ---- Auxiliares exportados (testados) ------------------------------------------------------------

export function bsaMosteller(heightCm: number, weightKg: number): number { return Math.sqrt((heightCm * weightKg) / 3600); }
export function bsaDuBois(heightCm: number, weightKg: number): number { return 0.007184 * Math.pow(heightCm, 0.725) * Math.pow(weightKg, 0.425); }

/** Peso ideal (Devine). Abaixo de 152,4 cm (60 pol) o termo de altura é zerado. */
export function idealBodyWeightKg(heightCm: number, sex: "M" | "F"): number {
  const inchesOver60 = Math.max(0, heightCm / 2.54 - 60);
  return (sex === "M" ? 50 : 45.5) + 2.3 * inchesOver60;
}
export function adjustedBodyWeightKg(actualKg: number, ibwKg: number): number { return ibwKg + 0.4 * (actualKg - ibwKg); }

export function cockcroftGault(age: number, weightKg: number, sex: "M" | "F", scrMgDl: number): number {
  return ((140 - age) * weightKg * (sex === "F" ? 0.85 : 1)) / (72 * scrMgDl);
}

export function renalStageLabel(crcl: number): string {
  if (crcl >= 90) return "função renal normal (≥ 90 mL/min)";
  if (crcl >= 60) return "insuficiência renal leve (60–89 mL/min)";
  if (crcl >= 30) return "insuficiência renal moderada (30–59 mL/min)";
  if (crcl >= 15) return "insuficiência renal grave (15–29 mL/min)";
  return "falência renal (< 15 mL/min)";
}

export function calvertDoseMg(aucTarget: number, gfrMlMin: number, gfrCap = 125): { doseMg: number; gfrUsed: number; capped: boolean } {
  const capped = gfrMlMin > gfrCap;
  const gfrUsed = capped ? gfrCap : gfrMlMin;
  return { doseMg: aucTarget * (gfrUsed + 25), gfrUsed, capped };
}

/** Peso efetivamente usado no Cockcroft-Gault conforme `peso_usado` (precisa de altura para ideal/ajustado). */
export function pesoParaCg(p: Record<string, any>): number {
  if (!(p.altura_cm > 0)) return p.peso_kg;
  const ibw = idealBodyWeightKg(p.altura_cm, p.sexo);
  if (p.peso_usado === "ideal") return ibw;
  if (p.peso_usado === "ajustado") return adjustedBodyWeightKg(p.peso_kg, ibw);
  return p.peso_kg;
}

// Naranjo: pontos por pergunta [sim, não]; "não sei" = 0.
const NARANJO: Array<{ q: string; yes: number; no: number }> = [
  { q: "Há relatos conclusivos prévios desta reação?", yes: 1, no: 0 },
  { q: "O evento surgiu depois da administração do medicamento suspeito?", yes: 2, no: -1 },
  { q: "A reação melhorou ao suspender o medicamento ou ao usar antagonista específico?", yes: 1, no: 0 },
  { q: "A reação reapareceu ao readministrar o medicamento?", yes: 2, no: -1 },
  { q: "Existem causas alternativas que poderiam explicar a reação?", yes: -1, no: 2 },
  { q: "A reação ocorreu com placebo?", yes: -1, no: 1 },
  { q: "O medicamento foi detectado no sangue em concentração tóxica?", yes: 1, no: 0 },
  { q: "A reação foi mais intensa com aumento da dose ou menos intensa com redução?", yes: 1, no: 0 },
  { q: "O paciente teve reação semelhante em exposição anterior ao mesmo medicamento ou a similar?", yes: 1, no: 0 },
  { q: "O evento foi confirmado por evidência objetiva (exame, medida)?", yes: 1, no: 0 },
];
export function naranjoScore(answers: Array<"sim" | "nao" | "nao_sei">): { score: number; category: string } {
  const score = answers.reduce((s, a, i) => s + (a === "sim" ? NARANJO[i].yes : a === "nao" ? NARANJO[i].no : 0), 0);
  const category = score >= 9 ? "definida" : score >= 5 ? "provável" : score >= 1 ? "possível" : "duvidosa";
  return { score, category };
}

// ---- Registro ------------------------------------------------------------------------------------

const P = {
  peso: { name: "peso_kg", label: "peso (kg)", type: "number", unit: "kg", min: 0.3, max: 500, description: "peso atual do paciente em kg" } as ToolParam,
  altura: { name: "altura_cm", label: "altura (cm)", type: "number", unit: "cm", min: 30, max: 250, description: "altura em cm" } as ToolParam,
  idade: { name: "idade_anos", label: "idade (anos)", type: "number", unit: "anos", min: 0, max: 120, description: "idade em anos" } as ToolParam,
  sexo: { name: "sexo", label: "sexo biológico", type: "enum", options: ["M", "F"], description: "sexo biológico: M ou F" } as ToolParam,
  creat: { name: "creatinina_mg_dl", label: "creatinina sérica (mg/dL)", type: "number", unit: "mg/dL", min: 0.1, max: 20, description: "creatinina sérica em mg/dL" } as ToolParam,
};

const calcAsc: SkillTool = {
  name: "calc_asc",
  title: "Superfície corporal (ASC/BSA)",
  description: "Calcula a área de superfície corporal em m² a partir de peso e altura (Mosteller por padrão; Du Bois se pedido).",
  params: [P.peso, P.altura, { name: "formula", label: "fórmula", type: "enum", options: ["mosteller", "dubois"], description: "mosteller (padrão) ou dubois; só informe dubois se o usuário pedir" }],
  missing: (p) => need(p, [["peso_kg", "peso (kg)"], ["altura_cm", "altura (cm)"]]),
  run(p) {
    const du = p.formula === "dubois";
    const v = du ? bsaDuBois(p.altura_cm, p.peso_kg) : bsaMosteller(p.altura_cm, p.peso_kg);
    const warnings = v > 2.2 ? ["ASC acima de 2,2 m²: confira a política do serviço sobre limite de ASC e uso do peso real."] : [];
    return {
      ok: true, results: [`ASC = ${fmt(v)} m²`], warnings,
      formula: du ? "Du Bois: ASC (m²) = 0,007184 × altura(cm)^0,725 × peso(kg)^0,425" : "Mosteller: ASC (m²) = √[(altura(cm) × peso(kg)) / 3600]",
    };
  },
};

const calcClearance: SkillTool = {
  name: "calc_clearance_cg",
  title: "Clearance de creatinina (Cockcroft-Gault)",
  description: "Estima o clearance de creatinina em mL/min. Aceita peso real, ideal ou ajustado (ideal/ajustado exigem altura).",
  params: [P.idade, P.sexo, P.peso, P.creat, P.altura,
    { name: "peso_usado", label: "peso usado", type: "enum", options: ["real", "ideal", "ajustado"], description: "qual peso usar na fórmula; padrão real; só informe ideal/ajustado se o usuário pedir ou o serviço usar" }],
  missing: (p) => need(p, [["idade_anos", "idade (anos)"], ["sexo", "sexo biológico"], ["peso_kg", "peso (kg)"], ["creatinina_mg_dl", "creatinina sérica (mg/dL)"]])
    .concat((p.peso_usado === "ideal" || p.peso_usado === "ajustado") && !has(p.altura_cm) ? ["altura (cm), necessária para peso ideal/ajustado"] : []),
  run(p) {
    const warnings: string[] = [];
    let w = p.peso_kg; let label = "real";
    if (has(p.altura_cm)) {
      const ibw = idealBodyWeightKg(p.altura_cm, p.sexo);
      if (p.peso_usado === "ideal") { w = ibw; label = "ideal"; }
      else if (p.peso_usado === "ajustado") { w = adjustedBodyWeightKg(p.peso_kg, ibw); label = "ajustado"; }
      else if (p.peso_kg > 1.2 * ibw) warnings.push(`Peso real (${fmt(p.peso_kg, 1)} kg) está > 120% do peso ideal (${fmt(ibw, 1)} kg): em obesidade muitos serviços usam peso ajustado (${fmt(adjustedBodyWeightKg(p.peso_kg, ibw), 1)} kg). Confirme a política do serviço.`);
    }
    if (p.idade_anos < 18) warnings.push("Cockcroft-Gault não é validada para menores de 18 anos.");
    if (p.idade_anos > 18 && p.creatinina_mg_dl < 0.6) warnings.push("Creatinina muito baixa (< 0,6 mg/dL) pode superestimar o clearance (baixa massa muscular); alguns serviços adotam piso de 0,7–1,0 mg/dL.");
    const v = cockcroftGault(p.idade_anos, w, p.sexo, p.creatinina_mg_dl);
    return {
      ok: true, warnings,
      results: [`Peso usado (${label}) = ${fmt(w, 1)} kg`, `ClCr = ${fmt(v, 1)} mL/min`, `Classificação = ${renalStageLabel(v)}`],
      formula: "Cockcroft-Gault: ClCr (mL/min) = [(140 − idade) × peso(kg) × (0,85 se sexo feminino)] / (72 × creatinina sérica(mg/dL)). Estimativa; vale para creatinina estável.",
    };
  },
};

const calcCalvert: SkillTool = {
  name: "calc_calvert",
  title: "Dose de carboplatina (fórmula de Calvert)",
  description: "Dose total de carboplatina em mg = AUC alvo × (TFG + 25). AUC aqui é área sob a curva (mg/mL·min), não superfície corporal. A TFG deve ser informada em mL/min (ex.: resultado do Cockcroft-Gault).",
  params: [
    { name: "auc_alvo", label: "AUC alvo (mg/mL·min)", type: "number", unit: "mg/mL·min", min: 1, max: 12, description: "AUC alvo do protocolo (ex.: 5 ou 6)" },
    { name: "tfg_ml_min", label: "TFG/ClCr (mL/min)", type: "number", unit: "mL/min", min: 5, max: 400, description: "TFG ou clearance de creatinina em mL/min, se o usuário já informou o valor" },
    { name: "tfg_max", label: "teto de TFG (mL/min)", type: "number", unit: "mL/min", min: 100, max: 150, description: "só se o serviço adota um teto diferente de 125" },
  ],
  missing: (p) => need(p, [["auc_alvo", "AUC alvo do protocolo"], ["tfg_ml_min", "TFG/clearance de creatinina (mL/min) ou os dados para calculá-lo (idade, sexo, peso, creatinina)"]]),
  run(p) {
    const cap = has(p.tfg_max) ? p.tfg_max : 125;
    const { doseMg, gfrUsed, capped } = calvertDoseMg(p.auc_alvo, p.tfg_ml_min, cap);
    const warnings: string[] = [];
    if (capped) warnings.push(`TFG informada (${fmt(p.tfg_ml_min, 1)} mL/min) excede o teto de ${cap} mL/min; foi usado o teto para evitar superdosagem.`);
    warnings.push("Confirme o método de estimativa da TFG (creatinina padronizada IDMS, teto) e a política do serviço.");
    return {
      ok: true, warnings,
      results: [`TFG usada = ${fmt(gfrUsed, 1)} mL/min`, `Dose de carboplatina = ${fmt(doseMg, 0)} mg`, `Dose máxima teórica para este AUC (teto ${cap}) = ${fmt(p.auc_alvo * (cap + 25), 0)} mg`],
      formula: `Calvert: dose (mg) = AUC alvo × (TFG + 25), com TFG limitada a ${cap} mL/min`,
    };
  },
};

const calcDoseMgKg: SkillTool = {
  name: "calc_dose_mg_kg",
  title: "Dose por peso (mg/kg)",
  description: "Dose total = dose (mg/kg) × peso, com limite opcional de dose máxima.",
  params: [
    { name: "dose_mg_kg", label: "dose (mg/kg)", type: "number", unit: "mg/kg", min: 0.0001, max: 10000, description: "dose prescrita por kg" },
    P.peso,
    { name: "dose_max_mg", label: "dose máxima (mg)", type: "number", unit: "mg", min: 0.0001, max: 1e7, description: "dose máxima absoluta, se informada" },
  ],
  missing: (p) => need(p, [["dose_mg_kg", "dose (mg/kg)"], ["peso_kg", "peso (kg)"]]),
  run(p) {
    const raw = p.dose_mg_kg * p.peso_kg;
    const capped = has(p.dose_max_mg) && raw > p.dose_max_mg;
    return {
      ok: true, warnings: capped ? [`Dose calculada (${fmt(raw)} mg) excede o máximo informado; foi limitada a ${fmt(p.dose_max_mg)} mg.`] : [],
      results: [`Dose total = ${fmt(capped ? p.dose_max_mg : raw)} mg`],
      formula: "dose total (mg) = dose (mg/kg) × peso (kg)" + (has(p.dose_max_mg) ? ", limitada à dose máxima informada" : ""),
    };
  },
};

const calcDoseM2: SkillTool = {
  name: "calc_dose_m2",
  title: "Dose por superfície corporal (mg/m²)",
  description: "Dose total = dose (mg/m²) × ASC. Informe a ASC, ou peso e altura para calculá-la (Mosteller).",
  params: [
    { name: "dose_mg_m2", label: "dose (mg/m²)", type: "number", unit: "mg/m²", min: 0.0001, max: 100000, description: "dose prescrita por m²" },
    { name: "asc_m2", label: "ASC (m²)", type: "number", unit: "m²", min: 0.1, max: 4, description: "superfície corporal em m², se já informada" },
    P.peso, P.altura,
    { name: "dose_max_mg", label: "dose máxima (mg)", type: "number", unit: "mg", min: 0.0001, max: 1e7, description: "dose máxima absoluta, se informada" },
  ],
  missing: (p) => need(p, [["dose_mg_m2", "dose (mg/m²)"]]).concat(has(p.asc_m2) || (has(p.peso_kg) && has(p.altura_cm)) ? [] : ["ASC (m²) ou peso e altura"]),
  run(p) {
    const asc = has(p.asc_m2) ? p.asc_m2 : bsaMosteller(p.altura_cm, p.peso_kg);
    const raw = p.dose_mg_m2 * asc;
    const capped = has(p.dose_max_mg) && raw > p.dose_max_mg;
    return {
      ok: true, warnings: capped ? [`Dose calculada (${fmt(raw)} mg) excede o máximo informado; limitada a ${fmt(p.dose_max_mg)} mg.`] : [],
      results: [`ASC usada = ${fmt(asc)} m²${has(p.asc_m2) ? "" : " (Mosteller)"}`, `Dose total = ${fmt(capped ? p.dose_max_mg : raw)} mg`],
      formula: "dose total (mg) = dose (mg/m²) × ASC (m²)" + (has(p.dose_max_mg) ? ", limitada à dose máxima informada" : ""),
    };
  },
};

const calcInfusao: SkillTool = {
  name: "calc_infusao",
  title: "Velocidade de infusão",
  description: "Converte volume e tempo em mL/h e gotas/min (macrogotas 20 gotas/mL; microgotas 60 gotas/mL).",
  params: [
    { name: "volume_ml", label: "volume (mL)", type: "number", unit: "mL", min: 0.1, max: 10000, description: "volume total a infundir" },
    { name: "tempo_min", label: "tempo (min)", type: "number", unit: "min", min: 1, max: 14400, description: "duração da infusão em minutos (converta horas em minutos)" },
    { name: "equipo", label: "equipo", type: "enum", options: ["macro", "micro"], description: "macro (20 gotas/mL, padrão) ou micro (60 gotas/mL)" },
  ],
  missing: (p) => need(p, [["volume_ml", "volume (mL)"], ["tempo_min", "tempo de infusão"]]),
  run(p) {
    const micro = p.equipo === "micro";
    const mlh = (p.volume_ml / p.tempo_min) * 60;
    const gtt = (p.volume_ml * (micro ? 60 : 20)) / p.tempo_min;
    return {
      ok: true, warnings: ["Confira o fator de gotejamento do equipo realmente usado e se a bomba infusora é exigida para o medicamento."],
      results: [`Velocidade = ${fmt(mlh, 1)} mL/h`, `${micro ? "Microgotas" : "Macrogotas"} = ${fmt(gtt, 0)} gotas/min`],
      formula: `mL/h = volume(mL) ÷ tempo(min) × 60; gotas/min = volume(mL) × ${micro ? 60 : 20} ÷ tempo(min)`,
    };
  },
};

const calcDiluicao: SkillTool = {
  name: "calc_volume_dose",
  title: "Volume a aspirar para uma dose",
  description: "Volume (mL) = dose (mg) ÷ concentração (mg/mL). Não verifica compatibilidade nem estabilidade.",
  params: [
    { name: "dose_mg", label: "dose (mg)", type: "number", unit: "mg", min: 0.0001, max: 1e7, description: "dose desejada em mg" },
    { name: "concentracao_mg_ml", label: "concentração (mg/mL)", type: "number", unit: "mg/mL", min: 0.0001, max: 10000, description: "concentração da solução disponível em mg/mL (ex.: 50 mg/5 mL = 10 mg/mL)" },
  ],
  missing: (p) => need(p, [["dose_mg", "dose (mg)"], ["concentracao_mg_ml", "concentração da solução (mg/mL)"]]),
  run(p) {
    return {
      ok: true, warnings: ["Confira diluente, concentração final máxima, compatibilidade e estabilidade na bula/fonte do serviço."],
      results: [`Volume = ${fmt(p.dose_mg / p.concentracao_mg_ml, 2)} mL`],
      formula: "volume (mL) = dose (mg) ÷ concentração (mg/mL)",
    };
  },
};

// Orientação de extração por pergunta: "não houve" não é "não" (ex.: sem reexposição vale 0, nunca -1).
const NARANJO_HINTS: string[] = [
  "Responda 'sim' se a reação é descrita na bula ou na literatura (conhecimento geral aceito); 'nao' só se for sabidamente não descrita.",
  "Responda 'sim' se a reação começou depois de iniciar o medicamento; 'nao' se começou antes.",
  "Responda 'sim' se melhorou após suspender o medicamento (ou usar antagonista); 'nao' se não melhorou; omita se o medicamento não foi suspenso.",
  "Responda SÓ se o medicamento foi readministrado: 'sim' se a reação reapareceu, 'nao' se não reapareceu. Se o usuário diz que NÃO houve reexposição, OMITA (vale 0); nunca marque 'nao' nesse caso.",
  "Responda 'nao' se o usuário disse que não há outras causas identificadas ou que as excluiu (ex.: exames negativos); 'sim' se existem causas alternativas; omita se não informado.",
  "Responda só se foi usado placebo; senão omita.",
  "Responda só se foi dosado o nível sérico do fármaco: 'sim' se tóxico, 'nao' se não; senão omita.",
  "Responda só se o usuário informou que a reação variou com a dose; senão omita.",
  "Responda 'sim' se o usuário relatou reação prévia ao mesmo fármaco ou a similar; 'nao' se disse que não teve; senão omita.",
  "Responda 'sim' se há exame ou medida objetiva que confirma a reação (ex.: transaminases ou bilirrubina elevadas, ECG, imagem, hemograma); 'nao' se só há sintomas relatados; omita se nada foi dito.",
];
const naranjoParams: ToolParam[] = NARANJO.map((n, i) => ({
  name: `q${i + 1}`, label: `Naranjo ${i + 1}: ${n.q}`, type: "enum" as const, options: ["sim", "nao", "nao_sei"],
  description: `${n.q} ${NARANJO_HINTS[i]}`,
}));
const calcNaranjo: SkillTool = {
  name: "calc_naranjo",
  title: "Escala de causalidade de Naranjo (RAM)",
  description: "Pontua as 10 perguntas da escala de Naranjo e classifica a causalidade (definida ≥ 9, provável 5–8, possível 1–4, duvidosa ≤ 0). Só inclua respostas que o usuário informou.",
  params: naranjoParams,
  // Pergunta sem dado vale "não sei" (0 ponto): só bloqueia se nenhuma foi respondida, para não travar o relatório do agente.
  missing: (p) => (naranjoParams.some((q) => has(p[q.name])) ? [] : ["ao menos uma resposta da escala"]),
  run(p) {
    const answers = naranjoParams.map((q) => (has(p[q.name]) ? p[q.name] : "nao_sei") as "sim" | "nao" | "nao_sei");
    const { score, category } = naranjoScore(answers);
    const unknown = answers.map((a, i) => (a === "nao_sei" ? i + 1 : 0)).filter(Boolean);
    const itens = answers.map((a, i) => {
      const pts = a === "sim" ? NARANJO[i].yes : a === "nao" ? NARANJO[i].no : 0;
      return `Pergunta ${i + 1} = ${a === "sim" ? "Sim" : a === "nao" ? "Não" : "Desconhecido"} (${pts > 0 ? "+" : ""}${pts})`;
    });
    return {
      ok: true,
      warnings: [
        "Respostas \"não sei\" valem 0 ponto. A escala apoia a avaliação; não substitui o julgamento clínico.",
        ...(unknown.length ? [`Perguntas sem dado informado (contadas como Desconhecido, 0 ponto): ${unknown.join(", ")}.`] : []),
      ],
      results: [...itens, `Pontuação = ${score}`, `Causalidade = ${category}`],
      formula: "Naranjo et al. (1981): soma dos pontos das 10 perguntas; ≥ 9 definida, 5–8 provável, 1–4 possível, ≤ 0 duvidosa",
    };
  },
};


// ---- Lote clínico: escores e função orgânica (fórmulas publicadas, sem interpretação de conduta) -----------

/** CKD-EPI 2021 (creatinina, sem raça), mL/min/1,73 m². Inker et al., NEJM 2021. */
export function ckdEpi2021(age: number, sex: "M" | "F", scrMgDl: number): number {
  const k = sex === "F" ? 0.7 : 0.9;
  const a = sex === "F" ? -0.241 : -0.302;
  const r = scrMgDl / k;
  return 142 * Math.pow(Math.min(r, 1), a) * Math.pow(Math.max(r, 1), -1.2) * Math.pow(0.9938, age) * (sex === "F" ? 1.012 : 1);
}

const yn = (name: string, label: string, description: string): ToolParam =>
  ({ name, label, type: "enum", options: ["sim", "nao"], description: `${description} Responda só se o usuário informou; senão omita.` });
const isYes = (v: any) => v === "sim";
const sexParam: ToolParam = { name: "sexo", label: "sexo", type: "enum", options: ["M", "F"], description: "sexo biológico: M ou F" };
const ageParam = (max = 120): ToolParam => ({ name: "idade", label: "idade (anos)", type: "number", unit: "anos", min: 0, max, description: "idade em anos completos" });

const calcCkdEpi: SkillTool = {
  name: "calc_ckd_epi",
  title: "TFG estimada CKD-EPI 2021 (creatinina)",
  description: "Taxa de filtração glomerular estimada (mL/min/1,73 m²) pela equação CKD-EPI 2021 sem raça. Diferente de Cockcroft-Gault (mL/min): serve para estadiamento de DRC, não para ajuste de dose por bula.",
  params: [ageParam(120), sexParam,
    { name: "creatinina_mg_dl", label: "creatinina sérica (mg/dL)", type: "number", unit: "mg/dL", min: 0.2, max: 15, description: "creatinina sérica em mg/dL" }],
  missing: (p) => need(p, [["idade", "idade (anos)"], ["sexo", "sexo"], ["creatinina_mg_dl", "creatinina sérica (mg/dL)"]]),
  run(p) {
    const e = ckdEpi2021(p.idade, p.sexo, p.creatinina_mg_dl);
    const stage = e >= 90 ? "G1 (≥ 90)" : e >= 60 ? "G2 (60–89)" : e >= 45 ? "G3a (45–59)" : e >= 30 ? "G3b (30–44)" : e >= 15 ? "G4 (15–29)" : "G5 (< 15)";
    return {
      ok: true,
      warnings: ["Estimativa normalizada por 1,73 m² (não por peso). Para ajuste de dose, confira qual medida a bula do fármaco usa (Cockcroft-Gault é a mais comum). Vale para creatinina estável."],
      results: [`TFG (CKD-EPI 2021) = ${fmt(e, 1)} mL/min/1,73 m²`, `Categoria de TFG (KDIGO) = ${stage}`],
      formula: "142 × mín(Scr/κ,1)^α × máx(Scr/κ,1)^−1,200 × 0,9938^idade × 1,012 (se mulher); κ = 0,7 (F) / 0,9 (M); α = −0,241 (F) / −0,302 (M)",
    };
  },
};

const chaParams: ToolParam[] = [
  yn("icc", "insuficiência cardíaca / disfunção de VE", "insuficiência cardíaca ou disfunção ventricular esquerda"),
  yn("has", "hipertensão arterial", "hipertensão arterial"),
  ageParam(120),
  yn("dm", "diabetes mellitus", "diabetes mellitus"),
  yn("avc", "AVC/AIT/tromboembolismo prévio", "AVC, AIT ou tromboembolismo sistêmico prévio"),
  yn("vascular", "doença vascular (IAM prévio, DAP, placa aórtica)", "infarto prévio, doença arterial periférica ou placa aórtica"),
  sexParam,
];
const calcCha: SkillTool = {
  name: "calc_cha2ds2vasc",
  title: "CHA₂DS₂-VASc (risco de AVC na fibrilação atrial)",
  description: "Pontua CHA₂DS₂-VASc na fibrilação atrial não valvar. Só inclua fatores que o usuário informou; fator omitido bloqueia o cálculo.",
  params: chaParams,
  missing: (p) => chaParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const parts: Array<[string, number]> = [
      ["ICC", isYes(p.icc) ? 1 : 0], ["HAS", isYes(p.has) ? 1 : 0],
      ["Idade ≥ 75", p.idade >= 75 ? 2 : 0], ["DM", isYes(p.dm) ? 1 : 0], ["AVC/AIT/TE", isYes(p.avc) ? 2 : 0],
      ["Doença vascular", isYes(p.vascular) ? 1 : 0], ["Idade 65–74", p.idade >= 65 && p.idade < 75 ? 1 : 0], ["Sexo feminino", p.sexo === "F" ? 1 : 0],
    ];
    const score = parts.reduce((a, [, v]) => a + v, 0);
    return {
      ok: true,
      warnings: ["Escore é apoio à decisão sobre anticoagulação; a indicação final considera também risco de sangramento (ex.: HAS-BLED) e as diretrizes vigentes. Não vale para estenose mitral moderada/grave nem válvula mecânica."],
      results: [`CHA₂DS₂-VASc = ${score}`, `Componentes pontuados = ${parts.filter(([, v]) => v).map(([n, v]) => `${n} (${v})`).join(", ") || "nenhum"}`],
      formula: "ICC 1 + HAS 1 + idade ≥ 75 = 2 + DM 1 + AVC/AIT/TE 2 + doença vascular 1 + idade 65–74 = 1 + sexo feminino 1 (Lip et al., 2010)",
    };
  },
};

const hasbledParams: ToolParam[] = [
  yn("pas_maior_160", "pressão sistólica > 160 mmHg (não controlada)", "hipertensão não controlada, PAS > 160 mmHg"),
  yn("renal", "disfunção renal (diálise, transplante ou creatinina > 2,26 mg/dL)", "disfunção renal: diálise, transplante ou creatinina ≥ 2,26 mg/dL"),
  yn("hepatica", "disfunção hepática (cirrose, bilirrubina > 2× ou transaminases > 3× o limite)", "cirrose ou bilirrubina > 2× e AST/ALT > 3× o limite superior"),
  yn("avc", "AVC prévio", "AVC prévio"),
  yn("sangramento", "sangramento maior prévio ou predisposição", "sangramento prévio, predisposição ou anemia"),
  yn("inr_labil", "INR lábil (TTR < 60%)", "INR instável ou tempo na faixa terapêutica < 60% (só se em uso de varfarina)"),
  ageParam(120),
  yn("antiplaquetario_ains", "uso de antiplaquetário ou AINE", "uso concomitante de antiplaquetário ou AINE"),
  yn("alcool", "álcool (≥ 8 doses/semana)", "uso excessivo de álcool"),
];
const calcHasbled: SkillTool = {
  name: "calc_hasbled",
  title: "HAS-BLED (risco de sangramento em anticoagulação)",
  description: "Pontua HAS-BLED. Só inclua itens que o usuário informou; item omitido bloqueia o cálculo.",
  params: hasbledParams,
  missing: (p) => hasbledParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const parts: Array<[string, boolean]> = [
      ["Hipertensão não controlada", isYes(p.pas_maior_160)], ["Disfunção renal", isYes(p.renal)], ["Disfunção hepática", isYes(p.hepatica)],
      ["AVC prévio", isYes(p.avc)], ["Sangramento prévio", isYes(p.sangramento)], ["INR lábil", isYes(p.inr_labil)],
      ["Idade > 65", p.idade > 65], ["Antiplaquetário/AINE", isYes(p.antiplaquetario_ains)], ["Álcool", isYes(p.alcool)],
    ];
    const score = parts.filter(([, v]) => v).length;
    return {
      ok: true,
      warnings: ["Pontuação ≥ 3 sinaliza risco elevado e pede atenção aos fatores modificáveis; não é, por si, motivo para suspender anticoagulação."],
      results: [`HAS-BLED = ${score}`, `Itens pontuados = ${parts.filter(([, v]) => v).map(([n]) => n).join(", ") || "nenhum"}`],
      formula: "1 ponto para cada: hipertensão (PAS > 160), disfunção renal, disfunção hepática, AVC, sangramento, INR lábil, idade > 65, fármacos (antiplaquetário/AINE), álcool (Pisters et al., 2010)",
    };
  },
};

const curbParams: ToolParam[] = [
  yn("confusao", "confusão mental de início recente", "confusão mental nova"),
  { name: "ureia_mg_dl", label: "ureia (mg/dL) ou BUN", type: "number", unit: "mg/dL de ureia", min: 5, max: 500, description: "ureia sérica em mg/dL (se o usuário deu BUN, multiplique por 2,14; se mmol/L, multiplique por 6,0)" },
  { name: "fr", label: "frequência respiratória (irpm)", type: "number", unit: "irpm", min: 4, max: 80, description: "frequência respiratória" },
  { name: "pas", label: "pressão sistólica (mmHg)", type: "number", unit: "mmHg", min: 40, max: 300, description: "pressão arterial sistólica" },
  { name: "pad", label: "pressão diastólica (mmHg)", type: "number", unit: "mmHg", min: 20, max: 200, description: "pressão arterial diastólica" },
  ageParam(120),
];
const calcCurb: SkillTool = {
  name: "calc_curb65",
  title: "CURB-65 (gravidade da pneumonia comunitária)",
  description: "Pontua CURB-65 (confusão, ureia > 42 mg/dL, FR ≥ 30, PA baixa, idade ≥ 65).",
  params: curbParams,
  missing: (p) => curbParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const parts: Array<[string, boolean]> = [
      ["Confusão", isYes(p.confusao)], ["Ureia > 42 mg/dL", p.ureia_mg_dl > 42], ["FR ≥ 30", p.fr >= 30],
      ["PA baixa (PAS < 90 ou PAD ≤ 60)", p.pas < 90 || p.pad <= 60], ["Idade ≥ 65", p.idade >= 65],
    ];
    const score = parts.filter(([, v]) => v).length;
    const risk = score <= 1 ? "baixo risco (0–1)" : score === 2 ? "risco intermediário (2)" : "alto risco (≥ 3)";
    return {
      ok: true,
      warnings: ["Escore apoia a decisão sobre o local de tratamento; considere também saturação, comorbidades e contexto social. Não define antibiótico."],
      results: [`CURB-65 = ${score}`, `Estratificação = ${risk}`, `Itens pontuados = ${parts.filter(([, v]) => v).map(([n]) => n).join(", ") || "nenhum"}`],
      formula: "1 ponto cada: confusão, ureia > 7 mmol/L (≈ 42 mg/dL), FR ≥ 30, PAS < 90 ou PAD ≤ 60, idade ≥ 65 (Lim et al., Thorax 2003)",
    };
  },
};

const cpParams: ToolParam[] = [
  { name: "bilirrubina_mg_dl", label: "bilirrubina total (mg/dL)", type: "number", unit: "mg/dL", min: 0.1, max: 60, description: "bilirrubina total" },
  { name: "albumina_g_dl", label: "albumina (g/dL)", type: "number", unit: "g/dL", min: 0.5, max: 6, description: "albumina sérica" },
  { name: "inr", label: "INR", type: "number", min: 0.5, max: 10, description: "INR" },
  { name: "ascite", label: "ascite", type: "enum", options: ["ausente", "leve_ou_controlada", "moderada_a_grave"], description: "ascite: ausente, leve/controlada com diurético, ou moderada a grave/refratária" },
  { name: "encefalopatia", label: "encefalopatia hepática", type: "enum", options: ["ausente", "grau_1_2", "grau_3_4"], description: "encefalopatia: ausente, grau 1–2 (ou controlada com medicação), grau 3–4" },
];
const calcChildPugh: SkillTool = {
  name: "calc_child_pugh",
  title: "Child-Pugh (cirrose)",
  description: "Pontua Child-Pugh (bilirrubina, albumina, INR, ascite, encefalopatia) e classifica A/B/C. Todos os 5 itens são necessários.",
  params: cpParams,
  missing: (p) => cpParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const bili = p.bilirrubina_mg_dl < 2 ? 1 : p.bilirrubina_mg_dl <= 3 ? 2 : 3;
    const alb = p.albumina_g_dl > 3.5 ? 1 : p.albumina_g_dl >= 2.8 ? 2 : 3;
    const inr = p.inr < 1.7 ? 1 : p.inr <= 2.3 ? 2 : 3;
    const asc = p.ascite === "ausente" ? 1 : p.ascite === "leve_ou_controlada" ? 2 : 3;
    const enc = p.encefalopatia === "ausente" ? 1 : p.encefalopatia === "grau_1_2" ? 2 : 3;
    const score = bili + alb + inr + asc + enc;
    const cls = score <= 6 ? "A (5–6)" : score <= 9 ? "B (7–9)" : "C (10–15)";
    return {
      ok: true,
      warnings: ["Ajuste de dose por Child-Pugh depende da bula/fonte de cada fármaco: este resultado só classifica a função hepática."],
      results: [`Child-Pugh = ${score} pontos`, `Classe = ${cls}`, `Por item = bilirrubina ${bili}, albumina ${alb}, INR ${inr}, ascite ${asc}, encefalopatia ${enc}`],
      formula: "bilirrubina < 2 / 2–3 / > 3 = 1/2/3; albumina > 3,5 / 2,8–3,5 / < 2,8 = 1/2/3; INR < 1,7 / 1,7–2,3 / > 2,3 = 1/2/3; ascite e encefalopatia 1/2/3 (Pugh et al., 1973)",
    };
  },
};

/** MELD (UNOS 2016) e MELD-Na. Limites: valores < 1 viram 1; creatinina máx. 4; Na entre 125 e 137. */
export function meld(bili: number, inr: number, cr: number, dialysis: boolean): number {
  const b = Math.max(1, bili), i = Math.max(1, inr);
  const c = dialysis ? 4 : Math.min(4, Math.max(1, cr));
  return Math.round(3.78 * Math.log(b) + 11.2 * Math.log(i) + 9.57 * Math.log(c) + 6.43);
}
export function meldNa(meldScore: number, na: number): number {
  const n = Math.min(137, Math.max(125, na));
  return Math.round(meldScore + 1.32 * (137 - n) - 0.033 * meldScore * (137 - n));
}
const meldParams: ToolParam[] = [
  { name: "bilirrubina_mg_dl", label: "bilirrubina total (mg/dL)", type: "number", unit: "mg/dL", min: 0.1, max: 60, description: "bilirrubina total" },
  { name: "inr", label: "INR", type: "number", min: 0.5, max: 10, description: "INR" },
  { name: "creatinina_mg_dl", label: "creatinina sérica (mg/dL)", type: "number", unit: "mg/dL", min: 0.2, max: 15, description: "creatinina sérica" },
  { name: "sodio_meq_l", label: "sódio (mEq/L), opcional para MELD-Na", type: "number", unit: "mEq/L", min: 100, max: 170, description: "sódio sérico; omita se não informado" },
  yn("dialise", "diálise ≥ 2× na última semana", "diálise duas ou mais vezes na última semana"),
];
const calcMeld: SkillTool = {
  name: "calc_meld",
  title: "MELD e MELD-Na (gravidade na hepatopatia)",
  description: "Calcula MELD (bilirrubina, INR, creatinina) e, se houver sódio, MELD-Na. Informe diálise se o usuário disse; sem essa informação o cálculo assume que não houve.",
  params: meldParams,
  missing: (p) => need(p, [["bilirrubina_mg_dl", "bilirrubina total (mg/dL)"], ["inr", "INR"], ["creatinina_mg_dl", "creatinina sérica (mg/dL)"]]),
  run(p) {
    const dial = isYes(p.dialise);
    const m = meld(p.bilirrubina_mg_dl, p.inr, p.creatinina_mg_dl, dial);
    const res = [`MELD = ${m}`];
    const warnings = ["Escala usada para priorização em transplante e prognóstico; não orienta ajuste de dose. Valores abaixo de 1 foram tratados como 1 e a creatinina limitada a 4 mg/dL."];
    if (!has(p.dialise)) warnings.push("Diálise não informada: assumido que não houve.");
    if (has(p.sodio_meq_l)) res.push(`MELD-Na = ${meldNa(m, p.sodio_meq_l)}`);
    else warnings.push("Sódio não informado: MELD-Na não calculado.");
    return {
      ok: true, warnings, results: res,
      formula: "MELD = 3,78·ln(bili) + 11,2·ln(INR) + 9,57·ln(Cr) + 6,43; MELD-Na = MELD + 1,32·(137−Na) − 0,033·MELD·(137−Na), Na limitado a 125–137 (Kamath 2001; UNOS 2016)",
    };
  },
};


/** Schwartz bedside (CKiD 2009): TFG pediátrica em mL/min/1,73 m². Schwartz et al., JASN 2009. */
export function schwartzBedside(heightCm: number, scrMgDl: number): number { return (0.413 * heightCm) / scrMgDl; }
const calcSchwartz: SkillTool = {
  name: "calc_schwartz",
  title: "TFG pediátrica (Schwartz bedside, CKiD 2009)",
  description: "TFG estimada em criança/adolescente: 0,413 × altura (cm) ÷ creatinina (mg/dL). Derivada para 1–16 anos com DRC leve a moderada. Informe a idade para o aviso de faixa.",
  params: [
    { name: "altura_cm", label: "altura (cm)", type: "number", unit: "cm", min: 40, max: 210, description: "altura em cm" },
    { name: "creatinina_mg_dl", label: "creatinina sérica (mg/dL)", type: "number", unit: "mg/dL", min: 0.1, max: 15, description: "creatinina sérica em mg/dL" },
    { name: "idade", label: "idade (anos)", type: "number", unit: "anos", min: 0, max: 30, description: "idade em anos (use fração para lactentes, ex.: 6 meses = 0.5); omita se não informada" },
  ],
  missing: (p) => need(p, [["altura_cm", "altura (cm)"], ["creatinina_mg_dl", "creatinina sérica (mg/dL)"]]),
  run(p) {
    const e = schwartzBedside(p.altura_cm, p.creatinina_mg_dl);
    const warnings = ["Estimativa normalizada por 1,73 m². Vale para creatinina estável e método de dosagem enzimático ou calibrado (IDMS). Para dose de fármaco, confira qual medida a bula usa."];
    if (has(p.idade)) {
      if (p.idade < 1) warnings.push("Idade < 1 ano: fora da faixa de derivação (1–16 anos); a estimativa é menos confiável em lactentes.");
      else if (p.idade > 16) warnings.push("Idade > 16 anos: a equação bedside subestima a TFG em adolescentes mais velhos e jovens adultos; a equação CKiD U25 é preferida até 25 anos.");
    } else warnings.push("Idade não informada: confirme que o paciente tem entre 1 e 16 anos (faixa de derivação).");
    return {
      ok: true, warnings, results: [`TFG (Schwartz bedside) = ${fmt(e, 1)} mL/min/1,73 m²`],
      formula: "eGFR = 0,413 × altura (cm) ÷ creatinina sérica (mg/dL) (Schwartz et al., 2009)",
    };
  },
};


/** CKiD U25 (creatinina), 1–25 anos. κ por sexo e idade conforme NIDDK (revisado em maio/2025); altura em metros. */
export function ckidU25Kappa(age: number, sex: "M" | "F"): number {
  if (age >= 18) return sex === "F" ? 41.4 : 50.8;
  if (age >= 12) return sex === "F" ? 36.1 * Math.pow(1.023, age - 12) : 39.0 * Math.pow(1.045, age - 12);
  return (sex === "F" ? 36.1 : 39.0) * Math.pow(1.008, age - 12);
}
export function ckidU25(age: number, sex: "M" | "F", heightCm: number, scrMgDl: number): number {
  return ckidU25Kappa(age, sex) * (heightCm / 100 / scrMgDl);
}
const calcU25: SkillTool = {
  name: "calc_ckid_u25",
  title: "TFG pediátrica e jovem (CKiD U25, creatinina)",
  description: "TFG estimada de 1 a 25 anos pela equação CKiD U25 (creatinina): κ × altura(m) ÷ creatinina(mg/dL), com κ por sexo e idade. Preferida à Schwartz bedside em adolescentes e jovens adultos.",
  params: [
    { name: "idade", label: "idade (anos)", type: "number", unit: "anos", min: 1, max: 25, description: "idade em anos (pode ser fracionada, ex.: 8,5)" },
    sexParamU25(),
    { name: "altura_cm", label: "altura (cm)", type: "number", unit: "cm", min: 60, max: 210, description: "altura em cm" },
    { name: "creatinina_mg_dl", label: "creatinina sérica (mg/dL)", type: "number", unit: "mg/dL", min: 0.1, max: 15, description: "creatinina sérica em mg/dL" },
  ],
  missing: (p) => need(p, [["idade", "idade (anos)"], ["sexo", "sexo"], ["altura_cm", "altura (cm)"], ["creatinina_mg_dl", "creatinina sérica (mg/dL)"]]),
  run(p) {
    if (p.idade > 25.999) return { ok: false, error: "A equação CKiD U25 vale de 1 a 25 anos." };
    const e = ckidU25(p.idade, p.sexo, p.altura_cm, p.creatinina_mg_dl);
    return {
      ok: true,
      warnings: [
        "Estimativa normalizada por 1,73 m². Vale para creatinina estável, de preferência dosada por método enzimático.",
        "Segundo o NIDDK, a validade foi demonstrada para TFG estimada ≥ 75 mL/min/1,73 m² em crianças e jovens europeus saudáveis; abaixo disso, interprete com cautela.",
        "Para dose de fármaco, confira qual medida a bula usa (Cockcroft-Gault é a mais comum em adultos).",
      ],
      results: [`TFG (CKiD U25) = ${fmt(e, 1)} mL/min/1,73 m²`, `κ usado = ${fmt(ckidU25Kappa(p.idade, p.sexo), 2)}`],
      formula: "eGFR = κ × altura(m) ÷ creatinina(mg/dL); κ F: 36,1×1,008^(idade−12) (1 a <12), 36,1×1,023^(idade−12) (12 a <18), 41,4 (18–25); κ M: 39,0×1,008^(idade−12), 39,0×1,045^(idade−12), 50,8 (CKiD U25, NIDDK)",
    };
  },
};
function sexParamU25(): ToolParam { return { name: "sexo", label: "sexo", type: "enum", options: ["M", "F"], description: "sexo biológico: M ou F" }; }

// ---- Tamanho amostral ------------------------------------------------------------------------------
// Fórmulas clássicas (aproximação normal), as mesmas do agente "Mestre em Cálculo Amostral": Cohen (1988); Fleiss, Levin & Paik (2003);
// Schoenfeld (1983). O Z vem do quantil exato da normal (algoritmo AS241 de Wichura), não de tabela arredondada.

/** Quantil da normal padrão (AS241, precisão ~1e-16). p entre 0 e 1, exclusive. */
export function zQuantile(p: number): number {
  if (!(p > 0 && p < 1)) return NaN;
  const q = p - 0.5;
  if (Math.abs(q) <= 0.425) {
    const r = 0.180625 - q * q;
    return q * (((((((r * 2509.0809287301226727 + 33430.575583588128105) * r + 67265.770927008700853) * r + 45921.953931549871457) * r + 13731.693765509461125) * r + 1971.5909503065514427) * r + 133.14166789178437745) * r + 3.387132872796366608)
      / (((((((r * 5226.495278852545925 + 28729.085735721942674) * r + 39307.89580009271061) * r + 21213.794301586595867) * r + 5394.1960214247511077) * r + 687.1870074920579083) * r + 42.313330701600911252) * r + 1);
  }
  let r = q < 0 ? p : 1 - p;
  r = Math.sqrt(-Math.log(r));
  let val: number;
  if (r <= 5) {
    r -= 1.6;
    val = (((((((r * 7.7454501427834140764e-4 + 0.0227238449892691845833) * r + 0.24178072517745061177) * r + 1.27045825245236838258) * r + 3.64784832476320460504) * r + 5.7694972214606914055) * r + 4.6303378461565452959) * r + 1.42343711074968357734)
      / (((((((r * 1.05075007164441684324e-9 + 5.475938084995344946e-4) * r + 0.0151986665636164571966) * r + 0.14810397642748007459) * r + 0.68976733498510000455) * r + 1.6763848301838038494) * r + 2.05319162663775882187) * r + 1);
  } else {
    r -= 5;
    val = (((((((r * 2.01033439929228813265e-7 + 2.71155556874348757815e-5) * r + 0.0012426609473880784386) * r + 0.026532189526576123093) * r + 0.29656057182850489123) * r + 1.7848265399172913358) * r + 5.4637849111641143699) * r + 6.6579046435011037772)
      / (((((((r * 2.04426310338993978564e-15 + 1.4215117583164458887e-7) * r + 1.8463183175100546818e-5) * r + 7.868691311456132591e-4) * r + 0.0148753612908506148525) * r + 0.13692988092273580531) * r + 0.59983220655588793769) * r + 1);
  }
  return q < 0 ? -val : val;
}

interface SampleOpts { alfaPct: number; poderPct?: number; caudas: "bicaudal" | "unicaudal" }
const zAlfa = (o: SampleOpts) => zQuantile(1 - (o.caudas === "unicaudal" ? o.alfaPct / 100 : o.alfaPct / 200));
const zPoder = (o: SampleOpts) => zQuantile(o.poderPct! / 100);

export function nProportionEstimate(p: number, d: number, alfaPct: number, popN?: number): { n: number; nAdj: number | null; z: number } {
  const z = zQuantile(1 - alfaPct / 200);
  const n = (z * z * p * (1 - p)) / (d * d);
  return { n, z, nAdj: popN && popN > 1 ? n / (1 + (n - 1) / popN) : null };
}
export function nTwoProportions(p1: number, p2: number, o: SampleOpts): number {
  const pb = (p1 + p2) / 2;
  const a = zAlfa(o) * Math.sqrt(2 * pb * (1 - pb)) + zPoder(o) * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return (a * a) / ((p1 - p2) ** 2);
}
export function nTwoMeans(delta: number, sd: number, o: SampleOpts): number { return (2 * sd * sd * (zAlfa(o) + zPoder(o)) ** 2) / (delta * delta); }
export function nPairedMeans(delta: number, sdDiff: number, o: SampleOpts): number { return ((zAlfa(o) + zPoder(o)) ** 2 * sdDiff * sdDiff) / (delta * delta); }
export function nCorrelation(r: number, o: SampleOpts): number { const c = 0.5 * Math.log((1 + r) / (1 - r)); return ((zAlfa(o) + zPoder(o)) / c) ** 2 + 3; }
export function eventsSchoenfeld(hr: number, o: SampleOpts, k = 1): number { return ((1 + k) ** 2 * (zAlfa(o) + zPoder(o)) ** 2) / (k * Math.log(hr) ** 2); }

const SP = {
  alfa: { name: "alfa_pct", label: "nível de significância α (%)", type: "number", unit: "%", min: 0.1, max: 20, description: "α em porcentagem: 5 para 5%, 1 para 1%" } as ToolParam,
  poder: { name: "poder_pct", label: "poder estatístico (%)", type: "number", unit: "%", min: 50, max: 99.9, description: "poder (1−β) em porcentagem: 80 para 80%, 90 para 90%" } as ToolParam,
  caudas: { name: "caudas", label: "teste", type: "enum", options: ["bicaudal", "unicaudal"], description: "bicaudal (padrão) ou unicaudal; só informe unicaudal se o usuário pedir" } as ToolParam,
  perdas: { name: "perdas_pct", label: "perdas esperadas (%)", type: "number", unit: "%", min: 0, max: 80, description: "taxa de perdas/recusas esperada em porcentagem (opcional)" } as ToolParam,
  aloc: { name: "razao_alocacao", label: "razão de alocação n2/n1", type: "number", min: 0.1, max: 10, description: "n2/n1; 1 para grupos iguais (opcional, padrão 1)" } as ToolParam,
};
const sampleOpts = (p: Record<string, any>): SampleOpts => ({ alfaPct: p.alfa_pct, poderPct: p.poder_pct, caudas: p.caudas === "unicaudal" ? "unicaudal" : "bicaudal" });
const sampleHeader = (o: SampleOpts) => `Z(α) = ${fmt(zAlfa(o), 4)} (${o.caudas}); Z(poder) = ${fmt(zPoder(o), 4)}`;

/** Aplica alocação desigual e perdas ao n por grupo (1:1). Devolve linhas de resultado. */
function twoGroupResults(n11: number, p: Record<string, any>): { results: string[]; warnings: string[]; notes: string[] } {
  const k = has(p.razao_alocacao) ? p.razao_alocacao : 1;
  const results: string[] = [];
  const warnings: string[] = [];
  const base = Math.ceil(n11);
  results.push(`n por grupo (alocação 1:1, sem perdas) = ${fmt(n11, 2)} → ${base}`);
  let n1 = n11, n2 = n11;
  if (k !== 1) {
    n1 = (n11 * (1 + k) ** 2) / (4 * k); n2 = k * n1;
    results.push(`Alocação ${fmt(k, 2)}:1 → n1 = ${Math.ceil(n1)}, n2 = ${Math.ceil(n2)}`);
    warnings.push("Para comparar proporções, o ajuste de alocação desigual (1+k)²/(4k) é uma aproximação; confirme em software se a razão for muito diferente de 1.");
  }
  let f1 = Math.ceil(n1), f2 = Math.ceil(n2);
  if (has(p.perdas_pct) && p.perdas_pct > 0) {
    f1 = Math.ceil(f1 / (1 - p.perdas_pct / 100)); f2 = Math.ceil(f2 / (1 - p.perdas_pct / 100));
    results.push(`Com ${fmt(p.perdas_pct, 1)}% de perdas: n1 = ${f1}, n2 = ${f2}`);
  }
  results.push(`**Total final = ${f1 + f2}** (grupo 1: ${f1}; grupo 2: ${f2})`);
  if (base < 30) warnings.push("n por grupo abaixo de 30: a aproximação normal é frágil; considere métodos exatos ou t de Student.");
  return { results, warnings, notes: [] };
}

const calcAmostraProporcao: SkillTool = {
  name: "calc_amostra_proporcao", title: "Tamanho amostral: estimar uma proporção/prevalência",
  description: "Calcula n para estimar uma proporção (prevalência) com margem de erro, com correção opcional de população finita.",
  params: [
    { name: "p_esperada_pct", label: "prevalência esperada (%)", type: "number", unit: "%", min: 0.1, max: 99.9, description: "prevalência esperada em %. Se o usuário disser 'não sei', use 50 (conservador) só se ele pedir" },
    { name: "margem_erro_pp", label: "margem de erro (pontos percentuais)", type: "number", unit: "pp", min: 0.1, max: 50, description: "precisão desejada em pontos percentuais (5 para ±5%)" },
    { ...SP.alfa, description: "α em %: 5 equivale a 95% de confiança" },
    { name: "populacao_n", label: "população-alvo (N)", type: "number", min: 2, max: 1e9, description: "tamanho da população finita, se conhecida (opcional)" },
    SP.perdas,
  ],
  missing: (p) => need(p, [["p_esperada_pct", "prevalência esperada"], ["margem_erro_pp", "margem de erro"], ["alfa_pct", "nível de significância α"]]),
  run(p) {
    const r = nProportionEstimate(p.p_esperada_pct / 100, p.margem_erro_pp / 100, p.alfa_pct, p.populacao_n);
    const results = [`Z(1−α/2) = ${fmt(r.z, 4)}`, `n (população infinita) = ${fmt(r.n, 2)} → ${Math.ceil(r.n)}`];
    let final = Math.ceil(r.nAdj ?? r.n);
    if (r.nAdj !== null) results.push(`Correção de população finita (N = ${p.populacao_n}): n = ${fmt(r.nAdj, 2)} → ${final}`);
    if (has(p.perdas_pct) && p.perdas_pct > 0) { final = Math.ceil(final / (1 - p.perdas_pct / 100)); results.push(`Com ${fmt(p.perdas_pct, 1)}% de perdas: ${final}`); }
    results.push(`**Tamanho amostral final = ${final}**`);
    return { ok: true, results, warnings: [], formula: "n = Z(1−α/2)² · p(1−p) / d²; população finita: n' = n / (1 + (n−1)/N) (Cochran; Kish, 1965)" };
  },
};

const calcAmostraMedia: SkillTool = {
  name: "calc_amostra_media", title: "Tamanho amostral: estimar uma média",
  description: "Calcula n para estimar uma média com margem de erro, dado o desvio-padrão esperado.",
  params: [
    { name: "desvio_padrao", label: "desvio-padrão esperado", type: "number", min: 1e-9, max: 1e9, description: "desvio-padrão esperado (σ), na unidade da variável" },
    { name: "margem_erro", label: "margem de erro (d)", type: "number", min: 1e-9, max: 1e9, description: "margem de erro desejada, na unidade da variável" },
    SP.alfa, SP.perdas,
  ],
  missing: (p) => need(p, [["desvio_padrao", "desvio-padrão esperado"], ["margem_erro", "margem de erro"], ["alfa_pct", "nível de significância α"]]),
  run(p) {
    const z = zQuantile(1 - p.alfa_pct / 200);
    const n = (z * z * p.desvio_padrao ** 2) / (p.margem_erro ** 2);
    const results = [`Z(1−α/2) = ${fmt(z, 4)}`, `n = ${fmt(n, 2)} → ${Math.ceil(n)}`];
    let final = Math.ceil(n);
    if (has(p.perdas_pct) && p.perdas_pct > 0) { final = Math.ceil(final / (1 - p.perdas_pct / 100)); results.push(`Com ${fmt(p.perdas_pct, 1)}% de perdas: ${final}`); }
    results.push(`**Tamanho amostral final = ${final}**`);
    return { ok: true, results, warnings: final < 30 ? ["n abaixo de 30: use a distribuição t em vez da normal."] : [], formula: "n = Z(1−α/2)² · σ² / d²" };
  },
};

const calcAmostraDuasProporcoes: SkillTool = {
  name: "calc_amostra_duas_proporcoes", title: "Tamanho amostral: comparar duas proporções independentes",
  description: "Calcula n por grupo para comparar duas proporções (p1 vs p2), com alocação e perdas opcionais.",
  params: [
    { name: "p1_pct", label: "proporção no grupo 1 (%)", type: "number", unit: "%", min: 0.1, max: 99.9, description: "proporção esperada no grupo de referência/controle, em %" },
    { name: "p2_pct", label: "proporção no grupo 2 (%)", type: "number", unit: "%", min: 0.1, max: 99.9, description: "proporção esperada no grupo de comparação, em %" },
    SP.alfa, SP.poder, SP.caudas, SP.aloc, SP.perdas,
  ],
  missing: (p) => need(p, [["p1_pct", "proporção do grupo 1"], ["p2_pct", "proporção do grupo 2"], ["alfa_pct", "nível de significância α"], ["poder_pct", "poder estatístico"]]),
  run(p) {
    if (p.p1_pct === p.p2_pct) return { ok: false, error: "p1 e p2 iguais: não há efeito a detectar." };
    const o = sampleOpts(p);
    const n11 = nTwoProportions(p.p1_pct / 100, p.p2_pct / 100, o);
    const g = twoGroupResults(n11, p);
    return { ok: true, results: [sampleHeader(o), ...g.results], warnings: g.warnings, formula: "n por grupo = [Z(1−α/2)·√(2·p̄·q̄) + Z(1−β)·√(p1·q1 + p2·q2)]² / (p1−p2)², p̄ = (p1+p2)/2 (Fleiss, Levin & Paik, 2003)" };
  },
};

const calcAmostraDuasMedias: SkillTool = {
  name: "calc_amostra_duas_medias", title: "Tamanho amostral: comparar duas médias independentes",
  description: "Calcula n por grupo para comparar duas médias, a partir da diferença mínima relevante e do desvio-padrão (ou do d de Cohen).",
  params: [
    { name: "diferenca", label: "diferença mínima relevante (Δ)", type: "number", min: 1e-9, max: 1e9, description: "diferença entre as médias a detectar (Δ), na unidade da variável" },
    { name: "desvio_padrao", label: "desvio-padrão comum", type: "number", min: 1e-9, max: 1e9, description: "desvio-padrão comum esperado (σ)" },
    { name: "d_cohen", label: "d de Cohen", type: "number", min: 0.01, max: 5, description: "tamanho de efeito d = Δ/σ, informe só se o usuário não der Δ e σ" },
    SP.alfa, SP.poder, SP.caudas, SP.aloc, SP.perdas,
  ],
  missing: (p) => [...need(p, [["alfa_pct", "nível de significância α"], ["poder_pct", "poder estatístico"]]), ...(has(p.d_cohen) || (has(p.diferenca) && has(p.desvio_padrao)) ? [] : ["diferença mínima relevante e desvio-padrão (ou d de Cohen)"])],
  run(p) {
    const o = sampleOpts(p);
    const delta = has(p.d_cohen) && !(has(p.diferenca) && has(p.desvio_padrao)) ? p.d_cohen : p.diferenca;
    const sd = has(p.d_cohen) && !(has(p.diferenca) && has(p.desvio_padrao)) ? 1 : p.desvio_padrao;
    const n11 = nTwoMeans(delta, sd, o);
    const g = twoGroupResults(n11, p);
    return { ok: true, results: [sampleHeader(o), `d de Cohen = ${fmt(delta / sd, 3)}`, ...g.results], warnings: g.warnings, formula: "n por grupo = 2·σ²·[Z(1−α/2) + Z(1−β)]² / Δ² (equivale a 2·[Z+Z]²/d²)" };
  },
};

const calcAmostraPareada: SkillTool = {
  name: "calc_amostra_pareada", title: "Tamanho amostral: médias pareadas (antes e depois)",
  description: "Calcula n de pares para comparar médias pareadas, dado o desvio-padrão das diferenças.",
  params: [
    { name: "diferenca", label: "diferença média esperada (Δ)", type: "number", min: 1e-9, max: 1e9, description: "diferença média esperada entre as duas medidas" },
    { name: "desvio_padrao_dif", label: "desvio-padrão das diferenças", type: "number", min: 1e-9, max: 1e9, description: "desvio-padrão das diferenças pareadas (σd)" },
    SP.alfa, SP.poder, SP.caudas, SP.perdas,
  ],
  missing: (p) => need(p, [["diferenca", "diferença média esperada"], ["desvio_padrao_dif", "desvio-padrão das diferenças"], ["alfa_pct", "nível de significância α"], ["poder_pct", "poder estatístico"]]),
  run(p) {
    const o = sampleOpts(p);
    const n = nPairedMeans(p.diferenca, p.desvio_padrao_dif, o);
    let final = Math.ceil(n);
    const results = [sampleHeader(o), `n = ${fmt(n, 2)} → ${final} pares`];
    if (has(p.perdas_pct) && p.perdas_pct > 0) { final = Math.ceil(final / (1 - p.perdas_pct / 100)); results.push(`Com ${fmt(p.perdas_pct, 1)}% de perdas: ${final}`); }
    results.push(`**Tamanho amostral final = ${final} pares**`);
    return { ok: true, results, warnings: final < 30 ? ["n abaixo de 30: a aproximação normal é frágil; use o t pareado."] : [], formula: "n = [Z(1−α/2) + Z(1−β)]² · σd² / Δ²" };
  },
};

const calcAmostraCorrelacao: SkillTool = {
  name: "calc_amostra_correlacao", title: "Tamanho amostral: testar uma correlação",
  description: "Calcula n para detectar uma correlação r (transformação Z de Fisher).",
  params: [
    { name: "r_esperado", label: "correlação esperada (r)", type: "number", min: 0.01, max: 0.99, description: "módulo da correlação esperada (0,10 pequena, 0,30 média, 0,50 grande, convenção de Cohen)" },
    SP.alfa, SP.poder, SP.caudas, SP.perdas,
  ],
  missing: (p) => need(p, [["r_esperado", "correlação esperada"], ["alfa_pct", "nível de significância α"], ["poder_pct", "poder estatístico"]]),
  run(p) {
    const o = sampleOpts(p);
    const n = nCorrelation(p.r_esperado, o);
    let final = Math.ceil(n);
    const results = [sampleHeader(o), `C = ${fmt(0.5 * Math.log((1 + p.r_esperado) / (1 - p.r_esperado)), 4)}`, `n = ${fmt(n, 2)} → ${final}`];
    if (has(p.perdas_pct) && p.perdas_pct > 0) { final = Math.ceil(final / (1 - p.perdas_pct / 100)); results.push(`Com ${fmt(p.perdas_pct, 1)}% de perdas: ${final}`); }
    results.push(`**Tamanho amostral final = ${final}**`);
    return { ok: true, results, warnings: [], formula: "n = [(Z(1−α/2) + Z(1−β)) / C]² + 3, C = 0,5·ln[(1+r)/(1−r)] (Fisher)" };
  },
};

const calcAmostraSobrevida: SkillTool = {
  name: "calc_amostra_sobrevida", title: "Tamanho amostral: sobrevida (eventos de Schoenfeld)",
  description: "Calcula o número de eventos necessários para detectar um hazard ratio e, se informada a proporção de eventos esperada, o tamanho amostral total.",
  params: [
    { name: "hazard_ratio", label: "hazard ratio a detectar", type: "number", min: 0.05, max: 20, description: "hazard ratio esperado (HR), diferente de 1" },
    { name: "proporcao_eventos_pct", label: "proporção de eventos esperada (%)", type: "number", unit: "%", min: 1, max: 100, description: "proporção de participantes que terão o evento no seguimento, em % (opcional)" },
    SP.alfa, SP.poder, SP.caudas, SP.aloc, SP.perdas,
  ],
  missing: (p) => need(p, [["hazard_ratio", "hazard ratio"], ["alfa_pct", "nível de significância α"], ["poder_pct", "poder estatístico"]]),
  run(p) {
    if (p.hazard_ratio === 1) return { ok: false, error: "HR igual a 1: não há efeito a detectar." };
    const o = sampleOpts(p);
    const k = has(p.razao_alocacao) ? p.razao_alocacao : 1;
    const d = eventsSchoenfeld(p.hazard_ratio, o, k);
    const events = Math.ceil(d);
    const results = [sampleHeader(o), `Eventos necessários = ${fmt(d, 2)} → ${events}`];
    const warnings: string[] = [];
    if (has(p.proporcao_eventos_pct)) {
      let tot = Math.ceil(events / (p.proporcao_eventos_pct / 100));
      results.push(`Total de participantes (eventos ÷ ${fmt(p.proporcao_eventos_pct, 1)}%) = ${tot}`);
      if (has(p.perdas_pct) && p.perdas_pct > 0) { tot = Math.ceil(tot / (1 - p.perdas_pct / 100)); results.push(`Com ${fmt(p.perdas_pct, 1)}% de perdas: ${tot}`); }
      results.push(`**Tamanho amostral total = ${tot}**`);
    } else warnings.push("Sem a proporção de eventos esperada não há como converter eventos em participantes; peça esse dado.");
    return { ok: true, results, warnings, formula: "d = (1+k)²·[Z(1−α/2) + Z(1−β)]² / (k·[ln HR]²); k = 1 dá 4·[Z+Z]²/[ln HR]² (Schoenfeld, 1983)" };
  },
};

const calcAmostraRegressao: SkillTool = {
  name: "calc_amostra_regressao", title: "Tamanho amostral: regra prática para regressão múltipla",
  description: "Aplica a heurística de Green (1991): n ≥ 50 + 8m para o modelo e n ≥ 104 + m para preditores individuais.",
  params: [{ name: "n_preditores", label: "número de preditores", type: "number", min: 1, max: 100, description: "número de preditores (m) no modelo" }, SP.perdas],
  missing: (p) => need(p, [["n_preditores", "número de preditores"]]),
  run(p) {
    const m = Math.round(p.n_preditores);
    const a = 50 + 8 * m, b = 104 + m;
    const results = [`Teste do R² geral: n ≥ ${a}`, `Teste de preditores individuais: n ≥ ${b}`, `Maior dos dois = ${Math.max(a, b)}`];
    if (has(p.perdas_pct) && p.perdas_pct > 0) results.push(`**Com ${fmt(p.perdas_pct, 1)}% de perdas: ${Math.ceil(Math.max(a, b) / (1 - p.perdas_pct / 100))}**`);
    return { ok: true, results, warnings: ["Heurística (aproximação), não um cálculo de poder exato; confirme em G*Power ou PASS para submissão formal."], formula: "Green (1991): n ≥ 50 + 8m (modelo) e n ≥ 104 + m (preditores)" };
  },
};


// ---- Prazos de propriedade intelectual (datas por código) -----------------------------------------
/** Soma meses a uma data (UTC); se o dia não existir no mês de chegada, usa o último dia do mês. */
export function addMonthsUtc(y: number, m: number, d: number, n: number): Date {
  const total = (m - 1) + n;
  const ty = y + Math.floor(total / 12), tm = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ty, tm, Math.min(d, last)));
}
const fmtDate = (dt: Date) => `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${dt.getUTCFullYear()}`;
function deadlineLine(label: string, dt: Date, today: Date): string {
  const days = Math.round((dt.getTime() - today.getTime()) / 86400000);
  const st = days < 0 ? `🔴 vencido há ${-days} dia(s)` : days <= 60 ? `🟡 faltam ${days} dia(s)` : `🟢 faltam ${days} dia(s)`;
  return `${label} = ${fmtDate(dt)} (${st})`;
}
const dateParams = (prefix: string, what: string): ToolParam[] => [
  { name: `${prefix}_dia`, label: `dia (${what})`, type: "number", min: 1, max: 31, description: `dia do mês da ${what}` },
  { name: `${prefix}_mes`, label: `mês (${what})`, type: "number", min: 1, max: 12, description: `mês (1 a 12) da ${what}` },
  { name: `${prefix}_ano`, label: `ano (${what})`, type: "number", min: 1990, max: 2100, description: `ano com 4 dígitos da ${what}` },
];
const dateOk = (p: Record<string, any>, k: string) => has(p[`${k}_dia`]) && has(p[`${k}_mes`]) && has(p[`${k}_ano`]);
const dateValid = (p: Record<string, any>, k: string) => {
  const d = new Date(Date.UTC(p[`${k}_ano`], p[`${k}_mes`] - 1, p[`${k}_dia`]));
  return d.getUTCFullYear() === p[`${k}_ano`] && d.getUTCMonth() === p[`${k}_mes`] - 1 && d.getUTCDate() === p[`${k}_dia`];
};

const calcPrazosPi: SkillTool = {
  name: "calc_prazos_pi", title: "Prazos de patente: período de graça e prioridade",
  description: "Calcula, com datas exatas, o fim do período de graça (12 meses da divulgação, Brasil e EUA), o fim do ano de prioridade unionista (12 meses do primeiro depósito) e as datas da fase nacional do PCT (30 e 31 meses da prioridade). Use só quando o usuário informar a data da divulgação pública ou do primeiro depósito.",
  params: [...dateParams("divulgacao", "divulgação pública (publicação, congresso, defesa)"), ...dateParams("deposito", "primeiro depósito (data de prioridade)")],
  missing: (p) => {
    const div = ["divulgacao_dia", "divulgacao_mes", "divulgacao_ano"].some((k) => has(p[k]));
    const dep = ["deposito_dia", "deposito_mes", "deposito_ano"].some((k) => has(p[k]));
    if (!div && !dep) return ["data da divulgação pública ou do primeiro depósito (dia, mês e ano)"];
    const out: string[] = [];
    if (div && !dateOk(p, "divulgacao")) out.push("dia, mês e ano completos da divulgação");
    if (dep && !dateOk(p, "deposito")) out.push("dia, mês e ano completos do primeiro depósito");
    return out;
  },
  run(p) {
    const today0 = p._hoje ? new Date(String(p._hoje) + "T00:00:00Z") : new Date();
    const today = new Date(Date.UTC(today0.getUTCFullYear(), today0.getUTCMonth(), today0.getUTCDate()));
    const results: string[] = [`Data de referência (hoje) = ${fmtDate(today)}`];
    const warnings = ["Prazos legais: confirme com o NIT ou com um agente de propriedade industrial. Feriados e dias sem expediente podem prorrogar o último dia, conforme a regra de cada escritório.", "Europa: não há período de graça geral; divulgação antes do primeiro depósito costuma destruir a novidade."];
    if (dateOk(p, "divulgacao")) {
      if (!dateValid(p, "divulgacao")) return { ok: false, error: "A data da divulgação não existe no calendário." };
      const dt = addMonthsUtc(p.divulgacao_ano, p.divulgacao_mes, p.divulgacao_dia, 12);
      results.push(deadlineLine("Fim do período de graça no Brasil (divulgação + 12 meses, LPI art. 12)", dt, today));
      results.push(deadlineLine("Fim do período de graça nos EUA (divulgação + 12 meses)", dt, today));
    }
    if (dateOk(p, "deposito")) {
      if (!dateValid(p, "deposito")) return { ok: false, error: "A data do depósito não existe no calendário." };
      const { deposito_ano: y, deposito_mes: m, deposito_dia: d } = p;
      results.push(deadlineLine("Fim do prazo de prioridade unionista (depósito + 12 meses; Convenção de Paris e LPI art. 16)", addMonthsUtc(y, m, d, 12), today));
      results.push(deadlineLine("Entrada na fase nacional do PCT no Brasil e nos EUA (prioridade + 30 meses)", addMonthsUtc(y, m, d, 30), today));
      results.push(deadlineLine("Entrada na fase regional europeia do PCT (prioridade + 31 meses)", addMonthsUtc(y, m, d, 31), today));
    }
    return { ok: true, results, warnings, formula: "Meses somados ao calendário (dia mantido; se não existir no mês de chegada, usa o último dia do mês). Prazos: LPI 9.279/96 arts. 12 e 16; Convenção de Paris art. 4; PCT arts. 22 e 39." };
  },
};

// ---- Calculadora clínica: antropometria, eletrólitos e escores de probabilidade (fórmulas publicadas) ---------

export function imc(weightKg: number, heightCm: number): number { return weightKg / Math.pow(heightCm / 100, 2); }
export function imcClasse(v: number): string {
  if (v < 18.5) return "baixo peso (< 18,5)";
  if (v < 25) return "eutrofia (18,5–24,9)";
  if (v < 30) return "sobrepeso (25,0–29,9)";
  if (v < 35) return "obesidade grau I (30,0–34,9)";
  if (v < 40) return "obesidade grau II (35,0–39,9)";
  return "obesidade grau III (≥ 40)";
}
const calcImc: SkillTool = {
  name: "calc_imc",
  title: "IMC e classificação (OMS, adultos)",
  description: "Índice de massa corporal (kg/m²) com a classificação da OMS para adultos.",
  params: [P.peso, P.altura],
  missing: (p) => need(p, [["peso_kg", "peso (kg)"], ["altura_cm", "altura (cm)"]]),
  run(p) {
    const v = imc(p.peso_kg, p.altura_cm);
    return {
      ok: true,
      warnings: ["Classificação da OMS para adultos; não vale para crianças e adolescentes (use curvas de percentil ou escore Z) nem avalia composição corporal (massa muscular, edema, gestação)."],
      results: [`IMC = ${fmt(v, 1)} kg/m²`, `Classificação (OMS, adultos) = ${imcClasse(v)}`],
      formula: "IMC = peso (kg) ÷ altura (m)²",
    };
  },
};

const calcCalcioCorrigido: SkillTool = {
  name: "calc_calcio_corrigido",
  title: "Cálcio total corrigido pela albumina",
  description: "Corrige o cálcio total sérico (mg/dL) pela albumina (g/dL), fórmula de Payne.",
  params: [
    { name: "calcio_mg_dl", label: "cálcio total (mg/dL)", type: "number", unit: "mg/dL", min: 3, max: 20, description: "cálcio total sérico em mg/dL (se vier em mmol/L, multiplique por 4,008)" },
    { name: "albumina_g_dl", label: "albumina (g/dL)", type: "number", unit: "g/dL", min: 0.5, max: 7, description: "albumina sérica em g/dL (se vier em g/L, divida por 10)" },
  ],
  missing: (p) => need(p, [["calcio_mg_dl", "cálcio total (mg/dL)"], ["albumina_g_dl", "albumina (g/dL)"]]),
  run(p) {
    const v = p.calcio_mg_dl + 0.8 * (4.0 - p.albumina_g_dl);
    return {
      ok: true,
      warnings: ["Estimativa: em doença crítica, acidose, alterações graves da albumina ou diálise, o cálcio iônico medido é o mais confiável. Compare com a faixa de referência do laboratório."],
      results: [`Cálcio corrigido = ${fmt(v, 1)} mg/dL`],
      formula: "Ca corrigido (mg/dL) = Ca total + 0,8 × (4,0 − albumina em g/dL) (Payne et al., 1973)",
    };
  },
};

const calcAnionGap: SkillTool = {
  name: "calc_anion_gap",
  title: "Ânion gap sérico (com correção pela albumina, se informada)",
  description: "Ânion gap = Na − (Cl + HCO₃), em mEq/L. Se a albumina for informada, calcula também o ânion gap corrigido.",
  params: [
    { name: "na", label: "sódio (mEq/L)", type: "number", unit: "mEq/L", min: 90, max: 200, description: "sódio sérico em mEq/L" },
    { name: "cl", label: "cloro (mEq/L)", type: "number", unit: "mEq/L", min: 60, max: 150, description: "cloro sérico em mEq/L" },
    { name: "hco3", label: "bicarbonato (mEq/L)", type: "number", unit: "mEq/L", min: 2, max: 60, description: "bicarbonato sérico em mEq/L" },
    { name: "albumina_g_dl", label: "albumina (g/dL)", type: "number", unit: "g/dL", min: 0.5, max: 7, description: "albumina em g/dL; informe só se o usuário trouxe (opcional)" },
  ],
  missing: (p) => need(p, [["na", "sódio (mEq/L)"], ["cl", "cloro (mEq/L)"], ["hco3", "bicarbonato (mEq/L)"]]),
  run(p) {
    const ag = p.na - (p.cl + p.hco3);
    const results = [`Ânion gap = ${fmt(ag, 1)} mEq/L`];
    if (has(p.albumina_g_dl)) results.push(`Ânion gap corrigido pela albumina = ${fmt(ag + 2.5 * (4.4 - p.albumina_g_dl), 1)} mEq/L`);
    return {
      ok: true,
      warnings: ["O valor de referência do ânion gap varia com o método do laboratório; compare com a faixa do seu serviço. Não inclui potássio."],
      results,
      formula: "AG = Na − (Cl + HCO₃); corrigido = AG + 2,5 × (4,4 − albumina em g/dL) (Figge et al.)",
    };
  },
};

const calcOsmolaridade: SkillTool = {
  name: "calc_osmolaridade",
  title: "Osmolaridade sérica estimada (e gap osmolar, se houver medida)",
  description: "Osmolaridade estimada = 2 × Na + glicose/18 + ureia/6 (mg/dL). Se a osmolaridade medida for informada, calcula o gap osmolar.",
  params: [
    { name: "na", label: "sódio (mEq/L)", type: "number", unit: "mEq/L", min: 90, max: 200, description: "sódio sérico em mEq/L" },
    { name: "glicose_mg_dl", label: "glicose (mg/dL)", type: "number", unit: "mg/dL", min: 10, max: 2000, description: "glicemia em mg/dL" },
    { name: "ureia_mg_dl", label: "ureia (mg/dL)", type: "number", unit: "mg/dL", min: 3, max: 500, description: "ureia em mg/dL (se o usuário deu BUN, multiplique por 2,14)" },
    { name: "osm_medida", label: "osmolaridade medida (mOsm/kg)", type: "number", unit: "mOsm/kg", min: 150, max: 500, description: "osmolaridade medida em mOsm/kg; informe só se o usuário trouxe (opcional)" },
  ],
  missing: (p) => need(p, [["na", "sódio (mEq/L)"], ["glicose_mg_dl", "glicose (mg/dL)"], ["ureia_mg_dl", "ureia (mg/dL)"]]),
  run(p) {
    const osm = 2 * p.na + p.glicose_mg_dl / 18 + p.ureia_mg_dl / 6;
    const results = [`Osmolaridade estimada = ${fmt(osm, 1)} mOsm/kg`];
    if (has(p.osm_medida)) results.push(`Gap osmolar (medida − estimada) = ${fmt(p.osm_medida - osm, 1)} mOsm/kg`);
    return {
      ok: true,
      warnings: ["Fórmula com ureia em mg/dL (BUN × 2,14). Gap osmolar elevado sugere osmóis não medidos (por exemplo, álcoois tóxicos); interprete com o quadro clínico e a faixa do laboratório."],
      results,
      formula: "Osm = 2 × Na (mEq/L) + glicose (mg/dL) ÷ 18 + ureia (mg/dL) ÷ 6",
    };
  },
};

const calcGasa: SkillTool = {
  name: "calc_gasa",
  title: "Gradiente albumina soro-ascite (GASA)",
  description: "GASA = albumina sérica − albumina do líquido ascítico (g/dL), coletadas no mesmo dia.",
  params: [
    { name: "albumina_serica_g_dl", label: "albumina sérica (g/dL)", type: "number", unit: "g/dL", min: 0.5, max: 7, description: "albumina sérica em g/dL" },
    { name: "albumina_ascite_g_dl", label: "albumina do líquido ascítico (g/dL)", type: "number", unit: "g/dL", min: 0, max: 7, description: "albumina do líquido ascítico em g/dL" },
  ],
  missing: (p) => need(p, [["albumina_serica_g_dl", "albumina sérica (g/dL)"], ["albumina_ascite_g_dl", "albumina do líquido ascítico (g/dL)"]]),
  run(p) {
    const v = p.albumina_serica_g_dl - p.albumina_ascite_g_dl;
    return {
      ok: true,
      warnings: ["As amostras devem ser do mesmo dia. O GASA orienta a causa da ascite; a interpretação depende do quadro clínico e de outros exames do líquido."],
      results: [`GASA = ${fmt(v, 1)} g/dL`, `Classificação = ${v >= 1.1 ? "gradiente alto (≥ 1,1 g/dL; sugere hipertensão portal)" : "gradiente baixo (< 1,1 g/dL; não sugere hipertensão portal)"}`],
      formula: "GASA (g/dL) = albumina sérica − albumina do líquido ascítico; corte de 1,1 g/dL",
    };
  },
};

const wellsTepParams: ToolParam[] = [
  yn("sinais_tvp", "sinais clínicos de TVP (edema de perna e dor à palpação venosa)", "sinais e sintomas clínicos de trombose venosa profunda"),
  yn("tep_mais_provavel", "TEP é o diagnóstico mais provável (ou igualmente provável)", "embolia pulmonar é o diagnóstico mais provável ou tão provável quanto os alternativos"),
  yn("fc_maior_100", "frequência cardíaca > 100 bpm", "frequência cardíaca maior que 100 bpm"),
  yn("imobilizacao_cirurgia", "imobilização ≥ 3 dias ou cirurgia nas últimas 4 semanas", "imobilização por 3 dias ou mais, ou cirurgia nas últimas 4 semanas"),
  yn("tev_previo", "TVP ou TEP prévios", "tromboembolismo venoso prévio (TVP ou TEP)"),
  yn("hemoptise", "hemoptise", "hemoptise"),
  yn("cancer", "câncer ativo (em tratamento nos últimos 6 meses ou paliativo)", "câncer ativo: tratamento nos últimos 6 meses ou cuidado paliativo"),
];
const calcWellsTep: SkillTool = {
  name: "calc_wells_tep",
  title: "Escore de Wells para embolia pulmonar (TEP)",
  description: "Pontua o escore de Wells para TEP. Só inclua itens que o usuário informou; item omitido bloqueia o cálculo.",
  params: wellsTepParams,
  missing: (p) => wellsTepParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const parts: Array<[string, number]> = [
      ["Sinais de TVP", isYes(p.sinais_tvp) ? 3 : 0], ["TEP mais provável", isYes(p.tep_mais_provavel) ? 3 : 0], ["FC > 100", isYes(p.fc_maior_100) ? 1.5 : 0],
      ["Imobilização/cirurgia", isYes(p.imobilizacao_cirurgia) ? 1.5 : 0], ["TEV prévio", isYes(p.tev_previo) ? 1.5 : 0], ["Hemoptise", isYes(p.hemoptise) ? 1 : 0], ["Câncer ativo", isYes(p.cancer) ? 1 : 0],
    ];
    const score = parts.reduce((a, [, v]) => a + v, 0);
    return {
      ok: true,
      warnings: ["O escore estima a probabilidade pré-teste e orienta a escolha de exames (D-dímero, angiotomografia); não confirma nem exclui TEP sozinho."],
      results: [`Wells TEP = ${fmt(score, 1)}`, `Itens pontuados = ${parts.filter(([, v]) => v).map(([n, v]) => `${n} (${fmt(v, 1)})`).join(", ") || "nenhum"}`, `Dois níveis = ${score > 4 ? "TEP provável (> 4)" : "TEP improvável (≤ 4)"}`, `Três níveis = ${score > 6 ? "probabilidade alta (> 6)" : score >= 2 ? "probabilidade moderada (2 a 6)" : "probabilidade baixa (< 2)"}`],
      formula: "Sinais de TVP 3 + TEP mais provável 3 + FC > 100 1,5 + imobilização/cirurgia 1,5 + TEV prévio 1,5 + hemoptise 1 + câncer ativo 1 (Wells et al., 2000)",
    };
  },
};

const wellsTvpParams: ToolParam[] = [
  yn("cancer_ativo", "câncer ativo (em tratamento nos últimos 6 meses ou paliativo)", "câncer ativo"),
  yn("paralisia_imobilizacao", "paralisia, paresia ou imobilização com gesso na perna", "paralisia, paresia ou imobilização gessada recente de membro inferior"),
  yn("acamado_cirurgia", "acamado ≥ 3 dias ou cirurgia maior nas últimas 12 semanas", "acamado por 3 dias ou mais, ou cirurgia maior nas últimas 12 semanas"),
  yn("dor_trajeto_venoso", "dor à palpação no trajeto das veias profundas", "sensibilidade localizada ao longo do sistema venoso profundo"),
  yn("perna_inteira_inchada", "perna inteira edemaciada", "edema de todo o membro inferior"),
  yn("panturrilha_3cm", "panturrilha > 3 cm maior que a outra (10 cm abaixo da tuberosidade tibial)", "diferença de panturrilha maior que 3 cm em relação à outra perna"),
  yn("edema_cacifo", "edema com cacifo na perna sintomática", "edema com cacifo restrito à perna sintomática"),
  yn("veias_colaterais", "veias superficiais colaterais (não varicosas)", "veias superficiais colaterais não varicosas"),
  yn("tvp_previa", "TVP prévia documentada", "trombose venosa profunda prévia documentada"),
  yn("diagnostico_alternativo", "diagnóstico alternativo pelo menos tão provável quanto TVP", "outro diagnóstico pelo menos tão provável quanto TVP"),
];
const calcWellsTvp: SkillTool = {
  name: "calc_wells_tvp",
  title: "Escore de Wells para trombose venosa profunda (TVP)",
  description: "Pontua o escore de Wells para TVP. Só inclua itens que o usuário informou; item omitido bloqueia o cálculo.",
  params: wellsTvpParams,
  missing: (p) => wellsTvpParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const keys: Array<[string, string, number]> = [
      ["cancer_ativo", "Câncer ativo", 1], ["paralisia_imobilizacao", "Paralisia ou imobilização", 1], ["acamado_cirurgia", "Acamado ou cirurgia", 1], ["dor_trajeto_venoso", "Dor no trajeto venoso", 1],
      ["perna_inteira_inchada", "Perna inteira edemaciada", 1], ["panturrilha_3cm", "Panturrilha > 3 cm", 1], ["edema_cacifo", "Edema com cacifo", 1], ["veias_colaterais", "Veias colaterais", 1],
      ["tvp_previa", "TVP prévia", 1], ["diagnostico_alternativo", "Diagnóstico alternativo", -2],
    ];
    const hit = keys.filter(([k]) => isYes(p[k]));
    const score = hit.reduce((a, [, , v]) => a + v, 0);
    return {
      ok: true,
      warnings: ["O escore estima a probabilidade pré-teste e orienta a escolha de exames (D-dímero, ultrassonografia com Doppler); não confirma nem exclui TVP sozinho."],
      results: [`Wells TVP = ${score}`, `Itens pontuados = ${hit.map(([, n, v]) => `${n} (${v > 0 ? "+" : ""}${v})`).join(", ") || "nenhum"}`, `Dois níveis = ${score >= 2 ? "TVP provável (≥ 2)" : "TVP improvável (< 2)"}`, `Três níveis = ${score >= 3 ? "probabilidade alta (≥ 3)" : score >= 1 ? "probabilidade moderada (1 a 2)" : "probabilidade baixa (≤ 0)"}`],
      formula: "1 ponto para cada: câncer ativo, paralisia/imobilização, acamado/cirurgia, dor no trajeto venoso, perna inteira edemaciada, panturrilha > 3 cm, edema com cacifo, veias colaterais, TVP prévia; −2 se diagnóstico alternativo tão provável (Wells et al., 2003)",
    };
  },
};

export const SKILL_TOOLS: Record<string, SkillTool> = Object.fromEntries(
  [calcAsc, calcClearance, calcCalvert, calcDoseMgKg, calcDoseM2, calcInfusao, calcDiluicao, calcNaranjo, calcCkdEpi, calcCha, calcHasbled, calcCurb, calcChildPugh, calcMeld, calcSchwartz, calcU25, calcAmostraProporcao, calcAmostraMedia, calcAmostraDuasProporcoes, calcAmostraDuasMedias, calcAmostraPareada, calcAmostraCorrelacao, calcAmostraSobrevida, calcAmostraRegressao, calcPrazosPi, calcImc, calcCalcioCorrigido, calcAnionGap, calcOsmolaridade, calcGasa, calcWellsTep, calcWellsTvp].map((t) => [t.name, t]),
);
export const SKILL_TOOL_NAMES = Object.keys(SKILL_TOOLS);

// ---- Extração e execução -------------------------------------------------------------------------

export function buildToolExtractionPrompt(tools: SkillTool[], input: string, recent: string): string {
  const spec = tools.map((t) =>
    `- ${t.name}: ${t.description}\n` + t.params.map((p) =>
      `    · ${p.name} (${p.type === "enum" ? `uma de: ${p.options!.join(" | ")}` : `número${p.unit ? ` em ${p.unit}` : ""}`}): ${p.description}`).join("\n")).join("\n");
  return `Você extrai parâmetros de cálculo de um pedido. Você NÃO faz contas.

FERRAMENTAS DISPONÍVEIS:
${spec}

REGRAS:
- Escolha apenas as ferramentas que o pedido realmente exige. Se nenhuma, devolva {"calls": []}.
- Preencha SOMENTE valores que o usuário escreveu (na conversa recente ou no pedido atual). NUNCA invente, estime nem use valores "típicos". Se um valor não foi dito, omita o parâmetro.
- Converta unidades para as unidades indicadas (ex.: libras → kg, metros → cm, µmol/L de creatinina → mg/dL dividindo por 88,4, horas → minutos). Números sem texto, com ponto decimal.
- Se um valor é ambíguo (ex.: "AUC" pode ser superfície corporal ou área sob a curva), omita-o.
- Pode chamar a mesma ferramenta mais de uma vez (cenários diferentes) e várias ferramentas.

CONVERSA RECENTE:
${recent || "(início)"}

PEDIDO ATUAL:
${input.slice(0, 3000)}

Responda SOMENTE com JSON: {"calls": [{"tool": "nome", "params": {"param": valor}}]}`;
}

export interface ToolCall { tool: string; params: Record<string, any> }

export function parseToolCalls(raw: string, allowed: string[]): ToolCall[] {
  let parsed: any;
  try { parsed = JSON.parse(raw.replace(/^```json\s*|```\s*$/g, "").trim()); } catch { return []; }
  const calls = Array.isArray(parsed?.calls) ? parsed.calls : [];
  return calls
    .filter((c: any) => c && typeof c.tool === "string" && allowed.includes(c.tool) && SKILL_TOOLS[c.tool])
    .slice(0, 6)
    .map((c: any) => ({ tool: c.tool, params: c.params && typeof c.params === "object" ? c.params : {} }));
}

/** Normaliza e valida os parâmetros; descarta o que não tem o tipo certo e acusa valores fora do plausível. */
export function sanitizeParams(tool: SkillTool, raw: Record<string, any>): { params: Record<string, any>; errors: string[] } {
  const params: Record<string, any> = {};
  const errors: string[] = [];
  for (const def of tool.params) {
    let v = raw[def.name];
    if (!has(v)) continue;
    if (def.type === "number") {
      if (typeof v === "string") v = parseFloat(v.replace(",", "."));
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      if ((def.min !== undefined && v < def.min) || (def.max !== undefined && v > def.max)) {
        errors.push(`${def.label}: valor ${v} fora do intervalo plausível (${def.min}–${def.max}); peça ao usuário para confirmar a unidade e o valor.`);
        continue;
      }
      params[def.name] = v;
    } else {
      const s = String(v).toLowerCase().trim();
      const opt = def.options!.find((o) => o.toLowerCase() === s) ?? (s === "feminino" ? "F" : s === "masculino" ? "M" : undefined);
      if (opt) params[def.name] = opt;
    }
  }
  return { params, errors };
}

/** Executa as chamadas e devolve o bloco de texto para o prompt (ou "" se não houve chamadas válidas). */
export function runToolCalls(calls: ToolCall[]): string {
  if (calls.length === 0) return "";
  const blocks: string[] = [];
  const pending: string[] = [];
  // Clearance primeiro: se houver Calvert sem TFG no mesmo pedido, usa o ClCr calculado (Cockcroft-Gault).
  const ordered = [...calls].sort((a, b) => Number(b.tool === "calc_clearance_cg") - Number(a.tool === "calc_clearance_cg"));
  let chainedCrcl: number | null = null;
  for (const c of ordered) {
    const tool = SKILL_TOOLS[c.tool];
    const { params, errors } = sanitizeParams(tool, c.params);
    let chainedNote = "";
    if (c.tool === "calc_calvert" && !has(params.tfg_ml_min) && chainedCrcl !== null) {
      params.tfg_ml_min = chainedCrcl;
      chainedNote = "TFG = ClCr calculado pelo Cockcroft-Gault acima.";
    }
    const missing = tool.missing(params);
    if (errors.length || missing.length) {
      pending.push(`- ${tool.title}: ` + [
        missing.length ? `faltam ${missing.join("; ")}` : "",
        ...errors,
      ].filter(Boolean).join(". "));
      continue;
    }
    const out = tool.run(params);
    if ("error" in out) { pending.push(`- ${tool.title}: ${out.error}`); continue; }
    if (c.tool === "calc_clearance_cg" && chainedCrcl === null) {
      chainedCrcl = cockcroftGault(params.idade_anos, params.peso_usado === "ideal" || params.peso_usado === "ajustado" ? pesoParaCg(params) : params.peso_kg, params.sexo, params.creatinina_mg_dl);
    }
    const inputs = tool.params.filter((p) => has(params[p.name])).map((p) => `${p.name}=${params[p.name]}${p.unit ? ` ${p.unit}` : ""}`).join("; ");
    blocks.push(
      `[${tool.title}]\nEntradas: ${inputs}${chainedNote ? `; ${chainedNote}` : ""}\n${out.results.join("\n")}\nFórmula: ${out.formula}` +
      (out.warnings.length ? `\nAvisos: ${out.warnings.join(" | ")}` : ""),
    );
  }
  let text = "";
  if (blocks.length) {
    text += `<RESULTADOS_CALCULADOS>\nOs cálculos abaixo foram executados por código (determinísticos). Use estes valores exatamente; NÃO refaça nem arredonde de outro modo. Mostre ao usuário a fórmula, as entradas e o resultado, repasse os avisos e peça dupla checagem por outro profissional.\n\n${blocks.join("\n\n")}\n</RESULTADOS_CALCULADOS>`;
  }
  if (pending.length) {
    text += `${text ? "\n\n" : ""}<DADOS_PENDENTES_CALCULO>\nNão foi possível calcular os itens abaixo. NÃO estime nem calcule de cabeça: peça ao usuário, em poucas perguntas objetivas, apenas o que falta ou confirme o valor sinalizado.\n${pending.join("\n")}\n</DADOS_PENDENTES_CALCULO>`;
  }
  return text;
}
