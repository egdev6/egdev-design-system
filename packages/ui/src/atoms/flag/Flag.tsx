import type { FC } from 'react';
import type { FlagProps } from './types';
import { useFlag } from './useFlag';

/** One decorative national flag with fixed inline SVG artwork for a named host. */
export const Flag: FC<FlagProps> = (props) => {
  const view = useFlag(props);
  if (!view) {
    return null;
  }

  return (
    <span {...view.rootProps}>
      <svg {...view.svgProps}>
        {view.paths.map(({ d, fill }) => (
          <path key={d} d={d} fill={fill} />
        ))}
      </svg>
    </span>
  );
};
