'use client';

import * as CollapsiblePrimitive from '@radix-ui/react-collapsible';
import type { FC } from 'react';
import { Badge } from '../../atoms/badge';
import { Icon } from '../../atoms/icon';
import { StatusDot } from '../../atoms/status-dot';
import { Tooltip } from '../../atoms/tooltip';
import { VisuallyHidden } from '../../primitives/visually-hidden';
import type { NavListProps } from './types';
import type { UseNavListResult } from './useNavList';
import { useNavList } from './useNavList';

type RowModel = Extract<UseNavListResult['entries'][number], { kind: 'link' | 'action' }>;
type GroupModel = Exclude<UseNavListResult['entries'][number], RowModel>;
type ItemProps<T> = { item: T; view: UseNavListResult };

const RowContent = ({ item, view }: ItemProps<RowModel>) => (
  <>
    <span aria-hidden='true' className={view.markerClassName} />
    {item.icon && <Icon name={item.icon} className={view.iconClassName} />}
    {item.compact ? (
      <>
        <VisuallyHidden>{item.compact.name}</VisuallyHidden>
        {item.compact.dotClassName && <span aria-hidden='true' className={item.compact.dotClassName} />}
      </>
    ) : (
      <>
        <span className={view.labelClassName}>{item.label}</span>
        <span className={view.metadataClassName}>
          {item.tag && <Badge tone={item.tag.tone}>{item.tag.children}</Badge>}
          {item.count !== undefined && <span className={view.countClassName}>{item.count}</span>}
          {item.warning && (
            <>
              <Icon name='alert' className={view.warningClassName} />
              <VisuallyHidden>{item.warning}</VisuallyHidden>
            </>
          )}
        </span>
      </>
    )}
  </>
);

const ItemRow = ({ item, view }: ItemProps<RowModel>) => {
  const contents = <RowContent item={item} view={view} />;
  const row =
    item.kind === 'action' ? (
      <button {...item.buttonProps} type='button'>
        {contents}
      </button>
    ) : (
      <a {...item.anchorProps}>{contents}</a>
    );
  return (
    <li>
      {view.compact ? (
        <Tooltip content={item.label} side='right'>
          {row}
        </Tooltip>
      ) : (
        row
      )}
    </li>
  );
};

const GroupLabel = ({ item, view }: ItemProps<GroupModel>) => (
  <>
    <span className={view.labelClassName}>{item.label}</span>
    <span className={view.metadataClassName}>
      {item.signal && (
        <>
          <StatusDot state={item.signal.state} />
          <VisuallyHidden>{item.signal.text}</VisuallyHidden>
        </>
      )}
      {item.count !== undefined && <span className={view.countClassName}>{item.count}</span>}
    </span>
  </>
);

const GroupDivider = ({ item }: ItemProps<GroupModel>) => (
  <>
    <div aria-hidden='true' className={item.dividerClassName} />
    <VisuallyHidden id={item.captionId}>{item.compactName}</VisuallyHidden>
  </>
);

const GroupItems = ({ item, view }: ItemProps<GroupModel>) => (
  <ul
    className={view.listClassName}
    aria-labelledby={view.compact || item.kind === 'group' ? item.captionId : undefined}
  >
    {item.items.map((child) => (
      <ItemRow key={child.id} item={child} view={view} />
    ))}
  </ul>
);

/** In-flow native links and actions, with an icon-only presentation inside a collapsed Sidebar. */
export const NavList: FC<NavListProps> = (props) => {
  const view = useNavList(props);
  return (
    <nav {...view.rootProps}>
      <ul className={view.listClassName}>
        {view.entries.map((item) =>
          item.kind === 'link' || item.kind === 'action' ? (
            <ItemRow key={item.id} item={item} view={view} />
          ) : item.kind === 'group' ? (
            <li key={item.id} className='group/nav-group' data-nav-group=''>
              {view.compact ? (
                <GroupDivider item={item} view={view} />
              ) : (
                <div id={item.captionId} className={view.captionClassName}>
                  <GroupLabel item={item} view={view} />
                </div>
              )}
              <GroupItems item={item} view={view} />
            </li>
          ) : (
            <CollapsiblePrimitive.Root key={item.id} {...item.disclosureProps} asChild={true}>
              <li className='group/nav-group' data-nav-group=''>
                {view.compact ? (
                  <GroupDivider item={item} view={view} />
                ) : (
                  <CollapsiblePrimitive.Trigger className={view.triggerClassName}>
                    <Icon name='chevron-down' className={view.chevronClassName} />
                    <GroupLabel item={item} view={view} />
                  </CollapsiblePrimitive.Trigger>
                )}
                <CollapsiblePrimitive.Content forceMount={view.compact ? true : undefined}>
                  <GroupItems item={item} view={view} />
                </CollapsiblePrimitive.Content>
              </li>
            </CollapsiblePrimitive.Root>
          )
        )}
      </ul>
    </nav>
  );
};
