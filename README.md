# ORBIS

> 线上地址：<https://wunaive.github.io/awesome-site/>（v0 试运行）
>
> 当前版本：中文索引 + 三份旗舰文档的本站译文（待复核）+ 一篇日志选型导读（试运行样例）。下一步是按学习路径补充原创内容。

ORBIS 是面向中文读者的 Awesome 索引与阅读层。我们索引上游清单、固定来源版本，并维护本站自己的中文译文（不依赖上游中文 README）。读者可以从中文问题或领域出发，找到具体工具，读懂中文说明，再回到原始出处核对。

- 中文在根路径，英文在 `/en/`，两边内容与交互对齐
- 零运行时依赖，Node.js 生成 HTML、按组件编排的样式和原生浏览器模块
- 搜索使用统一的词形处理、命中原因和 256 个资源词分片；首页建议、快捷搜索、目录与领域共用
- 阅读页提供“在本文查找”、目录定位、字号切换和中文/双语/原文三种模式
- 本站译文按固定 commit/blob 和逐段源文哈希存储；上游变更时旧译文自动退回原文并标记待复核
- 来源页列出仓库、文件、提交版本、许可和可下载原始文件
- 首屏是一张可操作的领域星图：中央浑天仪的三道金属环绕轴转动，每 2.3 秒发出一束脉冲。环架与整张星图以 9.2 秒为周期一起舒展、收拢，27 个领域按清单量分布在五条椭圆轨道上；每颗行星带代码与数量，悬停或点选后，领域经线从核心贯穿到天球边缘，并显示 RA / DEC 天坐标
- 外圈浑天环：在黄道与盟约带之外再套一圈带 180 段刻度的浑天环，12 条参考经线穿过整张星图；星尘光晕、核心、行星光晕与盟约信使共享同一个 9.2 秒的呼吸节拍，鼠标点击会泛起同心圆波纹
- 经天纬地：27 条领域经线、五条轨道、黄道环、赤道刻度与真实清单读数组成一张可读的星图，而不是装饰背景
- 合纵连横：27 个领域之间编有 34 条盟约。盟约不横穿星图，而是收束到最外圈的盟约带：选中领域时，它的盟约以朱砂弧段亮起，盟友经线转为黄铜并接上这条带；**WEB** 一键展开整条盟约带
- 页面下半部是一份印刷式索引：27 个领域以横线账簿排列，保留真实清单样例、盟约编号与密度刻度
- 首屏只保留右上角一份安静的领域档案：名称、数量、两条真实清单、RA / DEC 天坐标与盟约；左下角是一句收录说明与三个真实文字入口，首屏不插入控制台
- 墨黑 / 暖纸双主题，朱砂、黄铜与矿物色作为数据色，主题切换保留克制的扫描过渡
- 指针扫过星图时，最近的经线与纬线会吸附亮起并指向交点；点击泛起同心圆波纹，选中领域放电、盟友亮起盟约
- 数字滚动、键盘快捷键、移动端布局、`prefers-reduced-motion`
- 自动生成 canonical、hreflang、Open Graph、JSON-LD、sitemap、robots、web manifest
- 不加载外部字体、不接入统计、不需要 Cookie

## 中文内容状态

| 文档 | 覆盖 | 状态 |
| --- | ---: | --- |
| Node.js Awesome | 623 / 623 | 本站译文 · 待复核 |
| Awesome Mac | 1,820 / 1,820 | 本站译文 · 待复核 |
| CSS Protips | 148 / 148 | 本站译文 · 待复核 |
| Node.js 日志库选型导读 | — | 试运行样例 · 待具名复核 |

译文流程、数据契约、复核与发布命令见 [docs/中文翻译层说明.md](docs/中文翻译层说明.md)。当前没有具名复核人，页面不会把机器初译标成“已复核”。

## 预览

移动指针扫描星图，点击选中领域；首屏右下角 **WEB** 展开盟约带，**PAUSE** 暂停运动，**FOCUS** 收起细节。向下滚动直接进入领域索引；搜索使用顶部的搜索按钮或 **⌘ K / Ctrl K** 命令面板，再往下可以沿着盟约带跨领域浏览。

## 设计方向

- **一张主画面**：星图承担全部视觉叙事，首屏不再插入说明段落；其余界面退到 10–11px 的铭牌与横线
- **墨与纸**：暗色是中性墨黑，浅色是暖纸；所有颜色只来自数据本身——矿物领域色、朱砂选中态、黄铜盟线
- **大字与小注**：中文标题用宋体，正文 16px，数据用等宽字体；告别 7–9px 的微缩 HUD 和蓝色辉光
- **可读的巧思**：领域经线末端的六边封印、盟约带上的信使、浑天环上的刻度、悬停展开的盟友与 RA / DEC 天坐标，全部对应真实数据

## 本地运行

要求 Node.js 20 或更高版本。首次在项目目录执行 `npm ci` 安装构建依赖。构建和阅读都可直接使用已保存的源文件。

```bash
npm run dev      # http://localhost:4173
npm run build    # 生成 dist/
npm run preview  # 预览已生成的 dist/
npm run check    # 构建并检查链接、锚点、标题、JSON-LD 等
npm run assets   # 重新生成 OG 图和图标（需要本机 Chromium，Edge / Chrome 均可）
```

如果使用 `BASE_PATH` 子路径，检查时也要带上同一个变量，否则链接检查会把子路径当成断链：

```bash
BASE_PATH=/orbis npm run check
```

`npm run dev` 直接读取 `dist/`。改完源码后重新执行 `npm run build`，再刷新页面即可。生成器刻意保持一个命令一次构建，不引入 watcher 依赖。

## 配置

构建时读取两个环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `SITE_URL` | `https://orbis.example.com` | 线上域名，只写 origin，不要带结尾斜杠，也不要带路径。用于 canonical、OG、sitemap、robots |
| `BASE_PATH` | 空 | 部署在子路径时使用，例如 GitHub Pages 项目站的 `/orbis`。可写 `orbis`，构建时会补上前导 `/` |

正式发布前必须设置 `SITE_URL`，否则页面里的 canonical 和分享卡片会指向占位域名：

```bash
SITE_URL=https://your-domain.com npm run build
```

## 部署

产物是完全静态的 `dist/`，可以放到任何静态托管。仓库里已经带了 Vercel、Netlify 和 GitHub Pages 的配置。

### Vercel

1. 导入仓库，Framework Preset 选 **Other**。
2. Build Command 填 `npm run build`，Output Directory 填 `dist`。
3. 在 Settings → Environment Variables 添加 `SITE_URL=https://your-domain.com`。
4. Deploy。`vercel.json` 已经声明了构建命令、输出目录、干净 URL 和缓存/安全响应头。

### Netlify

1. 导入仓库，构建命令 `npm run build`，发布目录 `dist`。
2. 在 Site configuration → Environment variables 添加 `SITE_URL`。
3. `netlify.toml` 已经写好构建配置和响应头；Netlify 会自动使用根目录的 `404.html`。

### Cloudflare Pages

1. 连接仓库，Framework preset 选 **None**。
2. Build command `npm run build`，Build output directory `dist`。
3. 在 Variables and Secrets 添加 `SITE_URL`。
4. 构建产物里的 `_headers` 会被 Cloudflare Pages 识别，用于缓存和安全头。

### GitHub Pages

仓库自带 `.github/workflows/deploy.yml`。在 GitHub 仓库的 **Settings → Pages** 把 Source 设为 **GitHub Actions**，然后在 **Settings → Secrets and variables → Actions → Variables** 添加：

- `SITE_URL`：例如 `https://your-name.github.io`
- `BASE_PATH`：项目站填 `/仓库名`；用户站（仓库名为 `你的名字.github.io`）留空

如果使用自定义域名，`SITE_URL` 改成自定义域名，`BASE_PATH` 通常留空。workflow 会在没有设置 `BASE_PATH` 时，根据仓库名自动推断项目站路径。

### 自己的服务器 / Nginx

把 `dist/` 上传到站点根目录，然后：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/orbis;
    index index.html;

    location / {
        try_files $uri $uri/ $uri.html =404;
    }

    error_page 404 /404.html;

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
}
```

如果放在子路径，构建时设置 `BASE_PATH=/子路径`，并把站点根目录指到对应目录。

## 上游文档与版本

每个已收录仓库在 `src/upstream/<slug>/meta.json` 中记录仓库 URL、提交 SHA、README 路径、文档语言版本、许可、随附声明，以及文件的 Git blob ID。原始字节保存在同目录的 `files/`。构建时重新计算 Git blob ID，字节不符即停止。网页安全渲染 Markdown，下载按钮返回原始字节。未缓存图片保留图片说明或链接。

`npm run restore` 检查所有锁定版本的文件，从上游修复缺失或损坏的文件。`npm run update` 更新 Awesome 总表并重建；已收录的独立仓库使用其各自的固定提交。扩充文档时同步保存对应许可和声明。更新有变动的上游正文应保留完整文件。

## 目录结构

| 目录 | 职责 |
| --- | --- |
| `scripts/build.mjs` | 生成静态页面、搜索数据和部署元数据 |
| `scripts/render/pages/` | 首页、目录、领域、关于和 404 页，负责组合组件 |
| `scripts/render/components/` | 页面外壳、导航、页脚、搜索、卡片和雷达模板 |
| `scripts/render/catalog.mjs` | 目录数据、原文推荐和领域色板 |
| `scripts/render/copy.mjs` | 中英文案 |
| `src/upstream/` | 上游原文、许可声明、提交与 Git 文件哈希 |
| `src/translations/` | 本站译文的版本化记录、翻译规范与工作分片 |
| `src/editorial/` | 导读、权利记录、检索别名与章节检索词 |
| `src/styles/` | 设计令牌及组件、页面和响应式样式 |
| `src/modules/` | 搜索、筛选、主题、雷达交互与 Canvas 渲染 |
| `dist/` | 生成的完整静态站点 |

样式与浏览器模块会写入带内容指纹的资源目录，便于静态托管长期缓存。Canvas 绘制模块只在首页加载，离屏、标签页在后台或用户暂停时停止动画循环。

## 自定义

- 在 `scripts/render/copy.mjs` 编辑双语文案。
- 在 `scripts/render/catalog.mjs` 设置首页原文推荐和领域配色，在 `scripts/parse.mjs` 编辑领域中文名及导读。
- 在 `src/styles/foundation.css` 修改颜色、字体和基本布局令牌，在相应组件样式中调整局部外观。
- 在 `scripts/make-assets.py` 修改社交分享图与应用图标。使用安装了 Pillow 的 Python 在 macOS 上运行该脚本。

## 质量检查

`npm run check` 会构建并检查：

- 每页只有一个 `<h1>`、一个 `<title>`、canonical 和 description
- JSON-LD 可以被解析
- 没有重复 `id`、没有 `undefined` / `NaN` 泄漏到页面
- 所有内部链接、页内锚点、`data/lists.json` 行数、sitemap 条目数
- 搜索预算：基础索引不超过 150 KB gzip，中英文索引首屏不超过 180 KB gzip
- 译文：来源 commit/blob 一致、覆盖率、权利记录、章节检索词；`STRICT_TRANSLATIONS=1` 要求全部发布译文已具名复核

`scripts/check.mjs` 不做 W3C 全量校验；如果改动模板，建议再用 [validator.w3.org/nu](https://validator.w3.org/nu/) 抽查首页和详情页。

## 许可

- 站点代码：[MIT](LICENSE)
- 清单数据：来自 [sindresorhus/awesome](https://github.com/sindresorhus/awesome)，以 **CC0 1.0** 释出
- 本站原创导读与译文：除另有标注外，以 **CC BY 4.0** 提供；引用请保留来源、复核状态与原文链接
- 仓库文档和随附素材保留各自的作者及许可，见原文页和源文件

本项目是独立运营的非官方中文站，与 Sindre Sorhus 及各个清单作者没有隶属关系。
