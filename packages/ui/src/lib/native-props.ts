type StrippedProps<Props, Key extends PropertyKey> = Omit<Props, Key> & Record<Key, undefined>;

/** Return a shallow copy with each named prop set to undefined, even when absent. */
export function stripProps<Props extends object, const Key extends PropertyKey>(
  rest: Props,
  keys: readonly Key[]
): StrippedProps<Props, Key> {
  const resets = Object.fromEntries(keys.map((key) => [key, undefined] as const));
  return { ...rest, ...resets } as StrippedProps<Props, Key>;
}

export const ariaLabelledByReset = stripProps({}, ['aria-labelledby']);

export const meterInteractionKeys = [
  'tabIndex',
  'accessKey',
  'contentEditable',
  'dangerouslySetInnerHTML',
  'onClick',
  'onChange',
  'defaultValue'
] as const;
