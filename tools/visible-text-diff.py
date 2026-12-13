#!/usr/bin/env python3
"""Compare the words a reader gets from every page with those at an earlier commit.

  python3 tools/visible-text-diff.py cd3dc8a

It reads each HTML file in the working tree and the same file at the commit,
takes the text of the body, and prints a word diff for every page that differs.
Scripts, styles and SVG drawings are left out. Text hidden with the sr-only
class is kept, because screen readers and search engines read it. Exit status
is 0 when no page differs and 1 otherwise.
"""
import difflib
import subprocess
import sys
from html.parser import HTMLParser

SKIP = {"script", "style", "svg", "template"}
INLINE = {"a", "abbr", "b", "bdi", "cite", "code", "em", "i", "mark", "q", "s",
          "small", "span", "strong", "sub", "sup", "time", "u"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
        "meta", "source", "track", "wbr"}


class Words(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip, self.body = [], 0, False

    def handle_starttag(self, tag, attrs):
        if tag == "body":
            self.body = True
        if tag in SKIP:
            self.skip += 1
        if tag not in INLINE:
            self.out.append(" ")

    def handle_endtag(self, tag):
        if tag in SKIP and self.skip:
            self.skip -= 1
        if tag not in INLINE:
            self.out.append(" ")

    def handle_data(self, data):
        if self.body and not self.skip:
            self.out.append(data)


def words(html):
    parser = Words()
    parser.feed(html)
    return "".join(parser.out).split()


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True)


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else "origin/main"
    now = set(git("ls-files", "-co", "--exclude-standard", "*.html").stdout.split("\n")) - {""}
    then = set(git("ls-tree", "-r", "--name-only", base).stdout.split("\n"))
    then = {f for f in then if f.endswith(".html")}
    changed = 0
    for path in sorted(now | then):
        old = words(git("show", f"{base}:{path}").stdout) if path in then else []
        try:
            new = words(open(path, encoding="utf-8").read()) if path in now else []
        except FileNotFoundError:
            new = []
        if old == new:
            continue
        changed += 1
        print(f"\n{path}")
        matcher = difflib.SequenceMatcher(a=old, b=new, autojunk=False)
        for op, a1, a2, b1, b2 in matcher.get_opcodes():
            if op == "equal":
                continue
            context = " ".join(old[max(0, a1 - 4):a1])
            print(f"  after \"{context}\"")
            if a2 > a1:
                print(f"    - {' '.join(old[a1:a2])}")
            if b2 > b1:
                print(f"    + {' '.join(new[b1:b2])}")
    print(f"\n{len(now | then)} pages compared with {base}. {changed} differ.")
    return 1 if changed else 0


if __name__ == "__main__":
    sys.exit(main())
