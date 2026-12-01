import * as CollapsiblePrimitive from '@radix-ui/react-collapsible';
import type { FC } from 'react';
import { Badge } from '../../atoms/badge';
import { Icon } from '../../atoms/icon';
import { StatusDot } from '../../atoms/status-dot';
import { VisuallyHidden } from '../../primitives/visually-hidden';
import type { NavListProps } from './types';
import type { UseNavListResult } from './useNavList';
import { useNavList } from './useNavList';

type RowModel = Extract<UseNavListResult['entries'][number], { kind: 'link' | 'action' }>;
type GroupModel = Exclude<UseNavListResult['entries'][number], RowModel>;
type RowProps<T extends RowModel = RowModel> = { item: T; view: UseNavListResult };

const RowContent = ({ item, view }: RowProps) => (
  <>
    <span aria-hidden='true' className={view.markerClassName} />
    {item.icon && <Icon name={item.icon} className={view.iconClassName} />}
    <span className={view.labelClassName}>{item.label}</span>
    {/* Text separators keep the native name readable without relying on layout. */}
    {(item.tag || item.count !== undefined || item.warning) && ' '}
    <span className={view.metadataClassName}>
      {item.tag && <Badge tone={item.tag.tone}>{item.tag.children}</Badge>}
      {item.tag && (item.count !== undefined || item.warning) && ' '}
      {item.count !== undefined && <span className={view.countClassName}>{item.count}</span>}
      {item.count !== undefined && item.warning && ' '}
      {item.warning && (
        <>
          <Icon name='alert' className={view.warningClassName} />
          <VisuallyHidden>{item.warning}</VisuallyHidden>
        </>
      )}
    </span>
  </>
);

const LinkRow = ({ item, view }: RowProps<Extract<RowModel, { kind: 'link' }>>) => (
  <li>
    <a {...item.anchorProps}>
      <RowContent item={item} view={view} />
    </a>
  </li>
);

const ActionRow = ({ item, view }: RowProps<Extract<RowModel, { kind: 'action' }>>) => (
  <li>
    <button {...item.buttonProps} type='button'>
      <RowContent item={item} view={view} />
    </button>
  </li>
);

const ItemRow = ({ item, view }: RowProps) =>
  item.kind === 'action' ? <ActionRow item={item} view={view} /> : <LinkRow item={item} view={view} />;

const GroupLabel = ({ item, view }: { item: GroupModel; view: UseNavListResult }) => (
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

/** In-flow native links and action buttons with independent Radix disclosures; the host owns current state. */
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
              <div id={item.captionId} className={view.captionClassName}>
                <GroupLabel item={item} view={view} />
              </div>
              <ul className={view.listClassName} aria-labelledby={item.captionId}>
                {item.items.map((child) => (
                  <ItemRow key={child.id} item={child} view={view} />
                ))}
              </ul>
            </li>
          ) : (
            <CollapsiblePrimitive.Root key={item.id} {...item.disclosureProps} asChild={true}>
              <li className='group/nav-group' data-nav-group=''>
                <CollapsiblePrimitive.Trigger className={view.triggerClassName}>
                  <Icon name='chevron-down' className={view.chevronClassName} />
                  <GroupLabel item={item} view={view} />
                </CollapsiblePrimitive.Trigger>
                <CollapsiblePrimitive.Content>
                  <ul className={view.listClassName}>
                    {item.items.map((child) => (
                      <ItemRow key={child.id} item={child} view={view} />
                    ))}
                  </ul>
                </CollapsiblePrimitive.Content>
              </li>
            </CollapsiblePrimitive.Root>
          )
        )}
      </ul>
    </nav>
  );
};
