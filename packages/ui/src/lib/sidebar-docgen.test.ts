// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { composeStory } from '@storybook/react-vite';
import { withCustomConfig } from 'react-docgen-typescript';
import { expect, it } from 'vitest';
import { mapJSDocControls } from '../../../../.storybook/jsdoc-controls';
import config from '../../../../.storybook/main';
import preview from '../../../../.storybook/preview';
import type { SidebarProps } from '../organisms/sidebar';
import { Sidebar } from '../organisms/sidebar';
import * as stories from '../organisms/sidebar/Sidebar.stories';

const { default: meta, Default } = stories;

it('extracts Sidebar metadata and applies registered Controls without diagnostics', () => {
  const parser = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), {
    ...config.typescript?.reactDocgenTypescriptOptions
  });
  const path = fileURLToPath(new URL('../organisms/sidebar/Sidebar.tsx', import.meta.url));
  const doc = parser.parse(path).find((item) => item.displayName === 'Sidebar');
  expect(doc).toBeDefined();
  const component = Object.assign(Sidebar, { __docgenInfo: doc });
  const story = composeStory<SidebarProps>(
    Default,
    { title: meta.title, component, args: meta.args, tags: meta.tags },
    preview,
    'Default'
  );
  for (const name of ['product', 'children', 'footer', 'onCollapsedChange', 'messages'] as const) {
    expect(story.argTypes[name]?.control).toBe(false);
    expect(story.argTypes[name]?.table?.disable).not.toBe(true);
    expect(doc?.props[name]?.defaultValue).toBeNull();
  }
  expect(doc?.props.children?.required).toBe(true);
  for (const name of ['collapsed', 'defaultCollapsed'] as const) {
    expect(story.argTypes[name]?.control).toEqual({ type: 'boolean' });
    expect(doc?.props[name]?.required).toBe(false);
  }
  expect(doc?.props.collapsed?.defaultValue).toBeNull();
  expect(doc?.props.defaultCollapsed?.defaultValue).toEqual({ value: 'false' });
  expect(doc?.props.onCollapsedChange?.tags).toMatchObject({
    controlReason: 'Callback functions are not serializable; see Controlled.'
  });
  expect(doc?.props.messages?.tags).toMatchObject({
    controlReason: 'A message dictionary is not a scalar control; see LocalizedToggle.'
  });
  expect(mapJSDocControls(story.argTypes, component).diagnostics).toEqual([]);
  expect(
    Object.keys(stories)
      .filter((name) => name !== 'default')
      .sort()
  ).toEqual([
    'CollapsedRail',
    'Controlled',
    'Default',
    'LinkedProduct',
    'LocalizedToggle',
    'LongProductName',
    'Overflow',
    'RTL',
    'WithFooter',
    'WithoutProduct'
  ]);
});
