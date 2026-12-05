# Follow-ups #708, #709, #711

Owner request 2026-12-05: "seguimos" (after being offered #708, #709 and #711).

## Specs

- S1 (#711): "`egdev-ds init` writes an agent instructions block (AGENTS.md) that names the MCP server command as `node node_modules/@egdev/mcp/dist/index.js` ... In an npm workspace app, npm hoists `@egdev/mcp` to the workspace root, so that command is wrong from the app." Need: "Make the block's MCP command correct for every layout: either word it generically (point agents to the server configured in `.mcp.json`) or make `planGuides` workspace-aware and write the resolved path." New scaffolds only; existing blocks are never rewritten.
- S2 (#708): "A token family for stacking layers (for example base, raised, sticky, overlay, modal, toast, tooltip) that components and apps can use instead of raw numbers. When it ships, add a `z-index` class to DS053 so raw values outside `themeDirectory` warn like the other classes." Needs a token proposal and owner confirmation (new tokens).
- S3 (#709): "Enrich the artifact (schema-compatible where possible): enum value lists for every enum prop, a one-line summary per component, catalog status (composition, absorbed, family, retired) with replacement / legacy name / spec path, and prop-naming meanings and aliases. Mind the 768 KiB artifact size test (about 45.7 KB headroom on system 0.26.1)."

## Tasks

- T1 — S1 #711 implementation — worker — in progress
- T2 — S2 #708 proposal (docs only) — worker — in progress
- T3 — S3 #709 proposal (docs only) — worker — in progress
- T4 — owner approval batch (#708, #709) — parent — pending
- T5 — implementation #708, #709 — workers — pending
- T6 — integration, Verify, PR, release, close issues — parent — pending

## Log

- L1: Owner 2026-12-05: "seguimos".
