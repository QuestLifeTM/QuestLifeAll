import { questCategoryColors } from "@/types/content";

export const adminThemes = {
  dark: {
    mode: "dark" as const, page: "#090A0B", shell: "#0D0E10", sidebar: "#0D0E10",
    card: "#131517", cardAlt: "#1A1D20", input: "#101214", text: "#F3F4F6",
    muted: "#A4ABB5", faint: "#929AA6", border: "#292D32", active: "#23272B",
    activeText: "#D0E4FA", accent: "#ABCEF5", onAccent: "#13191F", shadow: "none",
  },
  light: {
    mode: "light" as const, page: "#F5F5F7", shell: "#FFFFFF", sidebar: "#FAFAFB",
    card: "#FFFFFF", cardAlt: "#F0F1F4", input: "#FAFAFB", text: "#191B20",
    muted: "#565E6B", faint: "#626B78", border: "#D6D9DF", active: "#E9F0F8",
    activeText: "#42648B", accent: "#4B719D", onAccent: "#FFFFFF", shadow: "none",
  },
};
export type AdminTheme = (typeof adminThemes)[keyof typeof adminThemes];
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };
export const motion = { fast: 120, enter: 220, exit: 140 };
export const T = {
  bg: adminThemes.dark.page, dark: adminThemes.dark.text, muted: adminThemes.dark.muted,
  surface: adminThemes.dark.card, input: adminThemes.dark.input, blue: "#ABCEF5", cyan: "#75C9DB",
  border: adminThemes.dark.border, pill: "#23272B", yellow: "#E6C881", green: "#49C99B",
  orange: "#E8B477", red: "#F07882", pink: "#DE9CC7", purple: "#ABCEF5", teal: "#70CDBF", white: "#FFFFFF",
} as const;
export const radius = { sm: 8, md: 10, lg: 12, xl: 16, sheet: 20 };
export const font = { heading: "System", body: "System" };
export const shadow = { boxShadow: "none" };

export type Difficulty = "EASY" | "MEDIUM" | "HARD" | "FORMIDABLE";

export const difficultyColor: Record<Difficulty, { text: string; bg: string }> = {
  EASY: { text: T.green, bg: "rgba(39,174,96,0.12)" },
  MEDIUM: { text: T.orange, bg: "rgba(243,156,18,0.12)" },
  HARD: { text: T.red, bg: "rgba(225,112,85,0.12)" },
  FORMIDABLE: { text: "#7f1d1d", bg: "rgba(127,29,29,0.12)" }
};

export const categoryColor: Record<string, { text: string; bg: string }> = questCategoryColors;
