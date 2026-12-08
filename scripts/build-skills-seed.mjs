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
for (const f of readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) {
  const raw = readFileSync(`${dir}/${f}`, "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${f}: sem frontmatter`);
  const meta = Object.fromEntries(m[1].split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ["slug", "name", "description", "category"]) if (!meta[k]) throw new Error(`${f}: falta ${k}`);
  if (meta.slug !== f.replace(/\.md$/, "")) throw new Error(`${f}: slug diferente do arquivo`);
  if (meta.description.length > 400) throw new Error(`${f}: descrição longa`);
  const body = m[2].trim();
  slugs.push(meta.slug);
  sql += `
INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES (${q(meta.slug)}, ${q(meta.name)}, ${q(meta.description)}, ${q(body)}, ${q(meta.category)}, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;
`;
}
writeFileSync(out, sql);
console.log(`${slugs.length} skills -> ${out}`);
