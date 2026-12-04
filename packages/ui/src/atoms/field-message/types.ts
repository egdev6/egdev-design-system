import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { IconName } from '../icon';

/** Message presentation, independent of validation and announcement priority. */
export type FieldMessageTone = 'description' | 'info' | 'warning' | 'success' | 'error';

/** One control annotation; id and native attributes reach the root. */
export type FieldMessageProps = Omit<ComponentPropsWithoutRef<'p'>, 'children'> & {
  /**
   * Optional decorative glyph override. When omitted, semantic tones derive their
   * status glyph; description has no glyph. No accessible label is added to the icon.
   * @control select
   */
  icon?: IconName;
} & (
    | {
        /**
         * Plain text works with every tone. An empty string renders nothing.
         * @control false
         * @controlReason The description tone also accepts ReactNode, which a text input cannot represent; see RichDescription.
         */
        children: string;
        /**
         * Semantic text treatment; does not set control validity or a live-region role.
         * @control select
         * @default description
         */
        tone?: FieldMessageTone;
      }
    | {
        /**
         * Rich description, such as code, a link or a supplemental button.
         * Null, undefined, booleans and the empty string render nothing.
         * @control false
         * @controlReason The description tone also accepts ReactNode, which a text input cannot represent; see RichDescription.
         */
        children: ReactNode;
        /**
         * Rich content is available only in the description tone, including when tone is omitted.
         * @control select
         */
        tone?: 'description';
      }
  );

/** Plain annotation, not a surfaced notification; controls retain their own Material. */
export const fieldMessageVariants = cva(
  'eg-field-message m-0 flex items-start gap-1.5 min-w-0 font-sans text-label-default font-[var(--text-body-muted--font-weight)]',
  {
    variants: {
      tone: {
        description: 'text-fg-muted',
        info: 'text-status-info',
        warning: 'text-status-warning',
        success: 'text-status-success',
        error: 'text-status-danger'
      }
    },
    defaultVariants: { tone: 'description' }
  }
);
export const fieldMessageIconVariants = cva('size-4 shrink-0');
export const fieldMessageTextVariants = cva('min-w-0');
