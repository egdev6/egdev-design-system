import { z } from 'zod';
import { type Artifact, versionBlock } from '../artifact.js';
import {
  collectWarnings,
  type DraftArgs,
  findProblems,
  normalizeArgs,
  normalizeIssueLink,
  slugOf,
  summaryFor,
  TITLE_PREFIX
} from '../request/checks.js';
import { consumerRequestForm, renderBody } from '../request/form.js';
import type { ToolOutcome } from './outcome.js';

export const draftConsumerRequestDescription =
  "Draft a design-system Consumer request issue (title and Markdown body) in the exact shape of the repository's Consumer request form, so you can follow the consumer-request flow without leaving the session. Read-only: it never opens, edits or comments on an issue and sends nothing anywhere. Show the draft to the user and file it only with their approval. Describe the interface outcome, not a solution: the design system decides the solution. Run `find_capability` first and draft only when the need is not already covered. It cannot search GitHub: set `duplicateSearchDone` only after you searched open and closed issues in egdev6/egdev-design-system.";

export const draftConsumerRequestInput = {
  consumerApp: z.string().min(1).max(100).describe("Name of the consumer app (for example 'Nexo hub')."),
  outcome: z
    .string()
    .min(1)
    .max(4000)
    .describe(
      'What the interface must do for the app, in plain words. Do not name a component, prop, variant or other solution.'
    ),
  consumerIssue: z
    .string()
    .min(1)
    .max(300)
    .describe("Issue in the consumer app's repository: an https URL or owner/repo#number."),
  mitigation: z
    .string()
    .max(4000)
    .optional()
    .describe(
      'Optional. Current mitigation, its code marker and its allowlist entry; see `pendingPlaceholder` in the result.'
    ),
  summary: z
    .string()
    .max(80)
    .optional()
    .describe(
      "Optional short phrase for the issue title, verb first (for example 'show a status next to a card title'). Derived from the outcome when omitted."
    ),
  duplicateSearchDone: z
    .boolean()
    .optional()
    .describe(
      'Set true only after searching existing issues in egdev6/egdev-design-system and finding no duplicate. Defaults to false: the box stays unchecked.'
    ),
  understandsDsDecides: z
    .boolean()
    .optional()
    .describe(
      'Set true to confirm that the design system decides the solution using CATALOGACION.md. Defaults to false: the box stays unchecked.'
    )
};

const NEXT_STEPS = [
  'Show this draft to the user and file it only with their approval; this tool does not open issues.',
  `Open ${consumerRequestForm.formUrl} and paste each section into the matching field; the form applies the enhancement label.`,
  consumerRequestForm.note[0] ?? '',
  'Until the issue exists, mark affected code with pendingPlaceholder.codeMarker and an issue-backed allowlist entry; replace the placeholder with the real issue number before merging.',
  consumerRequestForm.note[1] ?? '',
  'The text is posted in egdev6/egdev-design-system: keep private or confidential details out.'
];

// Pure text in, pure text out: it never opens, edits or comments on an issue, and it cannot search GitHub, which
// is why the two pre-flight boxes default to unticked and raise a warning instead of being ticked for the agent.
export function draftConsumerRequest(data: Artifact, args: DraftArgs): ToolOutcome {
  const input = normalizeArgs(args);
  const problems = findProblems(input);
  if (problems.length > 0) {
    return { ok: false, message: `Invalid consumer request: ${problems.join('; ')}` };
  }
  const link = normalizeIssueLink(input.consumerIssue) ?? input.consumerIssue;
  const { summary, derived } = summaryFor(input);
  const slug = slugOf(summary);
  return {
    ok: true,
    value: {
      designSystem: versionBlock(data),
      title: `${TITLE_PREFIX}${summary}`,
      body: renderBody({ ...input, consumerIssue: link }),
      labels: [...consumerRequestForm.labels],
      formUrl: consumerRequestForm.formUrl,
      complete: input.duplicateSearchDone && input.understandsDsDecides,
      warnings: collectWarnings(input, link, derived),
      pendingPlaceholder: {
        slug,
        codeMarker: `// TODO(egdev-design-system#TBD-${slug}): Replace with the design-system solution once released.`,
        allowlistIssue: `<localRepo>#TBD-${slug}`
      },
      nextSteps: [...NEXT_STEPS]
    }
  };
}
