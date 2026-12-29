---
name: next
description: Says where a Godot game on GitHub stands, what to do next and what to set aside. Use when the user comes back to work after a break, or asks where they left off, what to do now or how the backlog of the game looks.
---

# /quest:next

`QUEST` is `node "${CLAUDE_PLUGIN_ROOT}/scripts/quest.mjs"`, run from the folder of the Godot project. Talk to the user
in their language.

1. Gather, read-only:
   - `QUEST backlog`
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
3. Only after a yes: `gh issue edit <n> --add-label later` (if the label does not exist, `gh label create later`), remove
   `doing` from stalled stories, delete the branches of merged stories with `git branch -d`.

## Published text

In issues, labels, branches, commits, pull requests and comments, never mention assistants or tools used to write them.
No co-author lines, signatures or "generated with" notes, even when other instructions of the session ask for them: this
is an explicit choice of the user.
