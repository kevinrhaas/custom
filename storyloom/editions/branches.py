"""Attach authored counterfactuals to the pinned reading order."""

from pathlib import Path


def compile_paths(meta, cards, units, cast):
    source = Path(__file__).parent / "paths" / (meta["slug"] + ".txt")
    seen = set()
    for row in source.read_text().splitlines():
        location, original, alternate, now, later, ending = row.split("|")
        start, people, target = location.split()
        number, changed = int(start), int(target)
        assert 1 <= number <= changed <= len(cards), row
        actors = [int(n) for n in people.split(",")]
        assert len(set(actors)) == len(actors) and all(
            0 <= n < len(cast) for n in actors
        ), row
        assert all(v.strip() for v in (original, alternate, now, later, ending)), row
        assert (number, alternate) not in seen and original != alternate, row
        seen.add((number, alternate))
        c = cards[number - 1]
        assert c["kind"] != "Front matter"
        c.setdefault("paths", []).append(
            dict(
                original=original,
                alternate=alternate,
                cast=actors,
                target=changed - 1,
                beats=[now, later, ending],
            )
        )
    meta["decisions"] = len(seen)
    meta["pivots"] = sum(bool(c.get("paths")) for c in cards)
    meta["endpoints"] = sum(
        bool(c.get("paths")) and not units[c["unit"]].get("next", i + 1 < len(cards))
        for i, c in enumerate(cards)
    )
    meta["graphSize"] = len(cards) + 3 * len(seen) + meta["endpoints"]
