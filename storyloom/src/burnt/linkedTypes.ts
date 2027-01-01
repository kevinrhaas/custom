import type { Beat } from "./types";
export type Moment = Omit<Beat, "chapter" | "year" | "arc" | "next"> & {
  anchor: string;
};
export type Chapter = {
  title: string;
  year: Beat["year"];
  intro: Moment;
  tracks: [Moment[], Moment[], Moment[]]; // Sam, Clara, Silas. If 3 moments: fork then two outcomes. No next fields needed.
};
