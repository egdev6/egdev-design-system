import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { ArticleFeature, ArticleFeatureCover } from '../../molecules/article-feature';
import { ListItem, ListItemBody, ListItemContent, ListItemTitle } from '../../molecules/list-item';
import { BlogGrid, BlogGridArchive, BlogGridFeature, BlogGridRow, BlogGridRows } from './index';

const feature = (
  <BlogGridFeature>
    <ArticleFeature href='#featured' title='Featured article' actionLabel='Read'>
      <ArticleFeatureCover badge='Featured' coverWord='/hidden' />
    </ArticleFeature>
  </BlogGridFeature>
);
const row = (title: string) => (
  <BlogGridRow key={title}>
    <ListItem variant='editorial' asChild={true}>
      <a href={`#${title}`}>
        <ListItemBody>
          <ListItemTitle>{title}</ListItemTitle>
        </ListItemBody>
      </a>
    </ListItem>
  </BlogGridRow>
);
const archive = (
  <BlogGridArchive>
    <a href='#archive'>Archive</a>
  </BlogGridArchive>
);

describe('BlogGrid', () => {
  const child = ':root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]';
  const bound = ':is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)';
  // #698 S1: the row paint applies by default inside the support and bound gates; no preference wrapper.
  const glass = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
  const reduced = '[@media(prefers-reduced-transparency:reduce)]';
  const preferences = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';

  it('keeps the qualified row paint, opaque/system fallback and independent focus on the editorial anchor', () => {
    render(
      <BlogGrid>
        {feature}
        <BlogGridRows>{row('First')}</BlogGridRows>
        {archive}
      </BlogGrid>
    );
    const link = screen.getByRole('link', { name: 'First' });
    const wrapper = screen.getByRole('listitem');
    expect(wrapper.firstElementChild).toBe(link);
    expect(link).toHaveAttribute('href', '#First');
    expect(link).toHaveAttribute('data-variant', 'editorial');
    expect(link).toHaveAttribute('data-state', 'default');
    // These are direct-child selectors on the existing row recipe, not paint on the li itself.
    expect(wrapper).toHaveClass(
      `[${child}]:bg-primitive-neutral-950`,
      `[${child}]:bg-none`,
      `[${child}]:border-border-subtle`,
      `[${child}]:shadow-none`,
      `[${child}]:backdrop-filter-none`,
      `${glass}:[${child}${bound}]:bg-[color:var(--color-surface-pulso-row)]`,
      `${glass}:[${child}${bound}:hover]:bg-[color:var(--color-surface-pulso-row-hover)]`,
      `${glass}:[${child}${bound}]:[backdrop-filter:blur(var(--blur-glass))]`,
      `${glass}:[${child}${bound}]:[-webkit-backdrop-filter:blur(var(--blur-glass))]`,
      `[${child}:hover]:border-border-brand`,
      `[${child}:focus-visible]:shadow-focus`,
      `forced-colors:[${child}:focus-visible]:outline-[color:Highlight]`
    );
    // Reduced transparency restores the opaque fill and no filter; forced colors, alone or with it, restore
    // system paint on the same bounded selector, for both the resting and the hover fill.
    for (const state of ['', ':hover']) {
      expect(wrapper).toHaveClass(
        `${reduced}:${glass}:[${child}${bound}${state}]:bg-primitive-neutral-950`,
        `forced-colors:${glass}:[${child}${bound}${state}]:bg-[color:Canvas]`,
        `forced-colors:${reduced}:${glass}:[${child}${bound}${state}]:bg-[color:Canvas]`
      );
    }
    expect(wrapper).toHaveClass(
      `${preferences}:${glass}:[${child}${bound}]:[backdrop-filter:none]`,
      `${preferences}:${glass}:[${child}${bound}]:[-webkit-backdrop-filter:none]`
    );
    expect(wrapper.className).not.toContain('not_(prefers-reduced-transparency');
    expect(wrapper).not.toHaveClass('bg-primitive-neutral-950', 'shadow-none');
    expect(screen.getByRole('link', { name: /Featured article/ }).parentElement?.className).not.toContain('pulso-row');
    expect(screen.getByRole('link', { name: 'Archive' }).parentElement?.className).not.toContain('pulso-row');
  });

  it('emits the resting and hover fills for the anchor rather than the list item', async () => {
    const result = await build({
      configFile: false,
      envDir: false,
      plugins: [tailwindcss({ optimize: false })],
      logLevel: 'warn',
      build: {
        write: false,
        minify: false,
        cssMinify: false,
        rolldownOptions: { input: resolve('packages/ui/src/styles/compiled.css') }
      }
    });
    const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
      'output' in output ? output.output : []
    );
    const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
    if (stylesheet?.type !== 'asset') {
      throw new Error('Production UI CSS did not emit a stylesheet');
    }
    const css = stylesheet.source.toString();
    for (const [pseudo, property] of [
      ['', '--color-surface-pulso-row'],
      [':hover', '--color-surface-pulso-row-hover']
    ] as const) {
      const token = `${glass}:[${child}${bound}${pseudo}]:bg-[color:var(${property})]`;
      const escaped = `.${token.replace(/[^\w-]/g, '\\$&')}`;
      const rule = [...css.matchAll(/^[\t ]*(:root\[[^{}]*?)\{([^{}]*)\}/gm)].find((match) =>
        match[1]?.includes(escaped)
      );
      const selector = (rule?.[1] ?? '')
        .replace(escaped, '&')
        .replaceAll('"', '')
        .replace(/\s*>\s*/g, '>')
        .trim();
      expect(selector).toBe(
        `:root[data-eg-register=pulso] &>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded], [data-eg-pulso-glass=bounded] *)${pseudo}`
      );
      expect(rule?.[2]).toContain(`background-color: var(${property})`);
    }
  });

  it('renders feature and row descriptions in link and keyboard order', async () => {
    const user = userEvent.setup();
    render(
      <BlogGrid>
        <BlogGridFeature>
          <ArticleFeature href='#feature' title='Feature' description='Feature description' />
        </BlogGridFeature>
        <BlogGridRows>
          <BlogGridRow>
            <ListItem variant='editorial' asChild={true}>
              <a href='#row'>
                <ListItemBody>
                  <ListItemTitle>Row</ListItemTitle>
                  <ListItemContent>Row description</ListItemContent>
                </ListItemBody>
              </a>
            </ListItem>
          </BlogGridRow>
        </BlogGridRows>
        {archive}
      </BlogGrid>
    );
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['#feature', '#row', '#archive']);
    expect(links[0]).toHaveAccessibleName('Feature Feature description');
    expect(links[1]).toHaveAccessibleName('Row Row description');
    expect(links[1]?.querySelector('a, button')).toBeNull();
    for (const link of links) {
      await user.tab();
      expect(link).toHaveFocus();
    }
    await user.tab();
    expect(document.body).toHaveFocus();
  });
  it('BG-01/02/04/06 preserves independent links, semantic list, ordering and native attributes', () => {
    const { container } = render(
      <section aria-label='Articles'>
        <h2>Articles</h2>
        <BlogGrid id='grid' data-owner='host' aria-label='Editorial' className='mt-4 mt-6'>
          {feature}
          <BlogGridRows>{[row('First'), row('Second')]}</BlogGridRows>
          {archive}
        </BlogGrid>
      </section>
    );
    const root = container.querySelector('#grid');
    expect(root).toHaveClass('eg-blog-grid', 'mt-6');
    expect(root).not.toHaveClass('mt-4');
    expect(root).toHaveAttribute('data-owner', 'host');
    expect(root).toHaveAttribute('aria-label', 'Editorial');
    expect(root?.tagName).toBe('DIV');
    expect(screen.getAllByRole('link').map((el) => el.getAttribute('href'))).toEqual([
      '#featured',
      '#First',
      '#Second',
      '#archive'
    ]);
    expect(screen.getByRole('link', { name: /Featured.*Featured article.*Read/i })).toBeInTheDocument();
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(Array.from(list.children).every((el) => el.tagName === 'LI' && el.firstElementChild?.tagName === 'A')).toBe(
      true
    );
    expect(list.contains(screen.getByRole('link', { name: 'Archive' }))).toBe(false);
    expect(root?.querySelector('a a, a button')).toBeNull();
    expect(screen.getAllByRole('region')).toHaveLength(1);
  });
  it('BG-01 omits empty lists for arrays, null and false while retaining archive', () => {
    for (const children of [[], null, false]) {
      const { unmount } = render(
        <BlogGrid>
          {feature}
          <BlogGridRows>{children}</BlogGridRows>
          {archive}
        </BlogGrid>
      );
      expect(screen.queryByRole('list')).toBeNull();
      expect(screen.getByRole('link', { name: 'Archive' })).toBeInTheDocument();
      unmount();
    }
  });
  it('BG-01 omits an absent archive', () => {
    render(
      <BlogGrid>
        {feature}
        <BlogGridRows>{row('First')}</BlogGridRows>
      </BlogGrid>
    );
    expect(screen.queryByRole('link', { name: 'Archive' })).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
  it('BG-03/05 assigns the exact responsive and neutralizing utilities to each part', () => {
    const { container } = render(
      <BlogGrid>
        {feature}
        <BlogGridRows>{row('First')}</BlogGridRows>
        {archive}
      </BlogGrid>
    );
    const root = container.querySelector('.eg-blog-grid');
    const list = screen.getByRole('list');
    const li = screen.getByRole('listitem');
    const featureWrapper = screen.getByRole('link', { name: /Featured article/ }).parentElement;
    const archiveWrapper = screen.getByRole('link', { name: 'Archive' }).parentElement;
    expect(root).toHaveClass(
      'grid',
      'grid-cols-[minmax(0,7fr)_minmax(0,5fr)]',
      'grid-rows-[minmax(0,1fr)_auto]',
      'gap-x-5',
      'gap-y-0',
      'items-stretch',
      'min-w-0',
      '[@media(width<=1080px)]:grid-cols-1',
      '[@media(width<=1080px)]:grid-rows-none',
      // Stacked layout restores the legacy --space-5 gap between feature, rows and archive.
      '[@media(width<=1080px)]:gap-y-5'
    );
    expect(featureWrapper).toHaveClass(
      'min-w-0',
      'col-start-1',
      'row-start-1',
      'row-span-2',
      '[&>a]:h-full',
      '[@media(width<=1080px)]:col-auto',
      '[@media(width<=1080px)]:row-auto',
      '[@media(width<=1080px)]:[&>a]:h-auto'
    );
    expect(featureWrapper).not.toHaveClass('[@media(width<=1080px)]:row-span-1');
    expect(list).toHaveClass(
      'min-w-0',
      'col-start-2',
      'row-start-1',
      'flex',
      'flex-col',
      'h-full',
      'gap-3',
      'list-none',
      'm-0',
      'p-0',
      '[@media(width<=1080px)]:col-auto',
      '[@media(width<=1080px)]:row-auto',
      '[@media(width<=1080px)]:h-auto'
    );
    expect(li).toHaveClass(
      'min-w-0',
      'flex-1',
      '[&>a]:h-full',
      '[@media(width<=1080px)]:flex-none',
      '[@media(width<=1080px)]:[&>a]:h-auto'
    );
    expect(archiveWrapper).toHaveClass(
      'min-w-0',
      'col-start-2',
      'row-start-2',
      'self-start',
      'mt-2',
      '[@media(width<=1080px)]:col-auto',
      '[@media(width<=1080px)]:row-auto'
    );
    expect(container.querySelector('.eg-blog-grid__list, .eg-blog-grid__all')).toBeNull();
  });
});
