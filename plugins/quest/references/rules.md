# Rules of the game

`rules/`, next to `project.godot`, says what the game does today. It is optional: when `QUEST check` prints `rules: none`,
ignore it. What is only wanted stays in the backlog: never write in `rules/` something the game does not do yet.

## Files

One file per game system, `rules/<system>.md`: the names of the estimate line, in lower case and with dashes
(`enemy behaviour` is `enemy-behaviour.md`). Always in English.

```markdown
# Hook

## Range
The hook reaches walls up to 300 pixels away.
- Check: test tests/hook_range.gd
- Story: 2, 5
```

- **The rule**: one behaviour, in one or two sentences, that somebody could prove wrong. "At most 300 pixels", not "a good
  range". How the game feels is not a rule, unless the user wants it.
- **`- Check:`**: `test <file>` for logic, `playtest` for what must be seen or played, `none` when nobody has verified it
  yet. One line for each check. Never write `playtest` for something the user has not played.
- **`- Story:`**: the number of every story that added or changed the rule. Leave the line out when there is none.

## In a story

Only when it changes rules, a section before `## Out of scope`:

```markdown
## Rules
- Added: hook / Range: the hook reaches walls up to 300 pixels away
- Changed: movement / Jump: no jumping while hooked
- Removed: hook / Free swing
```

To rename a rule, remove it and add the new one. `QUEST rules --us <n>` compares the story with `rules/`: each change is
`applied`, `to apply` or in `conflict`. A conflict is settled with the user before writing code.

## Applying the rules of a story

After the playtest, in the branch of the story and before the pull request or the merge:

1. If what was built differs from the `## Rules` of the story, show the difference and correct the story after a yes.
2. Change `rules/`: write the added rules, rewrite the changed ones as they are now, delete the removed ones. Set the
   checks that were really done and add the number of the story to `- Story:`.
3. `QUEST rules --us <n>` must show every change as `applied`. Then commit.
