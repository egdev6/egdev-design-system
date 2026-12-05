import { z } from 'zod';
import type { Artifact } from '../artifact.js';
import { answer } from '../capability/answer.js';
import { buildIndex, type CapabilityIndex } from '../capability/build-index.js';
import type { FindCapabilityArgs } from '../capability/types.js';
import type { ToolOutcome } from './outcome.js';

export const findCapabilityDescription =
  'Check whether the installed EGDEV design system already offers a component, prop, variant value, composition or token for a need, before you write custom UI or ask for a design-system change. Offline and deterministic: it matches names, component summaries, prop names and descriptions, variant values, catalog rows and token names in the installed artifact, with no network and no model. Pass a free-text `need` and/or exact hints (`component`, `prop`, `variant`, `register`). `available: true` means a strong match exists, not that it meets your need: confirm it with `get_component`. `available: false` means no strong match in the artifact; read `status`, `caveats` and `guidance`, which can point to a documented composition or to a consumer request.';

export const findCapabilityInput = {
  need: z
    .string()
    .min(1)
    .max(300)
    .optional()
    .describe(
      "What the interface must do, in plain words (for example 'progress bar' or 'status next to a card title'). Up to 300 characters."
    ),
  component: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe(
      "Exact component name to check (for example 'Button'). Combine with `prop` and `variant` to test a specific claim."
    ),
  prop: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe("Prop name to check on that component or its parts (for example 'variant')."),
  variant: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe("Variant value to check for that prop (for example 'danger')."),
  register: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe("Visual register that scopes token values and register-aware components (for example 'pulso').")
};

export const missingHintMessage = 'find_capability needs at least one of need, component, prop or variant';

// The index is built on the first call and reused for the life of the server instance. `register` alone is not
// a query.
export function createFindCapability(data: Artifact): (args: FindCapabilityArgs) => ToolOutcome {
  let index: CapabilityIndex | undefined;
  return (args) => {
    if (
      args.need === undefined &&
      args.component === undefined &&
      args.prop === undefined &&
      args.variant === undefined
    ) {
      return { ok: false, message: missingHintMessage };
    }
    index ??= buildIndex(data);
    return { ok: true, value: answer(index, args) };
  };
}
