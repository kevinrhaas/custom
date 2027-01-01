import type { Chapter } from "./linkedTypes";

export const river: Chapter[] = [
  {
    title: "The price of a crossing",
    year: "1812",
    intro: {
      id: "firstJump",
      anchor: "first_fort_wharf",
      location: "First Fort Dearborn wharf · August 14",
      staging: "EXT. DAY",
      symbol: "Fortress",
      title: "Three callers on a wet line",
      type: "Journey",
      cast: ["sam", "clara", "silas"],
      objects: ["transit", "press", "horn"],
      goal: "Open all three branches of the Fourth Bell and find out what the landing was for.",
      action:
        "A wet boot print fills with water on the edge of the wharf. A second ago it was a puddle on the Court House tunnel floor. The first Jump takes. At the far end of the Fourth Bell, three people in 1871 have seven minutes of steam between them. Sam can see through a survey glass. Silas can speak through a ferry horn. On the laundry line an empty shift draws itself up to Clara’s exact height.",
      lines: [
        [
          "sam",
          "Fort Dearborn. August fourteenth, eighteen twelve. Clara, are you there?",
        ],
        ["clara", "From the neck down. Let me find a bonnet."],
        [
          "silas",
          "If you find my boots, leave them alone. I can still feel my feet in them.",
        ],
        [
          "clara",
          "Nothing crosses but what we see, hear and remember. So listen, both of you. Somebody’s selling this landing in our year.",
        ],
      ],
      play: 2,
      turn: ["clara", "She takes charge of the siblings’ first Jump.", 1],
    },
    tracks: [
      [
        {
          id: "ruthsLine",
          anchor: "river_mouth_1812",
          location: "River mouth · mooring stakes",
          staging: "EXT. DAY",
          symbol: "Compass",
          title: "Six intervals and a wet man",
          type: "Investigation",
          cast: ["sam", "ruth"],
          objects: ["line", "transit"],
          goal: "Count the spaces in Ruth’s line and learn who may use the sixty feet.",
          action:
            "A rope with six dark knots lies across the path to the water. Through his transit Sam spots a seventh caught under the heel of a man collecting a penny per cart. Ruth Vale, the rope maker, gives her line a little experimental twitch. The penny man sits down in the shallows. A wagon goes by for nothing.",
          lines: [
            ["sam", "Seven knots at ten feet. Seventy feet of frontage."],
            ["ruth", "You get paid by the foot, do you? Count the spaces."],
            ["sam", "Six. Sixty feet. Where does your property start?"],
            [
              "ruth",
              "At the rope. Ends at the other end of the rope. The way down here’s for anybody.",
            ],
            ["sam", "That gentleman in the river seems to disagree."],
            ["ruth", "That’s why I measure it twice a day."],
          ],
          play: 4,
          turn: [
            "sam",
            "He can distinguish the public passage from a private lot.",
            1,
          ],
        },
      ],
      [
        {
          id: "washList",
          anchor: "first_fort_wharf",
          location: "First Fort Dearborn wharf · wash landing",
          staging: "EXT. DAY",
          symbol: "Evidence",
          title: "The bill for sixteen corners",
          type: "Decision",
          cast: ["clara", "lettie", "sabine"],
          objects: ["linen", "press"],
          goal: "Decide which part of Sabine Bell’s wash list should survive.",
          action:
            "Four sheets hang over a rail, a strip of blue writing along the hem of the last. Clara and Lettie fill out a pair of local dresses just in time to catch Sabine’s laundry basket. A buyer has offered Sabine a dollar for the strip. Above the names of the families who owe her money stands the very mark a land buyer in 1871 calls proof of title, VEGA 4. A handcart rattles down the planks to collect it.",
          lines: [
            [
              "sabine",
              "Vega’s the boat. Four’s the sheets. He can have the stains for nothing.",
            ],
            [
              "lettie",
              "He wants the names. I know that look. I’ve done it for a magistrate.",
            ],
            [
              "clara",
              "I can get the whole thing pressed into a clean cloth, or I can get those names off before he sees them.",
            ],
            [
              "sabine",
              "One pass through the mangle, dear. Then it goes on the cart.",
            ],
          ],
          play: 3,
          turn: [
            "clara",
            "The proof she needs could cost six customers their privacy.",
            -1,
          ],
          choices: [
            [
              "clara",
              "Take an impression of Sabine’s mark",
              "Remember the telltale stitch for the fair. The buyer gets the names.",
              "mark",
            ],
            [
              "clara",
              "Wash out the customers’ names",
              "Earn the laundry workers’ help at the fair. Lose the exact mark.",
              "linen",
            ],
          ],
        },
        {
          id: "mark",
          anchor: "first_fort_wharf",
          location: "First Fort Dearborn wharf · laundry mangle",
          staging: "EXT. DAY",
          symbol: "Secret",
          title: "A star with a fishhook",
          type: "Reveal",
          cast: ["clara", "lettie", "sabine"],
          objects: ["linen"],
          goal: "Memorize the backward four and the hook before the buyer takes the strip.",
          action:
            "A blue star blooms on the clean cloth coming out between the rollers. Its lowest point bends like a fishhook. Beside it sits a backward four. Sabine tucks the copy into the lining of her basket. The original leaves on the cart with every name legible. Clara traces the impression on her palm until she could pick a counterfeit out of a hundred fairground receipts.",
          lines: [
            ["clara", "A backward four. A hook at the bottom of the star."],
            [
              "sabine",
              "I broke the needle there. He’ll copy the star. He won’t know what to do with the hook.",
            ],
            ["lettie", "Will you have trouble with those families?"],
            [
              "sabine",
              "I’ll have to go round to six doors tonight. You might have come along.",
            ],
          ],
          play: 2,
          turn: [
            "clara",
            "She knows how to spot a false receipt and who paid for the lesson.",
            1,
          ],
        },
        {
          id: "linen",
          anchor: "first_fort_wharf",
          location: "First Fort Dearborn wharf · rinsing trough",
          staging: "EXT. DAY",
          symbol: "Rescue",
          title: "Six perfectly respectable smudges",
          type: "Action",
          cast: ["clara", "lettie", "sabine"],
          objects: ["linen"],
          goal: "Erase the names and learn how to ask the laundry workers for shelter.",
          action:
            "A trough of hot suds stands under the rollers. Lettie sits on the handcart shaft, obliging its owner to negotiate with a dress of considerable determination. Clara draws the wet strip through a cake of soap. The family names go first. The details of Sabine’s mark go with them. Sabine folds one corner of the rescued sheet into a little blue ear.",
          lines: [
            [
              "sabine",
              "Turn a blue corner out like that at any Bell washhouse. Somebody’ll let you in the back.",
            ],
            ["clara", "Will they know it in eighty years?"],
            [
              "sabine",
              "They’ll know it as long as a woman needs a back way out.",
            ],
            [
              "lettie",
              "Excellent. Would you kindly show me this one? The gentleman’s fetched a stick.",
            ],
          ],
          play: 2,
          turn: [
            "clara",
            "She gives up the mark and earns the Bell laundry’s protection.",
            1,
          ],
        },
      ],
      [
        {
          id: "openBeat",
          anchor: "first_fort_covered_way",
          location: "Covered way to the river · ferry slip",
          staging: "EXT. DAY",
          symbol: "Sound",
          title: "A fare of one sneeze",
          type: "Suspense",
          cast: ["silas", "jane"],
          objects: ["horn", "triangle"],
          goal: "Listen for what Jane Pike leaves out of her ferry call.",
          action:
            "An iron triangle swings from a peg above the stern of a loaded ferry. Through the horn Silas hears two clear strokes. In the space where a third ought to fall, somebody sneezes under a tarpaulin on the bank. Jane Pike digs in an oar. The boat swings back hard enough to soak an officer from the belt down. A small passenger in a man’s hat scrambles aboard.",
          lines: [
            ["silas", "You missed a stroke, Mrs. Pike."],
            [
              "jane",
              "It’s his stroke. Some of them whistle. One little girl last week did a magnificent pig.",
            ],
            [
              "silas",
              "How do you know he belongs with the people in that boat?",
            ],
            ["jane", "I go back for him. That’s how he comes to belong."],
            ["silas", "Two strokes. Leave the third for an answer."],
          ],
          play: 4,
          turn: [
            "silas",
            "He can recognize Jane’s real call if somebody plays him a false one.",
            1,
          ],
        },
      ],
    ],
  },
  {
    title: "The sale of a street",
    year: "1835",
    intro: {
      id: "riverSale",
      anchor: "newberry_dole_wharf",
      location: "Newberry & Dole wharf · July 1",
      staging: "EXT. DAY",
      symbol: "Market",
      title: "Going, going, still in use",
      type: "Reveal",
      cast: ["sam", "clara", "silas"],
      objects: ["plat", "transit", "press", "horn"],
      goal: "Separate the public road, the houses it serves and the man selling both.",
      action:
        "A red auction flag snaps above a line of wagons at the wharf. Twenty-three years have passed on the river. In the tunnel under the Court House, a bead of sweat has barely reached the end of Sam’s nose. Three branches of the Fourth Bell pick up the same hammer blow. On the sale map a fat numeral 8 covers the road to the six houses of Six Court.",
      lines: [
        [
          "sam",
          "If that’s a building lot I’ve just seen a team of horses go through the parlor.",
        ],
        ["silas", "Who gets the six houses if the road goes?"],
        ["clara", "The man at the other end of that hammer, I expect."],
        [
          "sam",
          "I’ll get the survey number. Silas, see who has the right to stay.",
        ],
        ["clara", "Leave me the hammer."],
      ],
      play: 2,
      turn: [
        "sam",
        "He recognizes the auction as an attempt to trap six households.",
        1,
      ],
    },
    tracks: [
      [
        {
          id: "waterFour",
          anchor: "newberry_dole_wharf",
          location: "Newberry & Dole wharf · freight scales",
          staging: "EXT. DAY",
          symbol: "Map",
          title: "A street under a barrel",
          type: "Investigation",
          cast: ["sam", "kit"],
          objects: ["line", "plat", "transit"],
          goal: "Have Kit stretch the sixty-foot line and read the original survey mark.",
          action:
            "A barrel of salt pork balances on a raised iron corner by the freight scales. Kit Vale, the wharf clerk, has stretched his mother Ruth’s line from the first bollard. Through the transit Sam sees the last of its seven knots disappear under the barrel. Kit shoulders it aside. A plug pops out. Brine washes twenty years of cart grease off the iron.",
          lines: [
            [
              "kit",
              "If you’re the voice that told Mother she had seventy feet, she’s still cross.",
            ],
            ["sam", "Six intervals of ten. What’s stamped on the corner?"],
            [
              "kit",
              "W4. Water Court. Public way. That eight on the auction plat’s still wet.",
            ],
            ["sam", "I need you to keep that marker uncovered."],
            [
              "kit",
              "I’d dearly like to cover it. I’ve got a barrel of pork that needs a plug.",
            ],
          ],
          play: 4,
          turn: [
            "sam",
            "He recovers W4, the original designation of the public way.",
            2,
          ],
        },
      ],
      [
        {
          id: "auction",
          anchor: "lake_market",
          location: "Lake Market · auction stand",
          staging: "EXT. DAY",
          symbol: "Money",
          title: "Sold to the gentleman in the apron",
          type: "Confrontation",
          cast: ["clara", "lettie", "bunt"],
          objects: ["linen", "ledger", "plat"],
          goal: "Make Ezra Bunt show the crowd who is buying up the river lots.",
          action:
            "A little red ledger is nailed open to the auction stand by the point of a carving knife. Clara and Lettie take shape in two fishmongers’ aprons. Bunt calls out a price. Lettie answers from behind the stand in his own voice, a dollar higher. In under a minute Bunt has bought the whole river from himself. Clara pulls the knife and lifts the book. Every fourth star has the same buyer’s initials, C. V., already entered in ink.",
          lines: [
            ["bunt", "That lady has stolen my voice!"],
            [
              "lettie",
              "And an excellent morning I’ve had with it. Who’ll give me ten for the lake?",
            ],
            [
              "clara",
              "Look here, gentlemen. He had a buyer before any of you got out of bed.",
            ],
            ["bunt", "The star marks a silent partner."],
            [
              "clara",
              "You might ask him to say a few words. These men want their deposits.",
            ],
          ],
          play: 4,
          turn: [
            "clara",
            "She exposes Bunt’s sham bids and remembers the initials beside the fourth star.",
            2,
          ],
        },
      ],
      [
        {
          id: "lastWord",
          anchor: "south_water",
          location: "South Water Street · signing table",
          staging: "EXT. DAY",
          symbol: "Contract",
          title: "One ear, two tables",
          type: "Decision",
          cast: ["silas", "jane", "elsie"],
          objects: ["horn", "folio", "triangle"],
          goal: "Choose which record to hear before the steam needle leaves July 1835.",
          action:
            "Two boards on trestles stand a cart’s length apart on South Water Street. At one, Jane Pike is about to read the terms of her trust for the six houses. At the other, six carters are signing a declaration that the way down to the water belongs to the public. Elsie bends over the old folio beside Silas in 1871. Both readings start at once. The horn can follow one.",
          lines: [
            [
              "elsie",
              "That’s my grandmother at the near table. Somebody’s scraped the last line of her deed clean off.",
            ],
            ["silas", "And the other lot?"],
            [
              "jane",
              "Six good men to swear the way stays open. I’d keep the names if I were you. They’re harder to get together than a decent hand of cards.",
            ],
            ["silas", "Ada’s needle’s slipping. Pick a table, Venn."],
          ],
          play: 3,
          turn: [
            "silas",
            "He has to choose which part of the public record to recover.",
            0,
          ],
          choices: [
            [
              "silas",
              "Hear Jane’s exact household clause",
              "Protect the children taken in at Six Court. Miss the carters’ names.",
              "clause",
            ],
            [
              "silas",
              "Take down all six witnesses",
              "Preserve the sworn public easement. Leave the household clause in doubt.",
              "witnesses",
            ],
          ],
        },
        {
          id: "clause",
          anchor: "south_water",
          location: "South Water Street · Jane’s deed table",
          staging: "EXT. DAY",
          symbol: "Family",
          title: "Who gets a place at supper",
          type: "Reveal",
          cast: ["silas", "jane", "elsie"],
          objects: ["horn", "folio"],
          goal: "Repeat the whole clause back to Jane, including the children.",
          action:
            "A broad black thumbprint sits beside the last word on Jane’s deed. The clerk tries to sand the page while the ink is running. Jane traps his wrist under a loaf of bread and reads the line into the horn. In the tunnel Elsie follows the scraped fibers of her copy with a fingertip. Her finger stops exactly where the thumbprint should be.",
          lines: [
            [
              "jane",
              "For the households in possession, and the children they take in.",
            ],
            [
              "silas",
              "For the households in possession, and the children they take in. Would that include a boy who came over on the ferry in somebody else’s hat?",
            ],
            ["jane", "It had better. That’s him trying to sand the page."],
            [
              "elsie",
              "I was taken in, too. I thought I’d have to leave when my mother died.",
            ],
            ["silas", "Read it once more, Elsie. I want to hear you say it."],
            ["elsie", "And the children they take in."],
          ],
          play: 3,
          turn: [
            "elsie",
            "She learns that her grandmother wrote her into the household before she was born.",
            2,
          ],
        },
        {
          id: "witnesses",
          anchor: "south_water",
          location: "South Water Street · carters’ declaration",
          staging: "EXT. DAY",
          symbol: "Witness",
          title: "Six men and a very slow horse",
          type: "Action",
          cast: ["silas", "elsie", "jane"],
          objects: ["horn", "folio", "line"],
          goal: "Match each witness’s spoken name to a signature on the public easement.",
          action:
            "A gray horse is backing a cart toward the table with the six signatures. Silas hears the first five names through a racket of loose harness. The sixth man takes one look at the approaching tail and bolts. Jane whistles. The horse stops. In the tunnel Elsie holds the wafer-thin leaf up to the lamp. Under a strip pasted across the bottom she can just make out the last signature.",
          lines: [
            ["silas", "Moss, Keane, Dunn, Webb, Long. Who’s my sixth?"],
            ["jane", "Isaac Quick. Best name on the page just now."],
            [
              "elsie",
              "I. Quick. Here he is. All six signed for a public way, sixty feet, to be kept open in perpetuity.",
            ],
            ["silas", "Can you make out what Jane put in the other deed?"],
            [
              "elsie",
              "No. But I can put six signatures in front of a judge. Even Mr. Quick’s.",
            ],
          ],
          play: 3,
          turn: [
            "silas",
            "He has six sworn names to defend public access and a gap in the deed.",
            1,
          ],
        },
      ],
    ],
  },
];
