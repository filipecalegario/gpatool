// Layouts inlined to avoid runtime filesystem reads in the edge bundle.
import style1 from "./style1_01-blog-topo-16x9.json" with { type: "json" };
import style2 from "./style2_01-blog-topo-16x9.json" with { type: "json" };

export const LAYOUTS = {
  style1,
  style2,
} as const;
