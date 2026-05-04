// Layouts inlined to avoid runtime filesystem reads in the edge bundle.
import style1 from "./style1_layout.ts";
import style2 from "./style2_layout.ts";

export const LAYOUTS = { style1, style2 } as const;
export type LayoutKey = keyof typeof LAYOUTS;
