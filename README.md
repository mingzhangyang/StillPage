# StillPage · 静页

> A little world between pages.  
> 书页之间，自有一方天地。

StillPage is an immersive reading space for the web and Chrome new tabs. Open a tab, return to your own quiet world, and continue reading a book that feels physical.

StillPage 是一个沉浸式阅读空间。每次打开新标签页，便回到熟悉的图书馆或海边，继续翻阅上一次读到的那本书。

## Experience / 核心体验

- **Library / 图书馆** — warm wood, bookshelves, a reading lamp and quiet atmosphere.
- **Seaside / 沙滩** — soft daylight, ocean waves and a peaceful reading spot.
- **Living book / 实体书** — readable, selectable text, paper texture, realistic page turns and persistent reading position.
- **Immersive & focus views / 沉浸与专注视角** — responsive reading with minimal interface chrome.
- **Local-first / 本地优先** — no account required; offline-friendly reading and private personal books.
- **Web + Chrome New Tab** — a shared reader and scene engine, with separate platform builds.

## Design & development

### Pre-R1 foundations

- [视觉语言与美术规范 / Visual language](docs/VISUAL_LANGUAGE.md)
- [模块化基础 / Architecture](docs/ARCHITECTURE.md)
- Design Atelier: `npm ci && npm run dev` (Node 22). Preview Library / Seaside, day / night, typography and palette; this is an internal style specimen, not the reader.
- `npm test`: strict TypeScript, dependency boundaries, Web and extension builds, foundation tests.


The initial [product and technical design specification](docs/DESIGN.md) describes the visual direction, two launch scenes, book rendering and pagination, accessibility, local storage, Chrome extension, security, performance targets and acceptance criteria.

完整中文设计文档：[docs/DESIGN.md](docs/DESIGN.md)。

| Milestone | Scope |
| --- | --- |
| R1 | Library scene, static physical book and responsive reading |
| R2 | Pagination, page turns and reading-position persistence |
| R3 | Seaside scene, lighting, ambience and sound |
| R4 | Personal library, licensed books and imports |
| R5 | Chrome new tab extension, offline and performance |
| R6 | Notes, excerpts and reading postcards |
| R7 | Additional scenes and optional sync |

**Status:** Pre-R1 foundations. The design atelier and shared modular scaffold are implemented; final artwork, actual reader, distributable books and production extension are not yet implemented. Technical choices and performance budgets will be validated in R1–R5.

Design baseline: 2026-12-14.
