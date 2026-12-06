import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';
import {
  type LanguageSwitcherItem,
  type LanguageSwitcherProps,
  languageSwitcherCheckVariants,
  languageSwitcherItemVariants,
  languageSwitcherLabelVariants,
  languageSwitcherLinkVariants,
  languageSwitcherListVariants,
  languageSwitcherTextVariants,
  languageSwitcherVariants
} from './types';

type Destination = Pick<LanguageSwitcherItem, 'label' | 'icon'> & {
  anchorProps: Pick<LanguageSwitcherItem, 'href' | 'lang' | 'aria-current'> & { hrefLang: string; className: string };
};

type LanguageSwitcherResult = {
  rootProps: ComponentPropsWithoutRef<'div'>;
  destinations: [Destination, Destination];
  listClassName: string;
  itemClassName: string;
  labelClassName: string;
  textClassName: string;
  checkClassName: string;
  hideLabel: boolean;
};

const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

const hasDestination = (item: LanguageSwitcherItem | undefined): item is LanguageSwitcherItem =>
  hasText(item?.href) &&
  hasText(item?.label) &&
  hasText(item?.lang) &&
  (item.hrefLang == null || hasText(item.hrefLang));

/** Validate the host's data and derive link attributes without taking ownership of selection or navigation. */
export function useLanguageSwitcher(props: LanguageSwitcherProps): LanguageSwitcherResult | null {
  const {
    label,
    items,
    hideLabel = false,
    className,
    children: _children,
    role: _role,
    'aria-label': _ariaLabel,
    'aria-labelledby': _ariaLabelledBy,
    tabIndex: _tabIndex,
    style: _style,
    contentEditable: _contentEditable,
    dangerouslySetInnerHTML: _html,
    defaultValue: _defaultValue,
    value: _value,
    onChange: _onChange,
    onNavigate: _onNavigate,
    asChild: _asChild,
    ref: _ref,
    elevation: _elevation,
    ...rest
  } = props as LanguageSwitcherProps & Record<string, unknown>;

  if (!hasText(label) || !Array.isArray(items) || items.length !== 2) {
    return null;
  }
  const [first, second] = items;
  if (!hasDestination(first) || !hasDestination(second)) {
    return null;
  }
  const firstTarget = first.hrefLang ?? first.lang;
  const secondTarget = second.hrefLang ?? second.lang;
  if (first.href === second.href || firstTarget.toLowerCase() === secondTarget.toLowerCase()) {
    return null;
  }

  const oneCurrent = (first['aria-current'] === 'true') !== (second['aria-current'] === 'true');
  const linkClassName = cn(languageSwitcherLinkVariants({ hideLabel }));
  const destination = (item: LanguageSwitcherItem, hrefLang: string): Destination => ({
    label: item.label,
    icon: item.icon,
    anchorProps: {
      href: item.href,
      lang: item.lang,
      hrefLang,
      'aria-current': oneCurrent && item['aria-current'] === 'true' ? 'true' : undefined,
      className: linkClassName
    }
  });

  return {
    rootProps: { ...rest, role: 'group', 'aria-label': label, className: cn(languageSwitcherVariants(), className) },
    destinations: [destination(first, firstTarget), destination(second, secondTarget)],
    listClassName: cn(languageSwitcherListVariants()),
    itemClassName: cn(languageSwitcherItemVariants()),
    labelClassName: cn(languageSwitcherLabelVariants()),
    textClassName: cn(languageSwitcherTextVariants({ hideLabel })),
    checkClassName: cn(languageSwitcherCheckVariants()),
    hideLabel
  };
}
