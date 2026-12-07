import { type CSSProperties, useId } from 'react';
import { gaugeConditionIconPaths, normalizeGaugeMeasurement } from '../../atoms/gauge/gauge-model';
import { gaugeArcVariants, gaugeCueVariants, gaugeIconVariants } from '../../atoms/gauge/types';
import { cn } from '../../lib/cn';
import {
  type GaugeGroupProps,
  type GaugeGroupRing,
  groupArcColorVariants,
  groupCenterVariants,
  groupFrameVariants,
  groupListVariants,
  groupPositionVariants,
  groupRootVariants,
  groupRowVariants,
  groupSlotVariants,
  groupValueVariants
} from './types';

type GroupFrameStyle = CSSProperties & { '--eg-gauge-group-size': string };
type GroupArcStyle = CSSProperties & { '--eg-gauge-value': number | undefined; '--eg-gauge-ring-color'?: string };

/** Match ProgressBar validation; exact length also rejects a trailing newline. */
function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && value.length === 7 && /^#[0-9a-fA-F]{6}$/.test(value);
}

function validateText(value: unknown, name: string, required: boolean): void {
  if (value === undefined && !required) {
    return;
  }
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`GaugeGroup: ${name} must be a non-empty string`);
  }
}

function validate(label: string, items: GaugeGroupProps['items'], size: NonNullable<GaugeGroupProps['size']>): void {
  validateText(label, 'label', true);
  if (!Array.isArray(items) || items.length < 1 || items.length > 3) {
    throw new TypeError('GaugeGroup: items must contain one to three readings');
  }
  if (typeof size !== 'number' && size !== 'sm' && size !== 'md' && size !== 'lg') {
    throw new TypeError('GaugeGroup: size must be sm, md, lg or a number');
  }
  Array.from(items).forEach((item: GaugeGroupRing, index: number) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new TypeError(`GaugeGroup: items[${index}] must be an object`);
    }
    validateText(item.label, `items[${index}].label`, true);
    if (typeof item.value !== 'number') {
      throw new TypeError(`GaugeGroup: items[${index}].value must be a number`);
    }
    if (item.state !== undefined && !['normal', 'warning', 'critical', 'muted'].includes(item.state)) {
      throw new TypeError(`GaugeGroup: items[${index}].state is invalid`);
    }
    validateText(item.valueText, `items[${index}].valueText`, false);
    validateText(item.unavailableText, `items[${index}].unavailableText`, false);
    validateText(item.stateText, `items[${index}].stateText`, item.state !== undefined && item.state !== 'normal');
  });
}

export function useGaugeGroup({
  label,
  items,
  size = 'md',
  density = 'default',
  hideList = false,
  decorative = false,
  center,
  className,
  'aria-describedby': describedBy,
  ...rest
}: GaugeGroupProps) {
  const id = useId();
  validate(label, items, size);
  const count = items.length;
  const customSize = typeof size === 'number' && Number.isFinite(size) && size > 0;
  const preset = typeof size === 'number' ? 'md' : size;
  const frameStyle: GroupFrameStyle | undefined = customSize ? { '--eg-gauge-group-size': `${size}px` } : undefined;
  const rows = items.map((item, index) => {
    const model = normalizeGaugeMeasurement(item);
    const state = item.state ?? 'normal';
    const ringColor =
      model.available && state === 'normal' && isHexColor(item.color) ? item.color.toLowerCase() : undefined;
    const valueStyle = { '--eg-gauge-value': model.normalized };
    const arcStyle: GroupArcStyle =
      ringColor === undefined ? valueStyle : { ...valueStyle, '--eg-gauge-ring-color': ringColor };
    const cueId = `${id}-${index}`;
    return {
      ...item,
      ...model,
      state,
      cueId,
      position: count === 1 ? 'Single' : index === 0 ? 'Outer' : index === count - 1 ? 'Inner' : 'Middle',
      slotClassName: cn(groupSlotVariants({ index: index as 0 | 1 | 2, scaled: customSize, density })),
      rowClassName: cn(groupRowVariants()),
      arcClassName: cn(gaugeArcVariants(), groupArcColorVariants({ customColor: ringColor !== undefined })),
      arcStyle,
      iconPath: gaugeConditionIconPaths[state]
    };
  });
  return {
    rootProps: {
      ...rest,
      role: decorative ? undefined : ('group' as const),
      'aria-label': decorative ? undefined : label,
      'aria-describedby': decorative
        ? undefined
        : [...new Set((describedBy ?? '').split(/\s+/).filter(Boolean))].join(' ') || undefined,
      'aria-labelledby': undefined,
      'aria-hidden': decorative ? ('true' as const) : undefined,
      'aria-live': undefined,
      'aria-disabled': undefined,
      'aria-valuemin': undefined,
      'aria-valuemax': undefined,
      'aria-valuenow': undefined,
      'aria-valuetext': undefined,
      tabIndex: undefined,
      accessKey: undefined,
      contentEditable: undefined,
      dangerouslySetInnerHTML: undefined,
      onClick: undefined,
      onChange: undefined,
      defaultValue: undefined,
      style: undefined,
      className: cn(groupRootVariants(), className)
    },
    decorative,
    frameClassName: cn(groupFrameVariants({ size: customSize ? 'custom' : preset })),
    frameStyle,
    centerClassName: cn(groupCenterVariants({ count, scaled: customSize, density })),
    listClassName: cn(groupListVariants({ hideList })),
    positionClassName: cn(groupPositionVariants()),
    valueClassName: cn(groupValueVariants()),
    cueClassName: cn(gaugeCueVariants()),
    iconClassName: cn(gaugeIconVariants()),
    showCenter: rows.some((row) => row.available) && center != null && typeof center !== 'boolean',
    center,
    rows
  };
}
