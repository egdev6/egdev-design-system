# Tooling follow-ups: #702, #703, #704, #705

Owner request 2026-12-04: "si, vamos con ellas" (the four open tooling issues). Each needs a spec before implementation; #705 also needs an owner-approved amendment of the CLI contract §9.3.

## Specs

- S1 (#702): `@egdev/mcp` gains "A capability lookup tool: "is there a component, variant or prop for X?", returning the DS option or an explicit "not available"" and "`draft_consumer_request`: produce the issue text in the Consumer request form's shape, so an app agent follows the flow without leaving its session." Read-only and offline like the current server (get_component, get_design_system_md, get_material_recipe).
- S2 (#703): `egdev-ds doctor` "Warn when app CSS uses hand-written values (colors, `px`, font weights, `z-index`) instead of `@egdev/tokens` variables. Start as a warning; make it an error later. Findings resolve by using tokens or by an allowlist entry tied to an issue, like the other guard checks." Scope to decide: which properties, `themeDirectory` exemption, false-positive policy.
- S3 (#704): "Recommend running `ds:doctor --fail-on-pending` in each consumer app's `pre-push` hook as well as in CI, so enforcement does not depend on GitHub Actions being available." Candidate surfaces: `egdev-ds init` scaffolding, init/upgrade next steps, docs/distribution.
- S4 (#705): "Let `init` and `upgrade` run for an app that is one package of a pnpm or npm workspace: write the `@egdev/*` overrides where the package manager requires them (root `pnpm-workspace.yaml` for pnpm, root `package.json` `overrides` for npm), with paths relative to that root; keep vendored tarballs under the app (`<app>/vendor/egdev`); run the install from the workspace root and update the root lockfile." Conflicts with §9.3 ("every write target resolves inside `<project>`"): needs an owner-approved amendment.

## Tasks

- T1 — S1 MCP proposal (docs only) — worker — done (14 decisions)
- T2 — S2–S4 CLI proposals (docs only) — worker — done (13 + 10 + 14 decisions)
- T3 — owner approval batch — parent — done (L3)
- T4 — implementation (MCP; CLI) — workers — done
- T5 — integration, Verify, PR, release, close issues — parent — in progress (integration green)

## Log

- L1: Owner 2026-12-04: "si, vamos con ellas" (after being offered #702, #703, #704, #705).
- L2: Parent ran #705 step 0 with real npm 11.19.1: root-relative file: override fails (ENOENT app/app/…); app-relative file:./vendor/egdev/<file> works incl. a transitive dependency; recorded in the 705 proposal. The #604 doctor npm override rule accepts the failing form — revisit in T4.
- L3: Owner 2026-12-04 approved the batch with all recommendations: #702 "Sí, con las recomendaciones" (incl. D2 amend #346 to seven tools; D12 ship on current artifact, enrichment as a separate issue); #703 "Aprobar, sin z-index por ahora" (layer scale as a separate issue); #704 "Sí, con las recomendaciones"; #705 "Sí, pnpm y npm" (app-relative npm overrides per step 0; fix the #604 doctor npm override rule).
- L4: Follow-ups opened: https://github.com/egdev6/egdev-design-system/issues/708 (z-index layer scale, from #703 D3) and https://github.com/egdev6/egdev-design-system/issues/709 (artifact enrichment, from #702 D12).
- L5: #702 implemented (101/101 MCP tests). Step 0: GitHub renders ticked boxes as lowercase [x] and the body ends with one newline (template corrected). Integration patches kept in /var/tmp/patches-702-uWc2Z3 (mcp-packed test cases, consumer_request.yml comment, D13 metadata as its own commit); consumer-requests.md paragraph is in the proposal.
- L6: CLI worker done (376/376). DS053 real fleet run: Nexo 15 (font-weight), Recado 1, Quorb 268 (spacing 97, color 64, font-size 61, radius 26, weight 19; its src/styles.css is outside themeDirectory), website 0. Warning only; notify Quorb at release. Parent applied the mcp-packed test and consumer_request.yml comment patches.
- L7: Integration (T5) green: 4924 tests, CLI 376, MCP 101, consumers 12 (AC37 pnpm+npm with real package managers). Found: (a) npm workspace bug — init writes app/.mcp.json with node_modules/@egdev/mcp/... but npm hoists @egdev/mcp to the root (DS050); fix in scope of #705: resolve the actual install path from the app; (b) test:mcp:packed fails locally because the temp consumer runs pnpm 11 against a pnpm 10 store path (pre-existing; CI does not run it) — pin packageManager in the temp consumer.
- L8: DS050 fixed (mcpEntry: npm workspace apps get ../node_modules/... ; pnpm/single-package unchanged; CLI 383/383; AC37 npm clean). test:mcp:packed pins the repo pnpm. install.md note added. Follow-up #711: AGENTS block MCP path in npm workspace apps.
