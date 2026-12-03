import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { AppShellMessages } from '../app-shell';

/** Structural page frame. The supplied content must not contain another main landmark. */
export type WebTemplateProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'content' | 'role' | 'style' | 'dangerouslySetInnerHTML'
> & {
  /**
   * Consumer page header; nullish values omit the host. Outside Pulso, the host reserves `--nav-height`.
   * With `data-eg-register="pulso"` on the document root, the host reserves no clearance.
   * The first content after a fixed TopBar must provide its own clearance in Pulso,
   * for example with `<SectionShell height="viewport">`.
   * @control false
   * @controlReason ReactNode content is not serializable; see the Full story.
   */
  topBar?: ReactNode;
  /** Content of the owned main landmark, without another main.
   * @control false
   * @controlReason ReactNode content is not serializable; see the Full story.
   */
  content: ReactNode;
  /** Consumer footer rendered without another wrapper.
   * @control false
   * @controlReason ReactNode content is not serializable; see the Full story.
   */
  footer?: ReactNode;
  /** Localized skip link text; omitted entries use Skip to content.
   * @control false
   * @controlReason Structured message dictionary is not serializable; see the Localized story.
   */
  messages?: AppShellMessages;
};
export const webTemplateVariants = cva('eg-web-template');
/** Lifts the focused skip row above the fixed TopBar (z-10) so keyboard focus is never obscured (WCAG 2.4.11). */
export const webTemplateSkipVariants = cva('focus-within:relative focus-within:z-20');
export const webTemplateTopBarVariants = cva([
  'min-h-[var(--nav-height)]',
  '[:root[data-eg-register=pulso]_&]:min-h-0'
]);
