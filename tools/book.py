"""Verify the bundled edition against the supplied archive, or extract it explicitly."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
EDITION = ROOT / "src/content/edition.json"
IMAGES = ROOT / "public/icons"
ARCHIVE_SHA256 = "317066a40d3319c672dd1850b5784c4e5a57f1c25a37fa51dccf88891a6fa93b"

# Only remove spaces inside these known split words, in these chapters.
JOINS = {
    "Desiatok04": ["Бого избран ней"],
    "Desiatok08": ["О трока"],
    "Desiatok09": ["А гнца", "А гнице", "по следова́ше", "Богоро́ дице"],
    "Desiatok10": ["пре греше́ний"],
    "Desiatok12": ["со твори́вый"],
    "Desiatok13": ["И же", "Чело веко лю́бче"],
    "Molitva": ["Воз величе́нная"],
    "PiatochislennyjeMolitvy": ["до́н деже"],
    "Molitva2": ["гре́ш наго"],
    "Molitva3": ["не потре́бнаго"],
    "Molitva5": ["Не бе́сная"],
}


def chapter(book, name, tag="p"):
    root = ET.fromstring(book.read(f"OEBPS/Text/{name}.xhtml"))
    paragraphs = [
        " ".join("".join(node.itertext()).split())
        for node in root.findall(f"{{*}}body/{{*}}{tag}")
    ]
    if tag == "p":
        for fragment in JOINS.get(name, []):
            if sum(p.count(fragment) for p in paragraphs) != 1:
                raise ValueError(f"{name}: expected one occurrence of {fragment!r}")
            paragraphs = [p.replace(fragment, fragment.replace(" ", "")) for p in paragraphs]
    return paragraphs


def decade(book, number):
    name = f"Desiatok{number:02}"
    heading, = chapter(book, name, "h2")
    ps = chapter(book, name)
    # No headings in 7 and 8. Their generic navigation labels live in rule.ts.
    intention_count = 2 if number == 13 else 1
    hymn_count = 2 if number == 13 else 1
    hymn_start = len(ps) - 1 - hymn_count
    return {
        "title": heading.removeprefix(f"{number}. "),
        "intention": " ".join(ps[:intention_count]),
        "hymnTitle": "".join(chapter(book, name, "h3")),
        "source": " ".join(ps[intention_count:hymn_start]),
        "hymn": "\n\n".join(ps[hymn_start:-1]),
        "petition": ps[-1],
        "story": "\n\n".join(chapter(book, name + "details")) if number < 15 else "",
    }


def extract(book):
    opening, father, doors = chapter(book, "OtcheNash")
    beginning = chapter(book, "PiatochislennyjeMolitvy")
    parts = [chapter(book, f"Molitva{n}") for n in range(1, 6)]
    # Each abbreviated pair also gives the doxology between the two prayer titles.
    quotations = [re.findall(r"«([^»]+)»", part[0]) for part in parts[1:]]
    if any(len(q) != 3 or q != quotations[0] for q in quotations):
        raise ValueError("Check the abbreviated pairs in Molitva2…Molitva5.")
    doxology = quotations[0][1]
    if doxology.replace("\u0301", "") not in beginning[12]:
        raise ValueError("Check the opening pair of prayers.")
    return {
        "introduction": chapter(book, "Description"),
        "openingNotice": opening,
        "father": father,
        "doors": doors,
        "spiritual": "\n\n".join(chapter(book, "MolitvaZaDuhOtca")),
        "decades": [decade(book, n) for n in range(1, 16)],
        "closing": "\n\n".join(chapter(book, "Molitva")),
        "five": {
            "introduction": beginning[:6],
            "heading": beginning[6],
            "opening": beginning[7:10],
            "beforePrayer": beginning[10],
            "prayer": beginning[11],
            "doxology": doxology,
            "beforeFirst": beginning[13],
            "sorrows": [parts[0][0]] + [part[1] for part in parts[1:]],
            "ending": parts[-1][2:],
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--write", action="store_true", help="replace extracted text and JPEG files")
    args = parser.parse_args()
    if hashlib.sha256(args.archive.read_bytes()).hexdigest() != ARCHIVE_SHA256:
        parser.error("This archive differs from the reference edition. Review it separately.")

    with ZipFile(args.archive) as book:
        edition = extract(book)
        pictures = {f"{i:02}": f"icon{i:02}" for i in range(1, 16)}
        pictures.update(introduction="i_002", five="i_004")
        if args.write:
            EDITION.write_text(json.dumps(edition, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        elif json.loads(EDITION.read_text(encoding="utf-8")) != edition:
            parser.error(f"{EDITION.name} differs from the reference edition")
        for destination, source in pictures.items():
            raw = book.read(f"OEBPS/Images/{source}.jpg")
            image = IMAGES / f"{destination}.jpg"
            if args.write:
                image.write_bytes(raw)
            elif image.read_bytes() != raw:
                parser.error(f"{image.name} differs from the reference edition")
    print("Extracted" if args.write else "Verified", "both rules, 15 decades, 14 stories and 17 images.")


if __name__ == "__main__":
    main()
