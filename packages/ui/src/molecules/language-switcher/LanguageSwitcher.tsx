import type { FC } from 'react';
import { Chip } from '../../atoms/chip';
import { Icon } from '../../atoms/icon';
import { Cluster } from '../../primitives/stack';
import { Surface } from '../../primitives/surface';
import type { LanguageSwitcherProps } from './types';
import { useLanguageSwitcher } from './useLanguageSwitcher';

/** A named pair of localized native destinations; the host owns the active locale and the URLs. */
export const LanguageSwitcher: FC<LanguageSwitcherProps> = (props) => {
  const view = useLanguageSwitcher(props);
  if (!view) {
    return null;
  }
  return (
    <Surface {...view.rootProps} tone='well' padding='none' radius='full'>
      <Cluster asChild={true} gap={1} className={view.listClassName}>
        <ul role='list'>
          {view.destinations.map((item) => (
            <li key={item.anchorProps.href} className={view.itemClassName}>
              <Chip {...item.anchorProps} mode='link' icon={item.icon}>
                {view.hideLabel ? (
                  <span className={view.textClassName}>{item.label}</span>
                ) : (
                  <span className={view.labelClassName}>
                    <span className={view.textClassName}>{item.label}</span>
                    {item.anchorProps['aria-current'] === 'true' && (
                      <Icon name='check' className={view.checkClassName} />
                    )}
                  </span>
                )}
              </Chip>
            </li>
          ))}
        </ul>
      </Cluster>
    </Surface>
  );
};
