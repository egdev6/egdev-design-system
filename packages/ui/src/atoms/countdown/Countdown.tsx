'use client';

import { type FC, Fragment } from 'react';
import type { CountdownProps } from './types';
import { useCountdown } from './useCountdown';

/** Passive remaining-time readout to one absolute deadline, named and quiet for assistive technology. */
export const Countdown: FC<CountdownProps> = (props) => {
  const countdown = useCountdown(props);
  const readout = (
    <>
      <p {...countdown.labelProps} />
      {countdown.row ? (
        <div className={countdown.row.className}>
          {countdown.units.map((unit) => (
            <Fragment key={unit.key}>
              <span className={countdown.row?.unitClassName}>
                <span className={countdown.row?.valueClassName}>{unit.value}</span>{' '}
                <span className={countdown.row?.nameClassName}>{unit.name}</span>
              </span>{' '}
            </Fragment>
          ))}
        </div>
      ) : null}
    </>
  );
  const date = countdown.time ? <time {...countdown.time} /> : null;
  const status = countdown.status ? <p {...countdown.status} /> : null;

  return (
    <div {...countdown.rootProps}>
      {countdown.footer ? (
        <>
          <div {...countdown.footer.timerProps}>
            {readout}
            {status}
          </div>
          <div className={countdown.footer.className}>
            {countdown.footer.action}
            {date}
          </div>
        </>
      ) : (
        <>
          {readout}
          {date}
          {status}
        </>
      )}
    </div>
  );
};
