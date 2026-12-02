import type { FC } from 'react';
import { Icon } from '../../atoms/icon';
import { PhotoFrame } from '../../atoms/photo-frame';
import type {
  LiveBandFieldProps,
  LiveBandListProps,
  LiveBandRowProps,
  LiveBandRowsProps,
  LiveBandStreamsProps,
  LiveBandVodProps
} from './types';
import { useLiveBandField, useLiveBandParts, useLiveBandRows, useLiveBandStreams, useLiveBandVod } from './useLiveBand';
/** Unpainted field for host-supplied event content. */
export const LiveBandField: FC<LiveBandFieldProps> = (props) => {
  const { children, rootProps } = useLiveBandField(props);
  return <div {...rootProps}>{children}</div>;
};
/** Independent recording and archive grid. */
export const LiveBandStreams: FC<LiveBandStreamsProps> = (props) => {
  const { children, rootProps } = useLiveBandStreams(props);
  return <div {...rootProps}>{children}</div>;
};
/** Single whole-card recording link with an optional managed preview. */
export const LiveBandVod: FC<LiveBandVodProps> = (props) => {
  const { children, rootProps, media, duration } = useLiveBandVod(props);
  const length = duration && <div className={duration.className}>{duration.text}</div>;
  return (
    <a {...rootProps}>
      {media && (
        <div className={media.containerClassName}>
          <div className={media.className}>
            <div className={media.frameClassName}>
              <div className={media.surfaceClassName}>
                <PhotoFrame {...media.thumbnail} ratio={16 / 9} variant='default' />
                <span className={media.playClassName}>
                  <Icon name='play' filled={true} />
                </span>
              </div>
            </div>
            {length}
          </div>
        </div>
      )}
      {children}
      {!media && length}
    </a>
  );
};
/** Passive column preserving consumer order. */
export const LiveBandList: FC<LiveBandListProps> = ({ children }) => {
  const { listClassName } = useLiveBandParts();
  return <div className={listClassName}>{children}</div>;
};
/** Semantic list omitted when empty. */
export const LiveBandRows: FC<LiveBandRowsProps> = (props) => {
  const { children, hasRows, rootProps } = useLiveBandRows(props);
  return hasRows ? <ul {...rootProps}>{children}</ul> : null;
};
/** One semantic recording row. */
export const LiveBandRow: FC<LiveBandRowProps> = ({ children }) => {
  const { rowClassName } = useLiveBandParts();
  return <li className={rowClassName}>{children}</li>;
};
