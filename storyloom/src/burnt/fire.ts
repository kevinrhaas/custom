import type { Chapter } from "./linkedTypes";

export const fire: Chapter = {
  title: "The charge for a Sunday call",
  year: "1871",
  intro: {
    id: "bell",
    anchor: "fire_court_house",
    location: "Court House · steam gallery, October 9, 1:12 a.m.",
    staging: "INT. NIGHT",
    symbol: "Machine",
    type: "Meeting",
    title: "The fourth bell",
    cast: ["sam", "clara", "silas", "elsie"],
    objects: ["horn", "transit", "press", "folio"],
    goal: "Find the common pipe behind three instruments.",
    action:
      "Three service bells hang above the Recorder’s stove. Sam has followed an empty strongbox here, Clara a plate from a costume press, Silas a voice he recognizes as his own. Elsie pulls three cords. A fourth bell rings under the street. A whistle answers from a world’s fair twenty-two years away.",
    lines: [
      [
        "elsie",
        "A surveyor, a seamstress and a dead man. Those are the three people allowed to correct the register.",
      ],
      ["sam", "He looks pretty well."],
      ["silas", "I got better."],
      [
        "clara",
        "Seven minutes before the steam runs out. Take a line apiece. If you hear anybody say Vega Four, yell.",
      ],
    ],
    play: 2,
    turn: [
      "elsie",
      "Trusts three strangers with the records she was hired to guard.",
      1,
    ],
  },
  tracks: [
    [
      {
        id: "barn",
        anchor: "case_barn_alley",
        location: "DeKoven Street · barn alley, October 8, 9 p.m.",
        staging: "EXT. NIGHT",
        symbol: "Fire",
        type: "Action",
        title: "The gentleman taking notes",
        cast: ["sam", "doyle", "clara"],
        objects: ["box", "receipt"],
        goal: "Choose what to take out of the alley before the wind turns.",
        action:
          "An empty box counts one. For $250 down and another $250 on delivery, Sam Pike has turned the key and lifted the handle. A second bottom springs open. Fire runs along the hay. Clara gets the boys down from the loft. Tom Doyle, Sam’s old partner, watches with his notebook open at tomorrow’s date.",
        lines: [
          ["sam", "You were supposed to watch the back."],
          ["doyle", "That’s where I am."],
          ["clara", "Watch it less. Get a bucket."],
          ["doyle", "For half a grand I thought you’d have brought your own."],
        ],
        play: 4,
        turn: ["sam", "Realizes a witness was booked before the crime.", -2],
        choices: [
          [
            "sam",
            "Take Doyle’s notebook",
            "A receipt names the man who ordered both confessions.",
            "ink",
          ],
          [
            "sam",
            "Carry the coughing stable boy out",
            "An eyewitness lives to contradict the report.",
            "boy",
          ],
        ],
      },
      {
        id: "ink",
        anchor: "case_barn_alley",
        location: "DeKoven Street · barn alley, October 8, 9 p.m.",
        staging: "EXT. NIGHT",
        symbol: "Ledger",
        type: "Reveal",
        title: "A receipt for two",
        cast: ["sam", "doyle", "clara"],
        objects: ["receipt"],
        goal: "Read the line above the torn edge.",
        action:
          "Sam gets the book. Doyle gets the cover. Clara drags a boy to a neighbor’s stoop. There, under a charge for cab fare, is a receipt for two admissions of guilt. Payment approved by Josiah Penrose. A dead line of type reads S. PIKE / S. VENN.",
        lines: [
          ["sam", "Who’s Venn?"],
          ["doyle", "The fellow we use if you don’t work out."],
          ["clara", "You’ve got an understudy, Sam."],
        ],
        play: 2,
        turn: ["sam", "Secures a link between the two frames.", 1],
      },
      {
        id: "boy",
        anchor: "case_barn_alley",
        location: "DeKoven Street · barn alley, October 8, 9 p.m.",
        staging: "EXT. NIGHT",
        symbol: "Rescue",
        type: "Escape",
        title: "Paid to remember",
        cast: ["sam", "boy", "clara"],
        objects: ["box"],
        goal: "Ask the boy what the man in the brown coat wanted.",
        action:
          "Sam hoists the smallest boy over the fence. The child spits soot into his palm and carefully makes change for a dollar. Somebody has paid him to describe a brown coat. Sam’s is black.",
        lines: [
          ["boy", "Do I give it back?"],
          ["clara", "Did he get what he paid for?"],
          ["boy", "He did till you rescued me."],
        ],
        play: 2,
        turn: ["boy", "Decides to describe what he saw.", 2],
      },
    ],
    [
      {
        id: "costume",
        anchor: "sunday_state_street",
        location: "State and Madison · wardrobe cart from McVicker’s",
        staging: "EXT. NIGHT",
        symbol: "Key",
        type: "Investigation",
        title: "The wage of a ghost",
        cast: ["clara", "lettie", "barnaby"],
        objects: ["plate", "linen", "press"],
        goal: "Match the four holes in a loose brass plate to the pleating press.",
        action:
          "A costume trunk on a handcart shivers every time the street bell sounds. Lettie has taken it from the theatre. The Trust rented Barnaby’s press for a historical pageant and returned it with a printing plate screwed to the rollers. Clara lays a wet sleeve on it. Her own hand, thirty years older, waves back.",
        lines: [
          ["barnaby", "Originally it did cuffs."],
          ["lettie", "Now it does forearms. Where’s the rest of her?"],
          [
            "clara",
            "Signing my brother’s name to a confession. Get this cart to the Court House.",
          ],
        ],
        play: 4,
        turn: [
          "clara",
          "Sees that the person selling Sam out might be herself.",
          -1,
        ],
      },
    ],
    [
      {
        id: "urn",
        anchor: "fire_harrison_wabash",
        location: "Harrison and Wabash · rooms of Mrs Bell, 9:32 p.m.",
        staging: "INT. NIGHT",
        symbol: "Sound",
        type: "Suspense",
        title: "Tea for the late Mr Venn",
        cast: ["silas", "ada"],
        objects: ["horn", "folio", "key"],
        goal: "Listen under the tea urn while Ada takes the second call.",
        action:
          "An alarm key hangs from the spout. Silas Venn has been sitting in Ada Bell’s parlor since eight. At half past nine he hears himself confess to setting a fire across town. The voice stops to clear its throat. So does he.",
        lines: [
          ["ada", "They wanted a second man in case the first one lived."],
          ["silas", "You charge to speak with the dead. I’m right here."],
          ["ada", "You’d be astonished what a small difference that makes."],
          ["silas", "Take me to the other end of that pipe."],
        ],
        play: 4,
        turn: [
          "silas",
          "Recognizes that his job as a backup was to take the blame.",
          -2,
        ],
      },
    ],
  ],
};
