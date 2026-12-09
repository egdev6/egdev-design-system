import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Button } from '../atoms/button';
import { Icon } from '../atoms/icon';
import { ModuleCard, type ModuleCardProps } from '../molecules/module-card';

// Observed before the extraction. Pin sets, not class order or generated IDs.
const surface = 'eg-surface box-border border border-solid';
const sheen = 'bg-[image:var(--gradient-sheen)]';
const solidPaint = `${sheen} bg-surface-1 border-border-hairline shadow-[var(--shadow-edge),var(--shadow-elev-1)]`;
const overlayInset = 'group-data-[tone=overlay]/module-card:px-5';
const pulsoFallback =
  '[@supports_not_((color:color-mix(in_srgb,black,transparent))_and_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px))))]:[:root[data-eg-register=pulso]_&]';
const rootLayout = [
  'eg-module-card group/module-card flex flex-col min-w-0 gap-4 p-5 font-sans overflow-visible',
  'text-fg-default transform-none transition-none animate-none',
  'data-[variant=banded]:gap-0 data-[variant=banded]:p-0 data-[tone=overlay]:bg-none',
  'data-[state=error]:border-status-danger/40 data-[state=stopped]:border-dashed data-[state=stopped]:border-border-control',
  'data-[state=stopped]:bg-transparent data-[state=stopped]:bg-none data-[state=stopped]:shadow-none'
];
const overlayPaint = [
  'bg-surface-overlay backdrop-blur-overlay backdrop-saturate-150 border-border-hairline-strong',
  'shadow-[var(--shadow-edge-strong),var(--shadow-elev-3)] not-supports-[backdrop-filter]:bg-surface-2',
  '[--color-fg-brand-raised:var(--color-primitive-red-250)]',
  '[--color-fg-brand-default:var(--color-fg-brand-raised)] [--color-fg-brand-hover:var(--color-fg-brand-raised)]',
  '[--color-link-default:var(--color-fg-brand-raised)] [--color-link-hover:var(--color-primitive-red-200)]',
  '[@media(hover:hover)]:[&_.eg-link.text-link-default:hover]:text-link-hover',
  '[@media(prefers-reduced-transparency:reduce)]:bg-surface-2 [@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none',
  `${pulsoFallback}:bg-surface-2 ${pulsoFallback}:backdrop-filter-none`
].join(' ');
const bandPaint = `${surface} border-border-hairline shadow-edge border-x-0 p-0 rounded-none`;
const statusBadge = {
  default: ['Ready', 'status-info'],
  error: ['Needs attention', 'status-danger'],
  stopped: ['Stopped', 'fg-secondary']
} as const;
const glyph = 'eg-icon inline-block align-middle shrink-0 fill-none stroke-current stroke-(length:--icon-stroke)';
const checkTokens = (element: Element | null | undefined, ...tokens: string[]) =>
  expect(new Set(element?.classList)).toEqual(new Set(tokens.join(' ').trim().split(/\s+/)));
const inputs = (['default', 'error', 'stopped'] as const).flatMap((status) =>
  (['default', 'banded'] as const).flatMap((variant) =>
    (['surface-1', 'overlay'] as const).map((tone) => [status, variant, tone] as const)
  )
);

type StoppedInput = Pick<Extract<ModuleCardProps, { status: 'stopped' }>, 'status' | 'variant' | 'tone'>;

it.each(inputs)('preserves ModuleCard %s/%s/%s class sets and part order (AC-08)', (status, variant, tone) => {
  const stopped = status === 'stopped';
  const banded = !stopped && variant === 'banded';
  const overlay = !stopped && tone === 'overlay';
  const requested =
    status !== 'stopped'
      ? { status, variant, tone }
      : variant === 'default' && tone === 'surface-1'
        ? { status, variant, tone }
        : ({ status, variant, tone } as unknown as StoppedInput);
  render(
    <ModuleCard
      title='Capability'
      {...requested}
      level={3}
      actions={<Button>Manage</Button>}
      icon={<Icon name='plug' />}
      footer={<small>Metadata</small>}
    >
      <p>Body</p>
    </ModuleCard>
  );
  const article = screen.getByRole('article', { name: 'Capability' });
  const heading = within(article).getByRole('heading', { name: 'Capability', level: 3 });
  const [head, body, actions, footer] = article.children;
  const [icon, , badge] = head?.children ?? [];
  const [description, ink] = statusBadge[status];
  expect(article).toHaveAttribute('aria-labelledby', heading.id);
  expect(article).toHaveAttribute('data-state', status);
  expect(article).toHaveAttribute('data-variant', banded ? 'banded' : 'default');
  expect(article).toHaveAttribute('data-tone', overlay ? 'overlay' : 'surface-1');
  expect(Array.from(article.children)).toEqual([head, body, actions, footer]);
  expect(Array.from(head?.children ?? [])).toEqual([icon, heading, badge]);
  expect(badge).toHaveTextContent(description);
  expect(icon).toHaveAttribute('aria-hidden', 'true');
  expect(body).toHaveTextContent('Body');
  expect(actions?.firstElementChild).toBe(within(article).getByRole('button', { name: 'Manage' }));
  expect(footer).toHaveTextContent('Metadata');
  checkTokens(article, surface, ...rootLayout, 'rounded-xl', overlay ? overlayPaint : solidPaint);
  checkTokens(
    head,
    'eg-module-card__head flex flex-wrap items-center gap-2.5 min-w-0',
    banded
      ? `${bandPaint} ${sheen} bg-surface-${overlay ? 3 : 2} text-fg-default border-t-0 border-b rounded-t-xl py-3.5 px-6 ${overlayInset}`
      : ''
  );
  checkTokens(
    heading,
    'eg-module-card__name m-0 flex-1 min-w-0 wrap-anywhere text-fg-default group-data-[state=stopped]/module-card:text-fg-secondary',
    banded ? 'font-display text-heading-small uppercase' : 'font-sans text-cta-label'
  );
  checkTokens(
    body,
    'eg-module-card__body flex flex-col flex-1 min-w-0 font-sans text-body-default text-fg-secondary wrap-anywhere last:rounded-b-xl',
    banded ? `gap-4 pt-5 px-6 pb-6 ${overlayInset}` : 'gap-3'
  );
  checkTokens(
    actions,
    'eg-module-card__actions flex flex-wrap items-center gap-2 mt-auto last:rounded-b-xl [&>:last-child:not(:first-child)]:ml-0 [&>:last-child:not(:first-child)]:ms-auto',
    banded ? `px-6 pb-5 ${overlayInset}` : ''
  );
  checkTokens(
    footer,
    'eg-module-card__foot flex flex-wrap items-center gap-2 min-w-0 font-sans text-label-default text-fg-muted wrap-anywhere',
    banded
      ? `${bandPaint} bg-surface-${overlay ? 1 : 0} bg-none shadow-none border-b-0 border-t rounded-b-xl py-2.5 ps-6 pe-3 ${overlayInset}`
      : ''
  );
  checkTokens(
    icon,
    'eg-module-card__icon inline-flex size-(--icon-size) shrink-0 fill-inherit stroke-inherit text-fg-secondary group-data-[state=stopped]/module-card:text-fg-muted'
  );
  checkTokens(icon?.firstElementChild, glyph, 'size-(--icon-size)');
  checkTokens(
    badge,
    'eg-badge inline-flex items-center gap-1.5 rounded-full border shadow-edge px-2.5 py-1.5 font-sans text-label-default whitespace-nowrap',
    `bg-${ink}/8 border-${ink}/30 text-${ink}`
  );
  checkTokens(badge?.firstElementChild, 'shrink-0 size-3.5');
  checkTokens(badge?.querySelector('svg'), glyph, 'size-3.5');
});
