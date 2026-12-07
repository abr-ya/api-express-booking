# CLAUDE.md

Project instructions for Claude Code. **The single source of truth is `AGENTS.md`**, which is imported below with an `@`-import and is therefore always pulled into the context in full.

@AGENTS.md

## Rules for working with the documentation

- **Do not duplicate the contents of `AGENTS.md` in this file.** Everything an agent needs to know about the project lives in `AGENTS.md`; this file only holds what is specific to Claude Code.
- When `AGENTS.md` changes, edit it — not this file. This file only needs updating when Claude Code-specific rules appear.
- `README.md` is user documentation (for humans), `AGENTS.md` is a technical memo (for agents). Do not mix them: an API change usually requires touching both, but the files have different purposes.

## Claude Code specifics in this project

- **CLI version.** Claude Code `2.1.296` is installed (`AGENTS.md` support starts at `v2.1.277`). If `AGENTS.md` was not picked up automatically in a session, the import above will still pull it in.
- **The `@AGENTS.md` import is relative** to the directory of `CLAUDE.md`, i.e. the project root. There is no need to change the path.
- **No duplication.** With an `@`-import the contents of `AGENTS.md` are substituted once, not read both by the import and separately.
- **A missing import is skipped silently** — if `AGENTS.md` is renamed or deleted, the file simply stops being loaded with no explicit error. Check that it is still there if the instructions "disappear".
- **Project memory.** `AGENTS.md`, `README.md`, and this file are tracked by git and committed. Before pushing changes, make sure `git status` shows the expected set of files — otherwise new documentation never reaches the repository.
