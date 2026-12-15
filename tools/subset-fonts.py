#!/usr/bin/env python3
"""Cut the self-hosted fonts down to what the site uses.

  python3 tools/subset-fonts.py            write the cut fonts into assets/fonts
  python3 tools/subset-fonts.py --check    exit 1 if a cut font is out of date

Needs fonttools, brotli and uharfbuzz (pip install fonttools brotli uharfbuzz).

The full fonts stay in assets/fonts/source. No page loads them. This script
reads them and writes smaller copies beside diksha.css's @font-face rules.

Devanagari. The script reads every .html and .css file in the repository,
finds each run of Devanagari, and shapes it with HarfBuzz, the same shaping
engine browsers use. The cut fonts keep exactly the glyphs those words need,
conjuncts and vowel signs included, plus every Devanagari letter the pages
use on its own. Anek Devanagari keeps its weight axis, 400 to 800, and is
fixed at normal width. Run the script again whenever a page gains Devanagari
text, and commit the fonts it writes. --check tells you when that is due.

Latin. Anek Latin keeps the ASCII and Latin-1 letters, the common quotation
marks and arrows, and its weight axis from 400 to 800 and width axis from
100% to 108%. Everything else in the font is left out.
"""
import io
import os
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
import uharfbuzz as hb

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "fonts", "source")
OUT = os.path.join(ROOT, "assets", "fonts")
SKIP_DIRS = {".git", "wp-content", "node_modules"}
DEVA_RUN = re.compile(r"[ऀ-ॿ‌‍]+")
LATIN = (set(range(0x20, 0x7F)) | set(range(0xA0, 0x100))
         | {0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
            0x2022, 0x2026, 0x2032, 0x2033, 0x2039, 0x203A, 0x2122,
            0x2190, 0x2191, 0x2192, 0x2193, 0x2212})


def devanagari_words():
    words = set()
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            if f.endswith((".html", ".css")):
                with open(os.path.join(d, f), encoding="utf-8") as fh:
                    words.update(DEVA_RUN.findall(fh.read()))
    return sorted(words)


def instance(path, limits):
    font = TTFont(path, recalcTimestamp=False)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, limits)
    buf = io.BytesIO()
    font.flavor = None
    font.save(buf)
    return buf.getvalue()


def cut(data, unicodes, glyphs=()):
    font = TTFont(io.BytesIO(data), recalcTimestamp=False)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.layout_closure = not glyphs
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    sub.populate(glyphs=list(glyphs), unicodes=sorted(unicodes))
    sub.subset(font)
    font.flavor = "woff2"
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


def shaped_glyphs(data, words):
    font = hb.Font(hb.Face(data))
    order = TTFont(io.BytesIO(data)).getGlyphOrder()
    names = set()
    for w in words:
        buf = hb.Buffer()
        buf.add_str(w)
        buf.guess_segment_properties()
        # Keep every glyph the shaper passes through, not only the last ones.
        # A conjunct such as ग्द is built in steps (Ga, then the half form,
        # then the ligature), and each step needs its glyph in the font.
        state = {"gsub": False}

        def trace(message, buf=buf, state=state):
            if "table GSUB" in message or "table GPOS" in message:
                state["gsub"] = True
            if state["gsub"]:
                names.update(order[g.codepoint] for g in buf.glyph_infos)
            return True

        buf.set_message_func(trace)
        hb.shape(font, buf, {})
        names.update(order[g.codepoint] for g in buf.glyph_infos)
    return names


def main():
    check = "--check" in sys.argv
    words = devanagari_words()
    letters = {ord(c) for w in words for c in w} | {0x200C, 0x200D, 0x25CC}
    jobs = []
    data = instance(os.path.join(SRC, "AnekDevanagari-400-800-devanagari.woff2"),
                    {"wdth": 100, "wght": (400, 800)})
    jobs.append(("AnekDevanagari-subset-devanagari.woff2",
                 cut(data, letters, shaped_glyphs(data, words))))
    for weight in (400, 500, 700):
        data = instance(os.path.join(SRC, f"Mukta-{weight}-devanagari.woff2"), {})
        jobs.append((f"Mukta-{weight}-subset-devanagari.woff2",
                     cut(data, letters, shaped_glyphs(data, words))))
    data = instance(os.path.join(SRC, "AnekLatin-400-800-latin.woff2"),
                    {"wdth": (100, 108), "wght": (400, 800)})
    jobs.append(("AnekLatin-subset-latin.woff2", cut(data, LATIN)))

    stale = 0
    for name, blob in jobs:
        path = os.path.join(OUT, name)
        old = open(path, "rb").read() if os.path.exists(path) else None
        if check:
            if old != blob:
                stale += 1
                print("out of date:", name)
            continue
        with open(path, "wb") as fh:
            fh.write(blob)
        print(f"{name}  {len(blob) // 1024} KB")
    print("Devanagari words:", " ".join(words))
    if check and stale:
        print("Run python3 tools/subset-fonts.py and commit the fonts.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
