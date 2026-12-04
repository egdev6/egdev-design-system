import type { FC } from 'react';
import { Icon } from '../icon';
import type { FieldMessageProps } from './types';
import { useFieldMessage } from './useFieldMessage';

/** A form annotation; tone alone never validates or announces. */
export const FieldMessage: FC<FieldMessageProps> = (props) => {
  const message = useFieldMessage(props);
  const { rootTag: Root, contentTag: Content } = message;
  return message.visible ? (
    <Root {...message.rootProps}>
      {message.icon ? <Icon name={message.icon} {...message.iconProps} /> : null}
      <Content {...message.textProps}>{message.children}</Content>
    </Root>
  ) : null;
};
