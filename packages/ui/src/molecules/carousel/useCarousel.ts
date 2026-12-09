'use client';

import {
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { cn } from '@/lib/cn';
import { stripProps } from '@/lib/native-props';
import { isNonBlank, textOrUndefined } from '@/lib/text';
import {
  type CarouselItem,
  type CarouselMessages,
  type CarouselProps,
  carouselActionsVariants,
  carouselArrowVariants,
  carouselControlsVariants,
  carouselCounterVariants,
  carouselCoverflowContentVariants,
  carouselCoverflowViewportVariants,
  carouselCurrentVariants,
  carouselHeaderVariants,
  carouselLabelVariants,
  carouselProgressVariants,
  carouselRailFadeVariants,
  carouselSlideVariants,
  carouselTrackVariants,
  carouselVariants,
  defaultCarouselMessages
} from './types';

type Drag = { id: number; startX: number; startY: number; lastX: number; captured: boolean; track: HTMLDivElement };
type Request = { value: string; focus: boolean; navigation: boolean };
type SmoothScroll = {
  viewport: HTMLDivElement;
  slide: HTMLDivElement;
  left: number;
  lastLeft: number;
  viewportWidth: number;
  slideWidth: number;
};
type RootProps = ComponentPropsWithoutRef<'div'> & { 'data-state': 'idle' | 'dragging' | 'empty' };
type Slide = {
  item: CarouselItem;
  props: ComponentPropsWithoutRef<'div'> & { ref: (node: HTMLDivElement | null) => void };
};
type CarouselResult = {
  rootProps: RootProps & { ref: React.RefObject<HTMLDivElement | null> };
  trackProps: ComponentPropsWithoutRef<'div'> & { ref: React.RefObject<HTMLDivElement | null> };
  coverflowViewportClassName?: string;
  coverflowSlideClassName?: string;
  labelProps: { id: string; className: string };
  label: string;
  headerClassName: string;
  controlsProps: { ref: React.RefObject<HTMLDivElement | null>; className: string };
  actions: CarouselProps['actions'];
  actionsClassName: string;
  counterClassName: string;
  currentClassName: string;
  progressClassName: string;
  previousIconClassName: string;
  nextIconClassName: string;
  counter: string;
  currentText: string;
  totalText: string;
  progress: number;
  previousProps: Omit<ComponentPropsWithoutRef<'button'>, 'children'>;
  nextProps: Omit<ComponentPropsWithoutRef<'button'>, 'children'>;
  messages: CarouselMessages;
  instructionId: string;
  status: string;
  slides: Slide[];
};

const rootLabelReset = stripProps({}, ['aria-label']);
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
/** Alignment drift below half a CSS pixel is rounding noise, not a misaligned slide. */
const ALIGN_TOLERANCE = 0.5;
type CoverflowOffsets = CSSProperties & { '--eg-rail-d': number; '--eg-rail-ad': number };
const FLAT_COVERFLOW: CoverflowOffsets = { '--eg-rail-d': 0, '--eg-rail-ad': 0 };

function updateCoverflow(viewport: HTMLDivElement) {
  const bounds = viewport.getBoundingClientRect();
  const center = bounds.left + bounds.width / 2;
  // Read only untransformed snap boxes. Batch all layout reads before changing any poster's paint.
  const positions = Array.from(viewport.children, (child) => {
    const { left, width } = child.getBoundingClientRect();
    return { slide: child as HTMLDivElement, center: left + width / 2, width };
  });
  positions.forEach(({ slide, center: slideCenter, width }, index) => {
    const neighbor = positions[index + 1] ?? positions[index - 1];
    // Center-to-center distance includes the actual token gap at this width and works in either direction.
    const pitch = neighbor ? Math.abs(neighbor.center - slideCenter) : width;
    const distance = slideCenter - center;
    const raw = bounds.width > 0 && width > 0 && pitch > 0 && Number.isFinite(pitch) ? distance / pitch : NaN;
    const d = Number.isFinite(raw) && Math.abs(distance) >= ALIGN_TOLERANCE ? Math.max(-2.5, Math.min(2.5, raw)) : 0;
    slide.style.setProperty('--eg-rail-d', String(d));
    slide.style.setProperty('--eg-rail-ad', String(Math.min(1.6, Math.abs(d))));
  });
}

function localize(messages: CarouselProps['messages']): CarouselMessages {
  const text = (key: Exclude<keyof CarouselMessages, 'position'>) => {
    const candidate = messages?.[key];
    return textOrUndefined(candidate) ?? defaultCarouselMessages[key];
  };
  return {
    previousSlide: text('previousSlide'),
    nextSlide: text('nextSlide'),
    carousel: text('carousel'),
    slide: text('slide'),
    instructions: text('instructions'),
    empty: text('empty'),
    position: (current, total, label) => {
      try {
        const candidate = messages?.position?.(current, total, label);
        if (isNonBlank(candidate)) {
          return candidate;
        }
      } catch {
        // Invalid consumer formatters must not destroy the collection's accessible names.
      }
      return defaultCarouselMessages.position(current, total, label);
    }
  };
}

/** Coordinate accepted identities, bounded input, physical scroll geometry and focus repair. */
export function useCarousel({
  items,
  label,
  value,
  defaultValue,
  onValueChange,
  messages: overrides,
  trackLayout = 'default',
  fadeEdges = false,
  hideScrollbar,
  coverflow = false,
  variant = 'default',
  actions,
  className,
  onKeyDown,
  onFocusCapture,
  onBlurCapture,
  ...native
}: CarouselProps): CarouselResult {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const coverflowFrame = useRef<{ view: Window; id: number } | null>(null);
  const railCoverflow = trackLayout === 'rail' && coverflow === true;
  const railFade = trackLayout === 'rail' && fadeEdges ? carouselRailFadeVariants() : undefined;
  const queueCoverflow = () => {
    const viewport = track.current;
    const view = viewport?.ownerDocument.defaultView;
    if (!railCoverflow || !viewport || !view || coverflowFrame.current) {
      return;
    }
    const id = view.requestAnimationFrame(() => {
      coverflowFrame.current = null;
      updateCoverflow(viewport);
    });
    coverflowFrame.current = { view, id };
  };
  // Realm-safe: action buttons and buttons outside the controls do not belong to Carousel.
  const isDisabledControl = (node: Element | null) =>
    node?.tagName === 'BUTTON' && controls.current?.contains(node) === true && (node as HTMLButtonElement).disabled;
  const focused = useRef<HTMLElement | null>(null);
  const previousSlide = useRef<HTMLDivElement | undefined>(undefined);
  const pending = useRef<Request | null>(null);
  const drag = useRef<Drag | null>(null);
  const scrolling = useRef(false);
  const smoothScroll = useRef<SmoothScroll | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Native listeners and timers call the latest render's handlers; see the layout effect.
  const latest = useRef<{ settle: (ended?: boolean) => void; resize: (windowResize?: boolean) => void } | null>(null);
  const [internal, setInternal] = useState(defaultValue);
  const [dragging, setDragging] = useState(false);
  const [rtl, setRtl] = useState(native.dir === 'rtl');
  const [status, setStatus] = useState('');
  const [rootFocusable, setRootFocusable] = useState(false);
  const labelId = useId();
  const trackId = useId();
  const instructionId = useId();
  const emphasis =
    (trackLayout === 'default' || trackLayout === 'rail') && variant === 'current-emphasis'
      ? 'current-emphasis'
      : 'default';
  const unique = new Set(items.map((item) => item.value));
  const valid = unique.size === items.length && items.every((item) => item.value.trim() && item.label.trim());
  const collection = valid ? items : [];
  const identity = value === undefined ? internal : value;
  const index = Math.max(
    0,
    collection.findIndex((item) => item.value === identity)
  );
  const accepted = collection[index]?.value;
  const messages = localize(overrides);
  const lastAccepted = useRef(accepted);
  const currentNode = () => (accepted === undefined ? undefined : nodes.current.get(accepted));
  const isRTL = () => {
    const element = root.current;
    if (!element) {
      return rtl;
    }
    const computed = getComputedStyle(element).direction;
    return computed ? computed === 'rtl' : element.closest('[dir]')?.getAttribute('dir') === 'rtl';
  };
  const clearSettlement = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
  };
  const resetSettlement = () => {
    clearSettlement();
    scrolling.current = false;
    smoothScroll.current = null;
  };
  const yieldSmoothScroll = () => {
    if (smoothScroll.current) {
      resetSettlement();
    }
  };
  const scroll = (left: number) => {
    track.current?.scrollBy?.({ left, behavior: 'instant' });
  };
  const align = (source: 'layout' | 'navigation' | 'window-resize' = 'layout') => {
    const node = currentNode();
    const viewport = track.current;
    if (!node || !viewport?.scrollTo) {
      resetSettlement();
      return;
    }
    const a = node.getBoundingClientRect();
    const b = viewport.getBoundingClientRect();
    const distance = (a.left + a.right - b.left - b.right) / 2;
    const offset = viewport.scrollLeft;
    const left = offset + distance;
    const motion = smoothScroll.current;
    // Commits (including the status update) and initial ResizeObserver reports can happen mid-trip.
    // The absolute destination doesn't change as the viewport scrolls toward it.
    if (
      motion?.viewport === viewport &&
      motion.slide === node &&
      trackLayout === 'rail' &&
      source !== 'window-resize' &&
      motion.viewportWidth === b.width &&
      motion.slideWidth === a.width &&
      Math.abs(left - motion.left) < ALIGN_TOLERANCE
    ) {
      return;
    }
    resetSettlement();
    if (!Number.isFinite(distance)) {
      return;
    }
    // Absolute and tolerant: some hosts (WebView2) treat any relative scrollBy on a mandatory snap
    // track as directional intent and snap to the next slide, even for sub-pixel rounding drift.
    if (Math.abs(distance) < ALIGN_TOLERANCE) {
      if (motion?.viewport === viewport && Math.abs(offset - motion.left) >= ALIGN_TOLERANCE) {
        // A superseded trip can still be aimed elsewhere. Stop it without nudging this snap position.
        viewport.scrollTo({ left: offset, behavior: 'instant' });
      }
      return;
    }
    const smooth =
      source === 'navigation' &&
      trackLayout === 'rail' &&
      viewport.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === false;
    if (smooth) {
      // Arm completion before scrolling: some hosts can dispatch scroll and scrollend synchronously.
      smoothScroll.current = {
        viewport,
        slide: node,
        left,
        lastLeft: offset,
        viewportWidth: b.width,
        slideWidth: a.width
      };
      scheduleSettlement();
    }
    viewport.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' });
  };
  const request = (next: number, focus: boolean, navigation = false) => {
    const item = collection[next];
    if (!item || item.value === accepted) {
      return;
    }
    pending.current = { value: item.value, focus, navigation };
    if (value === undefined) {
      setInternal(item.value);
    }
    onValueChange?.(item.value);
  };
  const settle = (ended = false) => {
    const motion = smoothScroll.current;
    if (motion) {
      const offset = motion.viewport.scrollLeft;
      if (ended && Math.abs(offset - motion.left) >= ALIGN_TOLERANCE) {
        // A scrollend from an earlier trip must not complete a new one at an intermediate position.
        return;
      }
      if (!ended && offset !== motion.lastLeft) {
        // The quiet timer can fire before a queued scroll event; require a stable position too.
        scheduleSettlement();
        return;
      }
      smoothScroll.current = null;
      align();
      return;
    }
    clearSettlement();
    if (drag.current?.captured || !scrolling.current || !track.current || !collection.length) {
      return;
    }
    scrolling.current = false;
    const viewport = track.current.getBoundingClientRect();
    if (viewport.width <= 0) {
      return;
    }
    const center = (viewport.left + viewport.right) / 2;
    let nearest = index;
    let distance = Infinity;
    collection.forEach((item, itemIndex) => {
      const rect = nodes.current.get(item.value)?.getBoundingClientRect();
      if (!rect) {
        return;
      }
      const candidate = Math.abs((rect.left + rect.right) / 2 - center);
      if (candidate < distance) {
        distance = candidate;
        nearest = itemIndex;
      }
    });
    request(nearest, !!currentNode()?.contains(document.activeElement));
    // A controlled request may be rejected; physical scrolling never commits its own identity.
    if (value !== undefined || nearest === index) {
      align();
    }
  };
  const scheduleSettlement = () => {
    clearSettlement();
    scrolling.current = true;
    const motion = smoothScroll.current;
    if (motion) {
      motion.lastLeft = motion.viewport.scrollLeft;
    }
    if (!drag.current?.captured) {
      timer.current = setTimeout(() => latest.current?.settle(), 120);
    }
  };
  const release = () => {
    const gesture = drag.current;
    drag.current = null;
    if (gesture?.captured && gesture.track.hasPointerCapture?.(gesture.id)) {
      gesture.track.releasePointerCapture(gesture.id);
    }
  };
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const gesture = drag.current;
    if (!gesture || event.pointerId !== gesture.id) {
      return;
    }
    const captured = gesture.captured;
    release();
    if (captured) {
      setDragging(false);
      if (cancelled) {
        align();
      } else {
        scrolling.current = true;
        settle();
      }
    }
  };

  useEffect(() => {
    if (!valid && process.env.NODE_ENV !== 'production') {
      console.warn(
        'Carousel: items require non-empty unique values and non-empty labels; rendering an empty collection.'
      );
    }
  }, [valid]);

  useClientLayoutEffect(() => {
    if (!railCoverflow) {
      return;
    }
    return () => {
      const frame = coverflowFrame.current;
      if (frame) {
        frame.view.cancelAnimationFrame(frame.id);
        coverflowFrame.current = null;
      }
    };
  }, [railCoverflow]);

  useClientLayoutEffect(() => {
    // Refresh before aligning: a host may dispatch scrollend or ResizeObserver callbacks for this
    // commit's scroll before passive effects re-run, and stale closures would restore the old slide.
    latest.current = {
      settle,
      resize: (windowResize) => {
        if (!drag.current?.captured) {
          align(windowResize ? 'window-resize' : 'layout');
        }
        queueCoverflow();
      }
    };
    const direction = isRTL();
    if (direction !== rtl) {
      setRtl(direction);
    }
    const node = currentNode();
    const oldSlide = previousSlide.current;
    const active = document.activeElement;
    const remembered = focused.current;
    const inside = !!root.current?.contains(active);
    const strandedBodyFocus =
      remembered && active === document.body && (!remembered.isConnected || isDisabledControl(remembered));
    const stranded =
      (inside && ((oldSlide !== node && !!oldSlide?.contains(active)) || isDisabledControl(active))) ||
      strandedBodyFocus;
    const committed = accepted !== lastAccepted.current;
    const userRequest = committed && pending.current?.value === accepted ? pending.current : null;
    const moveFocus = !!stranded || (!!userRequest?.focus && !!oldSlide?.contains(active));
    if (moveFocus) {
      if (node) {
        node.focus({ preventScroll: true });
      } else {
        const button = controls.current?.querySelector<HTMLButtonElement>('button:not(:disabled)');
        if (button) {
          button.focus({ preventScroll: true });
        } else if (root.current) {
          root.current.tabIndex = -1;
          setRootFocusable(true);
          root.current.focus({ preventScroll: true });
        }
      }
    }
    if (committed) {
      setStatus(
        userRequest && !moveFocus && !node?.contains(active) && collection[index]
          ? messages.position(index + 1, collection.length, collection[index].label)
          : ''
      );
      pending.current = null;
    }
    if (value === undefined && internal !== accepted) {
      setInternal(accepted);
    }
    lastAccepted.current = accepted;
    previousSlide.current = node;
    if (!drag.current?.captured) {
      align(userRequest?.navigation ? 'navigation' : 'layout');
    }
    queueCoverflow();
  });

  // Re-observe the current slides; listeners delegate to `latest`, never to this render's closures.
  useEffect(() => {
    const viewport = track.current;
    const onScrollEnd = () => latest.current?.settle(true);
    const onResize = () => latest.current?.resize(true);
    viewport?.addEventListener('scrollend', onScrollEnd);
    window.addEventListener('resize', onResize);
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => latest.current?.resize());
    if (viewport) {
      observer?.observe(viewport);
    }
    for (const node of nodes.current.values()) {
      observer?.observe(node);
    }
    return () => {
      viewport?.removeEventListener('scrollend', onScrollEnd);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  });
  useEffect(
    () => () => {
      resetSettlement();
      release();
    },
    []
  );

  const {
    children: _children,
    dangerouslySetInnerHTML: _html,
    role: _role,
    'aria-label': _ariaLabel,
    'aria-labelledby': _labelledBy,
    'aria-roledescription': _roleDescription,
    tabIndex: _tabIndex,
    ...rest
  } = native as typeof native & {
    children?: unknown;
    role?: unknown;
    'aria-label'?: unknown;
    'aria-labelledby'?: unknown;
    'aria-roledescription'?: unknown;
    tabIndex?: unknown;
  };
  const describedBy = [...new Set(`${native['aria-describedby'] ?? ''} ${instructionId}`.trim().split(/\s+/))].join(
    ' '
  );
  const currentText = String(collection.length ? index + 1 : 0).padStart(2, '0');
  const totalText = String(collection.length).padStart(2, '0');
  return {
    rootProps: {
      ...rest,
      ref: root,
      role: 'group',
      ...rootLabelReset,
      'aria-labelledby': labelId,
      'aria-roledescription': messages.carousel,
      'aria-describedby': describedBy,
      tabIndex: rootFocusable ? -1 : undefined,
      'data-state': collection.length ? (dragging ? 'dragging' : 'idle') : 'empty',
      className: cn(carouselVariants(), className),
      onFocusCapture: (event) => {
        const target = event.target as HTMLElement;
        const owned =
          target === root.current ||
          controls.current?.contains(target) ||
          [...nodes.current.values()].some((node) => node === target);
        focused.current = owned ? target : null;
        onFocusCapture?.(event);
      },
      onBlurCapture: (event) => {
        const target = event.target as HTMLElement;
        const related = event.relatedTarget as Node | null;
        const disabledBlur = isDisabledControl(target) && (!related || related === document.body);
        const removedBlur = focused.current === target && !target.isConnected && !related;
        if (!event.currentTarget.contains(related) && !disabledBlur && !removedBlur) {
          focused.current = null;
          setRootFocusable(false);
        }
        onBlurCapture?.(event);
      },
      onKeyDown: (event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
          return;
        }
        const target = event.target;
        if (![...nodes.current.values()].some((node) => node === target)) {
          return;
        }
        let next: number;
        switch (event.key) {
          case 'Home':
            next = 0;
            break;
          case 'End':
            next = collection.length - 1;
            break;
          case 'ArrowRight':
            next = index + (isRTL() ? -1 : 1);
            break;
          case 'ArrowLeft':
            next = index + (isRTL() ? 1 : -1);
            break;
          default:
            return;
        }
        event.preventDefault();
        request(next, true, true);
      }
    },
    trackProps: {
      id: trackId,
      ref: track,
      className: cn(
        carouselTrackVariants({ trackLayout, variant: emphasis, hideScrollbar, coverflow: railCoverflow }),
        !railCoverflow && railFade
      ),
      onScroll: () => {
        scheduleSettlement();
        queueCoverflow();
      },
      onWheel: (event) => {
        if (
          !event.defaultPrevented &&
          !event.ctrlKey &&
          (event.deltaX !== 0 || (event.shiftKey && event.deltaY !== 0))
        ) {
          yieldSmoothScroll();
        }
      },
      onPointerDown: (event) => {
        if (
          event.defaultPrevented ||
          event.pointerType !== 'mouse' ||
          event.button !== 0 ||
          event.isPrimary === false
        ) {
          return;
        }
        const target = event.target as Element;
        const selectableText = [...target.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()
        );
        if (
          target.closest('a,button,input,select,textarea,[contenteditable="true"],[tabindex]:not([role="group"])') ||
          (selectableText && getComputedStyle(target).userSelect !== 'none') ||
          !window.getSelection()?.isCollapsed
        ) {
          return;
        }
        drag.current = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          lastX: event.clientX,
          captured: false,
          track: event.currentTarget
        };
      },
      onPointerMove: (event) => {
        const gesture = drag.current;
        if (!gesture || event.pointerId !== gesture.id) {
          return;
        }
        const dx = event.clientX - gesture.startX;
        if (!gesture.captured) {
          if (Math.abs(event.clientY - gesture.startY) > Math.abs(dx)) {
            release();
            return;
          }
          if (Math.abs(dx) < 4 || !window.getSelection()?.isCollapsed) {
            return;
          }
          gesture.captured = true;
          smoothScroll.current = null;
          clearSettlement();
          gesture.track.setPointerCapture?.(gesture.id);
          setDragging(true);
        }
        event.preventDefault();
        scroll(gesture.lastX - event.clientX);
        gesture.lastX = event.clientX;
      },
      onPointerUp: (event) => endDrag(event, false),
      onPointerCancel: (event) => {
        // The browser is taking over a native pan, not entering the mouse drag path.
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
          yieldSmoothScroll();
        }
        endDrag(event, true);
      },
      onLostPointerCapture: (event) => endDrag(event, true),
      onDragStart: (event) => {
        if (drag.current) {
          event.preventDefault();
        }
      }
    },
    coverflowViewportClassName: railCoverflow ? cn(carouselCoverflowViewportVariants(), railFade) : undefined,
    coverflowSlideClassName: railCoverflow ? cn(carouselCoverflowContentVariants()) : undefined,
    labelProps: { id: labelId, className: cn(carouselLabelVariants()) },
    label,
    headerClassName: cn(carouselHeaderVariants({ trackLayout })),
    controlsProps: { ref: controls, className: cn(carouselControlsVariants()) },
    actions,
    actionsClassName: cn(carouselActionsVariants()),
    counterClassName: cn(carouselCounterVariants()),
    currentClassName: cn(carouselCurrentVariants()),
    progressClassName: cn(carouselProgressVariants({ trackLayout })),
    previousIconClassName: cn(carouselArrowVariants({ reversed: !rtl })),
    nextIconClassName: cn(carouselArrowVariants({ reversed: rtl })),
    counter: `${currentText} / ${totalText}`,
    currentText,
    totalText,
    progress: collection.length ? (100 * (index + 1)) / collection.length : 0,
    previousProps: {
      type: 'button',
      disabled: !collection.length || index === 0,
      'aria-controls': trackId,
      onClick: () => request(index - 1, false, true)
    },
    nextProps: {
      type: 'button',
      disabled: !collection.length || index === collection.length - 1,
      'aria-controls': trackId,
      onClick: () => request(index + 1, false, true)
    },
    messages,
    instructionId,
    status,
    slides: collection.map((item, itemIndex) => ({
      item,
      props: {
        ref: (node) => {
          if (node) {
            nodes.current.set(item.value, node);
          } else {
            nodes.current.delete(item.value);
          }
        },
        role: 'group',
        'aria-roledescription': messages.slide,
        'aria-label': messages.position(itemIndex + 1, collection.length, item.label),
        'aria-describedby': instructionId,
        'aria-current': itemIndex === index ? 'true' : undefined,
        tabIndex: itemIndex === index ? 0 : -1,
        className: cn(carouselSlideVariants({ trackLayout, variant: emphasis, coverflow: railCoverflow })),
        style: railCoverflow ? FLAT_COVERFLOW : undefined
      }
    }))
  };
}
