# StillPage · 静页

> A little world between pages.  
> 书页之间，自有一方天地。

StillPage is a quiet place to land: you are sitting at a library desk with a book in front of you, open at any one of its pages. Look down to read it, or get up, walk between the bookcases and bring another one back. Books you have read in WeRead can stand there too, and your highlights and thoughts lie on the desk in a notebook. It is not an e-reader. There is no page turning and no progress tracking.

StillPage 是一方安静的空间：你坐在图书馆的书桌前，低头是一本随手翻开的书；也可以起身走进书架之间，取一本带回桌上。你在微信读书里读过的书也能放上书架，划线和想法抄在桌上的一本笔记本里。它不是阅读器，不翻页，也不记录进度。

## Run / 运行

```sh
npm install
npm run dev      # development server
npm run build    # type-check and build to dist/app
npm run build:extension   # the Chrome extension, to dist/extension
npm test         # types, module boundaries, both builds, unit tests
```

## Chrome new tab / Chrome 新标签页

Run `npm run build:extension`, open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/extension`. It works offline and asks for no permissions.

运行 `npm run build:extension`，打开 `chrome://extensions`，开启“开发者模式”，点“加载已解压的扩展程序”，选择 `dist/extension`。离线可用，不申请任何权限。

## Moving about / 走动

| | |
| --- | --- |
| Drag / 拖动 | Look around / 环顾四周 |
| Scroll / 滚轮 | Raise or lower your head / 抬头低头 |
| Click the floor, WASD / 点击地面、WASD | Walk there / 走过去 |
| Arrow keys / 方向键 | Look around; walk and turn once you are up / 坐着时环顾，起身后走动和转身 |
| Click a book with a red ribbon / 点击垂着红丝带的书 | Take it down, then bring it to the desk or put it back / 取下来，再带回桌上或放回书架 |
| Click a closed book on the desk / 点击桌上合着的书 | Open that one / 换这本来读 |
| Tab, then ← →, Enter / Tab，再按 ← →、回车 | With your head up: find the book in front of you, go on to others, take it / 抬头后：选中眼前的书、换一本、取下来 |
| Click the desk lamp, or L / 点击台灯，或按 L | Switch it on or off / 开灯、关灯 |
| Click the clock on the desk / 点击桌上的座钟 | Light and sound / 光线与声音 |
| M | Sound on or off / 开关声音 |
| Esc | Put the book back, return to the desk, bend over the book / 放回手里的书、回到书桌、低头看书 |
| Drag across the text with a mouse / 用鼠标划过正文 | Select it / 选中文字 |

A different book lies open each day, and every time you come it is open at another page. Three to five fit on the desk; when it is full, the one opened longest ago goes back to its shelf. The desk stays as you left it until midnight.

每天翻开一本不同的书，每次打开都落在不同的一页。桌上放三到五本，放满后最久没翻开的一本会回到书架。当天桌面保持你留下的样子，第二天重新开始。

## Light and sound / 光线与声音

Raise your head and choose “光线与声音”, or click the clock. The light in the hall follows the clock of your device, from the first sun through the windows on the right to the lamps at night, or stays at morning, day, dusk or night if you ask for one of them. No location is asked for.

抬头后点“光线与声音”，或点桌上的座钟。大厅里的光跟随设备时间变化：清晨阳光从右边的窗户照进来，傍晚从左边，夜里只剩灯光。也可以固定在清晨、白天、黄昏或夜晚。不请求定位。

Rain, a fire, a clock and the sound of the books can be heard, each on its own or together. Every visit begins in silence: nothing is loaded or played until you switch sound on, and a tab out of sight is silent. Your choices are kept in this browser.

可以听细雨、炉火、钟摆和翻书声，单独或一起。每次打开都从安静开始：开启之前不加载也不播放，页面不在眼前时自动停止。选择保存在当前浏览器。

## A certain page / 指定一页

`?p=<id>` opens a specific book, for example `?p=tang-shi`, and `&page=<n>` a specific page of it, for example `?p=tang-shi&page=48`. The ids are in [`src/library.ts`](src/library.ts).

用 `?p=<id>` 可以指定一本书，再加 `&page=<n>` 可以指定页码，例如 `?p=tang-shi&page=48`。编号见 [`src/library.ts`](src/library.ts)。

## Your own books / 放入自己的书

Raise your head at the desk and choose “放入我的书”. Paste, choose or drop in any of these, several books at a time:

坐在书桌前抬头，点“放入我的书”，粘贴、选择或拖入下面任何一种，可以一次放多本：

| | |
| --- | --- |
| Notes copied or exported from the WeRead app / 微信读书 App 里复制或导出的笔记 | text / 文本 |
| Markdown made by common WeRead export tools / 常见微信读书导出工具生成的 Markdown | `.md` |
| Saved answers of the WeRead agent gateway: highlights, thoughts, notebooks, shelf / 微信读书 Agent 接口返回并保存下来的划线、想法、笔记本、书架 | `.json` |
| A plain list of titles / 只有书名的清单 | `《书名》 作者` |

Up to 40 books stand on their own shelf, in the first bookcase on the right. An export holds no text of the books, so these do not open. What you marked is copied into a notebook that lies on the desk beside the other books: highlights in black, your thoughts in blue, under the title and the chapter they belong to. Every time it is opened it is at another place; take one of your books from the shelf to open it at that book. Everything stays in this browser: nothing is uploaded, and StillPage itself never contacts WeRead. Taking your books away again deletes what was kept.

最多 40 本，放在右手边第一排书架的“我的书”。导出的数据里没有原文，所以这些书本身不能翻开；划线和想法抄在桌上的一本笔记本里，不占其他书的位置：上方是书名和章节，划线用黑墨，想法用蓝墨。每次翻开落在不同的地方；从书架取下自己的一本书，可以让笔记本翻到这本。内容只保存在当前浏览器，不会上传，StillPage 也不会连接微信读书。移走书时，保存的划线和想法会一并删除。

## Content / 内容

Thirty books can be opened, and every one of them is there in full:

馆内有三十本书可以翻开，每一本都是全文：

- 论语、易经、道德经、庄子、孟子、大学、中庸、诗经、孙子兵法、战国策、淮南子、传习录、世说新语、唐诗三百首、古文观止、东坡志林、陶庵梦忆、浮生六记、红楼梦、老残游记
- *Pride and Prejudice*, *Walden*, *Jane Eyre*, *Through the Looking-Glass*, *Moby-Dick*, *Great Expectations*, *The Odyssey*, *Meditations*, *Nature*, *On the Origin of Species*

The works are in the public domain. The texts come from Project Gutenberg and Chinese Wikisource (CC BY-SA 4.0); [`public/books/README.txt`](public/books/README.txt) names the source of each and what was changed, and [`scripts/books`](scripts/books/README.md) makes them. They take 13 MB, about 5 MB compressed, but only the part around the open page is loaded, some 30 KB. Page numbers follow the length of the text, not any printed edition. The other spines carry titles of real works but do not open.

作品均已进入公有领域，文本来自 Project Gutenberg 和中文维基文库（CC BY-SA 4.0）。各书出处和改动见 [`public/books/README.txt`](public/books/README.txt)，由 [`scripts/books`](scripts/books/README.md) 生成。全部文本 13 MB，压缩后约 5 MB，打开时只加载所在的一小部分（约 30 KB）。页码按文字长度推算，与任何纸本无关。其余书脊上是真实的书名，但不能翻开。

## Artwork / 素材

The armchairs, clock, vase, wood, floor, leather and window view in `public/room/` come from [Poly Haven](https://polyhaven.com) (CC0), reduced in size and colour-adjusted; `scripts/grain.py` makes the relief of the desk's grain. The hall, desk, bookcases, books, lamps and open book are built in code under `src/room/`.

`public/room/light*` holds the light of the hall, traced ahead of time, that of the lamps apart from that of the sky; `src/room/sky.ts` has the colours of each hour. After changing the hall or its lamps, make the same change in `scripts/light/bake.cpp` and run `sh scripts/light/bake.sh`; it needs g++ and Python with numpy and Pillow, and takes a few minutes.

The sounds in `public/sound/` are made from CC0 recordings on [OpenGameArt](https://opengameart.org) by Ylmir, PagDev, AntumDelug, bart, StarNinjas and Kenney; [`public/sound/README.txt`](public/sound/README.txt) names each, and `scripts/sound.py` makes them.

## Design atelier / 设计实验台

An internal specimen of palettes, type and the brand mark, separate from the product. Run it with `npm run dev:atelier`.

内部使用的配色、字体与标志样本，与产品分开。

- [Visual language / 视觉语言](docs/VISUAL_LANGUAGE.md)
- [Architecture / 模块化基础](docs/ARCHITECTURE.md)

## Status / 状态

| Step | Scope | |
| --- | --- | --- |
| 1 | Library with an open book: look around, walk, take books to the desk | Done |
| 2 | Chrome new tab extension | Done; not in the Chrome Web Store yet |
| 3 | Books and highlights of your own, from WeRead | Done |
| 4 | Time of day, desk lamp, sounds | Done |
| 5 | Seaside scene | Planned |

Design document / 设计文档：[docs/DESIGN.md](docs/DESIGN.md).
