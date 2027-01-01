import type { Chapter } from "./linkedTypes";

export const future: Chapter[] = [
  {
    title: "The price of a good family",
    year: "1904",
    intro: {
      id: "prairieCall",
      anchor: "glessner_house",
      location: "Prairie Avenue at Eighteenth · July 1",
      staging: "EXT. DAY",
      symbol: "City",
      title: "The afternoon delivery",
      type: "Suspense",
      cast: ["sam", "clara", "silas"],
      objects: ["transit", "press", "horn"],
      goal: "Find out what the Trust is buying on Prairie Avenue.",
      action:
        "Three wicker baskets hang off the back of a carriage, each with a different house number. In the Fourth Bell’s glass the driver leans out to pass the first one down. A peach rolls into the gutter. Then a photograph of a little girl.",
      lines: [
        ["sam", "Somebody’s written a price on that child."],
        [
          "clara",
          "Turn the glass, Sam. There’s a woman across the street in my good mourning coat.",
        ],
        ["silas", "Listen. Somebody’s tapping on my line with a spoon."],
        ["clara", "Answer it. You might get a knife and fork."],
      ],
      play: 2,
      turn: ["sam", "He sees a price beside a child’s name.", -1],
    },
    tracks: [
      [
        {
          id: "veraRoll",
          anchor: "field_house",
          location: "Prairie Avenue · curb outside Field House",
          staging: "EXT. DAY",
          symbol: "Science",
          title: "A remarkable recovery",
          type: "Confrontation",
          cast: ["sam", "vera"],
          objects: ["transit", "card", "stamp"],
          goal: "Catch Vera Thorne changing a family’s rating and identify the price that changes it.",
          action:
            "A pair of identical school portraits sticks out of Vera Thorne’s basket. The Trust director holds one to a brass inspection glass. Sam can see both through his transit. On Monday the little Ward girl was stamped UNFIT. By Tuesday her prospects had improved considerably. A railway bid for her block has been struck through in red.",
          lines: [
            ["sam", "What did you give her, Mrs. Thorne?"],
            ["vera", "Who’s on the inspection line?"],
            [
              "sam",
              "A very sick man. I’d like some of what cured that little girl overnight.",
            ],
            [
              "vera",
              "The railway pulled out. We can afford to let the Wards inherit now.",
            ],
            ["sam", "And you call that eugenics?"],
            ["vera", "On the front of the card. The figures go on the back."],
          ],
          play: 4,
          turn: [
            "sam",
            "He catches Vera pricing land under cover of a hereditary survey.",
            2,
          ],
        },
      ],
      [
        {
          id: "widowKey",
          anchor: "glessner_house",
          location: "Prairie Avenue · pavement opposite Glessner House",
          staging: "EXT. DAY",
          symbol: "Key",
          title: "A woman of the same measurements",
          type: "Reveal",
          cast: ["clara", "lettie", "widow"],
          objects: ["deed", "linen", "press"],
          goal: "Get the combination of the Court House vault from the older widow.",
          action:
            "A brass key on a blue ribbon dangles from a widow’s wrist. Two dresses on a delivery rack fill out as Clara and Lettie lean closer through the pleater. The widow has Clara’s chipped tooth. In this possible future she has kept the Trust’s accounts for thirty-three summers. She unfolds a tailor’s bill for a coat Sam never wore.",
          lines: [
            [
              "widow",
              "I remember standing where you are. I thought I’d be better looking.",
            ],
            ["clara", "I saw that hand sign Sam’s name."],
            [
              "widow",
              "On the confession. They gave me the deed to the blue-door cottage. Look what else I kept.",
            ],
            [
              "clara",
              "Forty neck, nine chest, sixty-two sleeve. What were we dressing, a giraffe?",
            ],
            [
              "widow",
              "The dial on cage four. Forty, nine, sixty-two. That’s where Doyle keeps the other paper.",
            ],
            ["lettie", "Why tell us?"],
            ["widow", "I’d like to know how it feels to turn him down."],
          ],
          play: 4,
          turn: [
            "clara",
            "She learns the combination from a version of herself who paid dearly for it.",
            1,
          ],
        },
      ],
      [
        {
          id: "juneCase",
          anchor: "glessner_tour_stable",
          location: "Eighteenth Street · alley by the Glessner stable",
          staging: "EXT. DAY",
          symbol: "Fruit",
          title: "Two cylinders, one good spring",
          type: "Decision",
          cast: ["silas", "june", "wheat", "elsie"],
          objects: ["wax", "horn"],
          goal: "Help June choose between keeping Jane’s recorded voice and catching Wheat on wax.",
          action:
            "A school satchel ticks on the stable wall beside a basket of peaches. Fourteen-year-old June Pike taps a spoon against the recorder horn until Silas answers. Dr. Wheat is offering her mother Elsie cash to swear she never lived at Six Court. The doctor slips Jane’s recording into his coat. June hooks a finger through the ribbon of its case. Her other hand grips the spring of a recorder loaded with fresh wax.",
          lines: [
            [
              "june",
              "If I pull him back he’ll see the recorder. If I let him go he takes Gran’s voice.",
            ],
            [
              "elsie",
              "That’s a good deal of money for a doctor to carry about.",
            ],
            [
              "wheat",
              "Madam, it’s a surprisingly expensive neighborhood to empty.",
            ],
            [
              "silas",
              "I can keep his voice coming down the horn. Which one do you want to keep, June?",
            ],
          ],
          play: 3,
          turn: [
            "june",
            "She has one chance to decide what her family will be able to prove.",
            0,
          ],
          choices: [
            [
              "june",
              "Pull Jane’s cylinder free",
              "Keep the family recording intact. Wheat leaves without naming his price on wax.",
              "voice",
            ],
            [
              "june",
              "Let the recorder run",
              "Catch Wheat buying false testimony. He takes Jane’s original away.",
              "wheat",
            ],
          ],
        },
        {
          id: "voice",
          anchor: "glessner_tour_stable",
          location: "Glessner stable · carriage rut",
          staging: "EXT. DAY",
          symbol: "Rescue",
          title: "A wheel’s width",
          type: "Action",
          cast: ["silas", "june", "elsie", "wheat"],
          objects: ["wax", "horn"],
          goal: "Guide June to the brown cylinder before the rear wheel reaches it.",
          action:
            "A ribbon trails from a brown cylinder rolling between the wheels. The doctor has the ribbon. June has the empty case. Silas hears the wax catch on a loose stone and calls the instant the wheel lifts. Elsie gets a fistful of her daughter’s waistband. June comes up filthy, triumphant and holding a piece of family history in each hand.",
          lines: [
            ["silas", "Now!"],
            ["wheat", "I hope the old lady has something useful to say."],
            ["elsie", "Let me see all ten fingers."],
            ["june", "Eleven. There’s her thumbprint on the wax."],
          ],
          play: 2,
          turn: [
            "june",
            "She saves Jane’s voice and gives up the recording of Wheat’s offer.",
            1,
          ],
        },
        {
          id: "wheat",
          anchor: "glessner_tour_stable",
          location: "Glessner stable · carriage step",
          staging: "EXT. DAY",
          symbol: "Witness",
          title: "What the peaches cost",
          type: "Suspense",
          cast: ["silas", "june", "wheat"],
          objects: ["wax", "horn"],
          goal: "Get Wheat to repeat the false statement and the price in a single take.",
          action:
            "A bright shaving of wax curls out of June’s satchel. Jane’s case disappears into the carriage with the doctor. June lets a peach fall under the step. Wheat bends to pick it up, his mouth a hand’s breadth from the hidden recorder.",
          lines: [
            [
              "silas",
              "Tell him you’re hard of hearing. They always lean closer.",
            ],
            ["june", "Eight hundred for Mother to say what, exactly?"],
            [
              "wheat",
              "That she never lived at Six Court. A thousand if she’ll swear it on the photograph. We already have a family to put in her place.",
            ],
            ["june", "Thank you. I got every word."],
          ],
          play: 2,
          turn: [
            "june",
            "She has Wheat’s bribe in his own voice. Jane’s cylinder goes with him.",
            1,
          ],
        },
      ],
    ],
  },
  {
    title: "Two minutes to noon",
    year: "1933",
    intro: {
      id: "noonCall",
      anchor: "start_avenue_of_flags",
      location: "Century of Progress · Avenue of Flags · July 1, 11:58 a.m.",
      staging: "EXT. DAY",
      symbol: "Time",
      title: "Kindly stand by",
      type: "Suspense",
      cast: ["sam", "clara", "silas"],
      objects: ["transit", "press", "horn"],
      goal: "Get the mechanic, the printer and the sound engineer ready before the noon sale.",
      action:
        "A paper clock on a sandwich board points to noon. Beneath it, SIX COURT, SIX HOUSES, ONE BID. The fair’s electric clock reads 11:58. All three branches of the Fourth Bell come through at once. A salesman on the loudspeaker promises a lifetime of perfect digestion.",
      lines: [
        ["sam", "Is that us going out over the fair?"],
        [
          "silas",
          "We’re still on the private line. I’ve put my thumb over the switch.",
        ],
        [
          "clara",
          "Good. I’ve just said something about the Trust I’d like to save for a much bigger audience.",
        ],
      ],
      play: 2,
      turn: [
        "silas",
        "He holds the public channel closed until the others are ready.",
        1,
      ],
    },
    tracks: [
      [
        {
          id: "wardCard",
          anchor: "jaunt_hall_of_science_court",
          location: "Hall of Science · demonstration court · 11:58 a.m.",
          staging: "EXT. DAY",
          symbol: "Machine",
          title: "The mechanic’s mother",
          type: "Investigation",
          cast: ["sam", "ward"],
          objects: ["card", "plate", "transit"],
          goal: "Help Nell Ward make the sorter reveal who bid for Water Court.",
          action:
            "A little girl’s portrait is caught in the teeth of the automatic family sorter. Nell Ward, the mechanic, has the machine’s brass jaw propped open with her lunch tin. It keeps trying to swallow her mother’s card. Through the service glass Sam spots a second printing plate turning under the first.",
          lines: [
            [
              "ward",
              "They paid me to build the part that counts the children. I’d like a look at the part they locked.",
            ],
            [
              "sam",
              "Feed it the card backward. Let me see what lands on the back.",
            ],
            [
              "ward",
              "Illinois Amalgamated. A bid, a lot number and a fee for removing Mother.",
            ],
            [
              "sam",
              "Keep that side up, Miss Ward. I might need you to read it.",
            ],
          ],
          play: 3,
          turn: [
            "ward",
            "She has the Trust’s bid on the reverse of her mother’s card.",
            1,
          ],
        },
      ],
      [
        {
          id: "bellProof",
          anchor: "start_avenue_of_flags",
          location: "Avenue of Flags · souvenir print cart · 11:58 a.m.",
          staging: "EXT. DAY",
          symbol: "Papers",
          title: "Miss Bell’s extra",
          type: "Action",
          cast: ["clara", "lettie", "printer"],
          objects: ["linen", "plate"],
          goal: "Get Nell Bell’s print cart ready to run a correction before the sale.",
          action:
            "A strip of blue linen flaps from a souvenir press beside the flags. The printer, Nell Bell, has used her great-grandmother Sabine’s last good hem to patch a slipping feed belt. Clara and Lettie stand up inside two empty pageant costumes. The only paper left in the cart is a stack of Six Court auction notices.",
          lines: [
            [
              "printer",
              "The Trust paid me in advance to print the sale of my own shop. I may have overcharged.",
            ],
            [
              "clara",
              "Lettie, hold the belt. Miss Bell, what’s on the other side of those notices?",
            ],
            [
              "printer",
              "Nothing yet. I can give you three hundred copies of whatever you say next.",
            ],
            ["lettie", "In that case do take your time, Clara."],
          ],
          play: 3,
          turn: [
            "printer",
            "She turns the notices face down and waits for the words to print.",
            1,
          ],
        },
      ],
      [
        {
          id: "juneSignal",
          anchor: "jaunt_sky_ride_west",
          location: "Sky Ride · west tower sound booth · 11:58 a.m.",
          staging: "INT. DAY",
          symbol: "Broadcast",
          title: "The red lamp stays dark",
          type: "Suspense",
          cast: ["silas", "june"],
          objects: ["wax", "horn"],
          goal: "Help June isolate the fair’s broadcast circuit and hold it open for a decision.",
          action:
            "Two black plugs hang above a red lamp at the sound desk. June Pike has a wax cylinder cued under the needle and a breakfast cereal commercial in her headphones. A Sky Ride car rolls overhead. The vibration makes both plugs dance. Silas hears his own cough come back through one of them a fraction late.",
          lines: [
            [
              "june",
              "One line feeds a loudspeaker above a men’s lavatory. The other goes to six states.",
            ],
            [
              "silas",
              "The one with the echo comes back to me. Hold the other ready.",
            ],
            [
              "june",
              "Ninety seconds between breakfast cereal and the livestock prices. Say the word.",
            ],
            [
              "silas",
              "Wait for it, Miss Pike. I’d like us to know who we’re going to hurt.",
            ],
          ],
          play: 3,
          turn: [
            "june",
            "She has a public channel standing by. Nothing has gone on the air.",
            1,
          ],
        },
      ],
    ],
  },
];
