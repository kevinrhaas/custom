"""Attach authored counterfactuals to the reviewed reading order."""

from collections import Counter
from pathlib import Path


def scene_index(groups, address, default=0):
    """Look up a passage or an explicit passage.part in the reviewed scene map."""
    number, dot, part = address.partition(".")
    if not 1 <= int(number) <= len(groups):
        raise ValueError(f"Unknown passage {address}")
    group = groups[int(number) - 1]
    if dot:
        if not 1 <= int(part) <= len(group):
            raise ValueError(f"Unknown scene {address}")
        return group[int(part) - 1][0]
    return group[default][0]


def reachable(cards, start, target):
    seen = set()
    pending = [start]
    while pending:
        i = pending.pop()
        if i == target:
            return True
        if i not in seen:
            seen.add(i)
            pending.extend(cards[i]["next"])
    return False


def ink_routes(cards, units, groups):
    # Ink knots may contain several rooms, including mutually exclusive
    # outcomes. Numbers address base passages, suffixes their one-based parts.
    forks = {
        "15.2": ["15.3", "15.5", "16", "21"],
        "15.4": ["27", "28"],
        "15.5": ["16", "21"],
        "16.1": ["16.2", "20"],
        "16.3": ["17", "18", "19"],
        "20.2": ["20.3", "21", "22", "29", "30"],
        "20.3": ["23"],
        "21.1": ["21.2", "21.4"],
        "21.2": ["21.3", "27"],
        "21.3": ["23", "25"],
        "21.4": ["22"],
    }
    for n, group in enumerate(groups, 1):
        exits = set()
        for pos, (i, _) in enumerate(group, 1):
            card = cards[i]
            unit = units[card["unit"]]
            key = f"{n}.{pos}"
            if key in forks:
                targets = [scene_index(groups, dest) for dest in forks[key]]
            elif pos < len(group):
                targets = [i + 1]
            else:
                targets = [groups[j][0][0] for j in unit["next"]]
            card["next"] = targets
            exits.update(cards[k]["unit"] for k in targets if cards[k]["unit"] != card["unit"])
            if card["kind"] != "Front matter":
                card["type"] = "Decision" if len(targets) > 1 else "Action"
        assert exits == set(unit["next"]), (n, exits, unit["next"])


def compile_paths(meta, cards, units, cast, groups):
    source = Path(__file__).parent / "paths" / (meta["slug"] + ".txt")
    if meta["slug"] == "the-intercept":
        ink_routes(cards, units, groups)
    seen = set()
    occurrences = Counter()
    anchors = {}
    for n, parts in enumerate(groups, 1):
        for i, decisions in parts:
            for key in filter(None, decisions.split(",")):
                if (n, key) in anchors:
                    raise ValueError(f"Duplicate path anchor {n}.{key}")
                anchors[n, key] = i
    for row in source.read_text().splitlines():
        location, original, alternate, now, later, ending = row.split("|")
        start, people, target = location.split()
        actors = [int(n) for n in people.split(",")]
        assert len(set(actors)) == len(actors) and all(
            0 <= n < len(cast) for n in actors
        ), row
        assert all(v.strip() for v in (original, alternate, now, later, ending)), row
        pivot = scene_index(groups, start, -1)
        destination = scene_index(groups, target)
        c = cards[pivot]
        if "." in start or "." in target:
            # Explicit addresses never consume numbered anchors from older rows.
            assert "." in start and "." in target and destination > pivot, row
            assert actors[0] in c["cast"] or c["kind"] == "Letter", row
            if "next" in c:
                assert reachable(cards, pivot, destination), row
        else:
            number, changed = int(start), int(target)
            assert number <= changed, row
            occurrences[number] += 1
            pivot = anchors.pop((number, str(occurrences[number])), pivot)
            destination = anchors.get((changed, "t"), destination)
            c = cards[pivot]
        assert (pivot, alternate) not in seen and original != alternate, row
        seen.add((pivot, alternate))
        assert c["kind"] != "Front matter"
        c.setdefault("paths", []).append(
            dict(
                original=original,
                alternate=alternate,
                cast=actors,
                target=max(pivot, destination),
                beats=[now, later, ending],
                **({"expanded": True} if "." in start else {}),
            )
        )
    assert all(key == "t" for _, key in anchors), anchors
    meta["decisions"] = len(seen)
    meta["pivots"] = sum(bool(c.get("paths")) or len(c.get("next", [])) > 1 for c in cards)
    meta["endpoints"] = sum(
        bool(c.get("paths")) and not c.get("next", i + 1 < len(cards))
        for i, c in enumerate(cards)
    )
    meta["graphSize"] = len(cards) + 3 * len(seen) + meta["endpoints"]
