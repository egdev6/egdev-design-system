'use client';

import {
  Children,
  type FC,
  Fragment,
  isValidElement,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';
import { cn } from '../../lib/cn';
import { surfaceVariants } from '../../primitives/surface';
import {
  type TopBarMobileNavigation,
  type TopBarPartProps,
  type TopBarProps,
  topBarBrandVariants,
  topBarCompactVariants,
  topBarContainerVariants,
  topBarEndVariants,
  topBarFullVariants,
  topBarItemVariants,
  topBarLinkVariants,
  topBarListVariants,
  topBarNavVariants,
  topBarPulsoBackingVariants,
  topBarRowVariants,
  topBarSheetEndVariants,
  topBarSheetLinkVariants,
  topBarSheetListVariants,
  topBarSheetVariants,
  topBarUserVariants,
  topBarVariants
} from './types';

type Parts = {
  brand: FC<TopBarPartProps>;
  full: FC<TopBarPartProps>;
  compact: FC<TopBarPartProps>;
  end: FC<TopBarPartProps>;
  user: FC<TopBarPartProps>;
  mobile: FC<TopBarPartProps>;
};
type PartName = keyof Parts;
type FocusOwner = 'trigger' | 'desktop' | 'end' | null;
type SheetSession = { config: TopBarMobileNavigation; open: boolean };

function activeControl(container: HTMLElement | null) {
  const doc = container?.ownerDocument;
  const active = doc?.activeElement;
  return active && active !== doc?.body && active !== doc?.documentElement ? active : null;
}

/** Coordinate only the built-in branch. CSS switches layout; Radix owns the modal. */
function useCompactNavigation(config: TopBarMobileNavigation | undefined, hasEnd: boolean) {
  const available = config !== undefined;
  const container = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const desktopNav = useRef<HTMLElement>(null);
  const barEnd = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const sheetNav = useRef<HTMLElement>(null);
  const focusOwner = useRef<FocusOwner>(null);
  const initialFocus = useRef(false);
  const measuredCompact = useRef<boolean | undefined>(undefined);
  const [compact, setCompact] = useState<boolean>();
  const [rowFocusable, setRowFocusable] = useState(available);
  const [session, setSession] = useState<SheetSession>();
  const open = available && compact !== false && session?.open === true;
  const moveEnd = config?.endPlacement === 'sheet' && hasEnd;

  const close = useCallback(() => {
    setSession((current) => (current?.open ? { ...current, open: false } : current));
  }, []);

  const focusContinuation = useCallback(() => {
    const nav = desktopNav.current;
    const target =
      measuredCompact.current === false
        ? (nav?.querySelector<HTMLAnchorElement>('a[href][aria-current="page"]') ??
          nav?.querySelector<HTMLAnchorElement>('a[href]'))
        : trigger.current;
    target?.focus({ preventScroll: true });
    if (!target || activeControl(row.current) !== target) {
      row.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    const element = container.current;
    if (!available || !element) {
      close();
      if (focusOwner.current === 'trigger' && !activeControl(row.current)) {
        focusContinuation();
      }
      focusOwner.current = null;
      return;
    }

    setRowFocusable(true);
    const doc = element.ownerDocument;
    const remember = (target: Node) => {
      // Hiding a focused element can leave the document on body before ResizeObserver runs.
      if (target === doc.body || target === doc.documentElement) {
        return;
      }
      focusOwner.current = trigger.current?.contains(target)
        ? 'trigger'
        : desktopNav.current?.contains(target)
          ? 'desktop'
          : barEnd.current?.contains(target)
            ? 'end'
            : null;
    };
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof Node) {
        remember(event.target);
      }
    };
    if (doc.activeElement) {
      remember(doc.activeElement);
    }
    doc.addEventListener('focusin', onFocusIn);

    const onResize: ResizeObserverCallback = ([entry]) => {
      if (!entry) {
        return;
      }
      const isCompact = entry.contentRect.width <= 900;
      if (isCompact === measuredCompact.current) {
        return;
      }
      measuredCompact.current = isCompact;
      setCompact(isCompact);
      const active = activeControl(element);
      const owner = focusOwner.current;
      if (!isCompact) {
        close();
        if (owner === 'trigger' && (!active || active === trigger.current)) {
          focusContinuation();
        }
        return;
      }
      const from = owner === 'desktop' ? desktopNav.current : owner === 'end' ? barEnd.current : null;
      if (from && (!active || from.contains(active))) {
        trigger.current?.focus({ preventScroll: true });
      }
    };
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onResize);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      doc.removeEventListener('focusin', onFocusIn);
    };
  }, [available, close, focusContinuation]);

  return {
    config,
    // Retain Content and its lifecycle until Radix has torn down the portal, even if the opt-in is removed.
    settings: config ?? session?.config,
    open,
    close,
    moveEnd,
    endInBar: !moveEnd || (compact !== true && !open),
    containerProps: { ref: container, className: cn(topBarContainerVariants()) },
    rowFocusProps: { ref: row, tabIndex: available || rowFocusable ? -1 : undefined },
    desktopNav,
    barEndProps: { ref: barEnd, className: cn(topBarEndVariants(), topBarFullVariants()) },
    triggerProps: { ref: trigger },
    triggerClassName: cn(topBarCompactVariants()),
    sheetClassName: cn(topBarSheetVariants()),
    sheetNav,
    listClassName: cn(topBarSheetListVariants()),
    linkClassName: cn(topBarSheetLinkVariants()),
    endClassName: cn(topBarSheetEndVariants()),
    onOpenChange(next: boolean) {
      if (!next) {
        close();
      } else if (config && measuredCompact.current !== false) {
        initialFocus.current = true;
        setSession({ config, open: true });
      }
    },
    onFocusCapture() {
      // Radix skips anchors on mount. Place focus once after Radix enters its active scope.
      if (initialFocus.current) {
        initialFocus.current = false;
        sheetNav.current?.querySelector<HTMLAnchorElement>('a[href]')?.focus({ preventScroll: true });
      }
    },
    onCloseAutoFocus(event: Event) {
      if (row.current) {
        const active = activeControl(row.current);
        if (active && active !== trigger.current) {
          // Native navigation or another control already owns focus.
          event.preventDefault();
        } else if (!trigger.current || measuredCompact.current === false) {
          event.preventDefault();
          focusContinuation();
        }
      } else {
        event.preventDefault();
      }
      setSession((current) => (current?.open ? current : undefined));
    }
  };
}

/** Partition only known direct parts, traversing fragments without inspecting their contents. */
export function useTopBar(
  {
    children,
    label,
    items,
    onNavigate,
    mobileNavigation,
    className,
    initialBackground = 'transparent',
    contentWidth = 'content',
    'data-state': hostState,
    ...native
  }: TopBarProps,
  parts: Parts
) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (hostState !== undefined) {
      return;
    }
    let frame: number | undefined;
    const sample = () => setScrolled(window.scrollY > 0);
    const onScroll = () => {
      if (frame === undefined) {
        frame = window.requestAnimationFrame(() => {
          frame = undefined;
          sample();
        });
      }
    };
    sample();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame !== undefined) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [hostState]);

  const slots: Partial<Record<PartName, ReactElement>> = {};
  const dev = typeof process === 'undefined' || process.env.NODE_ENV !== 'production';
  const visit = (nodes: ReactNode): void => {
    Children.forEach(nodes, (child) => {
      if (child == null || typeof child === 'boolean') {
        return;
      }
      if (isValidElement(child) && child.type === Fragment) {
        visit((child.props as { children?: ReactNode }).children);
        return;
      }
      const name = isValidElement(child)
        ? (Object.keys(parts) as PartName[]).find((key) => child.type === parts[key])
        : undefined;
      if (!name || !isValidElement(child)) {
        if (dev) {
          console.warn('TopBar children must be direct TopBar parts.');
        }
        return;
      }
      if (slots[name]) {
        if (dev) {
          console.warn(`TopBar received a duplicate ${name} part.`);
        }
        return;
      }
      slots[name] = child;
    });
  };
  visit(children);
  if (!slots.brand && dev) {
    console.warn('TopBar requires a brand part.');
  }
  if (dev && mobileNavigation !== undefined && slots.mobile) {
    console.warn('TopBar ignores mobileNavigation when TopBarMobileTrigger is supplied.');
  }
  const config =
    !slots.mobile &&
    items.length > 0 &&
    mobileNavigation &&
    [mobileNavigation.label, mobileNavigation.title, mobileNavigation.dismissLabel].every(
      (value) => typeof value === 'string' && value.trim().length > 0
    )
      ? mobileNavigation
      : undefined;
  const mobile = useCompactNavigation(config, Boolean(slots.end));
  const {
    role: _role,
    dangerouslySetInnerHTML: _html,
    ...rest
  } = native as typeof native & { role?: unknown; dangerouslySetInnerHTML?: unknown };
  return {
    rootProps: {
      ...rest,
      'data-state': hostState ?? (scrolled ? 'glass' : undefined),
      className: cn(
        initialBackground === 'solid' &&
          surfaceVariants({ tone: 'surface-1', elevation: 0, padding: 'none', radius: 'none' }),
        topBarVariants({ initialBackground }),
        (items.length > 0 || slots.full || slots.compact || slots.mobile) &&
          topBarPulsoBackingVariants({ initialBackground }),
        className
      )
    },
    rowProps: { ...mobile.rowFocusProps, className: cn(topBarRowVariants({ contentWidth })) },
    navProps: { ref: mobile.desktopNav, 'aria-label': label, className: cn(topBarNavVariants()) },
    sheetNavProps: { ref: mobile.sheetNav, 'aria-label': label },
    listClassName: cn(topBarListVariants()),
    itemClassName: cn(topBarItemVariants()),
    slots,
    mobile,
    items: items.map((item) => {
      const anchor = { href: item.href, 'aria-current': item['aria-current'] };
      const notify = onNavigate ? (event: MouseEvent<HTMLAnchorElement>) => onNavigate(item, event) : undefined;
      return {
        item,
        desktopProps: { ...anchor, className: cn(topBarLinkVariants()), onClick: notify },
        sheetProps: {
          ...anchor,
          className: mobile.linkClassName,
          onClick(event: MouseEvent<HTMLAnchorElement>) {
            notify?.(event);
            if (
              !event.defaultPrevented &&
              event.button === 0 &&
              !event.altKey &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey
            ) {
              mobile.close();
            }
          }
        }
      };
    })
  };
}

/** Compose the static per-part utility recipe. */
export function useTopBarPart(kind: PartName) {
  const variants = {
    brand: topBarBrandVariants,
    full: topBarFullVariants,
    compact: topBarCompactVariants,
    end: topBarEndVariants,
    user: topBarUserVariants,
    mobile: topBarCompactVariants
  };
  return { className: cn(variants[kind]()) };
}
