// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { composeStory, INTERNAL_DEFAULT_PROJECT_ANNOTATIONS } from '@storybook/react-vite';
import { withCustomConfig } from 'react-docgen-typescript';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { mapJSDocControls } from '../../../../.storybook/jsdoc-controls';
import config from '../../../../.storybook/main';
import preview from '../../../../.storybook/preview';
import { heavyTestTimeoutMs } from '../test/timeouts';

const path = (name: string) => fileURLToPath(new URL(`../molecules/carousel/${name}`, import.meta.url));
const railOptions = ['fadeEdges', 'hideScrollbar', 'coverflow'];

describe('Carousel Storybook contract', () => {
  it('documents every own property with explicit controls and only the layout, variant and rail option defaults', () => {
    const file = ts.createSourceFile('types.ts', readFileSync(path('types.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
    const declarations: ts.PropertySignature[] = [];
    const visit = (node: ts.Node) => {
      if (ts.isPropertySignature(node)) {
        declarations.push(node);
      }
      ts.forEachChild(node, visit);
    };
    file.statements.forEach((node) => {
      if (
        ts.isTypeAliasDeclaration(node) &&
        ['CarouselItem', 'CarouselMessages', 'CarouselProps'].includes(node.name.text)
      ) {
        visit(node);
      }
    });
    expect(declarations).toHaveLength(22);
    const expectedDefaults = new Map([
      ['trackLayout', 'default'],
      ['variant', 'default'],
      ...railOptions.map((name) => [name, 'false'] as const)
    ]);
    for (const property of declarations) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, name).toHaveLength(1);
      const control = ts.getTextOfJSDocComment(controls[0]?.comment);
      if (railOptions.includes(name)) {
        expect(control, name).toBe('boolean');
        expect(property.questionToken, name).toBeDefined();
      }
      const defaults = tags
        .filter((tag) => tag.tagName.text === 'default')
        .map((tag) => ts.getTextOfJSDocComment(tag.comment));
      const value = expectedDefaults.get(name);
      expect(defaults, name).toEqual(value === undefined ? [] : [value]);
      if (control === 'false') {
        expect(tags.some((tag) => tag.tagName.text === 'controlReason' && tag.comment)).toBe(true);
      }
    }
    const stories = readFileSync(path('Carousel.stories.tsx'), 'utf8');
    expect(stories).toContain("title: 'Molecules/Carousel'");
    expect(stories).not.toMatch(/\bargTypes\s*:|\bplay\s*:/);
    expect(stories).toMatch(/export const FullWidth: Story/);
    expect(stories).toMatch(/export const FullWidthNarrow: Story/);
    expect(stories).toMatch(/export const CurrentEmphasis: Story/);
    expect(stories).toMatch(/export const CurrentEmphasisTipCards: Story/);
    expect(stories).toMatch(/export const CurrentEmphasisFullWidth: Story/);
    expect(stories).toMatch(/export const PosterRail: Story/);
    expect(stories).toMatch(/export const PosterRailWithFade: Story/);
    expect(stories).toMatch(/export const PulsoPosterRailWithFade: Story/);
    expect(stories).toMatch(/export const PulsoPosterRailWithCoverflow: Story/);
    expect(stories).toMatch(/export const RailWithAction: Story/);
    expect(stories).toMatch(/export const ControlledRailNarrow: Story/);
    expect(config.stories).toContain('../packages/*/src/**/*.stories.@(ts|tsx)');
  });

  it('passes real extraction, registered enhancement and native inference without owned diagnostics', {
    timeout: heavyTestTimeoutMs
  }, () => {
    const parser = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), {
      ...config.typescript?.reactDocgenTypescriptOptions
    });
    const doc = parser.parse(path('Carousel.tsx')).find((entry) => entry.displayName === 'Carousel');
    expect(doc).toBeDefined();
    const component = Object.assign((_props: Record<string, unknown>) => null, { __docgenInfo: doc });
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    const mapped = mapJSDocControls(extract(component), component);
    expect(mapped.diagnostics).toEqual([]);
    const installed = composeStory({}, { title: 'Metadata/Carousel', component }, preview, 'Default');
    for (const name of ['label', 'value', 'defaultValue']) {
      expect(installed.argTypes[name]?.control).toEqual({ type: 'text' });
      expect(doc?.props[name]?.defaultValue).toBeNull();
    }
    for (const name of ['items', 'messages', 'onValueChange']) {
      expect(installed.argTypes[name]?.control).toBe(false);
      expect(installed.argTypes[name]?.table?.disable).not.toBe(true);
      const tags = doc?.props[name]?.tags as Record<string, string> | undefined;
      expect(tags?.controlReason).toBeTruthy();
    }
    expect(doc?.props.trackLayout).toMatchObject({
      required: false,
      defaultValue: { value: 'default' },
      tags: { control: 'select' }
    });
    expect(installed.argTypes.trackLayout?.control).toEqual({ type: 'select' });
    expect(installed.argTypes.trackLayout?.options).toEqual(['default', 'full-width', 'rail']);
    expect(installed.argTypes.trackLayout?.table?.defaultValue?.summary).toBe('"default"');
    for (const name of railOptions) {
      expect(doc?.props[name], name).toMatchObject({
        required: false,
        defaultValue: { value: 'false' },
        tags: { control: 'boolean' }
      });
    }
    expect(doc?.props.actions).toMatchObject({
      required: false,
      defaultValue: null,
      tags: { control: 'false', controlReason: expect.stringMatching(/React element.*RailWithAction/) }
    });
    expect(installed.argTypes.actions?.control).toBe(false);
    expect(installed.argTypes.actions?.table?.disable).not.toBe(true);
    expect(doc?.props.variant).toMatchObject({
      required: false,
      defaultValue: { value: 'default' },
      tags: { control: 'select' }
    });
    expect(installed.argTypes.variant?.control).toEqual({ type: 'select' });
    expect(installed.argTypes.variant?.options).toEqual(['default', 'current-emphasis']);
    expect(installed.argTypes.variant?.type?.required).not.toBe(true);
    expect(installed.argTypes.variant?.table?.defaultValue?.summary).toBe('"default"');
    expect(doc?.props.items?.required).toBe(true);
    expect(doc?.props.label?.required).toBe(true);
    for (const name of ['id', 'dir', 'className', 'onKeyDown', 'aria-describedby']) {
      expect(doc?.props[name]).toBeDefined();
    }
    for (const name of ['role', 'tabIndex', 'aria-label', 'aria-labelledby', 'asChild', 'ref', 'children']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(installed.args).toEqual({});
  });
});
