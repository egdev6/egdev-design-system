import type { FC } from 'react';
import { Heading, Text } from '../../primitives/text';
import type { SectionPanelProps } from './types';
import { useSectionPanel } from './useSectionPanel';

/** Passive named section with a compact heading and a consumer-owned body. */
export const SectionPanel: FC<SectionPanelProps> = (props) => {
  const panel = useSectionPanel(props);
  if (!panel) {
    return null;
  }
  const { rootProps, headingProps, headClassName, bodyClassName, title, eyebrow, children } = panel;
  return (
    <section {...rootProps}>
      <div className={headClassName}>
        {eyebrow && <Text variant='eyebrow'>{eyebrow}</Text>}
        <Heading {...headingProps} variant='compact'>
          {title}
        </Heading>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
};
