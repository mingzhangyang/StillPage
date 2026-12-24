"""The Chinese books, each as plain lines (see README.md): full texts without prefaces by others, notes or commentary."""
import difflib
import re
import wiki

DIGITS = '一二三四五六七八九'


def number(n):
    """12 as 十二, 105 as 一百零五."""
    if n >= 100:
        rest = n % 100
        return DIGITS[n // 100 - 1] + '百' + ('' if not rest else '零' + number(rest) if rest < 10 else ('一' if rest < 20 else '') + number(rest))
    return ('' if n < 20 else DIGITS[n // 10 - 1]) + ('十' if n >= 10 else '') + (DIGITS[n % 10 - 1] if n % 10 else '')


def heading(line):
    m = re.fullmatch(r'(=+)(.*?)=+', line)
    return (len(m[1]), m[2]) if m else None


class Library:
    def __init__(self, page, gutenberg):
        self.page, self.gutenberg = page, gutenberg

    def lines(self, title, **extra):
        whole = re.sub(r'\{\{:([^{}|]+)(?:\|[^{}]*)?\}\}', lambda m: f'\n{self.included(m[1].strip())}\n', self.page(title))
        return wiki.lines(wiki.plain(whole, extra))

    def text(self, title, **extra):
        """The paragraphs of a page, without its headings."""
        return [l for l in self.lines(title, **extra) if not heading(l)]

    def children(self, title):
        """Pages below `title`, in the order of its table of contents."""
        return list(dict.fromkeys(title + '/' + m for m in re.findall(rf'\[\[(?:{re.escape(title)})?/([^\]|#]+)', self.page(title))))

    # ---------- Classics ----------

    def lun_yu(self):
        out = []
        for t in self.children('論語'):
            if re.search('第[一二三四五六七八九十]+$', t) and '二十二' not in t:
                out += ['# ' + t.split('/')[1]] + [l for l in self.text(t) if not re.match(r'[*;]|[一二三四五六七八九十廿]+之[一二三四五六七八九十廿]+$|\{zh|\}-|-\{|\[|（\[|更多|此錄音', l)]
        return out

    def yi_jing(self):
        signs = {}
        for t in self.children('周易'):
            m = re.search('第([一二三四五六七八九十]+)卦', self.page(t))
            if m:
                signs[m[1]] = t
        out = []
        for n in range(1, 65):
            t = signs[number(n)]
            out.append(f'# {number(n)}　{t.split("/")[1]}')
            label = ''
            for l in self.text(t):
                body = re.sub(r'^[*#:]+', '', l)
                if re.match(r'周易第|;', l) or body == '易經：' or not body:
                    continue
                if re.fullmatch('.{1,2}[上下].{1,2}[上下]', body):
                    out.append(body)
                elif re.fullmatch('(彖|象|文言)曰：', body):
                    label = body
                elif l.startswith('***') and not label:
                    out[-1] += body
                elif l.startswith('***'):
                    out[-1] += body
                else:
                    out.append(label + body)
                    label = ''
        for t, name in (('繫辭上', '繫辭上傳'), ('繫辭下', '繫辭下傳'), ('說卦', '說卦傳'), ('序卦', '序卦傳'), ('雜卦', '雜卦傳')):
            out += ['# ' + name] + [re.sub('^[*#:]+', '', l) for l in self.text('周易/' + t)]
        return out

    def dao_de_jing(self):
        out = []
        for l in self.gutenberg(24039).split('\n'):
            l = re.sub(r'\s+', '', l)
            m = re.search(f'(第[{DIGITS}十]+章)$', l)
            if m:
                out += ['# ' + m[1], '']
            elif l and out:
                out[-1] += l
        return out

    def zhuang_zi(self):
        return self.chapters('莊子', {t: n for t, n in re.findall(r'\[\[/([^|\]]+)\|([^\]]+)\]\]', self.page('莊子'))})

    def chapters(self, title, names, keep=lambda l: True):
        out = []
        for t, name in names.items():
            out += ['# ' + name] + [re.sub(r'^[:#*;]+', '', l) for l in self.text(f'{title}/{t}') if keep(l)]
        return out

    def meng_zi(self):
        return self.chapters('孟子', {t: t for t in re.findall(r'\[\[/([^|\]]+[上下])\|', self.page('孟子'))}, lambda l: not l.startswith('上一篇'))

    def da_xue(self):
        return self.with_zhu_xi('大學')

    def zhong_yong(self):
        return self.with_zhu_xi('中庸')

    def with_zhu_xi(self, name):
        """In the order Zhu Xi gave it, which is the one everybody learnt, but without his notes."""
        text = [re.sub('^:+', '', l) for l in self.text(f'四書章句集註 (維基文庫點校本)/{name}章句')]
        return ['# ' + name] + [l for l in text if not re.match('子程子曰|右|其下|自此以下|凡傳|此章|間嘗|前四章|子思', l)]

    def shi_jing(self):
        """Lines and stanzas from Project Gutenberg, set straight where the pages of Wikisource read otherwise."""
        out, stanza, book = [], [], ''
        heads = '周南 召南 邶風 鄘風 衛風 王風 鄭風 齊風 魏風 唐風 秦風 陳風 檜風 曹風 豳風'.split()
        for l in self.gutenberg(23873).split('\n') + ['']:
            l = re.sub(r'\s+', '', l)
            m = re.match(r'\d+\.(.+)', l)
            if (m or not l) and stanza:
                out.append('> ' + '|'.join(stanza))
                stanza = []
            if m:
                out.append('## ' + m[1].replace('關睢', '關雎'))
            elif l in ('小雅', '大雅'):
                book = l
            elif l in heads:
                out.append('# 國風　' + l)
            elif re.fullmatch('.+之什', l):
                out.append('# ' + (l.replace('周頌', '周頌　') if '頌' in l else book + '　' + l))
            elif l in ('魯頌', '商頌'):
                out.append('# ' + l)
            elif re.search('[、。？！，]', l):
                stanza.append(l.replace('、', '，'))
        return out

    def sun_zi(self):
        out = []
        for l in self.lines('孫子兵法'):
            h = heading(l)
            if h and h[1] == '答話':  # What others told of him later.
                break
            out.append('# ' + h[1] if h else l)
        return out

    def zhan_guo_ce(self):
        out = []
        for t in self.children('戰國策 (士禮居叢書本)'):
            m = re.search(r'\)/([東西周秦齊楚趙魏韓燕宋衛中山]{1,2})(?:/([一二三四五六]))?$', t)
            if not m:
                continue
            page = self.page(t) or ''
            if '==' not in page:
                continue
            out.append(f'# {m[1]}策{m[2] or ""}')
            note = False
            for l in self.lines(t):
                h = heading(l)
                note = l.startswith(':【') or note and l.startswith('::')
                if h and re.search('[注註]釋|斠勘', h[1]):
                    break
                if h:
                    out.append('## ' + h[1])
                elif not note:
                    out.append(re.sub('^:+', '', l))
        return out

    def huai_nan_zi(self):
        text = self.chapters('淮南子', {t: t for t in re.findall(r'\[\[/([^|\]]+[訓略])\|', self.page('淮南子'))}, lambda l: not re.search('^卷十|回目[錄录]$', l))
        return re.sub('「\n', '「', '\n'.join(text)).split('\n')

    # ---------- Prose ----------

    def chuan_xi_lu(self):
        out = []
        for n in '上中下':
            for l in self.lines(f'傳習錄/卷{n}'):
                h = heading(l)
                if h and h[1] == '註釋':
                    break
                if not h:
                    if not l.startswith('（此條自'):  # A note of a later editor.
                        out.append(re.sub('^:+', '', l))
                elif h[0] == 2:
                    name = {'二': '答聶文蔚二', '又': '答陸原靜書二'}.get(h[1], re.sub('^(以下|此後)?(門人)?', '', h[1]))
                    out.append(f'# {name}')
        return out

    def shi_shuo(self):
        names = '德行 言語 政事 文學 方正 雅量 識鑒 賞譽 品藻 規箴 捷悟 夙惠 豪爽 容止 自新 企羡 傷逝 棲逸 賢媛 術解 巧蓺 寵禮 任誕 簡傲 排調 輕詆 假譎 黜免 儉嗇 汰侈 忿狷 讒險 尤悔 紕漏 惑溺 仇隟'.split()
        return self.chapters('世說新語', {t: f'{t}第{number(i + 1)}' for i, t in enumerate(names)}, lambda l: l.startswith('#') or not l.startswith((':', '{')))

    def gu_wen(self):
        """The old anthology from Wikisource, where many pieces have pauses only, or quotations that never end: these take the punctuation of the reader at Project Gutenberg."""
        by = re.findall(r'^#\s*(\S+?)[\u3000\s]*\[\[古文觀止/卷\d+#[^|\]]*\|([^\]]+)\]\]', self.page('古文觀止'), re.M)
        pieces = []
        for n in range(1, 13):
            for l in wiki.plain(self.page(f'古文觀止/卷{n}')).split('\n'):
                h = heading(l.strip())
                if h and h[0] == 2:
                    who, title = by.pop(0)
                    pieces.append([f'# {title}', f'@ {who}'])
                elif pieces and l.strip() and l[0] != ' ' and not h:  # What the editors say at the end of each is set in by one space.
                    pieces[-1].append(re.sub('[\u3000\\s]', '', l))
        reader, out = self.reader(), []
        for head, who, *text in pieces:
            whole = ''.join(text)
            if '，' not in whole or whole.count('「') != whole.count('」'):
                grams = {s[i:i + 3] for s in text for i in range(len(s))}
                best = max(reader, key=lambda r: len(grams & {r[i:i + 3] for i in range(len(r))}) / (len(r) + 50))
                text = punctuated('\n'.join(text), best).split('\n')
            out += [head, who] + text
        return out

    def reader(self):
        """The same pieces at Project Gutenberg, each in one string."""
        out, para = [], ''
        for l in self.gutenberg(25225).split('\n') + ['']:
            if l.startswith('附錄'):
                break
            head = re.match(r'卷[一二三四五六七八九十]+‧([^\u3000 ]+)[\u3000 ]+(\S.*)', l)
            # A line may be lost to a character nobody could type: the sentence goes on below it.
            if (head or not l.strip()) and para and (head or para[-1] in '。！？」』；：…）'):
                out[-1:] = [out[-1] + re.sub('[０-９]+', '', para) + '\n'] if out else []
                para = ''
            if head:
                out.append('')
                para = ''
            else:
                para += l.strip(' \u3000')
        return [r.strip() for r in out]

    def zhi_lin(self):
        out = []
        for n in '一二三四五':
            for l in self.lines('東坡志林/卷' + n, **{'-': lambda rest: rest[0]}):
                h = heading(l)
                if h:
                    out.append(('# ' if h[0] == 2 else '## ') + h[1])
                elif l != '東坡志林' and '## ' + l != out[-1]:
                    out.append(l)
        return out

    def included(self, title):
        s = self.page(title)
        m = re.search(r'<onlyinclude>(.*?)</onlyinclude>', s, re.S)
        return m[1] if m else re.sub(r'^\[\[.*?\]\]$', '', s, flags=re.M)

    def meng_yi(self):
        out = ['# 自序'] + self.text('陶庵夢憶/夢憶序')
        for n in range(1, 9):
            out.append(f'# 卷{number(n)}')
            for l in self.lines(f'陶庵夢憶/卷{n:02}'):
                h = heading(l)
                out.append('## ' + h[1] if h else l)
        return out

    def fu_sheng(self):
        """Four records: the last two were lost, and what is printed in their place is a forgery."""
        out, para = [], ''
        text = self.gutenberg(25192)
        for l in text[text.index('第一卷'):].split('\n'):
            l = re.sub(r'\s+', '', l) if '卷' not in l[:4] else l.strip()
            m = re.fullmatch(r'第[一二三四]卷\s+(\S+)', l)
            para += '' if m else l
            # Lines are 31 characters long; a shorter one ends a paragraph.
            if para and len(l) < 30:
                out.append(para)
                para = ''
            if m:
                out.append('# ' + m[1])
        return out + [para] * bool(para)

    def hong_lou(self):
        out = []
        for n in range(1, 121):
            t = f'紅樓夢/第{n:03}回'
            name = re.search(rf'\[\[/第{n:03}回\|第[^\u3000]+回\u3000+([^\]]+)\]\]', self.page('紅樓夢'))
            out.append(f'# 第{number(n)}回　{wiki.plain(name[1])}')
            out += [re.sub('^[:*#]+', '', l) for l in self.text(t, center=lambda rest: '' if re.match("'*第", rest[0]) else f'\n{rest[0]}\n') if not re.search('上一回|回目录|回目錄|^第.{1,6}回.*聯即景詩', l)]
        return out

    def lao_can(self):
        out = ['# 自敘'] + self.text('老殘遊記/自敘')
        for n in range(1, 21):
            t = f'老殘遊記/第{n:02}回'
            name = re.search(rf'\[\[/第{n:02}回\|[^\]]+\]\]\s*(.+)', self.page('老殘遊記'))[1].strip().replace(' ', '')
            out += [f'# 第{number(n)}回　{name}'] + self.songs(self.text(t))
        return out

    def songs(self, lines):
        out = []
        for l in lines:
            verse = re.match('[:*#]*;', l)
            if not verse:
                out.append(re.sub('^[:*#]+', '', l))
            elif out[-1].startswith('> '):
                out[-1] += '|' + l[verse.end():]
            else:
                out.append('> ' + l[verse.end():])
        return out

    def tang_shi(self):
        out = []
        for l in self.page('唐詩三百首').split('\n'):
            if h := re.fullmatch(r'==\s*(.+?)\s*==', l):
                if '序' not in h[1]:
                    out.append('# ' + h[1])
            elif m := re.match(r'#\s*(\S*)\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\](.*)', l):
                poet, title, shown, more = m[1], m[2], m[3], m[4]
                out += [f'## {shown or re.sub(r" ?([(].*)?$", "", title).replace(" ", "，")}{re.sub("<.*?>", "", more)}', '@ ' + poet]
                out += self.poem(title)
        return out

    def poem(self, title):
        s = self.page(title.strip())
        m = re.search(r'<onlyinclude>(.*?)</onlyinclude>', s, re.S)
        rows = re.findall(r'\{\{VtextStart\}\}(.*?)\{\{VtextEnd\}\}', s)
        text = m[1] if m else '\n'.join(rows) if rows else re.sub('=====.*', '', s, flags=re.S)
        lines = [l for l in wiki.lines(re.sub('^:+', '', wiki.plain(text), flags=re.M).replace('\u3000', ' ').strip().replace(' ', '\u2003')) if not heading(l)]
        # A preface, if there is one, comes before the verse.
        first = next((i for i, l in enumerate(lines) if l.startswith('> ') or metre(l)), None)
        assert first is not None, (title, lines[:3])
        rows = [r for l in lines[first:] for r in l.removeprefix('> ').split('|')]
        before = [l.replace('\u2003', '') for l in lines[:first]]
        while len(rows[0]) > 36 and not metre(rows[0]):
            before.append(rows.pop(0))
        return before + ['> ' + '|'.join(couplets(rows))]


def punctuated(text, other):
    """The characters of `text`, with the punctuation and the paragraphs of `other`."""
    def split(s):
        """Each character with the marks before it and after it."""
        out, before = [], ''
        for c in s:
            if re.match('[\u3400-\u9fff\U00020000-\U0003ffff□]', c):
                out.append([before, c, ''])
                before = ''
            elif c in '「『《（〈' or c == '\n':
                before += c
            elif out:
                out[-1][2] += before + c
                before = ''
        return out

    a, b = split(text), split(other)
    out = ''
    for op, i, j, k, l in difflib.SequenceMatcher(None, [c[1] for c in a], [c[1] for c in b], autojunk=False).get_opcodes():
        if op == 'equal' or op == 'replace' and j - i == l - k:
            out += ''.join(q[0] + p[1] + q[2] for p, q in zip(a[i:j], b[k:l]))
        elif op == 'insert':
            # Of the words left out the marks stay: a sentence may close there.
            if l - k < 6:
                out += ''.join(c[0] + c[2] for c in b[k:l])
        else:
            out += (b[k][0] if op == 'replace' else '') + ''.join(p[1] + (p[2] if n < j - i - 1 or op == 'delete' else '') for n, p in enumerate(a[i:j])) + (b[l - 1][2] if op == 'replace' else '')
    return out.strip()


def metre(line):
    """Whether every phrase has five characters, or every one seven."""
    return len({len(p) for p in re.split('[，。？！；：、\u2003]', line) if p} | {0}) == 2 and len(re.split('[，。？！；：、\u2003]', line)[0]) in (5, 7)


def couplets(rows):
    """One sentence to a line; the stops, where the source has none."""
    out, half = [], ''
    for r in (r.strip('\u2003') for r in rows):
        r = re.sub('（(?!將）).*?）', '', r)
        if not re.search('[，。？！；：]', r):
            parts = [p for p in r.split('\u2003') if p]
            if len(parts) == 1 and len(r) == 14:
                parts = [r[:7], r[7:]]
            if len(parts) == 2:
                out.append(f'{parts[0]}，{parts[1]}。')
            elif half:
                out.append(f'{half}，{r}。')
                half = ''
            else:
                half = r
        else:
            r = r.replace('\u2003', '')
            sentences = [x for x in re.split('(?<=[。？！；])(?![」』”’])', r) if x]
            # Lines broken in mid-sentence belong together.
            if out and out[-1][-1] in '，、' and len(out[-1]) < 9:
                out[-1] += sentences.pop(0)
            out += sentences
    return out + [half] * bool(half)


BOOKS = {
    'lun-yu': Library.lun_yu, 'yi-jing': Library.yi_jing, 'dao-de-jing': Library.dao_de_jing, 'zhuang-zi': Library.zhuang_zi,
    'meng-zi': Library.meng_zi, 'da-xue': Library.da_xue, 'zhong-yong': Library.zhong_yong, 'shi-jing': Library.shi_jing,
    'sun-zi': Library.sun_zi, 'zhan-guo-ce': Library.zhan_guo_ce, 'huai-nan-zi': Library.huai_nan_zi, 'chuan-xi-lu': Library.chuan_xi_lu,
    'shi-shuo': Library.shi_shuo, 'tang-shi': Library.tang_shi, 'gu-wen': Library.gu_wen, 'dongpo': Library.zhi_lin,
    'tao-an': Library.meng_yi, 'fu-sheng': Library.fu_sheng, 'hong-lou': Library.hong_lou, 'lao-can': Library.lao_can,
}


# ---------- Into simplified characters ----------

PUNCTUATION = str.maketrans('﹕︰﹑､﹗﹖﹔;?!,．‧・─－「」『』茍()', '：：、、！？；；？！，。··——“”‘’苟（）')

# What the sources leave out or get wrong, by book: what they have, and what belongs there.
REPAIRS = {
    'yi-jing': [('蓋取諸周易/夬', '蓋取諸夬')],
    'lun-yu': [('（「誠不以富，亦祇以異。」）', ''), ('（『誠不以富，亦祇以異。』）', '')],
    'zhan-guo-ce': [('〈戶夘〉', '聊'), ('〈蔷-回+田〉', '薔'), ('<上股下目>', '股'), ('\ue32c', '禍')],
    'huai-nan-zi': [
        ('太陰所居日[爲]德', '太陰所居，日爲德'), ('飂々', '飂飂'), ('睭々', '睭睭'), ('炤々', '炤炤'), ('<月曷>', '□'), ('接而よ怛', '接而憯怛'),
        ('怴A', '者，'), ('\uf5cd', '鞵'), ('\uf0ef', '觸'), ('\ue364', '橜'), ('\uf659', '期'), ('\uf28c', '鷇'), ('\uefcc', '箒'), ('\ue98c', '轂'), ('\ue74e', '蚊'),
        ('傷之魯昭公曰', '傷之魯昭公，曰'), ('寅。在甲曰閼蓬', '寅在甲曰閼蓬。'), ('子家駒子家駒曰', '子家駒，子家駒曰'),
    ],
    'chuan-xi-lu': [('<有苗', '有苗'), ('（仙）', '')],
    'shi-shuo': [('以箸刺之', '以\ue001刺之'), ('玄箸', '玄著'), ('淵箸', '淵著'), ('箸書', '著書'), ('箸論', '著論'), ('箸稱', '著稱'), ('箸恩', '著恩'), ('箸', '着'), ('\ue001', '箸'), ('仿偟', '彷徨'), ('{{ProperNoun|殷}]', '殷'), ('{{*|簡文}相王謂', '簡文、相王謂'), ('遠公}笑', '遠公笑')],
    'tao-an': [('蕭管', '簫管'), ('船蕭鼓', '船簫鼓'), ('洞蕭', '洞簫'), ('{左虫右夔}', '夔'), ('{左火右充}', '銃')],
    'dao-de-jing': [('靜勝躁，寒勝熱', '躁勝寒，靜勝熱'), ('不可為也，不可執也。', '不可為也。'), ('是以聖人無為，故無敗；無執，故無失。', ''), ('〔佳〕', '佳'), ('（不可執也。）', ''), ('老子下篇德經（三十八章~八十一章）', ''), ('容豫兮', '容：豫兮')],
    'meng-zi': [('孝悌之義', '孝悌之養'), ('斬衰', '斬衰'), ('齋疏之服', '齊疏之服'), ('壤宮室', '壞宮室'), ('萌蘗', '萌蘖'), ('剌', '刺'), ('𨪆', '錡'), ('伯夷、伊尹', '伯夷、伊尹'), ('播種而耘之', '播種而耰之'), ('如汲去', '如伋去'), ('犬馬畜汲', '犬馬畜伋')],
    'dongpo': [('閒', '間'), ('[1]', ''), ('得者非欲六百里', '得者非特六百里')],
    'gu-wen': [('同好何？」如？」', '同好何如？」'), ('耳聾\u3000不見', '耳聾，不見'), ('誡之曰： 吾', '誡之曰：吾'), ('王庭迎，范雎，敬執賓主之禮。」', '王庭迎范雎，敬執賓主之禮。')],
    'fu-sheng': [
        ('後蘇州', '居蘇州'), ('被列夫婦', '故列夫婦'), ('人畫俱綠', '人面俱綠'), ('李青蓮知已', '李青蓮知己'), ('論著恐不在此', '論者恐不在此'), ('額其臥樓', '顏其臥樓'),
        ('愛花成癡', '愛花成癖'), ('露壁石', '靈壁石'), ('張閑酣', '張閑憨'), ('酒肴俱熱', '酒肴俱熟'), ('芸笑曰：「妄', '芸笑曰：「妾'), ('(襆)', '襆'), ('賚恨', '齎恨'), ('以持家鄉', '以待家鄉'), ('支研', '支硎'), ('矚其子守', '囑其子守'),
        ('對曰：「？」者，「何」也', '對曰：「𠺗」，「𠺗」者，「何」也'), ('肩鑰', '啟鑰'), ('則武陵源', '則失武陵源'), ('概助', '慨助'), ('心菐', '襆'), ('(心菐)', '襆'), ('余年─十三', '余年一十三'),
    ],
    'tang-shi': [
        ('（將）進酒', '將進酒，'), ('鬢毛衰，', '鬢毛衰。'), ('雙滂沱，', '雙滂沱。'), ('與蓋覆。', '與蓋覆，'), ('期無佗，', '期無佗。'), ('老於事。', '老於事，'),
        ('牛礪角誰復著手', '牛礪角，誰復著手'), ('之高標，', '之高標，|'),
    ],
    'hong-lou': [("`", '‘'), ("'", '’'), ('窮儒-', '窮儒，'), ('‘姐姐’妹妹’', '‘姐姐’‘妹妹’'), ('寶玉‘寶釵', '寶玉、寶釵'), ('說道””你倒', '說道“你倒'), ('金器上-', '金器上——'), ('外人。-', '外人。'), ('一樣，-', '一樣，'), ('之主，-', '之主，')],
}


# Forms of characters that OpenCC leaves alone: the first is written as the second.
FORMS = {ord(a): b for a, b in '''
    䇲策 斲斫 巿市 囗口 鰕虾 葢盖 旤祸 禝稷 溫温 鼂晁 誌志 竢俟 晉晋 㛮嫂 䖟虻 蚉蚊 躭耽 柂舵 炤照 蹵蹴 巵卮 燿耀 籓藩 厀膝 蓺艺 澣浣 颿帆 搤扼 駮驳 鈆铅 礮炮 毬球 觝抵 儛舞 飜翻 褏袖 蟇蟆 顦憔 顇悴 穽阱 甿氓 絫累 桼漆 眎视 眡视 瞖翳 缻缶 繈襁 蜋螂 璅琐 娯娱 虀齑 蒭刍 殀夭
    猒厌 鼃蛙 慽戚 媮偷 狢貉 鶵雏 寱呓 鎒耨 齅嗅 篛箬 罣挂 唫吟 勑敕 旳的 艣橹 鯾鳊 稭秸 遟迟 肐胳 蝡蠕 耎软 㫖旨 刦劫 㪍勃 偪逼 檝楫 牠它 餙饰 䰟魂 褃裉 雰氛 恠怪
    锺钟 淸清 髙高 歳岁 呉吴 倶俱 毎每 値值 衞卫 戸户 輙辄 鄕乡 愼慎 歴历 晩晚 塲场 喩喻 靑青 縁缘 涙泪 偸偷 巣巢 屛屏 徴征 歩步 簒篡 撃击 粧妆 牕窗 囘回 嬾懒 麺面 覩睹 罇樽 堦阶 鼈鳖 疎疏 恠怪 盃杯 飡餐 慙惭
    牀床 燬毁 猨猿 荅答 廼乃 徧遍 餻糕 逺远 蟁蚊 羣群 燄焰 缾瓶 呪咒 斵斫 厤历 旣既 卽即 爲为 眞真 爾尔 敎教 槪概 緖绪 尙尚 淨净 卻却 羙美 竒奇 寃冤 勅敕 臯皋 皐皋 揜掩 煖暖 煗暖 㬉暖 壻婿 姪侄 勗勖 朂勖
    苐第 抝拗 蹟迹 跡迹 菴庵 彊强 劒剑 劔剑 鬬斗 鬭斗 鬪斗 鴈雁 吿告 懽欢 讙欢 簷檐 櫩檐 鼔鼓 皷鼓 耼聃 擧举 麤粗 麁粗 觕粗 僊仙 隄堤 懃勤 牋笺 螘蚁 荳豆 珮佩 胷胸 搆构 窰窑 髪发 偺咱 慇殷 盌碗 穉稚 稺稚
    蝯猿 冣最 妬妒 欬咳 䜩宴 幙幕 鉏锄 瑯琅 諠喧 隟隙 寔实 歛敛 筯箸 媿愧 怳恍 燐磷 暱昵 羇羁 傚效 効效 顚颠 晳皙 飮饮 裀茵 嘷嗥 敧欹 賸剩 颕颖 緜绵 㝢宇 穅糠 睠眷 敺驱 駆驱 褎袖 髣仿 髴佛 崐昆 崘仑 癕痈
    餽馈 碁棋 詧察 轝舆 薶埋 趍趋 寑寝 倣仿 砲炮 鎗枪 讐仇 獘弊 蘗蘖 絖纩 叡睿 隣邻 瘉愈 觔斤 捴总 揔总 摠总 畮亩 帬裙 怱匆 歘欻 辤辞 穨颓 蔆菱 蠭蜂 秏耗 勌倦 塡填 臝裸 廻回 昬昏 痺痹 蝱虻 藳稿 蹏蹄 臿锸
    嘑呼 脗吻 醻酬 鎋辖 箒帚 栢柏 嗁啼 讬托 祅妖 皜皓 矙瞰 凖准 籐藤 筩筒 髠髡 㒞俊 楡榆 巻卷 呑吞 䴵饼 臈腊 毘毗 蔕蒂 碪砧 牓榜 湌餐 翺翱 讁谪 謩谟 繙翻 瓌瑰 櫂棹 羗羌 趂趁 觧解 甞尝 旛幡 粃秕 虵蛇 弻弼
    塼砖 禩祀 陁陀 嵓岩 瑉珉 醎咸 斾旆 躱躲 垅垄 罏垆 饍膳 搨拓 閧哄 紏纠 韮韭 覰觑 朶朵 耈耇 恊协 聦聪 鞵鞋 挍校 襍杂 毇毁 堿碱 阯址 撚捻 沲沱 謌歌 攅攒 亰京 氊毡 蹹踏 僣僭 拏拿 餝饰 犂犁 騈骈 戹厄 阨厄
    絏绁 葅菹 秪祇 眘慎 淛浙 懐怀 袵衽 阬坑 藂丛 剉锉 俛俯 埊地 闚窥 桮杯 噉啖 恡吝 䇿策 絙縆 絚縆 羃幂 辴冁 滖洵 欝郁 駡骂 囬回 甯宁 寗宁 麽么 餚肴 艶艳 豔艳 窻窗 牎窗 綉绣 衹祇 疋匹 嚐尝 褭袅 嫋袅 蘂蕊
    蕋蕊 燻熏 薫薰 荘庄 庻庶 髥髯 裠裙 竝并 並并 羮羹 朞期 塟葬 鍳鉴 鑑鉴 脩修 遶绕 迯逃 遡溯 泝溯 煑煮 氷冰 冺泯 決决 凢凡 凴凭 憑凭 蠒茧 鷄鸡 雞鸡 虗虚 吳吴 頋顾 顔颜 強强 產产 擕携 㩦携 攜携 綫线 線线
    閒闲
'''.split()}

# 沈 is 沉, to sink, wherever it is not a name.
STILL = re.compile('(?<=[自气飞鱼陆深浮积不则壅])沈|沈(?=[空潜于汨渊谄璧阴羽舟居秋昧柔冥夕久江洿机屯者浮])')

# Where 著 is a word of its own; elsewhere in the novels and diaries it is the particle 着.
ZHU = {'hong-lou': '著书立说', 'lao-can': '著录|著名的', 'fu-sheng': '土著|著名', 'tao-an': '昭著|著作|土著|名益著', 'chuan-xi-lu': '著述|著名|论著|表著|行不著|所谓著|行著习|所著'}


# The characters of the national table (通用规范汉字表) that lie beyond the first plane of Unicode.
RARE = set('𠅤𠙶𠳐𡎚𡐓𣗋𣲗𣲘𣸣𤧛𤩽𤫉𥔲𥕢𥖨𥻗𦈡𦒍𦙶𦝼𦭜𦰡𧿹𨐈𨙸𨚕𨟠𨭉𨱇𨱏𨱑𨱔𨺙𩽾𩾃𩾌𪟝𪣻𪤗𪨰𪨶𪩘𪾢𫄧𫄨𫄷𫄸𫇭𫌀𫍣𫍯𫍲𫍽𫐄𫐐𫐓𫑡𫓧𫓯𫓶𫓹𫔍𫔎𫔶𫖮𫖯𫖳𫗧𫗴𫘜𫘝𫘦𫘧𫘨𫘪𫘬𫚕𫚖𫚭𫛭𫞩𫟅𫟦𫟹𫟼𫠆𫠊𫠜𫢸𫫇𫭟𫭢𫭼𫮃𫰛𫵷𫶇𫷷𫸩𬀩𬀪𬂩𬃊𬇕𬇙𬇹𬉼𬊈𬊤𬌗𬍛𬍡𬍤𬒈𬒔𬒗𬕂𬘓𬘘𬘡𬘩𬘫𬘬𬘭𬘯𬙂𬙊𬙋𬜬𬜯𬞟𬟁𬟽𬣙𬣞𬣡𬣳𬤇𬤊𬤝𬨂𬨎𬩽𬪩𬬩𬬭𬬮𬬱𬬸𬬹𬬻𬬿𬭁𬭊𬭎𬭚𬭛𬭤𬭩𬭬𬭯𬭳𬭶𬭸𬭼𬮱𬮿𬯀𬯎𬱖𬱟𬳵𬳶𬳽𬳿𬴂𬴃𬴊𬶋𬶍𬶏𬶐𬶟𬶠𬶨𬶭𬶮𬷕𬸘𬸚𬸣𬸦𬸪𬹼𬺈𬺓')


def simple(lines, book, convert, back):
    """`convert` makes simplified characters, `back` traditional ones."""
    rare = {}

    def common(c):
        # Simplified by rule only, and missing from most fonts: rather the form that everybody has.
        if ord(c) > 0xFFFF and c not in RARE:
            rare.setdefault(c, back(c) if len(back(c)) == 1 and ord(back(c)) < 0x10000 else c)
            return rare[c]
        return c

    out = []
    for l in lines:
        for a, b in REPAIRS.get(book, []):
            l = l.replace(a, b)
        mark = re.match(r'(#+|>|@) ', l)
        head, body = (mark[0], l[mark.end():]) if mark else ('', l)
        # 乾 the sign, not 乾 dry.
        if book == 'yi-jing' or '《乾》' in body:
            body = re.sub('(?<!噬)乾', '\ue000', body)
        body = body.translate(PUNCTUATION).replace('—', '——')
        body = re.sub('(《[^《》，]*)。(?=[^《》]+》)', r'\1·', body)
        # Words that some editions leave out stand in brackets.
        if book in ('zhuang-zi', 'dao-de-jing', 'lun-yu', 'chuan-xi-lu'):
            body = re.sub('[（）]', '', body)
        body = re.sub('—{2,}', '——', body).replace(':', '：')
        body = re.sub('[，；、]*([。？！；])[。，；]*', r'\1', body) if '。' in body else body
        body = re.sub('([，、])[，、]+', r'\1', body).replace('。）', '）').lstrip('，。、')
        body = re.sub('(?<!…)…(?!…)', '……', body)
        body = ''.join(map(common, convert(body).replace('\ue000', '乾').translate(FORMS))).translate(FORMS)
        body = STILL.sub('沉', body.replace('沈沈', '沉沉'))
        if book not in ('shi-jing', 'zhong-yong', 'chuan-xi-lu'):
            body = body.replace('於穆', '于穆')
        body = quotes(body, book)
        out.append(head + (re.sub(f'({ZHU[book]})|著', lambda m: m[1] or '着', body) if book in ZHU else body))
    if book == 'shi-jing':
        out = correct(out)
    return [l for l in out if l.strip(' >')]


def quotes(line, book):
    """Marks typed the wrong way round, and single ones where double ones come first."""
    if book == 'zhan-guo-ce' and re.match('[^“”‘’]*‘', line):
        line = line.translate(str.maketrans('“”‘’', '‘’“”'))
    if book not in ('hong-lou', 'huai-nan-zi'):
        return line
    for a, b in '“”', '‘’':
        at = [i for i, c in enumerate(line) if c in a + b]
        l, is_open = list(line), False
        for n, i in enumerate(at):
            after = l[at[n + 1]] if n + 1 < len(at) else ''
            if l[i] == b and not is_open and after == b and (l[i - 1] not in '。！？…' or l[i + 1] not in '，。' and a == '‘'):
                l[i] = a
            elif l[i] == a and is_open and after != b and l[i - 1] in '。！？…，':
                l[i] = b
            is_open = l[i] == a
        line = ''.join(l)
    return line


def correct(lines):
    slips = {}
    for row in open(__file__.replace('chinese.py', 'shi-jing.tsv'), encoding='utf-8'):
        if row[0] != '#':
            n, wrong, right = row.rstrip('\n').split('\t')
            slips.setdefault(int(n), []).append((wrong, right))
    n = 0
    for i, l in enumerate(lines):
        n += l.startswith('## ')
        for wrong, right in slips.get(n, []) if l.startswith('> ') else []:
            lines[i] = lines[i].replace(wrong, right)
    return [re.sub(r'^> \|+|\|+(?=\||$)', lambda m: '> ' if m[0][0] == '>' else '', l) for l in lines]
