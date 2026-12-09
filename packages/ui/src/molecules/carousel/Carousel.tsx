'use client';

import type { FC } from 'react';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { ProgressBar } from '../../atoms/progress-bar';
import { VisuallyHidden } from '../../primitives/visually-hidden';
import type { CarouselProps } from './types';
import { useCarousel } from './useCarousel';

/** Manually navigated read-only slides; no autoplay, selection-widget semantics or hidden slides. */
export const Carousel: FC<CarouselProps> = (props) => {
  const carousel = useCarousel(props);
  const track = (
    <div {...carousel.trackProps}>
      {carousel.slides.map(({ item, props: slideProps }) => (
        <div key={item.value} {...slideProps}>
          {carousel.coverflowSlideClassName ? (
            <div className={carousel.coverflowSlideClassName}>{item.children}</div>
          ) : (
            item.children
          )}
        </div>
      ))}
    </div>
  );
  return (
    <div {...carousel.rootProps}>
      <div className={carousel.headerClassName}>
        <span {...carousel.labelProps}>{carousel.label}</span>
        <div {...carousel.controlsProps}>
          <span className={carousel.counterClassName} aria-hidden='true'>
            <span className={carousel.currentClassName}>{carousel.currentText}</span> / {carousel.totalText}
          </span>
          <IconButton
            {...carousel.previousProps}
            label={carousel.messages.previousSlide}
            variant='ghost'
            size='lg'
            icon={<Icon name='arrow-right' className={carousel.previousIconClassName} />}
          />
          <IconButton
            {...carousel.nextProps}
            label={carousel.messages.nextSlide}
            variant='ghost'
            size='lg'
            icon={<Icon name='arrow-right' className={carousel.nextIconClassName} />}
          />
        </div>
        {carousel.actions && <div className={carousel.actionsClassName}>{carousel.actions}</div>}
      </div>
      {carousel.coverflowViewportClassName ? (
        <div key='coverflow' className={carousel.coverflowViewportClassName}>
          {track}
        </div>
      ) : (
        track
      )}
      {carousel.slides.length === 0 && <p>{carousel.messages.empty}</p>}
      <div className={carousel.progressClassName}>
        <ProgressBar value={carousel.progress} size='sm' variant='default' />
      </div>
      <VisuallyHidden id={carousel.instructionId}>{carousel.messages.instructions}</VisuallyHidden>
      <VisuallyHidden role='status' aria-atomic='true'>
        {carousel.status}
      </VisuallyHidden>
    </div>
  );
};
