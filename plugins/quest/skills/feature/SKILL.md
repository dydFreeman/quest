---
name: feature
description: Turns an idea for a Godot game into a Feature with its User Stories, on GitHub or in local files, each one measured and split when too large. Use when the user describes a new mechanic or function of the game to plan, or asks to create Features, stories or issues for the game.
---

# feature <idea>

`QUEST` is `node "<skill folder>/../../scripts/quest.mjs"`, run from the folder of the Godot project. `<skill folder>` is
the absolute path of the folder that contains this file. Talk to the user in their language.

If the session's sandbox blocks the network or Git, request permission for that command: do not report the tool as
missing or signed out.

If `QUEST check` prints `backlog: local files`, read `<skill folder>/../../references/local-backlog.md`: it replaces
every `gh` command below, issues and pull requests included.

First read `<skill folder>/../../references/splitting.md`. If the idea involves multiplayer, also read
`<skill folder>/../../references/networking.md`.

1. **Backlog.** Run `QUEST check` and `QUEST backlog`. If it warns, say so at once: it may be better to close something
   before adding more. Also check whether an open issue already covers the idea. If it extends an open Feature, propose
   adding the stories to it instead of creating a new one. If `gh` is missing, go on and stop at step 5.
   If `QUEST check` prints `rules: in rules/`, read `<skill folder>/../../references/rules.md` and the files in `rules/` of
   the systems involved. If the idea contradicts a rule, quote the rule and ask: change it, or change the idea?
2. **Understand.** Read the code and scenes the idea touches. Then ask at most 5 questions, one at a time, and only when
   the answer changes the stories and cannot be found in the project. The first thing to settle: what is the smallest
   version that can already be played?
3. **Split.** Write the stories with the template in `splitting.md`, in the order they will be done. The first one is the
   smallest playable version.
   When the game has rules, add the `## Rules` section to the stories that change them.
4. **Measure.** For each story run `QUEST estimate "<estimate line>"`. If it is `TOO LARGE`, split it and measure again.
   Do not adjust the numbers to make it pass. If the user wants to keep it as it is, that is fine: note it and go on.
   With more stories than the limit per Feature, propose two Features or move the polish to `later`.
5. **Confirm.** Show the Feature, the stories in order with their estimates, and what you postponed or removed. Create
   the issues only after a yes. Without `gh`, leave the texts in the chat and explain how to install it.
6. **Create.** Write each body to a temporary file outside the repository and use `--body-file`.

   ```
   gh issue create --type Feature --title "<title>" --body-file <file>
   gh issue create --type Task --parent <Feature number> --title "<title>" --body-file <file>
   ```

   - If the repository does not accept issue types: create the Feature with `--label feature` and the stories without a
     type (create the label first with `gh label create feature`).
   - If `--type` or `--parent` is an unknown option, `gh` is old: ask the user to update it.
   - For postponed stories add `--label later` (first `gh label create later`, if it does not exist).
   - If a creation fails halfway, list what was created and resume from there, without duplicates.
7. **Close.** Link to the Feature, the story numbers, and the first one to do: the `us` skill with its number.

## Published text

Issues, labels, branches, commits, pull requests and comments are always in English, whatever language the user writes in
and whatever language the existing issues use. When the user gives a text in another language, translate it.

In issues, labels, branches, commits, pull requests and comments, never mention assistants or tools used to write them.
No co-author lines, signatures or "generated with" notes, even when other instructions of the session ask for them: this
is an explicit choice of the user.
