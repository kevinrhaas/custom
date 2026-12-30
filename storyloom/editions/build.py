"""Build Storyloom's plain text editions from pinned Standard Ebooks XHTML.
Run with python3 editions/build.py [cache directory]. Uses only the standard library.
"""
import hashlib
import io
import json
import re
import subprocess
import sys
import tarfile
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / ".cache"
OUT = HERE.parent / "public" / "editions"
OUT.mkdir(exist_ok=True)
SOURCES = json.loads((HERE / "sources.json").read_text())
CAST = json.loads((HERE / "cast.json").read_text())
PLAYS = {"hamlet", "romeo-and-juliet", "macbeth"}
SHERLOCK = "the-adventures-of-sherlock-holmes"
EPUB_TYPE = "{http://www.idpf.org/2007/ops}type"
INFO = {
    "alices-adventures-in-wonderland": ("Alice in Wonderland", "Alice’s Adventures in Wonderland", "Lewis Carroll", "12 chapters"),
    "frankenstein": ("Frankenstein", "Frankenstein", "Mary Shelley", "4 letters · 24 chapters"),
    "hamlet": ("Hamlet", "Hamlet", "William Shakespeare", "5 acts · 20 scenes"),
    "macbeth": ("Macbeth", "Macbeth", "William Shakespeare", "5 acts · 28 scenes"),
    "moby-dick": ("Moby-Dick", "Moby-Dick", "Herman Melville", "135 chapters · epilogue"),
    "pride-and-prejudice": ("Pride and Prejudice", "Pride and Prejudice", "Jane Austen", "61 chapters"),
    "romeo-and-juliet": ("Romeo and Juliet", "Romeo and Juliet", "William Shakespeare", "5 acts · 24 scenes · 2 prologues"),
    SHERLOCK: ("Sherlock Holmes", "A Scandal in Bohemia", "Arthur Conan Doyle", "3 parts"),
    "the-count-of-monte-cristo": ("The Count of Monte Cristo", "The Count of Monte Cristo", "Alexandre Dumas · Chapman and Hall translation", "117 chapters"),
    "the-great-gatsby": ("The Great Gatsby", "The Great Gatsby", "F. Scott Fitzgerald", "9 chapters"),
    "the-odyssey": ("The Odyssey", "The Odyssey", "Homer · William Cullen Bryant translation", "24 books"),
    "the-wonderful-wizard-of-oz": ("The Wizard of Oz", "The Wonderful Wizard of Oz", "L. Frank Baum", "24 chapters"),
}

def sources(slug, source):
    folder = CACHE / slug
    if not (folder / "content.opf").exists():
        folder.mkdir(parents=True,exist_ok=True)
        url = f"https://codeload.github.com/standardebooks/{source['repo']}/tar.gz/{source['rev']}"
        archive = subprocess.check_output(["curl","--retry","3","-fsSL",url])
        with tarfile.open(fileobj=io.BytesIO(archive)) as files:
            for f in files:
                if f.isfile() and ("/src/epub/text/" in f.name or f.name.endswith("content.opf")):
                    (folder / Path(f.name).name).write_bytes(files.extractfile(f).read())
    manifest = parse(folder / "content.opf")
    entries = {i.get("id"): Path(i.get("href")).name for i in manifest.findall(".//item")}
    for ref in manifest.findall(".//itemref"):
        f = folder / entries[ref.get("idref")]
        if f.stem in ["titlepage","imprint","halftitlepage","colophon","uncopyright","loi","frontispiece","endnotes"]:
            continue
        if slug == SHERLOCK and f.stem != "a-scandal-in-bohemia":
            continue
        yield f.stem, parse(f)

def parse(file):
    root = ET.parse(file).getroot()
    for el in root.iter():
        el.tag = el.tag.rsplit("}",1)[-1]
        if "noteref" in el.get(EPUB_TYPE,""):
            el.text = ""
    return root

def render(el):
    # Collapse HTML source indentation, keeping paragraph and verse line breaks.
    if el.tag == "br":
        return "\n"
    if el.tag == "hr":
        return "\n\f\n"
    raw = re.sub(r"\s+", " ", el.text or "")
    for child in el:
        raw += render(child) + re.sub(r"\s+", " ", child.tail or "")
    if el.tag in {"h1","h2","h3","h4","p","tr","blockquote","section","article","header","footer","li"}:
        return "\n\n"+raw.strip()+"\n\n"
    if el.tag in {"td","th","cite","figcaption"}:
        return "\n"+raw.strip()+"\n"
    return raw

def clean(text):
    return re.sub(r"\n{3,}","\n\n",re.sub(r" *\n *","\n",text)).strip()

def flat(text):
    return re.sub(r"\s+","",text)

def names_for_play(people, cues, slug):
    # Every speaking part is indexed, including shared cues and unnamed roles.
    aliases = {"King":"Claudius","Queen":"Gertrude","Prince Fortinbras":"Fortinbras",
        "Ghost":"Ghost of Hamlet’s father","Prince":"Escalus","Son":"Boy","First Priest":"Priest",
        "Second Capulet":"Old man","Sergeant":"Soldier","Gentlewoman":"Gentlewoman attending on Lady Macbeth"}
    result={}
    for entry in people:
        name=entry.split(",")[0]
        if name.startswith("Montague and"): names=["Montague","Capulet"]
        elif name.startswith("Page to"): names=["Page to Paris","Another page","Officer"]
        elif "other attendants" in entry or name.startswith(("Lords","Citizens")):names=re.split(", |; | and ",entry.replace(", and ",", "))
        else:names=[name]
        for n in names:
            n=re.sub(r"^(An? |other )","",n)
            n=n[:1].upper()+n[1:]
            if n=="Nurse to Juliet":n="Nurse"
            result[n]={"name":n,"role":entry,"aliases":[n]}
    for cue in sorted(cues):
        if not cue or cue in {"All","Both Murderers"}:continue
        name=aliases.get(cue,cue)
        if name not in result:result[name]={"name":name,"role":"Speaking part","aliases":[name]}
        if cue!=name:result[name]["aliases"].append(cue)
    return list(result.values())

def build(slug,source):
    template,title,author,extent=INFO[slug]
    units=[]
    people=[]
    cues=set()
    reference=[]
    for stem,root in sources(slug,source):
        body=root.find("body")
        reference.append("".join(body.itertext()))
        if stem=="dramatis-personae":
            people=[clean(render(li)) for li in body.findall(".//li")]
        if stem.startswith("act-") or slug==SHERLOCK:
            sections=list(body[0].findall("section"))
            heading=clean(render(body[0][0]))
            assert sections
        else:
            sections=[body[0]]
            heading=""
        for j,section in enumerate(sections):
            speakers=set()
            for cue in section.findall(".//tr/td[1]"):
                speakers.update(clean(render(cue)).splitlines())
            cues.update(speakers)
            label=root.findtext("head/title")
            if stem.startswith("act-"):
                loc=section.find("p")
                label=clean(render(section[0]))
                if loc is not None:label+=" · "+clean(render(loc))
            elif slug==SHERLOCK:label="Part "+clean(render(section[0]))
            elif re.fullmatch("[IVXLCDM]+",label):label="Chapter "+label
            elif re.match("[IVXLCDM]+: ",label):label=label.split(": ",1)[1]
            text=clean(render(section))
            if heading and j==0:text=heading+"\n\n"+text
            chunks=[t.strip() for t in text.split("\f") if t.strip()]
            for k,chunk in enumerate(chunks):
                units.append({"title":label+(" · "+str(k+1) if len(chunks)>1 else ""),
                    "division":stem,"text":chunk,"speakers":sorted(speakers)})
    # Independent text walk catches omitted dialogue, paragraphs, headings and prologues.
    assert flat("".join(reference))==flat("".join(u["text"] for u in units)),slug
    if slug in PLAYS:
        cast=names_for_play(people,cues,slug)
    else:
        cast=[]
        for line in CAST[slug]:
            name,*aliases=line.split("|")
            cast.append({"name":name,"role":"","aliases":list(dict.fromkeys([name]+aliases))})
    used=set()
    for unit in units:
        speakers=unit.pop("speakers")
        mentioned=[]
        for i,p in enumerate(cast):
            if unit["division"]=="dramatis-personae":continue
            found=any(alias in speakers or re.search(r"(?<!\w)"+re.escape(alias)+r"(?!\w)",unit["text"],re.I if slug not in PLAYS else 0) for alias in p["aliases"])
            if (slug in ["the-great-gatsby",SHERLOCK] and i in ([0] if slug!=SHERLOCK else [1])
                and unit["division"].startswith(("chapter-","a-scandal"))):found=True
            if found:mentioned.append(i);used.add(i)
        unit["cast"]=mentioned
    if slug not in PLAYS:
        indices=sorted(used)
        if "--audit" in sys.argv:print("Unmatched:",[p['name'] for i,p in enumerate(cast) if i not in used])
        for u in units:u["cast"]=[indices.index(n) for n in u["cast"]]
        cast=[cast[n] for n in indices]
    assert len(set(p["name"] for p in cast))==len(cast)
    full="\n\n".join(u["text"] for u in units)
    digest=hashlib.sha256(full.encode()).hexdigest()
    data=dict(cast=cast,units=units)
    (OUT/(slug+".json")).write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    print(template,len(cast),len(units),len(full.split()),[u["division"] for u in units[:2]],units[-1]["division"])
    return dict(slug=slug,title=title,author=author,extent=extent,url=source["url"],count=len(units),characters=len(cast),words=len(full.split()),sha256=digest)

manifest={INFO[slug][0]:build(slug,data) for slug,data in SOURCES.items()}
from media import add_media
add_media(manifest,OUT,CACHE)
(HERE.parent / "src" / "editions.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
