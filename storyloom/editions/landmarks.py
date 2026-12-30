"""Editorial landmarks in the pinned local editions. Indices are zero based.
* embedded story, + letter, ~ reflection. Keys are source unit, then paragraph.
"""

(
    ALICE,
    FRANK,
    HAMLET,
    MACBETH,
    WHALE,
    PRIDE,
    ROMEO,
    HOLMES,
    COUNT,
    GATSBY,
    ODYSSEY,
    OZ,
    REWARD,
    GIRL,
    ENGLISH,
    INK,
) = (
    "alices-adventures-in-wonderland frankenstein hamlet macbeth moby-dick "
    "pride-and-prejudice romeo-and-juliet the-adventures-of-sherlock-holmes "
    "the-count-of-monte-cristo the-great-gatsby the-odyssey the-wonderful-wizard-of-oz "
    "without-reward everybodys-girl lets-learn-english the-intercept"
).split()
# One title per printed stage scene or existing section.
titles = {
    HAMLET: "Cast|The ghost on the battlements|Claudius holds court|Ophelia receives two warnings|Hamlet follows the ghost|A father demands revenge|Polonius sends a spy|The players arrive|The nunnery encounter|The Mousetrap|Claudius at prayer|Behind the arras|Gertrude reports the killing|Where is the body?|An order for England|Fortinbras marches past|Laertes returns to a broken house|A letter from the pirates|A poisoned wager|Two gravediggers and a skull|The fencing match",
    MACBETH: "Cast|The witches arrange a meeting|A report from the battlefield|Thane of Cawdor|Duncan names his heir|Lady Macbeth reads the letter|Duncan arrives at Inverness|The murder plan|The dagger in the air|Bloody hands|The porter opens the gate|Omens and a coronation|Banquo becomes a target|A secret between spouses|Fleance escapes|A ghost at the banquet|Hecate sets a trap|Lennox suspects the king|Three apparitions|The attack at Fife|Malcolm tests Macduff|The sleepwalker|The thanes assemble|Macbeth demands his armour|Branches from Birnam Wood|Tomorrow and tomorrow|The siege begins|Young Siward falls|Macduff confronts Macbeth",
    ROMEO: "Cast|Two households|A brawl in Verona|An invitation to the feast|Lady Capulet proposes Paris|On the way to the masque|The lovers meet|A second prologue|Romeo slips away|The balcony|The friar agrees to help|A message for the nurse|Juliet waits for news|The secret wedding|Tybalt and Mercutio|The nurse brings bad news|A sentence of exile|Paris gets a wedding date|The lark and the nightingale|The friar offers a potion|A wedding moved forward|Juliet drinks|Preparations at dawn|The bride will not wake|Romeo buys poison|The letter comes back|The Capulet tomb",
    FRANK: "Introduction|Preface|Dedication|Epigraph|+Walton plans a polar voyage|+A friend at sea|+News from the north|+Two sledges on the ice|*How Elizabeth joined the family|The oak and the lightning|The professors of Ingolstadt|The secret of life|A November awakening|News from home|William is dead|Justine on trial|The burden of silence|A meeting on the glacier|*Fire and shelter|*Learning from the cottagers|*Safie arrives|*The exile of the De Laceys|*The books and the blind man|*The fire and the murder|The demand for a companion|A journey with Clerval|An island workshop|The unfinished companion|A body in Ireland|The return to Geneva|The wedding night|The trail across the ice|A visitor at the deathbed",
    GATSBY: "Dedication|Epigraph|~A father’s advice|West Egg and East Egg|Dinner with the Buchanans|The valley of ashes|An invitation to Gatsby’s|~Nick takes stock|The guest list|A drive with Gatsby|Lunch with Wolfshiem|*Jordan remembers Louisville|The request for tea|A reunion in the rain|A tour of the mansion|*James Gatz and Dan Cody|An uninvited visit|A hot afternoon|The confrontation at the Plaza|*Michaelis at the garage|The wreck|Gatsby keeps watch|The last night|*Gatsby recalls Daisy|*The war and the lost train home|Breakfast and a goodbye|A call from Jordan|*Wilson keeps vigil|*The search for the yellow car|The swimming pool|The empty house|Gatsby’s father arrives|The funeral|~Winters in the Midwest|Tom on Fifth Avenue|~The green light",
    ENGLISH: "Anna meets Pete|Jonathan welcomes a neighbour|Dinner in the new apartment",
}
titles = {key: value.split("|") for key, value in titles.items()}
pride = (
    "Netherfield is let|A secret visit|The Meryton assembly|Jane and Elizabeth compare impressions|The Lucases call|Darcy notices Elizabeth|Jane rides into the rain|The Netherfield drawing room|Mrs Bennet visits Jane|Writing to Georgiana|A turn about the room|The sisters return|The heir to Longbourn|Collins reads aloud|An officer in Meryton|Wickham’s account|An invitation to the ball|The Netherfield ball|Collins proposes|Mr Bennet takes a side|Caroline writes from London|Charlotte secures a home|News of the engagement|Jane loses hope|The Gardiners arrive|A warning about Wickham|Through London to Kent|The parsonage at Hunsford|Dinner at Rosings|Darcy arrives in Kent|Elizabeth at the piano|An unexpected call|Fitzwilliam lets a secret slip|Darcy proposes|Darcy’s defence|~Elizabeth rereads the evidence|Lady Catherine offers advice|Farewell to Hunsford|Lydia meets the carriage|Jane learns the truth|Lydia goes to Brighton|The road to Derbyshire|Pemberley|Georgiana visits|Questions about Wickham|News of the elopement|Back to Longbourn|The search in London|Gardiner’s terms|A wedding arranged|Lydia lets a name slip|Mrs Gardiner explains|Bingley returns|Dinner at Longbourn|Bingley proposes|Lady Catherine demands a promise|A rumour from Collins|A second proposal|Consent at Longbourn|How it began|Life after the weddings"
).split("|")
# Per-scene types in printed order for the plays.
stage_types = {
    HAMLET: "Suspense|Meeting|Indoor discussion|Decision|Reveal|Investigation|Meeting|Confrontation|Investigation|Decision|Fight|Aftermath|Confrontation|Decision|Journey|Confrontation|Reveal|Negotiation|Aftermath|Fight",
    MACBETH: "Meeting|Reveal|Reveal|Decision|Decision|Meeting|Negotiation|Suspense|Aftermath|Investigation|Aftermath|Negotiation|Indoor discussion|Fight|Reveal|Decision|Investigation|Reveal|Fight|Confrontation|Reveal|Meeting|Action|Decision|Reveal|Action|Fight|Fight",
    ROMEO: "Prologue|Fight|Meeting|Indoor discussion|Journey|Romance|Prologue|Escape|Romance|Decision|Meeting|Suspense|Romance|Fight|Reveal|Aftermath|Negotiation|Romance|Decision|Decision|Decision|Action|Aftermath|Negotiation|Reveal|Resolution",
}
marks = {
    ALICE: {
        1: {
            0: "A rabbit with a watch",
            4: "Down the rabbit-hole",
            13: "The little golden key",
            16: "Drink me",
            23: "Eat me",
        },
        2: {
            0: "Nine feet tall",
            8: "The Rabbit drops his gloves",
            17: "Swimming through tears",
            19: "A mouse in the pool",
        },
        3: {
            0: "A very dry history",
            17: "The Caucus-Race",
            33: "*The Mouse’s long tale",
            39: "An argument about knots",
        },
        4: {
            0: "Mistaken for Mary Ann",
            8: "Trapped inside the house",
            25: "Bill goes down the chimney",
            38: "The enormous puppy",
        },
        5: {
            0: "Who are you?",
            26: "*Father William",
            37: "Two sides of a mushroom",
            57: "A pigeon sees a serpent",
        },
        6: {
            0: "The two footmen",
            20: "Pepper in the kitchen",
            42: "The baby becomes a pig",
            51: "Directions from the Cheshire Cat",
        },
        7: {
            0: "No room at the table",
            39: "*The Hatter’s quarrel with Time",
            71: "*The Dormouse and the treacle well",
            103: "A door in a tree",
        },
        8: {
            0: "Painting the roses red",
            12: "The royal procession",
            34: "A game of croquet",
            61: "A head without a body",
        },
        9: {
            0: "The Duchess finds a moral",
            44: "The Gryphon leads the way",
            54: "*The Mock Turtle’s schooldays",
        },
        10: {
            0: "Instructions for the quadrille",
            27: "The dance begins",
            51: "Alice recites her lessons",
        },
        11: {
            0: "The stolen tarts",
            16: "The Hatter takes the stand",
            64: "The cook’s testimony",
        },
        12: {
            0: "Alice in the witness box",
            22: "A mysterious piece of evidence",
            57: "The pack of cards",
            65: "~Her sister’s dream",
        },
    },
    HOLMES: {
        0: {
            0: "~The woman",
            4: "Watson returns to Baker Street",
            21: "+The unsigned note",
            35: "A masked visitor",
            56: "*The King and Irene Adler",
            91: "A royal wedding at risk",
            105: "Holmes takes the case",
        },
        1: {
            0: "Holmes returns in disguise",
            8: "*Gossip from the stables",
            14: "*The chase to the church",
            18: "*An unexpected witness",
            26: "Watson’s instructions",
            52: "Outside Briony Lodge",
            66: "A staged brawl",
            74: "A false alarm",
            78: "The hidden photograph",
            90: "A stranger says good night",
        },
        2: {
            0: "The King returns",
            20: "An empty house",
            28: "+Irene’s letter",
            33: "A photograph as payment",
        },
        3: {0: "~An enduring defeat"},
    },
    FRANK: {
        7: {26: "+The stranger’s account", 35: "+Victor agrees to tell his story"},
        13: {2: "+Elizabeth writes of Justine", 14: "Clerval helps Victor recover"},
        14: {
            2: "+A father reports William’s murder",
            15: "Victor learns of the murder",
        },
        22: {13: "*The creature approaches De Lacey"},
        23: {15: "*The road to Geneva"},
        27: {4: "The creature at the window"},
        29: {10: "+Elizabeth asks for the truth", 19: "The marriage draws near"},
        31: {27: "+Walton resumes his letters"},
    },
    PRIDE: {
        15: {4: "*Wickham describes his lost living"},
        34: {4: "+Darcy’s letter"},
        45: {2: "+Jane writes of Lydia’s flight", 7: "Darcy learns of the elopement"},
        53: {2: "+How Darcy found the couple", 6: "Elizabeth faces Wickham"},
    },
    COUNT: {
        26: {
            15: "*Caderousse accounts for the missing years",
            132: "The abbé presents the diamond",
        },
        32: {
            104: "*Pastrini tells of Luigi Vampa",
            122: "*The bandit Cucumetto",
            165: "*Teresa and the bandits",
            270: "The travellers weigh the danger",
        },
        43: {
            18: "*Bertuccio’s vendetta",
            94: "*Benedetto grows up",
            117: "*The sale of the diamond",
        },
        44: {0: "*Bertuccio continues his account"},
        76: {137: "*Haydée remembers Janina"},
    },
    ODYSSEY: {
        9: {
            0: "*The raid on the Ciconians",
            8: "*The lotus eaters",
            10: "*The island of the Cyclopes",
            14: "*Polyphemus returns",
            22: "*Wine for the Cyclops",
            29: "*The burning stake",
            34: "*Beneath the sheep",
            40: "*Ulysses gives his name",
            44: "*The Cyclops calls on Neptune",
        }
    },
    OZ: {
        2: {34: "The silver shoes and the yellow road"},
        3: {28: "A voice from a pole"},
        4: {14: "*The Scarecrow’s first days", 27: "Night in the forest"},
        5: {42: "*How the Woodman lost his heart", 50: "The road ahead"},
        6: {8: "A roar on the road"},
        7: {7: "The Lion leaps the ditch", 20: "The Kalidahs give chase"},
        8: {40: "A field of poppies"},
        11: {
            26: "Dorothy faces the Head",
            53: "The Scarecrow and the Lady",
            67: "The Woodman and the Beast",
            80: "The Lion and the Ball of Fire",
            91: "The friends make a plan",
        },
        12: {
            13: "A pack of wolves",
            24: "The wild crows",
            32: "A swarm of bees",
            40: "The Golden Cap",
            52: "The Winged Monkeys attack",
            70: "The stolen shoe",
            77: "A bucket of water",
        },
        14: {
            15: "Dorothy tries the Golden Cap",
            34: "*The Monkey King’s grandfather",
            42: "The flight ends",
        },
        15: {
            34: "Behind the screen",
            62: "*How a balloon brought Oz",
            76: "Promises from a humbug",
        },
    },
    ENGLISH: {
        2: {
            4: "A wrong number",
            11: "Marsha gives directions",
            21: "Dinner is a success",
        }
    },
}
holmes_cast = [
    [0, 1],
    [0, 1],
    [0, 1],
    [0, 1, 3],
    [0, 1, 3, 2],
    [0, 1, 3],
    [0, 1, 3],
    [0, 1],
    [0, 12],
    [0, 2, 4, 11],
    [0, 2, 4, 9],
    [0, 1],
    [0, 1, 2, 14],
    [0, 1, 2, 14],
    [0, 1, 2, 14],
    [0, 1],
    [0, 1, 2],
    [0, 1, 3],
    [0, 1, 3, 15],
    [2],
    [0, 1, 3],
    [1],
]
marks[ODYSSEY].update(
    {
        3: {
            14: "*Nestor recalls the homecoming",
            20: "*The fate of Agamemnon",
            28: "Pallas takes leave",
        },
        8: {
            12: "Games for the stranger",
            28: "*The song of Mars and Venus",
            44: "The Phaeacians bring gifts",
            60: "*The wooden horse",
        },
        10: {
            4: "*The bag of winds",
            12: "*The Laestrygonians",
            16: "*The island of Circè",
            24: "*The enchanted cup",
            32: "*A sword against the enchantress",
            44: "*The crew returns",
            54: "*Directions to the dead",
        },
        11: {
            10: "*Anticleia and the seer",
            20: "*A mother beyond reach",
            34: "The listeners interrupt",
            42: "*Agamemnon among the dead",
            49: "*Achilles and Ajax",
            58: "*Judgment in the underworld",
        },
        12: {
            15: "*The song of the Sirens",
            19: "*Between Scylla and Charybdis",
            24: "*The island of the Sun",
            33: "*The slaughter of the cattle",
            39: "*A ship destroyed",
        },
        14: {
            16: "*The disguised stranger’s Cretan past",
            22: "Supper with Eumaeus",
            28: "*A cloak at Troy",
            34: "The swineherd keeps watch",
        },
        15: {44: "*How Eumaeus was stolen", 52: "The end of the tale"},
        19: {
            12: "A beggar faces Penelope",
            24: "*The stranger describes a guest in Crete",
            30: "Penelope puts him to the test",
            38: "*The scar and the boar hunt",
            42: "Eurycleia knows her master",
            49: "*Penelope’s dream",
        },
    }
)
marks[GATSBY] = {
    4: {},
    5: {28: "Tom takes Myrtle into town", 56: "A party in the apartment"},
    13: {
        47: "Daisy arrives for tea",
        72: "Nick leaves them alone",
        108: "Across the lawn to Gatsby’s",
    },
    18: {69: "A demand about the past", 115: "Daisy draws back"},
}
marks[WHALE] = {
    39: {
        20: "The doubloon on the mast",
        36: "Starbuck challenges Ahab",
        44: "The oath over the harpoons",
    }
}
# The decision is attached to the passage containing this paragraph.
decisions = {
    ALICE: [
        (1, 4, 0, "Follow the White Rabbit"),
        (1, 17, 0, "Try the bottle"),
        (1, 24, 0, "Eat the cake"),
        (7, 103, 0, "Leave the tea party"),
        (12, 59, 0, "Defy the Queen"),
    ],
    FRANK: [
        (11, 7, 0, "Attempt to create life"),
        (22, 15, 1, "Speak to the blind father alone"),
        (24, -6, 0, "Agree to make a companion"),
        (27, 4, 0, "Destroy the unfinished companion"),
        (31, 56, 2, "Turn the ship homeward"),
    ],
    HAMLET: [
        (4, 0, 1, "Follow the apparition"),
        (7, 334, 1, "Test the King with a play"),
        (10, 0, 1, "Spare Claudius at prayer"),
        (18, 0, 4, "Use a poisoned blade"),
    ],
    MACBETH: [
        (4, 0, 0, "Name Malcolm heir"),
        (7, 0, 3, "Go through with the murder"),
        (12, 0, 3, "Hire men to kill Banquo"),
        (18, 0, 3, "Strike at Macduff’s family"),
        (24, 0, 1, "Cut branches to hide the army"),
    ],
    WHALE: [(3, 2, 0, "Go to sea"), (39, 22, 1, "Offer gold for the white whale")],
    PRIDE: [
        (18, -2, 0, "Refuse Collins"),
        (21, 2, 11, "Accept Collins"),
        (33, -2, 0, "Reject Darcy’s first proposal"),
        (34, 4, 1, "Explain the past in writing"),
    ],
    ROMEO: [
        (10, 0, 9, "Consent to the marriage"),
        (14, 0, 5, "Avenge Mercutio"),
        (21, 0, 23, "Drink the potion"),
        (24, 0, 5, "Buy poison"),
    ],
    HOLMES: [
        (0, 105, 0, "Accept the case"),
        (1, 26, 1, "Agree to give the signal"),
        (1, 74, 1, "Throw the rocket"),
        (2, 28, 2, "Leave a letter and a portrait"),
        (2, 33, 0, "Ask for Irene’s photograph"),
    ],
    COUNT: [
        (3, 69, 3, "Write an anonymous denunciation"),
        (6, 90, 4, "Burn the incriminating letter"),
        (19, 10, 0, "Take Faria’s place in the sack"),
        (88, 59, 0, "Spare Albert at the duel"),
        (115, -9, 0, "Forgive Danglars"),
    ],
    GATSBY: [
        (12, -2, 0, "Arrange tea with Daisy"),
        (18, 92, 1, "Demand that Daisy deny loving Tom"),
        (21, -3, 1, "Keep watch outside the house"),
    ],
    ODYSSEY: [
        (9, 40, 0, "Reveal his name to the Cyclops"),
        (12, 15, 0, "Have the crew bind him to the mast"),
        (21, 4, 1, "Set the trial of the bow"),
    ],
    OZ: [
        (2, -2, 0, "Follow the yellow brick road"),
        (11, 45, 5, "Demand the Witch’s death"),
        (12, 77, 0, "Throw water on the Witch"),
        (14, 17, 0, "Use the Golden Cap"),
        (23, -2, 0, "Return to Kansas"),
    ],
    REWARD: [
        (8, 0, 1, "Give Steve food and shelter"),
        (10, 0, 3, "Fetch ice for Norma"),
        (21, 0, 3, "Seek help from the doctor"),
    ],
    GIRL: [
        (81, 0, 7, "Search the house"),
        (96, 0, 0, "Protect Bill from the police"),
        (131, 0, 3, "Join Blinker in the fight"),
    ],
    ENGLISH: [
        (2, 2, 0, "Call Marsha for directions"),
        (2, 11, 0, "Try the number again"),
    ],
}
# Names in first-person chapters are frequently implicit.
narrators = {FRANK: 0, WHALE: 0, GATSBY: 0, HOLMES: 1, INK: 0}
settings = {
    ALICE: ("rabbit-hole|garden|court|kitchen", "golden key|fan|gloves|mushroom|tarts"),
    FRANK: ("Geneva|Ingolstadt|Montanvert|Orkneys|Ireland", "journal|portrait|sledge"),
    WHALE: (
        "Nantucket|New Bedford|Pequod|Spouter-Inn",
        "doubloon|harpoon|coffin|quadrant",
    ),
    COUNT: (
        "Marseilles|Château d’If|Rome|Paris|Auteuil|Janina",
        "diamond|poison|treasure|pistol",
    ),
    PRIDE: (
        "Netherfield|Longbourn|Pemberley|Rosings|Meryton|Brighton|Hunsford",
        "letter|pianoforte",
    ),
    GATSBY: (
        "West Egg|East Egg|New York|Louisville|Plaza",
        "green light|yellow car|shirts",
    ),
    HOLMES: ("Baker Street|Briony Lodge|Edgeware Road", "photograph|rocket|letter"),
    ODYSSEY: ("Ithaca|Troy|Pylos|Sparta|Crete", "bow|arrows|raft|loom"),
    OZ: (
        "Kansas|Emerald City|Quadling Country",
        "silver shoes|Golden Cap|yellow brick road|oil-can",
    ),
    MACBETH: ("Dunsinane|Forres|Inverness|Birnam", "dagger|crown|sword"),
    HAMLET: ("Elsinore|Denmark", "skull|sword|poison|letter"),
    ROMEO: ("Verona|Mantua", "poison|vial|letter|dagger"),
    REWARD: ("ranch|cave|office", "ice|medicine|handcuffs"),
    GIRL: ("Brickdust Row|roof|deck|Coney Island", "cartridge|whisk-broom|revolver"),
    ENGLISH: ("Irving Street|apartment", "phone"),
    INK: ("Bletchley|Hut 14", "component|reel"),
}
# Extended recollections inside the plays keep their act and scene references.
marks[HAMLET] = {
    5: {21: "*How the King was poisoned", 39: "Hamlet swears his friends to silence"},
    7: {310: "*Priam and Hecuba", 334: "Hamlet plans a test"},
}
marks[ROMEO] = {5: {47: "*Mercutio’s Queen Mab", 49: "Romeo fears the night ahead"}}
marks[MACBETH] = {
    2: {0: "*The sergeant’s battle report", 19: "Ross brings news of Cawdor"},
    3: {
        0: "*The sailor’s wife and the chestnuts",
        23: "The witches greet Macbeth and Banquo",
    },
}
marks[COUNT].update(
    {
        3: {53: "Danglars asks for pen and ink", 85: "Fernand retrieves the paper"},
        6: {58: "The name of Noirtier", 90: "A letter in the fire"},
        17: {
            35: "*The Spada inheritance",
            58: "*A scrap of paper in the fire",
            92: "The declaration restored",
        },
        19: {
            10: "A prisoner changes places with the dead",
            18: "The jailers collect the sack",
            40: "The sea is the cemetery",
        },
        88: {8: "Mercédès begs for her son", 54: "The price of Albert’s life"},
    }
)
marks[COUNT][26].update(
    {
        35: "*The betrayal at the feast",
        61: "*Morrel pleads for Edmond",
        79: "*Danglars makes his fortune",
        91: "*The rise of Fernand",
        102: "*Mercédès waits for Edmond",
    }
)
marks[COUNT][32].update(
    {
        124: "*Carlini and Rita",
        174: "*The ball at San-Felice",
        219: "*The traveller and the watch",
        230: "*The abduction",
        248: "*A new chief for the bandits",
    }
)
marks[COUNT][43].update({54: "*A knife in the garden", 65: "*A child in the box"})
marks[COUNT][44].update(
    {
        33: "*The aftermath at the inn",
        58: "*Bertuccio in prison",
        75: "*The fate of Assunta",
        89: "Monte Cristo hears the confession",
    }
)
marks[COUNT][76].update(
    {
        161: "*The journey to the lake",
        176: "*Selim guards the cavern",
        186: "*A messenger returns",
        203: "*The betrayal of Ali Pasha",
        216: "The Count interrupts",
    }
)
marks[ALICE][10] = {
    25: "*The whiting and the snail",
    32: "The Gryphon explains the song",
    51: "Alice recites her lessons",
    64: "*The panther and the owl",
}
marks[WHALE][11] = {
    0: "Father Mapple in the pulpit",
    11: "*The voyage of Jonah",
    26: "The preacher’s lesson",
}
marks[PRIDE][15] = {
    10: "*Wickham describes his lost living",
    49: "Talk turns to Lady Catherine",
}
