import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { bandBodyVariants, bandHeadVariants } from '../module-card/types';

/** Unbanded panel or a separate tonal head. */
export type SectionPanelVariant = 'default' | 'banded';
/** Native heading rank, independent of typography. */
export type SectionPanelLevel = 1 | 2 | 3 | 4 | 5 | 6;

type SectionPanelNativeProps = Omit<
  ComponentPropsWithoutRef<'section'>,
  | 'children'
  | 'title'
  | 'role'
  | 'tabIndex'
  | 'contentEditable'
  | 'dangerouslySetInnerHTML'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-disabled'
  | 'aria-selected'
  | 'aria-pressed'
  | 'aria-live'
>;

/** Passive named section. className merges last for outer layout only, not for appearance or parts. */
export type SectionPanelProps = SectionPanelNativeProps & {
  /**
   * Visible heading and complete region name. A blank title warns in development and renders nothing.
   * @control text
   */
  title: string;
  /**
   * Native heading rank only. Invalid ranks fall back to 2; typography never changes with rank.
   * @default 2
   * @control select
   */
  level?: SectionPanelLevel;
  /**
   * Optional context above the title, outside the accessible name. Blank or non-string input is omitted.
   * @control text
   */
  eyebrow?: string;
  /**
   * Regular inset panel or separate tonal head. Invalid values use the regular treatment.
   * @default default
   * @control select
   */
  variant?: SectionPanelVariant;
  /**
   * Free body content. Consumers own the controls inside.
   * @control false
   * @controlReason ReactNode content is not serializable; see Default and Banded for body examples.
   */
  children: ReactNode;
};

export const sectionPanelVariants = cva('eg-section-panel flex flex-col', {
  variants: { variant: { default: 'gap-4 p-5', banded: '' } }
});
export const sectionPanelHeadVariants = cva('eg-section-panel__head', {
  variants: { variant: { default: '', banded: bandHeadVariants() } }
});
export const sectionPanelBodyVariants = cva('eg-section-panel__body', {
  variants: { variant: { default: '', banded: ['flex flex-col', bandBodyVariants()] } }
});
