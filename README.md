# StillPage · 静页

> A little world between pages.  
> 书页之间，自有一方天地。

StillPage is a quiet place to land: you are sitting at a library desk with an open book in front of you. Look down to read it, look up at the bookcases across the room, look around. It is not an e-reader. There is no page turning, progress tracking or library to manage.

StillPage 是一方安静的空间：你坐在图书馆的书桌前，低头是一本摊开的书，抬头是不远处的书架，也可以左右环顾。它不是阅读器，不翻页、不记录进度，也不需要管理藏书。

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

## Looking around / 环顾

| | |
| --- | --- |
| Drag, arrow keys / 拖动、方向键 | Look around / 环顾四周 |
| Scroll / 滚轮 | Raise or lower your head / 抬头低头 |
| Esc, double-click off the text / Esc、双击空白处 | Back to the book / 回到书上 |
| Drag across the text with a mouse / 用鼠标划过正文 | Select it / 选中文字 |

A different passage is shown each day. Open a specific one with `?p=<id>`: `xue-er`, `walden`, `wei-zheng` or `pride-and-prejudice`.

每天展示一段不同的内容，也可以用 `?p=<id>` 指定。

## Content / 内容

Passages live in [`src/passages.ts`](src/passages.ts). They are public-domain texts taken from Project Gutenberg, with the source of each recorded alongside it. The Chinese passages were converted to simplified characters. Page numbers are decorative.

## Artwork / 素材

The books, armchair, tea cup, clock, spectacles, vase, painting, wood, floor, leather and window view in `public/room/` come from [Poly Haven](https://polyhaven.com) (CC0), reduced in size and colour-adjusted. The room, desk, bookcases, lamp and open book are built in code under `src/room/`.

`public/room/light.bin` holds the light reflected around the room. After changing the room or its lamps, run `npm run dev`, open `/?bake` and replace the file with the download.

## Design atelier / 设计实验台

An internal specimen of palettes, type and the brand mark, separate from the product. Run it with `npm run dev:atelier`.

内部使用的配色、字体与标志样本，与产品分开。

- [Visual language / 视觉语言](docs/VISUAL_LANGUAGE.md)
- [Architecture / 模块化基础](docs/ARCHITECTURE.md)

## Status / 状态

| Step | Scope | |
| --- | --- | --- |
| 1 | Library you can look around, with an open book | Done |
| 2 | Chrome new tab extension | Done; not in the Chrome Web Store yet |
| 3 | Seaside scene, time of day | Planned |

Design document / 设计文档：[docs/DESIGN.md](docs/DESIGN.md).
