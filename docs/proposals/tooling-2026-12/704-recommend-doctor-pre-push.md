# #704 — Recommend `ds:doctor --fail-on-pending` in the pre-push hook

Status: **Approved** by the owner on 4 December 2026 with every recommendation ([`odd/tasks/tooling-702-705.md`](../../../odd/tasks/tooling-702-705.md) L3, "Sí, con las recomendaciones"). Implemented in T4; the [implementation record](#implementation-record-t4) lists what could not be verified.

[Issue #704](https://github.com/egdev6/egdev-design-system/issues/704), split from [#530](https://github.com/egdev6/egdev-design-system/issues/530) · contract it extends: [CLI manual §6.7](../../distribution/egdev-ds-cli.md#67-doctor-configuration-mcp-and-install) (Next steps) and [§7](../../distribution/egdev-ds-cli.md#7-upgrade-algorithm) step 11, the [CLI README](../../../packages/cli/README.md) and the [install guide](../../distribution/install.md)

Labels follow the manual: **[E]** is evidence observed in a cited file; **[I]** is a proposal or inference.

## Proposal in short

- `egdev-ds init` and `egdev-ds upgrade` print one more next step that recommends `ds:doctor --fail-on-pending` in the app's `pre-push` hook, worded for the hook manager they find: lefthook, husky, simple-git-hooks, or none.
- `init` always prints it, like the CI line. `upgrade` prints it only when no `pre-push` hook in range already mentions `ds:doctor`, the pattern S4b gave the CI line.
- The CLI **never writes a hook file, installs a hook or runs git**. The configuration usually lives outside the app folder, installing is a git action, and the owner's own repositories install hooks explicitly on purpose.
- The [install guide](../../distribution/install.md) gets the snippets, one per manager, in a new section "Run the doctor before every push".
- No new doctor check, flag, JSON field or exit-code change.

## Evidence

### Why CI alone is not enough [E]

- The issue's own case: Recado's CI workflows are disabled, so nothing enforces the guard there. Guasa has no doctor in CI either: its `.github/workflows` holds only `issue-lifecycle.yml` and `release.yml`, and it has no hook manager.
- Three consumers do run the flag in CI today: `nexo/.github/workflows/ci.yml:42` (`npm run ds:doctor -- --fail-on-pending`), `recado/.github/workflows/ci.yml:44` and `egdev-website/.github/workflows/ci.yml:32` (`pnpm ds:doctor --fail-on-pending`). The command to recommend exists and is already the merge check ([consumer-requests.md:85-88](../../distribution/consumer-requests.md)).
- `--fail-on-pending` turns only DS043 into an error; the local `ds:doctor` script stays warning-only for placeholders so drafts may hold them (manual §4 flags table).

### How the CI hint works today [E]

- `nextSteps()` prints `  Add ${doctorScript} to CI.` (`packages/cli/src/init.mjs:270-283`). `init` leaves `ciRunsDoctor` at its default `false`; `upgrade` passes `workflowRunsDoctor(project)` (`packages/cli/src/upgrade.mjs:692`, `packages/cli/src/detect.mjs:372`), which reads the `.github/workflows` of the app, its workspace root and its repository root, read only.
- Next steps appear only after a real, successful text run: never in `--json`, `--dry-run` or an already-current run (manual §7 step 11; `packages/cli/tests/ci-hint.test.mjs`).
- Guide steps for an ancestor `CONTRIBUTING.md` or `AGENTS.md` are single, text-only lines with a project-relative path (`  Add the consumer requests summary to ../../CONTRIBUTING.md.`; `init.test.mjs:248`). The hook step follows that shape.

### How the owner's repositories run hooks [E]

| Repository | Hook manager | Shape |
| --- | --- | --- |
| This repository | lefthook | `lefthook.yml`: `pre-push` with `commands.test` |
| Nexo | lefthook | `nexo/lefthook.yml` at the repository root: `pre-push`, `parallel: true`, `jobs` with `name`, `root: apps/hub/`, `run` |
| Recado | lefthook | `recado/lefthook.yml`: `pre-push`, `parallel: true`, `jobs` |
| egdev-website, Guasa | none | no hook files |

- Nexo's hook needs `root: apps/hub/` because the app is not the repository root: **the file is at the repository root, outside `<project>`**.
- Nexo and Recado install hooks by an explicit script, `"hooks:install": "lefthook install"` (`nexo/apps/hub/package.json:16`, `recado/package.json:14`), and both say in `lefthook.yml` that omitting `prepare` is deliberate. Nexo: "There is no `prepare` script on purpose: npm lifecycle scripts stay off, so installing dependencies never rewrites your Git hooks." Recado: "hook installation is an explicit step, not an automatic dependency lifecycle hook." Recado's `pnpm-workspace.yaml` also sets `allowBuilds: lefthook: false` with that reasoning.
- Nobody uses husky or simple-git-hooks, so those two snippets are **[I]** and T4 must confirm them against each tool's current documentation before shipping them.

### CLI boundaries that shape the design [E]

- §9.1: the CLI never spawns `git` and reads no `.git` data. §9.2: it spawns only the detected package manager. §9.3: every write target is inside `<project>`; reads outside it are an explicit list of ancestor files, read only.
- Activating a hook means writing into `.git/hooks`, setting `core.hooksPath`, or running the tool's own installer. All of those are git actions the CLI does not take.
- `docs/distribution/install.md` must hold **exactly one** fence whose info string is `sh`, and `scripts/package-release.test.mjs:1254-1256` runs it verbatim. The new section uses `yaml`, `json` and `text` fences.

## Design

### What is printed

One line after the CI line, 2-space indent like the other next steps. `<command>` is the app's package manager form of the script, as `doctorScript` is today: `pnpm ds:doctor --fail-on-pending` or `npm run ds:doctor -- --fail-on-pending`.

```text
  Add pnpm ds:doctor --fail-on-pending to the pre-push hook (lefthook: lefthook.yml).
  Add npm run ds:doctor -- --fail-on-pending to the pre-push hook (lefthook: ../../lefthook.yml).
  Add npm run ds:doctor -- --fail-on-pending to the pre-push hook (husky: .husky/pre-push).
  Add pnpm ds:doctor --fail-on-pending to the pre-push hook (simple-git-hooks: package.json).
  Add pnpm ds:doctor --fail-on-pending to a pre-push hook (no hook manager found; see https://github.com/egdev6/egdev-design-system/blob/main/docs/distribution/install.md#run-the-doctor-before-every-push).
```

- The path is project-relative with `/` separators, like the ancestor guide steps. The second line is Nexo's layout: the app is `apps/hub` and `lefthook.yml` sits two levels up.
- When a manager is found but its file lacks the `pre-push` entry, the same line applies; the owner creates the entry. For husky the path is `.husky/pre-push` even when that file does not exist yet.
- The line is a step, not a plan action: it never appears in `actions`, so `--json` is unchanged.

### Where it appears

| Command | Behavior |
| --- | --- |
| `init`, real run that wrote files | Always printed, after the CI line and before the guide steps and the `Review the diff before committing.` line. Same as the CI line: a re-run of `init` is reminded again |
| `init`, already at the release commit (`Already at …; no changes.`) | Unchanged: that path prints only guide steps and no CI line, so no hook line either |
| `upgrade`, real successful text run | Printed unless `hookRunsDoctor(project)` is true |
| `--dry-run`, `--json`, already-current runs | Nothing, as for every next step |
| `doctor`, `status` | Unchanged |

### Detection (read only, no new process)

Range: `<project>` up to its repository root, inclusive (the nearest `.git` ancestor), or `<project>` alone without one. This is the range the `CONTRIBUTING.md` and `AGENTS.md` steps use (§6.7), and a workspace root lies inside it.

| Manager | Signal in range | The `pre-push` definition | Counts as covered when |
| --- | --- | --- | --- |
| lefthook | `lefthook.yml`, `lefthook.yaml`, `.lefthook.yml` or `.lefthook.yaml` [I] | the top-level `pre-push:` block | a line of that block, outside a `#` comment, mentions `ds:doctor` |
| husky | a `.husky/` folder | `.husky/pre-push` | a line of that file, outside a `#` comment, mentions `ds:doctor` |
| simple-git-hooks | a `simple-git-hooks` key in a `package.json`, or `.simple-git-hooks.json` | its `pre-push` string | the string mentions `ds:doctor` |

- **Which manager to name:** the nearest directory with a signal wins; inside one directory the order is lefthook, husky, simple-git-hooks. A repository with several is rare; it gets the nearest.
- **Whether it is covered:** every definition of every manager in range is checked, not only the nearest. One mention is enough, as one workflow mention is for S4b.
- A mention in `pre-commit:` or in a comment does not count. A mention only in a script a hook calls (`.lefthook/pre-push/*`, a file `.husky/pre-push` sources) is not read: the line prints again, which is harmless and stops once the owner adds the command. Other lefthook extensions (`.json`, `.toml`) and JavaScript simple-git-hooks configs count as "no manager found" in v1 [I].
- Implementation: `detectHookManager(project)` and `hookRunsDoctor(project)` in `packages/cli/src/detect.mjs`, beside `workflowRunsDoctor`. Text only, no YAML parser: the `pre-push` block is the indented lines after an unindented `pre-push:`, the approach `pnpm-workspace.mjs` already takes. An unreadable file counts as no mention.

### Why print-only

1. The file is outside `<project>` in a monorepo (Nexo), and §9.3 does not let `init` write there. [#705](705-init-upgrade-in-workspaces.md) amends §9.3 for the workspace root's override and lockfile files only; hook files are not among them and should not become so.
2. A file does not activate anything. Activation needs `lefthook install`, husky's setup or `npx simple-git-hooks`, all git actions, and Nexo and Recado decided against automatic install.
3. Merging into an existing `pre-push` block (Nexo has two jobs there already) risks the "never overwrite existing hooks" rule. A printed line cannot overwrite anything.
4. A hook runs project code on every push. The owner should add it knowing so.

An opt-in `--hooks` flag that creates `lefthook.yml` only when none exists and the app is the repository root was considered. It would still need a manual `lefthook install`, so it adds a flag, a plan action and a golden for a partial result. It is listed as a decision, recommended against.

### What the hook does, as documented

- It fails on a doctor error or on a pending `<repo>#TBD-*` placeholder (DS043, through `--fail-on-pending`). Warnings never fail it: DS014 upgrade notices, DS049, DS052 and, if [#703](703-doctor-hand-written-values.md) lands, DS053.
- A branch whose allowlist still holds a `#TBD` placeholder cannot be pushed while the hook is on. File the Consumer request and replace the placeholder first, or push with `--no-verify`. This follows the merge-check semantics of [consumer-requests.md](../../distribution/consumer-requests.md): placeholders are drafts locally and failures at the merge gate.
- Bypass: `git push --no-verify`; lefthook also honors `LEFTHOOK=0` [I]. CI stays authoritative wherever it runs.
- Cost: `doctor` loads the project's `typescript`, the allowlist (it executes project code) and every guarded file. T4 measures a Nexo run and writes the number in the guide; an unexpectedly slow hook would change the recommendation.

## Documentation to change (T4)

### The install guide, proposed section

Add after `### doctor: check the app` in `docs/distribution/install.md`. It uses no `sh` fence.

````markdown
### Run the doctor before every push

CI is the merge check, but it is not always on: GitHub Actions can be disabled or unavailable. Run
the same check in the app's `pre-push` hook, so a push is refused locally when the guard finds an
error or an allowlist entry still holds a `<repo>#TBD-*` placeholder:

- pnpm: `pnpm ds:doctor --fail-on-pending`
- npm: `npm run ds:doctor -- --fail-on-pending`

Run it from the app folder. Warnings do not fail it. Placeholders do: file the Consumer request and
replace the placeholder before pushing, or push with `--no-verify` (lefthook also honors
`LEFTHOOK=0`). CI stays the authoritative check wherever it runs.

`egdev-ds init` prints this as a next step, and `egdev-ds upgrade` prints it until a `pre-push`
hook in the repository mentions `ds:doctor`. Neither command writes a hook file or installs a hook:
the configuration usually lives at the repository root, outside the app folder, and installing a
hook is a git action. Add it yourself:

| Hook manager | Where | Add |
| --- | --- | --- |
| lefthook | `lefthook.yml` at the repository root | a job under `pre-push` |
| husky | `.husky/pre-push` | one command line |
| simple-git-hooks | `simple-git-hooks` in the root `package.json` | a `pre-push` entry |
| none | | lefthook, as the EGDEV repositories use: add `lefthook` as a devDependency, add the file below, then run `lefthook install` once per clone (Nexo and Recado keep a `hooks:install` script for it and no `prepare`) |

lefthook: add the job to the `jobs` list when `pre-push` already exists (with the `commands` form,
add a command with the same `run` and `root`). `root` is the app folder relative to the
repository root; omit it when the app is the repository root.

```yaml
pre-push:
  jobs:
    - name: ds-doctor
      root: apps/hub/
      run: npm run ds:doctor -- --fail-on-pending
```

husky: append one line to `.husky/pre-push`, with the `cd` when the app is not the repository root.

```text
cd apps/hub && npm run ds:doctor -- --fail-on-pending
```

simple-git-hooks: add the entry, then run `npx simple-git-hooks` to apply it.

```json
{ "simple-git-hooks": { "pre-push": "cd apps/hub && npm run ds:doctor -- --fail-on-pending" } }
```
````

### Other documents

| File | Change |
| --- | --- |
| `docs/distribution/egdev-ds-cli.md` | Header amendments list: "the pre-push hook step of `init` and `upgrade` (§6.7, §7 step 11, §9.3), amendment `odd/tasks/tooling-702-705.md` S3 ([#704](https://github.com/egdev6/egdev-design-system/issues/704))". §6.7 "Next steps": a bullet with the five lines above and the rule that `init` always prints it and `upgrade` leaves it out when a `pre-push` hook already mentions `ds:doctor`. §7 step 11: the detection rule of the table above. §9.3: add "the hook configuration files of §7 step 11, from `<project>` up to its repository root (S3, #704, read only)" to the reads list. §13: AC29 and AC30 |
| `packages/cli/README.md` | The `init` and `upgrade` "Plan output" bullets that describe the next steps, and the `upgrade` safety bullets: one line each for the hook step and the read list |
| `docs/distribution/install.md` | The section above. Also extend the last sentence of the `doctor` subsection, "Add `ds:doctor` to the app's CI, on Node 24.", with a pointer to the new section by its anchor `#run-the-doctor-before-every-push` |
| `docs/distribution/consumer-requests.md` | After "Consumer CI runs `egdev-ds doctor <project> --fail-on-pending` as the merge check", one sentence saying the same command belongs in the `pre-push` hook, linking `install.md#run-the-doctor-before-every-push` |
| `packages/cli/CHANGELOG.md` | `## Unreleased`: the hook step. A change to the next-step output is a minor bump under 0.x (`docs/distribution/versioning.md:101-102`); it can share `0.11.0` with #703 |

Proposed acceptance criteria (continuing the numbering of the [#703 proposal](703-doctor-hand-written-values.md#documentation-to-change-t4); #705 starts at AC31):

| AC | Criterion | Test |
| --- | --- | --- |
| AC29 | `upgrade` prints the hook step only when no `pre-push` hook of lefthook, husky or simple-git-hooks in range mentions `ds:doctor` outside a comment, names the nearest manager with its project-relative path, and says `no hook manager found` otherwise; `init` always prints it after the CI line; no file is written and the only process started is the package manager | Unit `hook-hint.test.mjs` |
| AC30 | PRESERVE: the CI line, every JSON document, dry-run output, already-current output and every other next step are unchanged | Existing init, upgrade, ci-hint and resolves tests, with their golden next-step blocks updated |

## Tests (T4, test first)

Add `packages/cli/tests/hook-hint.test.mjs`, modelled on `ci-hint.test.mjs`, with the same fixtures and a fake installer:

1. `upgrade` prints the generic line, in npm and pnpm wording, when the repository has no hook configuration.
2. `lefthook.yml` at the repository root with the app at `apps/hub` (the Nexo layout): the line names `lefthook: ../../lefthook.yml`.
3. The `pre-push` block mentions `ds:doctor`, in `jobs` form and in `commands` form, in `.yml` and `.yaml`: no line.
4. A mention in `pre-commit:` or in a YAML comment does not count.
5. husky: `.husky/pre-push` without the command names husky; with it, no line; a commented command does not count.
6. simple-git-hooks: the key in the project and in the root `package.json`, and `.simple-git-hooks.json`; with and without the command.
7. Range: a hook file above the repository root is not read, and without a `.git` only `<project>` is read. A workspace root inside the range is read.
8. Several managers: the nearest is named; a mention in any of them suppresses the line.
9. `init` prints the line even when a hook already mentions `ds:doctor`, like the CI line.
10. `--dry-run`, `--json` and an already-current run print no hook line, and the JSON documents are byte-identical to the base for the same fixture.
11. The hook files, and every file not already written by the command, are byte-identical after the run, and the fake runner records no process but the package manager (AC16 style).
12. Unit tests for `detectHookManager` and `hookRunsDoctor`, one fixture per row of the detection table.

**Golden updates (expected, mechanical):** the line changes every real `init` and `upgrade` text run, so the shared `nextSteps` helpers in `init.test.mjs` and `upgrade.test.mjs` and the literal next-step blocks in `agents-init.test.mjs`, `upgrade-add.test.mjs`, `upgrade.test.mjs` and `resolves.test.mjs` gain the line. `ci-hint.test.mjs` filters on `to CI` and the new line does not contain it, so it passes unchanged and is the PRESERVE test for the CI line.

**Differential check** before finishing: `nextSteps()` is shared by `init` and `upgrade`. Run both commands on the existing fixtures against the base commit in a `mktemp -d` copy and against the change, with every hook signal absent; stdout must differ by exactly the one new line, and stderr and exit codes must match.

## Risks

- **Golden churn** in five test files, mechanical but wide.
- **Wrong "covered" answer.** Text detection can miss a hook defined through `extends`, a script folder or a JavaScript config, so the line prints once too often. It cannot wrongly suppress the line unless a `pre-push` block mentions `ds:doctor` without running it, for example inside a disabled job. That tradeoff favors printing.
- **husky and simple-git-hooks snippets are unverified** against live documentation, as nobody in the fleet uses them.
- **Draft branches.** The hook refuses a push that carries a `#TBD` placeholder. The guide documents the bypass; if the owner finds that too strict, `--fail-on-pending` can be dropped from the recommended command at the cost of the stated merge-gate parity.
- **Command growth.** If #703 reaches its second phase, the recommended command gains `--fail-on-hand-written`; a combined flag is the moment to decide.

## Owner decisions

- **D1 — Surface?** Recommended: a printed next step plus the install guide section. The CLI writes no hook file and installs no hook, because the file sits outside `<project>` and activation is a git action.
- **D2 — When is it printed?** Recommended: `init` always, `upgrade` only when no `pre-push` hook in range mentions `ds:doctor`, mirroring the CI line of S4b.
- **D3 — Which managers are detected?** Recommended: lefthook, husky and simple-git-hooks, named with the project-relative path; anything else gets the generic line.
- **D4 — Does the recommended command carry `--fail-on-pending`?** Recommended: yes, as the issue says, with the bypass and the draft-branch caveat documented.
- **D5 — Add a doctor check (a DS054 warning) when neither CI nor a hook runs the doctor?** Recommended: no. The CLI cannot see GitLab, other CI or a hook set up elsewhere, and a permanent warning would be noise.
- **D6 — Change the CI line to name `--fail-on-pending` too?** Recommended: no, leave `Add pnpm ds:doctor to CI.` as it is, because the local-script contract and the pinned tests stay untouched.
- **D7 — What does the no-manager line suggest?** Recommended: lefthook, which this repository, Nexo and Recado use, installed explicitly with `lefthook install` and no `prepare` script.
- **D8 — Scaffold a `lefthook.yml` behind an opt-in `--hooks` flag?** Recommended: no.
- **D9 — Keep hook files outside every write exception, including the workspace amendment of #705?** Recommended: yes; hook files are read only.
- **D10 — Release?** Recommended: a minor bump of `@egdev/cli`, sharing `0.11.0` with #703 when both ship together.

## Implementation record (T4)

- **As proposed:** `detectHookManager` and `hookRunsDoctor` in `detect.mjs`, text only and read only; the step printed by `init` always and by `upgrade` unless a `pre-push` hook in range mentions `ds:doctor`; the five line shapes; no hook file written, no hook installed, no `git`; the install guide section "Run the doctor before every push" with `yaml`, `text` and `json` fences only (the single `sh` fence is untouched); the manual, README and consumer-requests edits.
- **Golden updates:** the one new line is in the next-step blocks of `init`, `upgrade`, `agents-init`, `upgrade-add` and the new workspace tests, through one shared helper (`genericHookStep` in `tests/helpers.mjs`); two tests that slice the last N lines of stdout grew by one.
- **Verified offline:** the lefthook form (`jobs` items with `name`, `run` and `root`; the `commands` form; `LEFTHOOK=0`) against the lefthook 2.2.1 schema and binary this repository installs.
- **Not verified:** the **husky** and **simple-git-hooks** snippets. Neither tool is installed here and the session had no network, so they follow each tool's documented hook form from memory and the guide says so.
- **Not measured:** the cost of a `doctor` run on Nexo, which the draft asked T4 to write in the guide. Running it would execute the app's project code, which was not authorized; the guide tells the reader to time it on their own app instead.
- **Not done here:** no `packages/cli/CHANGELOG.md` entry and no version bump.
