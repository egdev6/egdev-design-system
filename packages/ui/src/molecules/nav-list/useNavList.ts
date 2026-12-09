'use client';

import type { ComponentPropsWithoutRef } from 'react';
import { createContext, useContext, useId } from 'react';
import { cn } from '../../lib/cn';
import { surfaceVariants } from '../../primitives/surface';
import type { NavListEntry, NavListItem, NavListProps, NavListSignal } from './types';
import {
  navListActionRestVariants,
  navListActionVariants,
  navListCaptionVariants,
  navListChevronVariants,
  navListCompactDotVariants,
  navListCompactRowVariants,
  navListCountVariants,
  navListCurrentVariants,
  navListDividerVariants,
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

/** Internal presentation channel; only Sidebar supplies it. */
export const NavListCompactContext = createContext(false);

type RowContent = Pick<NavListItem, 'id' | 'label' | 'icon' | 'count' | 'tag' | 'warning'> & {
  compact?: { name: string; dotClassName?: string };
};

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
  compactName: string | undefined;
  /** Compact divider recipe, sized to this group's caption or trigger; absent outside the Sidebar rail. */
  dividerClassName: string | undefined;
  items: RowModel[];
  disclosureProps: { open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void };
};

export type UseNavListResult = {
  rootProps: ComponentPropsWithoutRef<'nav'>;
  compact: boolean;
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

const compactName = (...parts: (string | number | undefined)[]) =>
  parts.filter((part) => part !== undefined).join(', ');

const countText = (count: number | undefined) =>
  count !== undefined && Number.isFinite(count) && Number.isInteger(count) && count >= 0 ? count : undefined;

/** Normalize optional metadata, adapt navigation callbacks and compose existing Material/atom recipes. */
export function useNavList(props: NavListProps): UseNavListResult {
  const instanceId = useId();
  const compact = useContext(NavListCompactContext);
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
    const count = countText(item.count);
    const tag = item.tag?.children.trim() ? item.tag : undefined;
    const warning = item.warning?.trim() ? item.warning : undefined;
    const content: RowContent = {
      id: item.id,
      label: item.label,
      icon: item.icon ?? (compact ? 'compass' : undefined),
      count,
      tag,
      warning,
      compact: compact
        ? {
            name: compactName(item.label, tag?.children, count, warning),
            dotClassName:
              count !== undefined || warning !== undefined
                ? cn(navListCompactDotVariants({ warning: warning !== undefined }))
                : undefined
          }
        : undefined
    };
    const isAction = item.kind === 'action';
    const current = item['aria-current'] === (isAction ? 'true' : 'page');
    const className = cn(
      current && surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'md' }),
      navListLinkVariants(),
      current && navListCurrentVariants(),
      isAction && navListActionVariants(),
      isAction && !current && navListActionRestVariants(),
      compact && navListCompactRowVariants({ current })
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
    const count = countText(item.count);
    const signal = item.signal?.text.trim() ? item.signal : undefined;
    return {
      kind: item.kind,
      id: item.id,
      label: item.label,
      count,
      signal,
      captionId: `${instanceId}-caption-${index}`,
      compactName: compact ? compactName(item.label, signal?.text, count) : undefined,
      dividerClassName: compact ? cn(navListDividerVariants({ kind: item.kind })) : undefined,
      items: item.items.map(row),
      disclosureProps:
        item.kind === 'collapsible-group'
          ? { open: item.open, defaultOpen: item.defaultOpen, onOpenChange: item.onOpenChange }
          : {}
    };
  };

  return {
    rootProps: { ...rest, 'aria-label': label, className: cn(navListVariants(), className) },
    compact,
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
