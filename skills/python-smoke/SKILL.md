---
name: python-smoke
description: Run a quick Python smoke check for a script or module. Use when verifying an example still imports/runs.
---

# Python smoke

1. Prefer the project venv if present.
2. Run the smallest command that proves the entrypoint works.
3. Paste only the failing traceback tail if it breaks.
4. Do not install heavy extras unless required.
