# cc-prompt

简体中文 | [English](README.en.md)

Claude 桌面应用 Code 标签页的提示词增强插件：在输入框写好草稿，点页脚的 `✦`，会话当前模型结合最近对话把草稿**原地**改写成精确提示词；按一次 `Ctrl+Z` 回到原稿；发不发由你决定。

> 思路与系统提示词来自 [cc-prompt-enhance-mod](https://github.com/yibudak/cc-prompt-enhance-mod)（MIT）。本作针对 Claude 桌面端重做了入口与回滚机制。

## 功能特性

- **一键原地增强**：点击输入框下方页脚里的 `✦`，结合最近对话上下文改写草稿。
- **一键 / `Ctrl+Z` 回滚**：增强后星标变为 `↺`，点一下或按一次 `Ctrl+Z` 即可恢复原稿。
- **无打扰反馈**：平时页脚只有星标；草稿太短或增强失败时在星标右侧显示一行短提示，6 秒后或开始打字即消失；忙碌时星标循环闪烁。
- **防覆盖保护**：增强进行中如果你继续打字，你的版本会被保留，不会被改写结果覆盖。
- **跟随会话模型**：直接使用当前会话模型与凭证，推理档位固定为低（`low`），响应快。
- **中英文门槛**：含中日韩字符的草稿至少 6 个字符；纯英文草稿至少 2 个词且 10 个字符。

## 使用说明

| 入口 | 操作 |
| :- | :- |
| `✦` 按钮 | 输入框下方、页脚模型名左侧。点一下增强草稿 |
| `Ctrl+Z` | 增强后按一次，回到原稿 |
| `↺` 按钮 | 增强后星标变成 `↺`，点一下同样回到原稿 |

> **说明**：桌面端的按键和弦只对终端生效，`Ctrl+E` 这类组合键在桌面端不触发。入口只有星标，键盘上只有 `Ctrl+Z`。

### `Ctrl+Z` 回滚原理

桌面应用把插件的整体替换（`replace`）刻意排除在输入框的撤销历史之外，直接改写后按 `Ctrl+Z` 没有反应。

本作把改写分两步写入：主体先替换原稿，最后一个字符再追加（`append`）。追加会进入撤销历史，于是 `Ctrl+Z` 撤销的是最后一个字符；应用把这次变化上报给插件，插件在那一刻把原稿填回去。

## 安装

要求：**Claude Code 2.1.334 或更新**。

以下两种方式任选其一。若两处都有，市场安装的那份优先，目录里的那份不会加载。装好后新开会话即可使用。

### 方式一：放进自动识别目录

把仓库克隆到 Claude Code 会自动扫描的技能目录，无需任何安装命令：

```bash
# macOS / Linux
git clone https://github.com/chenyuegu/cc-prompt ~/.claude/skills/cc-prompt
```

```powershell
# Windows (PowerShell)
git clone https://github.com/chenyuegu/cc-prompt "$env:USERPROFILE\.claude\skills\cc-prompt"
```

没有 git 时，下载 ZIP 解压到同一目录也可以。

- 更新：在该目录里执行 `git pull`。
- 卸载：删除该目录。
- 临时停用与恢复：`claude plugin disable cc-prompt@skills-dir` 与 `claude plugin enable cc-prompt@skills-dir`。
- 企业环境若配置了插件来源白名单，这种方式默认被拦，需要管理员放行，或改用方式二。

### 方式二：插件市场安装

在 Claude Code 终端会话里输入（添加市场时回答 `y`，作用域选默认 `user`）：

```text
/plugin install cc-prompt --marketplace chenyuegu/cc-prompt
```

或在系统终端直接执行：

```bash
claude plugin install cc-prompt --marketplace chenyuegu/cc-prompt
```

桌面应用里 `/plugin` 不可用：点输入框旁的 `+` → `Plugins` → `Add marketplace` → 填入 `chenyuegu/cc-prompt` → 点 `Add plugin`。

- 更新：`claude plugin update cc-prompt`，然后重启会话。
- 卸载：`claude plugin uninstall cc-prompt`。

## 已知限制

- **全新会话的首条消息不显示 `✦` 按钮。** 桌面应用在发出第一条消息前尚未启动会话引擎进程，插件要等会话建立后才加载；从第二条消息起按钮正常出现。
- **仅支持桌面端。** 在 [hooks/register.tsx](hooks/register.tsx) 中限定了 `SURFACE = 'desktop'`，Claude Code 终端（CLI）会话里不绘制界面。
- **手动编辑后退出回滚。** 你在增强稿上动过任意字符之后，`Ctrl+Z` 就交还给应用本身，不再恢复原稿。

## 权限与隐私

- 插件以你的权限运行：仅读会话与输入框、写输入框、每次触发调用一次模型；不读写文件、不启动进程、不发其他网络请求、不弹窗。
- 模型调用走会话自身的客户端与凭证。若模型被托管策略拒绝，星标旁会提示 `Enhance failed: …`。
- 发给模型的内容：系统提示词、草稿，以及最近 10 条带文本的消息（每条至多 2,000 字符，总计至多 12,000 字符；工具调用仅列出名称与文件路径或命令）。

## 仓库结构

```text
.
├── .claude-plugin/
│   ├── plugin.json        # 插件清单（名称、版本、类型声明入口）
│   └── marketplace.json   # 插件市场清单（支持 /plugin install）
├── hooks/
│   ├── hooks.json         # 钩子模块入口配置
│   └── register.tsx       # 插件主逻辑（UI 渲染、增强与 Ctrl+Z 回滚）
├── types/
│   └── index.d.ts         # 插件状态类型契约（$.state）
├── tests/                 # 插件引擎单元测试
├── tsconfig.json          # TypeScript 配置
├── README.md              # 中文文档
├── README.en.md           # 英文文档
└── LICENSE                # MIT 协议
```

## 开发与调试

在仓库根目录执行（需 2.1.334 或更新的引擎）：

```bash
claude plugin validate .
claude plugin test .
```

### 从工作副本加载

在 `~/.claude/settings.json` 的 `env` 块中加入：

```json
"CLAUDE_CODE_PLUGIN_DIRS": "<本仓库的绝对路径>",
"CLAUDE_CODE_PLUGIN_DIR_WATCH": "1"
```

- Windows 下反斜杠需转义为 `\\`；多目录用 `;` 分隔（macOS / Linux 用 `:`）。
- 第二项开启热重载，改完代码不必重启长驻会话。
- 调试完记得删除这两项：留着时，目录里的那份不会加载，市场安装的那份会与工作副本同时加载。

## 许可

[MIT](LICENSE)
