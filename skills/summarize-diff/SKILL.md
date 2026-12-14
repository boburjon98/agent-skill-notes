---
name: summarize-diff
description: Summarize a git diff in plain language. Use when the user asks what changed in the working tree or a PR.
---

# Summarize diff

1. Run `git diff` (and `git status` if needed).
2. Group changes by file purpose, not by every hunk.
3. Call out risk: migrations, auth, public API.
4. Keep it under ~12 lines unless asked for detail.
