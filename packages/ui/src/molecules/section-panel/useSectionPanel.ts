import { type ComponentPropsWithoutRef, type ReactNode, useId } from 'react';
import { cn } from '../../lib/cn';
import { surfaceVariants } from '../../primitives/surface';
import {
  type SectionPanelLevel,
  type SectionPanelProps,
  type SectionPanelVariant,
  sectionPanelBodyVariants,
  sectionPanelHeadVariants,
  sectionPanelVariants
} from './types';

type SectionPanelRender = {
  rootProps: ComponentPropsWithoutRef<'section'> & { 'aria-labelledby': string; 'data-variant': SectionPanelVariant };
  headingProps: { id: string; level: SectionPanelLevel };
  headClassName: string;
  bodyClassName: string;
  title: string;
  eyebrow: string | undefined;
  children: ReactNode;
};

export function useSectionPanel(props: SectionPanelProps): SectionPanelRender | null {
  const headingId = useId();
  const {
    title,
    level = 2,
    variant: requestedVariant,
    eyebrow,
    children,
    className,
    role: _role,
    tabIndex: _tabIndex,
    contentEditable: _editable,
    dangerouslySetInnerHTML: _html,
    'aria-label': _label,
    'aria-labelledby': _labelledBy,
    'aria-disabled': _disabled,
    'aria-selected': _selected,
    'aria-pressed': _pressed,
    'aria-live': _live,
    ref: _ref,
    ...rest
  } = props as SectionPanelProps & Record<string, unknown>;
  if (typeof title !== 'string' || !title.trim()) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('SectionPanel requires a non-empty title. Nothing was rendered.');
    }
    return null;
  }

  const variant = requestedVariant === 'banded' ? 'banded' : 'default';
  return {
    rootProps: {
      ...rest,
      'aria-labelledby': headingId,
      'data-variant': variant,
      className: cn(
        surfaceVariants({ tone: 'surface-1', elevation: 1, padding: 'none', radius: 'xl' }),
        sectionPanelVariants({ variant }),
        className
      )
    },
    headingProps: { id: headingId, level: [1, 2, 3, 4, 5, 6].includes(level) ? level : 2 },
    headClassName: cn(
      variant === 'banded' && surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' }),
      sectionPanelHeadVariants({ variant })
    ),
    bodyClassName: cn(sectionPanelBodyVariants({ variant })),
    title,
    eyebrow: typeof eyebrow === 'string' && eyebrow.trim() ? eyebrow : undefined,
    children
  };
}
