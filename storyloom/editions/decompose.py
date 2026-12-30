"""Compile local, lossless scene maps. Run after build.py, or on existing editions."""

import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from landmarks import *

root = Path(__file__).resolve().parents[1]
catalog = root / "src" / "editions.json"
front = {
    ALICE: 1,
    FRANK: 4,
    WHALE: 3,
    GATSBY: 2,
    ODYSSEY: 1,
    OZ: 1,
    HAMLET: 1,
    MACBETH: 1,
    ROMEO: 1,
    INK: 1,
    GIRL: 1,
    REWARD: 1,
}
media = {GIRL, REWARD, ENGLISH, INK, *stage_types}
kinds = {"*": "Anecdote", "+": "Letter", "~": "Reflection"}
time_shift = re.compile(
    r"^(?:Meanwhile|Afterwards?|On the (?:next|following)|By (?:the time|this time|morning)|In the (?:morning|evening|meantime)|Next (?:day|morning)|The (?:next|following|same) (?:day|morning|evening)|An? (?:hour|week|day|month|few)|At (?:last|length|that moment|dawn|night|this moment)|When (?:the|he|she|I|they)|It was (?:now|a|the)|Early |Later |That (?:evening|night)|As soon as|Before (?:the|he|she)|When [A-Z])"
)
agent = re.compile(
    r"^\s*(?:[,’'—\s]*)(?:said|cried|spoke|asked|exclaimed|answered|laughed|replied|continued|remarked|added|returned|shouted|whispered|muttered|looked|walked|went|came|was|had|took|turned|saw|stood|entered|left|seized|began|made|felt|called|rose|opened|shook|thought|drew|put|gave|reached|stepped|ran|could|sat|told|spake|says|speaks|goes|comes|turns|enters|looks|takes)\b",
    re.I,
)
speaking = re.compile(
    r"(?:said|cried|asked|exclaimed|answered|laughed|replied|continued|remarked|added|returned|shouted|whispered|muttered|spake)\s+(?:the )?$",
    re.I,
)
patterns = [
    ("Chase", "pursu(?:ed|it)|chase|gallop|chasing"),
    ("Escape", "escap(?:e|ed)|fled|flight|run away"),
    ("Fight", "combat|fighting|shoots|struck|sword|stabbed|battle|fight|fought"),
    (
        "Investigation",
        "evidence|witness|investigation|clue|inquiry|questioned|detective|examined",
    ),
    ("Negotiation", "bargain|terms|price|offer|agreed|refused|deal|payment"),
    ("Reveal", "secret|discovered|revealed|confessed|truth|surprise|confession"),
    ("Romance", "love|kiss|marriage|bride|marry|wedding|engagement"),
    ("Aftermath", "funeral|mourning|grief|buried|loss|dead|corpse"),
    (
        "Journey",
        "road|departed|journey|returned|voyage|travel|arrived|sailed|rode|walked",
    ),
    ("Confrontation", "rage|angry|threat|anger|accused|quarrel"),
    ("Suspense", "fear|terror|danger|afraid|waiting|anxious|darkness"),
    ("Meeting", "met|meet|visit|welcome|introduce|greeted|entered|arrival"),
    ("Action", "jumped|fell|ran|fire|running|rushed|sprang|grabs|threw|dashed"),
]
patterns = [(k, re.compile(r"\b(?:" + v + r")\b", re.I)) for k, v in patterns]


def classify(text, title, kind, choice, slug):
    if kind != "Scene":
        return kind
    if choice:
        return "Decision"
    for part in (title, text[:700], text[700:]):
        for name, pattern in patterns:
            if pattern.search(part):
                return name
    if slug == ENGLISH:
        return "Meeting"
    if slug in (REWARD, GIRL):
        return "Action"
    if "“" in text or '"' in text:
        return (
            "Indoor discussion"
            if re.search(
                r"\b(room|house|office|hall|chamber|cabin|kitchen)\b", text, re.I
            )
            else "Conversation"
        )
    return "Narration"


def boundaries(paras, fixed):
    """Preserve all editorial anchors. Prefer changes in time or place
    and fresh narration to splitting a conversation or a long paragraph."""
    points = sorted(fixed) + [len(paras)]
    for start, end in zip(points, points[1:]):
        if fixed[start].startswith("+"):
            continue
        while sum(map(len, paras[start:end])) > 5100:
            size, best = 0, []
            for i in range(start + 1, end):
                size += len(paras[i - 1])
                if size < 1250:
                    continue
                if size > 5200 and best:
                    break
                p = paras[i].lstrip("“")
                score = 3 * bool(time_shift.match(p)) + (not paras[i].startswith("“"))
                score += 0.6 * bool(
                    re.match(r"^[A-Z][a-z]+ (?:was|had|now|entered|came|left)", p)
                )
                if sum(map(len, paras[i:end])) >= 950:
                    best.append((score - abs(size - 3500) / 1100, i))
            if not best:
                break
            start = max(best)[1]
            fixed[start] = ""
    return sorted(fixed)


def base_title(slug, j, u, ch):
    if slug in titles:
        return titles[slug][j]
    if slug == PRIDE:
        return pride[ch - 1]
    t = u["title"]
    if slug == ODYSSEY and j:
        t = t.split(": ", 1)[-1]
        if 9 <= j <= 12:
            return "*" + t
    if slug == WHALE:
        if ch in (9, 12, 31, 41, 54, 71, 83, 93, 101, 112):
            return "*" + t
        if ch in (
            1,
            14,
            23,
            24,
            25,
            26,
            27,
            32,
            33,
            35,
            42,
            44,
            45,
            46,
            53,
            55,
            56,
            57,
            58,
            60,
            62,
            63,
            65,
            68,
            74,
            75,
            76,
            77,
            79,
            80,
            82,
            85,
            86,
            88,
            89,
            90,
            92,
            95,
            97,
            98,
            102,
            103,
            104,
            105,
            111,
        ):
            return "~" + t
    if slug == INK and j:
        return t.replace("_", " ").capitalize()
    return t


def matcher(cast):
    alias = {}
    for i, p in enumerate(cast):
        for a in [p["name"], *p["aliases"]]:
            alias.setdefault(a, i)
    token = re.compile(
        r"(?<!\w)(?:"
        + "|".join(map(re.escape, sorted(alias, key=len, reverse=True)))
        + r")(?!\w)"
    )
    return alias, token


def link(slug, j, idx, text, kind, people, u, start):
    alias, token = people
    found = Counter()
    active = set()
    cues = {}
    stage = slug in stage_types
    if slug == ODYSSEY and text.startswith("Book "):
        text = "\n\n".join(text.split("\n\n")[3:])
    for m in token.finditer(text):
        i = alias[m[0]]
        if slug == ALICE and i in (31, 32, 33) and j != 8:
            continue
        if (
            slug == MACBETH
            and i == 3
            and text[max(0, m.start() - 20) : m.start()].endswith("Lady ")
        ):
            continue
        if (
            stage
            and i == 0
            and slug == MACBETH
            and m[0] == "Duncan"
            and text[m.end() :].startswith("’s")
        ):
            continue
        found[i] += 1
        if agent.match(text[m.end() :]) or speaking.search(
            text[max(0, m.start() - 32) : m.start()]
        ):
            active.add(i)
    if kind == "Front matter":
        return (
            set(),
            set(alias.values()) if stage or slug in (GIRL, REWARD) else set(u["cast"]),
            {},
        )
    if stage or slug == ENGLISH:
        active.clear()
        for p in text.split("\n\n" if stage else "\n"):
            cue = p.strip() if stage else p.partition(":")[0]
            if cue in alias:
                cues[cue] = alias[cue]
                active.add(alias[cue])
            if stage and re.match(
                r"^(?:.{0,36}\b)?(?:Enter|Re-enter|Exit|Exeunt|Reenter|Enters|They fight)\b",
                p,
            ):
                active.update(alias[m[0]] for m in token.finditer(p))
        # Silent onlookers and abbreviated cues carried across a scene split.
        if slug == ROMEO and j == 5:
            active.update([5, 6, 7])
        if slug == MACBETH and j == 3:
            active.update([38, 44, 48])
        if slug == MACBETH and j == 2:
            active.update([0, 1, 2, 6])
        if slug == HAMLET and j == 7 and start:
            active.update([1, 2, 16])
        if slug == HAMLET and j == 5 and start == 21:
            active.update([1, 30])
        if slug == ROMEO and j in [1, 7]:
            active.add(33)
    elif slug == HOLMES:
        active = set(holmes_cast[idx])
    elif slug in (GIRL, REWARD):
        active = set(u["cast"])
        if slug == GIRL:
            if j in [73, 75, 77, 79, 81, 83, 87, 88, 89, 95, 96, 97]:
                active.add(7)
            if j in [87, 119, 120, 122]:
                active.add(8)
            if j in [76, 87, 91]:
                active.add(9)
            if j in [124, 126, 127, 128]:
                active.add(10)
            if j in [124, 126, 128]:
                active.add(11)
        if slug == REWARD and j in [9, 17]:
            active.add(2)
    else:
        active.update(i for i, n in found.items() if n >= 2)
        if slug in narrators and re.search(r"\b(I|me|my|we)\b", text):
            active.add(narrators[slug])
        if slug == ALICE:
            active.add(0)
            active.difference_update([3, 15, 42, 43])
            if j == 4 and start == 38:
                active.add(16)
            if j == 7 and start == 71:
                active.update([39, 40, 41])
            if j == 10 and start == 25:
                active.update([52, 53])
            if j == 12 and start == 65:
                active = {0, 1}
            if j == 6 and start == 0:
                active = {0, 19, 20}
            if j == 6 and start == 51:
                active = {0, 23}
            if j == 8 and start == 0:
                active = {0, 31, 32, 33, 34}

        if slug == FRANK:
            active.discard(0)
            active.add(
                2
                if j < 8 or j == 32 or kind == "Letter" and j == 31
                else 1 if 18 <= j <= 23 else 0
            )
            if j in (17, 24, 32):
                active.add(1)
            if kind == "Letter" and j in (13, 14, 29):
                active.add(6 if j == 14 else 4)
        if slug == WHALE and (not active or j == 11):
            active.add(0)
        if slug == WHALE and j == 11:
            active.add(11)
        if slug == ODYSSEY and "Ino Leucothea" in text:
            active.add(115)
        if slug == ODYSSEY and 9 <= j <= 12:
            active.add(0)
        if slug == OZ and j != 24 and "Dorothy" in text:
            active.add(0)
        if slug == OZ:
            if j == 4 and kind == "Anecdote":
                active.update([0, 2])
            if j == 11 and start in (26, 53, 67, 80):
                active = {5, {26: 0, 53: 2, 67: 3, 80: 4}[start]}
            if j == 15 and kind == "Anecdote":
                active.update([0, 2, 3, 4, 5])
            if j == 20 and "Princess" in text:
                active.add(32)
            if j == 24:
                active.add(1)

        if slug == INK and re.search(r"\byoung man\b", text, re.I):
            found[5] += 1
        if slug == PRIDE and j in (15, 34):
            active.update([0, 9 if j == 15 else 1])
        if slug == PRIDE and j == 53 and kind == "Letter":
            active.add(alias["Mrs. Gardiner"])
        if slug == COUNT and kind == "Anecdote":
            active.add(
                alias[
                    {
                        17: "Faria",
                        26: "Caderousse",
                        32: "Pastrini",
                        43: "Bertuccio",
                        44: "Bertuccio",
                        76: "Haydée",
                    }[j]
                ]
            )
        if slug == COUNT and not active and j == 50:
            active.update([9, 12])
        if slug == COUNT and j == 106 and not start:
            active.add(alias["Prisoners"])
        if not active and found:
            active.add(found.most_common(1)[0][0])
    return active, set(found) - active, cues


def run(meta):
    slug = meta["slug"]
    path = root / "public" / "editions" / (slug + ".json")
    data = json.loads(path.read_text())
    cast, units = data["cast"], data["units"]
    text = ("" if slug == INK else "\n\n").join(u["text"] for u in units)
    assert hashlib.sha256(text.encode()).hexdigest() == meta["sha256"]
    if slug == GIRL:
        cast[9:] = [
            dict(name=name, role=role, aliases=[name])
            for name, role in [
                ("Injured man", "Man shot outside Brickdust Row"),
                ("Sailors", "Crew on the burning boat"),
                ("Ship’s officer", "Officer at the davits"),
            ]
        ]
    if slug == COUNT and len(cast) == 83:
        cast.append(
            dict(
                name="Prisoners",
                role="Inmates of La Force",
                aliases=["Prisoners", "prisoners"],
            )
        )
    if slug == GATSBY:
        # "treat" is a verb here. Only Mrs. Swett is named in the guest list.
        keep = {
            i: n
            for n, i in enumerate(
                i
                for i, p in enumerate(cast)
                if p["name"] not in ("Robert Treat", "Ulysses Swett")
            )
        }
        cast[:] = [cast[i] for i in keep]
        for unit in units:
            unit["cast"] = [keep[i] for i in unit["cast"] if i in keep]
    people = matcher(cast)
    cards = []
    for j, u in enumerate(units):
        ch = (
            int(u["division"].split("-")[-1])
            if re.search(r"-\d+$", u["division"])
            else 0
        )
        sep = "\n" if slug == ENGLISH else "\n\n"
        paras = u["text"].split(sep)
        fixed = {0: base_title(slug, j, u, ch), **marks.get(slug, {}).get(j, {})}
        is_front = j < front.get(slug, 0)
        if slug in media or is_front or slug == HOLMES:
            cuts = sorted(fixed)
        else:
            cuts = boundaries(paras, fixed)
        for part, start in enumerate(cuts):
            end = cuts[part + 1] if part + 1 < len(cuts) else len(paras)
            passage = sep.join(paras[start:end])
            assert passage.strip(), (slug, j, start)
            title = fixed[start]
            if title:
                topic = title.lstrip("*+~")
                kind = kinds.get(title[0], "Scene")
                if is_front:
                    kind = "Front matter"
                if slug == ROMEO and j in (1, 7):
                    kind = "Prologue"
                if slug == GIRL and j in (12, 93):
                    kind = "Insert"

            active, mentions, cues = link(
                slug, j, len(cards), passage, kind, people, u, start
            )
            card = dict(unit=j, start=start, title=topic, kind=kind)
            if not title:
                # An extract anchors an inferred beat to a distinctive source line.
                # The parent chapter and narrative kind remain separate fields.
                extract = " ".join(passage.replace("\u2060", "").split()).strip(
                    "“ ”‘’—…"
                )
                excerpt = re.split(
                    r"[!?;:”]|(?<!\bM)(?<!\bMr)(?<!\bMrs)\.(?=\s|$)", extract
                )[0]
                if len(excerpt) < 15:
                    excerpt = extract.replace("”", "").replace("“", "")
                if len(excerpt) > 48:
                    excerpt = excerpt[:47].rsplit(" ", 1)[0].rstrip(" ,.…") + "…"
                card["title"] = excerpt or topic + " · " + str(part + 1)

            for k, n, p, label in decisions.get(slug, []):
                if j == k and start <= n % len(paras) < end:
                    active.add(p)
                    card["decision"] = [p, label]
            card["cast"] = sorted(active)
            card["mentions"] = sorted(mentions - active)
            if cues:
                card["speakers"] = cues
            if slug not in media:
                # Record explicit attribution only. Do not infer alternating speakers.
                tagged = {}
                for match in people[1].finditer(passage):
                    actor = people[0][match[0]]
                    if actor in active and speaking.search(
                        passage[max(0, match.start() - 32) : match.start()]
                    ):
                        tagged[match[0]] = actor
                if tagged:
                    card["attributions"] = tagged
            for category, terms in zip(("locations", "objects"), settings[slug]):
                matches = [
                    a
                    for a in terms.split("|")
                    if re.search(r"(?<!\w)" + re.escape(a) + r"(?!\w)", passage, re.I)
                ]
                if matches and not is_front:
                    card[category] = matches
            if slug in stage_types and j and kind == "Scene":
                card["type"] = stage_types[slug].split("|")[j - 1]
            elif slug == INK and len(u.get("next", [])) > 1:
                card["type"] = "Decision"
            else:
                card["type"] = classify(passage, topic, kind, "decision" in card, slug)
            cards.append(card)
    assert set(range(len(cast))) == {
        i for c in cards for i in c["cast"] + c["mentions"]
    }, slug
    assert sum("decision" in c for c in cards) == len(decisions.get(slug, [])), slug
    meta.update(
        characters=len(cast),
        cards=len(cards),
        anecdotes=sum(c["kind"] == "Anecdote" for c in cards),
        decisions=sum(
            "decision" in c or len(units[c["unit"]].get("next", [])) > 1 for c in cards
        ),
    )
    data["cards"] = cards
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(
        slug,
        len(cards),
        meta["anecdotes"],
        meta["decisions"],
        "without cast",
        sum(not c["cast"] and c["kind"] != "Front matter" for c in cards),
    )


if __name__ == "__main__":
    index = json.loads(catalog.read_text())
    for m in index.values():
        run(m)
    catalog.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n")
