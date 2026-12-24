"""Wikisource markup to plain lines: notes, links and templates go, the text stays."""
import re

# What was left out, for a look over it.
dropped = []

# Templates that stand for their first argument; every other one is an apparatus of the site and is dropped.
KEEP = {'propernoun', 'ul', 'yw', '别', 'center block', '另', '另2', '另繁', '參', 'yl', '!', '僻字', '校', '~~', 'kaiti', '楷體', 'wavybookmark', 'big', 'larger', 'nowrap', 'sic', 'lang', 'underline', 'u', 'pn', 'booktitle', '註', 'ytl'}


def templates(s, extra={}):
    """Innermost first, so that what is kept inside a kept template is already plain."""
    pattern = re.compile(r'\{\{((?:(?!\{\{|\}\}).)*?)\}\}', re.S)

    def one(m):
        name, *rest = re.split(r'\|', m[1])
        name = name.strip().lower()
        if name in extra:
            return extra[name](rest)
        if name == 'ppoem' or name == 'poem':
            return '\n<poem>' + re.sub(r'(?:start|end|class|style)=[^|\n]*[|\n]?', '', '|'.join(rest)).strip('| \n') + '</poem>\n'
        if name in KEEP:
            return re.sub(r'^1=', '', rest[0]) if rest else ''
        dropped.append((name, '|'.join(rest)))
        return ''

    while (t := pattern.sub(one, s)) != s:
        s = t
    return s


def plain(s, extra={}):
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'__[A-Z]+__', '', s)
    # Marks that keep a character from being converted: the simplified one, if both are given.
    s = re.sub(r'-\{[AHTD]\|[^{}]*\}-', '', s)
    s = re.sub(r'-\{[^{}]*?zh-(?:hans|cn)\s*:\s*([^;{}]*)[^{}]*\}-', r'\1', s)
    s = re.sub(r'-\{([^{}|]*)\}-', r'\1', s)
    s = re.sub(r'<ref[^<>]*/>', '', s)
    s = re.sub(r'<ref[^<>/]*>.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'\[\[(?:File|Image|檔案|文件|Category|分類|分类)[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]', '', s, flags=re.I)
    s = re.sub(r'\[\[[a-z-]{2,12}:[^\[\]|]*\]\]', '', s)
    s = re.sub(r'\[\[(?:[^\[\]|]*\|)?([^\[\]|]*)\]\]', r'\1', s)
    s = templates(s, extra)
    s = re.sub(r"'{2,}", '', s)
    s = re.sub(r'<br\s*/?>', '\n', s)
    s = re.sub(r'</?(?!poem\b)[a-zA-Z][^<>]*>', '', s)
    return s.replace('&nbsp;', '').replace('\u200b', '').replace('\ufeff', '')


def lines(s):
    """One paragraph to a line; a poem is one line, its verses kept apart by bars."""
    out = []
    for i, piece in enumerate(re.split(r'<poem[^<>]*>(.*?)</poem>', s, flags=re.S)):
        rows = [re.sub(r'[ \t\u3000]+', '', l) for l in piece.split('\n')]
        if i % 2:
            stanza = []
            for r in rows + ['']:
                if r:
                    stanza.append(r)
                elif stanza:
                    out.append('> ' + '|'.join(stanza))
                    stanza = []
        else:
            out += [r for r in rows if r and not re.fullmatch(r'[-—]{4,}', r)]
    return out
