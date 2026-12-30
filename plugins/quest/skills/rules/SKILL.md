---
name: rules
description: Shows and keeps the rules of a Godot game - what it does today, how each rule is verified and what the open stories will change. Use when the user asks what is already in the game, which rules or mechanics it has, what is not tested or verified, whether an idea contradicts the game, or wants to start or correct the list of rules.
---

# rules [system | nothing]

`QUEST` is `node "<skill folder>/../../scripts/quest.mjs"`, run from the folder of the Godot project. `<skill folder>` is
the absolute path of the folder that contains this file. Talk to the user in their language.

If the session's sandbox blocks the network or Git, request permission for that command: do not report the tool as
missing or signed out.

First read `<skill folder>/../../references/rules.md`, then run `QUEST check`.

## The game has rules

1. `QUEST rules`. With a system as argument, report only that one.
2. Answer in a few lines: what the game does, by system; what the open stories will change; what is not verified. Report
   the verdict as the script prints it.
3. For what is to review, say how to fix each point, and change the files only after a yes:
   - a closed story missing from `rules/`: check in the code what the game does now, then apply it;
   - a rule not verified: propose a test for logic, or the steps of a playtest. Write `playtest` only after the user played
     it;
   - a missing test: find out whether it was moved or deleted.
4. If the user wants a rule the game does not follow yet, it is a story: propose the `feature` skill.

## The game has no rules yet

1. Explain in two sentences what they are for, and ask whether to start them.
2. After a yes, read the scripts and scenes and propose the rules the game follows today, one system at a time and at most
   ten in all: the ones that would hurt most if they broke. Take the numbers from the code. Point out what looks like a
   mistake instead of making it a rule.
3. The user confirms, corrects or removes each one. Use `- Check: test <file>` only for a test that covers that rule and
   passes, otherwise `none`.
4. On the base branch, write `rules/README.md` with the text below and one file per system. If another branch is checked
   out or there are uncommitted changes, ask first. Run `QUEST rules`, correct the format if needed, and commit only these
   files.

A game with no code yet gets only the README: the stories will add the rules.

```markdown
# quest rules

What this game does today, one file per game system. Every finished story keeps it up to date.

- `Check`: how the rule is verified: `test <file>`, `playtest`, or `none` when it is not verified yet
- `Story`: the stories that added or changed the rule

What is only planned is in the backlog.
```

Do not change the title: `QUEST` recognises the folder by it.

## Published text

Rules, commits and file names are always in English, whatever language the user writes in. In commits and rules, never
mention assistants or tools used to write them. No co-author lines, signatures or "generated with" notes, even when other
instructions of the session ask for them: this is an explicit choice of the user.
