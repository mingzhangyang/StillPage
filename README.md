# StillPage · 静页

> A little world between pages.  
> 书页之间，自有一方天地。

StillPage is a quiet place to land: you are sitting at a library desk with a book in front of you, open at any one of its pages. Look down to read it, or get up, walk between the bookcases and bring another one back. Or go to the beach: the same book leans before you on a lounger under a parasol, with the sea beyond the top of the page. Or to a cabin in the woods: read on its porch, at a table under the eaves, over a cup of tea, and get up for a walk among the trees. Or to a summit above a sea of clouds: read at a table of rock near the brink, with snow on the mountains beyond. Books you have read in WeRead can stand there too, and your highlights and thoughts lie on the desk in a notebook. Turn its leaves and read on for as long as you like. It is not an e-reader, though: nothing keeps track of how far you got.

StillPage 是一方安静的空间：你坐在图书馆的书桌前，低头是一本随手翻开的书；也可以起身走进书架之间，取一本带回桌上。或者去海边：同一本书斜靠在沙滩椅上，头上是遮阳伞，书页上沿之外就是海。或者去林中小屋：坐在檐下的木桌边喝茶看书，起身就能走进林子。或者去山顶：在崖边的石桌上看书，脚下是云海，远处是雪山。你在微信读书里读过的书也能放上书架，划线和想法抄在桌上的一本笔记本里。书可以一页页翻下去，想看多久都行；但它不是阅读器，不记录进度。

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

## Website on Cloudflare / 发布到 Cloudflare

The website is the same page, served as static files by a Cloudflare Worker without any code of its own; [`wrangler.jsonc`](wrangler.jsonc) says how, and puts it at [page.orangely.xyz](https://page.orangely.xyz); publishing your own copy, change or remove `routes` there. To publish it whenever `main` changes, open Workers & Pages in the Cloudflare dashboard, choose Create application, then GitHub and this repository, name it `stillpage` as in that file, or the build fails, and set the build command to `npm run build` and the deploy command to `npx wrangler deploy`. To publish by hand, run `npx wrangler@4 login` once and then `npm run deploy`. What a reader brings in stays in their browser there too, apart from what the extension keeps.

网站就是同一个页面，由 Cloudflare Worker 作为静态文件提供，没有服务端代码，配置见 [`wrangler.jsonc`](wrangler.jsonc)，网址是 [page.orangely.xyz](https://page.orangely.xyz)；发布自己的副本时，请改掉或删去其中的 `routes`。想在 `main` 更新时自动发布：在 Cloudflare 控制台打开 Workers & Pages，依次选 Create application、GitHub 和这个仓库，名称填 `stillpage`（要与配置文件一致，否则构建失败），构建命令填 `npm run build`，部署命令填 `npx wrangler deploy`。想手动发布：先运行一次 `npx wrangler@4 login`，之后运行 `npm run deploy`。放进网站的书同样只保存在浏览器里，与扩展里的互不相通。

## Moving about / 走动

| | |
| --- | --- |
| Drag / 拖动 | Look around / 环顾四周 |
| Scroll / 滚轮 | Raise or lower your head / 抬头低头 |
| Click the floor, WASD / 点击地面、WASD | Walk there / 走过去 |
| Arrow keys / 方向键 | Look around; walk and turn once you are up / 坐着时环顾，起身后走动和转身 |
| Click a lower outer corner of the open book, or PageDown, PageUp / 点书页外侧的下角，或按 PageDown、PageUp | Turn a leaf, on or back / 往后、往前翻页 |
| Click a book with a red ribbon / 点击垂着红丝带的书 | Take it down, then bring it to the desk or put it back / 取下来，再带回桌上或放回书架 |
| Click a closed book on the desk / 点击桌上合着的书 | Open that one / 换这本来读 |
| Tab, then ← →, Enter / Tab，再按 ← →、回车 | With your head up: find the book in front of you, go on to others, take it / 抬头后：选中眼前的书、换一本、取下来 |
| Click the desk lamp, or L / 点击台灯，或按 L | Switch it on or off / 开灯、关灯 |
| Click the clock on the desk / 点击桌上的座钟 | Light and sound / 光线与声音 |
| M | Sound on or off / 开关声音 |
| Esc | Put the book back, return to the desk, bend over the book / 放回手里的书、回到书桌、低头看书 |
| Drag across the text with a mouse / 用鼠标划过正文 | Select it / 选中文字 |
| “去海边”, “去林中小屋”, “去山顶云海” and “回图书馆”, with your head up / 抬头后点“去海边”“去林中小屋”“去山顶云海”“回图书馆” | Change places; the book stays open at the same page / 换个地方，书还翻在同一页 |
| In the woods: click the cup, or T; click the pot / 在林中：点茶杯或按 T；点茶壶 | Drink some tea; pour some more / 喝口茶；续茶 |
| On the summit: click the bell, or B / 在山顶：点铜钟，或按 B | Go over to it and strike it / 走过去敲一声 |

A different book lies open each day, in the language of the interface unless you ask for both, and every time you come it is open at another page. Read on from there, or turn back: every leaf goes on where the last one ended, to the word, from the first page of the book to its last. While you stay, each book on the desk remains open where you left it. Three to five fit on the desk; when it is full, the one opened longest ago goes back to its shelf. The desk stays as you left it until midnight.

每天翻开一本不同的书，默认与界面语言相同，每次打开都落在不同的一页。从那里可以一直往后翻，也可以往前翻，从第一页到最后一页，每一页都接着上一页的最后一个字。没离开之前，桌上每本书都停在你翻到的地方。桌上放三到五本，放满后最久没翻开的一本会回到书架。当天桌面保持你留下的样子，第二天重新开始。

## The beach / 海边

You lie on a lounger in a small bay, reading. Raise your head and there is the sea; click the sand to get up and walk there, along the water, through the shallows or up to the dunes. Your footprints stay until a wave takes them. The basket beside the lounger holds the other books, a few of them on top: click one, or the basket for any of them. Books you have opened lie on the little table. The lantern on the pole can be lit and put out like the desk lamp.

Somewhere on the wet sand lies a bottle with a message, a few lines from a book you do not have out. Read on, and that book lies open at that very page back on your lounger; or give it back to the sea, and in a while the waves bring another.

你躺在一个小海湾的沙滩椅上看书，抬头就是海。点击沙滩起身走过去：可以沿着水边走，踩进浅水，也可以走上沙丘。脚印会留在沙上，直到海浪把它抹平。椅边的书篮里装着其他书，最上面几本可以直接点，点书篮则随手摸出一本；翻开过的书放在小桌上。伞柱上的提灯和台灯一样可以开关。

湿沙上某处有一只漂流瓶，里面是某本书里的几句话。选“回去接着读”，那本书就在沙滩椅上翻开到那一页；放回海里，过一会儿海浪会再送来一只。

## The woods / 林中小屋

You sit on the porch of a log cabin, at an oak table under the eaves, with the woods before you, a bridge over the brook on the right, and a pot of tea and a lantern beside the book. Raise your head and look about; click the cup to drink from it, and the pot to fill it again. Click the path, or anything beyond, to get up and walk there: down the steps, over the bridge, along the brook to its little falls, back across the stepping stones, or on to the glade where the moss-grown log lies. The other books stand in the bookcase on the porch, beyond the door; the ones you have opened lie on the table.

Early in the morning mist lies between the trunks and the sun comes through it; in the evening the windows and the lantern under the eaves light up, and at night there are the moon and fireflies.

你坐在一座原木小屋的门廊上，橡木桌就摆在屋檐下，面前是林子，右边溪上有座木桥，书旁放着一壶茶和一盏马灯。抬头环顾四周；点茶杯喝一口，点茶壶续上。点小路或更远的地方就起身走过去：下台阶，过木桥，沿溪走到小瀑布，踩着石头回来，或者一直走到那片林间草地，那里横着一根长满青苔的倒木。其他书在门廊另一头、门那边的书架上，翻开过的放在桌上。

清晨树干之间有薄雾，阳光从中穿过；傍晚小屋的窗子和檐下的灯亮起来，夜里有月光和萤火虫。

## The summit / 山顶云海

You sit at a slab of granite on a terrace high above the clouds, an old pine on your left, and on your right a canvas tent and a bronze bell. Between the clouds one looks down into wooded valleys, ridges stand out of them like islands, and beyond rise the snow mountains. They are real ones: Gongga Shan (7556 m) and its neighbours, as they stand to the west of a height above the Yanzigou in Sichuan, worked out from a survey of the earth. Click the ground to get up and walk about: to the brink, where pillars of rock stand in the clouds, to the door of the tent, over to the bell, or down the steps at the back to a cairn with prayer flags. Strike the bell, and with sound on the mountains give it back. The books on your table have come up with you; for any other, go back to the library.

The sun rises behind you and lights the snow first; when it is low and at your back, look for your own shadow on the clouds, with rings of colour round it. In the evening it goes down beside the mountains. At night there are stars, a lantern alight in the tent, and the lights of villages under the clouds. The clouds drift all the time, and never lie the same way twice.

你坐在云层之上的一方山顶平台，面前是一张花岗岩石桌，左边一棵老松，右边搭着一顶露营帐篷，再过去是一口铜钟。云散开的地方看得见谷里的山林，几道山脊像岛一样露出来，再远就是雪山。山是真的：在四川隔着燕子沟看到的贡嘎山（7556 米）和它周围的群峰，由地形测量数据推算而来。点击地面起身走走：到崖边看立在云里的石柱，去帐篷门口看看，走到钟前，或者从背后的石阶下到挂着经幡的玛尼堆。开着声音敲一下钟，能听到群山的回声。桌上的几本书是随你带上来的，想换别的书就回图书馆拿。

太阳从你身后升起，先照亮对面的雪；太阳低、又在背后的时候，可以在云上找找自己的影子，它外面有一圈圈彩色的光，叫佛光。傍晚太阳落在雪山旁边。夜里有星空，帐篷里亮着一盏灯，云下是村镇的灯火。云一直在飘，每次来都不一样。

`?s=shore` opens the beach, `?s=woods` the woods, `?s=summit` the summit and `?s=hall` the library; otherwise it is the place you were in last. / 用 `?s=shore` 直接打开海边，`?s=woods` 打开林中小屋，`?s=summit` 打开山顶云海，`?s=hall` 打开图书馆；不指定时回到上次所在的地方。

## Light and sound / 光线与声音

Raise your head and choose “Light & sound”, or click the clock. The light in the hall follows the clock of your device, from the first sun through the windows on the right to the lamps at night, or stays at morning, day, dusk or night if you ask for one of them. At the beach the sun rises on the left of the sea and sets on its right; then come the afterglow, the moon and its path on the water, the stars and the beam of the lighthouse. In the woods it rises beyond the brook and sets among the trees on the left; on the summit it rises at your back and sets beside the mountains. No location is asked for.

抬头后点“光线与声音”，或点桌上的座钟。大厅里的光跟随设备时间变化：清晨阳光从右边的窗户照进来，傍晚从左边，夜里只剩灯光。也可以固定在清晨、白天、黄昏或夜晚。在海边，太阳从海面左侧升起、右侧落下，之后是余晖、月亮和水上的月光、星星与灯塔的光。在林中，太阳从溪流那边升起，落在左边的林子里；在山顶，太阳从身后升起，落在雪山旁边。不请求定位。

Rain, a fire, a clock and the sound of the books can be heard, each on its own or together; at the beach waves, wind, and gulls, or crickets at night. Each wave is heard when it breaks. In the woods there are the brook, birds, or crickets and an owl at night, and wind in the crowns; with the sound of the books on, the tea is heard as well. On the summit there are the wind, the pine, and chimes under the little roof over the bell; the bell belongs to the sound of the books. Every visit begins in silence: nothing is loaded or played until you switch sound on, and a tab out of sight is silent. Your choices are kept in this browser.

可以听细雨、炉火、钟摆和翻书声，单独或一起；海边是海浪、海风、海鸥，夜里换成虫鸣，每一声浪都和眼前破碎的那道浪同步；林中是溪流、鸟鸣（夜里换成虫鸣和猫头鹰）和树梢的风，开着翻书声时也能听到喝茶、倒茶；山顶是山风、松涛和檐角风铃，钟声也随翻书声开关。每次打开都从安静开始：开启之前不加载也不播放，页面不在眼前时自动停止。选择保存在当前浏览器。

## Language / 语言

The interface is in Chinese or English, whichever of the two comes first among the browser's languages, and English for everybody else. The other one can be chosen under “Light & sound”, and is remembered in this browser; `?lang=en` or `?lang=zh` asks for one by address. The books stay in the language they are in: the one that lies open each day, and the one a message in a bottle is from, are in the language of the interface. Switch on “Daily books in Chinese, too” for books in both; a desk you have changed today stays as it is until midnight. All thirty stand on the shelves either way. The name and description of the extension follow the language of Chrome itself.

界面有中文和英文两种：按浏览器的语言顺序，先出现哪个就用哪个，两个都没有则用英文。也可以在“光线与声音”里手动切换，选择保存在当前浏览器；`?lang=zh`、`?lang=en` 可以在地址里指定。书的内容不翻译：每天翻开的书和漂流瓶里的句子，默认只从与界面语言相同的书里选；打开“每日的书也选英文书”，两种都会选到，当天动过的桌面保持到午夜。书架上始终是全部三十本。扩展的名称和简介跟随 Chrome 自身的语言。

## A certain page / 指定一页

`?p=<id>` opens a specific book, for example `?p=tang-shi`, and `&page=<n>` a specific page of it, for example `?p=tang-shi&page=48`. The ids are in [`src/library.ts`](src/library.ts).

用 `?p=<id>` 可以指定一本书，再加 `&page=<n>` 可以指定页码，例如 `?p=tang-shi&page=48`。编号见 [`src/library.ts`](src/library.ts)。

## Your own books / 放入自己的书

Raise your head at the desk and choose “Add my books”. Paste, choose or drop in any of these, several books at a time:

坐在书桌前抬头，点“放入我的书”，粘贴、选择或拖入下面任何一种，可以一次放多本：

| | |
| --- | --- |
| Notes copied or exported from the WeRead app / 微信读书 App 里复制或导出的笔记 | text / 文本 |
| Markdown made by common WeRead export tools / 常见微信读书导出工具生成的 Markdown | `.md` |
| Saved answers of the WeRead agent gateway: highlights, thoughts, notebooks, shelf / 微信读书 Agent 接口返回并保存下来的划线、想法、笔记本、书架 | `.json` |
| A plain list of titles / 只有书名的清单 | `《书名》 作者` |

Up to 40 books stand on their own shelf, in the first bookcase on the right. If there are more, those with highlights go first, and none that is there with highlights makes room for a new one. An export holds no text of the books, so these do not open. What you marked is copied into a notebook that lies on the desk beside the other books: highlights in black, your thoughts in blue, under the title and the chapter they belong to. Every time it is opened it is at another place; take one of your books from the shelf to open it at that book. Everything stays in this browser: nothing is uploaded, and StillPage itself never contacts WeRead. Taking your books away again deletes what was kept.

最多 40 本，放在右手边第一排书架的“我的书”。放不下时，有划线的书优先；架上已有划线的书不会被新书挤掉。导出的数据里没有原文，所以这些书本身不能翻开；划线和想法抄在桌上的一本笔记本里，不占其他书的位置：上方是书名和章节，划线用黑墨，想法用蓝墨。每次翻开落在不同的地方；从书架取下自己的一本书，可以让笔记本翻到这本。内容只保存在当前浏览器，不会上传，StillPage 也不会连接微信读书。移走书时，保存的划线和想法会一并删除。

## Content / 内容

Thirty books can be opened, and every one of them is there in full:

馆内有三十本书可以翻开，每一本都是全文：

- 论语、易经、道德经、庄子、孟子、大学、中庸、诗经、孙子兵法、战国策、淮南子、传习录、世说新语、唐诗三百首、古文观止、东坡志林、陶庵梦忆、浮生六记、红楼梦、老残游记
- *Pride and Prejudice*, *Walden*, *Jane Eyre*, *Through the Looking-Glass*, *Moby-Dick*, *Great Expectations*, *The Odyssey*, *Meditations*, *Nature*, *On the Origin of Species*

The works are in the public domain. The texts come from Project Gutenberg and Chinese Wikisource (CC BY-SA 4.0); [`public/books/README.txt`](public/books/README.txt) names the source of each and what was changed, and [`scripts/books`](scripts/books/README.md) makes them. They take 13 MB, about 5 MB compressed, but only the part around the open page is loaded, some 30 KB. Page numbers follow the length of the text, not any printed edition; on small screens, where the type is larger, a book has more pages. The other spines carry titles of real works but do not open.

作品均已进入公有领域，文本来自 Project Gutenberg 和中文维基文库（CC BY-SA 4.0）。各书出处和改动见 [`public/books/README.txt`](public/books/README.txt)，由 [`scripts/books`](scripts/books/README.md) 生成。全部文本 13 MB，压缩后约 5 MB，打开时只加载所在的一小部分（约 30 KB）。页码按文字长度推算，与任何纸本无关；小屏上字号更大，页数也更多。其余书脊上是真实的书名，但不能翻开。

## Artwork / 素材

The armchairs, clock, vase, wood, floor, leather and window view in `public/room/` come from [Poly Haven](https://polyhaven.com) (CC0), reduced in size and colour-adjusted; `scripts/grain.py` makes the relief of the desk's grain. The hall, desk, bookcases, books, lamps and open book are built in code under `src/room/`.

The beach is built in code under `src/shore/`: the bay and its dunes, the sea with its breakers, surf and foam, the sky with its scattered light, sun, moon and stars, the lounger, parasol, table and hat, the palms and grass, the boat, the headlands, lighthouse and sails, the shells, birds and the bottle. The basket, lantern, tree trunk, rocks and large shell in `public/shore/objects.glb`, and the photographs the sand, wood and bark are made from, are from [Poly Haven](https://polyhaven.com) (CC0); `scripts/shore/` reduces them and makes the clouds and the foam.

The woods are built in code under `src/woods/`: every spruce, pine and birch with its boughs, the cabin log by log, bridge, brook, rocks, ferns, the table, chair, lantern and tea things. Needles, leaves, plants, ground, bark and stone in `public/woods/` are cut from photographs of [Poly Haven](https://polyhaven.com) (CC0); [`scripts/woods`](scripts/woods/README.md) says from which, and makes them.

The summit is built in code under `src/summit/`: the clouds, the sky, terrace, rocks and pine, tent, bell, table and lantern. The mountains in `public/summit/range*` are worked out by [`scripts/summit`](scripts/summit/README.md) from the heights the Space Shuttle measured in 2000 (SRTM, NASA and USGS, public domain); granite and turf are from [Poly Haven](https://polyhaven.com) (CC0).

`public/room/light*` holds the light of the hall, traced ahead of time, that of the lamps apart from that of the sky; `src/room/sky.ts` has the colours of each hour. After changing the hall or its lamps, make the same change in `scripts/light/bake.cpp` and run `sh scripts/light/bake.sh`; it needs g++ and Python with numpy and Pillow, and takes a few minutes.

The sounds in `public/sound/` are made from CC0 recordings on [OpenGameArt](https://opengameart.org) by Ylmir, PagDev, AntumDelug, bart, StarNinjas, Kenney, jasinski, Rango Mango, Bashar3A, Wolfgang_, Thimras, isaiah658 and syncopika, some with sounds made without a recording; [`public/sound/README.txt`](public/sound/README.txt) names each, and `scripts/sound.py`, `scripts/shore/sound.py`, `scripts/woods/sound.py` and `scripts/summit/sound.py` make them.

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
| 5 | Beach: read on a lounger, walk along the bay | Done |
| 6 | Cabin in the woods: tea and a book under the eaves, walk among the trees | Done |
| 7 | Summit above a sea of clouds: read at the brink, strike the bell | Done |

Design document / 设计文档：[docs/DESIGN.md](docs/DESIGN.md).
