// One optional personal exchange per recording. The same people can be
// revisited later, even when their main investigation has already closed.
export const memories = [
  {
    place: "Grand Basin · July 1893",
    key: "print",
    ask: "Nell, did you hear Ma this morning?",
    answer:
      "Just the two short rings she used to give when she wanted us home. I thought it was the press. Jo, the belt wasn’t on yet.",
  },
  {
    place: "Water Court · October 1871",
    key: "washList",
    ask: "Why count the children twice?",
    answer:
      "Once at the door, once on the boat. See these two knots? A mother can’t be on both banks at once. The sheet tells her the little one made it across.",
  },
  {
    place: "The Bell kitchen · Winter",
    key: "bellProof",
    ask: "Do you remember your first winter with us?",
    answer:
      "I remember you standing on a book so I’d think you were tall. Forty years I’ve set type with that book under my left foot. The floor dips.",
  },
  {
    place: "The night exchange · 1893",
    key: "wheel",
    ask: "Doctor, do you recognize my voice?",
    answer:
      "Of course, Miss Bell. You say “connecting” twice when you’re tired. Our man at the land office used to wait for the second one.",
  },
  {
    place: "The public circuit · Noon",
    key: "juneSignal",
    ask: "June, who was still on the line?",
    answer:
      "A woman at the very end. Two short rings and then she said, “Both girls home.” I left it on the record. I hoped you wouldn’t mind.",
  },
] as const;

export const locals: Record<
  string,
  {
    who: string;
    trade: string;
    greeting: string;
    questions: [string, string][];
  }
> = {
  barn: {
    who: "doyle",
    trade: "Pinkerton detective",
    greeting:
      "I need a clear view of that door. Two steps to your left, friend.",
    questions: [
      [
        "Shouldn’t you be helping?",
        "I’ve got a man inside. He knows his business. Hear that little click? I’d watch the bottom of the box if I were you.",
      ],
      [
        "What are you writing down?",
        "I like to get a good description while the light holds. Settle a small point for me. What color coat is that fellow wearing?",
      ],
    ],
  },
  costume: {
    who: "lettie",
    trade: "Quick-change artist",
    greeting: "I’m taking my entire wardrobe for a walk. Mind the wheels.",
    questions: [
      [
        "Is somebody in that trunk?",
        "I packed it myself. Two queens, a milkmaid and half a horse. I’ll lift the lid if you’ll keep an eye on the cuffs.",
      ],
      [
        "What’s that contraption for?",
        "I used to put a skirt through it and get forty perfect pleats. Somebody’s fitted a brass plate since then. See those four little holes?",
      ],
    ],
  },
  urn: {
    who: "ada",
    trade: "Medium",
    greeting: "I’ve just made tea. The first cup’s free if you pour.",
    questions: [
      [
        "Why’s there a key on the spout?",
        "I like it where I can hear it rattle. That’s how I know a call’s coming through. Lean down a little, you’ll hear it too.",
      ],
      [
        "Are you expecting company?",
        "I’ve had one gentleman in that chair since eight. A minute ago I heard his voice asking to come in. Would you know them apart?",
      ],
    ],
  },
  ruthsLine: {
    who: "ruth",
    trade: "Rope maker",
    greeting: "I’ll thank you to get your heel off my livelihood.",
    questions: [
      [
        "How much rope have you laid out?",
        "I’ve a standing offer of a penny to anyone who gets it right the first time. Start at the stake and count your way to the water.",
      ],
      [
        "Do I pay that man to get through?",
        "I’ve been asking him the same thing all morning. Watch where he’s put his foot. I’m about to get an answer.",
      ],
    ],
  },
  washList: {
    who: "sabine",
    trade: "Laundress",
    greeting: "I can do you a collar by supper if you’ll take it damp.",
    questions: [
      [
        "What’s the blue writing on the sheet?",
        "I keep my accounts in the hem. Ink costs money and a corner does for a page. Come see what someone’s offered a dollar for.",
      ],
      [
        "Can I help take the wash down?",
        "I could use a steady hand on the rollers. Leave that last sheet hanging a minute. There’s something on it I’d sooner keep between us.",
      ],
    ],
  },
  openBeat: {
    who: "jane",
    trade: "Ferrywoman",
    greeting:
      "I’ve room for one more if the gentleman with the goose will hold it.",
    questions: [
      [
        "How do you know when to shove off?",
        "I give the bank a chance to speak first. You’ll hear better if you come round here by the triangle.",
      ],
      [
        "Who’s hiding under that canvas?",
        "I’ve got my suspicions. Would you listen for me while I turn the boat? The little ones can be terribly quiet.",
      ],
    ],
  },
  waterFour: {
    who: "kit",
    trade: "Wharf clerk",
    greeting:
      "I’m a barrel short of a full tally and I’m standing right beside it.",
    questions: [
      [
        "What’s wrong with that barrel?",
        "I’ve rolled it back three times. Every time I turn round it’s sitting on that same bit of iron. Come give me a shoulder.",
      ],
      [
        "Is this where the road ends?",
        "I’ve got a new map says it never began. My mother left me a better way to measure it. Take a look at the knot by the scales.",
      ],
    ],
  },
  auction: {
    who: "bunt",
    trade: "Land auctioneer",
    greeting: "I can give you a view of the river for the price of a good hat!",
    questions: [
      [
        "Can I see what I’m bidding on?",
        "I’ve drawn the whole thing to scale. Just a moment while I move my account book. Mind the knife holding it open.",
      ],
      [
        "Where’s that last bid coming from?",
        "I know a good offer when I hear one. Remarkable carrying voice on that gentleman. Step behind the stand and see if you can spot him.",
      ],
    ],
  },
  lastWord: {
    who: "jane",
    trade: "Ferrywoman",
    greeting:
      "I’ve brought bread for six men and ink for one. I may have that backward.",
    questions: [
      [
        "Are those papers yours?",
        "I’ve spent twenty years getting the last line of this one to suit me. Come close when I read it. The clerk’s in a dreadful hurry.",
      ],
      [
        "Why are the carts lined up?",
        "I need every one of those drivers to put his name on the other sheet. I’d be obliged if you’d listen as they call them out.",
      ],
    ],
  },
  broker: {
    who: "holmes",
    trade: "Insurance broker",
    greeting:
      "I can insure your journey in less time than it takes to hail a cab.",
    questions: [
      [
        "Do you travel with all that luggage?",
        "I travel quite light. My clients entrust me with their checks. You may count them if you like, while I straighten this cuff.",
      ],
      [
        "Is there room in that cab?",
        "I’m afraid every seat is taken. A good view from here, though. Perhaps you could help me match the faces to my papers.",
      ],
    ],
  },
  ticket: {
    who: "tully",
    trade: "Cloakroom attendant",
    greeting: "I take hats, coats and discreet inquiries. Hats are a nickel.",
    questions: [
      [
        "Have you found a torn ticket?",
        "I find dozens. A clean tear’s easy to match. If you’ve got the other half, I’d start with that dress hanging inside out.",
      ],
      [
        "Is that pocket supposed to hang loose?",
        "I’ve seen worse work on a Paris gown. Funny, though. I’ve a bit of thread just that color caught in my cuff.",
      ],
    ],
  },
  copyist: {
    who: "elsie",
    trade: "Deed copyist",
    greeting:
      "I’ll pay for the newspaper. I just need the counter underneath it.",
    questions: [
      [
        "How old is that paper?",
        "I carried it out of the Court House in the fire. There’s ink on my glove this morning. Would you hold this corner up to the light?",
      ],
      [
        "Do you need another pair of eyes?",
        "I know every word on the face of this deed. I’d be grateful if you’d read me the first line on the back.",
      ],
    ],
  },
  odds: {
    who: "mae",
    trade: "Flower seller",
    greeting:
      "I’ve got red carnations for sweethearts and white ones for the sporting gentleman.",
    questions: [
      [
        "How much for the white one?",
        "I’ll have to consult my book. The price moved quite a bit when a certain gentleman walked up under his own steam.",
      ],
      [
        "Why keep flowers in an ink bottle?",
        "I use the stems to mark a page when there’s a difference of opinion. See that last entry? I’d welcome a second opinion on it.",
      ],
    ],
  },
  print: {
    who: "printer",
    trade: "Apprentice printer",
    greeting:
      "Jo! Over here, by the water. I’ve gone and lost the job ticket on my first day.",
    questions: [
      [
        "What does it look like?",
        "Pink, about the size of your hand. I hung six admissions up to dry and the press went round seven times. Count them for me?",
      ],
      [
        "Where did you last have it?",
        "I tucked it in my apron. Jo, you’re my sister. You’d tell me if I was seeing things. Is that lace cuff in the window pointing at me?",
      ],
    ],
  },
  wheel: {
    who: "holmes",
    trade: "Phonograph exhibitor",
    greeting:
      "I have the voices of old Chicago here. A quarter buys a private audience.",
    questions: [
      [
        "Can I hear a sample?",
        "I have a boatwoman with a splendid low register. Put your ear to the horn. See if you can hear the iron ring above the water.",
      ],
      [
        "What are those curls of wax?",
        "I trim a little here and there for the comfort of the listener. That lady’s asked to hear the trimmings. You’re welcome to join her.",
      ],
    ],
  },
  veraRoll: {
    who: "vera",
    trade: "Survey director",
    greeting: "I’ve a dozen calls to make before tea. Do walk with me.",
    questions: [
      [
        "Did you drop a school photograph?",
        "I did. There should be a second one in the basket. Lay them side by side and tell me which one bears the later stamp.",
      ],
      [
        "What sort of survey is it?",
        "I advise people on the prospects of a neighborhood. Have a look through the inspection glass. That red pencil mark is today’s news.",
      ],
    ],
  },
  widowKey: {
    who: "widow",
    trade: "Retired bookkeeper",
    greeting: "I’d forgotten how heavy a good mourning coat can be in July.",
    questions: [
      [
        "Why wear a key on your wrist?",
        "I waited a long time for a door of my own. It’s a comfort to feel the weight. Come closer. Have we met at a fitting?",
      ],
      [
        "Are you waiting for the dressmaker?",
        "I am, although this old bill is for a gentleman’s coat. I’d love to hear what a professional makes of the measurements.",
      ],
    ],
  },
  juneCase: {
    who: "june",
    trade: "Schoolgirl",
    greeting:
      "I’m supposed to be buying peaches. You can see how well that’s going.",
    questions: [
      [
        "What’s ticking in your schoolbag?",
        "I made a little recorder with a clock spring. Listen when I tap the horn with this spoon. Sometimes a man answers.",
      ],
      [
        "Why are you holding that ribbon?",
        "I tied it round something that belongs to my mother. Now look where the other end goes. Quietly, please. He’s turning round.",
      ],
    ],
  },
  wardCard: {
    who: "ward",
    trade: "Exhibit mechanic",
    greeting:
      "I’d be having lunch about now if the machine would give me back my tin.",
    questions: [
      [
        "Whose picture is caught in there?",
        "I’ve got a bigger copy of it on my mantel at home. If you look through the service glass you can just see the name.",
      ],
      [
        "Can I help get the tin out?",
        "I’d like to keep the jaw open a minute longer. Get down level with the brass teeth. How many plates can you see turning?",
      ],
    ],
  },
  bellProof: {
    who: "printer",
    trade: "Print shop owner",
    greeting:
      "I’ve been printing at Chicago fairs for forty years. First time I’ve had to bring my own cart.",
    questions: [
      [
        "Is that linen holding the press together?",
        "My great-grandmother could sew a hem to outlast a house. I’d like it to last another two minutes. See where it’s slipping?",
      ],
      [
        "Could you print something for me?",
        "I’m down to one stack of paper and it’s spoken for. Take the top sheet and turn it over. How much room do you need?",
      ],
    ],
  },
  juneSignal: {
    who: "june",
    trade: "Sound engineer",
    greeting:
      "I’ve heard that cereal jingle eleven times today. I’m beginning to taste it.",
    questions: [
      [
        "When does the next program start?",
        "I’ve got a short gap before the livestock report. Put on the spare headphones. I need to know which plug gives you an echo.",
      ],
      [
        "Is that old cylinder still playable?",
        "I can get a good clear voice off it. Where the voice comes out is another matter. Look at the two lines above the red lamp.",
      ],
    ],
  },
};
