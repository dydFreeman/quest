# quest

**Scope control and backlog management for solo Godot developers, on GitHub Issues or in local files.**

`quest` is a plugin that helps you plan and build a Godot 4 game one playable step at a time. It turns ideas into
Features and User Stories, measures how large each story really is, and tells you when you are taking on too
much, together with a concrete proposal for splitting the work.

It advises; it never blocks. The final decision is always yours.

## Contents

- [Why quest](#why-quest)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Installation](#installation)
- [Updating](#updating)
- [Getting started](#getting-started)
- [Skills](#skills)
- [Scope limits](#scope-limits)
- [Estimates](#estimates)
- [GitHub conventions](#github-conventions)
- [Local files](#local-files)
- [Rules of the game](#rules-of-the-game)
- [Language](#language)
- [Multiplayer](#multiplayer)
- [Verification](#verification)
- [Command-line reference](#command-line-reference)
- [Troubleshooting](#troubleshooting)
- [Current limitations](#current-limitations)
- [License](#license)

## Why quest

Small game projects often stall because each idea quietly grows: one weapon becomes five, a prototype gains menus and
audio, and multiplayer is added before the mechanic is fun on a single machine.

`quest` is built around three ideas:

1. **A User Story is something you can play.** "The enemy chases me when it sees me" is a story. "Create the `EnemyAI`
   class" is not.
2. **Size is measured, not felt.** A small script applies the same limits every time, before the work starts (on the
   estimate) and while it is in progress (on the actual changes).
3. **State lives where you can read it.** You choose: GitHub issues, which you can also edit from the website or your
   phone, or Markdown files in the game's repository, which need no account and no network.

## How it works

```text
 idea ──► /quest:feature ──► Feature + User Stories
                                      │
              ┌───────────────────────┘
              ▼
        /quest:us <n> ──► branch ──► code ──► checks ──► playtest ──► pull request or merge
              ▲                       │
              │                 /quest:scope   "Is this getting too big?"
              │
        /quest:next      "Where was I, and what should I do now?"
```

A story that exceeds the limits produces a verdict like this one:

```text
Estimated: systems weapons, HUD, audio; scenes 4, scripts 3, lines of code 150; multiplayer no
VERDICT: TOO LARGE
  - systems: 3 (max 2): weapons, HUD, audio
  - scenes: 4 (max 3)
```

In other words: the story touches three game systems and four scenes, so it is too large. `/quest:scope` reports the
verdict as it is, then suggests how to divide the story and what to postpone.

## Requirements

| Tool | Purpose | Needed for |
|---|---|---|
| Node.js 22 or later | Runs the measurement script; no npm packages are installed | Everything |
| Git | Measures the work in progress | Everything except judging a written estimate |
| [GitHub CLI](https://cli.github.com/) (`gh`), signed in | Reads and creates issues and pull requests | Only games that keep the backlog on GitHub |
| Godot 4 | Imports and starts the project without a window | Automatic verification |
| .NET SDK | Builds C# scripts | Projects containing a `.csproj` file |

The game must be in a Git repository with at least one commit. Private repositories work with any `gh` account that can
access them.

## Installation

### 1. Install the plugin

The repository contains one plugin that works with two command-line tools. Use the commands of the one you have.

**If your tool has the `/plugin` command**, type in a session:

```text
/plugin marketplace add dydFreeman/quest
/plugin install quest@quest
```

**If you use the `codex` command**, run in a terminal:

```sh
codex plugin marketplace add dydFreeman/quest
codex plugin add quest@quest
```

Older versions have no `codex plugin add`: after the first command, start `codex`, type `/plugins` and install `quest`
from the list. The desktop app uses the same configuration; restart it after installing.

In both cases, start a new session after installing. A local clone works too: pass its path instead of `dydFreeman/quest`.
If the repository is private, your Git credentials must be able to read it.

### 2. Run the guided setup

Open a session in your game's folder and run:

```text
/quest:setup
```

The skill checks what is missing and goes through it with you, one step at a time. Nothing is installed or changed
without your confirmation:

1. **Backlog.** Asks whether to keep Features and stories on GitHub or in [local files](#local-files).
2. **GitHub CLI.** Only for GitHub: proposes the installation, then asks you to sign in with `gh auth login` in your own
   terminal.
3. **Godot.** Searches this computer, compares the version of each build with the one your project uses, and saves the
   one you choose.
4. **Repository.** Creates what is missing: Git repository, `.gitignore` and, for GitHub, a private repository. It also
   checks the email address of your commits.
5. **Final check.** Starts the project once without a window and reports what is ready and what is not.

### Manual setup

If you prefer to do it yourself with GitHub, install the [GitHub CLI](https://github.com/cli/cli#installation) in a
recent version, run `gh auth login`, and then, from your game's folder:

```sh
node <path-to-quest>/plugins/quest/scripts/quest.mjs setup
node <path-to-quest>/plugins/quest/scripts/quest.mjs setup --godot "<path to Godot>"
node <path-to-quest>/plugins/quest/scripts/quest.mjs check
```

The first command lists the Godot builds found, the second saves your choice, and the third shows what is ready. On
Windows, the `_console.exe` build is selected automatically when it is in the same folder, because the standard one may
not print the output that the verification reads.

### Configuration files

| File | Content | Versioned |
|---|---|---|
| `~/.quest.json` | Path of Godot on this computer | Never: it is outside every repository |
| `quest.json`, next to `project.godot` | Optional [scope limits](#scope-limits) for one game | Never: the setup excludes it in your clone, without changing `.gitignore` |

`~` is your home folder, for example `C:\Users\<name>` on Windows. No environment variables are needed. The saved file
looks like this:

```json
{
  "godot": "C:\\Games\\Godot\\Godot_v4.7.1-stable_win64_console.exe"
}
```

## Updating

New versions are not announced inside the tool. The [changelog](CHANGELOG.md) lists what changed, and marks with
**Action needed** what you have to do yourself. The simplest way to update is to ask:

```text
/quest:update
```

The skill updates the plugin and tells you what is new. To do it yourself, run in a terminal:

| Tool | Commands |
|---|---|
| `claude` | `claude plugin marketplace update quest`, then `claude plugin update quest@quest` |
| `codex` | `codex plugin marketplace upgrade quest` |

Then start a new session; where the `/plugin` command exists, `/reload-plugins` is enough. If you installed from a local
clone, update the clone with `git pull`.

**Automatic updates.** Where the `/plugin` command exists, they are off by default for this marketplace. To turn them on,
type `/plugin`, open **Marketplaces**, select `quest` and turn on auto-update.

Versions before 0.4.0 do not have `/quest:update`: use the commands above the first time.

## Getting started

1. Open a session in the folder that contains `project.godot`. The first time, run `/quest:setup`.
2. Describe an idea: `/quest:feature a grappling hook that pulls the player towards walls`.
3. Answer a few questions, review the proposed stories, and confirm. They are created only at that point.
4. Start the first story with `/quest:us <number>`.
5. Play the result, report how it went, and confirm the pull request, which you merge yourself, or the merge when
   you use local files.
6. When you come back after a break, run `/quest:next`.

## Skills

This document writes skills with a slash, as in `/quest:us 12`. With `codex`, type a dollar sign instead: `$quest:us 12`.
You can also simply describe what you want, and the right skill is chosen for you.

### `/quest:setup`

Configures the backlog, Godot and the repository of your game. Run it once per game, or whenever something is reported
as missing. See [Installation](#2-run-the-guided-setup).

### `/quest:feature <idea>`

Turns an idea into a Feature and an ordered list of User Stories. It reads the code and scenes involved, asks at most
five questions, and starts from the smallest version you can play. Every story is measured, and oversized ones are
divided before anything is created, unless you choose to keep them as they are.

You do not need to write any issue beforehand: after your confirmation, the skill creates them. It can also add
stories to a Feature that already exists. To check issues you wrote yourself, use `/quest:scope <number>`.

### `/quest:scope [idea | number | nothing]`

Answers the question "am I overdoing it?". It is read-only.

| Argument | What is measured |
|---|---|
| An idea | An estimate based on the existing code |
| A story number | The actual changes if you are on that story's branch, otherwise its estimate |
| A Feature number | The backlog and every open story of that Feature |
| Nothing | The work in progress and the whole backlog |

### `/quest:us <number>`

Takes a User Story from backlog to pull request, or to the merge with local files: scope check, branch, implementation,
verification, playtest and pull request. New ideas that come up along the way are written down rather than implemented.
If the story outgrows its limits, the skill stops and proposes to close what is already playable.

### `/quest:next`

Summarises where you left off, recommends one next action, and suggests what to set aside when the backlog is
overloaded.

When all the stories of a Feature are closed, it asks whether to close the Feature, keep it open or add stories. A
Feature is never closed automatically.

### `/quest:rules [system]`

Shows what your game does today, how each rule is verified and what the open stories will change. The first time, it
proposes the initial rules from your code, and you confirm them. See [Rules of the game](#rules-of-the-game).

### `/quest:update`

Updates `quest` to the latest version and tells you what changed. See [Updating](#updating).

### What needs your confirmation

| Action | Behaviour |
|---|---|
| Creating Features and stories | Only after you agree |
| Closing a Feature | Never automatic: you are asked every time |
| Pushing and opening a pull request | Only after you agree |
| Postponing stories or deleting merged branches | Only after you agree |
| Declaring the playtest successful | Always yours |
| Merging | Always yours on GitHub; with local files, only after you agree |
| Creating the story branch, local commits, adding the `doing` label | Done as part of `/quest:us` |

## Scope limits

A warning appears only when a value goes **over** its limit.

| Key | Default | Measures |
|---|---|---|
| `systems` | 2 | Game systems touched by a story (estimate only) |
| `scenes` | 3 | `.tscn` files created or changed |
| `scripts` | 5 | `.gd` and `.cs` files created or changed |
| `lines` | 250 | Lines of code added or changed |
| `growth` | 1.5 | Actual lines divided by estimated lines |
| `storiesPerFeature` | 7 | Open stories in one Feature |
| `doing` | 1 | Stories in progress at the same time |
| `features` | 2 | Open Features that are not postponed and still have stories to do |

The defaults are starting points, not rules. To adjust them for one game, create `quest.json` next to `project.godot`
with only the values you want to change. The file is personal and stays out of version control:

```json
{
  "lines": 400,
  "features": 3
}
```

**What is counted.** Files that are not committed yet, including new ones, are part of the measurement. Test scripts
count like any other script.

**What is not counted.** `addons/`, `.godot/`, `*.import`, `*.uid` and deleted files are ignored. Scene files count as
files, but their lines do not, because the editor writes them.

**What it is compared with.** Changes are measured from the point where your branch left `main` or `master`. If you work
directly on that branch, they are compared with `origin`.

## Estimates

Each story ends with one line that the script can read. All fields are required:

```text
Estimate: systems=weapons, HUD; scenes=2; scripts=3; lines=150; multiplayer=no
```

| Field | Meaning | Value |
|---|---|---|
| `systems` | Game systems touched | Names separated by commas |
| `scenes` | Scenes created or changed | Whole number |
| `scripts` | Scripts created or changed | Whole number |
| `lines` | Lines of code added or changed | Whole number |
| `multiplayer` | Whether the story involves networking | `yes` or `no` |

The estimate is compared with the actual changes later, so it should not be edited once the work has started.

## GitHub conventions

| Concept | On GitHub |
|---|---|
| Feature | Issue of type `Feature`, or with the `feature` label where issue types are not available |
| User Story | Sub-issue of its Feature, of type `Task` where issue types are available |
| In progress | `doing` label |
| Postponed | `later` label; postponing a Feature also removes its stories from the counts |
| Branch | `us/<number>-<short-name>` |
| Pull request | Ends with `Closes #<number>`, so that merging it closes the story |

Commits, issues and pull requests are written without automatic signatures or co-author lines.

## Local files

The backlog can live in the game's repository instead of GitHub: no account, no network, and any Git server works,
because the files travel with the code. Choose it in `/quest:setup`, which creates the folder:

```text
my-game/
  project.godot
  backlog/
    README.md                    marks the folder as the backlog of quest
    1-grappling-hook.md          a Feature
    2-hook-pulls-the-player.md   a story of Feature 1
```

```text
---
type: story
feature: 1
status: open
---
# The hook pulls the player towards walls
```

| Concept | In the files |
|---|---|
| Feature, User Story | `type: feature` or `type: story`, with the number in the file name |
| In progress | The story is open and its branch `us/<number>-<short-name>` exists |
| Postponed, closed | `status: later`, `status: done` |
| Pull request | None: after the playtest and your confirmation, the branch is merged, and the story is closed with it |

You can edit the files by hand. If one is wrong, `quest` says which and why instead of ignoring it. Whoever can read the
repository can read its backlog. A backlog is not moved between GitHub and local files.

## Rules of the game

The backlog says what you want to do. The rules say what the game already does, so that you can tell whether a new idea
contradicts something, and what nobody has verified. They are optional: `/quest:setup` proposes them, and `/quest:rules`
starts them at any time, with GitHub or with local files.

They are Markdown files in the game's repository, one per game system:

```text
# Hook                                    rules/hook.md

## Range
The hook reaches walls up to 300 pixels away.
- Check: test tests/hook_range.gd
- Story: 2, 5
```

A story lists only what it changes:

```text
## Rules
- Added: hook / Range: the hook reaches walls up to 300 pixels away
- Changed: movement / Jump: no jumping while hooked
```

| When | What happens |
|---|---|
| `/quest:feature` | The idea is compared with the rules, and contradictions are reported before any code is written |
| `/quest:us` | Rules about logic become tests. After your playtest, the files are updated in the story's branch, so the merge makes them official |
| `/quest:rules` | Reports rules not verified, missing tests, repeated rules and finished stories whose rules were forgotten |

A check is a test, a playtest or `none`, which means not verified yet. `/quest:rules` makes sure that a test exists;
running it is part of `/quest:us`. How the game feels does not need rules.

## Language

You can talk to `quest` in any language and it answers in the same one. Everything it produces is in English:

- Features, stories, labels, branches, commits and pull requests, even when you describe the idea in another language or
  the repository already contains issues in another language.
- Names and comments in new code.
- Command output and the estimate line.

The only exception is text shown to the player, which follows the language of your game.

## Multiplayer

Networking multiplies the cost of a mechanic, so `quest` treats it as separate work: the mechanic is first built and
played locally, then synchronised in a story of its own.

Every multiplayer story must answer four questions before any code is written:

1. **Authority.** Which peer decides, and what does the server validate?
2. **Data.** What is synchronised, how often, and must it always arrive?
3. **Joining and leaving.** What does a late joiner see, and what happens when someone disconnects?
4. **Platforms.** Is the game also released on the web? ENet is not available there, so WebSocket or WebRTC is needed.

The [networking guide](plugins/quest/references/networking.md) covers Godot's high-level multiplayer API, transport selection, RPC
validation and testing with at least two instances.

## Verification

Before a pull request is proposed, `/quest:us` goes through these checks:

1. **Logic tests** for behaviour with a verifiable result, such as damage, scoring or saved games.
2. **Godot check.** C# projects are built first. The project is then imported and its main scene is started without a
   window, and the output is searched for errors. Godot's exit code alone is not trusted, because it can report success
   after a script error.
3. **Scope check** on the actual changes.
4. **Playtest**, carried out by you with the steps written in the story.

A check that could not run is reported as `NOT RUN`, never as passed. A successful Godot check covers
only what the main scene loads in its first moments; other scripts need tests or a playtest.

## Command-line reference

The skills run this script for you, but it can also be used directly from the game's folder:

```sh
node <path-to-quest>/plugins/quest/scripts/quest.mjs <command>
```

| Command | Purpose |
|---|---|
| `check` | Lists what is ready and what is missing |
| `setup` | Lists the Godot builds found on this computer |
| `setup --godot <path>` | Checks a Godot executable and saves its path in `~/.quest.json` |
| `estimate "<line>"` | Judges an estimate line |
| `estimate --us <n>` | Judges the estimate written in a story |
| `diff [--us <n>] [--base <ref>]` | Measures the work in progress, optionally against a story's estimate or another base |
| `backlog` | Lists open Features and stories and judges the workload |
| `rules [--us <n>]` | Shows the rules of the game and what to review, or compares one story with them |
| `godot` | Builds C# if present, then imports and starts the project |

Exit codes: `0` when the command completed, including when it reports scope warnings; `1` when the Godot check found
errors; `2` when something is missing or the command is not valid.

## Troubleshooting

| Symptom | Solution |
|---|---|
| `gh is not installed` | Run `/quest:setup`, then open a new terminal |
| `--type` or `--parent` is an unknown option | Update the GitHub CLI |
| `Godot check: NOT RUN` | Run `/quest:setup`. If the versions differ, choose the build your project uses: another one would convert the project files |
| `the git repository has no commits yet` | Make a first commit |
| `the backlog has files to correct` | Correct the files listed, as described in [Local files](#local-files) |
| `this game has no rules yet` | Run `/quest:rules` to start them, or ignore it: they are optional |
| `no base branch found` | The repository has no `main` or `master`; pass `--base <branch>` |
| `Estimate: missing or invalid` | Add or correct the estimate line in the story |

## Current limitations

- Issues, commits and command output are produced in English only (see [Language](#language)).
- The Godot check has been tried with Godot 4.7 on Windows. Other systems and C# builds are covered by automated tests
  only.
- The GitHub steps, from creating a Feature to merging the pull request of a story, have been tried on a private
  personal repository, not on one owned by an organization.
- The backlog lives on GitHub or in local files. Other services, such as GitLab, can host the code but not the backlog.
- The workflow is designed for one developer per game. It has no roles, assignments or approvals.
- Only Godot 4 is supported.
- With `codex`, the sandbox can ask for your permission before commands that use the network, such as `gh`, or that write
  to the Git repository.

## License

Released under the [MIT License](LICENSE).
