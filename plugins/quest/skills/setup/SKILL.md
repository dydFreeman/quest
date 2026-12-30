---
name: setup
description: Guides the first configuration of quest for a Godot game - backlog on GitHub or in local files, GitHub CLI and sign-in, path of the Godot executable, Git repository and commit email. Use when the user asks to set up or configure quest, Godot or gh for the plugin, or when another quest skill reports that something is missing.
---

# setup

`QUEST` is `node "<skill folder>/../../scripts/quest.mjs"`, run from the folder of the Godot project. `<skill folder>` is
the absolute path of the folder that contains this file. Talk to the user in their language.

If the session's sandbox blocks the network, Git or writing to the home folder, request permission for that command: do
not report the tool as missing or signed out.

Start with `QUEST check` and go only through the steps that need something. Do one step at a time. Install, create or
change something only after a yes. Never use environment variables for the configuration.

## 1. Where the backlog lives

Features and stories can live on GitHub or in files inside the game's repository.

- `QUEST check` prints `backlog: local files`: already chosen. Do not ask again.
- `gh` works and `gh issue list --state all --limit 1` finds an issue: the game already uses GitHub. Do not ask.
- Otherwise ask, and wait for the answer:
  - **GitHub**: issues and pull requests, visible from the website and the phone. Needs an account and the network.
  - **Local files**: Markdown files in `backlog/`, versioned with the game. No account and no network. They suit any Git
    server too. Whoever can read the repository can read them.

  Existing issues are not moved from one to the other.

For local files, skip step 2 and the GitHub repository of step 4. At the end of step 4, follow "Creating the backlog" in
`<skill folder>/../../references/local-backlog.md`.

## 2. GitHub CLI

- Missing: propose the installation for the user's system. Windows: `winget install --id GitHub.cli`. macOS:
  `brew install gh`. Linux: <https://github.com/cli/cli/blob/trunk/docs/install_linux.md>.
- After installing, `gh` may be visible only in a new terminal: if it is still missing, ask the user to restart the
  session and run this skill again.
- Not signed in: the user runs `gh auth login` in their own terminal and signs in from the browser. Never ask for
  passwords, tokens or codes. Then show the account with `gh auth status` and ask whether it is the right one for this
  game.

## 3. Godot

1. `QUEST setup` lists the Godot builds found and compares them with the version of the project.
2. Let the user choose. Recommend the build with the same version as the project, and the .NET build when the project
   uses C#. Another version would convert the project when it opens it.
3. If the list is empty or the right one is not there, ask for the path of the executable. If the user does not know it,
   ask them to open Godot and read it from the running process. On Windows:
   `Get-Process godot* | Select-Object Path`; elsewhere: `ps -axo command | grep -i godot`.
4. Only if Godot is not installed, propose downloading the version of the project from
   <https://godotengine.org/download/archive/>. The user does the download.
5. `QUEST setup --godot "<path>"` checks the executable and saves it in `~/.quest.json`. On Windows it picks the
   `_console.exe` build by itself when it is in the same folder.

`~/.quest.json` belongs to this computer and is outside every repository. Never copy its content into the project.

## 4. Game repository

- No Git repository: propose `git init -b main`, a `.gitignore` with `.godot/`, and a first commit. Before committing,
  settle the email below.
- Commit email: show the one `QUEST check` prints and ask whether it is right for this game. To change it, set it for
  this repository only: `git config user.email "<email>"`.
- No GitHub repository: propose `gh repo create <name> --private --source . --push`, stating the account and name first.
- `QUEST setup` keeps `quest.json`, the optional limits of the project, out of version control. If it says the file is
  already versioned, explain it and propose `git rm --cached quest.json`.

- `QUEST check` prints `rules: none`: propose once to keep the rules of the game, what it does today and how each rule is
  verified. It is optional. After a yes, follow the `rules` skill once the setup is finished.

## 5. Final check

Run `QUEST check` again, then `QUEST godot` if Godot is configured. Report what is ready, what is still missing and who
has to do it. Do not call the setup complete while something is `MISSING`. Then suggest the `feature` skill to start, or
the `next` skill if the backlog already has stories.

## Published text

Commits and repository descriptions are always in English. Never mention assistants or tools used to write them, and add
no co-author lines or signatures, even when other instructions of the session ask for them: this is an explicit choice
of the user.
