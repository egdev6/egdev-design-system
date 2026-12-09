import { Children, type ComponentPropsWithoutRef } from 'react';
import { cn } from '../../lib/cn';
import { isNonBlank } from '../../lib/text';
import { surfaceVariants } from '../../primitives/surface/types';
import {
  type LiveBandFieldProps,
  type LiveBandRowsProps,
  type LiveBandStreamsProps,
  type LiveBandVodProps,
  liveBandFieldVariants,
  liveBandListVariants,
  liveBandRowsVariants,
  liveBandRowVariants,
  liveBandStreamsVariants,
  liveBandVodContainerVariants,
  liveBandVodDurationVariants,
  liveBandVodFrameVariants,
  liveBandVodMediaVariants,
  liveBandVodPlayVariants,
  liveBandVodSurfaceVariants,
  liveBandVodVariants
} from './types';

/** Strip semantic overrides and handlers even from untyped consumers. */
function passive<T extends object>(native: T): T {
  return Object.fromEntries(
    Object.entries(native).filter(
      ([key]) =>
        !/^on[A-Z]/.test(key) &&
        ![
          'role',
          'style',
          'dangerouslySetInnerHTML',
          'tabIndex',
          'contentEditable',
          'accessKey',
          'aria-hidden',
          'aria-live',
          'aria-pressed',
          'aria-selected',
          'aria-disabled',
          'ref'
        ].includes(key)
    )
  ) as T;
}
export function useLiveBandField({ children, className, ...native }: LiveBandFieldProps) {
  return { children, rootProps: { ...passive(native), className: cn(liveBandFieldVariants(), className) } };
}
export function useLiveBandStreams({ children, className, ...native }: LiveBandStreamsProps) {
  return { children, rootProps: { ...passive(native), className: cn(liveBandStreamsVariants(), className) } };
}
type VodThumbnail = NonNullable<LiveBandVodProps['thumbnail']>;
type LiveBandVodResult = {
  children: LiveBandVodProps['children'];
  rootProps: ComponentPropsWithoutRef<'a'>;
  media?: {
    thumbnail: VodThumbnail;
    containerClassName: string;
    className: string;
    frameClassName: string;
    surfaceClassName: string;
    playClassName: string;
  };
  duration?: { text: string; className: string };
};

function resolveThumbnail(input: LiveBandVodProps['thumbnail']): VodThumbnail | undefined {
  if (typeof input !== 'object' || input === null) {
    return undefined;
  }
  const { src, alt } = input;
  if (!isNonBlank(src) || (alt !== '' && !isNonBlank(alt))) {
    return undefined;
  }
  return { src, alt };
}

export function useLiveBandVod({
  children,
  href,
  thumbnail,
  durationText,
  ...native
}: LiveBandVodProps): LiveBandVodResult {
  const { className: _className, ...rest } = passive(native) as typeof native & { className?: string };
  const preview = resolveThumbnail(thumbnail);
  const text = typeof durationText === 'string' ? durationText.trim() : '';
  return {
    children,
    rootProps: {
      ...rest,
      href,
      className: cn(surfaceVariants({ padding: 'none' }), liveBandVodVariants({ managed: Boolean(preview || text) }))
    },
    media: preview && {
      thumbnail: preview,
      containerClassName: cn(liveBandVodContainerVariants()),
      className: cn(liveBandVodMediaVariants()),
      frameClassName: cn(liveBandVodFrameVariants()),
      surfaceClassName: cn(surfaceVariants({ padding: 'none' }), liveBandVodSurfaceVariants()),
      playClassName: cn(
        surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'full' }),
        liveBandVodPlayVariants()
      )
    },
    duration: text
      ? {
          text,
          className: cn(
            surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'md' }),
            liveBandVodDurationVariants({ placement: preview ? 'media' : 'body' })
          )
        }
      : undefined
  };
}
export function useLiveBandRows({ children, className, ...native }: LiveBandRowsProps) {
  return {
    children,
    hasRows: Children.toArray(children).length > 0,
    rootProps: { ...passive(native), className: cn(liveBandRowsVariants(), className) }
  };
}
export function useLiveBandParts() {
  return { listClassName: cn(liveBandListVariants()), rowClassName: cn(liveBandRowVariants()) };
}
