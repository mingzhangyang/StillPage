# The texts of the library / 馆内藏书的文本

`public/books/` holds the full text of every book that can be opened, and `src/lengths.ts` how long each part is. Both are made here:

`public/books/` 里是每本书的全文，`src/lengths.ts` 记录各部分的长度，都由这里生成：

```sh
pip install opencc
python3 scripts/books/build.py            # every book / 全部
python3 scripts/books/build.py sun-zi     # one or several / 指定几本
```

The first run fetches the sources into `scripts/books/.cache/`; delete that folder to fetch them again.

第一次运行会把原文下载到 `scripts/books/.cache/`，删掉它就会重新下载。

| File | |
| --- | --- |
| `build.py` | Fetches the sources, cuts the books into parts of up to 64 KB and writes them / 下载原文，切成不超过 64 KB 的部分 |
| `wiki.py` | Wikitext to plain lines / 维基文本转为纯文本 |
| `chinese.py` | The Chinese books: which pages, in which order, and what is corrected / 中文书的页面、次序与更正 |
| `english.py` | The English books / 英文书 |
| `shi-jing.tsv` | Corrections for 诗经 / 《诗经》的更正 |

Sources and what was changed in them are listed in [`public/books/README.txt`](../../public/books/README.txt), which is shipped with the texts.

出处和改动列在 [`public/books/README.txt`](../../public/books/README.txt)，随文本一起发布。

## Lines / 行的格式

| Starts with | |
| --- | --- |
| `# ` | Chapter / 章回、篇、卷 |
| `#~ ` | The same chapter, continued from the part before; not printed as a heading / 上一部分未完的同一章 |
| `## ` | Section: a poem, a story, an essay / 节：一首诗、一则故事 |
| `@ ` | Author or source, below a heading / 标题下的作者或出处 |
| `> ` | A stanza; its verses are kept apart by a bar / 一节诗，诗句以竖线分开 |
| anything else | A paragraph; `_…_` is italic in English / 一个段落，英文以下划线标斜体 |

To add a book, add it to `BOOKS` in `chinese.py` or `english.py` and to `src/library.ts`, then run the build and `npm test`.

加一本书：在 `chinese.py` 或 `english.py` 的 `BOOKS` 与 `src/library.ts` 里各加一项，生成后运行 `npm test`。
