# Session Word Target

An Obsidian plugin to set a word target for the session. No gamification, no dark patterns.

**Session Word Target** counts only the words you *add* after you start a session, across any notes you edit. Text that was already there doesn't count.

<img width="287" height="129" alt="Screenshot 2026-12-03 at 12 21 44" src="https://github.com/user-attachments/assets/304f8d4d-406f-43d8-a93e-a547fb63430e" />

## How it works

- **Start:** right-click in any note and choose **Session Word Target** (the ➕ item), or run **Start session word target** from the command palette. Enter how many words you want to write and press **Start**.
- **Track:** the status bar (bottom right) shows `🎯 312 / 500`. When you reach the target it turns green, `✓ 650 / 500`, and keeps counting. You get a single notice: "🎉 Target met: 500 words!"
- **During a session:** right-click shows your current count, **Change target…** and **End word target**. Clicking the status bar shows the same options.
- **End:** choose **End word target**, or just close Obsidian. Sessions are not saved between launches.
- **Breaks:** if you haven't typed for a while (30 minutes by default), the next time you type or come back to Obsidian you're asked: **Continue session or start fresh?** Starting fresh keeps your target and counts from zero.

Words are counted net per note: if you write 300 new words and then delete 100 of them, you've added 200. Deleting text that existed before the session never takes your count below zero. YAML frontmatter is ignored.

## Settings

**Session**
- **Default target:** words to aim for (500).
- **Ask after a gap of:** minutes without typing before the continue/start-fresh prompt (30).
- **Remember last target:** pre-fill the start dialog with your last target (on).

**Display**
- **Show in status bar** (on)
- **Notify when target met** (on)

## Commands

- Start session word target
- Change session word target (during a session)
- End session word target (during a session)

## Install (manual)

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/pavsky/word-target-obsidian/releases/latest).
2. In your vault, create the folder `.obsidian/plugins/session-word-target/` (the `.obsidian` folder is hidden; on macOS press <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>.</kbd> in Finder to show it).
3. Copy the three files into that folder.
4. In Obsidian, open **Settings → Community plugins**, turn off Restricted mode if needed, press the refresh button, and enable **Session Word Target**.

## Build from source

```bash
git clone https://github.com/pavsky/word-target-obsidian.git
cd word-target-obsidian
npm install
npm run build   # produces main.js
```

Then copy `main.js`, `manifest.json` and `styles.css` into `.obsidian/plugins/session-word-target/` as above. Use `npm run dev` to rebuild on every change while developing.

## Releasing

Bump the version with `npm version patch` (updates `manifest.json` and `versions.json`), then push the tag with `git push --follow-tags` (or run the **Release** workflow manually from the Actions tab). The GitHub Action builds the plugin and attaches `main.js`, `manifest.json` and `styles.css` to a release.

## License

MIT
