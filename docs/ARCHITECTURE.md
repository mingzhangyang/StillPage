# StillPage · Modular Foundation 01

> **更新（2026-12-24）：** 图书馆的模块如下，依赖方向由 `scripts/check-boundaries.mjs` 强制。
>
> | 模块 | 职责 | 可依赖 |
> | --- | --- | --- |
> | `main.ts` | 组合根：把书、版面、面板和 3D 房间接起来 | 除 `notebooks` 外的全部 |
> | `i18n.ts` | 界面语言（中文或英文）：决定用哪种、记住选择，以及 `index.html` 里的文字。其余文字两种语言写在用它的地方，用 `tr` 取。书的内容不翻译 | 无 |
> | `files.ts` | 各处的贴图、模型和光照文件在哪里：网站上的名字带内容哈希，别处与 `public/` 里相同 | 无 |
> | `library.ts` | 馆内藏书的目录与出处 | 无 |
> | `lengths.ts` | 各书每一部分的长度，由 `scripts/books/build.py` 生成 | 无 |
> | `places.ts` | 随手翻开：由页码找到所在部分，加载，并从标题、段落、诗节或句子开始；也从任意一个字起接着往下取 | library, lengths |
> | `notebooks.ts` | 解析微信读书的各种导出，纯函数 | 无 |
> | `desk.ts` | 每日一书（默认与界面语言相同，可选两种语言）、桌面上的书和笔记本、自己的书及其本地存储 | i18n, library, notebooks |
> | `page.ts` | 排一个对开页，书页或笔记本；同一份版面既画到书页上，也铺成可选择的文字 | library, notebooks, places（均为类型） |
> | `turn.ts` | 前后翻页：后一页从放不下的第一个字开始，前一页恰好在这里结束 | page, places |
> | `panel.ts` | “放入我的书”面板 | desk, i18n, notebooks |
> | `ambience.ts` | 所在的地方，时段、灯和各处声音的偏好，及其本地存储 | 无 |
> | `mood.ts` | “光线与声音”面板 | ambience, i18n |
> | `sound.ts` | 循环声、翻书声、逐个海浪与鸟鸣的加载、播放和停止 | ambience（仅类型） |
> | `room/` | `index.ts` 是各处共用的外壳：镜头、行走、取书、正文投影、灯光过渡；`hall.ts` 是图书馆，`leaf.ts` 是正在翻的那张纸，`ink.ts` 是印在纸上的字。不知道书的内容，只通过 `Host` 接口向外要。另有几处地方共用的工具：`shapes`（逐点成形）、`joiner`（木作）、`turnery`（车削和弯管）、`stone`、`growth`（枝叶贴图的位置）、`chance`（可重复的随机与噪声）、`ways`（寻路）、`atmosphere`（大气散射）、`sheet`（逐点计算的图）、`picture`（HDR 成像：雾、光晕、色调、边缘平滑）、`warm`（开场时在后台备好着色器）、`fills`（视野里是不是只有桌面） | files、i18n；three |
> | `shore/` | 沙滩。`index.ts` 与 `room/hall.ts` 一样实现 `room/place.ts` 的 `Place`：外壳要什么，它就给什么 | files、i18n、room；three |
> | `woods/` | 林中小屋，同样实现 `Place`。`land.ts` 决定每样东西在哪里，不依赖 three；其余各管一样：`trees`、`verdure`、`stones`、`timber`、`cabin`、`water`、`table`、`life`，`air.ts` 是它们共用的光，`veil.ts` 是交给 `room/picture.ts` 的雾 | files、i18n、room；three |
> | `summit/` | 山顶云海，同样实现 `Place`。`land.ts` 决定地形、每样东西的位置和哪里能站人，不依赖 three；`hours`、`sky` 管日月与天光，`range` 是远山，`clouds` 是云海和云下的山谷（`wool` 为它备好噪声），`matter` 是材质，`ground`、`pine`、`bell`（钟和风铃）、`tent`、`table`、`life` 各管一样 | files、i18n、room；three |
>
> **加一个地方** 就是再写一个 `Place`：书放在哪里（`rest`）、人能走到哪里（`Grounds`）、按钮上的话（`words`，中英文各一份），以及搭建场景的 `build`（返回 `Stage`）。外壳和 `main.ts` 之外不需要知道更多。
>
> 沙滩的海岸线、地面高度和浪的到达时间在 `src/shore/coast.ts` 里各写了两遍：一遍 TypeScript，一遍 GLSL（`COAST`），修改时要同步。大气散射、海面和沙都在各自的着色器里实时计算，没有预先烘焙的光照。
>
> 林中的地形只在 `src/woods/land.ts` 里算一次，开场时由 `ground.ts` 的 `survey` 写成一张图（高度、离路和离水的距离），着色器都查这张图。画面先画进自己的 HDR 目标，再由 `room/picture.ts` 合成一张全屏图交给外壳（山顶也是这样），所以 `Stage.scene` 只是那张图；远树的图样在开场时现画，不在 `public/` 里。东西自己能做的事（喝茶、倒茶）写在 `Thing.use` 里，外壳只负责点中它、放出声音；如果它还有 `stand`（该站在哪里），外壳会先走过去，山顶的钟就是这样。
>
> 山顶的远山是预先算好的：`scripts/summit/range.py` 从真实地形求出每个方向上看到的坡向、距离、雪线，以及一天里何时见到太阳，着色器按时段上色。太阳走的路在 `src/summit/hours.ts` 和 `scripts/summit/range.cpp` 各有一份，修改时要同步并重算。云海先画成以读者为中心、越远越粗的几张图（云顶高度、受光、谷底地形），再沿视线逐步走进云里。云的疏密在 `clouds.ts` 的 `topAt` 里：`cover` 的两个阈值越高，空隙越多。云有多透，看 `veil` 里的 `body`：越小越薄，越能看见云后的山谷。
>
> 林中和山顶，低头看书时视野完全落在桌面内，桌子以外的东西就不画，山顶也不更新云图；每一帧都用 `room/fills.ts` 重新判断，头一抬就全部画出。桌面能遮住多大一块，由两处 `table.ts` 里的 `BOARD` 给出，改桌子的形状时它会跟着变。新加的东西如果会出现在眼睛和桌面之间，不要放进 `index.ts` 的 `beyond`。场景里每多一盏灯，所有材质的每个像素都要多算一次，所以山顶帐篷里的灯不是真正的光源，只在帐篷自己的材质里计算（`matter.ts` 的 `underCanvas`）。
>
> 书页上的字不能走普通贴图的采样：mipmap 加线性插值会把小字的笔画抹到两个像素宽。`room/ink.ts` 对屏幕上每个点所盖住的那一小块取平均，和浏览器画字的方式一样；`room/index.ts` 的 `sharpness` 让贴图的点数约为屏幕的两倍。低头看书而画面静止时，总是按屏幕的原生分辨率画（最多两倍），机器再慢也不降，只是画得少一些；降分辨率只用在走动、翻页和抬头的时候。
>
> 着色器在幕布拉开之前由 `Stage.prepare` 一起备好。three.js 的 `compileAsync` 不包括阴影用的材质，也不知道后期处理和预先画好的图，这些要另外交给 `room/warm.ts`；漏掉的会在第一次用到时才编译，画面会顿一下。
>
> 书的全文在 `public/books/`，行的格式见 [`scripts/books/README.md`](../scripts/books/README.md)。`tests/library.test.mjs` 覆盖除 `panel.ts`、`mood.ts`、`sound.ts`、`room/`、`shore/`、`woods/` 与 `summit/` 以外的部分；`room/` 中只测各时段的光（`room/sky.ts`）和太阳照到哪里，`shore/` 中测海岸、浪、日月位置和行走，`woods/` 中测日月、树的位置和行走，`summit/` 中测日月、时段的连续、行走，不会走出崖沿，以及帐篷的位置。大厅的尺寸在 `src/room/light.ts` 与 `scripts/light/bake.cpp` 各有一份，修改时要同步并重新计算光照。
>
> 网站和扩展是同一份页面的两次构建。网站发布在 Cloudflare Workers 上，只有静态文件，没有 Worker 代码：`wrangler.jsonc` 指向 `dist/app`，响应头由 `vite.config.ts` 写进 `dist/app/_headers`，内容安全策略取自 `extension/manifest.json`，两边始终一致。`public/` 里 `room`、`shore`、`woods`、`summit` 四个文件夹的内容在网站上移到 `assets/`，名字带内容哈希，浏览器可以一直留着；代码里要用 `files.ts` 的 `file()` 取地址，不要自己拼。`_headers` 不能放进 `public/`，Chrome 不接受名字以下划线开头的文件，唯一的例外是 `_locales`：扩展的名称和简介按 Chrome 的语言从 `extension/_locales/` 取。
>
> **更新（2026-12-22）：** 产品本身现由 Vite 构建（`src/main.ts`、`src/room/`，输出到 `dist/app`，使用 Three.js）。本文描述的是设计实验台：用 `npm run dev:atelier` 运行，由 `tsconfig.atelier.json` 编译，输出到 `dist/web`。Chrome 扩展已改为打包图书馆本身（`npm run build:extension`，输出到 `dist/extension`），下文关于实验台扩展入口的内容不再适用。依赖边界检查覆盖两者。阅读锚点等阅读器计划已不在范围内；分页和翻页已按新的范围实现，见 [DESIGN.md](DESIGN.md) 顶部。

状态：Pre-R1。先搭牢边界，再实现功能。与 DESIGN.md 一致，首发不需要后端、运行时 AI 或完整 3D。此阶段实际提供可运行的视觉实验台和可验证的依赖边界，不创建空壳分页器、假数据库或伪完成的功能。

## 1. 技术决策

采用严格 TypeScript + 原生 ES Modules + DOM/CSS，Node 22（.nvmrc 精确到已验证的 22.24.0；发布网站用的 wrangler 要求 22.19 以上），TypeScript 5.8.3 精确锁定。初始只有一个开发依赖，没有运行时依赖、UI 框架或 bundler。DESIGN.md 提议 Vite，但目前无复杂资源图/热更新需求，先由 tsc 和小型 Node 构建脚本产出两份静态包；后续有明确需求可引入 Vite，不改变模块契约。Node 内置 test runner 足够覆盖基础逻辑，之后再按真实需求增加浏览器测试依赖。

## 2. 文件布局

```text
src/
  app/                 # 组合根与视觉实验台状态/生命周期
    preview-state.ts
    style-lab.ts
  design/              # 视觉主题类型和纯契约
    theme.ts
  scenes/              # 场景目录与纯数据，后续独立渲染器
    catalog.ts
  reader/              # 内容相对阅读锚点、视角类型
    model.ts
  platform/
    web/main.ts
    extension/main.ts
static/
  index.html            # 共享实验台 HTML，构建时注入平台入口
  mark.svg
  styles/
    tokens.css          # 色彩/排版/间距/动效语义令牌
    lab.css             # 实验台样式，不等同 Reader UI
extension/manifest.json
scripts/               # 构建、本地预览、模块边界检查
tests/                 # node:test，测试输出包与视觉契约
```

后续按 DESIGN.md 中真实需求引入 reader/pagination、reader/rendering、reader/page-turn、scenes/rendering、storage、library、audio、ui。禁止仅为了满足目录树而创建空文件或抽象工厂。新增顶层模块时先定义职责并更新边界检查规则。

## 3. 依赖方向（当前强制）

| 源 | 可依赖 |
| --- | --- |
| platform | platform, app |
| app | app, reader, scenes, design |
| reader | reader |
| scenes | scenes |
| design | design |

具体的 Web / Chrome API 未来留在平台适配器；DOM 由 app 组合和未来 rendering 层持有，纯数据与计算模块不得操作 DOM、存储、时间或音频副作用。reader 不知道具体场景；scenes 不知道书籍内容及进度；design 不调用 app。共享类型不因方便随意移入 app。预览 reducer 无副作用、只处理已校验动作，UI 数据属性来自唯一状态，mount 返回取消监听的函数。

scripts/check-boundaries.mjs 使用 TypeScript AST 检查静态 import/export 和动态 import 的字面量路径，阻止越层与外部依赖。它不是完整的安全沙箱或循环依赖检测器；后续若引入新依赖、别名或新模块，须显式调整规则。扩展入口和 Web 入口共享 app，而非复制业务。未来存储采用独立端口+适配器，在需要时建立契约及测试；不提前模拟读写或保存用户数据。

## 4. 构建与运行

```sh
nvm use
npm ci
npm test
npm run dev
```

npm test = strict typecheck + dependency check + clean dual build + Node tests。npm run build 生成 dist/web/index.html 与 dist/extension/newtab.html 和 Manifest V3；所有 JS、CSS 和 SVG 都在包内，两个入口使用同一个实验台。可在 Chrome 开发者模式手动加载 dist/extension；它是内部预览，会替换新标签页，不是正式扩展，当前无浏览器权限、网络调用、注册或本地数据写入。Web 与扩展的真正阅读和持久化在 R1/R2/R5 实现。

npm run dev 仅监听本机 127.0.0.1:4173；不是生产服务。修改源文件后需重新构建/启动，不提供热更新。dist 和 node_modules 不提交。npm ci 需要 npm registry 或本地缓存。

## 5. R1 进入条件

- [x] 视觉语言与两场景美术规范、色板、字体、动效、制作验收流程。
- [x] 品牌矢量、语义 CSS 令牌、可运行 Design Atelier。
- [x] 严格类型约束、模块边界检查、共享入口、独立双构建与基础测试。
- [ ] 在普通 Chrome 浏览器人工确认四主题切换、键盘焦点、1440×900 / 390×844 布局与扩展加载。执行环境的 localhost 浏览器导航受管理员限制，不能宣称浏览器交互已通过。
- [ ] R1 正式美术素材和真实书页黄金帧（R1 任务，不属于本次基础）。

本地测试使用 Node 22.16.0 和已安装 TypeScript 5.8.3，运行 npm test：4 项 Node 测试通过，覆盖状态纯度、目录与主题守卫、双构建完整性和四主题文字对比度。容器 DNS 无法访问 GitHub/npm，未执行联网 npm ci；锁文件采用 npm registry 公开版本的完整性值。正式浏览器与真实资产验证仍需补齐。

## 6. 下一阶段

R1a：把真实 Reader 与 Design Atelier 分开，保持可独立复查的实验台；重用主题令牌、场景契约、平台入口。R1b：按 VISUAL_LANGUAGE.md 制作第一套图书馆分层素材；R1c：DOM 书面与纸张几何；R1d：响应式、专注视角和黄金截图。R2 才实现分页、翻页、阅读锚点的持久化及多标签一致性，不在 R1 前臆造其实现。
