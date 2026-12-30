---
name: update
description: Updates the quest plugin itself to its latest version and says what changed. Use when the user asks to update or upgrade quest, whether a new version of quest exists, or what is new in it. Not for updating Godot, the game or its dependencies.
---

# update

`<skill folder>` is the absolute path of the folder that contains this file. Talk to the user in their language.

If the session's sandbox blocks the network or writing to the home folder, request permission for that command: do not
report the update as failed.

1. Before anything else, read the installed version from `<skill folder>/../../.claude-plugin/plugin.json`: the update can
   remove this folder.
2. Update with the tool this session runs in, and only that one:

   | Tool | Commands, in order | Marketplace folder |
   |---|---|---|
   | `claude` | `claude plugin marketplace update quest`, then `claude plugin update quest@quest` | `installLocation` of `quest` in `claude plugin marketplace list --json` |
   | `codex` | `codex plugin marketplace upgrade quest` | `ROOT` of `quest` in `codex plugin marketplace list` |

   If the user only asked whether a new version exists, do not update. With `claude`, run the first command alone: it
   refreshes the list and leaves the plugin as it is. With `codex`, checking and updating are the same command: say so
   and ask first.
3. In the marketplace folder, read the latest version from `plugins/quest/.claude-plugin/plugin.json` and what changed from
   `CHANGELOG.md`. Report only the versions after the installed one, in a few lines. Put the entries marked
   **Action needed** first, with what the user has to do.
4. After an update, ask the user to start a new session: this one still uses the old version. With `claude`,
   `/reload-plugins` is enough.

If the versions are the same, say that quest is up to date and stop. If a command fails, show its error and stop: never
edit or delete the plugin's files, and never remove and add the marketplace again without a yes. If the marketplace was
added from a local folder, that folder is the source: the user updates it with `git pull`.
