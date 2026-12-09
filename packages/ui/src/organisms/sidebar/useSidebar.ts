'use client';

import { useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { isNonBlank } from '@/lib/text';
import type { IconName } from '../../atoms/icon';
import { surfaceVariants } from '../../primitives/surface';
import {
  type SidebarProps,
  sidebarBodyVariants,
  sidebarContentVariants,
  sidebarFooterVariants,
  sidebarHeaderVariants,
  sidebarNameVariants,
  sidebarScrollbarVariants,
  sidebarThumbVariants,
  sidebarToggleRowVariants,
  sidebarVariants,
  sidebarViewportVariants
} from './types';

/** Resolve width state, public slots and token-backed part recipes. */
export function useSidebar({
  product,
  children,
  footer,
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  messages,
  className,
  ...native
}: SidebarProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultCollapsed);
  const isCollapsed = collapsed ?? uncontrolled;
  const bodyId = useId();
  const message = isCollapsed ? messages?.expand : messages?.collapse;
  const toggleLabel = message?.trim() ? message : isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const toggleIcon: IconName = isCollapsed ? 'panel-left-open' : 'panel-left-close';
  const toggle = () => {
    const next = !isCollapsed;
    if (collapsed === undefined) {
      setUncontrolled(next);
    }
    onCollapsedChange?.(next);
  };
  const validProduct = product && isNonBlank(product.name) ? product : undefined;
  if (product && !validProduct && (typeof process === 'undefined' || process.env.NODE_ENV !== 'production')) {
    console.warn('Sidebar: product name must not be blank.');
  }
  const {
    role: _role,
    dangerouslySetInnerHTML: _html,
    ...safeNative
  } = native as typeof native & {
    role?: unknown;
    dangerouslySetInnerHTML?: unknown;
  };
  const scrollDirection: 'ltr' | 'rtl' | undefined =
    safeNative.dir === 'rtl' ? 'rtl' : safeNative.dir === 'ltr' ? 'ltr' : undefined;
  return {
    product: validProduct,
    scrollDirection,
    children,
    footer,
    collapsed: isCollapsed,
    bodyId,
    toggleIcon,
    toggleProps: {
      label: toggleLabel,
      'aria-expanded': !isCollapsed,
      'aria-controls': bodyId,
      onClick: toggle
    },
    rootProps: {
      ...safeNative,
      'data-state': isCollapsed ? 'collapsed' : 'expanded',
      className: cn(
        surfaceVariants({ tone: 'surface-1', elevation: 0, padding: 'none', radius: 'none' }),
        sidebarVariants(),
        className
      )
    },
    headerClass: cn(sidebarHeaderVariants()),
    nameClass: cn(sidebarNameVariants()),
    bodyClass: cn(sidebarBodyVariants()),
    viewportClass: cn(sidebarViewportVariants()),
    contentClass: cn(sidebarContentVariants({ header: validProduct !== undefined })),
    toggleRowClass: cn(sidebarToggleRowVariants()),
    scrollbarClass: cn(sidebarScrollbarVariants()),
    thumbClass: cn(sidebarThumbVariants()),
    footerClass: cn(
      surfaceVariants({ tone: 'surface-0', elevation: 0, padding: 'none', radius: 'none' }),
      sidebarFooterVariants()
    )
  };
}
