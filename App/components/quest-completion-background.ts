import type { ImageSource } from "expo-image";

import type { QuestCategory } from "@/types/content";

const backgrounds: Record<QuestCategory, ImageSource> = {
  ADVENTURE: require("@/assets/images/quest-completion/sky.png"),
  FITNESS: require("@/assets/images/quest-completion/coral.png"),
  "FOOD AND DRINKS": require("@/assets/images/quest-completion/apricot.png"),
  CREATIVITY: require("@/assets/images/quest-completion/lavender.png"),
  SOCIAL: require("@/assets/images/quest-completion/mint.png"),
};

export function getCompletionBackground(category?: QuestCategory) {
  return backgrounds[category ?? "ADVENTURE"];
}
