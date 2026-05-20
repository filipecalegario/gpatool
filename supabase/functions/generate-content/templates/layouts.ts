// Layouts inlined to avoid runtime filesystem reads in the edge bundle.
import style1 from "./style1_layout.ts";
import style2 from "./style2_layout.ts";
import style1_carousel1 from "./style1_carousel1_layout.ts";
import style2_carousel1 from "./style2_carousel1_layout.ts";
import style1_carousel2 from "./style1_carousel2_layout.ts";
import style1_carousel3 from "./style1_carousel3_layout.ts";
import style1_carousel4 from "./style1_carousel4_layout.ts";
import style2_carousel2 from "./style2_carousel2_layout.ts";
import style2_carousel3 from "./style2_carousel3_layout.ts";
import style2_carousel4 from "./style2_carousel4_layout.ts";
import style1_stories from "./style1_stories_layout.ts";
import style2_stories from "./style2_stories_layout.ts";

export const LAYOUTS = {
  style1,
  style2,
  style1_carousel1,
  style2_carousel1,
  style1_carousel2,
  style1_carousel3,
  style1_carousel4,
  style2_carousel2,
  style2_carousel3,
  style2_carousel4,
  style1_stories,
  style2_stories,
} as const;
export type LayoutKey = keyof typeof LAYOUTS;
