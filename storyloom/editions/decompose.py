"""Compile local, lossless scene maps. Run after build.py, or on existing editions."""

import hashlib
import json
import re
from pathlib import Path
from landmarks import *
from branches import compile_paths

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


def classify(text, title, kind, slug):
    if kind != "Scene":
        return kind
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


def scenes(slug, cast):
    """One or more reviewed scenes per base passage. Reject stale boundaries."""
    rows = (root / "editions" / "scenes" / (slug + ".txt")).read_text().splitlines()
    result = []
    for row in rows:
        fields = row.split("|")
        if not 3 <= len(fields) <= 5:
            raise ValueError(f"{slug}: invalid scene row {row}")
        index, actors, place, title, decisions = fields + [""] * (5 - len(fields))
        ids = [] if actors == "-" else list(map(int, actors.split(",")))
        if ids != sorted(set(ids)) or any(n < 0 or n >= len(cast) for n in ids):
            raise ValueError(f"{slug}: invalid cast in {row}")
        if ":" in index:
            number, checksum = index.split(":")
            result.append((checksum, []))
            offset = 0
        else:
            number, start = index.split("+")
            offset = int(start)
            if not result:
                raise ValueError(f"{slug}: missing base passage in {row}")
        parts = result[-1][1]
        if (int(number) != len(result) or not place or
                parts and (offset <= parts[-1][0] or not title)):
            raise ValueError(f"{slug}: invalid scene boundary in {row}")
        parts.append((offset, set(ids), place, title, decisions))
    return result


def split_passage(text, start, delimiter, row):
    checksum, parts = row
    if hashlib.sha256(text.encode()).hexdigest()[:8] != checksum:
        raise ValueError("Source text or paragraph breaks changed: " + text[:60])
    for i, (offset, actors, place, title, decisions) in enumerate(parts):
        end = parts[i + 1][0] if i + 1 < len(parts) else len(text)
        if end > len(text) or (delimiter == "\n\n" and text[end - 1:end + 1] == delimiter
                               and not text[:end].endswith(delimiter)):
            raise ValueError(f"Invalid paragraph offset {end} near {text[:50]}")
        if end < len(text) and text[:end].endswith(delimiter):
            end -= len(delimiter)
        piece = text[offset:end]
        if not piece.strip():
            raise ValueError(f"Empty scene at {offset}: {title}")
        prefix = text[:offset]
        # JS String.slice uses UTF-16 code units, including inside verse lines.
        inline = len(prefix.split(delimiter)[-1].encode("utf-16-le")) // 2
        yield (piece, start + prefix.count(delimiter), inline, actors, place,
               title, decisions)


def link(slug, j, text, kind, people, u, active):
    # Only the passage roster establishes presence. Name matches index references.
    alias, token = people
    found = set()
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
        # Common aliases also describe other people in the same book.
        if slug == GATSBY and i in (24, 110) and i not in active:
            continue
        if slug == FRANK and ((i == 6 and j < 8) or (i == 28 and j != 23)):
            continue
        if slug == COUNT:
            if (i == 20 and j in (33, 34, 35)) or (i == 83 and j != 106):
                # Andrea Rondolo is not Benedetto. Prisoners denotes La Force.
                continue
            if i == 57 and text[m.end():].startswith("’s attorney"):
                i = 4
            if i == 30 and j in (76, 85) and "Tepelini" in text:
                i = 31
            if i == 79 and j == 74:
                # The president in the signed statement is Noirtier.
                i = 15
        found.add(i)
    if kind == "Front matter":
        if active:
            raise ValueError(f"{slug}: front matter cannot have a cast")
        if stage or slug in (GIRL, REWARD):
            found.update(alias.values())
        else:
            found.update(u["cast"])
    elif stage or slug == ENGLISH:
        for p in text.split("\n\n" if stage else "\n"):
            cue = p.strip() if stage else p.partition(":")[0]
            if cue not in alias:
                continue
            actor = alias[cue]
            if slug == MACBETH and cue == "Doctor":
                # The English and Scottish doctors share a printed cue.
                found.discard(actor)
                actor = 16 if 16 in active else 17
            if actor not in active:
                raise ValueError(f"{slug} unit {j}: missing speaker {cue}")
            cues[cue] = actor
    elif slug == ALICE:
        # Both names are lower case in the Mock Turtle's song.
        if re.search(r"\bsnail\b", text):
            found.add(52)
        if re.search(r"\bwhiting\b", text):
            found.add(53)
    elif slug == ODYSSEY and "Ino Leucothea" in text:
        # The catalogue also indexes the goddess by her epithet.
        found.add(115)
    elif slug == INK and re.search(r"\byoung man\b", text, re.I):
        found.add(5)
    return found - active, cues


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
    roster = scenes(slug, cast)
    groups = []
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
            base_text = sep.join(paras[start:end])
            assert base_text.strip(), (slug, j, start)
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

            group = []
            row = roster[len(groups)]
            groups.append(group)
            for passage, para, inline, active, place, label, decisions in split_passage(
                base_text, start, sep, row
            ):
                mentions, cues = link(slug, j, passage, kind, people, u, active)
                card = dict(unit=j, start=para, title=label or topic, kind=kind)
                if inline:
                    card["inline"] = inline
                if place != "-":
                    card["locations"] = [place]
                group.append((len(cards), decisions))
                if not title and not label:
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

                card["cast"] = sorted(active)
                card["mentions"] = sorted(mentions)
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
                objects = [
                    term for term in settings[slug][1].split("|")
                    if term and re.search(r"(?<!\w)" + re.escape(term) + r"(?!\w)", passage, re.I)
                ]
                if objects and not is_front:
                    card["objects"] = objects
                if slug in stage_types and j and kind == "Scene":
                    card["type"] = stage_types[slug].split("|")[j - 1]
                elif slug == INK and len(u.get("next", [])) > 1:
                    card["type"] = "Decision"
                else:
                    card["type"] = classify(passage, card["title"], kind, slug)
                cards.append(card)
    if len(groups) != len(roster):
        raise ValueError(f"{slug}: cast rows do not match scene count")
    assert set(range(len(cast))) == {
        i for c in cards for i in c["cast"] + c["mentions"]
    }, slug
    meta.update(
        characters=len(cast),
        baseCards=len(groups),
        cards=len(cards),
        anecdotes=sum(c["kind"] == "Anecdote" for c in cards),
    )
    compile_paths(meta, cards, units, cast, groups)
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
