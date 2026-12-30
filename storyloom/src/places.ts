import { item, type Story, type Scene } from "./model";
import catalog from "./editions.json";

// One-based passage starts, in published order. A range shares a setting
// until the next cut. Use the frame of a conversation for a reported event.
// A dash denotes an essay, preface, cast list or other unplaced narration.
export const stages: Record<string, string> = {
  "Alice in Wonderland": `1 River excursion
2 Riverbank
3 Rabbit-hole
4 Hall of doors
9 Pool of tears
11 Shore of the pool
15 White Rabbit’s garden
16 White Rabbit’s house
18 Forest clearing
19 Caterpillar’s mushroom
22 Treetops
23 Duchess’s doorstep
24 Duchess’s kitchen
25 Wood outside the Duchess’s house
27 March Hare’s tea table
30 Tree door to the hall
31 Queen’s rose garden
33 Royal croquet ground
38 Path to the shore
39 Mock Turtle’s ledge
45 Royal courtroom
52 Riverbank`,
  Macbeth: `1 -
2 Open heath
3 Camp near Forres
5 Heath near Forres
7 Forres · royal palace
8 Inverness · Macbeth’s castle
9 Inverness · castle gates
10 Inverness · banquet hall
11 Inverness · courtyard
13 Inverness · castle gate
14 Outside Inverness Castle
15 Forres · palace
16 Forres · private chamber
17 Road to the palace
18 Forres · banquet hall
19 Heath
20 Forres · palace
21 Witches’ cavern
22 Fife · Macduff’s castle
23 England · royal court
24 Dunsinane · castle chamber
25 Countryside near Dunsinane
26 Dunsinane · castle
27 Birnam Wood
28 Dunsinane · ramparts
29 Plain before Dunsinane
30 Dunsinane · battlefield`,
  Hamlet: `1 -
2 Elsinore · battlements
3 Elsinore · court
4 Polonius’s house
5 Elsinore · battlements
6 Remote part of the platform
9 Polonius’s house
10 Elsinore · castle hall
14 Elsinore · performance hall
15 Elsinore · king’s chamber
16 Gertrude’s chamber
17 Elsinore · royal apartments
20 Danish plain
21 Elsinore · court
22 Horatio’s quarters
23 Elsinore · court
24 Churchyard
25 Elsinore · great hall`,
  "Romeo and Juliet": `1 -
3 Verona · public square
4 Verona · street
5 Capulet house
6 Street outside the feast
9 Capulet hall
10 -
11 Capulet orchard
12 Juliet’s balcony
13 Friar Lawrence’s cell
14 Verona · street
15 Capulet garden
16 Friar Lawrence’s cell
17 Verona · public square
18 Capulet garden
19 Friar Lawrence’s cell
20 Capulet house
21 Juliet’s chamber
22 Friar Lawrence’s cell
23 Capulet hall
24 Juliet’s chamber
25 Capulet hall
26 Juliet’s chamber
27 Mantua · apothecary
28 Friar Lawrence’s cell
29 Capulet tomb`,
  "Sherlock Holmes": `1 -
2 221B Baker Street
9 Briony Lodge · mews
10 Road to St Monica’s
11 St Monica’s Church
12 221B Baker Street
13 Outside Briony Lodge
15 Briony Lodge · sitting room
17 Baker Street
18 221B Baker Street
19 Briony Lodge
22 -`,
  "Pride and Prejudice": `1 Longbourn
3 Meryton assembly rooms
6 Longbourn
10 Lucas Lodge
13 Longbourn
15 Road to Netherfield
16 Netherfield Park
28 Netherfield to Longbourn
29 Longbourn
34 Meryton
37 Mrs Phillips’s house
42 Longbourn
44 Netherfield ballroom
52 Longbourn
61 Lucas Lodge
64 Longbourn
77 London · Gracechurch Street
79 Hunsford parsonage
81 Rosings Park
85 Hunsford parsonage
87 Rosings · drawing room
90 Hunsford parsonage
92 Rosings · grove
95 Hunsford parsonage
99 Rosings · park walk
104 Hunsford parsonage
108 Inn on the road home
110 Longbourn
120 Derbyshire · Lambton
121 Pemberley · house and grounds
129 Lambton inn
133 Pemberley · saloon
136 Lambton inn
141 Road to Longbourn
143 Longbourn
170 Longbourn · dining room
171 Longbourn
177 Longbourn · wilderness walk
181 Longbourn
184 Lane toward Meryton
188 Longbourn
194 -`,
  Frankenstein: `1 -
5 St Petersburg
6 Archangel
7 Walton’s ship · Arctic Ocean
11 Geneva · Frankenstein household
14 Belrive
18 Geneva
21 University of Ingolstadt
23 Ingolstadt · laboratory
27 Ingolstadt · lodgings
35 Ingolstadt
37 Plainpalais · Geneva
41 Geneva · courtroom and prison
46 Lake Geneva
48 Chamonix valley
50 Montanvert glacier
54 Forest near Ingolstadt
57 De Lacey cottage · hovel
65 Paris · the family’s exile
68 De Lacey cottage · hovel
73 Road to Geneva
76 Plainpalais · Geneva
78 Montanvert glacier
81 Geneva
84 Rhine journey to England
86 London and Scotland
89 Orkney island · workshop
94 Open sea
96 Irish port · prison
102 Return to Geneva
106 Lake Geneva
107 Évian · lakeside inn
109 Geneva
111 Geneva · cemetery
113 Pursuit to the Arctic
117 Walton’s ship · Arctic Ocean`,
  "The Great Gatsby": `1 -
4 West Egg
6 East Egg · Buchanan house
13 Valley of ashes · Wilson’s garage
15 Train to Manhattan
16 Manhattan · Tom’s apartment
20 West Egg · Gatsby’s mansion
27 Manhattan
29 -
30 Gatsby’s car · road to Manhattan
33 Manhattan · cellar restaurant
35 Louisville · Jordan’s memory
37 New York · tea garden
38 West Egg · Nick’s cottage
43 West Egg · Gatsby’s mansion
46 Lake Superior · Cody’s yacht
48 West Egg · Gatsby’s mansion
53 West Egg
54 East Egg · Buchanan house
57 Valley of ashes · Wilson’s garage
58 Plaza Hotel · suite
62 Valley of ashes · Wilson’s garage
65 East Egg · outside Daisy’s house
67 West Egg · Gatsby’s mansion
68 Louisville · Gatsby’s memory
70 Gatsby’s house
71 Manhattan · Nick’s office
72 Valley of ashes · Wilson’s garage
74 Road to West Egg
75 Gatsby’s swimming pool
76 West Egg · Gatsby’s mansion
80 Manhattan · Wolfshiem’s office
81 West Egg · Gatsby’s mansion
82 Cemetery
83 -
84 Manhattan · Fifth Avenue
85 West Egg · shore`,
  "The Wizard of Oz": `1 -
2 Kansas prairie
3 Farmhouse in the cyclone
4 Munchkin Country
7 Yellow brick road · cornfield
10 Forest road
13 Tin Woodman’s clearing
17 Forest road
20 Ravines and river crossing
23 Poppy field
26 Meadow beside the poppies
29 Emerald City · gate
32 Emerald City · palace
39 Road through Winkie Country
44 Witch’s castle
50 Road to the Emerald City
54 Emerald City · throne room
59 Emerald City · palace square
61 Southern road
63 Forest of fighting trees
65 China Country
68 Forest of beasts
69 Quadling Country
70 Glinda’s palace
72 Kansas farmhouse`,
  "The Odyssey": `1 -
2 Olympus
4 Ithaca · palace
9 Ithaca · assembly
14 Ithaca · harbour
16 Pylos
24 Sparta · Menelaus’s palace
33 Ithaca · palace
37 Olympus
38 Ogygia · Calypso’s cave
41 Sea off Scheria
45 Scheria · riverbank
50 Scheria · palace of Alcinous
55 Scheria · festival grounds
65 Ismarus and the Lotus-Eaters
68 Cyclops’s island
75 Aeolus’s island
77 Laestrygonian harbour
79 Aeaea · Circe’s house
85 Land of the dead
95 Aeaea
96 Sirens’ coast and the straits
99 Thrinacia
102 Scheria
104 Ithaca · harbour of Phorcys
109 Ithaca · Eumaeus’s hut
117 Sparta
119 Voyage home to Ithaca
121 Ithaca · Eumaeus’s hut
132 Ithaca · road to town
135 Ithaca · palace
149 Ithaca · palace hearth
158 Ithaca · great hall
179 Ithaca · royal chambers
185 Underworld
187 Ithaca · Laertes’s farm`,
  "Moby-Dick": `1 -
4 Manhattan · waterfront
8 New Bedford · waterfront
10 Spouter-Inn
23 New Bedford streets
24 Whaleman’s Chapel
34 Spouter-Inn
38 Ferry to Nantucket
41 Nantucket
42 Try Pots inn
44 Nantucket · the Pequod
53 Try Pots inn
57 Nantucket · the Pequod
59 Nantucket wharf
63 The Pequod · deck
68 -
72 The Pequod · deck
84 -
92 The Pequod
94 The Pequod · cabin table
98 The Pequod · masthead
102 The Pequod · quarterdeck
106 Ahab’s cabin
107 The Pequod · deck
109 The Pequod · forecastle
112 -
123 The Pequod · deck
124 Ahab’s cabin
127 -
132 The Pequod
136 Whaleboats at sea
142 The Pequod
146 South Atlantic · the Pequod
149 -
152 Lima · Golden Inn
153 The Town-Ho at sea
166 -
173 Indian Ocean · the Pequod
177 -
179 Stubb’s whaleboat
182 -
184 The Pequod · deck
189 -
191 Alongside the Pequod
197 The Pequod and the Jeroboam
201 Alongside the Pequod
207 -
214 The Pequod · whale hoist
217 -
221 Whaleboats near the Virgin
227 -
237 Sunda Strait · whaleboats
245 -
251 Alongside the Rose-Bud
255 -
257 Open ocean · Pip’s boat
260 The Pequod · deck
263 The Pequod · try-works
266 The Pequod · hold
269 The Pequod · mainmast
273 The Samuel Enderby
280 Tranque · island grove
283 -
290 The Pequod · carpenter’s bench
296 Ahab’s cabin
297 The Pequod · forecastle
301 Pacific Ocean · the Pequod
302 The Pequod · forge
306 Pacific Ocean · the Pequod
309 Ahab’s whaleboat
311 The Pequod · deck
317 The Pequod · forecastle
318 The Pequod · rigging
319 Ahab’s cabin
321 The Pequod · deck
330 Ahab’s cabin
331 The Pequod · masthead
334 Pacific Ocean · the Pequod
338 Pacific Ocean · whaleboats
357 Open Pacific · wreckage`,
  "The Count of Monte Cristo": `1 Marseilles · harbour
7 Rue de la Canebière · Louis’s rooms
11 The Catalans
17 La Réserve · arbour
22 La Réserve · wedding feast
32 Saint-Méran house
39 Marseilles · Villefort’s office
46 Château d’If
51 Marseilles · Saint-Méran house
54 Paris · Tuileries Palace
64 Paris · Hôtel de Madrid
68 France · the Hundred Days
72 Château d’If · cells
93 Château d’If · Faria’s cell
119 Château d’If · sea wall
122 Sea off Marseilles
123 Island of Tiboulen
129 Aboard the Jeune-Amélie
134 Island of Monte Cristo
139 Monte Cristo · treasure cave
144 Leghorn and Marseilles
150 Pont du Gard inn
168 Marseilles · prison records office
172 Marseilles · Morrel & Son
188 Monte Cristo · grotto
203 Island of Monte Cristo
206 Rome · Hôtel de Londres
212 Roman countryside · Vampa’s story
227 Rome · Colosseum
243 Rome · Piazza del Popolo
251 Rome · carnival
262 Catacombs of Saint Sebastian
271 Paris · Albert’s apartment
294 Paris · Morcerf residence
303 Paris · Champs-Élysées
306 Auteuil · house and garden
310 Corsica and Auteuil · Bertuccio’s account
323 Pont du Gard inn
333 Paris · Danglars bank
341 Paris · Danglars residence
349 Paris · Monte Cristo’s house
359 Paris · Rue Meslay
364 Villefort garden · boundary wall
372 Paris · Monte Cristo’s house
382 Paris Opera
392 Paris · Danglars residence
399 Paris · Monte Cristo’s house
411 Villefort garden
418 Villefort house · Noirtier’s room
429 Paris and the road to Montlhéry
435 Telegraph tower
440 Auteuil · house and garden
445 Auteuil · dining room
451 Road from Auteuil
456 Paris · Danglars residence
468 Paris · prosecutor’s office
475 Paris · Morcerf residence
478 Paris · police archives
484 Paris · Morcerf ballroom
491 Paris · Villefort residence
511 Père-Lachaise · family vault
516 Villefort house · Noirtier’s room
522 Paris · Andrea’s lodgings
528 Paris · Haydée’s apartments
531 Janina · Haydée’s memory
542 Paris · Danglars bank
553 Villefort house · Noirtier’s room
560 Paris · Albert’s apartment
563 Paris · Caderousse’s rooms
572 Paris · Monte Cristo’s house
582 Paris · Albert’s apartment
586 Normandy · Tréport
591 Paris · Chamber of Peers
598 Paris · Beauchamp’s office
601 Paris Opera
606 Paris · Monte Cristo’s house
611 Bois de Boulogne
618 Paris · Morcerf residence
626 Paris · Villefort residence
637 Paris · Danglars residence
649 Road to Belgium
653 Compiègne · Bell and Bottle
662 Paris · Villefort residence
668 Villefort house · Valentine’s room
679 Paris · Villefort residence
684 Paris · Monte Cristo’s house
690 Père-Lachaise cemetery
697 Paris · Rue Meslay
706 Paris · Conciergerie
710 Paris · Villefort residence
716 Paris · court of assizes
723 Paris · Villefort residence
728 Road to Marseilles
736 Marseilles and Château d’If
742 Rome and the Appian Way
748 Catacombs of Saint Sebastian
755 Island of Monte Cristo`,
  "Without Reward": `1 -
2 Outside sheriff’s office
3 Dr Turner’s office
4 Road to the ranch
5 Freeman ranch · bedroom
6 Outside Freeman ranch
7 Foothills
8 Outside Freeman ranch
9 Ranch kitchen
10 Ranch bedroom
11 Ranch kitchen
12 Ranch doorway
13 Foothill trail
14 Rocky hillside
15 Cave
16 Cave entrance
17 Freeman ranch
18 Ranch bedroom
19 Trail to town
20 Outskirts of town
22 Outside doctor’s office
23 Outside Freeman ranch
24 Outside sheriff’s office
25 Sheriff’s office
26 Rear of sheriff’s office
27 Sheriff’s office
28 Ranch entrance
29 Ranch bedroom
32 Ranch entrance
33 Ranch kitchen`,
  "Everybody’s Girl": `1 -
2 Hat shop
3 Boarding house steps
4 Street near boarding house
5 Boarding house steps
7 Street corner
10 Brickdust Row · entrance
12 Brickdust Row · hall
15 Ella’s room
16 Oldport’s law office
20 Ella’s room
21 Oldport’s law office
23 Hat shop entrance
24 Golf club
25 Tenement street
26 Brickdust Row · entrance
27 Golf course
28 Ella’s room
29 Street corner
30 Golf course
31 Ella’s room
32 Park entrance
33 Movie theatre entrance
34 Lakeside bench
35 Brickdust Row · entrance
36 Street corner
37 Oldport’s law office
38 Ella’s room
39 Blinker’s apartment
40 Ella’s room
41 Blinker’s apartment
42 Steamer dock
43 Steamer deck
52 Coney Island · Steeplechase Park
56 Inside the show
58 Steeplechase ride
62 Open field
63 Steeplechase ride
64 Coney Island · midway
67 Park slide
69 Park entrance
70 Ella’s room
71 Blinker’s apartment
72 Florence’s room
73 Brickdust Row · entrance
74 Street corner
75 Brickdust Row · entrance
76 Street corner
77 Brickdust Row · entrance
78 Street corner
79 Brickdust Row · hall
80 Brickdust Row · entrance
81 Ella’s room
82 Brickdust Row · entrance
83 Ella’s room
84 Brickdust Row · hall
85 Ella’s room
86 Hall outside Ella’s room
87 Ella’s room
88 Brickdust Row · entrance
89 Ella’s room
90 Brickdust Row · roof
91 Ella’s room
92 Brickdust Row · entrance
93 Ella’s room
96 Brickdust Row · roof
97 Ella’s room
100 Coney Island · park entrance
103 Steeplechase Pier
104 Coney Island · midway
105 Steamer · walking beam
120 Steamer deck
123 Steamer · walking beam
124 Steamer deck
125 Steamer · walking beam
126 Steamer · boat davits
127 Lifeboat
128 Steamer · boat davits
130 Lifeboat
133 Steamer rail
134 Steamer · boat davits
135 Lifeboat
136 Steamer rail
137 Blinker’s apartment
138 Hospital entrance
139 Ella’s room
140 Blinker’s apartment
141 Ella’s room
142 Blinker’s apartment
143 Ella’s room
147 Blinker’s apartment
148 Ella’s room
149 Blinker’s apartment
150 Ella’s room
151 Blinker’s apartment
152 Hall outside Ella’s room
153 Ella’s room
156 Hall outside Ella’s room
157 Ella’s room`,
  "Let’s Learn English": `1 Washington, D.C. · Irving Street
2 Apartment building · lobby
3 Anna’s apartment
4 Washington, D.C. · phone call
5 Irving Street
6 Anna’s apartment`,
  "The Intercept": `1 Bletchley Park · interrogation room`,
};

export function setting(s: Story, c: Scene) {
  return (
    s.items
      .filter((p) => p.kind === "Locations" && c.refs.includes(p.id))
      .map((p) => p.name)
      .join(" / ") ||
    (c.text.trim() || c.summary.trim() || c.narration ? "Narration" : "")
  );
}
const captions: Record<string, string> = {
  "Netherfield is let":
    "Mrs Bennet urges her husband to visit the wealthy newcomer for the sake of their daughters.",
  "The Meryton assembly":
    "A new arrival at the ball draws the attention of the Bennet sisters.",
  "The witches arrange a meeting":
    "Three witches plan to find Macbeth once the battle is over.",
  "A ghost at the banquet":
    "Macbeth alone sees the murdered Banquo at the feast.",
  "The ghost on the battlements":
    "The watch calls on Horatio to question a figure in the dead king’s armour.",
  "The lovers meet":
    "Romeo and Juliet exchange a kiss before learning their families are enemies.",
  "A letter in the fire":
    "Villefort destroys the evidence linking his father to the conspiracy.",
  "A rabbit with a watch":
    "Alice notices a white rabbit checking the time and hurries after him.",
};
export function describe(c: Scene, s?: Story) {
  if (
    c.source &&
    s &&
    c.text.replace(/\s+/g, " ").includes(c.summary.replace(/…$/, ""))
  ) {
    if (Object.hasOwn(captions, c.title)) return captions[c.title];
    const choice = c.choices?.find(
      (v) => v.label.startsWith("Original · ") && v.characterId,
    );
    if (choice) {
      const name = s.items.find((p) => p.id === choice.characterId)?.name;
      if (name) return name + "’s decision · " + choice.outcome;
    }
  }

  const text = (c.summary.trim() || c.text.trim() || c.beat).replace(
    /\s+/g,
    " ",
  );
  return text.length <= 145
    ? text
    : text.slice(0, 144).replace(/\s+\S*$/, "") + "…";
}

// The first two Longbourn conversations originally used the list of people
// being discussed. Only migrate these exact, unedited assignments.
function bennetCast(s: Story, cards: Scene[]) {
  const people = s.items.filter((p) => p.kind === "Characters");
  const byName = new Map(people.map((p) => [p.name, p.id]));
  const family = [
    "Elizabeth Bennet",
    "Mr. Bennet",
    "Mrs. Bennet",
    "Mary Bennet",
    "Catherine Bennet",
    "Lydia Bennet",
  ];
  const discussed = ["Charles Bingley", "Mrs. Long"];
  function update(c: Scene, title: string, prior: string[], current: string[]) {
    if (
      !c.source ||
      c.title !== title ||
      s.threads?.some((t) => t.from === c.id || t.to === c.id)
    )
      return;
    const on = people.filter((p) => c.refs.includes(p.id));
    if (
      on.length !== prior.length ||
      !on.every((p) => prior.includes(p.name)) ||
      !current.every((n) => byName.has(n))
    )
      return;
    const old = on.map((p) => p.id);
    const ids = current.map((n) => byName.get(n)!);
    c.refs = [...ids, ...c.refs.filter((id) => !old.includes(id))];
    c.source.mentions = [...new Set([...c.source.mentions, ...old])].filter(
      (id) => !ids.includes(id),
    );
  }
  update(
    cards[0],
    "Netherfield is let",
    ["Elizabeth Bennet", "Mr. Bennet", ...discussed],
    ["Mr. Bennet", "Mrs. Bennet"],
  );
  update(
    cards[1],
    "A secret visit",
    [...family, ...discussed],
    [...family, "Jane Bennet"],
  );
}

// Old catalogs indexed location mentions (even a destination in dialogue).
// Only replace the generated set. A saved choice, including narration, wins.
export function stageEdition(s: Story, fresh = false) {
  const key = s.edition as keyof typeof catalog;
  if (!key || !Object.hasOwn(stages, key) || s.staged) return s;
  const cards = s.scenes.filter((c) => !c.alternative);
  if (cards.length !== catalog[key].cards || cards.some((c) => !c.source))
    return s;
  if (key === "Pride and Prejudice") bennetCast(s, cards);
  const cuts = new Map(
    stages[key].split("\n").map((line) => {
      const cut = line.indexOf(" ");
      return [Number(line.slice(0, cut)), line.slice(cut + 1)];
    }),
  );
  const locations = s.items.filter((p) => p.kind === "Locations");
  const names = new Map(locations.map((p) => [p.name, p.id]));
  const ids = new Set(locations.map((p) => p.id));
  // Match the word boundaries used by editions/decompose.py (e.g. "Rome"
  // inside another word was never an automatic location).
  const mentions = new Map(
    locations.map((p) => [
      p.id,
      new RegExp(
        "(?:^|[^\\p{L}\\p{N}_])" +
          p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
          "(?![\\p{L}\\p{N}_])",
        "iu",
      ),
    ]),
  );
  const byId = new Map(cards.map((c) => [c.id, c]));
  let place = "-";
  cards.forEach((c, i) => {
    place = cuts.get(i + 1) ?? place;
    if (!fresh) {
      if (
        c.narration ||
        locations.some((p) => {
          const automatic =
            !p.notes &&
            !p.role &&
            c.source?.kind !== "Front matter" &&
            mentions.get(p.id)!.test(c.text);
          return c.refs.includes(p.id) !== automatic;
        })
      )
        return;
    }
    c.refs = c.refs.filter((id) => !ids.has(id));
    if (place === "-") {
      c.narration = true;
      return;
    }
    let id = names.get(place);
    if (!id) {
      const p = item("Locations", place);
      s.items.push(p);
      names.set(place, p.id);
      ids.add(p.id);
      id = p.id;
    }
    c.refs.push(id);
  });
  for (const c of s.scenes) {
    const a = c.alternative;
    if (!a || c.narration || c.refs.some((k) => ids.has(k))) continue;
    const context =
      a.step === 2 ? cards.at(-1) : byId.get(a.step === 1 ? a.target : a.from);
    const id = context?.refs.find((k) => ids.has(k));
    if (id && a.step >= 0) c.refs.push(id);
    else c.narration = true;
  }
  if (fresh) {
    const used = new Set(s.scenes.flatMap((c) => c.refs));
    s.items = s.items.filter((p) => p.kind !== "Locations" || used.has(p.id));
  }
  s.staged = true;
  return s;
}
