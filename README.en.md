# cc-prompt

[简体中文](README.md) | English

Prompt enhancement mod for both the **Claude desktop app's Code tab** and the **Claude Code terminal (CLI)**: write a rough draft in the prompt box, click `✦` in the desktop footer or `Enhance ^E` (`Ctrl+E`) above the terminal prompt, and the session's current model rewrites it **in place** into a precise prompt using recent conversation context. Revert in one step, and paste the rewrite back from the clipboard afterwards — sending is always up to you.

> Idea and system prompt adapted from [cc-prompt-enhance-mod](https://github.com/yibudak/cc-prompt-enhance-mod) (MIT). This mod adapts automatically to both desktop and terminal surfaces within a single plugin.

## Features

- **Dual-surface adaptation**: Draws the `✦` / `↺` glyph in the desktop footer and an on-demand `Enhance ^E` / `Revert ^E` button in the band above the terminal prompt, sharing one rewrite and no-clobber core.
- **One-click in-place rewrite**: Sharpens your draft using recent conversation context.
- **One-step revert**: On desktop, the glyph turns into `↺` — click it or press `Ctrl+Z` once to restore the original draft. On terminal, press `Ctrl+E` again (or click `Revert ^E`). On desktop the rewrite also goes to the clipboard, so `Ctrl+V` brings it back after a revert, in place of the missing redo.
- **Quiet status feedback**: Desktop shows only the glyph at rest; terminal takes no row until a draft passes the gate. On short drafts or errors, a short notice appears beside the glyph or button and clears after 6 seconds or on your next keystroke. While working, the desktop glyph shimmers and the terminal band shows `Enhancing...`.
- **No-clobber guard**: If you keep typing while the rewrite is in flight, your edits are kept and will not be overwritten.
- **Follows the session model**: Uses the session's current model and credentials with `effort: 'low'` for fast rewrites.
- **Length gate**: Drafts with CJK characters require at least 6 characters; other drafts require at least 2 words and 10 characters.

## Usage

| Surface | Control | Action |
| :- | :- | :- |
| Desktop | `✦` button | In the footer to the left of the model name. Click to enhance the draft |
| Desktop | `Ctrl+Z` | Press once after enhancing to restore the original draft |
| Desktop | `↺` button | Shown after enhancing; click to restore the original draft |
| Desktop | `Ctrl+V` | After a revert, paste the rewrite back from the clipboard |
| Terminal (CLI) | `Enhance ^E` / `Revert ^E` button | Appears in the band above the prompt once the draft passes the gate; clickable in `/tui` fullscreen mode |
| Terminal (CLI) | `Ctrl+E` | Enhance the draft, or press again to revert (requires the one-time keybinding below) |
| Terminal (CLI) | `Ctrl+X` `Tab` → `E` | Zero-config path: focus the band above the prompt, then press `E` |

> **Note**: Key chords such as `Ctrl+E` only fire in terminal sessions on Claude Code, not in the desktop app. On desktop, use the `✦` / `↺` glyph and `Ctrl+Z`; `Ctrl+V` is the redo.

### How `Ctrl+Z` undo works

The desktop app intentionally keeps whole-box `replace` fills out of the editor's undo stack, so pressing `Ctrl+Z` after a plain replace does nothing.

This mod writes the rewrite in two steps: `replace` with all but the last character, then `append` the last character. Because `append` enters the undo history, `Ctrl+Z` undoes that final character; the app reports the edit back to the mod, which immediately restores the original draft.

Once the draft is back, the editor has nothing to redo, so `Ctrl+Y` does nothing. The mod therefore puts the rewrite on the clipboard when an enhancement lands: after a revert, `Ctrl+V` brings it back. Each enhancement replaces whatever the clipboard held.

## Installation

Requires **Claude Code Desktop engine 2.1.334 or later; Claude Code CLI 2.1.325 or later**.

Pick one of the two methods below. If both are present, the marketplace install takes precedence and the skills-directory copy is skipped. Open a new session after installing.

### Option 1: Auto-discovered skills directory

Clone the repository into Claude Code's auto-scanned skills directory — no install command needed:

```bash
# macOS / Linux
git clone https://github.com/chenyuegu/cc-prompt ~/.claude/skills/cc-prompt
```

```powershell
# Windows (PowerShell)
git clone https://github.com/chenyuegu/cc-prompt "$env:USERPROFILE\.claude\skills\cc-prompt"
```

Without git, download the ZIP and extract it to the same path.

- Update: run `git pull` inside that folder.
- Uninstall: delete that folder.
- Disable / re-enable: `claude plugin disable cc-prompt@skills-dir` and `claude plugin enable cc-prompt@skills-dir`.
- In managed environments with a plugin source allowlist, this method is blocked by default; ask your admin to allow it or use Option 2.

### Option 2: Marketplace install

In a Claude Code terminal session (answer `y` to add the marketplace and pick the default `user` scope):

```text
/plugin install cc-prompt --marketplace chenyuegu/cc-prompt
```

Or directly from a shell:

```bash
claude plugin install cc-prompt --marketplace chenyuegu/cc-prompt
```

`/plugin` is unavailable in the desktop app: click `+` next to the prompt box → `Plugins` → `Add marketplace` → enter `chenyuegu/cc-prompt` → click `Add plugin`.

- Update: `claude plugin update cc-prompt`, then restart your session.
- Uninstall: `claude plugin uninstall cc-prompt`.

### `Ctrl+E` (terminal, one-time setup)

A plugin cannot register global keybindings on its own. To trigger enhance / revert with `Ctrl+E` in the terminal, add this entry to `~/.claude/keybindings.json` (run `/keybindings` in Claude Code to open it, and merge into `bindings` if you already have entries):

```json
{
  "bindings": [
    { "context": "Global", "bindings": { "ctrl+e": "app:cycleDiffBase" } }
  ]
}
```

Without this binding, press `Ctrl+X` `Tab` to focus the band, then `E`, or click the button in `/tui` fullscreen mode.

## Known Limitations

- **No `✦` button on the first message of a brand-new session (desktop only).** The desktop app does not spawn a session engine process until the first message is sent, so plugins load only after the session is created. The button appears normally from the second message onward.
- **`Ctrl+Z` does not revert in the terminal.** The terminal composer's default undo key is `Ctrl+_`, not `Ctrl+Z`; press `Ctrl+E` again (or click `Revert ^E`) to restore the original draft.
- **No UI on VS Code or mobile.** Only the `desktop` and `terminal` surfaces are rendered.
- **Trade-offs of the `Ctrl+E` binding.** While the button is visible, `Ctrl+E` does not jump to end of line (use `End` instead); when `/diff` is open, `Ctrl+E` goes to the diff panel; the `^E` label is static and does not update if you bind a different key.
- **Manual edits end quick revert.** Once you edit any character of the rewritten prompt, quick revert ends (`Ctrl+Z` returns to the desktop app's own undo stack, and the terminal button switches back to `Enhance ^E`).
- **`Ctrl+Y` does not redo.** After a revert the editor has nothing to redo with; the rewrite is on the clipboard — press `Ctrl+V`. The terminal writes nothing to the clipboard.

## Permissions & Privacy

- Runs with your session's own permissions: reads the conversation and prompt box, writes the prompt box, writes the clipboard once when a rewrite lands, and makes one model completion call per click. It does not read/write files, spawn processes, make other network calls, or open popups.
- Model calls use the session's own client and credentials. If a managed policy blocks the model, `Enhance failed: …` appears beside the glyph.
- Sent to the model: the system prompt, your draft, and up to the last 10 messages with text (at most 2,000 characters per message, 12,000 characters total; tool uses are summarized as tool name plus file path or command).

## Repository Structure

```text
.
├── .claude-plugin/
│   ├── plugin.json        # Plugin manifest (name, version, state types entry)
│   └── marketplace.json   # Marketplace manifest (enables /plugin install)
├── hooks/
│   ├── hooks.json         # Hooks module entry point
│   └── register.tsx       # Core mod logic (footer UI, rewrite, Ctrl+Z undo)
├── types/
│   └── index.d.ts         # Plugin state contract ($.state)
├── tests/                 # Engine-backed unit tests
├── tsconfig.json          # TypeScript config
├── README.md              # Chinese documentation
├── README.en.md           # English documentation
└── LICENSE                # MIT license
```

## Development

Run from the repository root (requires engine 2.1.325 or later):

```bash
claude plugin validate .
claude plugin test .
```

### Load from a working copy

Add these two entries to the `env` block in `~/.claude/settings.json`:

```json
"CLAUDE_CODE_PLUGIN_DIRS": "<absolute path to this repo>",
"CLAUDE_CODE_PLUGIN_DIR_WATCH": "1"
```

- Escape backslashes as `\\` on Windows; separate multiple directories with `;` on Windows or `:` on macOS / Linux.
- The second entry enables hot reload for long-lived sessions.
- Remove both entries when done: leaving them set skips the skills-directory copy and loads the working copy alongside a marketplace install.

## License

[MIT](LICENSE)
