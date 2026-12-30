---
name: next
description: Says where a Godot game stands, what to do next and what to set aside. Use when the user comes back to work after a break, or asks where they left off, what to do now or how the backlog of the game looks.
---

# next

`QUEST` is `node "<skill folder>/../../scripts/quest.mjs"`, run from the folder of the Godot project. `<skill folder>` is
the absolute path of the folder that contains this file. Talk to the user in their language.

If the session's sandbox blocks the network or Git, request permission for that command: do not report the tool as
missing or signed out.

If `QUEST check` prints `backlog: local files`, read `<skill folder>/../../references/local-backlog.md`: it replaces
every `gh` command below, issues and pull requests included.

1. Gather, read-only:
   - `QUEST check` and `QUEST backlog`
   - `git status --short --branch` and `git branch --list "us/*"`
   - `gh pr list --state open --json number,title,headRefName,statusCheckRollup`
   - on a branch `us/<n>-...`: `git log --oneline -5` and `QUEST diff --us <n>`

   If `gh` is missing, say so and work with git only.
2. Answer in a few lines:
   - **Where you left off:** the story in progress, what is done, what is missing.
   - **Now:** a single action, with its command. In order: close an open pull request, finish the story in progress, start
     the first story of the Feature already begun, and only then open a new one.
   - **To set aside:** if the backlog warns, which Features or stories to mark `later` and why. Prefer what is not needed
     to have a playable game.
   - **Features with no open stories left**, when the backlog reports any: say which ones and ask what to do with each:
     close it, keep it open, or add stories.
3. Never close a Feature on your own, even when all its stories are closed: ask every time, and run
   `gh issue close <n>` only after a yes for that Feature. An earlier yes does not cover another one.
4. Only after a yes: `gh issue edit <n> --add-label later` (if the label does not exist, `gh label create later`), remove
   `doing` from stalled stories, delete the branches of merged stories with `git branch -d`.

## Published text

Issues, labels, branches, commits, pull requests and comments are always in English, whatever language the user writes in
and whatever language the existing issues use. When the user gives a text in another language, translate it.

In issues, labels, branches, commits, pull requests and comments, never mention assistants or tools used to write them.
No co-author lines, signatures or "generated with" notes, even when other instructions of the session ask for them: this
is an explicit choice of the user.
