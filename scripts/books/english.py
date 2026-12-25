"""The English books, from the plain text files of Project Gutenberg."""
import re

ROMAN = r'[IVXLC]+'
SMALL = {'a', 'an', 'and', 'of', 'on', 'the', 'to', 'in', 'for', 'with', 'by', 'at', 'as', 'from'}


def title(s):
    """A HEADING IN CAPITALS as it would be set in the running head."""
    words = re.split(r'(\s+|—|-)', re.sub(r'\s+', ' ', s.replace('_', '')).strip(' .').lower())
    first = lambda i: i == 0 or words[i - 1] == '—'
    return ''.join(w if w in SMALL and not first(i) else re.sub(r'[a-zà-ÿ]', lambda m: m[0].upper(), w, count=1) for i, w in enumerate(words)).replace('\n', ' ')


def is_verse(raw, flat, loose):
    """Lines broken on purpose: short, set in, and nearly all beginning with a capital."""
    if len(flat) < 2 or flat[0].startswith('*'):
        return False
    if loose and all(l.startswith(' ') for l in raw):
        return sum(map(len, flat)) / len(flat) < 68
    capitals = sum(bool(re.match(r'[^a-z]*[A-Z$]|[^A-Za-z]+$', l)) for l in flat)
    if capitals < 0.8 * len(flat):
        return max(map(len, flat)) < 45 and len(flat) > 5
    return all(l.startswith(' ') for l in raw) and max(map(len, flat)) < 72 or max(map(len, flat)) < 45


def blocks(text, loose=False):
    """Paragraphs and stanzas, one to a line; the lines of a stanza are kept apart by bars."""
    text = re.sub(r'\[Illustration[^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*\]', '', text)
    out = []
    for block in re.split(r'\n[ \t]*\n', text):
        raw = [l for l in block.split('\n') if l.strip(' *\t—-')]
        flat = [re.sub(r'\s+', ' ', re.sub(r'\.{4,}', ' — ', re.sub('_{2,}', '—', l))).strip() for l in raw]
        if flat:
            out.append('> ' + '|'.join(flat) if is_verse(raw, flat, loose) else ' '.join(flat))
    return out


def curly(line):
    line = re.sub(r"""(^|[\s—(‘“|>])"(?=\S)""", r'\1“', line).replace('"', '”')
    return re.sub(r"""(^|[\s—(“|>])'(?=\S)""", r'\1‘', line).replace("'", '’')


def tidy(line):
    line = curly(line.replace('--', '—').replace('\u00a0', ' '))
    line = re.sub(r'(?<!>) ?— ?', '—', line)
    # Italics that open and never close would run on to the end of the page.
    return line.replace('_', '') if line.count('_') % 2 else line


def chapters(text, start, end, heading, name, loose=False):
    """`heading` finds where chapters begin; `name` makes a title of what it found."""
    a = re.search(start, text, re.M).start()
    b = re.search(end, text[a:], re.M)
    text = text[a:a + b.start()] if b else text[a:]
    found = list(re.finditer(heading, text, re.M))
    lines = []
    for i, m in enumerate(found):
        body = text[m.end():found[i + 1].start() if i + 1 < len(found) else len(text)]
        lines.append('# ' + name(m))
        lines += [tidy(b) for b in blocks(body, loose)]
    return lines


def pride(t):
    t = t.replace('Chapter I.]', ']\n\nCHAPTER I.\n\n').replace('Chapter XLVI.', 'CHAPTER XLVI.')
    # The first lines of letters still have marks around them that told the typesetter where to put them.
    t = re.sub(r'/\*(?: (?:NIND|RIGHT))? (.*?) \*/', r'\1', t)
    lines = []
    for line in chapters(t, r'^CHAPTER I\.$', r'^ *THE\s+END', rf'^CHAPTER ({ROMAN})\.?$', lambda m: f'Chapter {m[1]}'):
        # A picture stood in the middle of a paragraph: it goes on with a small letter.
        if line[0].islower():
            lines[-1] += ' ' + line
        else:
            lines.append(line)
    return lines


def walden(t):
    names = ['Economy', 'Where I Lived, and What I Lived For', 'Reading', 'Sounds', 'Solitude', 'Visitors', 'The Bean-Field', 'The Village', 'The Ponds', 'Baker Farm', 'Higher Laws',
             'Brute Neighbors', 'House-Warming', 'Former Inhabitants and Winter Visitors', 'Winter Animals', 'The Pond in Winter', 'Spring', 'Conclusion']
    pattern = '|'.join(re.escape(n).replace(r'\ ', r'\s+') for n in names)
    first = [m.start() for m in re.finditer(r'^Economy$', t, re.M)][-1]
    # Where the map of the pond was, the name of its file is left.
    t = t.replace('\nwalden_pond_map\n', '\n')
    return chapters(t[first:], r'^Economy$', r'^THE END', rf'^({pattern})$', lambda m: re.sub(r'\s+', ' ', m[1]))


def odyssey(t):
    lines = chapters(t[t.index('\nTHE ODYSSEY\n'):], r'^BOOK I$', r'^FOOTNOTES', rf'^BOOK ({ROMAN})$', lambda m: f'Book {m[1]}')
    # Numbers of notes; and what a book is about, in capitals above it.
    lines = [re.sub(r' ?\d+', '', l) for l in lines]
    return [f'_{title(l)}._' if i and lines[i - 1].startswith('# ') and l.upper() == l else l for i, l in enumerate(lines)]


def moby(t):
    lines = chapters(t[t.rindex('CHAPTER 1. Loomings.'):], r'^CHAPTER 1\.', r'^THE END', r'^(?:CHAPTER \d+\. ([^\n]+(?:\n[^\n]+)?)|(Epilogue))$', lambda m: re.sub(r'\s+', ' ', m[1] or m[2]).strip(' .'), loose=True)
    # The songs lost their lines in this edition: every one begins with a capital.
    words = 'The|When|Which|While|In|Of|And|That|To|With|For|He|My|As|But|Or|So|Where'
    verse = lambda l: '> ' + re.sub(rf'(?<=[,;—!.”]) ?(?=[“‘]?[A-Z])(?!I\b)|(?<=[a-z]) (?=(?:{words})\b)', '|', l[2:].replace('|', ' '))
    return [verse(l) if l.startswith('> ') else l for l in lines]


BOOKS = {
    'pride-and-prejudice': (1342, pride),
    'walden': (205, walden),
    'jane-eyre': (1260, lambda t: chapters(t, r'^CHAPTER I$', r'^ *THE END', rf'^CHAPTER ({ROMAN})(?:—CONCLUSION)?$', lambda m: f'Chapter {m[1]}')),
    'looking-glass': (12, lambda t: chapters(t, r'^CHAPTER I\.$', r'^THE END', rf'^CHAPTER ({ROMAN})\.\n([^\n]+)$', lambda m: title(m[2]))),
    'moby-dick': (2701, moby),
    'great-expectations': (1400, lambda t: chapters(t, r'^Chapter I\.$', r'^THE END', rf'^Chapter ({ROMAN})\.$', lambda m: f'Chapter {m[1]}')),
    'odyssey': (1727, odyssey),
    'meditations': (2680, lambda t: chapters(t, r'^THE FIRST BOOK$', r'^APPENDIX$', r'^THE (\w+) BOOK$', lambda m: f'The {m[1].capitalize()} Book')),
    'nature': (29433, lambda t: chapters(t, r'^INTRODUCTION\.$', r'^THE END', rf'^(?:CHAPTER {ROMAN}\.\s+(?:([A-Z]+)\.)?|(INTRODUCTION)\.)$', lambda m: title(m[1] or m[2] or 'NATURE'))),
    'origin': (1228, lambda t: chapters(t[t.index('\nON THE ORIGIN OF SPECIES.\n', t.index('CHAPTER 14. RECAPITULATION')):], r'^INTRODUCTION\.$', r'^INDEX\.$',
                                        rf'^(?:CHAPTER {ROMAN}\.\s*\n((?:[A-Z—_,: a-z]+\.?\n)+)|(INTRODUCTION)\.\n)', lambda m: title(m[1] or m[2]))),
}
