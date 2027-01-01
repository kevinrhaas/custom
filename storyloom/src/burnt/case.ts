import { chapters, contacts, type Contact } from "./link";
import { positions } from "./chicago";
import { locals, memories } from "./locals";
import type { Story } from "../model";
import type { MapId } from "./types";

export interface Visit {
  key: string;
  pick?: string;
  question?: number;
}
export interface Investigation {
  spot: string;
  visits: Visit[];
  heard: number[];
  replies?: number[];
  ending?: string;
  guided?: boolean;
}
export const locations = [
  ["1893", "1893 Fair"],
  ["1893_downtown", "1893 City"],
  ["1871", "1871"],
  ["1812", "1812"],
  ["1835", "1835"],
  ["1904", "1904"],
  ["1933", "1933"],
] as const;

export const fairStart = contacts.find((c) => c.id === "print")!;
export function contact(id: string) {
  return contacts.find((c) => c.id === id);
}
export function nearby(year: MapId, e: number, n: number) {
  return contacts
    .filter((c) => c.year === year)
    .map((c) => {
      const [x, y] = positions[year][c.anchor];
      return { c, distance: Math.round(Math.hypot(x - e, y - n)) };
    })
    .sort((a, b) => a.distance - b.distance);
}

const guided = [
  "print",
  "odds",
  "wheel",
  "broker",
  "ticket",
  "copyist",
  "barn",
  "costume",
  "urn",
  "ruthsLine",
  "washList",
  "openBeat",
  "waterFour",
  "auction",
  "lastWord",
  "veraRoll",
  "widowKey",
  "juneCase",
  "wardCard",
  "bellProof",
  "juneSignal",
];
// These leads deliberately cross investigations. They’re invitations, never prerequisites.
const referrals: Record<string, [string, string]> = {
  print: ["odds", "Who’s betting on those tickets? Look for the flower cart."],
  odds: ["broker", "Trace the doctor’s bet back to Central Station."],
  wheel: ["openBeat", "Listen for the original ferry call."],
  broker: ["ticket", "Someone in the cloakroom had a duplicate claim check."],
  ticket: ["print", "Find the printer who wanted to lose a ticket."],
  copyist: [
    "odds",
    "A flower seller on the Midway knows the price of a voice.",
  ],
  barn: ["urn", "Who was supposed to take the blame if Sam got out?"],
  costume: ["widowKey", "Find out who waved from inside Clara’s sleeve."],
  urn: ["copyist", "The copyist knows what came out of the vault."],
  ruthsLine: ["washList", "Ask who made the sheets at the landing."],
  washList: ["auction", "The linen turns up as a tablecloth at a sale."],
  openBeat: ["lastWord", "Hear Jane make her last correction."],
  waterFour: [
    "lastWord",
    "Who else can prove the street belonged to everybody?",
  ],
  auction: ["veraRoll", "Follow the silent buyers’ money to Prairie Avenue."],
  lastWord: ["juneCase", "Find out who inherited Jane’s voice."],
  veraRoll: ["bellProof", "Put the names into a printer’s hands."],
  widowKey: ["barn", "Follow the combination back to Doyle’s notebook."],
  juneCase: ["wardCard", "Look for the machine the doctor was working for."],
  wardCard: [
    "juneSignal",
    "Could you put the sound of the machine on the air?",
  ],
  bellProof: ["wardCard", "Nell needs a working demonstration."],
  juneSignal: ["bellProof", "Find someone to print what June hears."],
};

export const exchanges = [
  [
    "ink",
    "urn",
    "Ada’s receipt",
    "Ada recognizes Penrose’s signature. She slips Silas the duplicate invoice. The price for framing him was entered as a funeral expense.",
  ],
  [
    "boy",
    "costume",
    "A second fitting",
    "The boy remembers the coat. Lettie finds the theatre’s rental stub in Doyle’s name. Sam can prove he wore black.",
  ],
  [
    "mark",
    "broker",
    "A backwards four",
    "Holmes goes very still when Jo traces Sabine’s hook. His seventh check came off a laundry bill. The land sale began with a charge for sheets.",
  ],
  [
    "linen",
    "odds",
    "A blue corner",
    "Mae turns out a corner of her blue handkerchief. The Bell laundry opens its back door. The betting book is safe there.",
  ],
  [
    "clause",
    "bellProof",
    "A place for Nell",
    "Nell sets Jane’s exact words under her own name. The clause about children taken in makes her a claimant in her own right.",
  ],
  [
    "witnesses",
    "waterFour",
    "Six signatures",
    "Kit repeats the names against Jane’s list. Isaac Quick signed in the wrong column. It’s the same mistake on both documents.",
  ],
  [
    "check",
    "print",
    "Seventh passenger",
    "Nell holds the claim check to her wet proof. The holes align. Holmes was selling tomorrow’s obituaries as admission tickets.",
  ],
  [
    "cab",
    "wheel",
    "Six living objections",
    "Six men crowd the listening booth and call out their names over the doctor’s cylinder. Elsie records the living answering the dead.",
  ],
  [
    "proof",
    "veraRoll",
    "The buyer’s side",
    "Sam reads the reversed signature back to Vera. She withdraws her bid. The pressman keeps the rejected bid under glass.",
  ],
  [
    "queue",
    "juneSignal",
    "An audience of six",
    "The families Nell warned are waiting on six extensions. June plugs them into the booth so the clerk cannot cut the broadcast quietly.",
  ],
  [
    "voice",
    "widowKey",
    "The old woman’s pause",
    "The widow hears Jane’s laugh and stops denying the forgery. She writes down who paid her, in her own hand this time.",
  ],
  [
    "wheat",
    "wardCard",
    "The going rate",
    "Ward keys in the price Wheat named. The sorter changes its verdict on her mother. Jo has heard a man put a price on her neighbors.",
  ],
] as const;

export function caseState(data: Investigation) {
  const visits = new Map<string, Visit>();
  for (const v of data.visits) {
    const c = contact(v.key);
    if (
      c &&
      (c.branches.length ? c.branches.some((b) => b.id === v.pick) : !v.pick)
    )
      visits.set(v.key, v);
  }
  const found = new Set([...visits.values()].map((v) => v.pick ?? v.key));
  const links = exchanges.filter(
    ([from, to]) => found.has(from) && visits.has(to),
  );
  const counts = [0, 1, 2].map(
    (i) => contacts.filter((c) => c.lane === i && visits.has(c.id)).length,
  );
  const finale = [
    ...counts.map((n) => n === chapters.length),
    visits.size === contacts.length,
  ];
  const ending =
    data.ending &&
    finale[["stay", "edition", "family", "chorus"].indexOf(data.ending)]
      ? data.ending
      : undefined;
  const reels = [
    true,
    ["barn", "costume", "urn"].some((k) => visits.has(k)),
    contacts.some(
      (c) => (c.year === "1812" || c.year === "1835") && visits.has(c.id),
    ),
    visits.has("broker") && visits.has("print"),
    !!ending,
  ];
  const next = guided.find((k) => !visits.has(k));
  return {
    visits,
    found,
    links,
    counts,
    finale,
    reels,
    ending,
    next: next ? contact(next) : undefined,
  };
}
export function suggestLead(c: Contact, data: Investigation) {
  const { visits, next } = caseState(data);
  const [dest, why] = referrals[c.id];
  const same = guided
    .map(contact)
    .find((t) => t?.lane === c.lane && !visits.has(t.id));
  return {
    cross: !visits.has(dest) ? contact(dest) : undefined,
    why,
    same,
    next,
  };
}
export function remember(data: Investigation, visit: Visit): Investigation {
  const previous = data.visits.find((v) => v.key === visit.key);
  const changed = previous && previous.pick !== visit.pick;
  return {
    ...data,
    visits: previous
      ? data.visits.map((v) =>
          v.key === visit.key
            ? { ...v, ...visit, question: visit.question ?? v.question }
            : v,
        )
      : [...data.visits, visit],
    ...(changed ? { ending: undefined } : {}),
  };
}
export function scenesFor(s: Story) {
  const index = new Map(
    s.scenes.filter((c) => c.encounter).map((c) => [c.encounter!, c]),
  );
  return index;
}
export function casePath(s: Story, data: Investigation) {
  const index = scenesFor(s);
  const path = ["reel0"];
  const { visits, reels, ending } = caseState(data);
  for (const v of visits.values()) {
    const c = contact(v.key)!;
    if (!path.includes(c.intro)) path.push(c.intro);
    path.push(c.id);
    if (v.pick) path.push(v.pick);
  }
  for (let i = 1; i < reels.length; i++) if (reels[i]) path.push("reel" + i);
  if (ending) path.push("switch", ending);
  return path.flatMap((id) => index.get(id) ?? []);
}

// The reading copy follows the order of discovery, independent of how the
// writer arranges the acts on the canvas. Preserve Jo's personal interviews.
export function discoveredScript(s: Story, data: Investigation): Story {
  const act = { id: "discoveries", name: "Jo’s discoveries" };
  const scenes = casePath(s, data).map((c) => {
    const k = c.encounter!;
    const visit = data.visits.find((v) => v.key === k);
    let text = c.text;
    if (visit && contact(k)) {
      const local = locals[k];
      const interviews = [];
      const index = memories.findIndex((v) => v.key === k);
      if (index >= 0 && data.replies?.includes(index)) {
        const { ask, answer } = memories[index];
        interviews.push([ask, answer]);
      }
      if (visit.question !== undefined && local.questions[visit.question])
        interviews.push(local.questions[visit.question]);
      const speaker = local.trade.toUpperCase();
      text = [
        speaker + "\n" + local.greeting,
        ...interviews.flatMap(([q, a]) => [
          "JO BELL\n" + q,
          speaker + "\n" + a,
        ]),
        text,
      ].join("\n\n");
    }
    return { ...c, act: act.id, text };
  });
  return { ...s, acts: [act], scenes };
}
