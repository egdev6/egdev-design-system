'use client';

import * as ScrollArea from '@radix-ui/react-scroll-area';
import type { FC } from 'react';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { Tooltip } from '../../atoms/tooltip';
import { NavListCompactContext } from '../../molecules/nav-list/useNavList';
import { VisuallyHidden } from '../../primitives/visually-hidden';
import type { SidebarProps } from './types';
import { useSidebar } from './useSidebar';

/** Host-sized navigation panel with a built-in width control; the host owns routing and responsive visibility. */
export const Sidebar: FC<SidebarProps> = (props) => {
  const s = useSidebar(props);
  return (
    <div {...s.rootProps}>
      {s.product && (
        <div className={s.headerClass}>
          {s.product.href ? (
            <a href={s.product.href} aria-label={s.product.name}>
              <span aria-hidden='true'>{s.product.node}</span>
            </a>
          ) : (
            <span aria-hidden='true'>{s.product.node}</span>
          )}
          {s.collapsed ? (
            !s.product.href && <VisuallyHidden>{s.product.name}</VisuallyHidden>
          ) : (
            <span className={s.nameClass} aria-hidden={s.product.href ? true : undefined}>
              {s.product.name}
            </span>
          )}
        </div>
      )}
      <ScrollArea.Root id={s.bodyId} className={s.bodyClass} type='auto' dir={s.scrollDirection}>
        <ScrollArea.Viewport className={s.viewportClass}>
          <div className={s.contentClass}>
            <NavListCompactContext.Provider value={s.collapsed}>{s.children}</NavListCompactContext.Provider>
          </div>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar className={s.scrollbarClass} orientation='vertical'>
          <ScrollArea.Thumb className={s.thumbClass} />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
      <div className={s.toggleRowClass}>
        <Tooltip content={s.toggleProps.label} side='right'>
          <IconButton {...s.toggleProps} size='lg' icon={<Icon name={s.toggleIcon} />} />
        </Tooltip>
      </div>
      {s.footer != null && <div className={s.footerClass}>{s.footer}</div>}
    </div>
  );
};
