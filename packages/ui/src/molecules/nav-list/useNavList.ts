import type { ComponentPropsWithoutRef } from 'react';
import { useId } from 'react';
import { cn } from '../../lib/cn';
import { surfaceVariants } from '../../primitives/surface';
import type { NavListEntry, NavListItem, NavListProps, NavListSignal } from './types';
import {
  navListActionRestVariants,
  navListActionVariants,
  navListCaptionVariants,
  navListChevronVariants,
  navListCountVariants,
  navListCurrentVariants,
  navListIconVariants,
  navListLabelVariants,
  navListLinkVariants,
  navListListVariants,
  navListMarkerVariants,
  navListMetadataVariants,
  navListTriggerVariants,
  navListVariants,
  navListWarningVariants
} from './types';

type RowContent = Pick<NavListItem, 'id' | 'label' | 'icon' | 'count' | 'tag' | 'warning'>;

type RowModel = RowContent &
  (
    | { kind: 'link'; anchorProps: ComponentPropsWithoutRef<'a'> }
    | { kind: 'action'; buttonProps: ComponentPropsWithoutRef<'button'> }
  );

type GroupModel = {
  kind: 'group' | 'collapsible-group';
  id: string;
  label: string;
  count: number | undefined;
  signal: NavListSignal | undefined;
  captionId: string;
  items: RowModel[];
  disclosureProps: { open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void };
};

export type UseNavListResult = {
  rootProps: ComponentPropsWithoutRef<'nav'>;
  entries: (RowModel | GroupModel)[];
  listClassName: string;
  labelClassName: string;
  iconClassName: string;
  markerClassName: string;
  countClassName: string;
  metadataClassName: string;
  captionClassName: string;
  triggerClassName: string;
  chevronClassName: string;
  warningClassName: string;
};

const countText = (count: number | undefined) =>
  count !== undefined && Number.isFinite(count) && Number.isInteger(count) && count >= 0 ? count : undefined;

/** Normalize optional metadata, adapt navigation callbacks and compose existing Material/atom recipes. */
export function useNavList(props: NavListProps): UseNavListResult {
  const instanceId = useId();
  const {
    label,
    items,
    onNavigate,
    className,
    children: _children,
    role: _role,
    'aria-label': _ariaLabel,
    'aria-labelledby': _ariaLabelledBy,
    dangerouslySetInnerHTML: _html,
    ...rest
  } = props as NavListProps & {
    children?: unknown;
    role?: unknown;
    'aria-label'?: unknown;
    'aria-labelledby'?: unknown;
  };

  const row = (item: NavListItem): RowModel => {
    const content: RowContent = {
      id: item.id,
      label: item.label,
      icon: item.icon,
      count: countText(item.count),
      tag: item.tag?.children.trim() ? item.tag : undefined,
      warning: item.warning?.trim() ? item.warning : undefined
    };
    const isAction = item.kind === 'action';
    const current = item['aria-current'] === (isAction ? 'true' : 'page');
    const className = cn(
      current && surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'md' }),
      navListLinkVariants(),
      current && navListCurrentVariants(),
      isAction && navListActionVariants(),
      isAction && !current && navListActionRestVariants()
    );
    return isAction
      ? {
          ...content,
          kind: 'action',
          buttonProps: { 'aria-current': current ? 'true' : undefined, onClick: item.onSelect, className }
        }
      : {
          ...content,
          kind: 'link',
          anchorProps: {
            href: item.href,
            lang: item.lang,
            hrefLang: item.hrefLang,
            'aria-current': item['aria-current'],
            onClick: onNavigate ? (event) => onNavigate(item, event) : undefined,
            className
          }
        };
  };

  const entry = (item: NavListEntry, index: number): RowModel | GroupModel => {
    if (item.kind !== 'group' && item.kind !== 'collapsible-group') {
      return row(item);
    }
    return {
      kind: item.kind,
      id: item.id,
      label: item.label,
      count: countText(item.count),
      signal: item.signal?.text.trim() ? item.signal : undefined,
      captionId: `${instanceId}-caption-${index}`,
      items: item.items.map(row),
      disclosureProps:
        item.kind === 'collapsible-group'
          ? { open: item.open, defaultOpen: item.defaultOpen, onOpenChange: item.onOpenChange }
          : {}
    };
  };

  return {
    rootProps: { ...rest, 'aria-label': label, className: cn(navListVariants(), className) },
    entries: items.map(entry),
    listClassName: cn(navListListVariants()),
    labelClassName: cn(navListLabelVariants()),
    iconClassName: cn(navListIconVariants()),
    markerClassName: cn(navListMarkerVariants()),
    countClassName: cn(navListCountVariants()),
    metadataClassName: cn(navListMetadataVariants()),
    captionClassName: cn(navListCaptionVariants()),
    triggerClassName: cn(navListTriggerVariants()),
    chevronClassName: cn(navListChevronVariants()),
    warningClassName: cn(navListWarningVariants())
  };
}
