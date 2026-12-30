# Splitting Features and stories

## Rules

1. **A story is tested by playing.** It describes what happens to the player, not a technical piece.
   Yes: "the enemy chases me when it sees me". No: "`EnemyAI` class", "state system".
2. **First the smallest playable version**, then content (more weapons, more enemies), then polish (audio, effects,
   animations, menus). These are different stories.
3. **Multiplayer in two steps.** First the mechanic locally, then its synchronisation, in another story. Whatever will
   have to be synchronised is kept separate from input from the first one.
4. **The game always starts.** At the end of every story the project runs and can be played.
5. **Placeholder shapes.** A mechanic is tried with simple shapes and without final assets.
6. **Technical groundwork** goes in the first story that uses it. It becomes a story only if it is risky, and then its
   result is a visible proof ("two windows connect and both players appear").

## Cuts that work

| If the story is large because... | Split by |
|---|---|
| it touches many systems | one system at a time, the others faked or absent |
| it has many variants | the first variant, then the others |
| it is multiplayer | local, synchronisation, hard cases (late joining, disconnection) |
| it is a menu or a HUD | first the data on screen, then the look |
| it is a level | a walkable path with simple shapes, then dressing |
| it saves or loads | saving a single value, then the rest |

What is left out is not lost: it becomes a postponed story (`later`), only if it is really needed.

## Body of a story

```markdown
## What the player sees
<one or two sentences>

## How to test it
1. <action in the game> -> <expected result>

## Out of scope
- <what this story does not do>

Estimate: systems=weapons, HUD; scenes=2; scripts=3; lines=150; multiplayer=no
```

A story with `multiplayer=yes` also has, before the estimate, a `## Networking` section with the answers to the four
questions in `networking.md`.

When the game keeps its rules in `rules/`, a story that changes them has a `## Rules` section: see `rules.md`.

Stories and Features are always written in English, headings included.

## Body of a Feature

```markdown
## Goal
<what changes in the game, in one sentence>

## Out of scope
- <...>
```

The list of stories does not go in the text: each story names its Feature.

## The estimate line

- Every field is required and separated by `;`. Numbers are whole. `multiplayer` is `yes` or `no`.
- `systems`: the parts of the game touched, separated by commas (movement, weapons, enemy behaviour, HUD, audio, saved
  games, networking...). Count them honestly: merging two to stay under the limit defeats the check.
- `scenes` and `scripts`: files created or changed. `lines`: lines of code added or changed, scenes excluded.
- The estimate comes from looking at the existing code. It is not adjusted to let a story pass, and it is not updated
  once the work has started.
