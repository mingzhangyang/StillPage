# StillPage · 静页

> A little world between pages.  
> 书页之间，自有一方天地。

StillPage is a quiet place to land: you are sitting at a library desk with an open book in front of you. Look down to read it, or get up, walk between the bookcases and bring another one back. Books you have read in WeRead can stand there too, open at your own highlights. It is not an e-reader. There is no page turning and no progress tracking.

StillPage 是一方安静的空间：你坐在图书馆的书桌前，低头是一本摊开的书；也可以起身走进书架之间，取一本带回桌上。你在微信读书里读过的书也能放上书架，翻开就是自己的划线和想法。它不是阅读器，不翻页，也不记录进度。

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
| Esc | Put the book back, return to the desk, bend over the book / 放回手里的书、回到书桌、低头看书 |
| Drag across the text with a mouse / 用鼠标划过正文 | Select it / 选中文字 |

A different book lies open each day. Three to five fit on the desk; when it is full, the one opened longest ago goes back to its shelf. The desk stays as you left it until midnight. Taking a book from a shelf needs a mouse or a touch screen for now.

每天翻开一本不同的书。桌上放三到五本，放满后最久没翻开的一本会回到书架。当天桌面保持你留下的样子，第二天重新开始。目前从书架取书需要用鼠标或触屏。

`?p=<id>` opens a specific passage, for example `?p=chuan-xi-lu`. The ids are in [`src/passages.ts`](src/passages.ts).

用 `?p=<id>` 可以指定一段，编号见 [`src/passages.ts`](src/passages.ts)。

## Your own books / 放入自己的书

Raise your head at the desk and choose “放入我的书”. Paste, choose or drop in any of these, several books at a time:

坐在书桌前抬头，点“放入我的书”，粘贴、选择或拖入下面任何一种，可以一次放多本：

| | |
| --- | --- |
| Notes copied or exported from the WeRead app / 微信读书 App 里复制或导出的笔记 | text / 文本 |
| Markdown made by common WeRead export tools / 常见微信读书导出工具生成的 Markdown | `.md` |
| Saved answers of the WeRead agent gateway: highlights, thoughts, notebooks, shelf / 微信读书 Agent 接口返回并保存下来的划线、想法、笔记本、书架 | `.json` |
| A plain list of titles / 只有书名的清单 | `《书名》 作者` |

Up to 40 books stand on their own shelf, in the first bookcase on the right. Everything stays in this browser: nothing is uploaded, and StillPage itself never contacts WeRead. Taking your books away again deletes what was kept.

最多 40 本，放在右手边第一排书架的“我的书”。内容只保存在当前浏览器，不会上传，StillPage 也不会连接微信读书。移走书时，保存的划线和想法会一并删除。

## Content / 内容

The library's 27 books that can be opened live in [`src/passages.ts`](src/passages.ts): public-domain texts from Project Gutenberg and Chinese Wikisource, with the source of each recorded alongside it. Chinese passages were converted to simplified characters where needed. Page numbers are decorative. The other spines carry titles of real works but do not open.

馆内可以翻开的 27 本书都是公版文本，来自 Project Gutenberg 和中文维基文库，出处记录在各段旁边。其余书脊上是真实的书名，但不能翻开。

## Artwork / 素材

The armchairs, clock, vase, wood, floor, leather and window view in `public/room/` come from [Poly Haven](https://polyhaven.com) (CC0), reduced in size and colour-adjusted. The hall, desk, bookcases, books, lamps and open book are built in code under `src/room/`.

`public/room/light*` holds the light of the hall, traced ahead of time. After changing the hall or its lamps, make the same change in `scripts/light/bake.cpp` and run `sh scripts/light/bake.sh`; it needs g++ and Python with numpy and Pillow, and takes a few minutes.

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
| 4 | Seaside scene, time of day | Planned |

Design document / 设计文档：[docs/DESIGN.md](docs/DESIGN.md).
