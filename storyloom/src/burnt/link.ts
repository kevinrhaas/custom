import { business } from "./business";
import { heist } from "./heist";
import { seance } from "./seance";
import { buildGame } from "./open";
import { fire } from "./fire";
import { river } from "./river";
import { downtown, fair } from "./fair";
import { future } from "./future";
import type { Beat, Campaign, MapId } from "./types";
import type { Moment } from "./linkedTypes";
import type { Story } from "../model";

export const chapters = [fire, ...river, downtown, fair, ...future];
export const contacts = chapters.flatMap((ch) =>
  ch.tracks.map(([start, ...branches], lane) => ({
    ...start,
    lane,
    year: ch.year,
    intro: ch.intro.id,
    branches,
  })),
);
export type Contact = (typeof contacts)[number];
export const leads = ["Sam", "Clara", "Silas"];
export const arcs: Campaign["arcs"] = [
  "A Fine Night for Business",
  "The Widow’s Cut",
  "The Fourth Abstract",
];
export const title = "Burnt Records · The Fourth Bell";
export const records = [
  [
    "The call",
    "My name’s Jo Bell. I connect calls at the World’s Fair. This morning I took one from my mother. She’s been dead eleven years. She said, find your sister by the water. Don’t let her print that ticket.",
  ],
  [
    "The blue sheet",
    "I was four the night Chicago burned. A man carried me out in a blue sheet. All these years I remembered the smoke. Now I remember what he kept saying. Count the children twice.",
  ],
  [
    "The winter Nell came",
    "Ma took Nell in one winter. By spring, I’d forgotten there was ever a time she wasn’t my sister. Somebody’s gone to an awful lot of trouble to remind me.",
  ],
  [
    "My connection",
    "That little click on the wire. I know it. I made it. Every night I put the doctor through to the land office. And every morning another family was gone.",
  ],
  [
    "An open line",
    "I used to tell myself an operator never listens. Well, tonight I listened. And when the man on the other end asked for a private line, I gave him the whole city.",
  ],
];
const cast: Campaign["cast"] = {
  jo: [
    "Jo Bell",
    "Night operator · you",
    "Twenty-six. Raised on Water Court after the fire. Jo knows which calls to put through, but her little sister Nell needs her to break the rule against listening.",
  ],
  sam: business.cast.sam,
  clara: business.cast.clara,
  silas: seance.cast.silas,
  lettie: heist.cast.lettie,
  barnaby: heist.cast.barnaby,
  doyle: business.cast.doyle,
  boy: [
    "Artie Dunn",
    "Stable boy",
    "Has a silver dollar and two incompatible accounts of the fire.",
  ],
  ada: seance.cast.ada,
  elsie: seance.cast.elsie,
  jane: seance.cast.jane,
  ruth: business.cast.ruth,
  kit: business.cast.kit,
  sabine: heist.cast.sabine,
  bunt: heist.cast.bunt,
  holmes: [
    "H. H. Holmes",
    "Insurance broker",
    "In this alternate history he takes out policies on six living passengers and sells a doctored recording.",
  ],
  mae: business.cast.mae,
  tully: seance.cast.nell,
  vera: business.cast.vera,
  widow: heist.cast.widow,
  wheat: seance.cast.wheat,
  june: seance.cast.june,
  ward: business.cast.nell,
  printer: [
    "Nell Bell",
    "Jo’s sister · printer",
    "Seventeen at the White City, fifty-seven at the Century of Progress. Taken in by the Bells as a child. The Trust’s fake family tests would take her home away.",
  ],
};
const objects = {
  line: "Ruth’s measured rope",
  plat: "W4 survey plat",
  folio: "Garden City folio",
  linen: "Bell wash list",
  horn: "Séance horn",
  transit: "Steam transit",
  triangle: "Jane’s iron triangle",
  press: "Steam pleating press",
  ledger: "Vega 4 ledger",
  ticket: "The seventh ticket",
  wax: "Wax cylinder",
  card: "Family card",
  stamp: "Revenue stamp",
  plate: "The hidden plate",
  deed: "Deed to the blue door",
  receipt: "Penrose’s receipt",
  box: "The false-bottomed strongbox",
  key: "Alarm key",
  phone: "Fourth Bell switchboard",
};
const closing: Moment = {
  id: "switch",
  anchor: "grand_basin_west_bank",
  location: "Grand Basin · telephone exchange",
  staging: "INT. DAY",
  symbol: "Decision",
  title: "Who gets the line?",
  type: "Decision",
  cast: ["jo", "printer", "clara", "sam", "silas"],
  objects: ["phone", "ticket"],
  goal: "Choose whose testimony will interrupt the sale.",
  action:
    "The operator’s board smells of scorched hair. Jo recognizes the brass plug her mother once wore on a string around her neck. It fits the fourth socket. Twenty-two years behind her the Court House bell is about to fall. Forty years ahead, an auctioneer is wetting his lips.",
  lines: [
    ["sam", "I can tie the bids to the land."],
    ["clara", "I can show the city the names."],
    ["silas", "I can let them hear who belongs."],
    ["printer", "Jo, if you do this, they’ll know you’ve been listening."],
    ["jo", "I’ll say it loud enough to save them the trouble."],
  ],
  play: 3,
  turn: [
    "jo",
    "Takes responsibility for carrying the voices she once ignored.",
    2,
  ],
  choices: [
    [
      "jo",
      "Patch Sam through",
      "The auction stalls on the evidence of fraud.",
      "stay",
    ],
    [
      "jo",
      "Give Clara the press",
      "A public correction goes into circulation.",
      "edition",
    ],
    [
      "jo",
      "Put Silas on the horn",
      "A family gets the right to speak for itself.",
      "family",
    ],
    [
      "jo",
      "Connect all three",
      "The deed, the plate and the witnesses reach the same hearing.",
      "chorus",
    ],
  ],
};
const endings: Moment[] = [
  {
    id: "stay",
    anchor: "jaunt_hall_of_science_court",
    location: "Hall of Science · a delayed sale",
    staging: "EXT. DAY",
    symbol: "Justice",
    type: "Resolution",
    title: "Adjourned until Monday",
    cast: ["sam", "ward", "jo"],
    objects: ["card", "phone"],
    goal: "Watch the lot number disappear from the auction board.",
    action:
      "Nell Ward puts the same card through twice in front of a clerk. Sam calls the changing price before the machine can print it. The clerk postpones every sale on Water Court. At the back of the crowd a boy in a good suit quietly collects the family files. Monday is two days away.",
    lines: [
      ["ward", "You bought us a weekend."],
      ["sam", "I’ve done more damage in less."],
      ["jo", "Then let’s get to work."],
    ],
    play: 2,
    turn: [
      "sam",
      "Wins time for the block, with the machinery still in other hands.",
      1,
    ],
  },
  {
    id: "edition",
    anchor: "start_avenue_of_flags",
    location: "Avenue of Flags · Bell Print",
    staging: "EXT. DAY",
    symbol: "Papers",
    type: "Resolution",
    title: "Six hundred copies",
    cast: ["clara", "printer", "jo"],
    objects: ["plate", "linen"],
    goal: "Watch Nell roll the correction through the crowd.",
    action:
      "Nell runs the secret price list in the space reserved for the fair’s menu. By lunch every household knows which investor wants it gone. The buyers withdraw. In the city archives the counterfeit family certificates stay in their drawer. Nell saves a blank corner at the bottom for the next edition.",
    lines: [
      ["printer", "What do I put under your name?"],
      ["clara", "Seamstress."],
      ["jo", "And mine?"],
      ["printer", "Accomplice. It’s shorter than telephone operator."],
    ],
    play: 2,
    turn: [
      "clara",
      "Publishes the racket and gives up the chance to own it.",
      2,
    ],
  },
  {
    id: "family",
    anchor: "jaunt_sky_ride_west",
    location: "Sky Ride · sound booth",
    staging: "INT. DAY",
    symbol: "Family",
    type: "Resolution",
    title: "Someone answers",
    cast: ["silas", "june", "jo"],
    objects: ["wax", "triangle"],
    goal: "Leave space for a listener to answer the final note.",
    action:
      "Silas calls out the names of every child taken in at Six Court. June taps the microphone stand twice. From six kitchens, a hundred radios and a lunch counter on the pier comes a single third knock. The residents win a hearing. The men who paid for the certificates leave by the back stairs.",
    lines: [
      ["june", "One name still missing. Nell Bell. Anybody here for her?"],
      ["jo", "Her sister."],
      ["silas", "Put that down exactly the way she said it."],
    ],
    play: 2,
    turn: ["jo", "Goes on the record for Nell.", 2],
  },
  {
    id: "chorus",
    anchor: "mainland_lagoon_bank",
    location: "Lagoon bank · twelve minutes past noon",
    staging: "EXT. DAY",
    symbol: "Convergence",
    type: "Resolution",
    title: "Room for one more",
    cast: ["jo", "printer", "clara", "silas", "sam", "june", "ward"],
    objects: ["plate", "card", "phone", "folio"],
    goal: "Hear the correction read into the public record.",
    action:
      "The clerk hears Sam read the original boundary as Clara dictates the secret bids and Silas names the households. Ward runs the card. June holds the microphone to the machine. The first purchaser it identifies is the clerk. His replacement has the sale struck out and the family index sealed. On the water a boy in a borrowed boat keeps ringing the dinner bell.",
    lines: [
      ["ward", "What happens to the street?"],
      ["sam", "Public right of way. Sixty feet."],
      ["june", "And the houses?"],
      ["silas", "That’s up to the people sitting on the porches."],
      [
        "clara",
        "Jo, I can see your mother. By the wagon. There’s a little girl in her arms.",
      ],
      ["jo", "Tell her I got the message."],
      ["printer", "Tell her we both did."],
    ],
    play: 3,
    turn: [
      "jo",
      "Builds a public record without surrendering a private one.",
      2,
    ],
  },
];

export function linkedGame(): Story {
  const scenes: Beat[] = [];
  function add(
    m: Moment,
    year: MapId,
    chapter: string,
    arc: Beat["arc"],
    next?: string | null,
    together?: string[],
  ) {
    scenes.push({ ...m, year, chapter, arc, next, together });
  }
  function memory(index: number, chapter: string, next: string) {
    const [name, words] = records[index];
    add(
      {
        id: "reel" + index,
        anchor: "grand_basin_west_bank",
        location: "Grand Basin · Jo’s switchboard",
        staging: "INT. DAY",
        symbol: "Memory",
        title: name,
        type: "Reveal",
        cast: ["jo"],
        objects: ["phone"],
        goal: "Listen to Jo’s recollection.",
        action: [
          "A disconnected line rings.",
          "A singed blue thread clings to the cord.",
          "A pencil mark on the doorframe bears Nell’s height.",
          "The operator recognizes her own connection.",
          "Jo puts the plug into the public circuit.",
        ][index],
        lines: [["jo", words]],
        play: 1,
        turn: ["jo", name, index === 4 ? 2 : index === 3 ? -2 : 0],
      },
      "1893",
      chapter,
      1,
      next,
    );
  }
  const reels = new Map([
    [0, 0],
    [1, 1],
    [3, 2],
    [5, 3],
  ]);
  chapters.forEach((ch, i) => {
    const label = i + 1 + " · " + ch.title;
    if (reels.has(i)) memory(reels.get(i)!, label, ch.intro.id);
    add(
      ch.intro,
      ch.year,
      label,
      1,
      undefined,
      ch.tracks.map((t) => t[0].id),
    );
    const next = reels.has(i + 1)
      ? "reel" + reels.get(i + 1)
      : (chapters[i + 1]?.intro.id ?? "reel4");
    ch.tracks.forEach((track, lane) =>
      track.forEach((m) =>
        add(
          m,
          ch.year,
          label,
          lane as Beat["arc"],
          m.choices ? undefined : next,
        ),
      ),
    );
  });
  const last = "8 · At the wire";
  memory(4, last, "switch");
  add(closing, "1893", last, 1);
  for (const end of endings) add(end, "1933", last, 1, null);
  const story = buildGame({
    title,
    genre: "Playable mystery",
    art: 4,
    hook: "Jo Bell is a night operator at the 1893 Chicago fair. A call from her dead mother leads to a missing print order, three witnesses to the Great Fire and a sale forty years away.",
    theme: "Does a family need permission to belong?",
    setting: "the Grand Basin",
    prop: "a switchboard",
    goal: "keep six families in their homes",
    problem: "someone has forged the list of heirs",
    change: "speak up for your sister",
    cast,
    objects,
    arcs,
    scenes,
  });
  story.prompt +=
    "\n\nThe Fourth Bell carries memories to Jo. Water Court is the public way serving the six homes of Six Court. Garden City Abstract sells the Trust’s forged claims. Sam, Clara and Silas work in parallel. Investigate the three leads in any order, or follow a single story through all seven maps.";
  story.arcs.forEach((a, i) => {
    a.name = leads[i] + " · " + a.name;
    a.color = ["#ecb476", "#5dd5c4", "#be9cff"][i];
    a.notes = arcs[i];
  });
  story.investigation = { spot: "print", visits: [], heard: [] };
  return story;
}
