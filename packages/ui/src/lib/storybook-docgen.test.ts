// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { withCustomConfig } from 'react-docgen-typescript';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import config from '../../../../.storybook/main';
import * as publicAPI from '../index';
import { heavyTestTimeoutMs as heavyDocgenTimeoutMs } from '../test/timeouts';

const source = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const normalize = (value: unknown) => String(value).replace(/^['"]+|['"]+$/g, '');
const expectedIconNames = [
  'github',
  'youtube',
  'twitch',
  'x',
  'linkedin',
  'instagram',
  'tiktok',
  'discord',
  'search',
  'arrow-left',
  'arrow-right',
  'arrow-up-right',
  'arrow-down',
  'play',
  'users',
  'menu',
  'radio',
  'terminal',
  'hammer',
  'compass',
  'alert',
  'close',
  'user',
  'bookmark',
  'bell',
  'settings',
  'log-out',
  'chevron-down',
  'calendar',
  'inbox',
  'lightbulb',
  'shuffle',
  'pause',
  'pencil',
  'send',
  'grip',
  'upload',
  'flask',
  'plug',
  'bot',
  'trash',
  'copy',
  'check',
  'minus',
  'plus',
  'circle-alert',
  'circle-check',
  'info',
  'download',
  'external-link',
  'layout-grid',
  'palette',
  'keyboard',
  'refresh-cw',
  'panel-left-close',
  'panel-left-open'
];
const parser = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), {
  ...config.typescript?.reactDocgenTypescriptOptions
});
let docs: ReturnType<typeof parser.parse>;

const ast = (path: string) => ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);

const gaugeControls: Record<string, string> = {
  label: 'text',
  value: 'number',
  valueText: 'text',
  state: 'select',
  stateText: 'text',
  unavailableText: 'text',
  center: 'false',
  size: 'false'
};
const gaugeControlReasons: Record<string, RegExp> = {
  center: /Non-serializable ReactNode.*CenterContent/,
  size: /Mixed preset and numeric diameter union.*Sizes/
};

function ownProps(file: ts.SourceFile, aliases: string[]): ts.PropertySignature[] {
  const properties: ts.PropertySignature[] = [];
  function visit(node: ts.Node) {
    if (ts.isPropertySignature(node)) {
      properties.push(node);
    }
    ts.forEachChild(node, visit);
  }
  for (const node of file.statements) {
    if (ts.isTypeAliasDeclaration(node) && aliases.includes(node.name.text)) {
      visit(node.type);
    }
  }
  return properties;
}

function gaugeOwnProps(file: ts.SourceFile): ts.PropertySignature[] {
  return ownProps(file, ['GaugeProps', 'GaugeStateProps']);
}

function exportedStoryNames(file: ts.SourceFile): string[] {
  return file.statements.flatMap((node) =>
    ts.isVariableStatement(node) && node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      ? node.declarationList.declarations.map((declaration) => declaration.name.getText(file))
      : []
  );
}

function gaugeControlIssues(
  file: ts.SourceFile,
  stories = exportedStoryNames(ast(source('atoms/gauge/Gauge.stories.tsx')))
): string[] {
  return gaugeOwnProps(file).flatMap((property) => {
    const name = property.name.getText(file);
    const tags = ts.getJSDocTags(property);
    const values = (tagName: string) =>
      tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim());
    const controls = values('control');
    const reasons = values('controlReason');
    const issues: string[] = [];
    if (!Object.hasOwn(gaugeControls, name) || controls.length !== 1 || controls[0] !== gaugeControls[name]) {
      issues.push(`${name}: expected @control ${gaugeControls[name]}, received ${controls.join(', ') || 'none'}`);
    }
    if (
      controls[0] === 'false' &&
      (reasons.length !== 1 ||
        !reasons[0] ||
        !gaugeControlReasons[name]?.test(reasons[0]) ||
        !stories.includes(name === 'center' ? 'CenterContent' : 'Sizes'))
    ) {
      issues.push(
        `${name}: @control false requires its concrete type limitation and dedicated story in @controlReason`
      );
    }
    if (!property.questionToken && values('default').length > 0) {
      issues.push(`${name}: required declarations must not invent @default`);
    }
    return issues;
  });
}

// Read the real CVA config and hook bindings, not hand-authored docgen fixtures.
function defaults(path: string, cva: boolean): Record<string, string> {
  const file = ast(path);
  const result: Record<string, string> = {};
  function visit(node: ts.Node) {
    if (
      cva &&
      ts.isPropertyAssignment(node) &&
      node.name.getText(file) === 'defaultVariants' &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      for (const property of node.initializer.properties) {
        if (ts.isPropertyAssignment(property)) {
          result[property.name.getText(file)] = normalize(property.initializer.getText(file));
        }
      }
    } else if (!cva && ts.isBindingElement(node) && node.initializer && ts.isIdentifier(node.name)) {
      result[node.name.text] = normalize(node.initializer.getText(file));
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return result;
}

describe('Dialog sheet layout metadata', () => {
  it('documents every root prop and the independent pending default', { timeout: heavyDocgenTimeoutMs }, () => {
    const file = ast(source('molecules/dialog/types.ts'));
    const declarations = ownProps(file, ['DialogProps']);
    expect(declarations.map((item) => item.name.getText(file))).toEqual([
      'children',
      'open',
      'defaultOpen',
      'onOpenChange',
      'pending'
    ]);
    for (const property of declarations) {
      const name = property.name.getText(file);
      const control = name === 'children' || name === 'onOpenChange' ? 'false' : 'boolean';
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map(({ comment }) => comment),
        name
      ).toEqual([control]);
      if (control === 'false') {
        expect(tags.find(({ tagName }) => tagName.text === 'controlReason')?.comment).toBeTruthy();
      }
    }
    const root = parser
      .parse(source('molecules/dialog/Dialog.tsx'))
      .find(({ displayName }) => displayName === 'Dialog');
    expect(root?.props.pending).toMatchObject({
      required: false,
      defaultValue: { value: 'false' },
      tags: { control: 'boolean' }
    });
    expect(exportedStoryNames(ast(source('molecules/dialog/Dialog.stories.tsx')))).toContain('PendingAction');
  });
  it('annotates every own declaration in dimensions and placement branches', () => {
    const file = ast(source('molecules/dialog/types.ts'));
    const declarations = ownProps(file, ['DialogDimensions', 'DialogPlacement', 'DialogContentProps']);
    const controls: Record<string, string> = {
      variant: 'select',
      size: 'select',
      titleOverflow: 'select',
      actionsPlacement: 'select',
      container: 'false',
      overlayScope: 'select',
      bodyPadding: 'select',
      headerLayout: 'select',
      title: 'text',
      description: 'text',
      statusText: 'text',
      children: 'false',
      actions: 'false',
      dismissLabel: 'text',
      onCloseAutoFocus: 'false'
    };
    expect(declarations).toHaveLength(21);
    expect([...new Set(declarations.map((prop) => prop.name.getText(file)))].sort()).toEqual(
      Object.keys(controls).sort()
    );
    for (const property of declarations) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map(({ comment }) => comment),
        name
      ).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(tags.find(({ tagName }) => tagName.text === 'controlReason')?.comment, name).toBeTruthy();
      }
      if (!property.questionToken) {
        expect(
          tags.some(({ tagName }) => tagName.text === 'default'),
          name
        ).toBe(false);
      }
    }
  });

  it('extracts the conditional public choices, defaults and native boundary', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('molecules/dialog/Dialog.tsx'))
      .find(({ displayName }) => displayName === 'DialogContent');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    for (const [name, choices, defaultValue] of [
      ['size', ['full', 'lg', 'md', 'sm'], 'md'],
      ['titleOverflow', ['clamp', 'default'], 'default'],
      ['actionsPlacement', ['footer', 'header'], 'footer']
    ] as const) {
      expect(props[name]?.required, name).toBe(false);
      expect(props[name]?.type.name, name).toBe('enum');
      expect(props[name]?.type.value.map(({ value }: { value: string }) => normalize(value)).sort(), name).toEqual(
        [...choices].sort()
      );
      expect(props[name]?.defaultValue?.value, name).toBe(defaultValue);
    }
    expect(props.size?.description).toMatch(/omitted sheet size remains capped/i);
    expect(props.title?.required).toBe(true);
    expect(props.children?.required).toBe(true);
    for (const name of ['id', 'dir', 'lang', 'className', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of ['style', 'role', 'aria-labelledby', 'aria-describedby', 'aria-modal', 'ref', 'asChild']) {
      expect(props[name], name).toBeUndefined();
    }
  });

  it('documents distinct sheet layout and missing return target examples', () => {
    expect(exportedStoryNames(ast(source('molecules/dialog/Dialog.stories.tsx')))).toEqual(
      expect.arrayContaining([
        'FullSheet',
        'ClampedSheetTitle',
        'HeaderActions',
        'RecadoSheet',
        'CloseAutoFocusFallback'
      ])
    );
  });
});

describe('Dialog header-layout metadata and stories', () => {
  it('extracts AlertDialog placement and pending declarations, defaults, controls and stories', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const file = ast(source('molecules/alert-dialog/types.ts'));
    const expectedControls: Record<string, string> = {
      children: 'false',
      open: 'boolean',
      defaultOpen: 'boolean',
      onOpenChange: 'false',
      pending: 'boolean',
      container: 'false',
      overlayScope: 'select',
      title: 'text',
      description: 'text',
      headerLayout: 'select',
      actions: 'false',
      tone: 'select',
      asChild: 'boolean'
    };
    const properties = ownProps(file, [
      'AlertDialogProps',
      'AlertDialogPlacement',
      'AlertDialogContentProps',
      'ButtonComposition'
    ]);
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'children',
      'open',
      'defaultOpen',
      'onOpenChange',
      'pending',
      'asChild',
      'children',
      'asChild',
      'children',
      'container',
      'overlayScope',
      'container',
      'overlayScope',
      'title',
      'description',
      'headerLayout',
      'children',
      'actions',
      'tone'
    ]);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map(({ comment }) => comment),
        name
      ).toEqual([expectedControls[name]]);
      if (expectedControls[name] === 'false') {
        expect(
          tags.some(({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(comment)),
          name
        ).toBe(true);
      }
      if (!property.questionToken || name === 'container' || name === 'overlayScope') {
        expect(
          tags.some(({ tagName }) => tagName.text === 'default'),
          name
        ).toBe(false);
      }
    }
    const extracted = parser.parse(source('molecules/alert-dialog/AlertDialog.tsx'));
    const root = extracted.find(({ displayName }) => displayName === 'AlertDialog');
    const content = extracted.find(({ displayName }) => displayName === 'AlertDialogContent');
    expect(root?.props.pending).toMatchObject({
      required: false,
      defaultValue: { value: 'false' },
      tags: { control: 'boolean' }
    });
    expect(content?.props.container).toMatchObject({ required: false, defaultValue: null });
    const containerTags = content?.props.container?.tags as Record<string, string> | undefined;
    expect(containerTags?.control).toMatch(/^false(?:\nfalse)*$/);
    expect(containerTags?.controlReason).toMatch(/DOM elements.*Container and ContainerViewport/);
    expect(content?.props.overlayScope).toMatchObject({ required: false, defaultValue: null });
    const scopeTags = content?.props.overlayScope?.tags as Record<string, string> | undefined;
    expect(scopeTags?.control).toMatch(/^select(?:\nselect)*$/);
    expect(
      content?.props.overlayScope?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()
    ).toEqual(['container', 'viewport']);
    for (const name of ['title', 'description', 'actions']) {
      expect(content?.props[name]?.required, name).toBe(true);
    }
    for (const name of ['role', 'style', 'aria-describedby', 'aria-labelledby', 'aria-modal', 'ref']) {
      expect(content?.props[name], name).toBeUndefined();
    }
    expect(exportedStoryNames(ast(source('molecules/alert-dialog/AlertDialog.stories.tsx')))).toEqual([
      'Default',
      'InlineHeader',
      'StackedHeader',
      'StackedLongTitle',
      'InlineLongTitle',
      'Danger',
      'WithBody',
      'PendingAction',
      'Controlled',
      'Container',
      'ContainerViewport',
      'NestedDelete'
    ]);
  });

  for (const [name, path, types, defaultValue] of [
    ['DialogContent', 'molecules/dialog/Dialog.tsx', 'molecules/dialog/types.ts', 'inline'],
    ['AlertDialogContent', 'molecules/alert-dialog/AlertDialog.tsx', 'molecules/alert-dialog/types.ts', 'stacked']
  ] as const) {
    it(`extracts ${name} as an optional select with its own default`, { timeout: heavyDocgenTimeoutMs }, () => {
      const doc = parser.parse(source(path)).find(({ displayName }) => displayName === name);
      const prop = doc?.props.headerLayout;
      expect(prop).toMatchObject({
        required: false,
        defaultValue: { value: defaultValue },
        tags: { control: 'select' }
      });
      expect(prop?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
        'inline',
        'stacked'
      ]);
      const file = ast(source(types));
      const declarations = ownProps(file, [`${name}Props`]).filter(
        (item) => item.name.getText(file) === 'headerLayout'
      );
      expect(declarations).toHaveLength(1);
      const declaration = declarations[0];
      if (!declaration) {
        throw new Error(`Missing ${name}.headerLayout declaration`);
      }
      expect(
        ts
          .getJSDocTags(declaration)
          .filter(({ tagName }) => tagName.text === 'control')
          .map((tag) => tag.comment)
      ).toEqual(['select']);
    });
  }

  it.each([
    ['DialogContent', 'molecules/dialog/Dialog.stories.tsx'],
    ['AlertDialogContent', 'molecules/alert-dialog/AlertDialog.stories.tsx']
  ])('documents both explicit layouts for %s in stories', (name, path) => {
    const file = ast(source(path));
    expect(exportedStoryNames(file)).toEqual(expect.arrayContaining(['InlineHeader', 'StackedHeader']));
    for (const [storyName, layout] of [
      ['InlineHeader', 'inline'],
      ['StackedHeader', 'stacked']
    ] as const) {
      const declaration = file.statements
        .flatMap((statement) => (ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : []))
        .find((item) => item.name.getText(file) === storyName);
      expect(declaration?.initializer?.getText(file)).toMatch(
        new RegExp(`<${name}\\b[\\s\\S]*?headerLayout=['"]${layout}['"]`)
      );
    }
  });
});

describe('Storybook TypeScript docgen contract', () => {
  it('extracts the shared AttachmentField reset token for both value modes without a default', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('molecules/attachment-field/AttachmentField.tsx'))
      .find(({ displayName }) => displayName === 'AttachmentField');
    const reset = doc?.props.resetKey;
    expect(reset).toMatchObject({ required: false, defaultValue: null });
    expect(reset?.type.name).toMatch(/string.*number|number.*string/);
    const resetTags = reset?.tags as Record<string, string> | undefined;
    expect(resetTags?.control?.split('\n').every((value: string) => value === 'false')).toBe(true);
    expect(resetTags?.controlReason).toMatch(/consumer.*save handler.*Controlled story/);
    const file = ast(source('molecules/attachment-field/types.ts'));
    const shared = ownProps(file, ['AttachmentFieldOwnProps']);
    expect(shared).toHaveLength(9);
    const declarations = shared.filter((property) => property.name.getText(file) === 'resetKey');
    expect(declarations).toHaveLength(1);
    const declaration = declarations[0];
    if (!declaration) {
      throw new Error('Missing AttachmentField resetKey declaration');
    }
    expect(declaration.questionToken).toBeDefined();
    expect(declaration.type?.getText(file)).toBe('string | number');
    const tags = ts.getJSDocTags(declaration);
    expect(tags.filter(({ tagName }) => tagName.text === 'control').map(({ comment }) => comment)).toEqual(['false']);
    expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
    const props = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'AttachmentFieldProps'
    );
    if (!props || !ts.isTypeAliasDeclaration(props)) {
      throw new Error('Missing AttachmentFieldProps');
    }
    const type = props.type.getText(file);
    expect(type).toMatch(/AttachmentFieldOwnProps/);
    expect(type).toMatch(/AttachmentFieldControlledProps\s*\|\s*AttachmentFieldUncontrolledProps/);
    expect(publicAPI.AttachmentField).toBeDefined();
  });

  it('publishes a composed WebTemplate page while keeping the existing stories', async () => {
    const stories = await import('../templates/web-template/WebTemplate.stories');
    expect(Object.keys(stories)).toEqual(expect.arrayContaining(['Default', 'Full', 'Localized', 'CatalogPage']));
    const composed = Reflect.get(stories, 'CatalogPage');
    expect(composed?.args?.content).toBeDefined();
    const html = renderToStaticMarkup(
      createElement(publicAPI.WebTemplate, { ...composed?.args, content: composed?.args?.content })
    );
    expect(html).toContain('<main');
    expect(html).toContain('eg-topbar');
    expect(html).toContain('eg-web-section');
    for (const marker of [
      'eg-article-feature',
      'eg-blog-grid',
      'eg-project-card',
      'eg-community-card',
      'eg-now-strip',
      'eg-notes',
      'eg-footer'
    ]) {
      expect(html, marker).toContain(marker);
    }
    expect(html).not.toContain('eg-ambient-background');
  });
  it('extracts WebTemplate slots and protected boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('templates/web-template/WebTemplate.tsx'))
      .find(({ displayName }) => displayName === 'WebTemplate');
    for (const name of ['topBar', 'content', 'footer', 'messages']) {
      expect(doc?.props[name], name).toMatchObject({
        required: name === 'content',
        tags: { control: 'false', controlReason: expect.any(String) }
      });
    }
    for (const name of ['children', 'role', 'style', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(publicAPI.WebTemplate).toBeDefined();
  });
  it('extracts WebSection slots and protected boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('organisms/web-section/WebSection.tsx'))
      .find(({ displayName }) => displayName === 'WebSection');
    for (const name of ['header', 'media', 'body', 'actions', 'social']) {
      expect(doc?.props[name], name).toMatchObject({
        required: false,
        tags: { control: 'false', controlReason: expect.stringMatching(/ReactNode.*Full story/) }
      });
    }
    for (const name of ['children', 'id', 'role', 'style', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(publicAPI.WebSection).toBeDefined();
  });
  it('extracts LabStage inputs and protected native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('organisms/lab-stage/LabStage.tsx'))
      .find(({ displayName }) => displayName === 'LabStage');
    for (const name of ['title', 'level']) {
      expect(doc?.props[name], name).toMatchObject({ required: true });
    }
    for (const name of [
      'eyebrow',
      'accent',
      'lede',
      'children',
      'media',
      'id',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className',
      'onClick'
    ]) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['children', 'media']) {
      expect(doc?.props[name]?.tags).toMatchObject({
        control: 'false',
        controlReason: expect.stringMatching(/ReactNode.*story/)
      });
    }
    for (const name of ['role', 'style', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(doc?.props.titleVariant).toMatchObject({
      required: false,
      defaultValue: { value: 'hero' },
      tags: { control: 'select' }
    });
    expect(doc?.props.titleVariant?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'hero',
      'show'
    ]);
    expect(publicAPI.LabStage).toBeDefined();
  });
  it('extracts ChapterBreak inputs and protected native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('organisms/chapter-break/ChapterBreak.tsx'))
      .find(({ displayName }) => displayName === 'ChapterBreak');
    for (const name of ['title', 'level']) {
      expect(doc?.props[name], name).toMatchObject({ required: true });
    }
    for (const name of [
      'eyebrow',
      'accent',
      'lede',
      'media',
      'id',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className',
      'onClick'
    ]) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['children', 'role', 'style', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(doc?.props.titleVariant).toMatchObject({
      required: false,
      defaultValue: { value: 'hero' },
      tags: { control: 'select' }
    });
    expect(doc?.props.titleVariant?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'hero',
      'show'
    ]);
    expect(publicAPI.ChapterBreak).toBeDefined();
  });
  it('extracts Closing inputs and protected native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('organisms/closing/Closing.tsx'))
      .find(({ displayName }) => displayName === 'Closing');
    for (const name of ['title', 'level', 'children']) {
      expect(doc?.props[name], name).toMatchObject({ required: true });
    }
    for (const name of [
      'eyebrow',
      'accent',
      'lede',
      'media',
      'id',
      'dir',
      'lang',
      'aria-describedby',
      'className',
      'onClick'
    ]) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['role', 'style', 'dangerouslySetInnerHTML']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(doc?.props.titleVariant).toMatchObject({
      required: false,
      defaultValue: { value: 'hero' },
      tags: { control: 'select' }
    });
    expect(doc?.props.titleVariant?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'hero',
      'show'
    ]);
    expect(publicAPI.Closing).toBeDefined();
  });
  it('extracts Hero inputs and protected native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser.parse(source('organisms/hero/Hero.tsx')).find(({ displayName }) => displayName === 'Hero');
    for (const name of ['title', 'level']) {
      expect(doc?.props[name], name).toMatchObject({ required: true });
    }
    for (const name of ['eyebrow', 'accent', 'lede', 'children', 'media', 'social', 'id']) {
      expect(doc?.props[name], name).toMatchObject({ required: false, defaultValue: null });
    }
    for (const name of ['dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'onClick']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['role', 'style', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(doc?.props.titleVariant).toMatchObject({
      required: false,
      defaultValue: { value: 'hero' },
      tags: { control: 'select' }
    });
    expect(doc?.props.titleVariant?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'hero',
      'show'
    ]);
    expect(publicAPI.Hero).toBeDefined();
    expect('heroVariants' in publicAPI).toBe(false);
  });
  it('extracts SectionNav inputs and protected native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('organisms/section-nav/SectionNav.tsx'))
      .find(({ displayName }) => displayName === 'SectionNav');
    for (const name of ['label', 'disclosureLabel', 'nextLabel', 'items', 'activeId', 'value']) {
      expect(doc?.props[name], name).toMatchObject({ required: true });
    }
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick', 'hidden']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['children', 'role', 'aria-label', 'aria-labelledby', 'style', 'dangerouslySetInnerHTML']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(doc?.props.items?.description).toMatch(/zero-padded/);
    expect(doc?.props.disclosureLabel).toMatchObject({ tags: { control: 'text' } });
    expect(doc?.props.disclosureLabel?.description).toMatch(/Pulso[\s\S]*padded number[\s\S]*unmatched/);
    expect(doc?.props.nextLabel).toMatchObject({ tags: { control: 'text' } });
    expect(doc?.props.nextLabel?.description).toMatch(/wrap/);
    for (const name of ['register', 'variant', 'size', 'asChild', 'ref']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(publicAPI.SectionNav).toBeDefined();
  });
  it('extracts Pixel state and passive native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser.parse(source('atoms/pixel/Pixel.tsx')).find(({ displayName }) => displayName === 'Pixel');
    expect(doc?.props.state).toMatchObject({
      required: false,
      defaultValue: { value: 'idle' },
      tags: { control: 'select' }
    });
    expect(doc?.props.state?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'active',
      'idle',
      'past'
    ]);
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'role',
      'aria-hidden',
      'aria-label',
      'aria-labelledby',
      'tabIndex',
      'contentEditable',
      'onClick',
      'ref'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const file = ast(source('atoms/pixel/types.ts'));
    expect(ownProps(file, ['PixelProps']).map((property) => property.name.getText(file))).toEqual(['state']);
    expect(publicAPI.Pixel).toBeDefined();
    expect('pixelVariants' in publicAPI).toBe(false);
  });
  it('extracts StepMeter label, value and steps with passive native boundaries', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('atoms/step-meter/StepMeter.tsx'))
      .find(({ displayName }) => displayName === 'StepMeter');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    expect(props.label).toMatchObject({
      required: true,
      type: { name: 'string' },
      defaultValue: null,
      tags: { control: 'text' }
    });
    expect(props.value).toMatchObject({
      required: true,
      type: { name: 'number' },
      defaultValue: null,
      tags: { control: 'number' }
    });
    expect(props.steps).toMatchObject({ required: false, type: { name: 'number' }, tags: { control: 'number' } });
    expect(normalize(props.steps?.defaultValue?.value)).toBe('4');
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'aria-live',
      'aria-valuemin',
      'aria-valuemax',
      'aria-valuenow',
      'aria-valuetext',
      'title',
      'tabIndex',
      'contentEditable',
      'onClick',
      'ref',
      'asChild'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    const file = ast(source('atoms/step-meter/types.ts'));
    const own = ownProps(file, ['StepMeterProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual(['label', 'value', 'steps']);
    const controls: Record<string, string> = { label: 'text', value: 'number', steps: 'number' };
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual([controls[name]]);
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        name
      ).toBe(name === 'steps');
    }
    expect(publicAPI.StepMeter).toBeDefined();
    for (const name of ['stepMeterVariants', 'stepMeterStepVariants', 'useStepMeter']) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('atoms/step-meter/index.ts'), 'utf8')).not.toMatch(/Variants|useStepMeter/);
    expect(exportedStoryNames(ast(source('atoms/step-meter/StepMeter.stories.tsx')))).toEqual([
      'Default',
      'Levels',
      'CustomSteps',
      'OnSurfaces'
    ]);
    expect(readFileSync(source('atoms/step-meter/StepMeter.stories.tsx'), 'utf8')).not.toMatch(
      /\b(?:argTypes|play)\s*:/
    );
  });
  it('extracts Embed own props with their annotations, the shown native rows and the documented stories (EM-13)', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser.parse(source('atoms/embed/Embed.tsx')).find(({ displayName }) => displayName === 'Embed');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      label: 'text',
      ratio: 'number',
      fallback: 'false',
      src: 'text',
      loading: 'select',
      children: 'false'
    };
    const file = ast(source('atoms/embed/types.ts'));
    const own = ownProps(file, ['EmbedSharedProps', 'EmbedFrameProps', 'EmbedContentProps']);
    // The two branches both declare children and src, each declaration carrying its own annotation.
    expect(own.map((property) => property.name.getText(file))).toEqual([
      'label',
      'ratio',
      'fallback',
      'src',
      'loading',
      'children',
      'children',
      'src'
    ]);
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual([controls[name]]);
      // Only the two constants carry a default: the rest of the rules live in the description bodies.
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        name
      ).toBe(name === 'ratio' || name === 'loading');
      if (controls[name] === 'false') {
        expect(tags.filter(({ tagName }) => tagName.text === 'controlReason').length, `${name} reason`).toBe(1);
      }
    }
    // Repeated identical directives of a union normalize to one distinct value.
    const tagOf = (name: string, tag: string) => [
      ...new Set(
        String((props[name]?.tags as Record<string, string> | undefined)?.[tag] ?? '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
      )
    ];
    for (const [name, control] of Object.entries(controls)) {
      expect(tagOf(name, 'control'), name).toEqual([control]);
    }
    expect(props.label).toMatchObject({ required: true, type: { name: 'string' }, defaultValue: null });
    expect(props.ratio).toMatchObject({ required: false, type: { name: 'number' } });
    expect(normalize(props.ratio?.defaultValue?.value)).toBe('16 / 9');
    expect(props.src).toMatchObject({ required: false, type: { name: 'string' }, defaultValue: null });
    expect(props.fallback).toMatchObject({ required: false, defaultValue: null });
    expect(props.children).toMatchObject({ defaultValue: null });
    expect(props.loading).toMatchObject({ required: false, type: { name: 'enum' } });
    expect(normalize(props.loading?.defaultValue?.value)).toBe('lazy');
    expect(
      (props.loading?.type as { value?: { value: string }[] } | undefined)?.value
        ?.map(({ value }) => normalize(value))
        .sort()
    ).toEqual(['eager', 'lazy']);
    const reasonOf = (name: string) => tagOf(name, 'controlReason').join(' ');
    expect(reasonOf('fallback')).toMatch(/ReactNode content is not serializable; see Fallback/);
    expect(reasonOf('children')).toMatch(/ReactNode content is not serializable; see ScriptEmbed/);
    for (const name of [
      'allow',
      'allowFullScreen',
      'referrerPolicy',
      'sandbox',
      'onLoad',
      'id',
      'dir',
      'lang',
      'aria-describedby',
      'className'
    ]) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'title',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'aria-busy',
      'tabIndex',
      'style',
      'dangerouslySetInnerHTML',
      'contentEditable',
      'onClick',
      'onKeyDown',
      'onError',
      'srcDoc',
      'name',
      'width',
      'height',
      'ref',
      'asChild',
      'variant',
      'size',
      'tone'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    // The component and its prop type are public; the hook and the four recipes stay internal.
    expect(publicAPI.Embed).toBeDefined();
    for (const name of [
      'useEmbed',
      'embedVariants',
      'embedLoadingVariants',
      'embedFrameVariants',
      'embedFallbackVariants'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('atoms/embed/index.ts'), 'utf8')).not.toMatch(/Variants|useEmbed/);
    const stories = source('atoms/embed/Embed.stories.tsx');
    expect(exportedStoryNames(ast(stories))).toEqual(['Default', 'Ratios', 'ScriptEmbed', 'Fallback', 'OnGrafito']);
    const text = readFileSync(stories, 'utf8');
    expect(text).toMatch(/title: 'Atoms\/Embed'/);
    expect(text).not.toMatch(/\b(?:argTypes|play)\s*:/);
    // No story requests third-party content: no string literal is an absolute or scheme-relative URL.
    const urls: string[] = [];
    (function visit(node: ts.Node) {
      if (
        (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
        /^(?:https?:)?\/\//i.test(node.text)
      ) {
        urls.push(node.text);
      }
      ts.forEachChild(node, visit);
    })(ast(stories));
    expect(urls).toEqual([]);
  });
  it('extracts Breadcrumb own props with their annotations, the shown native rows and the dropped boundaries (BC-16)', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('molecules/breadcrumb/Breadcrumb.tsx'))
      .find(({ displayName }) => displayName === 'Breadcrumb');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = { label: 'text', items: 'false', onNavigate: 'false' };
    const file = ast(source('molecules/breadcrumb/types.ts'));
    const own = ownProps(file, ['BreadcrumbProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual(['label', 'items', 'onNavigate']);
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual([controls[name]]);
      // No @default anywhere: the absence and omission rules live in the description bodies.
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        name
      ).toBe(false);
      expect((props[name]?.tags as Record<string, string> | undefined)?.control, name).toBe(controls[name]);
      expect(props[name]?.defaultValue, name).toBeNull();
    }
    // The entry type carries its own two annotated fields: both text controls, neither with a default.
    const entry = ownProps(file, ['BreadcrumbItem']);
    expect(entry.map((property) => property.name.getText(file))).toEqual(['label', 'href']);
    for (const declaration of entry) {
      const tags = ts.getJSDocTags(declaration);
      const name = declaration.name.getText(file);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        `BreadcrumbItem.${name}`
      ).toEqual(['text']);
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        `BreadcrumbItem.${name}`
      ).toBe(false);
    }
    expect(props.label).toMatchObject({ required: true, type: { name: 'string' } });
    expect(props.items?.required).toBe(true);
    expect(props.onNavigate?.required).toBe(false);
    const reasonOf = (name: string) => (props[name]?.tags as Record<string, string> | undefined)?.controlReason;
    expect(reasonOf('items')).toMatch(/Structured entry data is not a scalar control; see .*Default.*Wrapping/);
    expect(reasonOf('onNavigate')).toMatch(/Callback functions are not serializable; see ClientRouting/);
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'variant',
      'size',
      'tone'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    // The component and its types are public; the six recipes and the hook stay internal.
    expect(publicAPI.Breadcrumb).toBeDefined();
    for (const name of [
      'useBreadcrumb',
      'breadcrumbVariants',
      'breadcrumbListVariants',
      'breadcrumbStepVariants',
      'breadcrumbLinkVariants',
      'breadcrumbCurrentVariants',
      'breadcrumbSeparatorVariants'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('molecules/breadcrumb/index.ts'), 'utf8')).not.toMatch(/Variants|useBreadcrumb/);
    const stories = source('molecules/breadcrumb/Breadcrumb.stories.tsx');
    expect(exportedStoryNames(ast(stories))).toEqual([
      'Default',
      'SingleStep',
      'Wrapping',
      'OnSurfaces',
      'ClientRouting'
    ]);
    expect(readFileSync(stories, 'utf8')).toMatch(/title: 'Molecules\/Breadcrumb'/);
    expect(readFileSync(stories, 'utf8')).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
  it('extracts Pagination own props, message fields, the shown native rows and the documented stories (PG-16)', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('molecules/pagination/Pagination.tsx'))
      .find(({ displayName }) => displayName === 'Pagination');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      label: 'text',
      value: 'number',
      pageCount: 'number',
      getHref: 'false',
      onNavigate: 'false',
      messages: 'false'
    };
    const file = ast(source('molecules/pagination/types.ts'));
    const own = ownProps(file, ['PaginationProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual(Object.keys(controls));
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual([controls[name]]);
      // No @default anywhere: the normalization and absence rules live in the description bodies.
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        name
      ).toBe(false);
      expect((props[name]?.tags as Record<string, string> | undefined)?.control, name).toBe(controls[name]);
      expect(props[name]?.defaultValue, name).toBeNull();
    }
    // The dictionary type carries its own three annotated fields: two text controls and one formatter.
    const messageControls: Record<string, string> = { previous: 'text', next: 'text', page: 'false' };
    const fields = ownProps(file, ['PaginationMessages']);
    expect(fields.map((property) => property.name.getText(file))).toEqual(Object.keys(messageControls));
    for (const declaration of fields) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        `PaginationMessages.${name}`
      ).toEqual([messageControls[name]]);
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        `PaginationMessages.${name}`
      ).toBe(false);
    }
    expect(props.label).toMatchObject({ required: true, type: { name: 'string' } });
    expect(props.value).toMatchObject({ required: true, type: { name: 'number' } });
    expect(props.pageCount).toMatchObject({ required: true, type: { name: 'number' } });
    expect(props.getHref?.required).toBe(true);
    expect(props.onNavigate?.required).toBe(false);
    expect(props.messages?.required).toBe(false);
    const reasonOf = (name: string) => (props[name]?.tags as Record<string, string> | undefined)?.controlReason;
    expect(reasonOf('getHref')).toMatch(/A function is not serializable; see Default and ClientRouting/);
    expect(reasonOf('onNavigate')).toMatch(/Callback functions are not serializable; see ClientRouting/);
    expect(reasonOf('messages')).toMatch(/The dictionary includes a formatter function; see Localized/);
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML',
      'style',
      'ref',
      'asChild',
      'variant',
      'size',
      'tone',
      'defaultValue',
      'onValueChange'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    // The component and its types are public; the hook, the eight recipes and the English defaults stay internal.
    expect(publicAPI.Pagination).toBeDefined();
    for (const name of [
      'usePagination',
      'defaultPaginationMessages',
      'paginationVariants',
      'paginationListVariants',
      'paginationItemVariants',
      'paginationLinkVariants',
      'paginationEllipsisVariants',
      'paginationPlaceholderVariants',
      'paginationIconVariants'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('molecules/pagination/index.ts'), 'utf8')).not.toMatch(
      /Variants|usePagination|defaultPaginationMessages/
    );
    const stories = source('molecules/pagination/Pagination.stories.tsx');
    expect(exportedStoryNames(ast(stories))).toEqual(['Default', 'Window', 'ClientRouting', 'Localized']);
    expect(readFileSync(stories, 'utf8')).toMatch(/title: 'Molecules\/Pagination'/);
    expect(readFileSync(stories, 'utf8')).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
  it('extracts NotesBoard parts and sticky metadata', () => {
    const extracted = parser.parse(source('organisms/notes-board/NotesBoard.tsx'));
    const root = extracted.find(({ displayName }) => displayName === 'NotesBoard');
    expect(root?.props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(root?.props.sticky).toMatchObject({
      required: false,
      defaultValue: { value: 'false' },
      tags: { control: 'boolean' }
    });
    for (const name of [
      'id',
      'title',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className',
      'onClick'
    ]) {
      expect(root?.props[name], name).toBeDefined();
    }
    for (const name of ['style', 'role', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(root?.props[name], name).toBeUndefined();
    }
    for (const name of ['NotesBoardSide', 'NotesBoardList']) {
      const part = extracted.find(({ displayName }) => displayName === name);
      expect(part?.props.children, name).toMatchObject({ required: true, tags: { control: 'false' } });
      expect(part?.props.className, name).toBeUndefined();
    }
    const file = ast(source('organisms/notes-board/types.ts'));
    const properties = ownProps(file, ['NotesBoardProps', 'NotesBoardSideProps', 'NotesBoardListProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'children',
      'sticky',
      'children',
      'children'
    ]);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(tags.filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      if (property.name.getText(file) === 'children') {
        expect(tags.some(({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(comment))).toBe(true);
      }
    }
    expect(publicAPI.NotesBoard).toBeDefined();
  });
  it('extracts BlogGrid composition and native root rows', { timeout: heavyDocgenTimeoutMs }, () => {
    const extracted = parser.parse(source('organisms/blog-grid/BlogGrid.tsx'));
    for (const name of ['BlogGrid', 'BlogGridFeature', 'BlogGridRows', 'BlogGridRow', 'BlogGridArchive']) {
      const part = extracted.find(({ displayName }) => displayName === name);
      expect(part?.props.children, name).toMatchObject({
        required: true,
        defaultValue: null,
        tags: { control: 'false' }
      });
      if (name !== 'BlogGrid') {
        expect(part?.props.className, name).toBeUndefined();
      }
    }
    const root = extracted.find(({ displayName }) => displayName === 'BlogGrid');
    for (const name of [
      'id',
      'title',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className',
      'style',
      'onClick'
    ]) {
      expect(root?.props[name], name).toBeDefined();
    }
    for (const name of ['dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(root?.props[name], name).toBeUndefined();
    }
    const file = ast(source('organisms/blog-grid/types.ts'));
    const properties = ownProps(file, [
      'BlogGridProps',
      'BlogGridFeatureProps',
      'BlogGridRowsProps',
      'BlogGridRowProps',
      'BlogGridArchiveProps'
    ]);
    expect(properties).toHaveLength(5);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(tags.find(({ tagName }) => tagName.text === 'control')?.comment).toBe('false');
      expect(tags.some(({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(comment))).toBe(true);
      expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
    }
    expect(publicAPI.BlogGrid).toBeDefined();
  });
  it('extracts LiveBand parts and protected native rows', { timeout: heavyDocgenTimeoutMs }, () => {
    const extracted = parser.parse(source('organisms/live-band/LiveBand.tsx'));
    for (const name of [
      'LiveBandField',
      'LiveBandStreams',
      'LiveBandVod',
      'LiveBandList',
      'LiveBandRows',
      'LiveBandRow'
    ]) {
      const part = extracted.find(({ displayName }) => displayName === name);
      expect(part?.props.children, name).toMatchObject({
        required: true,
        defaultValue: null,
        tags: { control: 'false' }
      });
      for (const prop of ['role', 'style', 'onClick', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
        expect(part?.props[prop], `${name}.${prop}`).toBeUndefined();
      }
      expect(publicAPI[name as keyof typeof publicAPI], name).toBeDefined();
    }
    for (const name of ['LiveBandField', 'LiveBandStreams', 'LiveBandRows']) {
      const part = extracted.find(({ displayName }) => displayName === name);
      for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className']) {
        expect(part?.props[prop], `${name}.${prop}`).toBeDefined();
      }
    }
    const vod = extracted.find(({ displayName }) => displayName === 'LiveBandVod');
    expect(vod?.props.href).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(vod?.props.thumbnail, 'LV-05').toMatchObject({
      required: false,
      defaultValue: null,
      tags: { control: 'false', controlReason: expect.stringContaining('WithRecordingPreview') }
    });
    expect(vod?.props.durationText, 'LV-05').toMatchObject({
      required: false,
      defaultValue: null,
      type: { name: 'string' },
      tags: { control: 'text' }
    });
    for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'target', 'rel']) {
      expect(vod?.props[prop], prop).toBeDefined();
    }
    for (const name of ['LiveBandVod', 'LiveBandList', 'LiveBandRow']) {
      expect(extracted.find(({ displayName }) => displayName === name)?.props.className, name).toBeUndefined();
    }
    const file = ast(source('organisms/live-band/types.ts'));
    const properties = ownProps(file, [
      'LiveBandFieldProps',
      'LiveBandStreamsProps',
      'LiveBandVodProps',
      'LiveBandListProps',
      'LiveBandRowsProps',
      'LiveBandRowProps'
    ]);
    expect(properties).toHaveLength(9);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(tags.filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      if (property.name.getText(file) === 'children') {
        expect(tags.some(({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(comment))).toBe(true);
      }
      expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
    }
  });
  it('extracts NowStrip controls and protected native boundaries', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(source('organisms/now-strip/NowStrip.tsx'))
      .find(({ displayName }) => displayName === 'NowStrip');
    expect(doc?.props.label).toMatchObject({ required: true, defaultValue: null, tags: { control: 'text' } });
    expect(doc?.props.children).toMatchObject({
      required: true,
      defaultValue: null,
      tags: { control: 'false', controlReason: expect.stringMatching(/ReactNode.*Default.*UnevenCards/) }
    });
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-live',
      'tabIndex',
      'style',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const file = ast(source('organisms/now-strip/types.ts'));
    const properties = ownProps(file, ['NowStripProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['label', 'children']);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(tags.filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
    }
    expect(publicAPI.NowStrip).toBeDefined();
  });
  it('extracts Footer parts, navigation metadata and documented native rows', () => {
    const extracted = parser.parse(source('organisms/footer/Footer.tsx'));
    const root = extracted.find(({ displayName }) => displayName === 'Footer');
    expect(root?.props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    // v0.4 (#561, #565): the optional content wrapper and Grafito register.
    expect(root?.props.wrap).toMatchObject({
      required: false,
      defaultValue: { value: 'false' },
      tags: { control: 'boolean' }
    });
    expect(root?.props.register).toMatchObject({
      required: false,
      defaultValue: { value: 'none' },
      tags: { control: 'select' }
    });
    expect(root?.props.register?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'none',
      'grafito'
    ]);
    for (const name of [
      'id',
      'title',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className'
    ]) {
      expect(root?.props[name], name).toBeDefined();
    }
    for (const name of ['style', 'role', 'tabIndex', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(root?.props[name], name).toBeUndefined();
    }
    for (const name of ['FooterMotto', 'FooterBrand', 'FooterSocial', 'FooterLegal']) {
      const part = extracted.find(({ displayName }) => displayName === name);
      expect(part?.props.children, name).toMatchObject({ required: true, tags: { control: 'false' } });
    }
    const nav = extracted.find(({ displayName }) => displayName === 'FooterNavigation');
    expect(nav?.props.label).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(nav?.props.items).toMatchObject({ required: true, tags: { control: 'false' } });
    expect(nav?.props.level).toMatchObject({
      required: false,
      defaultValue: { value: '2' },
      tags: { control: 'select' }
    });
    expect(nav?.props.level?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    const file = ast(source('organisms/footer/types.ts'));
    const properties = ownProps(file, [
      'FooterProps',
      'FooterMottoProps',
      'FooterBrandProps',
      'FooterNavigationProps',
      'FooterNavigationItem',
      'FooterSocialProps',
      'FooterLegalProps'
    ]);
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'href',
      'label',
      "'aria-current'",
      'wrap',
      'register',
      'children',
      'children',
      'children',
      'label',
      'level',
      'items',
      'children',
      'children'
    ]);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      const control = tags.filter(({ tagName }) => tagName.text === 'control');
      expect(control, property.name.getText(file)).toHaveLength(1);
      if (control[0]?.comment === 'false') {
        expect(tags.some(({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(comment))).toBe(true);
      }
      if (!property.questionToken) {
        expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
      }
    }
    expect(publicAPI.Footer).toBeDefined();
  });
  it('extracts only the required Flag code select and its two stories (FL-04)', () => {
    const path = 'atoms/flag';
    const doc = parser.parse(source(`${path}/Flag.tsx`)).find(({ displayName }) => displayName === 'Flag');
    expect(Object.keys(doc?.props ?? {})).toEqual(['code']);
    expect(doc?.props.code).toMatchObject({
      required: true,
      defaultValue: null,
      type: { name: 'enum' },
      tags: { control: 'select' }
    });
    expect(doc?.props.code?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual(['es', 'gb']);

    const types = ast(source(`${path}/types.ts`));
    const props = ownProps(types, ['FlagProps']);
    expect(props.map((prop) => prop.name.getText(types))).toEqual(['code']);
    expect(props.flatMap((prop) => ts.getJSDocTags(prop).map(({ tagName }) => tagName.text))).toEqual(['control']);
    expect(exportedStoryNames(ast(source(`${path}/Flag.stories.tsx`)))).toEqual(['Spain', 'UnitedKingdom']);
  });

  it('LS-AC07 and LS3-04 extract switcher inputs, defaults, native boundaries and item metadata', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const path = 'molecules/language-switcher';
    expect(publicAPI.LanguageSwitcher).toBeDefined();
    const doc = parser
      .parse(source(`${path}/LanguageSwitcher.tsx`))
      .find((part) => part.displayName === 'LanguageSwitcher');
    expect(doc?.props.label).toMatchObject({ required: true, defaultValue: null, tags: { control: 'text' } });
    expect(doc?.props.items).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(doc?.props.hideLabel).toMatchObject({
      required: false,
      defaultValue: { value: 'false' },
      tags: { control: 'boolean' }
    });
    // The installed filter documents own inputs; runtime and packed type tests cover native passthrough.
    for (const name of [
      'role',
      'aria-label',
      'aria-labelledby',
      'children',
      'tabIndex',
      'style',
      'contentEditable',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'onChange',
      'defaultValue'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const types = ast(source(`${path}/types.ts`));
    const props = ownProps(types, ['LanguageSwitcherItem', 'LanguageSwitcherProps']);
    expect(props.map((prop) => prop.name.getText(types))).toEqual([
      'href',
      'label',
      'lang',
      'hrefLang',
      'icon',
      "'aria-current'",
      'label',
      'items',
      'hideLabel'
    ]);
    for (const prop of props) {
      const name = prop.name.getText(types);
      const tags = ts.getJSDocTags(prop);
      const control = tags.filter((tag) => tag.tagName.text === 'control');
      expect(control, name).toHaveLength(1);
      const directive = ts.getTextOfJSDocComment(control[0]?.comment);
      expect(name === 'hideLabel' ? ['boolean'] : ['text', 'select', 'false']).toContain(directive);
      expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(name === 'hideLabel');
      if (directive === 'false') {
        expect(ts.getTextOfJSDocComment(tags.find((tag) => tag.tagName.text === 'controlReason')?.comment)).toMatch(
          /see Bilingual/
        );
      }
    }
    expect(exportedStoryNames(ast(source(`${path}/LanguageSwitcher.stories.tsx`)))).toEqual([
      'Bilingual',
      'DistinctLabelAndTargetLanguage',
      'TextOnly',
      'FlagsOnly',
      'InTopBar',
      'PulsoChipPaint'
    ]);
  });

  it('extracts TopBar inputs, parts and native header rows (TB-09, TB-AC07)', { timeout: heavyDocgenTimeoutMs }, () => {
    const topBarTypes = ast(source('organisms/top-bar/types.ts'));
    expect(
      ownProps(topBarTypes, ['TopBarMobileNavigation']).map((prop) => [
        prop.name.getText(topBarTypes),
        Boolean(prop.questionToken),
        ts.getJSDocTags(prop).find(({ tagName }) => tagName.text === 'control')?.comment
      ])
    ).toEqual([
      ['label', false, 'text'],
      ['title', false, 'text'],
      ['dismissLabel', false, 'text'],
      ['endPlacement', true, 'select']
    ]);
    const extracted = parser.parse(source('organisms/top-bar/TopBar.tsx'));
    const props = extracted.find(({ displayName }) => displayName === 'TopBar')?.props ?? {};
    for (const [name, control, required] of [
      ['label', 'text', true],
      ['items', 'false', true],
      ['onNavigate', 'false', false],
      ['mobileNavigation', 'false', false],
      ['children', 'false', true]
    ] as const) {
      expect(props[name], name).toMatchObject({ required, defaultValue: null, tags: { control } });
    }
    expect(props.mobileNavigation?.tags).toMatchObject({
      controlReason: expect.stringMatching(/BuiltInMobileNavigation/)
    });
    for (const [name, value, options] of [
      ['initialBackground', 'transparent', ['transparent', 'solid']],
      ['contentWidth', 'content', ['content', 'full']]
    ] as const) {
      expect(props[name], name).toMatchObject({
        required: false,
        defaultValue: { value },
        tags: { control: 'select' }
      });
      expect(props[name]?.type.value.map(({ value: option }: { value: string }) => normalize(option)).sort()).toEqual(
        [...options].sort()
      );
    }
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of ['role', 'ref', 'asChild', 'dangerouslySetInnerHTML']) {
      expect(props[name], name).toBeUndefined();
    }
    for (const name of [
      'TopBarBrand',
      'TopBarEnd',
      'TopBarMobileTrigger',
      'TopBarSearchCompact',
      'TopBarSearchFull',
      'TopBarUserMenu'
    ]) {
      const part = extracted.find(({ displayName }) => displayName === name);
      expect(part?.props.children, name).toMatchObject({
        required: true,
        defaultValue: null,
        tags: { control: 'false' }
      });
      expect(part?.props.className, name).toBeUndefined();
    }
    expect(publicAPI.TopBar).toBeDefined();
    expect(typeof window).toBe('undefined');
    const topBarProps = {
      label: 'Main',
      items: [],
      children: createElement(publicAPI.TopBarBrand, null, 'Identity')
    };
    const html = renderToStaticMarkup(createElement(publicAPI.TopBar, topBarProps));
    expect(html).toContain('eg-topbar');
    expect(html).not.toContain('data-state="glass"');
  });
  it('extracts SectionShell own metadata and native section rows (SS2-04)', () => {
    const doc = parser
      .parse(source('templates/section-shell/SectionShell.tsx'))
      .find((item) => item.displayName === 'SectionShell');
    expect(doc?.props.register).toMatchObject({ tags: { control: 'select' }, defaultValue: { value: 'pro' } });
    expect(doc?.props.wrap).toMatchObject({ tags: { control: 'boolean' }, defaultValue: { value: 'true' } });
    expect(doc?.props.children).toMatchObject({ required: true, tags: { control: 'false' } });
    for (const name of [
      'id',
      'title',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className',
      'onClick'
    ]) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['role', 'style', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    expect(publicAPI.SectionShell).toBeDefined();
    expect(doc?.props.height).toMatchObject({
      required: false,
      tags: { control: 'select' },
      defaultValue: { value: 'viewport' },
      type: { name: 'enum' }
    });
    expect(doc?.props.height?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'content',
      'viewport'
    ]);
  });
  it('extracts ColorSwatchGroup compact size and hidden-value metadata', () => {
    const doc = parser
      .parse(source('molecules/color-swatch-group/ColorSwatchGroup.tsx'))
      .find((item) => item.displayName === 'ColorSwatchGroup');
    expect(doc?.props.size).toMatchObject({
      required: false,
      tags: { control: 'select' },
      defaultValue: { value: 'md' },
      type: { name: 'enum' }
    });
    expect(doc?.props.size?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'md',
      'sm'
    ]);
    expect(doc?.props.hideValue).toMatchObject({
      required: false,
      tags: { control: 'boolean' },
      defaultValue: { value: 'false' }
    });
    expect(exportedStoryNames(ast(source('molecules/color-swatch-group/ColorSwatchGroup.stories.tsx')))).toEqual([
      'Presets',
      'Compact',
      'HiddenValue',
      'Custom',
      'Keyboard',
      'Wrapped',
      'FocusAndSelection',
      'Controlled',
      'ConsumerControlled',
      'EmptyOptions',
      'NoCustom',
      'Disabled',
      'InvalidInput',
      'ColorExtremes',
      'States',
      'Comparison',
      'RTL'
    ]);
  });
  it('extracts GaugeGroup required inputs and bounded controls', () => {
    const file = ast(source('molecules/gauge-group/types.ts'));
    const color = ownProps(file, ['GaugeGroupRing']).find((prop) => prop.name.getText(file) === 'color');
    expect(color?.questionToken).toBeDefined();
    expect(color?.type?.getText(file)).toBe('string');
    expect(color?.getFullText(file)).toMatch(/Opaque six-digit sRGB hex .* normal, available reading's arc only/);
    expect(color && ts.getJSDocTags(color).map((tag) => tag.getText(file).trim())).toEqual(['@control text']);
    const doc = parser
      .parse(source('molecules/gauge-group/GaugeGroup.tsx'))
      .find((item) => item.displayName === 'GaugeGroup');
    expect(doc?.props.label).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(doc?.props.items).toMatchObject({ required: true, tags: { control: 'false' } });
    expect(doc?.props.color).toBeUndefined();
    expect(doc?.props.center).toMatchObject({ tags: { control: 'false' } });
    expect(doc?.props.size).toMatchObject({
      required: false,
      tags: { control: 'false', controlReason: 'Mixed preset and numeric diameter union; see Sizes and NumericSizes.' },
      defaultValue: { value: 'md' }
    });
    expect(doc?.props.density).toMatchObject({
      required: false,
      tags: { control: 'select' },
      defaultValue: { value: 'default' },
      type: { name: 'enum' }
    });
    expect(doc?.props.density?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'compact',
      'default'
    ]);
    expect(doc?.props.hideList).toMatchObject({
      required: false,
      tags: { control: 'boolean' },
      defaultValue: { value: 'false' }
    });
    expect(exportedStoryNames(ast(source('molecules/gauge-group/GaugeGroup.stories.tsx')))).toEqual([
      'Default',
      'SingleRing',
      'ThreeRings',
      'ValueLimits',
      'DecimalValue',
      'Conditions',
      'MixedUnavailable',
      'AllUnavailable',
      'Sizes',
      'NumericSizes',
      'DiagramOnly',
      'CompactOrb',
      'SeriesColorOrb',
      'CenterContent',
      'TransparentHosts',
      'IndependentReadings',
      'Narrow',
      'LongLabels'
    ]);
    expect(publicAPI.GaugeGroup).toBeDefined();
  });
  it('extracts PageHeader own controls, semantic rank, native rows and bounded exports', () => {
    const file = ast(source('molecules/page-header/types.ts'));
    const properties = ownProps(file, ['PageHeaderProps']);
    const expected: Record<string, string> = {
      title: 'text',
      eyebrow: 'text',
      level: 'select',
      actions: 'false',
      leadingAction: 'false',
      lede: 'text'
    };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    const doc = parser
      .parse(source('molecules/page-header/PageHeader.tsx'))
      .find((item) => item.displayName === 'PageHeader');
    expect(doc).toBeDefined();
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(
        ts
          .getJSDocTags(property)
          .filter((tag) => tag.tagName.text === 'control')
          .map((tag) => tag.comment)
      ).toEqual([expected[name]]);
      expect(doc?.props[name]?.tags).toMatchObject({ control: expected[name] });
      if (name !== 'level') {
        expect(doc?.props[name]?.defaultValue).toBeNull();
      }
    }
    expect(doc?.props.title).toMatchObject({ required: true, type: { name: 'string' } });
    expect(doc?.props.eyebrow).toMatchObject({ required: false, type: { name: 'string' } });
    expect(doc?.props.lede).toMatchObject({ required: false, type: { name: 'string' }, tags: { control: 'text' } });
    expect(doc?.props.leadingAction).toMatchObject({
      required: false,
      tags: { control: 'false', controlReason: expect.stringMatching(/ReactElement\/boolean.*LeadingAction/) }
    });
    expect(doc?.props.level?.defaultValue).toEqual({ value: '1' });
    expect(doc?.props.level?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    expect(doc?.props.actions?.tags).toMatchObject({
      controlReason: expect.stringMatching(/ReactElement\/boolean.*SingleAction.*WithActions/)
    });
    expect(defaults(source('molecules/page-header/usePageHeader.ts'), false)).toEqual({ level: '1' });
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'variant',
      'register',
      'size',
      'headingClassName'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const stories = ast(source('molecules/page-header/PageHeader.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'SingleAction',
      'WithActions',
      'WithEyebrow',
      'LongTitle',
      'Constrained',
      'HeadingLevels',
      'RTL',
      'ChildStates',
      'LeadingAction',
      'WithLede',
      'Combined',
      'ConstrainedCombined',
      'RTLCombined'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/PageHeader'/);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });
  it('extracts every ModuleCard union declaration, constants and native article boundaries (AC-15)', () => {
    const doc = parser
      .parse(source('molecules/module-card/ModuleCard.tsx'))
      .find(({ displayName }) => displayName === 'ModuleCard');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      title: 'text',
      level: 'select',
      icon: 'false',
      children: 'false',
      footer: 'false',
      messages: 'false',
      status: 'select',
      variant: 'select',
      tone: 'select',
      actions: 'false'
    };
    const own = ownProps(ast(source('molecules/module-card/types.ts')), ['ModuleCardProps']);
    expect(own).toHaveLength(18);
    for (const declaration of own) {
      const name = declaration.name.getText();
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(
          tags.some(
            ({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(ts.getTextOfJSDocComment(comment))
          )
        ).toBe(true);
      }
      if (!declaration.questionToken) {
        expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
      }
      const extractedTags = props[name]?.tags as Record<string, string> | undefined;
      expect(extractedTags?.control?.split('\n').every((value) => value === controls[name])).toBe(true);
    }
    expect(props.title?.required).toBe(true);
    expect(props.children?.required).toBe(true);
    for (const [name, value] of Object.entries({
      level: '2',
      status: 'default',
      variant: 'default',
      tone: 'surface-1'
    })) {
      expect(normalize(props[name]?.defaultValue?.value), name).toBe(value);
    }
    for (const [name, values] of Object.entries({
      level: ['1', '2', '3', '4', '5', '6'],
      status: ['default', 'error', 'stopped'],
      variant: ['default', 'banded'],
      tone: ['surface-1', 'overlay']
    })) {
      expect(
        [...new Set(props[name]?.type.value.map(({ value }: { value: string }) => normalize(value)))],
        name
      ).toEqual(values);
    }
    for (const name of ['id', 'dir', 'aria-describedby', 'aria-busy', 'className', 'style', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'ref',
      'asChild',
      'role',
      'tabIndex',
      'aria-label',
      'aria-labelledby',
      'aria-live',
      'wide',
      'glass',
      'banded'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    const stories = ast(source('molecules/module-card/ModuleCard.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual(
      expect.arrayContaining([
        'Default',
        'WithIcon',
        'Error',
        'Stopped',
        'WithActions',
        'WithFooter',
        'Localized',
        'OverlayBanded',
        'WideBanded',
        'Narrow',
        'RTL'
      ])
    );
    expect(readFileSync(source('molecules/module-card/ModuleCard.stories.tsx'), 'utf8')).not.toMatch(
      /\b(?:argTypes|play)\s*:/
    );
  });
  it('extracts every NowCard own declaration, the badge slot, defaults and protected article boundaries', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('molecules/now-card/NowCard.tsx'))
      .find(({ displayName }) => displayName === 'NowCard');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      statusBadge: 'false',
      statusPresentation: 'select',
      title: 'text',
      level: 'select',
      size: 'select',
      children: 'false'
    };
    const file = ast(source('molecules/now-card/types.ts'));
    const own = ownProps(file, ['NowCardProps', 'NowCardBodyProps', 'NowCardFooterProps', 'NowCardDetailProps']);
    expect(own).toHaveLength(12);
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name] ?? (name === 'className' ? 'text' : 'false')]);
      if ((tags.find(({ tagName }) => tagName.text === 'control')?.comment ?? '') === 'false') {
        expect(
          tags.some(
            ({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(ts.getTextOfJSDocComment(comment))
          )
        ).toBe(true);
      }
      if (!declaration.questionToken) {
        expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
      }
    }
    expect(props.statusBadge).toMatchObject({ required: false, defaultValue: null, tags: { control: 'false' } });
    expect(props.statusBadge?.tags).toMatchObject({
      controlReason: expect.stringMatching(/ReactNode.*Default.*WithBadge/)
    });
    expect(props.title).toMatchObject({ required: true, type: { name: 'string' }, defaultValue: null });
    for (const [name, value] of Object.entries({ level: '3', size: 'md', statusPresentation: 'badge' })) {
      expect(normalize(props[name]?.defaultValue?.value), name).toBe(value);
    }
    expect(props.level?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    expect(props.size?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual(['md', 'sm']);
    // NowCard v0.4 (#564): the presentation is an optional select in union order; the slot keeps its ReactNode row.
    expect(props.statusPresentation).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(props.statusPresentation?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'badge',
      'band'
    ]);
    expect(props.statusPresentation?.description).toMatch(/full-width,\s+uppercase,\s+brand-tinted\s+band/);
    expect(props.children).toMatchObject({ required: false, tags: { control: 'false' } });
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'ref',
      'asChild',
      'role',
      'style',
      'tabIndex',
      'contentEditable',
      'dangerouslySetInnerHTML',
      'aria-label',
      'aria-labelledby',
      'aria-disabled',
      'aria-selected',
      'aria-pressed',
      'aria-live'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    for (const [part, required] of [
      ['NowCardBody', true],
      ['NowCardFooter', true],
      ['NowCardDetail', true]
    ] as const) {
      const partDoc = parser
        .parse(source('molecules/now-card/NowCard.tsx'))
        .find(({ displayName }) => displayName === part);
      expect(partDoc?.props.children).toMatchObject({ required, defaultValue: null, tags: { control: 'false' } });
      expect(partDoc?.props.className).toMatchObject({ required: false, tags: { control: 'text' } });
      for (const name of ['id', 'title', 'role', 'tabIndex', 'ref', 'asChild']) {
        expect(partDoc?.props[name], `${part}.${name}`).toBeUndefined();
      }
    }
    // NowCard v0.3 (#556): the footer documents one optional StepMeter without any type, part or prop change.
    const footer = parser
      .parse(source('molecules/now-card/NowCard.tsx'))
      .find(({ displayName }) => displayName === 'NowCardFooter');
    expect(footer?.props.children).toMatchObject({
      required: true,
      type: { name: 'ReactNode' },
      defaultValue: null,
      tags: { control: 'false' }
    });
    expect(footer?.props.children?.description).toMatch(/optionally one StepMeter/);
    expect(footer?.props.children?.description).toMatch(/at most one other child/);
    expect(footer?.props.children?.tags).toMatchObject({
      controlReason: expect.stringMatching(/ReactNode.*WithLink.*WithNextDate.*WithStepMeter/)
    });
    expect(Object.keys(footer?.props ?? {}).filter((name) => ['children', 'className'].includes(name))).toEqual([
      'children',
      'className'
    ]);
    expect(publicAPI.NowCard).toBeDefined();
    for (const name of [
      'useNowCard',
      'NowCardContext',
      'nowCardVariants',
      'nowCardBodyVariants',
      'nowCardFootVariants',
      'nowCardDetailVariants',
      'nowCardDetailValueVariants',
      'NowCardNativeProps'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    const barrel = readFileSync(source('molecules/now-card/index.ts'), 'utf8');
    expect(barrel).not.toMatch(/nowCard\w*Variants|useNowCard|NowCardContext/);
    const stories = ast(source('molecules/now-card/NowCard.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'PulsoGlass',
      'WithBadge',
      'WithStatusBand',
      'WithLink',
      'WithNextDate',
      'WithStepMeter',
      'WithSingleChild',
      'Sizes',
      'HeadingRanks',
      'LongContent',
      'ReducedMotion'
    ]);
    expect(readFileSync(source('molecules/now-card/NowCard.stories.tsx'), 'utf8')).not.toMatch(
      /\b(?:argTypes|play)\s*:/
    );
  });

  it('extracts every ProjectCard union declaration, parts and native article boundaries (PC-10)', () => {
    const extracted = parser.parse(source('molecules/project-card/ProjectCard.tsx'));
    const doc = extracted.find(({ displayName }) => displayName === 'ProjectCard');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      title: 'text',
      level: 'select',
      eyebrow: 'text',
      index: 'text',
      statusBadge: 'false',
      variant: 'select',
      size: 'select',
      children: 'false',
      className: 'text'
    };
    const own = ownProps(ast(source('molecules/project-card/types.ts')), ['ProjectCardProps']);
    expect(own).toHaveLength(9);
    for (const declaration of own) {
      const name = declaration.name.getText();
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(
          tags.some(
            ({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(ts.getTextOfJSDocComment(comment))
          )
        ).toBe(true);
      }
      if (!declaration.questionToken) {
        expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
      }
      const extractedTags = props[name]?.tags as Record<string, string> | undefined;
      expect(extractedTags?.control?.split('\n').every((value) => value === controls[name])).toBe(true);
    }
    expect(props.title?.required).toBe(true);
    expect(props.children?.required).toBe(false);
    expect(props.statusBadge).toMatchObject({ required: false, defaultValue: null, tags: { control: 'false' } });
    expect(props.statusBadge?.tags).toMatchObject({
      controlReason: expect.stringMatching(/ReactNode.*WithStatus/)
    });
    for (const [name, value] of Object.entries({ level: '3', variant: 'default', size: 'md' })) {
      expect(normalize(props[name]?.defaultValue?.value), name).toBe(value);
    }
    for (const [name, values] of Object.entries({
      level: ['2', '3', '4', '5', '6'],
      variant: ['default', 'featured'],
      size: ['md', 'sm']
    })) {
      expect(
        [...new Set(props[name]?.type.value.map(({ value }: { value: string }) => normalize(value)))],
        name
      ).toEqual(values);
    }
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'ref',
      'asChild',
      'role',
      'tabIndex',
      'aria-label',
      'aria-labelledby',
      'aria-disabled',
      'aria-selected',
      'aria-pressed',
      'aria-live'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    for (const [displayName, alias, partControls, requiredProp] of [
      ['ProjectCardTags', 'ProjectCardTagsProps', { items: 'false', className: 'text' }, 'items'],
      ['ProjectCardCode', 'ProjectCardCodeProps', { label: 'text', items: 'false', className: 'text' }, 'label'],
      ['ProjectCardFooter', 'ProjectCardFooterProps', { children: 'false', className: 'text' }, 'children']
    ] as [string, string, Record<string, string>, string][]) {
      const part = extracted.find(({ displayName: name }) => name === displayName);
      expect(part, displayName).toBeDefined();
      const partOwn = ownProps(ast(source('molecules/project-card/types.ts')), [alias]);
      expect(partOwn, displayName).toHaveLength(Object.keys(partControls).length);
      for (const declaration of partOwn) {
        const name = declaration.name.getText();
        const tags = ts.getJSDocTags(declaration);
        expect(
          tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
          `${displayName}.${name}`
        ).toEqual([partControls[name]]);
        if (partControls[name] === 'false') {
          expect(
            tags.some(
              ({ tagName, comment }) => tagName.text === 'controlReason' && Boolean(ts.getTextOfJSDocComment(comment))
            ),
            `${displayName}.${name} reason`
          ).toBe(true);
        }
        const extractedTags = part?.props[name]?.tags as Record<string, string> | undefined;
        expect(extractedTags?.control?.split('\n').every((value) => value === partControls[name])).toBe(true);
      }
      expect(part?.props[requiredProp]?.required, `${displayName}.${requiredProp}`).toBe(true);
    }
    expect(extracted.find(({ displayName }) => displayName === 'ProjectCardCode')?.props.items?.required).toBe(true);
    // v0.4 (#577): the footer documents one to three supplied actions, as extracted from the real source.
    expect(
      extracted.find(({ displayName }) => displayName === 'ProjectCardFooter')?.props.children?.description
    ).toMatch(/to three supplied Button or Link actions/);
    const stories = ast(source('molecules/project-card/ProjectCard.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'BackdropAndMark',
      'BrokenBackdrop',
      'Variants',
      'PulsoGlass',
      'Sizes',
      'HeadingRanks',
      'Tags',
      'Code',
      'WithLink',
      'WithActions',
      'LongContent',
      'WithStatus',
      'StatusPlacements',
      'StatusOverBackdrop',
      'StatusInNarrowCard'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/ProjectCard'/);
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
  it('extracts every TipCard declaration, caption variant and native article boundaries (TP-08, TC-05)', () => {
    const extracted = parser.parse(source('molecules/tip-card/TipCard.tsx'));
    const doc = extracted.find(({ displayName }) => displayName === 'TipCard');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      title: 'text',
      level: 'select',
      badge: 'text',
      src: 'text',
      alt: 'text',
      focalPoint: 'select',
      variant: 'select',
      className: 'text'
    };
    const own = ownProps(ast(source('molecules/tip-card/types.ts')), ['TipCardProps']);
    expect(own).toHaveLength(8);
    for (const declaration of own) {
      const name = declaration.name.getText();
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      if (!declaration.questionToken) {
        expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
      }
      const extractedTags = props[name]?.tags as Record<string, string> | undefined;
      expect(extractedTags?.control?.split('\n').every((value) => value === controls[name])).toBe(true);
    }
    expect(props.title?.required).toBe(true);
    expect(props.src?.required).toBe(true);
    expect(props.alt?.required).toBe(true);
    expect(props.badge?.required).toBe(false);
    expect(props.variant?.required).toBe(false);
    const tags = props.variant?.tags as Record<string, string> | undefined;
    expect(tags?.default).toBe('default');
    const variantOptions = props.variant?.type.value.map(({ value }: { value: string }) => normalize(value));
    expect(variantOptions?.sort()).toEqual(['default', 'overlay']);
    for (const [name, value] of Object.entries({ level: '3', focalPoint: 'center', variant: 'default' })) {
      expect(normalize(props[name]?.defaultValue?.value), name).toBe(value);
    }
    for (const [name, values] of Object.entries({
      level: ['2', '3', '4', '5', '6'],
      focalPoint: ['center', 'top', 'bottom', 'left', 'right', 'left-top', 'right-top', 'left-bottom', 'right-bottom']
    })) {
      expect(
        [...new Set(props[name]?.type.value.map(({ value }: { value: string }) => normalize(value)))],
        name
      ).toEqual(values);
    }
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'ref',
      'asChild',
      'role',
      'tabIndex',
      'aria-label',
      'aria-labelledby',
      'aria-disabled',
      'aria-selected',
      'aria-pressed',
      'aria-live'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    const stories = ast(source('molecules/tip-card/TipCard.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'WithoutBadge',
      'HeadingRanks',
      'Ratios',
      'FocalPoints',
      'LongLabel',
      'Widths',
      'Overlay',
      'PulsoOverlay',
      'OverlayLongLabel',
      'OverlayRail'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/TipCard'/);
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
  it('extracts EmptyState own props with their annotations, the shown native rows and the dropped boundaries (ES-12)', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('molecules/empty-state/EmptyState.tsx'))
      .find(({ displayName }) => displayName === 'EmptyState');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      title: 'text',
      level: 'select',
      description: 'text',
      icon: 'select',
      actions: 'false'
    };
    const file = ast(source('molecules/empty-state/types.ts'));
    const own = ownProps(file, ['EmptyStateProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual([
      'title',
      'level',
      'description',
      'icon',
      'actions'
    ]);
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual([controls[name]]);
      // Only `level` is a constant default: the absence and fallback rules live in the description bodies.
      expect(
        tags.filter(({ tagName }) => tagName.text === 'default').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual(name === 'level' ? ['3'] : []);
      const extractedTags = props[name]?.tags as Record<string, string> | undefined;
      expect(extractedTags?.control, name).toBe(controls[name]);
    }
    expect(props.title).toMatchObject({ required: true, defaultValue: null, type: { name: 'string' } });
    for (const name of ['level', 'description', 'icon', 'actions']) {
      expect(props[name]?.required, name).toBe(false);
    }
    expect(normalize(props.level?.defaultValue?.value)).toBe('3');
    expect(props.level?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    for (const name of ['description', 'icon', 'actions']) {
      expect(props[name]?.defaultValue, name).toBeNull();
    }
    const glyphs: string[] = props.icon?.type.value.map(({ value }: { value: string }) => normalize(value)) ?? [];
    expect(props.icon?.type.name).toBe('enum');
    expect(glyphs).toHaveLength(56);
    expect(new Set(glyphs).size).toBe(56);
    expect([...glyphs].sort()).toEqual([...expectedIconNames].sort());
    const reason = (props.actions?.tags as Record<string, string> | undefined)?.controlReason;
    expect(reason).toMatch(/Non-serializable ReactElement\/boolean union.*Default, WithLinkAction and AsLinkButton/);
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'ref',
      'asChild',
      'role',
      'aria-live',
      'aria-atomic',
      'aria-relevant',
      'aria-label',
      'aria-labelledby',
      'tabIndex',
      'contentEditable',
      'dangerouslySetInnerHTML'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    // The component and its types are public; the recipes and the hook stay internal.
    expect(publicAPI.EmptyState).toBeDefined();
    for (const name of [
      'useEmptyState',
      'emptyStateVariants',
      'emptyStateIconVariants',
      'emptyStateTitleVariants',
      'emptyStateDescriptionVariants',
      'emptyStateActionsVariants'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('molecules/empty-state/index.ts'), 'utf8')).not.toMatch(/Variants|useEmptyState/);
    const stories = ast(source('molecules/empty-state/EmptyState.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'TitleOnly',
      'WithLinkAction',
      'AsLinkButton',
      'HeadingLevels',
      'LongContent',
      'FilteredListing',
      'OnGrafitoSection'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/EmptyState'/);
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
  it('extracts FieldMessage description content, five tones and native-only opt-in announcements', () => {
    const doc = parser
      .parse(source('atoms/field-message/FieldMessage.tsx'))
      .find((item) => item.displayName === 'FieldMessage');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    expect(props.children).toMatchObject({ required: true, defaultValue: null });
    const childrenTags = props.children?.tags as Record<string, string> | undefined;
    expect(new Set(childrenTags?.control?.split('\n'))).toEqual(new Set(['false']));
    expect(new Set(childrenTags?.controlReason?.split('\n'))).toEqual(
      new Set([
        'The description tone also accepts ReactNode, which a text input cannot represent; see RichDescription.'
      ])
    );
    expect(props.tone).toMatchObject({ defaultValue: { value: 'description' } });
    const toneTags = props.tone?.tags as Record<string, string> | undefined;
    expect(new Set(toneTags?.control?.split('\n'))).toEqual(new Set(['select']));
    expect(props.tone?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'description',
      'info',
      'warning',
      'success',
      'error'
    ]);
    expect(props.icon).toMatchObject({ required: false, defaultValue: null, tags: { control: 'select' } });
    expect(props.icon?.type.name).toBe('enum');
    const glyphs: string[] = props.icon?.type.value.map(({ value }: { value: string }) => normalize(value)) ?? [];
    expect(glyphs).toHaveLength(56);
    expect(new Set(glyphs).size).toBe(56);
    expect([...glyphs].sort()).toEqual([...expectedIconNames].sort());
    expect(glyphs).not.toContain('external');
    expect(props.role?.defaultValue).toBeNull();
    expect(props['aria-live']?.defaultValue).toBeNull();
    for (const name of ['id', 'className', 'role', 'aria-live']) {
      expect(props[name]).toBeDefined();
    }
    for (const name of ['ref', 'asChild']) {
      expect(props[name]).toBeUndefined();
    }
    const file = ast(source('atoms/field-message/types.ts'));
    const own = ownProps(file, ['FieldMessageProps']);
    expect(own.map((prop) => prop.name.getText(file))).toEqual(['icon', 'children', 'tone', 'children', 'tone']);
    for (const prop of own) {
      const expectedControl = prop.name.getText(file) === 'children' ? 'false' : 'select';
      expect(
        ts
          .getJSDocTags(prop)
          .filter(({ tagName }) => tagName.text === 'control')
          .map(({ comment }) => comment)
      ).toEqual([expectedControl]);
    }
    expect(exportedStoryNames(ast(source('atoms/field-message/FieldMessage.stories.tsx')))).toEqual([
      'Default',
      'Info',
      'Warning',
      'Success',
      'ErrorMessage',
      'IconOverride',
      'Wrapping',
      'Announcement',
      'RichDescription'
    ]);
  });
  it('extracts the ShortcutRecorder contract and only the documented native relationships', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(source('molecules/shortcut-recorder/ShortcutRecorder.tsx'))
      .find(({ displayName }) => displayName === 'ShortcutRecorder');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const own = {
      size: ['enum', 'select', ''],
      value: ['ShortcutRecorderValue | null', 'false', 'WithField'],
      defaultValue: ['ShortcutRecorderValue | null', 'false', 'WithShortcut'],
      onValueChange: ['((value: ShortcutRecorderValue | null) => void)', 'false', 'WithShortcut and WithField'],
      error: ['string', 'text', ''],
      messages: ['Partial<ShortcutRecorderMessages>', 'false', 'CustomCopy']
    };
    const native = ['id', 'aria-labelledby', 'aria-describedby', 'aria-invalid', 'className'];
    expect(Object.keys(props).sort()).toEqual([...Object.keys(own), ...native].sort());
    const file = ast(source('molecules/shortcut-recorder/types.ts'));
    const declarations = ownProps(file, ['ShortcutRecorderProps']);
    expect(declarations.map(({ name }) => name.getText(file))).toEqual(Object.keys(own));
    for (const declaration of declarations) {
      expect(ts.getJSDocTags(declaration).filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
    }
    for (const [name, [type, control, example]] of Object.entries(own)) {
      const expectedDefault = name === 'size' ? 'md' : name === 'defaultValue' ? 'null' : undefined;
      expect(props[name], name).toMatchObject({
        type: { name: type },
        required: false,
        defaultValue: expectedDefault ? { value: expectedDefault } : null,
        tags: { control }
      });
      if (example) {
        expect(props[name]?.tags, name).toMatchObject({ controlReason: expect.stringContaining(example) });
      }
    }
    for (const name of native) {
      expect(props[name], name).toMatchObject({
        required: false,
        defaultValue: null,
        parent: { fileName: expect.stringContaining('node_modules') }
      });
      expect(props[name]?.tags).not.toHaveProperty('control');
    }
    expect(props.size?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual(['sm', 'md']);
    const stories = ast(source('molecules/shortcut-recorder/ShortcutRecorder.stories.tsx'));
    // #776 adds the compact preset story.
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'WithShortcut',
      'Small',
      'Unavailable',
      'WithField',
      'CustomCopy'
    ]);
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
  it('extracts Field required controls, constant defaults, native rows and all own directives', () => {
    const doc = parser.parse(source('molecules/field/Field.tsx')).find((item) => item.displayName === 'Field');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    const controls: Record<string, string> = {
      label: 'text',
      children: 'false',
      hint: 'text',
      hintTone: 'select',
      error: 'text',
      aside: 'false',
      counter: 'false',
      readout: 'text',
      hideLabel: 'boolean',
      layout: 'select'
    };
    const file = ast(source('molecules/field/types.ts'));
    const declarations = ownProps(file, ['FieldProps']);
    expect(declarations.map((declaration) => declaration.name.getText(file))).toEqual(Object.keys(controls));
    for (const declaration of declarations) {
      const name = declaration.name.getText(file);
      expect(ts.getJSDocTags(declaration).filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      const tags = props[name]?.tags as Record<string, string> | undefined;
      expect(tags?.control, name).toBe(controls[name]);
      expect(props[name]?.required, name).toBe(name === 'label' || name === 'children');
      if (name === 'aside') {
        expect(tags?.controlReason).toBe('ReactNode cannot be represented by a scalar control; see WithAside.');
      } else if (controls[name] === 'false') {
        expect(tags?.controlReason).toMatch(/ReactElement|FieldCounter/);
      }
      if (name !== 'hideLabel' && name !== 'layout' && name !== 'hintTone') {
        expect(props[name]?.defaultValue, name).toBeNull();
      }
    }
    expect(props.hintTone?.defaultValue?.value).toBe('description');
    expect(props.hintTone?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'description',
      'info',
      'warning',
      'success'
    ]);
    expect(props.hideLabel?.defaultValue?.value).toBe('false');
    expect(props.layout?.defaultValue?.value).toBe('stacked');
    expect(props.layout?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'stacked',
      'choice',
      'choice-trailing'
    ]);
    for (const name of ['id', 'title', 'className', 'aria-describedby', 'style']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of ['ref', 'asChild', 'size', 'icon', 'fieldVariants']) {
      expect(props[name], name).toBeUndefined();
    }
    expect(props.children?.description).toMatch(/Stacked supports.*ShortcutRecorder/s);
    expect(ownProps(file, ['FieldCounter'])).toHaveLength(2);
    for (const declaration of ownProps(file, ['FieldCounter'])) {
      expect(ts.getJSDocTags(declaration).find(({ tagName }) => tagName.text === 'control')?.comment).toBe('number');
    }
    const stories = ast(source('molecules/field/Field.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual(
      expect.arrayContaining([
        'WithInput',
        'WithAside',
        'TrailingSwitch',
        'TrailingCheckbox',
        'TrailingDisabled',
        'TrailingLongText',
        'TrailingRtl',
        'TrailingScopedTypography',
        'TrailingRowScale',
        'SliderRowScale'
      ])
    );
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play)\s*:/);
    const contract = file.statements
      .find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'FieldProps')
      ?.getFullText(file)
      .replace(/\n \* /g, ' ');
    expect(contract).toContain(
      'A root-scoping class may target eg-label, eg-field-message and eg-field-readout in any Field layout'
    );
    expect(contract).toContain('for token-backed font family, size, weight and line-height');
    expect(contract).toContain('not colors, geometry or control parts');
    expect(contract).toContain('CSS layer and specificity determine precedence');
    for (const [parts, token] of [
      ['eg-label and eg-field-readout', '--text-row-label'],
      ['eg-field-message', '--text-row-description']
    ] as const) {
      const row = contract?.split('. ').find((sentence) => sentence.includes(parts) && sentence.includes(`${token},`));
      expect(row).toContain(`${token}--line-height`);
      expect(row).toContain(`${token}--font-weight`);
    }
  });
  it('compiles Field trailing choice utilities from the production CSS entry in memory', {
    timeout: heavyDocgenTimeoutMs
  }, async () => {
    const { default: tailwindcss } = await import('@tailwindcss/vite');
    const { build } = await import('vite');
    const entry = source('styles/compiled.css');
    expect(readFileSync(entry, 'utf8')).toContain('@source "../molecules/field/types.ts"');
    const result = await build({
      configFile: false,
      envDir: false,
      plugins: [tailwindcss({ optimize: false })],
      logLevel: 'warn',
      build: { write: false, minify: false, cssMinify: false, rolldownOptions: { input: entry } }
    });
    const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
      'output' in output ? output.output : []
    );
    const asset = assets.find((output) => output.type === 'asset' && output.fileName.endsWith('.css'));
    if (asset?.type !== 'asset') {
      throw new Error('Missing production CSS output');
    }
    const css = String(asset.source);
    expect(css).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/);
    expect(css).toMatch(/\.wrap-anywhere\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/>\s*button\s*\{[^}]*grid-row-start:\s*1/);
    expect(css).toMatch(/>\s*button\s*\{[^}]*grid-column-start:\s*2/);
    const target = css.indexOf(String.raw`.pointer-coarse\:min-h-14`);
    expect(target).toBeGreaterThan(-1);
    expect(css.slice(css.lastIndexOf('@media', target), target)).toContain('pointer: coarse');
    expect(css.slice(target, css.indexOf('}', target))).toMatch(
      /min-height:\s*(?:var\(--space-14\)|calc\(var\(--space-1\)\s*\*\s*14\))/
    );
  });
  it('extracts SelectTile mode-dependent metadata under A1 and annotates every own branch', () => {
    const doc = parser
      .parse(source('molecules/select-tile/SelectTile.tsx'))
      .find((item) => item.displayName === 'SelectTile');
    expect(doc).toBeDefined();
    for (const name of ['type', 'label', 'options']) {
      expect(doc?.props[name], name).toMatchObject({ required: true, defaultValue: null });
    }
    for (const name of ['value', 'defaultValue']) {
      const tags = doc?.props[name]?.tags as Record<string, string> | undefined;
      expect(new Set(tags?.control?.split('\n'))).toEqual(new Set(['false']));
      expect(tags?.controlReason).toMatch(/Mode-dependent string \/ string\[\].*Single, Multiple and Controlled/);
    }
    for (const [name, value] of [
      ['ratio', 'landscape'],
      ['dir', 'ltr'],
      ['disabled', 'false'],
      ['variant', 'default']
    ]) {
      expect(doc?.props[name ?? '']?.defaultValue?.value).toBe(value);
    }
    for (const name of ['id', 'title', 'className', 'aria-describedby', 'name', 'required']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'ref',
      'asChild',
      'role',
      'aria-label',
      'aria-labelledby',
      'tabIndex',
      'onChange'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const file = ast(source('molecules/select-tile/types.ts'));
    const properties = ownProps(file, [
      'SelectTileThumbnail',
      'SelectTileOption',
      'SelectTileCommonProps',
      'SelectTileProps'
    ]);
    expect(properties).toHaveLength(29);
    const variants = properties.filter((property) => property.name.getText(file) === 'variant');
    expect(variants).toHaveLength(2);
    expect(variants.map((property) => property.type?.getText(file))).toEqual(["'default' | 'text-only'", "'default'"]);
    expect(
      variants.map((property) =>
        ts
          .getJSDocTags(property)
          .filter((tag) => tag.tagName.text === 'default')
          .map((tag) => tag.comment)
      )
    ).toEqual([['default'], []]);
    expect(new Set(doc?.props.variant?.type.value.map(({ value }: { value: string }) => normalize(value)))).toEqual(
      new Set(['default', 'text-only'])
    );
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control'),
        property.name.getText(file)
      ).toHaveLength(1);
      if (!property.questionToken) {
        expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(false);
      }
      if (tags.some((tag) => tag.tagName.text === 'control' && ts.getTextOfJSDocComment(tag.comment) === 'false')) {
        expect(tags.some((tag) => tag.tagName.text === 'controlReason' && ts.getTextOfJSDocComment(tag.comment))).toBe(
          true
        );
      }
    }
    expect(exportedStoryNames(ast(source('molecules/select-tile/SelectTile.stories.tsx')))).toEqual([
      'Single',
      'Multiple',
      'LiveAndSelected',
      'Ratios',
      'MissingThumbnail',
      'FailedThumbnail',
      'Disabled',
      'Controlled',
      'RequiredForm',
      'RTL',
      'Narrow',
      'TextOnly',
      'TextOnlyNarrow',
      'TextOnlyRTL',
      'Empty'
    ]);
    expect(readFileSync(source('molecules/select-tile/SelectTile.stories.tsx'), 'utf8')).not.toMatch(
      /\b(?:argTypes|play)\s*:/
    );
  });
  it('extracts SocialLinks collections, nullable captions, exact presets and native root boundaries', () => {
    const doc = parser
      .parse(source('molecules/social-links/SocialLinks.tsx'))
      .find((item) => item.displayName === 'SocialLinks');
    expect(doc).toBeDefined();
    expect(doc?.props.items).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    const itemTags = doc?.props.items?.tags as Record<string, string> | undefined;
    const captionTags = doc?.props.caption?.tags as Record<string, string> | undefined;
    expect(itemTags?.controlReason).toMatch(/ReactElement.*MixedTargets.*InvalidItems/);
    expect(captionTags?.controlReason).toMatch(/Nullable string.*WithoutCaption/);
    for (const [prop, value] of Object.entries({
      label: 'Social profiles',
      caption: 'Follow me',
      inline: 'false',
      variant: 'outline',
      size: 'lg',
      gap: '2',
      newTabText: '(opens in a new tab)'
    })) {
      expect(doc?.props[prop]?.defaultValue?.value, prop).toBe(value);
      expect(doc?.props[prop]?.required, prop).toBe(false);
    }
    for (const [prop, values] of Object.entries({
      variant: ['outline', 'ghost'],
      size: ['md', 'lg'],
      gap: ['1', '2']
    })) {
      expect(doc?.props[prop]?.type.name, prop).toBe('enum');
      expect(
        doc?.props[prop]?.type.value.map(({ value }: { value: string }) => normalize(value)),
        prop
      ).toEqual(values);
    }
    for (const prop of ['id', 'title', 'dir', 'lang', 'className', 'style', 'aria-describedby', 'onClick']) {
      expect(doc?.props[prop], prop).toBeDefined();
    }
    for (const prop of ['children', 'role', 'aria-label', 'aria-labelledby', 'asChild', 'ref', 'target', 'external']) {
      expect(doc?.props[prop], prop).toBeUndefined();
    }
    const file = ast(source('molecules/social-links/types.ts'));
    const properties = ownProps(file, ['SocialLinksProps', 'SocialLinkItem']);
    expect(properties).toHaveLength(14);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, property.name.getText(file)).toHaveLength(1);
      if (ts.getTextOfJSDocComment(controls[0]?.comment) === 'false') {
        expect(tags.some((tag) => tag.tagName.text === 'controlReason' && ts.getTextOfJSDocComment(tag.comment))).toBe(
          true
        );
      }
      if (!property.questionToken) {
        expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(false);
      }
    }
    const storyFile = ast(source('molecules/social-links/SocialLinks.stories.tsx'));
    expect(exportedStoryNames(storyFile)).toEqual([
      'Default',
      'Inline',
      'Ghost',
      'WithoutCaption',
      'MixedTargets',
      'Constrained',
      'Sizes',
      'RTL',
      'InvalidItems'
    ]);
    expect(storyFile.text).not.toMatch(/argTypes\s*:|play\s*:/);
    expect(publicAPI.SocialLinks).toBeDefined();
    for (const name of ['useSocialLinks', 'socialLinksVariants', 'socialLinksListVariants', 'SocialLinksNativeProps']) {
      expect(name in publicAPI, name).toBe(false);
    }
  });

  it('extracts ButtonGroup own directives, required children and only supported native rows', () => {
    const file = ast(source('molecules/button-group/types.ts'));
    const properties = ownProps(file, ['ButtonGroupProps']);
    const expected: Record<string, string> = { label: 'text', variant: 'select', children: 'false' };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(tags.filter((tag) => tag.tagName.text === 'control').map((tag) => tag.comment)).toEqual([
        expected[property.name.getText(file)]
      ]);
      if (!property.questionToken) {
        expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(false);
      }
    }
    const doc = parser
      .parse(source('molecules/button-group/ButtonGroup.tsx'))
      .find((item) => item.displayName === 'ButtonGroup');
    expect(doc).toBeDefined();
    expect(doc?.props.label).toMatchObject({ required: false, defaultValue: null, type: { name: 'string' } });
    expect(doc?.props.variant).toMatchObject({ required: false, defaultValue: { value: 'spaced' } });
    expect(doc?.props.variant?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'spaced',
      'attached'
    ]);
    expect(doc?.props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    const childrenTags = doc?.props.children?.tags as Record<string, string> | undefined;
    expect(childrenTags?.controlReason).toMatch(/Non-serializable ReactNode.*Spaced.*SplitButton.*AttachedThree/);
    expect(defaults(source('molecules/button-group/types.ts'), true)).toEqual({ variant: 'spaced' });
    expect(defaults(source('molecules/button-group/useButtonGroup.ts'), false)).toEqual({ variant: 'spaced' });
    for (const name of ['id', 'title', 'dir', 'aria-labelledby', 'aria-describedby', 'className']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['role', 'aria-label', 'ref', 'asChild', 'size', 'orientation', 'buttonGroupVariants']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const stories = ast(source('molecules/button-group/ButtonGroup.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Spaced',
      'SplitButton',
      'SmallSplitButton',
      'AttachedThree',
      'WithDisabledItem',
      'RightToLeft'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/ButtonGroup'/);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });
  it('extracts the Toggle union, boolean defaults, native button props and every own directive', () => {
    const doc = parser.parse(source('atoms/toggle/Toggle.tsx')).find((item) => item.displayName === 'Toggle');
    expect(doc).toBeDefined();
    expect(doc?.props.size).toMatchObject({ tags: { control: 'select' }, defaultValue: { value: 'md' } });
    expect(doc?.props.size?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'sm',
      'md',
      'lg'
    ]);
    expect(doc?.props.defaultPressed).toMatchObject({ tags: { control: 'boolean' }, defaultValue: { value: 'false' } });
    expect(doc?.props.pressed).toMatchObject({ tags: { control: 'boolean' }, defaultValue: null });
    expect(doc?.props.label?.type.name).toBe('string');
    expect(doc?.props.children?.required).toBe(false);
    expect(doc?.props.icon?.required).toBe(false);
    expect(doc?.props.label?.required).toBe(false);
    for (const name of ['icon', 'children', 'onPressedChange']) {
      const tags = doc?.props[name]?.tags as Record<string, string> | undefined;
      expect(tags?.control?.split('\n').every((tag) => tag === 'false')).toBe(true);
      expect(tags?.controlReason).toBeTruthy();
    }
    for (const name of ['disabled', 'type', 'id', 'title', 'className', 'onClick', 'aria-describedby']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['asChild', 'aria-pressed', 'toggleVariants', 'toggleIconVariants']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const file = ast(source('atoms/toggle/types.ts'));
    const properties = ownProps(file, ['ToggleContentProps', 'ToggleProps']);
    expect(properties).toHaveLength(10);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      expect(tags.filter((tag) => tag.tagName.text === 'control')).toHaveLength(1);
      if (!property.questionToken) {
        expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(false);
      }
    }
  });
  it('exposes the layout primitives, Surface, Gauge, AspectRatio, Portal, Slot and cn through the barrel', () => {
    const file = ast(source('index.ts'));
    const modules = file.statements.flatMap((node) =>
      ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
        ? [node.moduleSpecifier.text]
        : []
    );
    // Each primitive exports its type alias first and runtime component second; dedupe the specifiers.
    expect([...new Set(modules)].sort()).toEqual([
      './atoms/app-icon',
      './atoms/avatar',
      './atoms/badge',
      './atoms/button',
      './atoms/checkbox',
      './atoms/chip',
      './atoms/countdown',
      './atoms/dropzone',
      './atoms/embed',
      './atoms/field-message',
      './atoms/flag',
      './atoms/gauge',
      './atoms/icon',
      './atoms/icon-button',
      './atoms/indicator',
      './atoms/input',
      './atoms/kbd',
      './atoms/link',
      './atoms/logo',
      './atoms/photo-frame',
      './atoms/pixel',
      './atoms/progress-bar',
      './atoms/pull-quote',
      './atoms/radio-group',
      './atoms/search-trigger',
      './atoms/select',
      './atoms/slider',
      './atoms/spinner',
      './atoms/stat',
      './atoms/status-dot',
      './atoms/step-meter',
      './atoms/switch',
      './atoms/textarea',
      './atoms/toggle',
      './atoms/tooltip',
      './lib/cn',
      './molecules/alert-dialog',
      './molecules/article-feature',
      './molecules/attachment-field',
      './molecules/breadcrumb',
      './molecules/button-group',
      './molecules/carousel',
      './molecules/chip-group',
      './molecules/collapsible',
      './molecules/color-swatch-group',
      './molecules/command-palette',
      './molecules/community-card',
      './molecules/detail-header',
      './molecules/dialog',
      './molecules/empty-state',
      './molecules/field',
      './molecules/gauge-group',
      './molecules/language-switcher',
      './molecules/list-item',
      './molecules/menu',
      './molecules/meter-row',
      './molecules/module-card',
      './molecules/nav-list',
      './molecules/notice',
      './molecules/now-card',
      './molecules/page-header',
      './molecules/pagination',
      './molecules/panel',
      './molecules/popover',
      './molecules/project-card',
      './molecules/section-header',
      './molecules/section-panel',
      './molecules/select-tile',
      './molecules/shortcut-recorder',
      './molecules/social-links',
      './molecules/table',
      './molecules/tabs',
      './molecules/terminal-card',
      './molecules/timeline',
      './molecules/tip-card',
      './molecules/toast',
      './organisms/blog-grid',
      './organisms/calendar-grid',
      './organisms/chapter-break',
      './organisms/closing',
      './organisms/footer',
      './organisms/hero',
      './organisms/lab-stage',
      './organisms/live-band',
      './organisms/notes-board',
      './organisms/now-strip',
      './organisms/preview-frame',
      './organisms/section-nav',
      './organisms/sidebar',
      './organisms/tab-bar',
      './organisms/top-bar',
      './organisms/web-section',
      './primitives/aspect-ratio',
      './primitives/divider',
      './primitives/grid',
      './primitives/label',
      './primitives/portal',
      './primitives/pressable',
      './primitives/prose',
      './primitives/skeleton',
      './primitives/slot',
      './primitives/stack',
      './primitives/surface',
      './primitives/text',
      './primitives/visually-hidden',
      './templates/app-shell',
      './templates/section-shell',
      './templates/web-template',
      './types/product-identity'
    ]);
    expect(Object.keys(publicAPI).sort()).toEqual([
      'AlertDialog',
      'AlertDialogAction',
      'AlertDialogCancel',
      'AlertDialogContent',
      'AlertDialogTrigger',
      'AppIcon',
      'AppShell',
      'ArticleFeature',
      'ArticleFeatureCover',
      'AspectRatio',
      'AttachmentField',
      'Avatar',
      'Badge',
      'BlogGrid',
      'BlogGridArchive',
      'BlogGridFeature',
      'BlogGridRow',
      'BlogGridRows',
      'Breadcrumb',
      'Button',
      'ButtonGroup',
      'CalendarGrid',
      'Carousel',
      'ChapterBreak',
      'Checkbox',
      'Chip',
      'ChipGroup',
      'Closing',
      'Cluster',
      'Collapsible',
      'CollapsibleContent',
      'CollapsibleHeader',
      'CollapsibleTrigger',
      'ColorSwatchGroup',
      'CommandPalette',
      'CommunityCard',
      'CommunityCardAction',
      'CommunityCardMark',
      'CommunityCardMarkImage',
      'Countdown',
      'DetailHeader',
      'Dialog',
      'DialogClose',
      'DialogContent',
      'DialogTrigger',
      'Divider',
      'Dropzone',
      'Embed',
      'EmptyState',
      'Field',
      'FieldMessage',
      'Flag',
      'Footer',
      'FooterBrand',
      'FooterLegal',
      'FooterMotto',
      'FooterNavigation',
      'FooterSocial',
      'Gauge',
      'GaugeGroup',
      'Grid',
      'GridItem',
      'Heading',
      'Hero',
      'Icon',
      'IconButton',
      'Indicator',
      'Input',
      'Kbd',
      'LabStage',
      'Label',
      'LanguageSwitcher',
      'Link',
      'ListItem',
      'ListItemActions',
      'ListItemBody',
      'ListItemContent',
      'ListItemFooter',
      'ListItemLeading',
      'ListItemMedia',
      'ListItemMeta',
      'ListItemTitle',
      'ListItemTrailing',
      'LiveBandField',
      'LiveBandList',
      'LiveBandRow',
      'LiveBandRows',
      'LiveBandStreams',
      'LiveBandVod',
      'Logo',
      'Menu',
      'MeterRow',
      'ModuleCard',
      'NavList',
      'NotesBoard',
      'NotesBoardList',
      'NotesBoardSide',
      'Notice',
      'NowCard',
      'NowCardBody',
      'NowCardDetail',
      'NowCardFooter',
      'NowStrip',
      'PageHeader',
      'Pagination',
      'Panel',
      'PanelBody',
      'PanelFooter',
      'PanelHeader',
      'PhotoFrame',
      'Pixel',
      'Popover',
      'PopoverClose',
      'PopoverContent',
      'PopoverTrigger',
      'Portal',
      'Pressable',
      'PreviewFrame',
      'ProgressBar',
      'ProjectCard',
      'ProjectCardBackdrop',
      'ProjectCardCode',
      'ProjectCardFooter',
      'ProjectCardMark',
      'ProjectCardTags',
      'Prose',
      'PullQuote',
      'RadioGroup',
      'SearchTrigger',
      'SectionHeader',
      'SectionNav',
      'SectionPanel',
      'SectionShell',
      'Select',
      'SelectTile',
      'ShortcutRecorder',
      'Sidebar',
      'Skeleton',
      'Slider',
      'Slot',
      'Slottable',
      'SocialLinks',
      'Spinner',
      'Stack',
      'Stat',
      'StatusDot',
      'StepMeter',
      'Surface',
      'Switch',
      'TabBar',
      'Table',
      'Tabs',
      'TerminalCard',
      'TerminalCardBar',
      'TerminalCardList',
      'Text',
      'Textarea',
      'Timeline',
      'TipCard',
      'ToastProvider',
      'Toggle',
      'Tooltip',
      'TopBar',
      'TopBarBrand',
      'TopBarEnd',
      'TopBarMobileTrigger',
      'TopBarSearchCompact',
      'TopBarSearchFull',
      'TopBarUserMenu',
      'VisuallyHidden',
      'WebSection',
      'WebTemplate',
      'appShellVariants',
      'badgeVariants',
      'calendarGridVariants',
      'chipVariants',
      'cn',
      'dropzoneVariants',
      'footerHeadingVariants',
      'labelVariants',
      'menuVariants',
      'navListVariants',
      'noticeVariants',
      'progressBarVariants',
      'radioGroupVariants',
      'sidebarVariants',
      'sliderVariants',
      'statVariants',
      'statusDotVariants',
      'surfaceVariants',
      'tabBarVariants',
      'tabsVariants',
      'tooltipVariants',
      'useToast'
    ]);
  });

  it('extracts TerminalCard required group naming, part metadata and nested row directives', () => {
    const extracted = parser.parse(source('molecules/terminal-card/TerminalCard.tsx'));
    const card = extracted.find(({ displayName }) => displayName === 'TerminalCard');
    const bar = extracted.find(({ displayName }) => displayName === 'TerminalCardBar');
    const list = extracted.find(({ displayName }) => displayName === 'TerminalCardList');
    expect(card).toBeDefined();
    expect(bar).toBeDefined();
    expect(list).toBeDefined();
    const props = card?.props ?? {};
    expect(props.label).toMatchObject({
      required: true,
      type: { name: 'string' },
      defaultValue: null,
      tags: { control: 'text' }
    });
    expect(props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    const childrenTags = props.children?.tags as Record<string, string> | undefined;
    expect(childrenTags?.controlReason).toMatch(/Non-serializable ReactNode.*Default.*WithShell/);
    expect(props.className).toMatchObject({
      required: false,
      type: { name: 'string' },
      defaultValue: null,
      tags: { control: 'text' }
    });
    expect(bar?.props.shell).toMatchObject({
      required: false,
      type: { name: 'string' },
      defaultValue: null,
      tags: { control: 'text' }
    });
    expect(bar?.props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(bar?.props.className).toMatchObject({
      required: false,
      type: { name: 'string' },
      tags: { control: 'text' }
    });
    expect(list?.props.items).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    const itemsTags = list?.props.items?.tags as Record<string, string> | undefined;
    expect(itemsTags?.controlReason).toMatch(/[\s\S]*Structured row objects[\s\S]*Default[\s\S]*StatusPairs/);
    expect(list?.props.className).toMatchObject({
      required: false,
      type: { name: 'string' },
      tags: { control: 'text' }
    });
    // The named group owns its semantics: protected attributes never become documented rows.
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'role',
      'tabIndex',
      'aria-label',
      'aria-labelledby',
      'aria-pressed',
      'aria-selected',
      'style',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    // Every own declaration carries exactly one supported @control; required rows never invent @default.
    const file = ast(source('molecules/terminal-card/types.ts'));
    const properties = ownProps(file, [
      'TerminalCardProps',
      'TerminalCardBarProps',
      'TerminalCardListProps',
      'TerminalCardRow'
    ]);
    expect(properties).toHaveLength(12);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control'),
        name
      ).toHaveLength(1);
      if (!property.questionToken) {
        expect(
          tags.some((tag) => tag.tagName.text === 'default'),
          `${name} required default`
        ).toBe(false);
      }
      const control = ts.getTextOfJSDocComment(tags.find((tag) => tag.tagName.text === 'control')?.comment);
      if (control === 'false') {
        expect(
          tags.some((tag) => tag.tagName.text === 'controlReason' && ts.getTextOfJSDocComment(tag.comment)),
          name
        ).toBe(true);
      }
    }
    // The row is a data contract, not a component: its fields verify through the AST source,
    // matching the FieldCounter and SocialLinkItem precedent for nested data fields.
    const rowControls: Record<string, string> = { term: 'text', value: 'false', tone: 'select', caret: 'boolean' };
    const rowProperties = ownProps(file, ['TerminalCardRow']);
    expect(rowProperties.map((property) => property.name.getText(file))).toEqual(Object.keys(rowControls));
    for (const property of rowProperties) {
      const name = property.name.getText(file);
      expect(
        ts
          .getJSDocTags(property)
          .filter((tag) => tag.tagName.text === 'control')
          .map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([rowControls[name]]);
    }
    const defaultValue = (name: string) => {
      const property = rowProperties.find((row) => row.name.getText(file) === name);
      if (!property) {
        throw new Error(`Missing TerminalCardRow field ${name}`);
      }
      return ts.getTextOfJSDocComment(ts.getJSDocTags(property).find((tag) => tag.tagName.text === 'default')?.comment);
    };
    expect(defaultValue('tone')).toBe('default');
    expect(defaultValue('caret')).toBe('false');
    expect(defaults(source('molecules/terminal-card/types.ts'), true)).toEqual({ tone: 'default' });
    // Bounded public API: the three components and no private helpers or recipes.
    expect(publicAPI.TerminalCard).toBeDefined();
    expect(publicAPI.TerminalCardBar).toBeDefined();
    expect(publicAPI.TerminalCardList).toBeDefined();
    for (const name of [
      'useTerminalCard',
      'useTerminalCardBar',
      'useTerminalCardList',
      'terminalCardVariants',
      'terminalCardBarVariants',
      'terminalCardShellVariants',
      'terminalCardListVariants',
      'terminalCardTermVariants',
      'terminalCardValueVariants',
      'terminalCardCaretVariants',
      'TerminalCardNativeProps'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    const stories = ast(source('molecules/terminal-card/TerminalCard.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'WithShell',
      'WithoutShell',
      'StatusPairs',
      'WithStatusDot',
      'WithCaret',
      'LongValues',
      'Widths',
      'PulsoAboutColumn',
      'ReducedMotion'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/TerminalCard'/);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });

  it('extracts Toast Provider metadata, imperative API branches and the bounded public API', () => {
    const extracted = parser.parse(source('molecules/toast/Toast.tsx'));
    const provider = extracted.find(({ displayName }) => displayName === 'ToastProvider');
    expect(provider).toBeDefined();
    expect(provider?.props.children?.required).toBe(true);
    for (const [name, value] of Object.entries({
      label: 'Notifications ({hotkey})',
      announcementLabel: 'Notification',
      placement: 'bottom-end',
      defaultDuration: '5000',
      maxVisible: '3',
      pauseOnWindowBlur: 'false'
    })) {
      expect(provider?.props[name]?.defaultValue?.value, name).toBe(value);
    }
    expect(provider?.props.placement?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'top-start',
      'top-end',
      'bottom-start',
      'bottom-end'
    ]);
    const file = ast(source('molecules/toast/types.ts'));
    const properties = ownProps(file, ['ToastProps', 'ToastActionProps', 'ToastProviderProps']);
    expect(properties).toHaveLength(19);
    for (const property of properties) {
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter(({ tagName }) => tagName.text === 'control');
      expect(controls, property.name.getText(file)).toHaveLength(1);
      if (controls[0]?.comment === 'false') {
        expect(tags.find(({ tagName }) => tagName.text === 'controlReason')?.comment).toMatch(/Non-serializable.*see/);
      }
      if (!property.questionToken) {
        expect(tags.some(({ tagName }) => tagName.text === 'default')).toBe(false);
      }
    }
    expect(exportedStoryNames(ast(source('molecules/toast/Toast.stories.tsx')))).toEqual([
      'Default',
      'Tones',
      'WithAction',
      'Persistent',
      'Loading',
      'PromiseLifecycle',
      'Placement',
      'Stack',
      'CustomIcon'
    ]);
    expect(readFileSync(source('molecules/toast/Toast.stories.tsx'), 'utf8')).not.toMatch(/argTypes:|\bplay:/);
  });

  it('extracts SectionPanel own controls, constant defaults and exactly the documented native rows (AC-09)', () => {
    const path = 'molecules/section-panel';
    const doc = parser
      .parse(source(`${path}/SectionPanel.tsx`))
      .find(({ displayName }) => displayName === 'SectionPanel');
    const props = doc?.props ?? {};
    const expected = {
      title: ['text', true, undefined],
      level: ['select', false, '2'],
      eyebrow: ['text', false, undefined],
      variant: ['select', false, 'default'],
      children: ['false', true, undefined]
    } as const;
    const declarations = ownProps(ast(source(`${path}/types.ts`)), ['SectionPanelProps']);
    expect(declarations.map(({ name }) => name.getText()).sort()).toEqual(Object.keys(expected).sort());
    expect(Object.keys(props).sort()).toEqual(
      [...Object.keys(expected), 'id', 'dir', 'lang', 'aria-describedby', 'aria-busy', 'className'].sort()
    );
    for (const declaration of declarations) {
      const name = declaration.name.getText() as keyof typeof expected;
      const [control, required, value] = expected[name];
      const tags = ts.getJSDocTags(declaration);
      const tag = (key: string) =>
        tags.filter(({ tagName }) => tagName.text === key).map(({ comment }) => ts.getTextOfJSDocComment(comment));
      expect(tag('control'), name).toEqual([control]);
      expect(tag('default'), name).toEqual(value ? [value] : []);
      expect(props[name], name).toMatchObject({ required, tags: { control } });
      expect(props[name]?.description, name).toMatch(/\S/);
      expect(props[name]?.defaultValue?.value, name).toBe(value);
      if (name === 'children') {
        expect(tag('controlReason')).toEqual([expect.stringMatching(/ReactNode.*Default and Banded/)]);
        expect(props[name]?.tags).toMatchObject({
          controlReason: expect.stringMatching(/ReactNode.*Default and Banded/)
        });
      }
    }
    const stories = ast(source(`${path}/SectionPanel.stories.tsx`));
    expect(exportedStoryNames(stories)).toEqual(['Default', 'Banded', 'WithEyebrow']);
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play|render)\s*:/);
  });

  it('extracts SectionHeader own controls, defaults, native boundary and documented stories', () => {
    const file = ast(source('molecules/section-header/types.ts'));
    const properties = ownProps(file, ['SectionHeaderProps']);
    const controls: Record<string, string> = {
      title: 'false',
      eyebrow: 'false',
      accent: 'text',
      accentBreak: 'boolean',
      lede: 'false',
      variant: 'select',
      level: 'select',
      titleId: 'text',
      tone: 'select'
    };
    const doc = parser
      .parse(source('molecules/section-header/SectionHeader.tsx'))
      .find((item) => item.displayName === 'SectionHeader');
    expect(properties).toHaveLength(9);
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(ts.getJSDocTags(property).filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      expect(doc?.props[name]?.tags).toMatchObject({ control: controls[name] });
    }
    expect(doc?.props.title?.required).toBe(true);
    for (const name of ['title', 'eyebrow', 'accent', 'lede', 'titleId']) {
      expect(doc?.props[name]?.defaultValue).toBeNull();
    }
    for (const name of ['title', 'eyebrow', 'lede']) {
      expect(doc?.props[name]?.tags).toMatchObject({ controlReason: expect.stringMatching(/Multilingual/) });
      expect(doc?.props[name]?.type.name).not.toBe('string');
    }
    for (const name of ['accent', 'titleId']) {
      expect(doc?.props[name]?.type.name).toBe('string');
    }
    for (const [name, value] of Object.entries({
      accentBreak: 'false',
      variant: 'stack',
      level: '2',
      tone: 'canvas'
    })) {
      expect(doc?.props[name]?.defaultValue).toEqual({ value });
    }
    const choices = (name: string) =>
      doc?.props[name]?.type.value.map(({ value }: { value: string }) => normalize(value));
    expect(choices('variant')).toEqual(['inline', 'stack', 'split']);
    expect(choices('level')).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(choices('tone')).toEqual(['canvas', 'raised']);
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'aria-labelledby', 'className', 'style', 'onClick']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of ['children', 'dangerouslySetInnerHTML', 'ref', 'asChild', 'actions', 'layout']) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const stories = ast(source('molecules/section-header/SectionHeader.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'Stack',
      'Split',
      'Inline',
      'AccentBreak',
      'MissingOptionalParts',
      'HeadingLevels',
      'Raised',
      'RTL',
      'LongContent',
      'Multilingual'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/SectionHeader'/);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
    expect(defaults(source('molecules/section-header/useSectionHeader.ts'), false)).toMatchObject({
      accentBreak: 'false',
      variant: 'stack',
      level: '2',
      tone: 'canvas'
    });
  });

  it('extracts DetailHeader own props, entry fields, defaults, the native boundary and the documented stories (DH-14)', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const file = ast(source('molecules/detail-header/types.ts'));
    const controls: Record<string, string> = {
      title: 'false',
      eyebrow: 'false',
      lede: 'false',
      level: 'select',
      metadata: 'false',
      tags: 'false',
      links: 'false',
      newTabText: 'text',
      messages: 'false'
    };
    const own = ownProps(file, ['DetailHeaderProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual(Object.keys(controls));
    // Sixteen own declarations in all: nine root props and the seven fields of the three entry types.
    const entryTypes: [alias: string, names: string[]][] = [
      ['DetailHeaderMetadataItem', ['label', 'value', 'dateTime']],
      ['DetailHeaderLink', ['label', 'href']],
      ['DetailHeaderMessages', ['tags', 'links']]
    ];
    let declarations = own.length;
    for (const [alias, names] of entryTypes) {
      const fields = ownProps(file, [alias]);
      expect(
        fields.map((property) => property.name.getText(file)),
        alias
      ).toEqual(names);
      for (const field of fields) {
        const tags = ts.getJSDocTags(field);
        expect(
          tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
          `${alias}.${field.name.getText(file)}`
        ).toEqual(['text']);
        expect(
          tags.some(({ tagName }) => tagName.text === 'default'),
          `${alias}.${field.name.getText(file)}`
        ).toBe(false);
      }
      declarations += fields.length;
    }
    expect(declarations).toBe(16);
    const doc = parser
      .parse(source('molecules/detail-header/DetailHeader.tsx'))
      .find(({ displayName }) => displayName === 'DetailHeader');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control'),
        name
      ).toHaveLength(1);
      expect((props[name]?.tags as Record<string, string> | undefined)?.control, name).toBe(controls[name]);
      // @default belongs to the two constants only; the required title never carries one.
      expect(
        tags.some(({ tagName }) => tagName.text === 'default'),
        name
      ).toBe(name === 'level' || name === 'newTabText');
    }
    expect(props.title?.required).toBe(true);
    expect(props.title?.type.name).not.toBe('string');
    expect(props.title?.defaultValue).toBeNull();
    for (const name of ['title', 'eyebrow', 'lede', 'metadata', 'tags', 'links', 'messages']) {
      const reason = (props[name]?.tags as Record<string, string> | undefined)?.controlReason;
      expect(reason, name).toEqual(expect.stringMatching(/\bsee [A-Z]/));
      if (name !== 'title') {
        expect(props[name]?.required, name).toBe(false);
      }
    }
    for (const name of ['title', 'eyebrow', 'lede']) {
      expect((props[name]?.tags as Record<string, string>).controlReason, name).toMatch(/Default and Localized/);
    }
    for (const name of ['metadata', 'tags', 'links', 'messages']) {
      expect(props[name]?.defaultValue, name).toBeNull();
    }
    expect(props.level).toMatchObject({ required: false, defaultValue: { value: '1' }, tags: { control: 'select' } });
    expect(props.level?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    expect(props.newTabText).toMatchObject({
      required: false,
      type: { name: 'string' },
      defaultValue: { value: '(opens in a new tab)' },
      tags: { control: 'text' }
    });
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'onClick']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'style',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'variant',
      'tone',
      'accent',
      'titleId'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    // The own title is the heading text, not the native title attribute.
    expect(props.title?.description).toMatch(/page title/);
    const stories = ast(source('molecules/detail-header/DetailHeader.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'Event',
      'Project',
      'Note',
      'TitleOnly',
      'Levels',
      'Localized',
      'LongContent'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/DetailHeader'/);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
    expect(defaults(source('molecules/detail-header/useDetailHeader.ts'), false)).toEqual({
      level: '1',
      newTabText: '(opens in a new tab)'
    });
    // The component and its types are public; the hook, the eight recipes and the native-props alias stay internal.
    expect(publicAPI.DetailHeader).toBeDefined();
    for (const name of [
      'useDetailHeader',
      'detailHeaderVariants',
      'detailHeaderMetaVariants',
      'detailHeaderMetaEntryVariants',
      'detailHeaderTermVariants',
      'detailHeaderValueVariants',
      'detailHeaderTagsVariants',
      'detailHeaderLinksVariants',
      'detailHeaderLinkItemVariants',
      'DetailHeaderNativeProps'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('molecules/detail-header/index.ts'), 'utf8')).not.toMatch(/Variants|useDetailHeader/);
  });

  it('extracts Notice required lead, native role, constant defaults and every own directive', () => {
    const doc = parser.parse(source('molecules/notice/Notice.tsx')).find(({ displayName }) => displayName === 'Notice');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    expect(props.summary).toMatchObject({ required: true, type: { name: 'string' }, defaultValue: null });
    expect(props.tone).toMatchObject({ defaultValue: { value: 'neutral' }, tags: { control: 'select' } });
    expect(props.size).toMatchObject({ defaultValue: { value: 'md' }, tags: { control: 'select' } });
    expect(props.tone?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'neutral',
      'info',
      'success',
      'warning',
      'danger'
    ]);
    expect(props.role?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'alert',
      'status'
    ]);
    expect(props.role?.defaultValue).toBeNull();
    const file = ast(source('molecules/notice/types.ts'));
    const own = ownProps(file, ['NoticeProps']);
    expect(own).toHaveLength(7);
    for (const property of own) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(tags.filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      const metadata = props[name]?.tags as Record<string, string> | undefined;
      expect(metadata?.control).toBe(
        ['icon', 'actions', 'children'].includes(name) ? 'false' : name === 'summary' ? 'text' : 'select'
      );
      if (['icon', 'actions', 'children'].includes(name)) {
        expect(metadata?.controlReason).toMatch(/ReactNode.*serializable/);
        expect(props[name]?.defaultValue).toBeNull();
      }
    }
    for (const name of ['id', 'title', 'role', 'aria-describedby', 'className', 'style']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of ['ref', 'asChild', 'onDismiss', 'noticeVariants']) {
      expect(props[name], name).toBeUndefined();
    }
    expect(exportedStoryNames(ast(source('molecules/notice/Notice.stories.tsx')))).toEqual([
      'Default',
      'Tones',
      'Small',
      'WithActions',
      'CustomIcon',
      'MountedStatusUpdates',
      'InitialStatus',
      'InsertedAlert'
    ]);
  });

  it('extracts Button own metadata, real defaults and permitted native action props', () => {
    const doc = parser.parse(source('atoms/button/Button.tsx')).find(({ displayName }) => displayName === 'Button');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    expect(props.children?.required).toBe(true);
    const controls: Record<string, string> = {
      children: 'false',
      variant: 'select',
      size: 'select',
      icon: 'false',
      iconPosition: 'select',
      loading: 'boolean',
      asChild: 'boolean',
      labelWrap: 'boolean'
    };
    const file = ast(source('atoms/button/types.ts'));
    const own = ownProps(file, ['ButtonProps']);
    expect(own).toHaveLength(8);
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      expect(ts.getJSDocTags(declaration).filter(({ tagName }) => tagName.text === 'control')).toHaveLength(1);
      expect(props[name]?.tags).toMatchObject({ control: controls[name] });
      if (controls[name] === 'false') {
        expect(props[name]?.tags).toMatchObject({ controlReason: expect.stringMatching(/ReactNode/) });
      }
    }
    for (const [name, value] of Object.entries({
      variant: 'primary',
      size: 'md',
      iconPosition: 'end',
      loading: 'false',
      asChild: 'false',
      labelWrap: 'false'
    })) {
      expect(normalize(props[name]?.defaultValue?.value)).toBe(value);
    }
    expect(props.children?.defaultValue).toBeNull();
    expect(props.icon?.defaultValue).toBeNull();
    expect(props.variant?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      'primary',
      'secondary',
      'neutral',
      'dark'
    ]);
    expect(props.size?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'lg',
      'md',
      'sm'
    ]);
    for (const name of ['type', 'disabled', 'onClick', 'className']) {
      expect(props[name]).toBeDefined();
    }
    expect(props.href).toBeUndefined();
  });

  beforeAll(() => {
    expect(config.typescript?.reactDocgen).toBe('react-docgen-typescript');
    docs = parser.parse([
      source('atoms/checkbox/Checkbox.tsx'),
      source('atoms/gauge/Gauge.tsx'),
      source('atoms/icon-button/IconButton.tsx'),
      source('primitives/aspect-ratio/AspectRatio.tsx'),
      source('primitives/stack/Stack.tsx'),
      source('primitives/stack/Cluster.tsx'),
      source('primitives/text/Text.tsx'),
      source('primitives/text/Heading.tsx'),
      source('primitives/surface/Surface.tsx'),
      source('primitives/pressable/Pressable.tsx')
    ]);
  });

  it('extracts Pressable naming, radius and Slot metadata from the public declarations (#741)', () => {
    const path = 'primitives/pressable';
    const props = docs.find(({ displayName }) => displayName === 'Pressable')?.props ?? {};
    expect(publicAPI.Pressable).toBeDefined();
    expect(props.label).toMatchObject({ required: true, defaultValue: null, tags: { control: 'text' } });
    // Docgen concatenates the identical tags from the two branches; the enhancer reconciles them.
    expect(props.asChild).toMatchObject({
      required: false,
      type: { name: 'boolean' },
      tags: { control: 'boolean\nboolean' }
    });
    expect(normalize(props.asChild?.defaultValue?.value)).toBe('false');
    expect(props.radius).toMatchObject({ required: false, type: { name: 'enum' }, tags: { control: 'select' } });
    expect(normalize(props.radius?.defaultValue?.value)).toBe('md');
    expect(props.radius?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual(['md', 'full']);
    expect(props.children).toMatchObject({
      required: false,
      defaultValue: null,
      tags: { control: 'false\nfalse', controlReason: expect.stringMatching(/Non-serializable React/) }
    });
    expect(props.shape).toBeUndefined();
    expect(exportedStoryNames(ast(source(`${path}/Pressable.stories.tsx`)))).toEqual([
      'Default',
      'Disabled',
      'AsChildLink',
      'CompactOrb',
      'RoundedTile'
    ]);
  });

  it('documents every own IconButton prop and extracts required hidden naming without fake defaults', () => {
    const file = ast(source('atoms/icon-button/types.ts'));
    const properties = ownProps(file, ['IconButtonProps']);
    const expected: Record<string, string> = {
      label: 'text',
      icon: 'false',
      variant: 'select',
      size: 'select',
      asChild: 'boolean',
      children: 'false'
    };
    expect(properties).toHaveLength(6);
    const doc = docs.find((item) => item.displayName === 'IconButton');
    expect(doc).toBeDefined();
    for (const prop of properties) {
      const name = prop.name.getText(file);
      const tags = ts.getJSDocTags(prop);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([expected[name]]);
      expect(doc?.props[name]?.tags, name).toMatchObject({ control: expected[name] });
      if (expected[name] === 'false') {
        expect(doc?.props[name]?.tags, name).toMatchObject({
          controlReason: expect.stringMatching(/ReactElement.*(?:Variants|AsChildLink)/)
        });
      }
      expect(doc?.props[name]?.required, name).toBe(!prop.questionToken);
    }
    for (const prop of ['label', 'icon', 'children']) {
      expect(doc?.props[prop]?.defaultValue, prop).toBeNull();
    }
    for (const [prop, value] of Object.entries({ variant: 'ghost', size: 'md', asChild: 'false' })) {
      expect(normalize(doc?.props[prop]?.defaultValue?.value)).toBe(value);
    }
    expect(doc?.props['aria-label']).toBeUndefined();
    for (const prop of ['disabled', 'type', 'onClick', 'id', 'name', 'value', 'className']) {
      expect(doc?.props[prop], prop).toBeDefined();
    }
    const stories = ast(source('atoms/icon-button/IconButton.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'Variants',
      'Sizes',
      'AdjacentTargets',
      'CompactListItem',
      'Disabled',
      'States',
      'AsChildLink',
      'PulsoOutline',
      'RawSvg'
    ]);
    expect(readFileSync(source('atoms/icon-button/IconButton.stories.tsx'), 'utf8')).not.toMatch(/argTypes:|\bplay:/);
    const barrel = readFileSync(source('atoms/icon-button/index.ts'), 'utf8');
    expect(barrel).not.toMatch(/iconButtonVariants|iconButtonIconVariants|useIconButton/);
  });

  it('documents every Checkbox declaration and real mixed state metadata without invented defaults', () => {
    const file = ast(source('atoms/checkbox/types.ts'));
    const controls: Record<string, string> = {
      checked: 'false',
      defaultChecked: 'false',
      onCheckedChange: 'false',
      disabled: 'boolean',
      required: 'boolean',
      name: 'text',
      value: 'text'
    };
    const properties = ownProps(file, ['CheckboxProps']);
    expect(properties).toHaveLength(7);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(tags.find((tag) => tag.tagName.text === 'controlReason')?.comment).toMatch(/stories|story/);
      }
    }
    const doc = docs.find((item) => item.displayName === 'Checkbox');
    expect(doc).toBeDefined();
    for (const name of Object.keys(controls)) {
      expect(doc?.props[name]).toMatchObject({ required: false, tags: { control: controls[name] } });
    }
    expect(doc?.props.checked?.type.name).toMatch(/CheckboxCheckedState/);
    expect(doc?.props.checked?.defaultValue).toBeNull();
    expect(doc?.props.name?.defaultValue).toBeNull();
    const actualDefaults = defaults(source('atoms/checkbox/useCheckbox.ts'), false);
    for (const [name, value] of Object.entries({
      defaultChecked: 'false',
      disabled: 'false',
      required: 'false',
      value: 'on'
    })) {
      expect(actualDefaults[name], name).toBe(value);
      expect(normalize(doc?.props[name]?.defaultValue?.value), name).toBe(value);
    }
    const storyFile = ast(source('atoms/checkbox/Checkbox.stories.tsx'));
    expect(exportedStoryNames(storyFile)).toEqual([
      'Default',
      'Controlled',
      'Indeterminate',
      'Disabled',
      'States',
      'WithLabel'
    ]);
    expect(readFileSync(source('atoms/checkbox/Checkbox.stories.tsx'), 'utf8')).not.toMatch(/argTypes\s*:|\bplay\s*:/);
    expect(doc?.props.children).toBeUndefined();
    expect(doc?.props.asChild).toBeUndefined();
  });

  it('extracts every Badge own prop, defaults, native attributes and finite choices from the real source', () => {
    const file = ast(source('atoms/badge/types.ts'));
    const properties = ownProps(file, ['BadgeProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['children', 'tone', 'variant', 'icon']);
    const controls: Record<string, string> = { children: 'false', tone: 'select', variant: 'select', icon: 'false' };
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(
          tags.some(
            (tag) =>
              tag.tagName.text === 'controlReason' &&
              /ReactNode.*(?:WithIcon|Default)/.test(ts.getTextOfJSDocComment(tag.comment) ?? '')
          )
        ).toBe(true);
      }
    }
    const doc = parser.parse(source('atoms/badge/Badge.tsx')).find((item) => item.displayName === 'Badge');
    expect(doc).toBeDefined();
    expect(doc?.props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(doc?.props.icon).toMatchObject({ required: false, defaultValue: null, tags: { control: 'false' } });
    for (const [name, values] of [
      ['tone', ['neutral', 'info', 'success', 'warning', 'danger', 'brand']],
      ['variant', ['soft', 'solid']]
    ] as const) {
      expect(doc?.props[name]?.type.value.map((item: { value: string }) => normalize(item.value))).toEqual(values);
      expect(doc?.props[name]).toMatchObject({
        required: false,
        defaultValue: { value: values[0] },
        tags: { control: 'select' }
      });
      expect(defaults(source('atoms/badge/types.ts'), true)[name]).toBe(values[0]);
      expect(defaults(source('atoms/badge/useBadge.ts'), false)[name]).toBe(values[0]);
    }
    for (const name of ['id', 'title', 'aria-describedby', 'className']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    expect(doc?.props.ref).toBeUndefined();
    expect(doc?.props.asChild).toBeUndefined();
    expect(exportedStoryNames(ast(source('atoms/badge/Badge.stories.tsx')))).toEqual([
      'Default',
      'Tones',
      'Solid',
      'PulsoNowTag',
      'WithIcon'
    ]);
  });

  it('extracts Countdown owned metadata, real defaults and protected timer boundaries', () => {
    const file = ast(source('atoms/countdown/types.ts'));
    const properties = ownProps(file, ['CountdownProps']);
    const expected: Record<string, string> = {
      deadline: 'number',
      deadlineText: 'text',
      label: 'text',
      units: 'false',
      size: 'select',
      tone: 'select',
      onExpire: 'false',
      initializingText: 'text',
      expiredText: 'text',
      unavailableText: 'text',
      actions: 'false'
    };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    for (const property of properties) {
      const name = property.name.getText(file);
      const controls = ts.getJSDocTags(property).filter((tag) => tag.tagName.text === 'control');
      expect(controls, name).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment), name).toBe(expected[name]);
      expect(Boolean(property.questionToken), `${name} optionality`).toBe(!['deadline', 'deadlineText'].includes(name));
    }
    const doc = parser.parse(source('atoms/countdown/Countdown.tsx')).find((item) => item.displayName === 'Countdown');
    for (const prop of ['deadline', 'deadlineText']) {
      expect(doc?.props[prop], prop).toMatchObject({ required: true, defaultValue: null });
    }
    expect(doc?.props.units?.tags).toMatchObject({ controlReason: expect.stringMatching(/four-string.*Localized/) });
    expect(doc?.props.onExpire?.tags).toMatchObject({
      controlReason: expect.stringMatching(/Callback.*WithExpiration/)
    });
    expect(doc?.props.actions).toMatchObject({
      required: false,
      defaultValue: null,
      type: { name: expect.stringContaining('ReactElement') },
      tags: { control: 'false', controlReason: expect.stringMatching(/Non-serializable.*WithFooterAction/) }
    });
    for (const prop of ['units', 'onExpire']) {
      expect(doc?.props[prop]?.defaultValue, prop).toBeNull();
    }
    for (const [prop, value] of Object.entries({
      label: 'Next event in',
      size: 'md',
      tone: 'inherit',
      initializingText: 'Calculating time remaining',
      expiredText: 'Time reached',
      unavailableText: 'Time unavailable'
    })) {
      expect(doc?.props[prop], prop).toMatchObject({ required: false, defaultValue: { value } });
    }
    for (const name of ['id', 'title', 'dir', 'lang', 'className', 'aria-describedby']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-live',
      'tabIndex',
      'ref',
      'asChild'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const stories = ast(source('atoms/countdown/Countdown.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'Sizes',
      'Tones',
      'Expired',
      'InvalidDeadline',
      'Localized',
      'LongDuration',
      'DeadlineChanges',
      'WithExpiration',
      'WithFooterAction'
    ]);
    expect(stories.getText()).toContain("title: 'Atoms/Countdown'");
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });

  it('extracts Dropzone owned metadata and preserves native button boundaries', () => {
    const file = ast(source('atoms/dropzone/types.ts'));
    const properties = ownProps(file, ['DropzoneProps']);
    const expected: Record<string, string> = {
      onFiles: 'false',
      label: 'text',
      dropLabel: 'text',
      accept: 'text',
      multiple: 'boolean',
      variant: 'select'
    };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    for (const property of properties) {
      const controls = ts.getJSDocTags(property).filter((tag) => tag.tagName.text === 'control');
      expect(controls).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(expected[property.name.getText(file)]);
    }
    const doc = parser.parse(source('atoms/dropzone/Dropzone.tsx')).find((item) => item.displayName === 'Dropzone');
    expect(doc?.props.onFiles).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(doc?.props.onFiles?.tags).toMatchObject({
      controlReason: expect.stringMatching(/File objects.*Default and MultipleFiles/)
    });
    for (const [prop, value] of Object.entries({
      label: 'Drag, paste or upload',
      dropLabel: 'Drop here',
      multiple: 'false',
      variant: 'default'
    })) {
      expect(doc?.props[prop]).toMatchObject({ required: false, defaultValue: { value } });
    }
    expect(doc?.props.accept?.defaultValue).toBeNull();
    for (const name of ['id', 'disabled', 'title', 'onClick', 'className', 'aria-describedby']) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'type',
      'ref',
      'asChild',
      'over',
      'onDrop',
      'onPaste',
      'onDragEnter',
      'onDragOver',
      'onDragLeave'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const stories = ast(source('atoms/dropzone/Dropzone.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'Inline',
      'Disabled',
      'MultipleFiles',
      'DragOver',
      'ConsumerLayout'
    ]);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });

  it('extracts SearchTrigger owned metadata and keeps the native button boundary', () => {
    const file = ast(source('atoms/search-trigger/types.ts'));
    const properties = ownProps(file, ['SearchTriggerProps']);
    const expected: Record<string, string> = { label: 'text', shortcut: 'text', compact: 'boolean' };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    for (const property of properties) {
      const controls = ts.getJSDocTags(property).filter((tag) => tag.tagName.text === 'control');
      expect(controls).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(expected[property.name.getText(file)]);
    }
    const doc = parser
      .parse(source('atoms/search-trigger/SearchTrigger.tsx'))
      .find((item) => item.displayName === 'SearchTrigger');
    expect(doc?.props.label).toMatchObject({ required: false, defaultValue: { value: 'Search…' } });
    expect(doc?.props.compact).toMatchObject({ required: false, defaultValue: { value: 'false' } });
    expect(doc?.props.shortcut).toMatchObject({ required: false, defaultValue: null });
    for (const name of [
      'id',
      'disabled',
      'onClick',
      'className',
      'aria-describedby',
      'aria-keyshortcuts',
      'aria-haspopup',
      'aria-expanded',
      'aria-controls'
    ]) {
      expect(doc?.props[name], name).toBeDefined();
    }
    for (const name of [
      'children',
      'type',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-pressed',
      'asChild',
      'onOpen'
    ]) {
      expect(doc?.props[name], name).toBeUndefined();
    }
    const stories = ast(source('atoms/search-trigger/SearchTrigger.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'MacHint',
      'WindowsHint',
      'Compact',
      'PulsoTopBar',
      'CustomLabel',
      'Disabled',
      'FullWidth',
      'Activation'
    ]);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
    expect(stories.getText()).toMatch(/title: 'Atoms\/SearchTrigger'/);
  });

  it('annotates each own VisuallyHidden prop without fabricating a content default', () => {
    const file = ast(source('primitives/visually-hidden/types.ts'));
    const properties: ts.PropertySignature[] = [];
    const visit = (node: ts.Node) => {
      if (ts.isPropertySignature(node)) {
        properties.push(node);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    expect(properties.map((prop) => prop.name.getText(file))).toEqual(['children', 'asChild']);
    for (const prop of properties) {
      const tags = ts.getJSDocTags(prop);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(
        prop.name.getText(file) === 'children' ? 'false' : 'boolean'
      );
      if (!prop.questionToken) {
        expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(false);
      }
    }
  });

  it('extracts VisuallyHidden required content, composition metadata and native attributes', () => {
    const doc = parser
      .parse(source('primitives/visually-hidden/VisuallyHidden.tsx'))
      .find((item) => item.displayName === 'VisuallyHidden');
    expect(doc).toBeDefined();
    expect(doc?.props.children).toMatchObject({ required: true, tags: { control: 'false' }, defaultValue: null });
    expect(doc?.props.children?.tags).toMatchObject({
      controlReason: expect.stringMatching(/ReactNode.*Default and AsChild/)
    });
    expect(doc?.props.asChild).toMatchObject({
      required: false,
      tags: { control: 'boolean' },
      defaultValue: { value: 'false' }
    });
    for (const prop of ['id', 'title', 'className', 'style', 'aria-describedby', 'lang']) {
      expect(doc?.props[prop], prop).toBeDefined();
    }
  });

  it('keeps explicit parser options aligned with Vite and extracts clean descriptions plus separate tags', () => {
    const options = config.typescript?.reactDocgenTypescriptOptions;
    expect(options?.shouldIncludePropTagMap).toBe(true);
    expect(options?.savePropValueAsString).toBe(true);
    for (const doc of docs) {
      for (const prop of Object.values(doc.props)) {
        expect(prop.description).not.toMatch(/@control(?:Reason)?/);
      }
      if (doc.displayName === 'Gauge') {
        expect(doc.props.label?.tags).toMatchObject({ control: 'text' });
      }
    }
    const props = docs.find((doc) => doc.displayName === 'Gauge')?.props;
    expect(props?.state?.tags).toMatchObject({ control: 'select\nselect' });
    expect(props?.stateText?.tags).toMatchObject({ control: 'text\ntext' });
    expect(props?.label?.defaultValue).toBeNull();
    expect(props?.value?.defaultValue).toBeNull();
  });

  it('extracts Gauge measurement, conditional cues, numeric sizes and passive native props', () => {
    const doc = docs.find((item) => item.displayName === 'Gauge');
    expect(doc, 'Gauge must be discovered from its real component and public props alias').toBeDefined();
    if (!doc) {
      throw new Error('Missing docgen for Gauge');
    }
    const props = doc.props;
    expect(props.label?.required).toBe(true);
    expect(props.value?.required).toBe(true);
    const bindings = defaults(source('atoms/gauge/useGauge.ts'), false);
    const variants = defaults(source('atoms/gauge/types.ts'), true);
    for (const [prop, value] of [
      ['size', 'md'],
      ['state', 'normal'],
      ['unavailableText', 'Data unavailable']
    ] as const) {
      expect(bindings[prop]).toBe(value);
      expect(normalize(props[prop]?.defaultValue?.value)).toBe(value);
    }
    expect(variants.size).toBe('md');
    for (const prop of ['center', 'stateText', 'valueText']) {
      expect(props[prop]?.defaultValue, `Gauge.${prop} has no constant default`).toBeNull();
      expect(props[prop]?.tags).not.toHaveProperty('default');
    }
    expect(props.center?.description).toMatch(/No center content when omitted/);
    expect(props.stateText?.description).toMatch(/Omitted when not supplied/);
    expect(props.valueText?.description).toMatch(/When omitted.*normalized decimal "X \/ 100"/);
    expect(props.valueText?.description).toMatch(/Non-finite values.*no aria-valuetext/);
    // Mixed numeric unions retain the alias in docgen; verify its real AST literals too.
    expect(props.size?.type.name).toBe('number | GaugeSize');
    const file = ast(source('atoms/gauge/types.ts'));
    const size = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'GaugeSize');
    expect(size && ts.isTypeAliasDeclaration(size) && size.type.getText(file)).toBe("'sm' | 'md' | 'lg'");
    expect(props.state?.type.value?.map((item: { value: string }) => normalize(item.value))).toEqual([
      'normal',
      'warning',
      'critical',
      'muted'
    ]);
    expect(props.stateText?.required).toBe(false);
    expect(props.stateText?.description).toMatch(/Required non-empty visible description/);
    expect(props.state?.description).toMatch(/non-normal condition; requires stateText/);
    for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
      expect.soft(props[prop]?.type.name, `Gauge native ${prop} must remain available in autodocs`).toBe('string');
    }
    expect.soft(props.style?.type.name).toBe('CSSProperties');
    for (const prop of ['ref', 'asChild', 'onClick', 'onChange', 'role', 'tabIndex', 'onMouseEnter']) {
      expect(props[prop]).toBeUndefined();
    }
  });

  it('documents controls on every Gauge own prop, including both discriminated-union branches', () => {
    const file = ast(source('atoms/gauge/types.ts'));
    expect(gaugeOwnProps(file).map((property) => property.name.getText(file))).toEqual([
      'state',
      'stateText',
      'state',
      'stateText',
      'label',
      'value',
      'valueText',
      'center',
      'size',
      'unavailableText'
    ]);
    expect(gaugeControlIssues(file)).toEqual([]);
  });

  it.each([
    ['state', 0, 'control'],
    ['state', 1, 'control'],
    ['center', 0, 'controlReason'],
    ['size', 0, 'controlReason'],
    ['value', 0, 'invalidControl']
  ] as const)('rejects missing or invalid Gauge annotations: %s occurrence %i (%s)', (name, occurrence, mutation) => {
    // Reparse a targeted mutation in memory; never rewrite the real types or use a source snapshot.
    const file = ast(source('atoms/gauge/types.ts'));
    const property = gaugeOwnProps(file).filter((node) => node.name.getText(file) === name)[occurrence];
    if (!property) {
      throw new Error('Missing property to mutate');
    }
    const tagName = mutation === 'invalidControl' ? 'control' : mutation;
    const tag = ts.getJSDocTags(property).find((node) => node.tagName.text === tagName);
    expect(tag, 'mutation must target an existing annotation').toBeDefined();
    if (!tag) {
      throw new Error('Missing annotation to mutate');
    }
    const replacement = mutation === 'invalidControl' ? '@control object\n * ' : '';
    const mutated = ts.createSourceFile(
      file.fileName,
      file.text.slice(0, tag.getStart(file)) + replacement + file.text.slice(tag.end),
      ts.ScriptTarget.Latest,
      true
    );
    expect(gaugeControlIssues(mutated).some((issue) => issue.startsWith(`${name}:`))).toBe(true);
  });

  it.each([
    ['Gauge', 'atoms/gauge', 'label', 0],
    ['Gauge', 'atoms/gauge', 'stateText', 0],
    ['Gauge', 'atoms/gauge', 'stateText', 1]
  ] as const)('rejects obsolete string annotation on %s.%s.%s occurrence %i', (name, directory, prop, occurrence) => {
    const file = ast(source(`${directory}/types.ts`));
    const properties = gaugeOwnProps(file);
    const property = properties.filter((node) => node.name.getText(file) === prop)[occurrence];
    if (!property) {
      throw new Error(`Missing property ${name}.${prop}`);
    }
    const tag = ts.getJSDocTags(property).find((node) => node.tagName.text === 'control');
    if (!tag) {
      throw new Error(`Missing annotation to mutate: ${name}.${prop}`);
    }
    const mutated = ts.createSourceFile(
      file.fileName,
      `${file.text.slice(0, tag.getStart(file))}@control string\n * ${file.text.slice(tag.end)}`,
      ts.ScriptTarget.Latest,
      true
    );
    const issues = gaugeControlIssues(mutated);
    expect(issues).toContain(`${prop}: expected @control text, received string`);
  });

  it.each([
    ['center', 'CenterContent'],
    ['size', 'Sizes']
  ])('rejects a missing dedicated story for Gauge.%s', (prop, story) => {
    const stories = exportedStoryNames(ast(source('atoms/gauge/Gauge.stories.tsx')));
    expect(stories).toContain(story);
    expect(
      gaugeControlIssues(
        ast(source('atoms/gauge/types.ts')),
        stories.filter((name) => name !== story)
      )
    ).toContain(`${prop}: @control false requires its concrete type limitation and dedicated story in @controlReason`);
  });

  it.each(['label', 'value'])('rejects an invented required Gauge.%s default', (prop) => {
    const file = ast(source('atoms/gauge/types.ts'));
    const property = gaugeOwnProps(file).find((node) => node.name.getText(file) === prop);
    const tag = property && ts.getJSDocTags(property).find((node) => node.tagName.text === 'control');
    if (!tag) {
      throw new Error(`Missing annotation to mutate: Gauge.${prop}`);
    }
    const mutated = ts.createSourceFile(
      file.fileName,
      `${file.text.slice(0, tag.getStart(file))}@default invented\n     * ${file.text.slice(tag.getStart(file))}`,
      ts.ScriptTarget.Latest,
      true
    );
    expect(gaugeControlIssues(mutated)).toContain(`${prop}: required declarations must not invent @default`);
  });

  it('extracts the real AspectRatio ratio contract and passive native props', () => {
    const doc = docs.find((item) => item.displayName === 'AspectRatio');
    expect(doc, 'AspectRatio must be discovered from its real component and public props alias').toBeDefined();
    if (!doc) {
      throw new Error('Missing docgen for AspectRatio');
    }
    const props = doc.props;
    expect(props.ratio?.required).toBe(false);
    expect(props.ratio?.type.name).toBe('number');
    expect(normalize(props.ratio?.defaultValue?.value)).toBe('1');
    expect(props.ratio?.tags).toMatchObject({ control: 'number' });
    expect(props.ratio?.description).toMatch(/Non-positive, non-finite or unrepresentable/);
    expect(props.ratio?.description).toMatch(/fall back to a square/);
    for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
      expect
        .soft(props[prop]?.type.name, `AspectRatio native ${prop} must remain available in autodocs`)
        .toBe('string');
    }
    expect.soft(props.style?.type.name).toBe('CSSProperties');
    for (const prop of ['ref', 'asChild']) {
      expect(props[prop]).toBeUndefined();
    }
  });

  it('extracts the real Stack and Cluster layout contracts with separate alignment defaults', () => {
    for (const [name, alignmentDefault] of [
      ['Stack', 'stretch'],
      ['Cluster', 'center']
    ] as const) {
      const doc = docs.find((item) => item.displayName === name);
      expect(doc, `${name} must be discovered from its real component`).toBeDefined();
      if (!doc) {
        throw new Error(`Missing docgen for ${name}`);
      }
      const props = doc.props;
      expect(normalize(props.gap?.defaultValue?.value)).toBe('4');
      expect(props.gap?.type.name).toBe('enum');
      const gapValues = (props.gap?.type.value ?? []).map((item: { value: string }) => Number(normalize(item.value)));
      expect(gapValues.sort((first: number, second: number) => first - second)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24
      ]);
      expect(props.gap?.tags).toMatchObject({ control: 'select' });
      expect(normalize(props.alignItems?.defaultValue?.value)).toBe(alignmentDefault);
      expect(props.alignItems?.tags).toMatchObject({ control: 'select' });
      expect(normalize(props.justifyContent?.defaultValue?.value)).toBe('start');
      expect(props.justifyContent?.tags).toMatchObject({ control: 'select' });
      expect(normalize(props.asChild?.defaultValue?.value)).toBe('false');
      expect(props.asChild?.tags).toMatchObject({ control: 'boolean' });
      for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
        expect.soft(props[prop]?.type.name, `${name} native ${prop} must remain available in autodocs`).toBe('string');
      }
      expect.soft(props.style?.type.name).toBe('CSSProperties');
      // The propFilter omits the children row, as in the other primitives.
    }
  });

  it('extracts the real Text and Heading typography contracts with their own defaults', () => {
    for (const [name, variants, variantDefault, extra] of [
      [
        'Text',
        ['body', 'body-large', 'display', 'eyebrow', 'hero', 'inverse', 'lede', 'section', 'show'],
        'eyebrow',
        'asChild'
      ],
      ['Heading', ['compact', 'display', 'hero', 'inverse', 'section', 'show'], 'section', 'level']
    ] as const) {
      const doc = docs.find((item) => item.displayName === name);
      if (!doc) {
        throw new Error(`Missing docgen for ${name}`);
      }
      const props = doc.props;
      const values = (prop: string) =>
        (props[prop]?.type.value ?? []).map((item: { value: string }) => normalize(item.value)).sort();
      expect(props.variant?.type.name).toBe('enum');
      expect(values('variant')).toEqual(variants);
      expect(normalize(props.variant?.defaultValue?.value)).toBe(variantDefault);
      expect(values('tone')).toEqual(name === 'Text' ? ['canvas', 'flood', 'raised'] : ['canvas', 'raised']);
      if (name === 'Text') {
        expect(props.tone?.defaultValue).toBeNull();
        expect(props.tone?.description).toMatch(/eyebrow.*solid flood/);
      } else {
        expect(normalize(props.tone?.defaultValue?.value)).toBe('canvas');
      }
      expect(props.accent?.type.name).toBe('string');
      expect(props.accent?.defaultValue, `${name}.accent absence is described, not a fixed default`).toBeNull();
      expect(props.accent?.description).toMatch(/whitespace-only text renders no\s+accent/);
      expect(normalize(props.accentBreak?.defaultValue?.value)).toBe('true');
      expect(props.children?.required, `${name}.children must stay required`).toBe(true);
      expect(props.children?.defaultValue).toBeNull();
      expect(props.children?.tags).toMatchObject({ control: 'false' });
      expect(props[extra], `${name}.${extra}`).toBeDefined();
      for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
        expect.soft(props[prop]?.type.name, `${name} native ${prop} must remain in autodocs`).toBe('string');
      }
      for (const prop of ['role', 'dangerouslySetInnerHTML', 'aria-level', 'ref', 'tabIndex']) {
        expect(props[prop], `${name} must not document ${prop}`).toBeUndefined();
      }
    }
    const heading = docs.find((item) => item.displayName === 'Heading')?.props;
    expect(heading?.asChild).toBeUndefined();
    expect(heading?.truncate).toBeUndefined();
    expect((heading?.level?.type.value ?? []).map((item: { value: string }) => item.value)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    expect(normalize(heading?.level?.defaultValue?.value)).toBe('2');
    expect(heading?.foreground).toMatchObject({
      required: false,
      tags: { control: expect.stringMatching(/^select(?:\nselect)*$/) }
    });
    expect(normalize(heading?.foreground?.defaultValue?.value)).toBe('inherit');
    expect(
      (heading?.foreground?.type.value ?? []).map((item: { value: string }) => normalize(item.value)).sort()
    ).toEqual(['danger', 'default', 'inherit', 'muted', 'on-flood', 'secondary', 'warning']);
    const text = docs.find((item) => item.displayName === 'Text')?.props;
    expect(text?.level).toBeUndefined();
    expect(text?.truncate).toMatchObject({
      required: false,
      type: { name: 'boolean' },
      defaultValue: { value: 'false' },
      tags: { control: 'boolean' }
    });
    expect(text?.foreground).toMatchObject({
      required: false,
      tags: { control: expect.stringMatching(/^select(?:\nselect)*$/) }
    });
    expect(normalize(text?.foreground?.defaultValue?.value)).toBe('inherit');
    expect((text?.foreground?.type.value ?? []).map((item: { value: string }) => normalize(item.value)).sort()).toEqual(
      ['danger', 'default', 'inherit', 'muted', 'on-flood', 'secondary', 'warning']
    );
  });

  it('annotates every Text and Heading own declaration, including each union branch', () => {
    const file = ast(source('primitives/text/types.ts'));
    const properties = ownProps(file, [
      'TitleAccentProps',
      'TextVisualProps',
      'HeadingVisualProps',
      'TextProps',
      'HeadingProps'
    ]);
    const allowed: Record<string, string> = {
      variant: 'select',
      foreground: 'select',
      tone: 'select',
      accent: 'text',
      accentBreak: 'boolean',
      asChild: 'boolean',
      children: 'false',
      level: 'select',
      truncate: 'boolean'
    };
    // All Text/Heading union branches and shared accent declarations are annotated.
    expect(properties).toHaveLength(34);
    const eyebrowTone = ownProps(file, ['TextVisualProps']).find(
      (property) => property.name.getText(file) === 'tone' && property.type?.getText(file) === "'flood'"
    );
    expect(eyebrowTone?.questionToken).toBeDefined();
    expect(eyebrowTone && ts.getJSDocTags(eyebrowTone).some(({ tagName }) => tagName.text === 'default')).toBe(false);
    const truncation = properties.filter((property) => property.name.getText(file) === 'truncate');
    expect(truncation).toHaveLength(1);
    const declaration = truncation[0];
    if (!declaration) {
      throw new Error('Missing Text.truncate declaration');
    }
    expect(declaration.questionToken).toBeDefined();
    expect(declaration.type?.getText(file)).toBe('boolean');
    expect(ts.getJSDocTags(declaration).find(({ tagName }) => tagName.text === 'default')?.comment).toBe('false');
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim());
      expect(values('control'), `${name} @control`).toEqual([allowed[name]]);
      if (allowed[name] === 'false') {
        expect(values('controlReason')[0], `${name} @controlReason`).toMatch(/ReactNode.*stories/);
      }
      if (!property.questionToken) {
        expect(values('default'), `required ${name} must not invent @default`).toEqual([]);
      }
      expect(ts.getTextOfJSDocComment(ts.getJSDocCommentsAndTags(property)[0]?.comment), name).toBeTruthy();
    }
  });

  it('extracts Prose children, size and tone with their annotations and passive native rows', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser.parse(source('primitives/prose/Prose.tsx')).find(({ displayName }) => displayName === 'Prose');
    expect(doc).toBeDefined();
    const props = doc?.props ?? {};
    expect(props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect((props.children?.tags as Record<string, string> | undefined)?.controlReason).toMatch(
      /ReactNode.*Default and Elements/
    );
    expect(props.size).toMatchObject({ required: false, type: { name: 'enum' }, tags: { control: 'select' } });
    expect(normalize(props.size?.defaultValue?.value)).toBe('md');
    expect((props.size?.type.value ?? []).map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'md',
      'sm'
    ]);
    expect(props.tone).toMatchObject({ required: false, type: { name: 'enum' }, tags: { control: 'select' } });
    expect(normalize(props.tone?.defaultValue?.value)).toBe('canvas');
    expect((props.tone?.type.value ?? []).map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'canvas',
      'raised'
    ]);
    for (const name of ['id', 'title', 'lang', 'dir', 'aria-describedby', 'className', 'style']) {
      expect(props[name], name).toBeDefined();
    }
    for (const name of [
      'role',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML',
      'onClick',
      'ref',
      'asChild'
    ]) {
      expect(props[name], name).toBeUndefined();
    }
    const file = ast(source('primitives/prose/types.ts'));
    const own = ownProps(file, ['ProseProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual(['children', 'size', 'tone']);
    const controls: Record<string, string> = { children: 'false', size: 'select', tone: 'select' };
    for (const declaration of own) {
      const name = declaration.name.getText(file);
      const tags = ts.getJSDocTags(declaration);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual([controls[name]]);
      expect(
        tags.filter(({ tagName }) => tagName.text === 'default').map((tag) => ts.getTextOfJSDocComment(tag.comment)),
        name
      ).toEqual(name === 'size' ? ['md'] : name === 'tone' ? ['canvas'] : []);
    }
    expect(publicAPI.Prose).toBeDefined();
    for (const name of ['proseVariants', 'useProse']) {
      expect(name in publicAPI, name).toBe(false);
    }
    expect(readFileSync(source('primitives/prose/index.ts'), 'utf8')).not.toMatch(/Variants|useProse/);
    expect(exportedStoryNames(ast(source('primitives/prose/Prose.stories.tsx')))).toEqual([
      'Default',
      'Elements',
      'Sizes',
      'RaisedTone',
      'Overflow'
    ]);
    const stories = readFileSync(source('primitives/prose/Prose.stories.tsx'), 'utf8');
    expect(stories).toMatch(/title: 'Primitives\/Prose'/);
    expect(stories).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });

  it('extracts Surface from both public branches with single constant defaults', () => {
    const doc = docs.find((item) => item.displayName === 'Surface');
    expect(doc, 'Surface must be discovered from its real component').toBeDefined();
    if (!doc) {
      throw new Error('Missing docgen for Surface');
    }
    const props = doc.props;
    const values = (prop: string) =>
      (props[prop]?.type.value ?? []).map((item: { value: string }) => normalize(item.value));
    expect(values('tone')).toEqual(['surface-0', 'surface-1', 'surface-2', 'surface-3', 'well', 'overlay']);
    expect(values('elevation')).toEqual(['0', '1', '2', '3']);
    expect(values('padding')).toEqual(['none', 'sm', 'md', 'lg']);
    expect(values('radius')).toEqual(['none', 'md', 'lg', 'xl', 'full']);
    // Union branches merge JSDoc; @default lives on one branch so the value is never repeated.
    for (const [prop, value] of [
      ['tone', 'surface-1'],
      ['elevation', '1'],
      ['padding', 'md'],
      ['radius', 'xl'],
      ['asChild', 'false']
    ] as const) {
      expect(normalize(props[prop]?.defaultValue?.value), `Surface.${prop} default`).toBe(value);
      expect(props[prop]?.required, `Surface.${prop} stays optional`).toBe(false);
    }
    // The default branch must stay visible: asChild is an optional boolean, not the slotted literal.
    expect(props.asChild?.type.name).toBe('boolean');
    for (const prop of ['id', 'title', 'aria-label', 'aria-labelledby', 'className']) {
      expect.soft(props[prop]?.type.name, `Surface native ${prop} must remain available in autodocs`).toBe('string');
    }
    expect.soft(props.style?.type.name).toBe('CSSProperties');
  });

  it('documents controls on every Surface own prop and union branch', () => {
    const file = ast(source('primitives/surface/types.ts'));
    const properties = ownProps(file, [
      'SurfaceRaisedToneProps',
      'SurfaceFixedToneProps',
      'SurfaceOwnProps',
      'SurfaceDefaultProps',
      'SurfaceSlottedProps'
    ]);
    const controls: Record<string, string> = {
      tone: 'select',
      elevation: 'select',
      padding: 'select',
      radius: 'select',
      asChild: 'boolean',
      children: 'false'
    };
    expect(properties).toHaveLength(10);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const control = tags.filter((tag) => tag.tagName.text === 'control');
      expect(
        control.map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim()),
        name
      ).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(tags.some((tag) => tag.tagName.text === 'controlReason' && tag.comment)).toBe(true);
      }
      if (!property.questionToken) {
        expect(
          tags.some((tag) => tag.tagName.text === 'default'),
          `${name}: required declarations must not invent @default`
        ).toBe(false);
      }
    }
  });

  it('documents controls on every AspectRatio own prop through its real annotations', () => {
    const file = ast(source('primitives/aspect-ratio/types.ts'));
    const properties = ownProps(file, ['AspectRatioProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['ratio']);
    const property = properties[0];
    if (!property) {
      throw new Error('Missing AspectRatio.ratio property');
    }
    expect(property.questionToken, 'AspectRatio ratio must stay optional').toBeDefined();
    expect(
      ts
        .getJSDocTags(property)
        .map((tag) => tag.tagName.text)
        .sort()
    ).toEqual(['control', 'default']);
  });

  it('limits real parser discovery to the current public React components', () => {
    expect(docs.map((doc) => doc.displayName)).toEqual([
      'Checkbox',
      'Gauge',
      'IconButton',
      'AspectRatio',
      'Stack',
      'Cluster',
      'Text',
      'Heading',
      'Surface',
      'Pressable'
    ]);
    expect(Object.keys(gaugeControls)).toHaveLength(8);
  });
});

function skeletonOwnProps(file: ts.SourceFile): ts.PropertySignature[] {
  const properties: ts.PropertySignature[] = [];
  function visit(node: ts.Node) {
    if (ts.isPropertySignature(node)) {
      properties.push(node);
    }
    ts.forEachChild(node, visit);
  }
  for (const node of file.statements) {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === 'SkeletonProps') {
      visit(node.type);
    }
  }
  return properties;
}

describe('Skeleton decorative metadata contract', () => {
  it('keeps the silhouette unions and optional select-controlled variant/size annotations', () => {
    const file = ast(source('primitives/skeleton/types.ts'));
    const union = (name: string) => {
      const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === name);
      return alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined;
    };
    expect(union('SkeletonVariant')).toBe("'line' | 'block' | 'circle'");
    expect(union('SkeletonSize')).toBe("'sm' | 'md' | 'lg'");
    const properties = skeletonOwnProps(file);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['variant', 'size', 'pulse']);
    for (const property of properties) {
      const name = property.name.getText(file);
      if (name === 'pulse') {
        expect(property.type?.getText(file), 'Skeleton.pulse type').toBe('boolean');
        expect(property.questionToken, 'Skeleton.pulse stays optional').toBeTruthy();
        const pulseTags = ts.getJSDocTags(property);
        const pulseControls = pulseTags.filter((tag) => tag.tagName.text === 'control');
        expect(pulseControls, 'Skeleton.pulse control').toHaveLength(1);
        expect(ts.getTextOfJSDocComment(pulseControls[0]?.comment), 'Skeleton.pulse @control').toBe('boolean');
        const pulseDefault = pulseTags.find((tag) => tag.tagName.text === 'default');
        expect(ts.getTextOfJSDocComment(pulseDefault?.comment), 'Skeleton.pulse @default').toBe('true');
        continue;
      }
      expect(property.type?.getText(file), `Skeleton.${name} alias`).toBe(
        name === 'variant' ? 'SkeletonVariant' : 'SkeletonSize'
      );
      expect(property.questionToken, `Skeleton.${name} stays optional`).toBeTruthy();
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `Skeleton.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment), `Skeleton.${name} @control`).toBe('select');
      const defaultTag = tags.find((tag) => tag.tagName.text === 'default');
      expect(ts.getTextOfJSDocComment(defaultTag?.comment), `Skeleton.${name} @default`).toBe(
        name === 'variant' ? 'line' : 'md'
      );
    }
  });

  it('omits exactly the forbidden content, semantic and interaction span props from SkeletonProps', () => {
    const file = ast(source('primitives/skeleton/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'SkeletonProps');
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing SkeletonProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (
        !omitted.length &&
        ts.isTypeReferenceNode(node) &&
        node.typeName.getText(file) === 'Omit' &&
        node.typeArguments
      ) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual([
      'children',
      'dangerouslySetInnerHTML',
      'role',
      'aria-hidden',
      'aria-label',
      'aria-labelledby',
      'aria-live',
      'aria-busy',
      'tabIndex',
      'contentEditable'
    ]);
    // No public ref or asChild: the decorative span host is component-owned.
    expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
  });

  it('binds the CVA default variants to the documented line/md defaults and the pulsing default', () => {
    expect(defaults(source('primitives/skeleton/types.ts'), true)).toEqual({
      variant: 'line',
      size: 'md',
      pulse: 'true'
    });
  });

  describe('installed docgen extraction', () => {
    let skeletonDocs: ReturnType<typeof parser.parse>;

    beforeAll(() => {
      skeletonDocs = parser.parse(source('primitives/skeleton/Skeleton.tsx'));
    });

    it('extracts Skeleton enums, select controls and real defaults without semantic props', () => {
      expect(skeletonDocs.map((doc) => doc.displayName)).toEqual(['Skeleton']);
      const doc = skeletonDocs.find((item) => item.displayName === 'Skeleton');
      if (!doc) {
        throw new Error('Missing docgen for Skeleton');
      }
      const props = doc.props;
      for (const [prop, choices] of [
        ['variant', ['line', 'block', 'circle']],
        ['size', ['sm', 'md', 'lg']]
      ] as const) {
        expect(props[prop], prop).toBeDefined();
        expect(props[prop]?.required, `${prop} stays optional`).toBe(false);
        expect(props[prop]?.type.value?.map((item: { value: string }) => normalize(item.value)).sort()).toEqual(
          [...choices].sort()
        );
        expect(props[prop]?.tags).toMatchObject({ control: 'select' });
        expect(normalize(props[prop]?.defaultValue?.value), `${prop} documented default`).toBe(
          prop === 'variant' ? 'line' : 'md'
        );
      }
      expect(props.pulse, 'pulse').toBeDefined();
      expect(props.pulse?.required, 'pulse stays optional').toBe(false);
      expect(props.pulse?.type.name, 'pulse semantic type').toBe('boolean');
      expect(props.pulse?.tags).toMatchObject({ control: 'boolean' });
      expect(normalize(props.pulse?.defaultValue?.value), 'pulse documented default').toBe('true');
      for (const prop of ['id', 'title', 'className', 'style']) {
        expect(props[prop], `Skeleton native ${prop} must remain available in autodocs`).toBeDefined();
      }
      for (const prop of [
        'children',
        'dangerouslySetInnerHTML',
        'ref',
        'asChild',
        'role',
        'aria-hidden',
        'aria-label',
        'aria-labelledby',
        'aria-live',
        'aria-busy',
        'tabIndex',
        'contentEditable'
      ]) {
        expect(props[prop], prop).toBeUndefined();
      }
    });
  });
});

describe('Icon glyph metadata contract', () => {
  const iconControls: Record<string, string> = { name: 'select', size: 'select', filled: 'boolean', label: 'text' };
  let iconDocs: ReturnType<typeof parser.parse>;

  beforeAll(() => {
    iconDocs = parser.parse(source('atoms/icon/Icon.tsx'));
  });

  it('annotates each own Icon prop with one control and constant-only defaults', () => {
    const file = ast(source('atoms/icon/types.ts'));
    const properties = ownProps(file, ['IconProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['name', 'size', 'filled', 'label']);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `Icon.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment), `Icon.${name} @control`).toBe(iconControls[name]);
      const fixed = tags.find((tag) => tag.tagName.text === 'default');
      expect(fixed ? ts.getTextOfJSDocComment(fixed.comment) : undefined, `Icon.${name} @default`).toBe(
        { size: 'md', filled: 'false' }[name]
      );
    }
    expect(defaults(source('atoms/icon/types.ts'), true)).toEqual({ size: 'md', filled: 'false' });
    expect(defaults(source('atoms/icon/useIcon.ts'), false)).toEqual({ filled: 'false' });
  });

  it('extracts the closed glyph enum, presets, fill and label from the real component', () => {
    expect(iconDocs.map((doc) => doc.displayName)).toEqual(['Icon']);
    const props = iconDocs[0]?.props;
    if (!props) {
      throw new Error('Missing docgen for Icon');
    }
    expect(props.name).toMatchObject({ required: true, defaultValue: null, tags: { control: 'select' } });
    expect(props.name?.type.name).toBe('enum');
    const glyphs = (props.name?.type.value ?? []).map((item: { value: string }) => normalize(item.value));
    expect(glyphs).toHaveLength(56);
    expect(new Set(glyphs).size).toBe(56);
    expect([...glyphs].sort()).toEqual([...expectedIconNames].sort());
    expect(props.name?.description).toBe('Glyph to draw from the closed 56-name system icon set.');
    expect(glyphs).not.toContain('external');
    expect(props.size?.type.value?.map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'lg',
      'md',
      'sm'
    ]);
    expect(normalize(props.size?.defaultValue?.value)).toBe('md');
    expect(props.filled).toMatchObject({ required: false, type: { name: 'boolean' }, tags: { control: 'boolean' } });
    expect(normalize(props.filled?.defaultValue?.value)).toBe('false');
    expect(props.label).toMatchObject({ required: false, type: { name: 'string' }, tags: { control: 'text' } });
    expect(props.label?.defaultValue).toBeNull();
    expect(props.label?.description).toMatch(/When\s+omitted or empty, the icon is decorative/);
    for (const prop of ['id', 'aria-describedby', 'className']) {
      expect.soft(props[prop]?.type.name, `Icon native ${prop} must remain available in autodocs`).toBe('string');
    }
    expect.soft(props.style?.type.name).toBe('CSSProperties');
    for (const prop of [
      'children',
      'viewBox',
      'role',
      'aria-hidden',
      'aria-label',
      'aria-labelledby',
      'focusable',
      'fill',
      'stroke',
      'strokeWidth',
      'width',
      'height',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild'
    ]) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Spinner passive metadata contract', () => {
  it('keeps the size union and annotates exactly label (text) and size (select)', () => {
    const file = ast(source('atoms/spinner/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'SpinnerSize');
    expect(alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined).toBe("'sm' | 'md' | 'lg'");
    const properties = ownProps(file, ['SpinnerProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['label', 'size']);
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(property.questionToken, `Spinner.${name} stays optional`).toBeTruthy();
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `Spinner.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(name === 'label' ? 'text' : 'select');
      const defaultTag = tags.find((tag) => tag.tagName.text === 'default');
      // An absent label is a derived decorative rule, not a fixed default value.
      expect(ts.getTextOfJSDocComment(defaultTag?.comment)).toBe(name === 'label' ? undefined : 'md');
    }
  });

  it('omits exactly the contract-owned span props and exposes no ref or asChild', () => {
    const file = ast(source('atoms/spinner/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'SpinnerProps');
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing SpinnerProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['children', 'role', 'aria-hidden', 'aria-live']);
    expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
  });

  it('binds the CVA default size to the documented md preset', () => {
    expect(defaults(source('atoms/spinner/types.ts'), true)).toEqual({ size: 'md' });
  });

  it('extracts optional label/size, the size choices, real defaults and documented native rows', () => {
    const doc = parser.parse(source('atoms/spinner/Spinner.tsx')).find((item) => item.displayName === 'Spinner');
    if (!doc) {
      throw new Error('Missing docgen for Spinner');
    }
    const { props } = doc;
    expect(props.label).toMatchObject({ required: false, tags: { control: 'text' } });
    expect(props.label?.type.name).toBe('string');
    expect(props.label?.defaultValue ?? null).toBeNull();
    expect(props.label?.description).toMatch(/When omitted, empty or whitespace-only.*decorative/s);
    expect(props.size).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(props.size?.type.value?.map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'lg',
      'md',
      'sm'
    ]);
    expect(normalize(props.size?.defaultValue?.value)).toBe('md');
    for (const prop of ['id', 'title', 'className', 'style']) {
      expect(props[prop], `Spinner native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'aria-hidden', 'aria-live', 'tone', 'color']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Stat passive figure metadata contract', () => {
  it('annotates the six own props in contract order with one control each', () => {
    const file = ast(source('atoms/stat/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'StatSize');
    expect(alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined).toBe("'md' | 'sm'");
    const expected: Record<string, string> = {
      label: 'text',
      value: 'false',
      delta: 'text',
      highlighted: 'boolean',
      size: 'select',
      unavailableText: 'text'
    };
    const properties = ownProps(file, ['StatProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(Boolean(property.questionToken), `Stat.${name} optionality`).toBe(!['label', 'value'].includes(name));
      const controls = ts.getJSDocTags(property).filter((tag) => tag.tagName.text === 'control');
      expect(controls, `Stat.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(expected[name]);
    }
  });

  it('omits exactly children and role and exposes no ref or asChild', () => {
    const file = ast(source('atoms/stat/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'StatProps');
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing StatProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['children', 'role']);
    expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
  });

  it('binds CVA and hook defaults to the documented constants', () => {
    expect(defaults(source('atoms/stat/types.ts'), true)).toEqual({ size: 'md' });
    expect(defaults(source('atoms/stat/useStat.ts'), false)).toEqual({
      highlighted: 'false',
      size: 'md',
      unavailableText: 'No data'
    });
  });

  it('extracts required label/value, the figure union reason, real defaults and native rows', () => {
    const doc = parser.parse(source('atoms/stat/Stat.tsx')).find((item) => item.displayName === 'Stat');
    if (!doc) {
      throw new Error('Missing docgen for Stat');
    }
    const { props } = doc;
    expect(props.label).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(props.value).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(props.value?.tags).toMatchObject({ controlReason: expect.stringMatching(/union.*Default and NoData/) });
    expect(props.delta).toMatchObject({ required: false, defaultValue: null });
    expect(props.delta?.description).toMatch(/When\s+omitted, no delta element/);
    for (const [prop, value] of Object.entries({ highlighted: 'false', size: 'md', unavailableText: 'No data' })) {
      expect(normalize(props[prop]?.defaultValue?.value), prop).toBe(value);
    }
    expect(props.size?.type.value?.map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'md',
      'sm'
    ]);
    for (const prop of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(props[prop], `Stat native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'role', 'ref', 'asChild', 'aria-live', 'aria-labelledby', 'glass', 'tone']) {
      expect(props[prop], prop).toBeUndefined();
    }
    const stories = ast(source('atoms/stat/Stat.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual(['Default', 'Highlighted', 'NoData', 'Small', 'TotalsRow']);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });
});

describe('AppIcon identity metadata contract', () => {
  it('extracts all own controls, defaults and bounded native rows', { timeout: heavyDocgenTimeoutMs }, () => {
    const file = ast(source('atoms/app-icon/types.ts'));
    const controls: Record<string, string> = { monogram: 'text', src: 'text', label: 'text', size: 'select' };
    const declarations = ownProps(file, ['AppIconProps']);
    expect(declarations.map((property) => property.name.getText(file))).toEqual(Object.keys(controls));
    const doc = parser.parse(source('atoms/app-icon/AppIcon.tsx')).find((item) => item.displayName === 'AppIcon');
    for (const property of declarations) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(tags.filter((tag) => tag.tagName.text === 'control').map((tag) => tag.comment)).toEqual([controls[name]]);
      expect(doc?.props[name]?.tags).toMatchObject({ control: controls[name] });
      expect(doc?.props[name]?.required).toBe(name === 'monogram');
      if (name !== 'size') {
        expect(doc?.props[name]?.defaultValue).toBeNull();
      }
    }
    expect(normalize(doc?.props.size?.defaultValue?.value)).toBe('md');
    expect(doc?.props.size?.type.value.map(({ value }: { value: string }) => normalize(value)).sort()).toEqual([
      'lg',
      'md',
      'sm',
      'xs'
    ]);
    expect(defaults(source('atoms/app-icon/useAppIcon.ts'), false)).toEqual({ size: 'md' });
    for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className']) {
      expect(doc?.props[prop], prop).toBeDefined();
    }
    for (const prop of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'tabIndex',
      'style',
      'dangerouslySetInnerHTML',
      'contentEditable',
      'onClick',
      'onKeyDown',
      'ref',
      'asChild',
      'alt'
    ]) {
      expect(doc?.props[prop], prop).toBeUndefined();
    }
    expect(publicAPI.AppIcon).toBeDefined();
    for (const name of ['appIconVariants', 'appIconImageVariants', 'appIconFallbackVariants', 'useAppIcon']) {
      expect(name in publicAPI).toBe(false);
    }
    const stories = ast(source('atoms/app-icon/AppIcon.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'Sizes',
      'ExtraSmall',
      'WithImage',
      'NonSquareImage',
      'MissingImage',
      'BrokenImage',
      'Named',
      'Decorative',
      'InButton'
    ]);
    expect(stories.getText()).not.toMatch(/\b(?:argTypes|play)\s*:/);
  });
});

describe('Avatar identity metadata contract', () => {
  it('annotates all four optional own props with constant-only defaults', () => {
    const file = ast(source('atoms/avatar/types.ts'));
    const properties = ownProps(file, ['AvatarProps']);
    const controls: Record<string, string> = {
      src: 'text',
      label: 'text',
      size: 'select',
      paused: 'boolean'
    };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(controls));
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(property.questionToken, name).toBeDefined();
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      const fixed = tags.find((tag) => tag.tagName.text === 'default');
      expect(fixed ? ts.getTextOfJSDocComment(fixed.comment) : undefined).toBe({ size: 'md', paused: 'false' }[name]);
    }
    expect(defaults(source('atoms/avatar/useAvatar.ts'), false)).toEqual({ size: 'md', paused: 'false' });
  });

  it('extracts actual Avatar enums, naming and native rows without ref or composition', () => {
    const doc = parser.parse(source('atoms/avatar/Avatar.tsx')).find((item) => item.displayName === 'Avatar');
    if (!doc) {
      throw new Error('Missing Avatar docgen');
    }
    const { props } = doc;
    for (const prop of ['src', 'label']) {
      expect(props[prop]).toMatchObject({ required: false, type: { name: 'string' }, tags: { control: 'text' } });
      expect(props[prop]?.defaultValue).toBeNull();
    }
    const values = (prop: string) =>
      (props[prop]?.type.value ?? []).map((item: { value: string }) => normalize(item.value));
    expect(values('size').sort()).toEqual(['lg', 'md', 'sm', 'xl']);
    expect(normalize(props.size?.defaultValue?.value)).toBe('md');
    expect(props.badgeIcon, 'badgeIcon must leave autodocs with the badge').toBeUndefined();
    expect(props.paused).toMatchObject({ required: false, type: { name: 'boolean' }, tags: { control: 'boolean' } });
    expect(normalize(props.paused?.defaultValue?.value)).toBe('false');
    for (const prop of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(props[prop], prop).toBeDefined();
    }
    for (const prop of [
      'ref',
      'asChild',
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'dangerouslySetInnerHTML'
    ]) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Link navigation metadata contract', () => {
  it('annotates every own declaration and union branch with meaningful controls', () => {
    const file = ast(source('atoms/link/types.ts'));
    const properties = ownProps(file, ['LinkTargetProps', 'LinkProps']);
    const controls: Record<string, string> = {
      asChild: 'boolean',
      href: 'text',
      children: 'false',
      external: 'boolean',
      newTabText: 'text',
      arrow: 'boolean',
      variant: 'select'
    };
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'asChild',
      'href',
      'asChild',
      'href',
      'children',
      'external',
      'newTabText',
      'arrow',
      'variant'
    ]);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      expect(
        tags.filter((tag) => tag.tagName.text === 'control').map((tag) => ts.getTextOfJSDocComment(tag.comment))
      ).toEqual([controls[name]]);
      if (name === 'children') {
        expect(tags.find((tag) => tag.tagName.text === 'controlReason')?.comment).toMatch(
          /ReactNode.*Default and AsChild/
        );
      }
      if (!property.questionToken) {
        expect(tags.some((tag) => tag.tagName.text === 'default')).toBe(false);
      }
    }
  });

  it('extracts real Link defaults, the conditional destination and native navigation props', () => {
    const doc = parser.parse(source('atoms/link/Link.tsx')).find((item) => item.displayName === 'Link');
    if (!doc) {
      throw new Error('Missing docgen for Link');
    }
    const { props } = doc;
    expect(props.children).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    // Docgen flattens the union: href is optional overall; the packed negative types enforce each branch.
    expect(props.href).toMatchObject({ required: false, type: { name: 'string' }, defaultValue: null });
    expect(props.asChild?.tags).toMatchObject({ control: 'boolean\nboolean' });
    const bindings = defaults(source('atoms/link/useLink.ts'), false);
    for (const [prop, value] of [
      ['asChild', 'false'],
      ['external', 'false'],
      ['arrow', 'true'],
      ['newTabText', '(opens in a new tab)'],
      ['variant', 'plain']
    ] as const) {
      expect(bindings[prop], prop).toBe(value);
      expect(normalize(props[prop]?.defaultValue?.value), prop).toBe(value);
    }
    for (const prop of ['id', 'title', 'target', 'rel', 'onClick', 'aria-describedby', 'className', 'style']) {
      expect(props[prop], `Link native ${prop}`).toBeDefined();
    }
    expect(props.newTabText?.tags).toMatchObject({ control: 'text' });
    expect(props.external?.tags).toMatchObject({ control: 'boolean' });
    expect(props.arrow?.tags).toMatchObject({ control: 'boolean' });
    expect(props.variant?.tags).toMatchObject({ control: 'select', default: 'plain' });
    // The deprecation is of one value, not of the prop: no @deprecated tag may strike the whole axis.
    expect(props.variant?.description).toMatch(/`underlined` is deprecated/);
    expect(props.variant?.tags).not.toHaveProperty('deprecated');
    // quiet is documented as the card and footer-navigation look, and plain is no longer the only treatment.
    expect(props.variant?.description).toMatch(/quiet/);
    expect(props.variant?.description).not.toMatch(/only treatment/);
    for (const prop of ['disabled', 'size']) {
      expect(props[prop]).toBeUndefined();
    }
  });

  it('documents the quiet variant with a single link, a card footer and the four tonal surfaces', () => {
    expect(exportedStoryNames(ast(source('atoms/link/Link.stories.tsx')))).toEqual([
      'Default',
      'External',
      'CustomNotice',
      'WithoutArrow',
      'AsChild',
      'States',
      'Underlined',
      'Quiet',
      'QuietInCardFooter',
      'QuietOnSurfaces'
    ]);
  });
});

describe('Logo brand-artwork metadata contract', () => {
  it('keeps the variant/size unions and annotates own props on both mode branches', () => {
    const file = ast(source('atoms/logo/types.ts'));
    const union = (name: string) => {
      const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === name);
      return alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined;
    };
    expect(union('LogoVariant')).toBe("'mark' | 'wordmark'");
    expect(union('LogoSize')).toBe("'sm' | 'md' | 'lg'");
    const own = ownProps(file, ['LogoOwnProps', 'LogoLinkProps', 'LogoImageProps']);
    expect(own.map((property) => property.name.getText(file))).toEqual(['variant', 'size', 'label', 'href', 'href']);
    const expected: Record<string, [string, string | undefined]> = {
      variant: ['select', 'wordmark'],
      size: ['select', 'md'],
      label: ['text', 'egdev'],
      href: ['text', undefined]
    };
    for (const property of own) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment));
      expect(values('control'), `Logo.${name} control`).toEqual([expected[name]?.[0]]);
      // An absent href is the derived image mode, never a fixed default.
      expect(values('default')[0], `Logo.${name} default`).toBe(expected[name]?.[1]);
    }
    const [linkHref, imageHref] = own.slice(3);
    expect(linkHref?.questionToken, 'the link branch requires href').toBeUndefined();
    expect(imageHref?.questionToken, 'the image branch leaves href absent').toBeTruthy();
    expect(imageHref?.type?.getText(file)).toBe('undefined');
  });

  it('omits exactly the contract-owned naming and content props per mode and exposes no ref or asChild', () => {
    const file = ast(source('atoms/logo/types.ts'));
    const omitted = (name: string) => {
      const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === name);
      if (!alias || !ts.isTypeAliasDeclaration(alias)) {
        throw new Error(`Missing ${name} declaration`);
      }
      const keys: string[] = [];
      const visit = (node: ts.Node): void => {
        if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
          const [base, union] = node.typeArguments;
          keys.push(normalize(base?.getText(file)));
          if (union && ts.isUnionTypeNode(union)) {
            keys.push(...union.types.map((member) => normalize(member.getText(file))));
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(alias.type);
      expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
      return keys;
    };
    expect(omitted('LogoLinkProps')).toEqual([
      "ComponentPropsWithoutRef<'a'>",
      'children',
      'href',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML'
    ]);
    expect(omitted('LogoImageProps')).toEqual([
      "ComponentPropsWithoutRef<'span'>",
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'dangerouslySetInnerHTML'
    ]);
  });

  it('binds the CVA default size and the hook default variant to the documented presets', () => {
    expect(defaults(source('atoms/logo/types.ts'), true)).toEqual({ size: 'md', link: 'false' });
    expect(defaults(source('atoms/logo/useLogo.ts'), false)).toEqual({ variant: 'wordmark' });
    expect(readFileSync(source('atoms/logo/useLogo.ts'), 'utf8')).toMatch(/const DEFAULT_LABEL = 'egdev';/);
  });

  it('extracts the own rows, choices, real defaults and documented native rows', () => {
    const doc = parser.parse(source('atoms/logo/Logo.tsx')).find((item) => item.displayName === 'Logo');
    if (!doc) {
      throw new Error('Missing docgen for Logo');
    }
    const { props } = doc;
    const choices = (prop: string) =>
      props[prop]?.type.value?.map((item: { value: string }) => normalize(item.value)).sort();
    expect(props.variant).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(choices('variant')).toEqual(['mark', 'wordmark']);
    expect(normalize(props.variant?.defaultValue?.value)).toBe('wordmark');
    expect(props.size).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(choices('size')).toEqual(['lg', 'md', 'sm']);
    expect(normalize(props.size?.defaultValue?.value)).toBe('md');
    expect(props.label).toMatchObject({ required: false, tags: { control: 'text' } });
    expect(props.label?.type.name).toBe('string');
    expect(normalize(props.label?.defaultValue?.value)).toBe('egdev');
    // Both mode branches merge into one optional href row whose identical directives normalize.
    expect(props.href).toMatchObject({ required: false, tags: { control: 'text\ntext' } });
    expect(props.href?.type.name).toBe('string');
    expect(props.href?.defaultValue ?? null).toBeNull();
    for (const prop of ['id', 'title', 'className', 'style', 'target', 'rel']) {
      expect(props[prop], `Logo native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'aria-label', 'aria-labelledby', 'aria-hidden', 'tone']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('StatusDot decorative metadata contract', () => {
  it('keeps the state union and annotates exactly state (select) and pulse (boolean)', () => {
    const file = ast(source('atoms/status-dot/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'StatusDotState'
    );
    expect(alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined).toBe(
      "'running' | 'idle' | 'warning' | 'error' | 'stopped' | 'live' | 'standby'"
    );
    const properties = ownProps(file, ['StatusDotProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['state', 'pulse']);
    const expectedTags: Record<string, [string, string]> = { state: ['select', 'stopped'], pulse: ['boolean', 'true'] };
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(property.questionToken, `StatusDot.${name} stays optional`).toBeTruthy();
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `StatusDot.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(expectedTags[name]?.[0]);
      const defaultTag = tags.find((tag) => tag.tagName.text === 'default');
      expect(ts.getTextOfJSDocComment(defaultTag?.comment)).toBe(expectedTags[name]?.[1]);
    }
  });

  it('omits exactly the contract-owned span props and exposes no ref or asChild', () => {
    const file = ast(source('atoms/status-dot/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'StatusDotProps'
    );
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing StatusDotProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['children', 'role', 'aria-hidden', 'aria-label', 'aria-labelledby']);
    expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
  });

  it('binds the CVA and hook defaults to the documented stopped state with pulse on', () => {
    expect(defaults(source('atoms/status-dot/types.ts'), true)).toEqual({ state: 'stopped', pulse: 'true' });
    expect(defaults(source('atoms/status-dot/useStatusDot.ts'), false)).toEqual({ state: 'stopped', pulse: 'true' });
  });

  it('extracts optional state/pulse, the state choices, real defaults and documented native rows', () => {
    const doc = parser.parse(source('atoms/status-dot/StatusDot.tsx')).find((item) => item.displayName === 'StatusDot');
    if (!doc) {
      throw new Error('Missing docgen for StatusDot');
    }
    const { props } = doc;
    expect(props.state).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(props.state?.type.value?.map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'error',
      'idle',
      'live',
      'running',
      'standby',
      'stopped',
      'warning'
    ]);
    expect(normalize(props.state?.defaultValue?.value)).toBe('stopped');
    expect(props.pulse).toMatchObject({ required: false, tags: { control: 'boolean' } });
    expect(normalize(props.pulse?.defaultValue?.value)).toBe('true');
    expect(props.pulse?.description).toMatch(/no effect on status states.*reduced-motion/s);
    for (const prop of ['id', 'title', 'className', 'style']) {
      expect(props[prop], `StatusDot native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'aria-hidden', 'aria-label', 'aria-labelledby', 'ring']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Kbd passive metadata contract', () => {
  it('annotates the text props and the compact size select', () => {
    const file = ast(source('atoms/kbd/types.ts'));
    const properties = ownProps(file, ['KbdProps']);
    // #776 adds only size to the existing text props.
    expect(properties.map((property) => property.name.getText(file))).toEqual(['children', 'label', 'size']);
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(Boolean(property.questionToken), `Kbd.${name} optionality`).toBe(name !== 'children');
      expect(property.type?.getText(file), `Kbd.${name} type`).toBe(name === 'size' ? "'sm' | 'md'" : 'string');
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `Kbd.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(name === 'size' ? 'select' : 'text');
      // Absent label is a derived plain-text rule, not a fixed default value.
      const fixed = tags.find((tag) => tag.tagName.text === 'default');
      expect(fixed?.comment).toBe(name === 'size' ? 'md' : undefined);
    }
  });

  it('omits exactly children and dangerouslySetInnerHTML and exposes no ref or asChild', () => {
    const file = ast(source('atoms/kbd/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'KbdProps');
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing KbdProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['children', 'dangerouslySetInnerHTML']);
    expect(alias.type.getText(file)).toMatch(/ComponentPropsWithoutRef<'kbd'>/);
    expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
  });

  it('extracts required children, optional label and size, and the documented native rows', () => {
    const doc = parser.parse(source('atoms/kbd/Kbd.tsx')).find((item) => item.displayName === 'Kbd');
    if (!doc) {
      throw new Error('Missing docgen for Kbd');
    }
    const { props } = doc;
    expect(props.children).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(props.children?.type.name).toBe('string');
    expect(props.label).toMatchObject({ required: false, tags: { control: 'text' } });
    expect(props.label?.type.name).toBe('string');
    expect(props.label?.defaultValue ?? null).toBeNull();
    expect(props.label?.description).toMatch(/When omitted or empty.*read as-is/s);
    expect(props.size).toMatchObject({
      required: false,
      defaultValue: { value: 'md' },
      type: { name: 'enum' },
      tags: { control: 'select' }
    });
    expect(props.size?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual(['sm', 'md']);
    for (const prop of ['id', 'title', 'className']) {
      expect(props[prop], `Kbd native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['ref', 'asChild', 'dangerouslySetInnerHTML', 'style', 'onClick', 'variant']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('PullQuote quotation metadata contract', () => {
  it('annotates exactly five own props with constant-only variant and tone defaults', () => {
    const file = ast(source('atoms/pull-quote/types.ts'));
    const properties = ownProps(file, ['PullQuoteProps']);
    const expected: Record<string, string> = {
      text: 'text',
      accent: 'text',
      source: 'text',
      variant: 'select',
      tone: 'select'
    };
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(expected));
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(Boolean(property.questionToken), `PullQuote.${name} optionality`).toBe(name !== 'text');
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `PullQuote.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(expected[name]);
      const fixed = tags.find((tag) => tag.tagName.text === 'default');
      expect(fixed === undefined, `PullQuote.${name} default`).toBe(!['variant', 'tone'].includes(name));
    }
  });

  it('omits children, role and HTML injection and picks only the native blockquote cite', () => {
    const file = ast(source('atoms/pull-quote/types.ts'));
    const native = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'PullQuoteNativeProps'
    );
    const props = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'PullQuoteProps'
    );
    if (!native || !ts.isTypeAliasDeclaration(native) || !props || !ts.isTypeAliasDeclaration(props)) {
      throw new Error('Missing PullQuote declarations');
    }
    expect(native.type.getText(file)).toBe(
      "Omit<ComponentPropsWithoutRef<'figure'>, 'children' | 'role' | 'dangerouslySetInnerHTML'>"
    );
    expect(props.type.getText(file)).toMatch(/Pick<ComponentPropsWithoutRef<'blockquote'>, 'cite'>/);
    expect(props.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild|children/);
  });

  it('extracts required text, real defaults and inherited native cite without redeclaration', () => {
    const doc = parser.parse(source('atoms/pull-quote/PullQuote.tsx')).find((item) => item.displayName === 'PullQuote');
    if (!doc) {
      throw new Error('Missing docgen for PullQuote');
    }
    const { props } = doc;
    expect(props.text).toMatchObject({ required: true, defaultValue: null, tags: { control: 'text' } });
    for (const prop of ['accent', 'source']) {
      expect(props[prop], prop).toMatchObject({ required: false, tags: { control: 'text' } });
      expect(props[prop]?.defaultValue ?? null, prop).toBeNull();
    }
    expect(props.variant).toMatchObject({ required: false, defaultValue: { value: 'pull' } });
    expect(props.tone).toMatchObject({ required: false, defaultValue: { value: 'canvas' } });
    expect(props.cite?.tags ?? {}).toEqual({});
    for (const prop of ['cite', 'id', 'title', 'lang', 'dir', 'aria-describedby', 'className']) {
      expect(props[prop], `PullQuote native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['ref', 'asChild', 'children', 'role', 'dangerouslySetInnerHTML', 'level', 'style']) {
      expect(props[prop], prop).toBeUndefined();
    }
    const stories = ast(source('atoms/pull-quote/PullQuote.stories.tsx'));
    expect(exportedStoryNames(stories)).toEqual([
      'Default',
      'WithSource',
      'SourceMetadata',
      'Display',
      'Accents',
      'Raised',
      'RTL',
      'LongContent'
    ]);
    expect(stories.getText()).not.toMatch(/argTypes\s*:|\bplay\s*:/);
  });
});

describe('Select form metadata contract', () => {
  it('annotates all own props and option members with constant-only defaults', () => {
    const file = ast(source('atoms/select/types.ts'));
    const controls: Record<string, string> = {
      options: 'false',
      value: 'text',
      defaultValue: 'text',
      onValueChange: 'false',
      placeholder: 'text',
      size: 'select',
      name: 'text',
      required: 'boolean',
      disabled: 'boolean',
      label: 'text'
    };
    const props = ownProps(file, ['SelectProps', 'SelectOption']);
    expect(props).toHaveLength(12);
    for (const prop of props) {
      const name = prop.name.getText(file);
      const tags = ts.getJSDocTags(prop);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment));
      expect(values('control'), name).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        expect(values('controlReason')[0], name).toMatch(/stories|story/);
      }
      if (!prop.questionToken) {
        expect(values('default'), name).toEqual([]);
      }
    }
    expect(defaults(source('atoms/select/types.ts'), true)).toEqual({ size: 'md' });
    expect(defaults(source('atoms/select/useSelect.ts'), false)).toEqual({
      size: 'md',
      required: 'false',
      disabled: 'false'
    });
  });

  it('extracts required options, full enums, actual defaults and native trigger rows', () => {
    const doc = parser.parse(source('atoms/select/Select.tsx')).find((item) => item.displayName === 'Select');
    if (!doc) {
      throw new Error('Missing docgen for Select');
    }
    const { props } = doc;
    expect(props.options).toMatchObject({ required: true, defaultValue: null, tags: { control: 'false' } });
    expect(props.options?.type.name).toBe('SelectOption[]');
    expect(props.onValueChange).toMatchObject({ required: false, tags: { control: 'false' } });
    expect(props.placeholder).toMatchObject({
      type: { name: 'string' },
      defaultValue: null,
      tags: { control: 'text' }
    });
    expect(props.size?.type.value?.map((item: { value: string }) => normalize(item.value)).sort()).toEqual([
      'md',
      'sm'
    ]);
    for (const [prop, value] of [
      ['size', 'md'],
      ['required', 'false'],
      ['disabled', 'false']
    ]) {
      expect(normalize(props[prop ?? '']?.defaultValue?.value)).toBe(value);
    }
    for (const prop of ['value', 'defaultValue', 'placeholder', 'onValueChange', 'name']) {
      expect(props[prop]?.defaultValue, prop).toBeNull();
    }
    for (const prop of [
      'id',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'aria-invalid',
      'className',
      'onFocus',
      'onBlur'
    ]) {
      expect(props[prop], prop).toBeDefined();
    }
    for (const prop of ['open', 'defaultOpen', 'onOpenChange', 'asChild', 'children', 'type', 'dir', 'onChange']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('RadioGroup metadata contract', () => {
  const radioGroupControls: Record<string, string> = {
    label: 'text',
    options: 'false',
    value: 'text',
    defaultValue: 'text',
    onValueChange: 'false',
    orientation: 'select',
    disabled: 'boolean',
    required: 'boolean',
    name: 'text'
  };
  const radioGroupDefaults: Record<string, string> = {
    orientation: 'vertical',
    disabled: 'false',
    required: 'false'
  };
  const radioGroupReasons: Record<string, RegExp> = {
    options: /Array of option objects.*Default and DisabledOption stories/,
    onValueChange: /Event handler.*Controlled story/
  };

  it('annotates every own prop with one control, concrete reasons and only actual constant defaults', () => {
    const file = ast(source('atoms/radio-group/types.ts'));
    const properties = ownProps(file, ['RadioGroupProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(radioGroupControls));
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(Boolean(property.questionToken), `RadioGroup.${name} optionality`).toBe(
        !['label', 'options'].includes(name)
      );
      const tags = ts.getJSDocTags(property);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment));
      expect(values('control'), `RadioGroup.${name} control`).toEqual([radioGroupControls[name]]);
      expect(values('default'), `RadioGroup.${name} default`).toEqual(
        radioGroupDefaults[name] ? [radioGroupDefaults[name]] : []
      );
      const reason = radioGroupReasons[name];
      if (reason) {
        expect(values('controlReason')[0]).toMatch(reason);
      }
    }
    const stories = exportedStoryNames(ast(source('atoms/radio-group/RadioGroup.stories.tsx')));
    expect(stories).toEqual(['Default', 'Invalid', 'Controlled', 'Horizontal', 'DisabledOption', 'DisabledGroup']);
  });

  it('binds the documented defaults to the hook destructuring and the root CVA', () => {
    expect(defaults(source('atoms/radio-group/useRadioGroup.ts'), false)).toEqual(radioGroupDefaults);
    expect(defaults(source('atoms/radio-group/types.ts'), true)).toEqual({ orientation: 'vertical' });
  });

  it('omits exactly the Radix-owned div props and exposes no ref or asChild', () => {
    const file = ast(source('atoms/radio-group/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'RadioGroupProps'
    );
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing RadioGroupProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['children', 'defaultValue', 'dir', 'onChange', 'role', 'aria-label']);
    expect(alias.type.getText(file)).toMatch(/ComponentPropsWithoutRef<'div'>/);
    expect(file.getText()).not.toMatch(/asChild|ComponentPropsWithRef/);
  });

  it('extracts the own rows, real defaults and only the documented native rows', () => {
    const doc = parser
      .parse(source('atoms/radio-group/RadioGroup.tsx'))
      .find((item) => item.displayName === 'RadioGroup');
    if (!doc) {
      throw new Error('Missing docgen for RadioGroup');
    }
    const { props } = doc;
    for (const [prop, control] of Object.entries(radioGroupControls)) {
      expect(props[prop], `RadioGroup.${prop}`).toMatchObject({
        required: ['label', 'options'].includes(prop),
        tags: { control }
      });
      expect(normalize(props[prop]?.defaultValue?.value ?? ''), `RadioGroup.${prop} default`).toBe(
        radioGroupDefaults[prop] ?? ''
      );
    }
    for (const prop of ['label', 'value', 'defaultValue', 'name']) {
      expect(props[prop]?.type.name, prop).toBe('string');
    }
    for (const prop of ['disabled', 'required']) {
      expect(props[prop]?.type.name, prop).toBe('boolean');
    }
    // The checker resolves the literal union alphabetically; the AST keeps the declared order.
    expect(props.orientation?.type.value?.map((item: { value: string }) => normalize(item.value))).toEqual([
      'horizontal',
      'vertical'
    ]);
    expect(props.value?.description).toMatch(/When omitted the group is uncontrolled/);
    expect(props.defaultValue?.description).toMatch(/Nothing is selected when omitted/);
    expect(Object.keys(props).sort()).toEqual(
      [...Object.keys(radioGroupControls), 'id', 'aria-labelledby', 'aria-describedby', 'className'].sort()
    );
  });
});

describe('Switch metadata contract', () => {
  const switchControls: Record<string, string> = {
    checked: 'boolean',
    defaultChecked: 'boolean',
    onCheckedChange: 'false',
    disabled: 'boolean',
    required: 'boolean',
    name: 'text',
    value: 'text',
    size: 'select'
  };
  const switchDefaults: Record<string, string> = {
    defaultChecked: 'false',
    disabled: 'false',
    required: 'false',
    value: 'on',
    size: 'md'
  };

  it('annotates every own prop with one control and only actual constant defaults (AC-11)', () => {
    const file = ast(source('atoms/switch/types.ts'));
    const properties = ownProps(file, ['SwitchProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(switchControls));
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(property.questionToken, `Switch.${name} stays optional`).toBeTruthy();
      const tags = ts.getJSDocTags(property);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment));
      expect(values('control'), `Switch.${name} control`).toEqual([switchControls[name]]);
      expect(values('default'), `Switch.${name} default`).toEqual(switchDefaults[name] ? [switchDefaults[name]] : []);
      if (name === 'onCheckedChange') {
        expect(values('controlReason')[0]).toMatch(/Event handler.*Controlled story/);
      }
    }
  });

  it('binds the documented defaults to the hook destructuring', () => {
    expect(defaults(source('atoms/switch/useSwitch.ts'), false)).toEqual(switchDefaults);
  });

  it('omits the Radix-owned and re-declared button props and exposes no asChild', () => {
    const file = ast(source('atoms/switch/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'SwitchNativeProps'
    );
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing SwitchNativeProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['checked', 'defaultChecked', 'onChange', 'value', 'type', 'children', 'disabled', 'name']);
    expect(alias.type.getText(file)).toMatch(/ComponentPropsWithoutRef<'button'>/);
    expect(file.getText()).not.toMatch(/asChild/);
  });

  it('extracts the own rows, real defaults and only the documented native rows', () => {
    const doc = parser.parse(source('atoms/switch/Switch.tsx')).find((item) => item.displayName === 'Switch');
    if (!doc) {
      throw new Error('Missing docgen for Switch');
    }
    const { props } = doc;
    for (const [prop, control] of Object.entries(switchControls)) {
      expect(props[prop], `Switch.${prop}`).toMatchObject({ required: false, tags: { control } });
      expect(normalize(props[prop]?.defaultValue?.value ?? ''), `Switch.${prop} default`).toBe(
        switchDefaults[prop] ?? ''
      );
    }
    for (const prop of ['checked', 'defaultChecked', 'disabled', 'required']) {
      expect(props[prop]?.type.name, prop).toBe('boolean');
    }
    for (const prop of ['name', 'value']) {
      expect(props[prop]?.type.name, prop).toBe('string');
    }
    expect(props.checked?.description).toMatch(/When omitted the switch is uncontrolled/);
    expect(props.size?.defaultValue?.value).toBe('md');
    expect(props.size?.type.name).toBe('enum');
    const sizes = props.size?.type.value.map(({ value }: { value: string }) => normalize(value));
    expect(sizes).toEqual(['sm', 'md', 'lg']);
    expect(Object.keys(props).sort()).toEqual(
      [...Object.keys(switchControls), 'id', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className'].sort()
    );
  });
});

describe('Tooltip metadata contract', () => {
  const controls: Record<string, string> = { content: 'text', children: 'false', side: 'select', className: 'text' };

  it('annotates exactly content, children, side and className with one control each', () => {
    const file = ast(source('atoms/tooltip/types.ts'));
    const properties = ownProps(file, ['TooltipProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(controls));
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(Boolean(property.questionToken), `Tooltip.${name} optionality`).toBe(
        name === 'side' || name === 'className'
      );
      const tags = ts.getJSDocTags(property);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment));
      expect(values('control'), `Tooltip.${name} control`).toEqual([controls[name]]);
      expect(values('default'), `Tooltip.${name} default`).toEqual(name === 'side' ? ['top'] : []);
      if (name === 'children') {
        expect(values('controlReason')[0]).toMatch(/ReactElement trigger is not serializable.*Default.*Sides/);
      }
    }
  });

  it('declares a standalone props type without native inheritance, ref or asChild', () => {
    const file = ast(source('atoms/tooltip/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'TooltipProps');
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing TooltipProps declaration');
    }
    // A plain type literal: no inherited native or Radix props, so no ref, asChild or open state.
    expect(ts.isTypeLiteralNode(alias.type)).toBe(true);
    const members = ts.isTypeLiteralNode(alias.type)
      ? alias.type.members.map((member) => member.name?.getText(file))
      : [];
    expect(members).toEqual(Object.keys(controls));
  });

  it('extracts required content/children, the ordered side choices and its top default', () => {
    const doc = parser.parse(source('atoms/tooltip/Tooltip.tsx')).find((item) => item.displayName === 'Tooltip');
    if (!doc) {
      throw new Error('Missing docgen for Tooltip');
    }
    const { props } = doc;
    expect(Object.keys(props).sort()).toEqual(['children', 'className', 'content', 'side']);
    expect(props.content).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(props.content?.type.name).toBe('string');
    expect(props.children).toMatchObject({ required: true, tags: { control: 'false' } });
    expect(props.side).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(props.side?.type.value?.map((item: { value: string }) => normalize(item.value))).toEqual([
      'top',
      'right',
      'bottom',
      'left'
    ]);
    expect(normalize(props.side?.defaultValue?.value)).toBe('top');
    expect(props.className).toMatchObject({ required: false, tags: { control: 'text' } });
    expect(props.className?.description).toMatch(/Appearance overrides are unsupported/);
  });
});

describe('ProgressBar passive metadata contract', () => {
  const controls: Record<string, string> = {
    size: 'select',
    edge: 'boolean',
    value: 'number',
    label: 'text',
    valueText: 'text',
    variant: 'select',
    color: 'text'
  };

  it('annotates every own declaration, including both size/edge union branches, with one control', () => {
    const file = ast(source('atoms/progress-bar/types.ts'));
    const properties = ownProps(file, ['ProgressBarProps', 'ProgressBarSizeProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'size',
      'edge',
      'size',
      'edge',
      'value',
      'label',
      'valueText',
      'variant',
      'color'
    ]);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const directives = tags.filter((tag) => tag.tagName.text === 'control');
      expect(directives, `ProgressBar.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(directives[0]?.comment)).toBe(controls[name]);
      if (!property.questionToken) {
        expect(
          tags.some((tag) => tag.tagName.text === 'default'),
          `${name}: required must not invent @default`
        ).toBe(false);
      }
    }
    // D7: the lg branch requires size="lg" and narrows edge to false.
    const lg = properties.filter((property) => property.name.getText(file) === 'size')[1];
    expect(lg?.questionToken).toBeUndefined();
    expect(lg?.type?.getText(file)).toBe("'lg'");
    expect(properties.filter((property) => property.name.getText(file) === 'edge')[1]?.type?.getText(file)).toBe(
      'false'
    );
  });

  it('omits exactly the Radix- and contract-owned div props and exposes no ref or asChild', () => {
    const file = ast(source('atoms/progress-bar/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'ProgressBarNativeProps'
    );
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing ProgressBarNativeProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual([
      'children',
      'color',
      'role',
      'aria-valuemin',
      'aria-valuemax',
      'aria-valuenow',
      'aria-valuetext',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'dangerouslySetInnerHTML'
    ]);
    expect(alias.type.getText(file)).toMatch(/ComponentPropsWithoutRef<'div'>/);
    expect(alias.type.getText(file)).not.toMatch(/\bref\b|ComponentPropsWithRef|asChild/);
  });

  it('keeps the existing CVA defaults and makes custom fill paint opt-in', () => {
    // Track and fill defaults merge into one map; size is sm in both configs.
    expect(defaults(source('atoms/progress-bar/types.ts'), true)).toEqual({
      size: 'sm',
      edge: 'false',
      variant: 'default',
      customColor: 'false'
    });
  });

  it('extracts the required value, optional own rows, real defaults and documented native rows', () => {
    const doc = parser
      .parse(source('atoms/progress-bar/ProgressBar.tsx'))
      .find((item) => item.displayName === 'ProgressBar');
    if (!doc) {
      throw new Error('Missing docgen for ProgressBar');
    }
    const { props } = doc;
    expect(props.value).toMatchObject({ required: true, tags: { control: 'number' } });
    expect(props.value?.defaultValue ?? null).toBeNull();
    expect(props.value?.description).toMatch(/clamp to 0–100.*non-finite values are indeterminate/s);
    for (const prop of ['label', 'valueText', 'color']) {
      expect(props[prop], prop).toMatchObject({ required: false, tags: { control: 'text' } });
      expect(props[prop]?.type.name, prop).toBe('string');
      expect(props[prop]?.defaultValue ?? null, prop).toBeNull();
    }
    expect(props.label?.description).toMatch(/When omitted, empty or\s+whitespace-only.*decorative/s);
    expect(props.valueText?.description).toMatch(/When omitted.*"45%"/s);
    expect(props.color?.description).toMatch(/Opaque six-digit sRGB hex.*for a flat fill in the default variant/s);
    expect(props.color?.description).toMatch(/Omitted or invalid colors preserve preset paint.*Muted ignores color/);
    expect(props.size).toMatchObject({ required: false, tags: { control: 'select\nselect', default: 'sm' } });
    expect(props.size?.type.value?.map((item: { value: string }) => normalize(item.value))).toEqual(['sm', 'lg']);
    expect(props.size?.defaultValue?.value).toBe('sm');
    expect(props.variant).toMatchObject({ required: false, tags: { control: 'select', default: 'default' } });
    expect(props.variant?.type.value?.map((item: { value: string }) => normalize(item.value))).toEqual([
      'default',
      'muted'
    ]);
    expect(props.edge).toMatchObject({ required: false, tags: { control: 'boolean\nboolean', default: 'false' } });
    expect(props.edge?.type.name).toBe('boolean');
    expect(props.edge?.defaultValue?.value).toBe('false');
    for (const prop of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(props[prop], `ProgressBar native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'max', 'getValueLabel', 'aria-label', 'aria-hidden']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Textarea native control metadata contract', () => {
  it('annotates exactly the optional variant as a select with the actual default', () => {
    const file = ast(source('atoms/textarea/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'TextareaVariant'
    );
    expect(alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined).toBe(
      "'default' | 'code' | 'prose'"
    );
    const properties = ownProps(file, ['TextareaProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(['variant']);
    const [variant] = properties;
    expect(variant?.questionToken, 'Textarea.variant stays optional').toBeTruthy();
    expect(variant?.type?.getText(file)).toBe('TextareaVariant');
    const tags = variant ? ts.getJSDocTags(variant) : [];
    const controls = tags.filter((tag) => tag.tagName.text === 'control');
    expect(controls).toHaveLength(1);
    expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe('select');
    const defaultTag = tags.find((tag) => tag.tagName.text === 'default');
    expect(ts.getTextOfJSDocComment(defaultTag?.comment)).toBe('default');
    expect(defaults(source('atoms/textarea/types.ts'), true)).toEqual({ variant: 'default' });
    expect(defaults(source('atoms/textarea/useTextarea.ts'), false)).toEqual({ variant: 'default' });
  });

  it('omits exactly children from the native textarea props and adds no asChild', () => {
    const file = ast(source('atoms/textarea/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'TextareaNativeProps'
    );
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing TextareaNativeProps declaration');
    }
    expect(normalize(alias.type.getText(file))).toBe("Omit<ComponentPropsWithoutRef<'textarea'>, 'children'>");
    expect(readFileSync(source('atoms/textarea/Textarea.tsx'), 'utf8')).toMatch(
      /forwardRef<HTMLTextAreaElement, TextareaProps>/
    );
  });

  it('extracts the variant enum, its default and only the documented native rows', () => {
    const doc = parser.parse(source('atoms/textarea/Textarea.tsx')).find((item) => item.displayName === 'Textarea');
    if (!doc) {
      throw new Error('Missing docgen for Textarea');
    }
    const { props } = doc;
    expect(props.variant).toMatchObject({ required: false, tags: { control: 'select', default: 'default' } });
    expect(normalize(props.variant?.defaultValue?.value)).toBe('default');
    expect(props.variant?.type.name).toBe('enum');
    for (const prop of [
      'id',
      'name',
      'rows',
      'placeholder',
      'disabled',
      'readOnly',
      'required',
      'maxLength',
      'aria-invalid',
      'aria-describedby',
      'className'
    ]) {
      expect(props[prop], `Textarea native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'ref', 'asChild', 'dangerouslySetInnerHTML', 'style', 'onClick', 'size']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Input text-control metadata contract', () => {
  it('keeps public unions and annotates selects, decorative icon and loading boolean', () => {
    const file = ast(source('atoms/input/types.ts'));
    const union = (name: string) => {
      const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === name);
      return alias && ts.isTypeAliasDeclaration(alias) ? alias.type.getText(file) : undefined;
    };
    expect(union('InputSize')).toBe("'md' | 'sm'");
    expect(union('InputVariant')).toBe("'default' | 'code'");
    expect(union('InputType')).toBe("'text' | 'email' | 'password' | 'search' | 'tel' | 'url' | 'number'");
    const properties = ownProps(file, ['InputProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'size',
      'variant',
      'type',
      'icon',
      'loading'
    ]);
    const constants: Record<string, string | undefined> = {
      size: 'md',
      variant: 'default',
      type: 'text',
      icon: undefined,
      loading: 'false'
    };
    for (const property of properties) {
      const name = property.name.getText(file);
      expect(property.questionToken, `Input.${name} stays optional`).toBeTruthy();
      const tags = ts.getJSDocTags(property);
      const controls = tags.filter((tag) => tag.tagName.text === 'control');
      expect(controls, `Input.${name} control`).toHaveLength(1);
      expect(ts.getTextOfJSDocComment(controls[0]?.comment)).toBe(
        name === 'icon' ? 'false' : name === 'loading' ? 'boolean' : 'select'
      );
      // An absent icon renders nothing: an absence rule, not a fixed default value.
      const defaultTag = tags.find((tag) => tag.tagName.text === 'default');
      expect(ts.getTextOfJSDocComment(defaultTag?.comment), `Input.${name} @default`).toBe(constants[name]);
    }
    const iconReason = ts
      .getJSDocTags(properties[3] as ts.PropertySignature)
      .find((tag) => tag.tagName.text === 'controlReason');
    expect(ts.getTextOfJSDocComment(iconReason?.comment)).toMatch(/Non-serializable ReactNode.*WithIcon/);
    expect(exportedStoryNames(ast(source('atoms/input/Input.stories.tsx')))).toContain('WithIcon');
  });

  it('omits exactly the native size, type and children from the forwarded input props', () => {
    const file = ast(source('atoms/input/types.ts'));
    const alias = file.statements.find(
      (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'InputNativeProps'
    );
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing InputNativeProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const members = node.typeArguments[1];
        if (members && ts.isUnionTypeNode(members)) {
          omitted.push(...members.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['size', 'type', 'children']);
    expect(alias.type.getText(file)).toMatch(/ComponentPropsWithoutRef<'input'>/);
    expect(alias.type.getText(file)).not.toMatch(/asChild/);
  });

  it('binds the CVA defaults to the documented md/default presets', () => {
    expect(defaults(source('atoms/input/types.ts'), true)).toEqual({
      size: 'md',
      variant: 'default',
      icon: 'false',
      loading: 'false'
    });
    expect(defaults(source('atoms/input/useInput.ts'), false)).toEqual({
      size: 'md',
      variant: 'default',
      type: 'text',
      loading: 'false'
    });
  });

  it('extracts the select choices, real defaults, the icon row and only the documented native rows', () => {
    const doc = parser.parse(source('atoms/input/Input.tsx')).find((item) => item.displayName === 'Input');
    if (!doc) {
      throw new Error('Missing docgen for Input');
    }
    const { props } = doc;
    const choices = (prop: string) =>
      props[prop]?.type.value?.map((item: { value: string }) => normalize(item.value)).sort();
    expect(props.size).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(choices('size')).toEqual(['md', 'sm']);
    expect(normalize(props.size?.defaultValue?.value)).toBe('md');
    expect(props.variant).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(choices('variant')).toEqual(['code', 'default']);
    expect(normalize(props.variant?.defaultValue?.value)).toBe('default');
    expect(props.type).toMatchObject({ required: false, tags: { control: 'select' } });
    expect(choices('type')).toEqual(['email', 'number', 'password', 'search', 'tel', 'text', 'url']);
    expect(normalize(props.type?.defaultValue?.value)).toBe('text');
    expect(props.icon).toMatchObject({ required: false, tags: { control: 'false' } });
    expect(props.icon?.defaultValue ?? null).toBeNull();
    expect(props.icon?.description).toMatch(/No icon is rendered when omitted/);
    expect(props.loading).toMatchObject({ required: false, tags: { control: 'boolean', default: 'false' } });
    expect(props.loading?.type.name).toBe('boolean');
    expect(normalize(props.loading?.defaultValue?.value)).toBe('false');
    expect(props.loading?.description).toMatch(/stays editable.*consumer owns status announcements/s);
    for (const prop of ['id', 'name', 'placeholder', 'disabled', 'readOnly', 'required', 'className']) {
      expect(props[prop], `Input native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of ['children', 'asChild', 'onChange', 'style', 'tone', 'invalid', 'onValueChange']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Slider interactive metadata contract', () => {
  const sliderControls: Record<string, string> = {
    label: 'text',
    value: 'number',
    defaultValue: 'number',
    onValueChange: 'false',
    onValueCommit: 'false',
    min: 'number',
    max: 'number',
    step: 'number',
    valueText: 'false',
    disabled: 'boolean',
    name: 'text'
  };

  it('annotates every own prop with one control, concrete false-control reasons and constant-only defaults', () => {
    const file = ast(source('atoms/slider/types.ts'));
    const properties = ownProps(file, ['SliderProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual(Object.keys(sliderControls));
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tagName: string) =>
        tags.filter((tag) => tag.tagName.text === tagName).map((tag) => ts.getTextOfJSDocComment(tag.comment));
      expect(Boolean(property.questionToken), `Slider.${name} optionality`).toBe(name !== 'label');
      expect(values('control'), `Slider.${name} control`).toEqual([sliderControls[name]]);
      expect(values('controlReason').length, `Slider.${name} reason`).toBe(sliderControls[name] === 'false' ? 1 : 0);
    }
    const reasons = properties.flatMap((property) =>
      ts
        .getJSDocTags(property)
        .filter((tag) => tag.tagName.text === 'controlReason')
        .map((tag) => ts.getTextOfJSDocComment(tag.comment) ?? '')
    );
    const stories = exportedStoryNames(ast(source('atoms/slider/Slider.stories.tsx')));
    for (const reason of reasons) {
      const named = /see the (\w+) story/.exec(reason)?.[1];
      expect(named && stories.includes(named), reason).toBe(true);
    }
  });

  it('binds the documented constant defaults to the hook bindings', () => {
    expect(defaults(source('atoms/slider/useSlider.ts'), false)).toEqual({
      min: '0',
      max: '100',
      step: '1',
      disabled: 'false'
    });
  });

  it('omits exactly the contract span props and exposes no ref or asChild', () => {
    const file = ast(source('atoms/slider/types.ts'));
    const alias = file.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'SliderProps');
    if (!alias || !ts.isTypeAliasDeclaration(alias)) {
      throw new Error('Missing SliderProps declaration');
    }
    const omitted: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isTypeReferenceNode(node) && node.typeName.getText(file) === 'Omit' && node.typeArguments) {
        const union = node.typeArguments[1];
        if (union && ts.isUnionTypeNode(union)) {
          omitted.push(...union.types.map((member) => normalize(member.getText(file))));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(alias.type);
    expect(omitted).toEqual(['children', 'defaultValue', 'dir', 'onChange']);
    expect(alias.type.getText(file)).toMatch(/ComponentPropsWithoutRef<'span'>/);
    expect(alias.type.getText(file)).not.toMatch(/ComponentPropsWithRef|asChild/);
  });

  it('extracts required label, numeric bounds with defaults, callbacks and only the documented native rows', () => {
    const doc = parser.parse(source('atoms/slider/Slider.tsx')).find((item) => item.displayName === 'Slider');
    if (!doc) {
      throw new Error('Missing docgen for Slider');
    }
    const { props } = doc;
    expect(props.label).toMatchObject({ required: true, tags: { control: 'text' } });
    expect(props.label?.type.name).toBe('string');
    for (const [prop, value] of [
      ['min', '0'],
      ['max', '100'],
      ['step', '1']
    ] as const) {
      expect(props[prop], prop).toMatchObject({ required: false, tags: { control: 'number' } });
      expect(props[prop]?.type.name, prop).toBe('number');
      expect(props[prop]?.defaultValue?.value, prop).toBe(value);
    }
    expect(props.disabled?.defaultValue?.value).toBe('false');
    for (const prop of ['value', 'defaultValue', 'valueText', 'name', 'onValueChange', 'onValueCommit']) {
      expect(props[prop], prop).toMatchObject({ required: false });
      expect(props[prop]?.defaultValue ?? null, prop).toBeNull();
    }
    // The parser parenthesizes optional function types; the signatures stay scalar.
    expect(props.onValueChange?.type.name).toBe('((value: number) => void)');
    expect(props.onValueCommit?.type.name).toBe('((value: number) => void)');
    expect(props.valueText?.type.name).toBe('((value: number) => string)');
    for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
      expect(props[prop], `Slider native ${prop} must remain available in autodocs`).toBeDefined();
    }
    for (const prop of [
      'ref',
      'asChild',
      'children',
      'dir',
      'onChange',
      'orientation',
      'inverted',
      'style',
      'onClick'
    ]) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('Indicator first-wave metadata contract', () => {
  const controls: Record<string, string> = {
    children: 'false',
    tone: 'select',
    size: 'select',
    position: 'select',
    variant: 'select',
    count: 'number',
    max: 'number',
    badgeIcon: 'select'
  };
  const constants: Record<string, string> = {
    variant: 'dot',
    tone: 'danger',
    size: 'sm',
    position: 'top-right',
    max: '99'
  };
  const parts: { name: string; native: string[]; own: string[] }[] = [
    {
      name: 'Indicator',
      native: ['id', 'title', 'dir', 'aria-describedby', 'className', 'onClick', 'onKeyDown', 'onFocus', 'onBlur'],
      own: ['children', 'tone', 'size', 'position', 'variant', 'count', 'max', 'badgeIcon']
    }
  ];

  it('annotates every own union declaration and binds false-control reasons to real stories', () => {
    const file = ast(source('atoms/indicator/types.ts'));
    const properties = ownProps(file, ['IndicatorBranch', 'IndicatorProps']);
    expect(properties).toHaveLength(16);
    expect([...new Set(properties.map((property) => property.name.getText(file)))].sort()).toEqual(
      Object.keys(controls).sort()
    );
    const stories = ast(source('atoms/indicator/Indicator.stories.tsx'));
    const names = exportedStoryNames(stories);
    const observedDefaults: Record<string, string> = {};
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tag: string) =>
        tags.filter((item) => item.tagName.text === tag).map((item) => ts.getTextOfJSDocComment(item.comment));
      expect(values('control'), name).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        const reason = values('controlReason')[0] ?? '';
        expect(reason, name).not.toBe('');
        expect(
          names.some((story) => reason.includes(story)),
          name
        ).toBe(true);
      }
      for (const value of values('default')) {
        expect(value, name).toBe(constants[name]);
        if (value !== undefined) {
          observedDefaults[name] = value;
        }
      }
    }
    expect(observedDefaults).toEqual(constants);
    expect(stories.getText()).not.toMatch(/\bargTypes\s*:|\bplay\s*:/);
  });

  it('extracts exact public and approved native rows without leaking internal or forbidden props', () => {
    const extracted = parser.parse(source('atoms/indicator/Indicator.tsx'));
    for (const { name, native, own } of parts) {
      const doc = extracted.find((item) => item.displayName === name);
      if (!doc) {
        throw new Error('Missing real docgen for ' + name);
      }
      expect(Object.keys(doc.props).sort(), name).toEqual([...own, ...native].sort());
      expect(doc.props.children, name).toMatchObject({ required: true });
      for (const prop of own) {
        const tags: Record<string, unknown> = doc.props[prop]?.tags ?? {};
        const directives = String(tags.control ?? '')
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean);
        expect([...new Set(directives)], name + '.' + prop).toEqual([controls[prop]]);
        if (controls[prop] === 'false') {
          expect(typeof tags.controlReason).toBe('string');
          expect(tags.controlReason).toBeTruthy();
        }
      }
      if (name === 'Indicator') {
        for (const prop of own) {
          expect(normalize(doc.props[prop]?.defaultValue?.value ?? ''), name + '.' + prop).toBe(constants[prop] ?? '');
        }
      }
    }
  });
});

describe('Panel first-wave metadata contract', () => {
  const controls: Record<string, string> = {
    children: 'false',
    variant: 'select',
    tone: 'select',
    accentEdge: 'select',
    fill: 'boolean'
  };
  const constants: Record<string, string> = { variant: 'default', tone: 'surface-1', fill: 'false' };
  const parts: { name: string; native: string[]; own: string[] }[] = [
    {
      name: 'Panel',
      native: ['id', 'title', 'dir', 'aria-describedby', 'className'],
      own: ['children', 'variant', 'tone', 'accentEdge', 'fill']
    },
    { name: 'PanelHeader', native: ['id', 'title', 'dir', 'aria-describedby', 'className'], own: ['children'] },
    { name: 'PanelBody', native: ['id', 'title', 'dir', 'aria-describedby', 'className'], own: ['children'] },
    { name: 'PanelFooter', native: ['id', 'title', 'dir', 'aria-describedby', 'className'], own: ['children'] }
  ];

  it('annotates every own union declaration and binds false-control reasons to real stories', () => {
    const file = ast(source('molecules/panel/types.ts'));
    const properties = ownProps(file, ['PanelProps', 'PanelHeaderProps', 'PanelBodyProps', 'PanelFooterProps']);
    expect(properties).toHaveLength(8);
    expect([...new Set(properties.map((property) => property.name.getText(file)))].sort()).toEqual(
      Object.keys(controls).sort()
    );
    const stories = ast(source('molecules/panel/Panel.stories.tsx'));
    const names = exportedStoryNames(stories);
    const observedDefaults: Record<string, string> = {};
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tag: string) =>
        tags.filter((item) => item.tagName.text === tag).map((item) => ts.getTextOfJSDocComment(item.comment));
      expect(values('control'), name).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        const reason = values('controlReason')[0] ?? '';
        expect(reason, name).not.toBe('');
        expect(
          names.some((story) => reason.includes(story)),
          name
        ).toBe(true);
      }
      for (const value of values('default')) {
        expect(value, name).toBe(constants[name]);
        if (value !== undefined) {
          observedDefaults[name] = value;
        }
      }
    }
    expect(observedDefaults).toEqual(constants);
    expect(stories.getText()).not.toMatch(/\bargTypes\s*:|\bplay\s*:/);
  });

  it('extracts the optional start-only Panel accent edge with no fabricated default', () => {
    const doc = parser.parse(source('molecules/panel/Panel.tsx')).find((item) => item.displayName === 'Panel');
    expect(doc?.props.accentEdge).toMatchObject({
      required: false,
      type: { name: 'enum', value: [{ value: '"start"' }] },
      tags: { control: 'select' }
    });
    expect(doc?.props.accentEdge?.defaultValue).toBeNull();
  });

  it('extracts exact public and approved native rows without leaking internal or forbidden props', () => {
    const extracted = parser.parse(source('molecules/panel/Panel.tsx'));
    for (const { name, native, own } of parts) {
      const doc = extracted.find((item) => item.displayName === name);
      if (!doc) {
        throw new Error('Missing real docgen for ' + name);
      }
      expect(Object.keys(doc.props).sort(), name).toEqual([...own, ...native].sort());
      expect(doc.props.children, name).toMatchObject({ required: true });
      for (const prop of own) {
        const tags: Record<string, unknown> = doc.props[prop]?.tags ?? {};
        const directives = String(tags.control ?? '')
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean);
        expect([...new Set(directives)], name + '.' + prop).toEqual([controls[prop]]);
        if (controls[prop] === 'false') {
          expect(typeof tags.controlReason).toBe('string');
          expect(tags.controlReason).toBeTruthy();
        }
      }
      if (name === 'Panel') {
        for (const prop of own) {
          expect(normalize(doc.props[prop]?.defaultValue?.value ?? ''), name + '.' + prop).toBe(constants[prop] ?? '');
        }
      }
    }
  });
});

describe('Collapsible first-wave metadata contract', () => {
  const controls: Record<string, string> = {
    open: 'boolean',
    defaultOpen: 'boolean',
    onOpenChange: 'false',
    children: 'false',
    disabled: 'boolean',
    actions: 'false',
    padding: 'select',
    presence: 'select',
    motion: 'select'
  };
  const constants: Record<string, string> = {
    defaultOpen: 'false',
    disabled: 'false',
    padding: 'md',
    presence: 'unmount',
    motion: 'default'
  };
  const parts: { name: string; native: string[]; own: string[] }[] = [
    {
      name: 'Collapsible',
      native: ['id', 'title', 'dir', 'aria-describedby', 'className'],
      own: ['open', 'defaultOpen', 'onOpenChange', 'children', 'disabled']
    },
    {
      name: 'CollapsibleTrigger',
      native: [
        'id',
        'title',
        'dir',
        'aria-describedby',
        'className',
        'onClick',
        'onKeyDown',
        'onFocus',
        'onBlur',
        'aria-label',
        'aria-labelledby'
      ],
      own: ['children', 'motion']
    },
    {
      name: 'CollapsibleHeader',
      native: ['id', 'title', 'dir', 'aria-describedby', 'className'],
      own: ['children', 'actions']
    },
    {
      name: 'CollapsibleContent',
      native: ['title', 'dir', 'aria-describedby', 'className', 'role', 'aria-label', 'aria-labelledby'],
      own: ['children', 'padding', 'presence']
    }
  ];

  it('annotates every own union declaration and binds false-control reasons to real stories', () => {
    const file = ast(source('molecules/collapsible/types.ts'));
    const properties = ownProps(file, [
      'ControlledDisclosure',
      'UncontrolledDisclosure',
      'CollapsibleProps',
      'CollapsibleHeaderProps',
      'CollapsibleTriggerProps',
      'CollapsibleContentProps'
    ]);
    expect(properties).toHaveLength(15);
    expect([...new Set(properties.map((property) => property.name.getText(file)))].sort()).toEqual(
      Object.keys(controls).sort()
    );
    const stories = ast(source('molecules/collapsible/Collapsible.stories.tsx'));
    const names = exportedStoryNames(stories);
    const observedDefaults: Record<string, string> = {};
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tag: string) =>
        tags.filter((item) => item.tagName.text === tag).map((item) => ts.getTextOfJSDocComment(item.comment));
      expect(values('control'), name).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        const reason = values('controlReason')[0] ?? '';
        expect(reason, name).not.toBe('');
        expect(
          names.some((story) => reason.includes(story)),
          name
        ).toBe(true);
      }
      for (const value of values('default')) {
        expect(value, name).toBe(constants[name]);
        if (value !== undefined) {
          observedDefaults[name] = value;
        }
      }
    }
    expect(observedDefaults).toEqual(constants);
    expect(stories.getText()).not.toMatch(/\bargTypes\s*:|\bplay\s*:/);
  });

  it('extracts exact public and approved native rows without leaking internal or forbidden props', () => {
    const extracted = parser.parse(source('molecules/collapsible/Collapsible.tsx'));
    for (const { name, native, own } of parts) {
      const doc = extracted.find((item) => item.displayName === name);
      if (!doc) {
        throw new Error('Missing real docgen for ' + name);
      }
      expect(Object.keys(doc.props).sort(), name).toEqual([...own, ...native].sort());
      expect(doc.props.children, name).toMatchObject({ required: true });
      for (const prop of own) {
        const tags: Record<string, unknown> = doc.props[prop]?.tags ?? {};
        const directives = String(tags.control ?? '')
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean);
        expect([...new Set(directives)], name + '.' + prop).toEqual([controls[prop]]);
        if (controls[prop] === 'false') {
          expect(typeof tags.controlReason).toBe('string');
          expect(tags.controlReason).toBeTruthy();
        }
      }
      for (const prop of own) {
        expect(normalize(doc.props[prop]?.defaultValue?.value ?? ''), name + '.' + prop).toBe(constants[prop] ?? '');
      }
    }
  });
});

describe('Chip metadata contract', () => {
  const chipControls: Record<string, string> = {
    children: 'false',
    icon: 'false',
    pressed: 'boolean',
    defaultPressed: 'boolean',
    onPressedChange: 'false',
    mode: 'select',
    disabled: 'boolean',
    href: 'text',
    'aria-current': 'false',
    external: 'boolean',
    newTabText: 'text'
  };
  const chipDefaults: Record<string, string> = {
    mode: 'toggle',
    defaultPressed: 'false',
    disabled: 'false',
    external: 'false',
    newTabText: '(opens in a new tab)'
  };
  // Own declarations that docgen merges into a union row whose first declaration is React's AriaAttributes: the
  // Storybook propFilter drops that row, so it appears in neither the Docs table nor Controls (plan section 5.2).
  const chipMergedNativeRows = ['aria-current'];
  const chipRows = Object.keys(chipControls).filter((name) => !chipMergedNativeRows.includes(name));

  it('annotates every non-never own prop with one control and only actual constant defaults', () => {
    const file = ast(source('atoms/chip/types.ts'));
    const declarations = new Map<string, ts.PropertySignature[]>();
    for (const property of ownProps(file, [
      'ChipCommonProps',
      'ChipPressedProps',
      'ChipToggleProps',
      'ChipStaticProps',
      'ChipLinkProps'
    ])) {
      if (property.type?.getText(file) === 'never') {
        continue;
      }
      const name = normalize(property.name.getText(file));
      declarations.set(name, [...(declarations.get(name) ?? []), property]);
    }
    expect([...declarations.keys()].sort()).toEqual(Object.keys(chipControls).sort());
    for (const [name, properties] of declarations) {
      const values = (tagName: string) =>
        properties.flatMap((property) =>
          ts
            .getJSDocTags(property)
            .filter((tag) => tag.tagName.text === tagName)
            .map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim())
        );
      expect([...new Set(values('control'))], `Chip.${name} control`).toEqual([chipControls[name]]);
      expect([...new Set(values('default'))], `Chip.${name} default`).toEqual(
        chipDefaults[name] ? [chipDefaults[name]] : []
      );
      if (chipControls[name] === 'false') {
        expect(values('controlReason')[0], `Chip.${name} reason`).toMatch(
          name === 'aria-current'
            ? /native unions of all three modes.*LinkCurrent story\.$/
            : /Non-serializable.*stor(?:y|ies)\.$/
        );
      }
    }
  });

  it('binds the documented defaults to CVA, the hook and Radix', () => {
    expect(defaults(source('atoms/chip/types.ts'), true)).toEqual({ mode: 'toggle' });
    expect(defaults(source('atoms/chip/useChip.ts'), false)).toEqual({
      defaultPressed: 'false',
      external: 'false',
      newTabText: '(opens in a new tab)'
    });
  });

  it('extracts the union rows, real defaults and only the documented native rows', () => {
    const doc = parser.parse(source('atoms/chip/Chip.tsx')).find((item) => item.displayName === 'Chip');
    if (!doc) {
      throw new Error('Missing docgen for Chip');
    }
    const { props } = doc;
    for (const prop of chipRows) {
      const control = chipControls[prop];
      expect(props[prop], `Chip.${prop}`).toMatchObject({ required: prop === 'children', tags: { control } });
      expect(normalize(props[prop]?.defaultValue?.value ?? ''), `Chip.${prop} default`).toBe(chipDefaults[prop] ?? '');
    }
    for (const prop of chipMergedNativeRows) {
      expect(props[prop], `Chip.${prop} is filtered out of the Storybook rows`).toBeUndefined();
    }
    expect(props.mode?.type.raw, 'mode enum').toBe('"link" | "toggle" | "static"');
    expect(
      new Set((props.mode?.type.value as { value: string }[] | undefined)?.map((row) => row.value)),
      'mode values'
    ).toEqual(new Set(['"toggle"', '"static"', '"link"']));
    expect(props.href?.type.name, 'href type').toBe('string');
    for (const prop of ['pressed', 'defaultPressed', 'disabled', 'external']) {
      expect(props[prop]?.type.name, prop).toBe('boolean');
    }
    expect(Object.keys(props).sort()).toEqual(
      [...chipRows, 'id', 'title', 'name', 'onClick', 'aria-describedby', 'className', 'target', 'rel'].sort()
    );
    for (const prop of ['type', 'value', 'asChild', 'aria-pressed', 'data-state', 'chipVariants', 'chipIconVariants']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });

  it(
    'keeps the narrowed aria-current tags on the unfiltered merged row that the Storybook filter drops',
    () => {
      const { propFilter: _projectFilter, ...unfiltered } = config.typescript?.reactDocgenTypescriptOptions ?? {};
      const scoped = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), unfiltered);
      const doc = scoped.parse(source('atoms/chip/Chip.tsx')).find((item) => item.displayName === 'Chip');
      const row = doc?.props['aria-current'];
      if (!row) {
        throw new Error('Missing unfiltered aria-current row for Chip');
      }
      // The merged row is the union of the three modes' native types and keeps the link branch's own annotation.
      expect(row.parent?.name).toBe('AriaAttributes');
      expect(row.required).toBe(false);
      expect(row.defaultValue).toBeNull();
      expect(row.tags).toMatchObject({ control: 'false' });
      expect((row.tags as Record<string, string> | undefined)?.controlReason).toMatch(
        /native unions of all three modes.*LinkCurrent story\.$/
      );
      expect(row.description).toContain('Marks the link as the current item');
      expect(row.declarations?.some((declaration) => declaration.fileName.endsWith('atoms/chip/types.ts'))).toBe(true);
    },
    heavyDocgenTimeoutMs
  );

  it('exports exactly the contract stories', () => {
    expect(exportedStoryNames(ast(source('atoms/chip/Chip.stories.tsx')))).toEqual([
      'Default',
      'WithIcon',
      'Pressed',
      'Controlled',
      'Disabled',
      'Static',
      'PulsoStaticCompositions',
      'Link',
      'ExternalLink',
      'LinkCurrent',
      'LinkCurrentWithIcon',
      'StaticInList',
      'CustomAccent'
    ]);
  });
});

describe('Inherited native prop context regression', () => {
  it.each(['raw', 'configured'] as const)(
    '%s parsing preserves instantiated DOM handler targets in normal export order',
    (mode) => {
      const options = mode === 'configured' ? { ...config.typescript?.reactDocgenTypescriptOptions } : {};
      const scoped = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), options);
      const cases: { path: string; parts: [string, string][] }[] = [
        {
          path: 'molecules/popover/Popover.tsx',
          parts: [
            ['PopoverTrigger', 'HTMLButtonElement'],
            ['PopoverContent', 'HTMLDivElement']
          ]
        },
        ...(existsSync(source('molecules/collapsible/Collapsible.tsx'))
          ? [
              {
                path: 'molecules/collapsible/Collapsible.tsx',
                parts: [['CollapsibleTrigger', 'HTMLButtonElement'] satisfies [string, string]]
              }
            ]
          : [])
      ];
      for (const sample of cases) {
        const extracted = scoped.parse(source(sample.path));
        for (const [name, target] of sample.parts) {
          const doc = extracted.find((item) => item.displayName === name);
          expect(doc, name).toBeDefined();
          for (const handler of ['onClick', 'onKeyDown', 'onFocus', 'onBlur']) {
            if (mode === 'configured' && name.startsWith('Popover') && handler !== 'onClick') {
              continue;
            }
            expect.soft(doc?.props[handler]?.type.name, name + '.' + handler).toContain(target);
          }
        }
      }
    }
  );
});

describe('PreviewFrame metadata contract', () => {
  it('annotates own props with supported controls, false-control reasons and actual defaults', () => {
    const file = ast(source('organisms/preview-frame/types.ts'));
    const properties = ownProps(file, ['PreviewFrameProps']);
    expect(properties.map((property) => property.name.getText(file))).toEqual([
      'children',
      'ratio',
      'variant',
      'safeArea',
      'zones',
      'figureCaption',
      'actions',
      'footer'
    ]);
    const controls = Object.fromEntries(
      properties.map((property) => {
        const tags = ts.getJSDocTags(property);
        const control = tags.find((tag) => tag.tagName.text === 'control');
        const reason = tags.find((tag) => tag.tagName.text === 'controlReason');
        return [property.name.getText(file), [ts.getTextOfJSDocComment(control?.comment), !!reason] as const];
      })
    );
    expect(controls).toEqual({
      children: ['false', true],
      ratio: ['number', false],
      variant: ['select', false],
      safeArea: ['boolean', false],
      zones: ['false', true],
      figureCaption: ['text', false],
      actions: ['false', true],
      footer: ['false', true]
    });
  });

  it('extracts own rows, the closed variant enum and only documented native rows', () => {
    const doc = parser
      .parse(source('organisms/preview-frame/PreviewFrame.tsx'))
      .find((item) => item.displayName === 'PreviewFrame');
    if (!doc) {
      throw new Error('Missing docgen for PreviewFrame');
    }
    const { props } = doc;
    expect(props.ratio?.type.name).toBe('number');
    expect(props.variant?.type.name).toBe('enum');
    expect(props.safeArea?.defaultValue?.value).toBe('true');
    for (const prop of [
      'id',
      'title',
      'dir',
      'lang',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'className'
    ]) {
      expect(props[prop], `PreviewFrame native ${prop} must remain documented`).toBeDefined();
    }
    for (const prop of ['ref', 'asChild', 'dangerouslySetInnerHTML', 'style', 'onClick']) {
      expect(props[prop], prop).toBeUndefined();
    }
  });
});

describe('CommunityCard metadata contract', () => {
  const imageControls = { src: 'text', alt: 'text', width: 'number', height: 'number' };
  const controls: Record<string, string> = {
    title: 'text',
    level: 'select',
    eyebrow: 'text',
    children: 'false',
    className: 'text',
    ...imageControls
  };
  const parts: { name: string; native: string[]; own: string[] }[] = [
    {
      name: 'CommunityCard',
      // TerminalCard pattern: the protected Omit strips style; only documented native article rows remain.
      native: ['id', 'dir', 'lang', 'aria-describedby', 'onClick'],
      own: ['title', 'level', 'eyebrow', 'children', 'className']
    },
    { name: 'CommunityCardMark', native: [], own: ['children', 'className'] },
    { name: 'CommunityCardAction', native: [], own: ['children', 'className'] },
    { name: 'CommunityCardMarkImage', native: [], own: Object.keys(imageControls) }
  ];

  it('annotates every own declaration and binds false-control reasons to real stories', () => {
    const file = ast(source('molecules/community-card/types.ts'));
    const properties = ownProps(
      file,
      parts.map(({ name }) => `${name}Props`)
    );
    expect(properties).toHaveLength(13);
    expect([...new Set(properties.map((property) => property.name.getText(file)))].sort()).toEqual(
      Object.keys(controls).sort()
    );
    const stories = ast(source('molecules/community-card/CommunityCard.stories.tsx'));
    const names = exportedStoryNames(stories);
    for (const property of properties) {
      const name = property.name.getText(file);
      const tags = ts.getJSDocTags(property);
      const values = (tag: string) =>
        tags.filter((item) => item.tagName.text === tag).map((item) => ts.getTextOfJSDocComment(item.comment));
      expect(values('control'), name).toEqual([controls[name]]);
      if (controls[name] === 'false') {
        const reason = values('controlReason')[0] ?? '';
        expect(reason, name).not.toBe('');
        expect(
          names.some((story) => reason.includes(story)),
          name
        ).toBe(true);
      }
      if (!property.questionToken) {
        expect(
          tags.some((item) => item.tagName.text === 'default'),
          `${name} required default`
        ).toBe(false);
      }
    }
    expect(names).toEqual([
      'Default',
      'WithImageMark',
      'WithMarkImagePart',
      'WithDecorativeMarkImagePart',
      'MarkImageFit',
      'WithWordmarkMark',
      'DecorativeMark',
      'WithoutEyebrow',
      'WithButton',
      'WithLink',
      'HeadingRanks',
      'LongContent',
      'LongEyebrow',
      'Widths',
      'PulsoCommunity',
      'PulsoCommunityNarrow',
      'GrafitoCommunity'
    ]);
    expect(stories.getText()).toMatch(/title: 'Molecules\/CommunityCard'/);
    expect(stories.getText()).not.toMatch(/\bargTypes\s*:|\bplay\s*:/);
  });

  it('extracts required parts, the finite level enum and only documented native article rows', () => {
    const extracted = parser.parse(source('molecules/community-card/CommunityCard.tsx'));
    for (const { name, native, own } of parts) {
      const doc = extracted.find((item) => item.displayName === name);
      if (!doc) {
        throw new Error('Missing real docgen for ' + name);
      }
      expect(Object.keys(doc.props).sort(), name).toEqual([...own, ...native].sort());
    }
    const doc = extracted.find((item) => item.displayName === 'CommunityCard');
    expect(doc).toBeDefined();
    expect(doc?.props.title).toMatchObject({ required: true, type: { name: 'string' }, defaultValue: null });
    expect(doc?.props.eyebrow).toMatchObject({ required: false, type: { name: 'string' }, defaultValue: null });
    expect(doc?.props.level).toMatchObject({
      required: false,
      defaultValue: { value: '3' },
      tags: { control: 'select' }
    });
    expect(doc?.props.level?.type.value.map(({ value }: { value: string }) => normalize(value))).toEqual([
      '2',
      '3',
      '4',
      '5',
      '6'
    ]);
    expect(doc?.props.children).toMatchObject({ required: false, tags: { control: 'false' } });
    expect(doc?.props.className).toMatchObject({
      required: false,
      type: { name: 'string' },
      defaultValue: null,
      tags: { control: 'text' }
    });
    for (const part of ['CommunityCardMark', 'CommunityCardAction']) {
      const partDoc = extracted.find((item) => item.displayName === part);
      expect(partDoc?.props.children, part).toMatchObject({ required: true, tags: { control: 'false' } });
      expect(partDoc?.props.className, part).toMatchObject({ required: false, tags: { control: 'text' } });
    }
    const image = extracted.find(({ displayName }) => displayName === 'CommunityCardMarkImage');
    for (const [name, control] of Object.entries(imageControls)) {
      expect(image?.props[name], name).toMatchObject({
        required: true,
        defaultValue: null,
        type: { name: control === 'text' ? 'string' : 'number' },
        tags: { control }
      });
    }
    expect(defaults(source('molecules/community-card/useCommunityCard.ts'), false)).toEqual({ level: '3' });
    expect(publicAPI.CommunityCard).toBeDefined();
    expect(publicAPI.CommunityCardMark).toBeDefined();
    expect(publicAPI.CommunityCardAction).toBeDefined();
    expect(publicAPI.CommunityCardMarkImage).toBeDefined();
    for (const name of [
      'useCommunityCard',
      'useCommunityCardMark',
      'useCommunityCardMarkImage',
      'useCommunityCardAction',
      'communityCardVariants',
      'communityCardBandVariants',
      'communityCardTopRowVariants',
      'communityCardMarkVariants',
      'communityCardMarkImageVariants',
      'communityCardTitleVariants',
      'communityCardBodyVariants',
      'communityCardActionVariants',
      'CommunityCardNativeProps'
    ]) {
      expect(name in publicAPI, name).toBe(false);
    }
  });
});

describe('ArticleFeature metadata contract', () => {
  const afControls: Record<string, string> = {
    description: 'text',
    title: 'text',
    href: 'text',
    asChild: 'boolean',
    level: 'select',
    eyebrow: 'text',
    detail: 'text',
    actionLabel: 'text',
    children: 'false',
    className: 'text',
    coverWord: 'text',
    coverMark: 'false',
    badge: 'text'
  };
  const coverOnly = ['coverWord', 'coverMark', 'badge'];
  const afDefaults: Record<string, string> = { asChild: 'false', level: '3' };

  it('annotates every own prop on both union branches and the cover with one control and only constant defaults', () => {
    const file = ast(source('molecules/article-feature/types.ts'));
    const declarations = new Map<string, ts.PropertySignature[]>();
    for (const property of ownProps(file, [
      'ArticleFeatureLinkProps',
      'ArticleFeatureSlottedProps',
      'ArticleFeatureCoverProps'
    ])) {
      if (property.type?.getText(file) === 'never') {
        continue;
      }
      const name = property.name.getText(file);
      declarations.set(name, [...(declarations.get(name) ?? []), property]);
    }
    expect([...declarations.keys()].sort()).toEqual(Object.keys(afControls).sort());
    for (const [name, properties] of declarations) {
      const values = (tagName: string) =>
        properties.flatMap((property) =>
          ts
            .getJSDocTags(property)
            .filter((tag) => tag.tagName.text === tagName)
            .map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim())
        );
      expect([...new Set(values('control'))], `ArticleFeature.${name} control`).toEqual([afControls[name]]);
      expect([...new Set(values('default'))], `ArticleFeature.${name} default`).toEqual(
        afDefaults[name] ? [afDefaults[name]] : []
      );
      if (afControls[name] === 'false') {
        expect(values('controlReason')[0], `ArticleFeature.${name} reason`).toMatch(/Non-serializable/);
      }
    }
  });

  it('binds the branch defaults to the hook and keeps the recipes free of defaultVariants', () => {
    expect(defaults(source('molecules/article-feature/types.ts'), true)).toEqual({});
    expect(defaults(source('molecules/article-feature/useArticleFeature.ts'), false)).toEqual({
      asChild: 'false',
      level: '3'
    });
  });

  it('extracts the two-branch union, required href versus asChild, and only documented native anchor rows', () => {
    const extracted = parser.parse(source('molecules/article-feature/ArticleFeature.tsx'));
    const card = extracted.find(({ displayName }) => displayName === 'ArticleFeature');
    if (!card) {
      throw new Error('Missing docgen for ArticleFeature');
    }
    const { props } = card;
    expect(props.title, 'ArticleFeature.title').toMatchObject({ required: true });
    expect(props.href?.type.name, 'ArticleFeature.href type').toBe('string');
    expect(props.asChild?.type.name, 'ArticleFeature.asChild merged branch type').toBe('boolean');
    expect(normalize(props.asChild?.defaultValue?.value), 'ArticleFeature.asChild default').toBe('false');
    expect(
      [...new Set((props.level?.type.value as { value: string }[] | undefined)?.map((row) => normalize(row.value)))],
      'ArticleFeature.level values'
    ).toEqual(['2', '3', '4', '5', '6']);
    expect(normalize(props.level?.defaultValue?.value), 'ArticleFeature.level default').toBe('3');
    for (const [name, control] of Object.entries(afControls)) {
      if (coverOnly.includes(name)) {
        // Cover-only fields stay on the cover part; the root row must not exist.
        expect(props[name], name).toBeUndefined();
        continue;
      }
      const extractedControl = (props[name]?.tags as Record<string, string> | undefined)?.control;
      expect(
        extractedControl?.split('\n').every((value) => value === control),
        `ArticleFeature.${name} control tags`
      ).toBe(true);
    }
    expect((props.children?.tags as Record<string, string> | undefined)?.controlReason).toMatch(/Non-serializable/);
    // The whole-card anchor keeps native naming, placement and navigation rows documented.
    for (const name of [
      'id',
      'dir',
      'lang',
      'target',
      'rel',
      'aria-describedby',
      'aria-label',
      'aria-labelledby',
      'onClick'
    ]) {
      expect(props[name], `ArticleFeature native ${name} must remain documented`).toBeDefined();
    }
    for (const name of ['role', 'tabIndex', 'style', 'ref', 'useArticleFeature', 'articleFeatureVariants']) {
      expect(props[name], name).toBeUndefined();
    }
    expect(Object.keys(props).sort()).toEqual(
      [
        ...Object.keys(afControls).filter((name) => !coverOnly.includes(name)),
        'id',
        'dir',
        'lang',
        'target',
        'rel',
        'aria-describedby',
        'aria-label',
        'aria-labelledby',
        'onClick'
      ].sort()
    );
  });

  it('extracts the cover part rows without promoting native or private rows', () => {
    const extracted = parser.parse(source('molecules/article-feature/ArticleFeature.tsx'));
    const cover = extracted.find(({ displayName }) => displayName === 'ArticleFeatureCover');
    if (!cover) {
      throw new Error('Missing docgen for ArticleFeatureCover');
    }
    const { props } = cover;
    expect(Object.keys(props).sort()).toEqual(['badge', 'children', 'className', 'coverMark', 'coverWord']);
    expect(props.coverMark).toMatchObject({
      required: false,
      defaultValue: null,
      tags: { control: 'false', controlReason: expect.stringContaining('GenerativeCoverWithMark') }
    });
    expect((props.coverWord?.tags as Record<string, string> | undefined)?.control).toBe('text');
    expect((props.badge?.tags as Record<string, string> | undefined)?.control).toBe('text');
    expect((props.children?.tags as Record<string, string> | undefined)?.control).toBe('false');
    expect((props.children?.tags as Record<string, string> | undefined)?.controlReason).toMatch(/Non-serializable/);
    expect((props.className?.tags as Record<string, string> | undefined)?.control).toBe('text');
    for (const name of ['href', 'asChild', 'title', 'level', 'articleFeatureCoverVariants']) {
      expect(props[name], name).toBeUndefined();
    }
  });

  it('exports exactly the contract stories', () => {
    expect(exportedStoryNames(ast(source('molecules/article-feature/ArticleFeature.stories.tsx')))).toEqual([
      'Default',
      'PulsoGlass',
      'AsChildLink',
      'GenerativeCover',
      'GenerativeCoverWithMark',
      'MediaCover',
      'ContextRow',
      'DetailOnly',
      'WithActionLabel',
      'LongContent',
      'Widths',
      'ReducedMotion'
    ]);
  });
});

it('extracts PhotoFrame placement and finish as optional enums without changing native image props (PF6-05)', {
  timeout: heavyDocgenTimeoutMs
}, () => {
  const props = parser
    .parse(source('atoms/photo-frame/PhotoFrame.tsx'))
    .find((doc) => doc.displayName === 'PhotoFrame')?.props;
  for (const [name, fallback, options] of [
    ['captionPlacement', 'below', ['below', 'overlay']],
    ['variant', 'default', ['accented', 'default', 'framed']]
  ] as const) {
    const prop = props?.[name];
    expect(prop, name).toMatchObject({
      required: false,
      tags: { control: 'select' },
      defaultValue: { value: fallback }
    });
    expect(prop?.type.name, name).toBe('enum');
    expect(prop?.type.value.map(({ value }: { value: string }) => normalize(value)).sort(), name).toEqual(options);
  }
  expect(props?.captionPlacement?.description).toContain('auto');
  expect(props?.variant?.description).toContain('Pulso');
  expect(props?.src?.required).toBe(true);
  expect(props?.alt?.required).toBe(true);
  expect(props?.onError).toBeDefined();
  expect(props?.ref).toBeUndefined();
});
