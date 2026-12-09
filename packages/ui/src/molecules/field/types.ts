import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';
import type { FieldMessageTone } from '../../atoms/field-message';

/** Placement of one control relative to its label; not a keyboard orientation. */
export type FieldLayout = 'stacked' | 'choice' | 'choice-trailing';

/** Consumer-derived text length and limit; Field never validates the control value. */
export type FieldCounter = {
  /** Current text length.
   * @control number
   */
  value: number;
  /** Maximum text length; exceeding it changes counter tone only.
   * @control number
   */
  max: number;
};

/**
 * Coordinates one compatible control with its name and descriptions, without owning its value.
 * Root className supports outer grid placement, margins and width only, merged last with cn.
 * A root-scoping class may target eg-label, eg-field-message and eg-field-readout in any Field layout
 * for token-backed font family, size, weight and line-height; not colors, geometry or control parts.
 * The row scale for eg-label and eg-field-readout uses --text-row-label, --text-row-label--line-height
 * and --text-row-label--font-weight.
 * For eg-field-message, use --text-row-description, --text-row-description--line-height and --text-row-description--font-weight.
 * CSS layer and specificity determine precedence for scoped rules; cn only merges utilities.
 * No Field ref or asChild API; the child keeps its own ref through Radix Slot.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type FieldProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  /** Required control name, even when visually hidden.
   * @control text
   */
  label: string;
  /**
   * Exactly one compatible control element; no Fragment. Stacked supports Input, Textarea, Select,
   * Slider, Checkbox, Switch and ShortcutRecorder. Choice layouts are for Checkbox or Switch.
   * Slot preserves child-first description ids and explicit child aria-invalid precedence.
   * With an error, omit aria-invalid entirely or supply true/'true'; explicit undefined,
   * null, false and other conflicting values are unsupported. Slider also needs its own label.
   * @control false
   * @controlReason ReactElement is not serializable; see WithInput, WithSelect, WithTextarea, WithSlider and choice stories.
   */
  children: ReactElement;
  /** Help text; replaced by a non-empty error. Omitted when absent or empty.
   * @control text
   */
  hint?: string;
  /** Presentation of the hint only; a non-empty error always takes precedence.
   * No tone changes control validity or creates a live region.
   * @default description
   * @control select
   */
  hintTone?: Exclude<FieldMessageTone, 'error'>;
  /** Consumer validation message; a non-empty string marks the compatible control invalid.
   * No live announcement or validation logic; an empty string is treated as absent.
   * @control text
   */
  error?: string;
  /**
   * Secondary description content, visible even with an error. Interactive content stays
   * separately focusable after the control; never put the only route to an action here.
   * @control false
   * @controlReason ReactNode cannot be represented by a scalar control; see WithAside.
   */
  aside?: ReactNode;
  /** Consumer-derived length and limit, shown alone on the stacked bottom row; never invents an error.
   * @control false
   * @controlReason Structured FieldCounter is not a scalar control; see Counter and Invalid.
   */
  counter?: FieldCounter;
  /** Visible current value in a linked output; omitted in either choice layout or when absent.
   * @control text
   */
  readout?: string;
  /** Keep the required label accessible while removing it from visual layout.
   * @default false
   * @control boolean
   */
  hideLabel?: boolean;
  /** Label above the control, or beside a Checkbox/Switch. Choice omits readout and counter.
   * Choice-trailing places the label and message before the control.
   * @default stacked
   * @control select
   */
  layout?: FieldLayout;
};

/** No surface paint: the control atom owns its Material treatment. */
export const fieldVariants = cva('eg-field group min-w-0 font-sans', {
  variants: {
    layout: {
      stacked: 'flex flex-col gap-1.5',
      choice: 'grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 min-h-9 pointer-coarse:min-h-14',
      // The root places the control (a Radix button) beside the label row without classing it; not
      // :last-child, because Radix appends a hidden native input inside forms and during SSR.
      'choice-trailing':
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 min-h-9 [&>button]:row-start-1 [&>button]:col-start-2'
    }
  },
  defaultVariants: { layout: 'stacked' }
});

/** Dim the label row and error wrapper once, without reacting to disabled controls in the aside. */
const disabledPart = 'group-has-[:is(:disabled,[data-disabled]):not([data-field-aside]_*)]:opacity-45';

/** Label owns typography; this wrapper owns alignment, choice cursor and disabled opacity. */
export const fieldLabelRowVariants = cva(['flex justify-between gap-2', disabledPart], {
  variants: {
    layout: {
      stacked: '',
      choice: 'col-start-2 row-start-1 cursor-pointer',
      'choice-trailing': 'col-start-1 row-start-1 cursor-pointer min-w-0'
    }
  },
  defaultVariants: { layout: 'stacked' }
});

/** The trailing choice label itself supplies the coarse-pointer activation target. */
export const fieldLabelVariants = cva('', {
  variants: {
    layout: {
      stacked: '',
      choice: '',
      'choice-trailing': 'grow flex items-center min-w-0 pointer-coarse:min-h-14 wrap-anywhere'
    }
  },
  defaultVariants: { layout: 'stacked' }
});

/** Hint and aside keep their normal contrast; only the error wrapper follows control dimming. */
export const fieldMessageVariants = cva('min-w-0', {
  variants: {
    dim: { true: disabledPart },
    layout: { stacked: '', choice: 'col-start-2', 'choice-trailing': 'col-start-1' }
  },
  defaultVariants: { layout: 'stacked', dim: false }
});

/** Stacked bottom row: the message takes the start and the counter the end, like the label/readout row. */
export const fieldFooterRowVariants = cva('flex justify-between gap-2');

/** The counter keeps its normal contrast; over-limit tone does not create error semantics. */
export const fieldCounterVariants = cva(
  'ml-auto shrink-0 text-label-default tabular-nums text-fg-muted data-[state=over]:text-status-danger'
);

/** Visible readout inherits disabled opacity from the label-row wrapper only. */
export const fieldReadoutVariants = cva('eg-field-readout text-label-default tabular-nums text-fg-default');
