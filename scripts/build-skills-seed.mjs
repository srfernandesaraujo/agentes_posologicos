// Gera supabase/migrations/20261210120000_seed_skills_library.sql a partir de supabase/skills-seed/*.md
// Uso: node scripts/build-skills-seed.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "supabase/skills-seed";
const out = "supabase/migrations/20261210120000_seed_skills_library.sql";
const q = (s) => { const t = "$sk$"; if (s.includes(t)) throw new Error("tag em conflito"); return `${t}${s}${t}`; };

let sql = `-- Biblioteca inicial de skills (escritas à mão, fonte: supabase/skills-seed/*.md).
-- Entram como RASCUNHO: só passam a valer depois de aprovadas no admin. Idempotente por slug.
`;
const slugs = [];
const batch2 = [];
const batch3 = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) {
  const raw = readFileSync(`${dir}/${f}`, "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${f}: sem frontmatter`);
  const meta = Object.fromEntries(m[1].split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ["slug", "name", "description", "category"]) if (!meta[k]) throw new Error(`${f}: falta ${k}`);
  if (meta.slug !== f.replace(/\.md$/, "")) throw new Error(`${f}: slug diferente do arquivo`);
  if (meta.description.length > 400) throw new Error(`${f}: descrição longa`);
  const body = m[2].trim();
  if (meta.batch === "3") { batch3.push({ meta, body }); continue; } // lote 3 (abaixo)
  if (meta.batch === "2") { batch2.push({ meta, body }); continue; } // vai para a migração de ferramentas (abaixo)
  slugs.push(meta.slug);
  sql += `
INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES (${q(meta.slug)}, ${q(meta.name)}, ${q(meta.description)}, ${q(body)}, ${q(meta.category)}, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;
`;
}
writeFileSync(out, sql);
console.log(`${slugs.length} skills -> ${out}`);

// ---- Arquivos de apoio: supabase/skills-seed/<slug>/<pasta>/<arquivo>.md -> migração própria ----
// (a migração das skills já foi aplicada; esta só insere/atualiza arquivos, idempotente por skill+caminho)
import { existsSync, statSync } from "node:fs";
const filesOut = "supabase/migrations/20261210130000_seed_skills_files.sql";
const walk = (d, base = "") => readdirSync(d).flatMap((n) => {
  const p = `${d}/${n}`;
  return statSync(p).isDirectory() ? walk(p, `${base}${n}/`) : [`${base}${n}`];
});
let fsql = `-- Arquivos de apoio (modelos, checklists, referências) das skills do seed. Fonte: supabase/skills-seed/<slug>/.
-- Idempotente: reexecutar atualiza o conteúdo. Só afeta skills que existem (slug).
`;
let nfiles = 0;
for (const slug of slugs) {
  const d = `${dir}/${slug}`;
  if (!existsSync(d)) continue;
  walk(d).filter((x) => x.endsWith(".md")).sort().forEach((rel, i) => {
    const content = readFileSync(`${d}/${rel}`, "utf8").replace(/\r\n/g, "\n").trim();
    if (!/^<!--\s*quando:/i.test(content)) throw new Error(`${slug}/${rel}: falta <!-- quando: ... --> na primeira linha`);
    fsql += `
INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, ${q(rel)}, ${q(content)}, ${i} FROM public.library_skills WHERE slug = ${q(slug)}
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;
`;
    nfiles++;
  });
}
writeFileSync(filesOut, fsql);
console.log(`${nfiles} arquivos -> ${filesOut}`);

// ---- Lote 2: skills com ferramentas determinísticas (coluna `tools`) -> migração própria ----
const toolsOut = "supabase/migrations/20261211100000_skills_tools.sql";
let tsql = `-- Camada determinística: skills declaram ferramentas (código) que o roteador executa antes da resposta.
-- Fonte das skills deste lote: supabase/skills-seed/*.md com "batch: 2". Idempotente.
ALTER TABLE public.library_skills ADD COLUMN IF NOT EXISTS tools TEXT[] NULL;
`;
const arr = (list) => `ARRAY[${list.map((t) => q(t)).join(", ")}]::text[]`;
let nb2files = 0;
for (const { meta, body } of batch2) {
  const tools = (meta.tools || "").split(",").map((x) => x.trim()).filter(Boolean);
  tsql += `
INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source, tools)
VALUES (${q(meta.slug)}, ${q(meta.name)}, ${q(meta.description)}, ${q(body)}, ${q(meta.category)}, 'draft', 'manual', ${tools.length ? arr(tools) : "NULL"})
ON CONFLICT (slug) DO NOTHING;
`;
  const d = `${dir}/${meta.slug}`;
  if (!existsSync(d)) continue;
  walk(d).filter((x) => x.endsWith(".md")).sort().forEach((rel, i) => {
    const content = readFileSync(`${d}/${rel}`, "utf8").replace(/\r\n/g, "\n").trim();
    if (!/^<!--\s*quando:/i.test(content)) throw new Error(`${meta.slug}/${rel}: falta <!-- quando: ... -->`);
    tsql += `
INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, ${q(rel)}, ${q(content)}, ${i} FROM public.library_skills WHERE slug = ${q(meta.slug)}
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;
`;
    nb2files++;
  });
}
writeFileSync(toolsOut, tsql);
console.log(`${batch2.length} skills com ferramentas + ${nb2files} arquivos -> ${toolsOut}`);

// ---- Lote 3: escores clínicos (mesmo formato do lote 2) -> migração própria ----
const out3 = "supabase/migrations/20261213100000_skills_escores_clinicos.sql";
let s3 = `-- Lote 3: skill escores-clinicos (ferramentas calc_ckd_epi, calc_cha2ds2vasc, calc_hasbled, calc_curb65, calc_child_pugh, calc_meld). Idempotente.
`;
let n3files = 0;
for (const { meta, body } of batch3) {
  const tools = (meta.tools || "").split(",").map((x) => x.trim()).filter(Boolean);
  s3 += `
INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source, tools)
VALUES (${q(meta.slug)}, ${q(meta.name)}, ${q(meta.description)}, ${q(body)}, ${q(meta.category)}, 'draft', 'manual', ${tools.length ? arr(tools) : "NULL"})
ON CONFLICT (slug) DO NOTHING;
`;
  const d = `${dir}/${meta.slug}`;
  if (!existsSync(d)) continue;
  walk(d).filter((x) => x.endsWith(".md")).sort().forEach((rel, i) => {
    const content = readFileSync(`${d}/${rel}`, "utf8").replace(/\r\n/g, "\n").trim();
    if (!/^<!--\s*quando:/i.test(content)) throw new Error(`${meta.slug}/${rel}: falta <!-- quando: ... -->`);
    s3 += `
INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, ${q(rel)}, ${q(content)}, ${i} FROM public.library_skills WHERE slug = ${q(meta.slug)}
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;
`;
    n3files++;
  });
}
writeFileSync(out3, s3);
console.log(`${batch3.length} skills (lote 3) + ${n3files} arquivos -> ${out3}`);
