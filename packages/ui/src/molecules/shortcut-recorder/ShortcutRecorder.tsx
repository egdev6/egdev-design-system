'use client';

import { type FC, Fragment } from 'react';
import { Button } from '../../atoms/button';
import { FieldMessage } from '../../atoms/field-message';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { Kbd } from '../../atoms/kbd';
import { VisuallyHidden } from '../../primitives/visually-hidden';
import type { ShortcutRecorderProps } from './types';
import { useShortcutRecorder } from './useShortcutRecorder';

/** A settings control for recording or clearing one application-managed keyboard shortcut. */
export const ShortcutRecorder: FC<ShortcutRecorderProps> = (props) => {
  const recorder = useShortcutRecorder(props);
  return (
    <div {...recorder.rootProps}>
      <div {...recorder.statusProps}>
        {recorder.keycaps.length > 0 ? (
          <div className={recorder.keysClassName}>
            {recorder.keycaps.map(({ key, text }, index) => (
              <Fragment key={key}>
                {index > 0 && ' '}
                <Kbd size={recorder.keycapSize}>{text}</Kbd>
              </Fragment>
            ))}
          </div>
        ) : (
          <FieldMessage>{recorder.empty}</FieldMessage>
        )}
        {recorder.prompt ? <FieldMessage tone='info'>{recorder.prompt}</FieldMessage> : null}
        {recorder.rejection ? <FieldMessage tone='error'>{recorder.rejection}</FieldMessage> : null}
        {recorder.error ? <FieldMessage tone='error'>{recorder.error}</FieldMessage> : null}
        {recorder.notice ? <VisuallyHidden>{recorder.notice}</VisuallyHidden> : null}
      </div>
      <div className={recorder.actionsClassName}>
        <IconButton
          {...recorder.recordProps}
          type='button'
          variant='outline'
          size={recorder.buttonSize}
          icon={<Icon name='keyboard' />}
        />
        {recorder.clear ? (
          <Button
            type='button'
            variant='neutral'
            size={recorder.buttonSize}
            labelWrap={true}
            onClick={recorder.clear.onClick}
          >
            {recorder.clear.text}
          </Button>
        ) : null}
      </div>
    </div>
  );
};
