# cc-prompt

简体中文 | [English](README.en.md)

Claude Code 提示词增强插件，同时支持 **Claude 桌面应用 Code 标签页**与 **Claude Code 终端（CLI）**：在输入框写好草稿，点桌面页脚的 `✦` 或终端输入框上方的 `Enhance ^E`（`Ctrl+E`），会话当前模型结合最近对话把草稿**原地**改写成精确提示词；一键回滚到原稿，回滚后可从剪贴板粘回优化稿；发不发由你决定。

> 思路与系统提示词来自 [cc-prompt-enhance-mod](https://github.com/yibudak/cc-prompt-enhance-mod)（MIT）。本作在单一插件内按渲染表面自动适配桌面端与终端。

## 功能特性

- **双端自适应**：桌面端在页脚绘制 `✦` / `↺` 星标，终端（CLI）在输入框上方条带按需显示 `Enhance ^E` / `Revert ^E` 文字按钮，共用一套增强与防覆盖逻辑。
- **一键原地增强**：结合最近对话上下文把草稿改写成精确提示词。
- **一键回滚**：桌面端增强后星标变为 `↺`，点一下或按一次 `Ctrl+Z` 恢复原稿；终端里再按一次 `Ctrl+E`（或点 `Revert ^E`）恢复原稿。桌面端增强时优化稿同时写入剪贴板，回滚后按 `Ctrl+V` 粘回，顶替缺失的重做。
- **无打扰反馈**：平时桌面页脚只有星标，终端无草稿时不占行；草稿太短或增强失败时在星标 / 按钮右侧显示一行短提示，6 秒后或开始打字即消失；忙碌时桌面星标闪烁、终端显示 `Enhancing...`。
- **防覆盖保护**：增强进行中如果你继续打字，你的版本会被保留，不会被改写结果覆盖。
- **跟随会话模型**：直接使用当前会话模型与凭证，推理档位固定为低（`low`），响应快。
- **中英文门槛**：含中日韩字符的草稿至少 6 个字符；纯英文草稿至少 2 个词且 10 个字符。

## 使用说明

| 端 | 入口 | 操作 |
| :- | :- | :- |
| 桌面端 | `✦` 按钮 | 输入框下方、页脚模型名左侧。点一下增强草稿 |
| 桌面端 | `Ctrl+Z` | 增强后按一次，回到原稿 |
| 桌面端 | `↺` 按钮 | 增强后星标变成 `↺`，点一下同样回到原稿 |
| 桌面端 | `Ctrl+V` | 回滚之后，把剪贴板里的优化稿粘回来 |
| 终端（CLI） | `Enhance ^E` / `Revert ^E` 按钮 | 草稿过门槛后出现在输入框上方条带；`/tui` 全屏渲染下可鼠标点击 |
| 终端（CLI） | `Ctrl+E` | 增强草稿 / 再按一次回到原稿（需下方一次性键位配置） |
| 终端（CLI） | `Ctrl+X` `Tab` → `E` | 零配置路径：聚焦上方条带后按 `E` 触发增强或回滚 |

> **说明**：按键和弦（如 `Ctrl+E`）仅在终端生效，桌面端不触发；桌面端请使用 `✦` / `↺` 按钮和 `Ctrl+Z`，重做用 `Ctrl+V`。

### `Ctrl+Z` 回滚原理

桌面应用把插件的整体替换（`replace`）刻意排除在输入框的撤销历史之外，直接改写后按 `Ctrl+Z` 没有反应。

本作把改写分两步写入：主体先替换原稿，最后一个字符再追加（`append`）。追加会进入撤销历史，于是 `Ctrl+Z` 撤销的是最后一个字符；应用把这次变化上报给插件，插件在那一刻把原稿填回去。

回填原稿之后，编辑器里没有可重做的记录，`Ctrl+Y` 不会生效。所以增强成功时，插件把优化稿同时写入剪贴板：回滚后按 `Ctrl+V` 就能粘回来。每次增强都会覆盖剪贴板里原有的内容。

## 安装

要求：**桌面端引擎 2.1.334 或更新；终端 CLI 2.1.325 或更新**。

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

### `Ctrl+E`（终端，一次性配置）

插件无法自行注册全局快捷键。若希望在终端里直接按 `Ctrl+E` 增强 / 回滚，请在 `~/.claude/keybindings.json`（终端内运行 `/keybindings` 打开）中加入以下绑定（已有其他绑定时合并到 `bindings` 数组）：

```json
{
  "bindings": [
    { "context": "Global", "bindings": { "ctrl+e": "app:cycleDiffBase" } }
  ]
}
```

不配置也能用：按 `Ctrl+X` `Tab` 聚焦上方条带后按 `E`，或在 `/tui` 全屏渲染下直接鼠标点击按钮。

## 已知限制

- **全新会话的首条消息不显示 `✦` 按钮（仅桌面端）。** 桌面应用在发出第一条消息前尚未启动会话引擎进程，插件要等会话建立后才加载；从第二条消息起按钮正常出现。
- **终端下 `Ctrl+Z` 不回滚。** 终端输入框默认撤销键为 `Ctrl+_`，不是 `Ctrl+Z`；在终端里请再按一次 `Ctrl+E`（或点击 `Revert ^E`）恢复原稿。
- **VS Code 与移动端不绘制界面。** 当前仅渲染 `desktop` 与 `terminal` 两个表面。
- **`Ctrl+E` 绑定的代价。** 按钮显示期间 `Ctrl+E` 不再跳到行尾（改用 `End`）；`/diff` 面板打开时 `Ctrl+E` 归面板使用；按钮文字里的 `^E` 为固定标签，换绑其他按键不会自动改字。
- **手动编辑后退出回滚。** 你在增强稿上动过任意字符之后，回滚机会结束（桌面端 `Ctrl+Z` 交还给应用本身，终端按钮变回 `Enhance ^E`）。
- **`Ctrl+Y` 不能重做。** 回滚后编辑器没有可重做的记录；优化稿在剪贴板里，按 `Ctrl+V` 粘回。终端不写剪贴板。

## 权限与隐私

- 插件以你的权限运行：仅读会话与输入框、写输入框、增强成功时写一次剪贴板、每次触发调用一次模型；不读写文件、不启动进程、不发其他网络请求、不弹窗。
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

在仓库根目录执行（需 2.1.325 或更新的引擎）：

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
