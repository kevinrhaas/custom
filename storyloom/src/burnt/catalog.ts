import { business } from "./business";
import { heist } from "./heist";
import { seance } from "./seance";
import type { Campaign } from "./types";

// Keep the catalog independent of the story model. The mixer imports it for seeds.
export const games = new Map<string, Campaign>(
  [business, seance, heist].map((game) => [game.title, game]),
);
