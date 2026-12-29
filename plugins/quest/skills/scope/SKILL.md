---
name: scope
description: Says whether an idea, a User Story or the work in progress on a Godot game is too large, with measured numbers, and proposes how to split it and what to postpone. Use when the user asks whether they are overdoing it, whether an implementation is too large or should be split, or whether the backlog is too full.
---

# scope [idea | number | nothing]

`QUEST` is `node "<skill folder>/../../scripts/quest.mjs"`, run from the folder of the Godot project. `<skill folder>` is
the absolute path of the folder that contains this file. This skill only reads: no changes to code or issues. Talk to the
user in their language.

If the session's sandbox blocks the network or Git, request permission for that command: do not report the tool as
missing or signed out.

First read `<skill folder>/../../references/splitting.md`.

## Measure

| Argument | What to run |
|---|---|
| An idea | Read the code it touches, write the estimate line, `QUEST estimate "<line>"` |
| A number, on the branch `us/<number>-...` | `QUEST diff --us <number>` |
| A number, on any other branch | `QUEST estimate --us <number>` |
| Nothing | `QUEST diff` (with `--us <n>` when the branch is `us/<n>-...`) and `QUEST backlog` |

If the number is a Feature, run `QUEST backlog` and then `QUEST estimate --us` on each of its open stories.

## Answer

1. **Verdict**, as the script prints it, with the numbers over the limit. Do not soften or justify it, even when the user
   is excited about the idea. If the numbers seem misleading, say so separately, after the verdict.
2. **How to split**, if it is too large: 2-4 stories in order, each testable by playing, each with a measured estimate. Write
   their titles in English, ready to become issues.
3. **What to postpone**: the parts that are not needed to find out whether the mechanic works.
4. **The next thing to do**, only one.

If the work has already started, say which part of the current diff already closes a playable story and which belongs to
another one. Do not propose throwing away code that works.

With `VERDICT: OK`, two lines are enough. Even then, point out what the script cannot see: a story that cannot be tested
by playing, multiplayer together with a new mechanic, polish before the mechanic works.

The user has the last word. If they choose to go on, do not insist. To change the limits of a project: `quest.json` next
to `project.godot`, for example `{ "lines": 400 }`.
