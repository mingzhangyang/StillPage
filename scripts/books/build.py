"""Makes public/books and src/lengths.ts from the sources named in README.md: python3 scripts/books/build.py [id ...]"""
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

import opencc

import chinese
import english

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent.parent
OUT = ROOT / 'public' / 'books'
CACHE = HERE / '.cache'
LIMIT = 64_000  # Bytes in a part: what is loaded to show one page.


def ask(url, data=None):
    for wait in (5, 15, 45, 90, 180):
        try:
            request = urllib.request.Request(url, data, {'User-Agent': 'Mozilla/5.0 (compatible; text-fetch)'})
            return urllib.request.urlopen(request, timeout=90).read()
        except urllib.error.HTTPError as e:
            print(f'  {e.code}, waiting')
            time.sleep(int(e.headers.get('retry-after') or wait))
    raise SystemExit(f'No answer from {url}')


def gutenberg(n):
    file = CACHE / f'{n}.txt'
    if not file.exists():
        file.write_bytes(ask(f'https://www.gutenberg.org/ebooks/{n}.txt.utf-8'))
    text = file.read_text('utf-8-sig').replace('\r', '')
    start, end = re.search(r'\*\*\* ?START.*?\*\*\*', text), re.search(r'\*\*\* ?END', text)
    return text[start.end() if start else 0:end.start() if end else len(text)]


class Wikisource:
    """Pages as wikitext. One that is not here yet reads as empty and is fetched with the others before the book is made again."""

    def __init__(self):
        self.file = CACHE / 'wikisource.json'
        self.pages = json.loads(self.file.read_text('utf-8')) if self.file.exists() else {}
        self.missing = []

    def __call__(self, title):
        for _ in range(4):
            if title not in self.pages:
                self.missing.append(title)
                return ''
            text = self.pages[title] or ''
            moved = re.search(r'^\s*#(?:REDIRECT|重定向)\s*:?\s*\[\[([^\]|#]+)', text, re.I | re.M)
            if not moved:
                return text
            title = moved[1].strip()
        return ''

    def fetch(self):
        titles = list(dict.fromkeys(self.missing))
        self.missing = []
        for i in range(0, len(titles), 100):
            part = titles[i:i + 100]
            print(f'  {len(part)} pages')
            answer = ET.fromstring(ask('https://zh.wikisource.org/wiki/Special:Export', urllib.parse.urlencode({'pages': '\n'.join(part), 'curonly': 1}).encode()))
            space = answer.tag[:answer.tag.index('}') + 1]
            for page in answer.iter(f'{space}page'):
                self.pages[page.find(f'{space}title').text] = page.find(f'{space}revision/{space}text').text or ''
            for title in part:
                self.pages.setdefault(title, None)
            self.file.write_text(json.dumps(self.pages, ensure_ascii=False), 'utf-8')
            time.sleep(2)

    def complete(self, make):
        while True:
            try:
                book = make()
            except Exception:
                if not self.missing:
                    raise
            if not self.missing:
                return book
            self.fetch()


def size(lines):
    return sum(len(l.encode()) + 1 for l in lines)


def parts(lines):
    """Whole chapters together up to the limit; a longer chapter alone, in even pieces, each but the first headed `#~`."""
    chapters = []
    for l in lines:
        if l.startswith('# '):
            chapters.append([])
        chapters[-1].append(l)
    out = [[]]
    for chapter in chapters:
        if size(out[-1]) + size(chapter) <= LIMIT:
            out[-1] += chapter
            continue
        # Better between two pieces of the chapter than in the middle of one.
        blocks = []
        for l in chapter[1:]:
            if l.startswith('## ') or not blocks or not any(x.startswith('## ') for x in chapter) or size(blocks[-1]) > LIMIT:
                blocks.append([])
            blocks[-1].append(l)
        share = size(chapter) / -(-size(chapter) // LIMIT)
        out.append([chapter[0]])
        for block in blocks:
            if size(out[-1]) + size(block) / 2 > share and len(out[-1]) > 1:
                out.append(['#~ ' + chapter[0][2:]])
            out[-1] += block
    # What is left over goes with the part before it: a part has to fill a few pages.
    for i in range(len(out) - 1, 0, -1):
        if size(out[i]) < LIMIT / 5:
            out[i - 1] += [l for l in out.pop(i) if not l.startswith('#~ ')]
    return [p for p in out if p]


def main(only):
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    pages = Wikisource()
    library = chinese.Library(pages, gutenberg)
    simplified, traditional = opencc.OpenCC('t2s').convert, opencc.OpenCC('s2t').convert
    lengths_file = ROOT / 'src' / 'lengths.ts'
    lengths = json.loads(re.search(r'= (\{.*\})', lengths_file.read_text('utf-8'), re.S)[1].replace("'", '"').replace(',\n}', '\n}')) if lengths_file.exists() else {}
    for book in only or [*chinese.BOOKS, *english.BOOKS]:
        if book in chinese.BOOKS:
            lines = chinese.simple(pages.complete(lambda: chinese.BOOKS[book](library)), book, simplified, traditional)
        else:
            number, make = english.BOOKS[book]
            lines = make(gutenberg(number))
        for old in OUT.glob(f'{book}.*.txt'):
            old.unlink()
        lengths[book] = []
        for n, part in enumerate(parts(lines)):
            text = '\n'.join(part) + '\n'
            (OUT / f'{book}.{n}.txt').write_text(text, 'utf-8')
            lengths[book].append(len(text.encode('utf-16-le')) // 2)
        print(f'{book}: {sum(lengths[book])} characters in {len(lengths[book])} parts')
    rows = ''.join(f"  '{k}': {v},\n" for k, v in lengths.items())
    lengths_file.write_text(f'// Made by scripts/books/build.py.\n/** How long each part of a book is, in characters. */\nexport const lengths: Record<string, number[]> = {{\n{rows}}};\n', 'utf-8')


main(sys.argv[1:])
