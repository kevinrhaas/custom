import type { Chapter } from "./linkedTypes";

export const downtown: Chapter = {
  title: "Six passengers and a corpse",
  year: "1893_downtown",
  intro: {
    id: "arrival",
    anchor: "central_station_approach",
    location: "Central Station · arrivals, July 8",
    staging: "EXT. DAY",
    symbol: "Ticket",
    title: "The train with two destinations",
    type: "Journey",
    cast: ["clara", "sam", "silas", "tully"],
    objects: ["ticket", "horn", "transit"],
    goal: "Work out why one travel trunk needs three tickets.",
    action:
      "A red trunk sits in the sun. Two dresses inside are having a small disagreement about money. A woman in a porter’s cap plugs her speaking tube into the survey case on the lid. The voices of a detective and a former sapper join in.",
    lines: [
      ["tully", "Who exactly am I delivering?"],
      [
        "sam",
        "The man on the glass is Sam Pike. Silas Venn is on the horn. My sister is the angry dress.",
      ],
      ["clara", "I’m the other one."],
      ["silas", "Where does the trunk go?"],
      [
        "tully",
        "The fair. If you'd like it to get there unopened, that costs considerably more.",
      ],
    ],
    play: 2,
    turn: ["tully", "Recognizes a profitable secret.", 1],
  },
  tracks: [
    [
      {
        id: "broker",
        anchor: "central_station_approach",
        location: "Central Station · taxi rank",
        staging: "EXT. DAY",
        symbol: "Contract",
        title: "The gentleman in the queue",
        type: "Negotiation",
        cast: ["sam", "holmes", "tully"],
        objects: ["ticket", "card", "transit"],
        goal: "Choose what to follow when the broker separates a packet from its owner.",
        action:
          "Six silver luggage checks dangle from a gentleman’s watch chain. A seventh glints inside his cuff. Through a steam transit in the porter’s cart Sam sees H. H. Holmes offering life policies on the six men in a passing cab. Nell Tully has the same six names on a packet of death certificates.",
        lines: [
          ["tully", "They’re out for a drive, Doctor."],
          [
            "holmes",
            "I don’t see any reason to make paperwork wait upon an accident.",
          ],
          ["sam", "Ask him about the seventh one."],
          ["holmes", "In my pocket, Miss Tully, or in my fee?"],
        ],
        play: 5,
        turn: [
          "sam",
          "Chooses between following the forgery and identifying its customer.",
          0,
        ],
        choices: [
          [
            "sam",
            "Let Tully take the seventh check",
            "A job number connects Holmes to the eugenics exhibit.",
            "check",
          ],
          [
            "sam",
            "Warn the men in the cab",
            "Six passengers go looking for the man who bought their deaths.",
            "cab",
          ],
        ],
      },
      {
        id: "check",
        anchor: "central_station_approach",
        location: "Central Station · taxi rank",
        staging: "EXT. DAY",
        symbol: "Evidence",
        title: "The customer is always late",
        type: "Reveal",
        cast: ["sam", "tully", "holmes"],
        objects: ["ticket", "card"],
        goal: "Read the printer’s job number under the lining.",
        action:
          "Tully returns the gentleman’s hat. As he bows, his seventh check finds its way onto her thumb. It bears his own name, a hole punched straight through the date of death and a printer’s number. Four, with a hook.",
        lines: [
          ["holmes", "I trust we’re square."],
          ["tully", "The buyer took out a policy on you, too."],
          ["sam", "There's a nice thing. A wholesaler."],
        ],
        play: 2,
        turn: [
          "tully",
          "Gains leverage on a man who thought he had none to lose.",
          1,
        ],
      },
      {
        id: "cab",
        anchor: "central_station_approach",
        location: "Central Station · taxi rank",
        staging: "EXT. DAY",
        symbol: "Warning",
        title: "Seven cents a head",
        type: "Action",
        cast: ["sam", "tully", "holmes"],
        objects: ["card", "ticket"],
        goal: "Get a signature from each passenger in the cab.",
        action:
          "Nell climbs onto the running board and offers the passengers a refund on their funerals. Six hands reach for the pencil. Holmes gets into another cab and orders the driver to take the long way to the fair.",
        lines: [
          ["sam", "You’ve got six living witnesses."],
          ["tully", "For forty-two cents. You ever seen justice this cheap?"],
          ["holmes", "Driver, by way of Milwaukee."],
        ],
        play: 2,
        turn: ["sam", "Leaves the passengers with proof they can use.", 2],
      },
    ],
    [
      {
        id: "ticket",
        anchor: "congress_alley_elevated_approach",
        location: "Congress terminal · cloakroom",
        staging: "INT. DAY",
        symbol: "Cargo",
        title: "Fifty cents to lose it",
        type: "Investigation",
        cast: ["clara", "lettie", "tully"],
        objects: ["linen", "ticket"],
        goal: "Match the torn claim check to the empty seam.",
        action:
          "A hand-stitched pocket hangs inside an empty dress. From the next hook a second dress points to a matching tear on Nell Tully’s cuff. The stolen luggage ring has a sideline in selling people the contents of their own pockets.",
        lines: [
          ["clara", "You work both stations?"],
          ["tully", "The terminals are honest. Everything in between is mine."],
          ["lettie", "I’ll give you a dollar for the ticket."],
          ["tully", "Fifty cents. I promised the printer I’d lose it."],
          ["clara", "On the back here it says six admissions. To what?"],
        ],
        play: 4,
        turn: ["clara", "Connects a stolen print order to the passengers.", 1],
      },
    ],
    [
      {
        id: "copyist",
        anchor: "state_south_water",
        location: "State and South Water · newspaper counter",
        staging: "EXT. DAY",
        symbol: "Papers",
        title: "The page turned over",
        type: "Meeting",
        cast: ["elsie", "silas", "mae"],
        objects: ["folio", "horn", "wax"],
        goal: "Compare the face and reverse of Elsie’s family deed.",
        action:
          "Two documents share one piece of paper. The front survived the Court House fire in a copyist’s coat. The back bears a fresh certificate that declares the children of Six Court strangers to their own homes. The seal reads Garden City Abstract Company.",
        lines: [
          [
            "elsie",
            "In 1872 the Burnt Records Act helped us prove who owned the houses. It took them twenty-one years to get at us from the other side.",
          ],
          ["silas", "Of the law?"],
          ["elsie", "Of the page."],
          [
            "mae",
            "I know who sold them your grandmother’s voice. Meet me on the Midway.",
          ],
        ],
        play: 4,
        turn: [
          "elsie",
          "Brings the family’s private document into the case.",
          1,
        ],
      },
    ],
  ],
};

export const fair: Chapter = {
  title: "The free sample",
  year: "1893",
  intro: {
    id: "booth",
    anchor: "grand_basin_west_bank",
    location: "Grand Basin · demonstration booth, July 8",
    staging: "EXT. DAY",
    symbol: "Convergence",
    title: "Three customers for one chair",
    type: "Meeting",
    cast: ["sam", "clara", "silas", "printer"],
    objects: ["card", "horn", "plate"],
    goal: "Find the three lines feeding the machine behind the booth.",
    action:
      "For a nickel the machine will tell a visitor where to live. Nell Bell, an apprentice printer, has put the same card in three times. Three different addresses. In the white plaster wall behind it, three lengths of copper pipe tick like watches.",
    lines: [
      ["printer", "The man said I’d done it wrong."],
      ["sam", "You did. You tried it twice."],
      ["clara", "Look who's got a finger on the lever."],
      [
        "silas",
        "I can hear the bids from here. They’re selling the houses out from under you.",
      ],
    ],
    play: 2,
    turn: ["printer", "Realizes a defective print job is evidence.", 1],
  },
  tracks: [
    [
      {
        id: "odds",
        anchor: "midway_at_woodlawn",
        location: "Midway · a bookie’s flower cart",
        staging: "EXT. DAY",
        symbol: "Money",
        title: "The flowers have odds",
        type: "Negotiation",
        cast: ["mae", "sam", "tully"],
        objects: ["ticket", "transit", "card"],
        goal: "Find the single bet Mae refuses to pay out.",
        action:
          "A carnation costs five cents. A white one costs eight hundred dollars. Mae Noon sets the stem in an ink bottle and holds her betting book under the lens of Sam’s surveyor’s transit. Somebody has wagered against six families keeping their homes. Somebody else has bet on a seventh death.",
        lines: [
          [
            "mae",
            "I was going to pay it. Then the deceased came by to dispute the price.",
          ],
          ["sam", "The doctor with the mustache?"],
          ["tully", "Same one that met the train."],
          [
            "mae",
            "He brought his own death certificate. Wanted me to validate the parking of a horse.",
          ],
        ],
        play: 4,
        turn: [
          "mae",
          "Offers the house account to a detective instead of settling the bet.",
          1,
        ],
      },
    ],
    [
      {
        id: "print",
        anchor: "grand_basin_west_bank",
        location: "Grand Basin · print stand",
        staging: "EXT. DAY",
        symbol: "Ticket",
        title: "One ticket short",
        type: "Investigation",
        cast: ["printer", "clara", "lettie"],
        objects: ["ticket", "plate", "linen"],
        goal: "Find out why the order for six admissions made seven impressions.",
        action:
          "Six pink tickets dry on a string. A seventh, still wet, sticks to the back of Nell Bell’s apron. It’s a job ticket for a machine that prints a family’s supposed fitness on one side and a bid for their address on the other. A lace cuff in the display case reaches out and taps the price.",
        lines: [
          ["printer", "You saw the sleeve do that?"],
          ["lettie", "We usually get a little applause."],
          [
            "clara",
            "That’s my address. Water Court. Why is there a price on my kitchen?",
          ],
          [
            "printer",
            "My master said these were souvenirs. He’ll be back in a minute.",
          ],
        ],
        play: 4,
        turn: [
          "printer",
          "Has to choose what to risk on her first day at the press.",
          0,
        ],
        choices: [
          [
            "clara",
            "Ask Nell to pull a proof",
            "A print of the buyers’ side survives. The boss will know someone saw it.",
            "proof",
          ],
          [
            "clara",
            "Give Nell time to warn the queue",
            "The families can refuse the test. Nell has to leave the plate behind.",
            "queue",
          ],
        ],
      },
      {
        id: "proof",
        anchor: "grand_basin_west_bank",
        location: "Grand Basin · print stand",
        staging: "EXT. DAY",
        symbol: "Evidence",
        title: "A mirror and a nickel",
        type: "Reveal",
        cast: ["printer", "clara", "lettie"],
        objects: ["plate", "ticket"],
        goal: "Read the backward line under the print roller.",
        action:
          "Nell pulls a print on the back of her pay envelope. Lettie holds it up to the nickel plating. In reverse the little row of stars spells out a name. THORNE. Under the name someone has cut a delivery address on Prairie Avenue.",
        lines: [
          ["printer", "He’ll fire me for this."],
          ["clara", "I know a place that needs a printer."],
          ["printer", "Does it still belong to you?"],
        ],
        play: 2,
        turn: [
          "printer",
          "Trades the security of an apprenticeship for evidence.",
          1,
        ],
      },
      {
        id: "queue",
        anchor: "grand_basin_west_bank",
        location: "Grand Basin · print stand",
        staging: "EXT. DAY",
        symbol: "Shield",
        title: "Last call for a free opinion",
        type: "Action",
        cast: ["printer", "clara", "lettie"],
        objects: ["ticket", "card"],
        goal: "Get the cards back into the hands of the people who filled them out.",
        action:
          "Lettie climbs onto the stand and announces a fee of twelve dollars for anyone who fails the test. The line reverses. Nell gives back the cards, one by one. The last woman stays and writes down the address of every family willing to testify.",
        lines: [
          ["clara", "Will she keep those safe?"],
          [
            "printer",
            "She’s my mother. She’s kept a half dollar from my father for seventeen years.",
          ],
        ],
        play: 2,
        turn: [
          "printer",
          "Builds a witness list, at the cost of the original plate.",
          2,
        ],
      },
    ],
    [
      {
        id: "wheel",
        anchor: "jaunt_ferris_wheel_site",
        location: "Ferris wheel · listening booth",
        staging: "EXT. DAY",
        symbol: "Sound",
        title: "The laugh between the bells",
        type: "Suspense",
        cast: ["holmes", "silas", "elsie"],
        objects: ["wax", "horn", "triangle"],
        goal: "Hear what Holmes has spliced into the cylinder.",
        action:
          "A wax cylinder turns in a velvet-lined booth. H. H. Holmes plays a dead ferrywoman’s voice surrendering the rights of her grandchildren. Three neat iron notes follow. Elsie Pike asks to hear the scrap of wax in his wastebasket. Silas hears a child laugh where the third note should be.",
        lines: [
          ["holmes", "A little family history for a quarter."],
          ["elsie", "That was my grandmother’s boat."],
          ["silas", "Doctor, play the bit you cut away."],
          ["holmes", "I’m afraid that would be a separate attraction."],
        ],
        play: 5,
        turn: [
          "elsie",
          "Recognizes a fraud in the space between two sounds.",
          1,
        ],
      },
    ],
  ],
};
