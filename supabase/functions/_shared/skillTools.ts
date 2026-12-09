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

const naranjoParams: ToolParam[] = NARANJO.map((n, i) => ({
  name: `q${i + 1}`, label: `Naranjo ${i + 1}: ${n.q}`, type: "enum" as const, options: ["sim", "nao", "nao_sei"],
  description: `${n.q} Responda só se o usuário informou; senão omita.`,
}));
const calcNaranjo: SkillTool = {
  name: "calc_naranjo",
  title: "Escala de causalidade de Naranjo (RAM)",
  description: "Pontua as 10 perguntas da escala de Naranjo e classifica a causalidade (definida ≥ 9, provável 5–8, possível 1–4, duvidosa ≤ 0). Só inclua respostas que o usuário informou.",
  params: naranjoParams,
  missing: (p) => naranjoParams.filter((q) => !has(p[q.name])).map((q) => q.label),
  run(p) {
    const answers = naranjoParams.map((q) => p[q.name] as "sim" | "nao" | "nao_sei");
    const { score, category } = naranjoScore(answers);
    return {
      ok: true, warnings: ["Respostas \"não sei\" valem 0 ponto. A escala apoia a avaliação; não substitui o julgamento clínico."],
      results: [`Pontuação = ${score}`, `Causalidade = ${category}`],
      formula: "Naranjo et al. (1981): soma dos pontos das 10 perguntas; ≥ 9 definida, 5–8 provável, 1–4 possível, ≤ 0 duvidosa",
    };
  },
};

export const SKILL_TOOLS: Record<string, SkillTool> = Object.fromEntries(
  [calcAsc, calcClearance, calcCalvert, calcDoseMgKg, calcDoseM2, calcInfusao, calcDiluicao, calcNaranjo].map((t) => [t.name, t]),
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
