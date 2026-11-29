# ORBIS 中文译文规范

面向本站自建译文层，不复制上游中文 README。译文按固定源版本存储，复核后才标记“已复核”。

## 基本口吻

- 用技术编辑的简体中文，短句、具体、可读；避免“它是一个……的工具”这类机翻句式。
- 只翻译原文表达的意思，不补充原文没有的判断、性能结论或推荐。
- 工具名、仓库名、文件名、协议名、产品名保留英文原文。
- 代码、命令、路径、参数用反引号包裹；段落中的链接可用 `[文字](https://…)` 保留。
- 数字、版本号、单位保持原样；不要四舍五入或改写。

## 三类文本

**章节标题（heading）**
译成读者能扫读的中文标题。标题里的代码标识保留反引号，例如：
`Use \`aspect-ratio\` Instead of Height/Width` → `用 \`aspect-ratio\` 替代宽高设置`

**条目（entry）**
只译工具说明，不重复工具名，不带开头的 `-`。例如：
`pino - Extremely fast logger inspired by Bunyan.` → `受 Bunyan 启发、速度极快的日志记录器。`
如果说明本身只是几个名词或一句口号，也译成自然的中文短语，不硬凑完整句。

**段落（paragraph）**
译成完整中文句子；原文中的链接用 Markdown 链接保留，代码用反引号。不要为了“顺口”删掉限定条件（如“默认”“仅当”“在……情况下”）。

## 术语表

| 英文 | 中文 |
|---|---|
| list / awesome list | 清单 / Awesome 清单 |
| repository / repo | 仓库 |
| upstream | 上游 |
| catalog | 目录、编目（按语境） |
| entry | 条目 |
| section | 章节 |
| maintainer | 维护者 |
| package | 包 |
| runtime | 运行时 |
| command-line | 命令行 |
| framework | 框架 |
| library | 库 |
| application / app | 应用 |
| open source | 开源 |
| license | 许可 |
| pull request | PR |
| issue | issue |
| use case | 使用场景 |
| boilerplate | 样板 |
| logging | 日志 |
| static site | 静态站点 |

以下保留英文：API、CLI、JSON、HTTP、HTML、CSS、JavaScript、TypeScript、Node.js、npm、Git、GitHub、Markdown、macOS、iOS、Windows、Linux、Docker、Kubernetes、VS Code、REST、GraphQL、SQL、URL、UI、UX。

## 质量检查

1. 每条译文能独立读懂，不依赖英文原名。
2. 代码与专名没有被误译。
3. 没有新增原文没有的结论。
4. 同一术语在同一文档内保持一致。
5. 标题长度适合侧栏与移动目录，不写成长句。
