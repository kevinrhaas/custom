"""Import two photoplays, VOA episode dialogue, and inkle's MIT licensed Ink story."""
import hashlib
import html
import json
import re
import subprocess

VOA = ["https://learningenglish.voanews.com/a/lets-learn-english-" + part + ".html" for part in (
    "lesson-one/3111026", "lesson-2-hello/3113733", "lesson-3-i-am-here/3126527")]
INK = "inkle/the-intercept"
REV = "2a816b56e61ce4bf02bec1c638074645bdd871e3"

def add_media(manifest, out, cache):
    def get(filename, url):
        path = cache / filename
        if not path.exists():
            subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", str(path)], check=True)
        return path.read_text(encoding="utf-8-sig")

    def add(key, slug, title, author, extent, url, names, units):
        cast = []
        for row in names:
            aliases = row.split("|")
            cast.append(dict(name=aliases[0], aliases=aliases, role=""))
        for n, u in enumerate(units):
            u["cast"] = [i for i, p in enumerate(cast) if (slug == "the-intercept" and n and i == 0)
                         or any(re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", u["text"], re.I)
                                for alias in p["aliases"])]
        full = ("" if slug=="the-intercept" else "\n\n").join(u["text"] for u in units)
        (out / (slug+".json")).write_text(json.dumps(dict(cast=cast, units=units), ensure_ascii=False, indent=2)+"\n")
        manifest[key] = dict(slug=slug,title=title,author=author,extent=extent,url=url,
                             count=len(units),characters=len(cast),words=len(full.split()),
                             sha256=hashlib.sha256(full.encode()).hexdigest())

    film = get("movie.txt", "https://www.gutenberg.org/cache/epub/17903/pg17903.txt")
    for key,slug,heading,stop,author,count,names in [
        ("Without Reward","without-reward","WITHOUT REWARD[7]","VI","Arthur Leeds",32,
         ["James Freeman|Freeman","Jess","Norma","Steve Hammond|Stephen Hammond|Steve|Hammond","Dr. Turner|Turner","Sheriff","Deputy","Cowboys|cowboy","Citizens|citizen"]),
        ("Everybody’s Girl","everybodys-girl",'"EVERYBODY\'S GIRL"',"XXI","A. Van Buren Powell · after O. Henry",156,
         ["Florence","Blinker","Ella","Bill|Watchdog","Frank","Lawyer Oldport|Oldport","Tenants|tenant|tenement","Police|policeman","Crowds|crowd"])
    ]:
        script = film[film.index("\n"+heading+"\n"):].split("\nCHAPTER "+stop+"\n")[0].strip()
        sections = re.split(r"(?m)(?=^\d+--)", script)
        assert len(sections) == count+1 and "".join(sections) == script
        units = []
        for i,part in enumerate(sections):
            if i: assert part.startswith(str(i)+"--")
            label = part.splitlines()[0].replace("--"," · ",1).rstrip("- ") if i else "Synopsis & cast"
            units.append(dict(title=label, division="scene-"+str(i) if i else "introduction",text=part.strip()))
        add(key,slug,key,author,f"{count} scenes · silent film","https://www.gutenberg.org/ebooks/17903",names,units)

    units=[]
    for i, url in enumerate(VOA):
        page = get(["voa.htm","voa2.htm","voa3.htm"][i],url)
        excerpt = page.split(">Conversation</h2>",1)[1].split("<h2",1)[0]
        lines = [html.unescape(line) for line in re.findall(r"^<div>([^<>]+)</div>",excerpt,re.M) if line.strip()]
        assert len(lines)==[9,15,23][i]
        units.append(dict(title=["Welcome!", "Hello, I’m Anna!", "I’m Here!"][i], division=f"episode-{i+1}",text="\n".join(lines),url=url))
    add("Let’s Learn English","lets-learn-english","Let’s Learn English · Episodes 1–3","VOA Learning English","Episodes 1–3 · dialogue only",VOA[0],
        ["Anna","Pete","Jonathan","Marsha","Man"],units)
    base = f"https://raw.githubusercontent.com/{INK}/{REV}/"
    ink = get("intercept.ink",base+"Assets/Ink/TheIntercept.ink")
    license_text = get("inklicense.md",base+"README.md").split("### The MIT License (MIT)")[1].strip()
    header = "// MIT License\n" + "\n".join("// "+l for l in license_text.splitlines())+"\n\n"
    markers = list(re.finditer(r"(?m)^===[ \t]*(\w+)", ink))
    starts = [0]+[m.start() for m in markers]+[len(ink)]
    knots = {m.group(1):i+1 for i,m in enumerate(markers)}
    assert len(knots)==30
    units=[]
    for i,name in enumerate(["License & setup",*knots]):
        text=ink[starts[i]:starts[i+1]]
        targets = [knots[n] for n in re.findall(r"->\s*(\w+)",text) if n in knots and knots[n]!=i]
        units.append(dict(title=name,division="knot-"+str(i) if i else "introduction",
                          text=(header if not i else "")+text,next=sorted(set(targets)) if i else [1]))
    assert "".join(u["text"] for u in units)==header+ink
    add("The Intercept","the-intercept","The Intercept","inkle · MIT license","30 knots · Ink source",
        f"https://github.com/{INK}/blob/{REV}/Assets/Ink/TheIntercept.ink",
        ["Manning","Commander Harris|Commander|Harris","Hooper","Captain","Russell","Young man","Guards|guard"],units)
