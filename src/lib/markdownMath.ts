import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

// Fórmulas entre $$...$$ viram equações. O "$" simples fica como texto normal
// (singleDollarTextMath: false), para não quebrar valores como "R$ 70 e R$ 80".
export const mathRemarkPlugins: any[] = [remarkGfm, [remarkMath, { singleDollarTextMath: false }]];
export const mathRehypePlugins: any[] = [[rehypeKatex, { throwOnError: false, strict: false }]];
