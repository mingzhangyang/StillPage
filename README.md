# StillPage · 静页

> A little world between pages.  
> 书页之间，自有一方天地。

StillPage is a quiet place to land: an open book on a library desk, with a real page you can read. It is not an e-reader. There is no page turning, progress tracking or library to manage.

StillPage 是一方安静的空间：图书馆的书桌上摊开着一本书，书页上是真实可读的文字。它不是阅读器，不翻页、不记录进度，也不需要管理藏书。

## Run / 运行

```sh
npm install
npm run dev      # development server
npm run build    # type-check and build to dist/
```

A different passage is shown each day. Open a specific one with `?p=<id>`: `xue-er`, `walden`, `wei-zheng` or `pride-and-prejudice`.

每天展示一段不同的内容，也可以用 `?p=<id>` 指定。

## Content / 内容

Passages live in [`src/passages.ts`](src/passages.ts). They are public-domain texts taken from Project Gutenberg, with the source of each recorded alongside it. The Chinese passages were converted to simplified characters. Page numbers are decorative.

## Status / 状态

| Step | Scope | |
| --- | --- | --- |
| 1 | Library scene and open book | Done, with placeholder artwork drawn in CSS and SVG |
| 2 | Final artwork | Planned |
| 3 | Seaside scene, time of day | Planned |
| 4 | Chrome new tab extension | Planned |

Design document / 设计文档：[docs/DESIGN.md](docs/DESIGN.md).
