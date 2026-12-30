import { item, edge, type Story, type Item } from "./model";

// A hand-authored crossover example. Slots also work with a completely new cast.
export function crossing(s: Story, pilots: Item[], family: Item[]) {
  const [rookie, captain, smuggler] = pilots,
    [passenger, driver, son] = family;
  const [r, c, m, p, d, h] = [
    rookie,
    captain,
    smuggler,
    passenger,
    driver,
    son,
  ].map((x) => x.name);
  s.theme ||= "Who gets to decide when it is time to give up the wheel?";
  s.prompt =
    "An aging cartographer and a shuttle driver discover that their weekly errands are drawing the only safe route past an imperial weapon.";
  const parts: [
    string,
    number,
    string,
    Item[],
    number,
    string,
    string,
    string,
  ][] = [
    [
      "Keys on the counter",
      1,
      "East Dock",
      [passenger, son, driver],
      15,
      p +
        " clips a mooring on the way home. " +
        h +
        " quietly hires " +
        d +
        " to drive the family shuttle. The new passenger takes the back seat and refuses to name a destination.",
      "You can take me home.",
      "We’re in your driveway.",
    ],
    [
      "A passenger in hiding",
      0,
      "Orbital market",
      [rookie, driver, captain],
      9,
      c +
        " sends " +
        r +
        " through the market with a stolen targeting chart. A patrol closes the customs gates. " +
        d +
        " opens the shuttle’s luggage compartment.",
      "How much to the far side of the blockade?",
      "I don’t set the fares. Ask the lady in the back.",
    ],
    [
      "Sunday mileage",
      1,
      "The orchard belt",
      [passenger, driver, rookie],
      7,
      "Every Sunday for six months, " +
        p +
        " insists on a different route to the same orchard. " +
        d +
        " logs each correction in a little book. " +
        r +
        " recognizes the pattern of a military survey.",
      "You missed a turn back there.",
      "No. I missed a mine.",
    ],
    [
      "A hole in the map",
      0,
      "Relay post",
      [captain, smuggler, driver],
      0,
      m +
        " offers a seat on the last outbound freighter. " +
        c +
        " compares the mileage book with the chart. The one unpatrolled corridor is exactly the width of a civilian shuttle.",
      "We could send a fighter through sideways.",
      "Or we could ask for a ride.",
    ],
    [
      "The checkpoint",
      1,
      "Imperial customs",
      [driver, passenger, son],
      1,
      "An inspector hands the navigation medal to " +
        p +
        " and orders " +
        d +
        " out of the pilot’s seat. For the first time, the cartographer refuses to continue without the driver.",
      "You can let them take me off here.",
      "I could. And then who would point out the mines?",
    ],
    [
      "The architect",
      0,
      "Under the array",
      [rookie, passenger, captain],
      3,
      p +
        " admits to designing the array. The safe corridor was built for maintenance crews, hundreds of whom still live inside. " +
        r +
        " lowers the firing switch.",
      "How many people are in there?",
      "I stopped counting the day I signed the plans.",
    ],
    [
      "The long way round",
      0,
      "Service channel",
      [passenger, driver, rookie, smuggler],
      6,
      d +
        " follows the Sunday turns from memory while " +
        p +
        " talks the crews out through the service locks. " +
        r +
        " diverts the weapon’s beam into its own empty reflector.",
      "You can let go of the controls now.",
      "I did. Three turns back.",
    ],
    [
      "Two seats up front",
      1,
      "The orchard",
      [driver, passenger],
      7,
      "Years later, " +
        d +
        " arrives to find the shuttle’s rear seat gone. " +
        p +
        " has packed two lunches. The road to the orchard is clear in every direction.",
      "Which way today?",
      "Surprise me.",
    ],
  ];
  s.edges = [];
  const log = item(
    "Objects",
    "Mileage book",
    "An apparently trivial record of detours becomes a map through the blockade.",
  );
  s.items.push(log);
  const goals = s.items.filter((i) => i.kind === "Goals");
  const props = s.items.filter((i) => i.kind === "Objects");
  parts.forEach(
    ([title, thread, place, cast, art, summary, line, reply], i) => {
      const loc = item("Locations", place);
      s.items.push(loc);
      const v = s.scenes[i];
      v.title = title;
      v.sceneType = [
        "Aftermath",
        "Escape",
        "Decision",
        "Investigation",
        "Confrontation",
        "Reveal",
        "Action",
        "Resolution",
      ][i];
      v.summary = summary;
      v.art = art;
      v.arc = s.arcs[thread].id;
      v.refs = [...cast, loc, log, props[thread], goals[thread]].map(
        (p) => p.id,
      );
      const talk =
        cast[0].name.toUpperCase() +
        "\n" +
        line +
        "\n\n" +
        cast[1].name.toUpperCase() +
        "\n" +
        reply;
      v.text =
        s.mode === "Dialogue"
          ? talk
          : s.mode === "Narrative"
            ? summary
            : s.mode === "Outline"
              ? ""
              : summary + "\n\n" + talk;
    },
  );
  for (const [from, to] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [2, 4],
    [3, 5],
    [4, 6],
    [5, 6],
    [6, 7],
  ])
    s.edges.push(edge(s.scenes[from].id, s.scenes[to].id, s.scenes[to].arc));
  s.scenes[2].choices = [
    {
      label: "Share the log",
      characterId: passenger.id,
      next: s.scenes[3].id,
      outcome: "The rebels learn the route before the checkpoint closes.",
    },
    {
      label: "Hide the log",
      characterId: driver.id,
      next: s.scenes[4].id,
      outcome: "Only the driver can guide the rescue.",
    },
  ];
}
