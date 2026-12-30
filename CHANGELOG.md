# Changelog

What changes for people who use `quest`, newest version first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [0.5.0] - 2026-12-30

### Added

- The backlog can live in Markdown files inside the game's repository, without GitHub, an account or the network.
  `/quest:setup` asks which one you prefer. Games that already use GitHub keep working as before.
- `/quest:rules` and the optional `rules/` folder: what the game does today, how each rule is verified and which stories
  shaped it. New ideas are compared with the rules, and every finished story keeps them up to date.

## [0.4.0] - 2026-12-30

### Added

- `/quest:update`, which updates the plugin when you ask and tells you what changed.
- This changelog, and instructions for updating in the README.

## [0.3.1] - 2026-12-30

### Added

- When all the stories of a Feature are closed, `/quest:next` and `/quest:us` ask whether to close it, keep it open or
  add stories. A Feature is never closed without your confirmation.
- `/quest:feature` proposes adding stories to an open Feature when the idea extends it.

### Changed

- Features whose stories are all closed no longer count towards the `features` limit.

## [0.3.0] - 2026-12-30

### Added

- `/quest:setup`, a guided configuration of the GitHub CLI, Godot and the game's repository.
- `setup` command in the script, which finds the Godot builds on the computer and saves the chosen one in
  `~/.quest.json`.

### Changed

- **Action needed:** the `GODOT` environment variable is no longer read. Run `/quest:setup` to save the path of Godot.
- The Godot check does not run when the version of Godot differs from the one of the project, because importing would
  convert the project files.
- `/quest:setup` keeps `quest.json` out of version control in the local clone.

## [0.2.0] - 2026-12-29

### Added

- Support for the `codex` command, with the same skills.
- MIT license.

### Changed

- Issues, commits, pull requests and new code are always in English, whatever language you write in.

## [0.1.0] - 2026-12-29

### Added

- First version, with the `/quest:feature`, `/quest:us`, `/quest:scope` and `/quest:next` skills and the measurement
  script.
