import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import manifest from '../package.json' with { type: 'json' };
import { pulsoParityTokens } from '../packages/tokens/tests/fixtures/pulso-parity.mjs';
import { cssBlock, cssRuleOpening } from './lib/css-block.mjs';
import { focusShadowDeclaration } from './lib/focus-shadow.mjs';
import { packReleaseSet } from './lib/pack-packages.mjs';
import { chromePath, withBuiltDocs, withPilotBrowser } from './lib/pilot-browser.mjs';

// Build first. Network installs are isolated; allow up to six minutes per React version.
// No workspace links, source aliases, skipped declaration checks, or permanent dependencies.
const root = fileURLToPath(new URL('../', import.meta.url));
const versions = {
  '18.3.1': ['18.3.12', '18.3.1'],
  '19.3.0': [manifest.devDependencies['@types/react'], manifest.devDependencies['@types/react-dom']]
};
const pulsoSelector = (utility) => `:root[data-eg-register=pulso] .${utility.replace(/[^\w-]/g, '\\$&')}`;
const heroCapSelector = `${pulsoSelector(
  '[:root[data-eg-register=pulso]_&>.eg-heading]:[font-size:min(var(--text-title-show),var(--text-display-show))]'
)} > .eg-heading`;
const heroStartSelector = pulsoSelector('[@media(width>860px)]:[:root[data-eg-register=pulso]_&]:[align-self:start]');
function run(cwd, command, args, timeout) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(' ')} failed (${result.error ?? result.signal}):\n${result.stdout}\n${result.stderr}`
  );
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }
  return result.stdout.trim();
}

// The local native fixture needs a real layout engine and trusted key events, not jsdom geometry.
async function checkCountdownBrowser(context, fixture) {
  const executable = process.env.EGDEV_CHROME_BIN ?? 'google-chrome';
  const version = spawnSync(executable, ['--version'], { encoding: 'utf8', timeout: 5000 });
  if (version.error?.code === 'ENOENT' && !process.env.EGDEV_CHROME_BIN) {
    context.skip('Chrome unavailable for the native Countdown layout check (set EGDEV_CHROME_BIN)');
    return;
  }
  assert.equal(version.status, 0, `Chrome version check failed: ${version.error ?? version.stderr}`);
  const profile = join(fixture, 'chrome');
  const env = { ...process.env };
  env.XDG_CONFIG_HOME = profile;
  env.XDG_CACHE_HOME = profile;
  const chrome = spawn(
    executable,
    [
      '--headless=new',
      '--remote-debugging-pipe',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-component-update',
      `--user-data-dir=${profile}`,
      'about:blank'
    ],
    { env, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] }
  );
  const errors = [];
  chrome.stderr.setEncoding('utf8').on('data', (chunk) => errors.push(chunk));
  const exited = once(chrome, 'exit');
  const commands = chrome.stdio[3];
  commands.on('error', (error) => errors.push(error.message));
  const replies = chrome.stdio[4];
  const responses = replies.setEncoding('utf8')[Symbol.asyncIterator]();
  let buffer = '';
  let id = 0;
  let sessionId;
  let pendingMethod;
  let timeout;
  const deadline = new Promise((_, reject) => {
    timeout = setTimeout(
      () => reject(new Error(`Chrome did not answer ${pendingMethod}:\n${errors.join('').slice(-2000)}`)),
      15_000
    );
  });
  async function send(method, params = {}) {
    pendingMethod = method;
    commands.write(`${JSON.stringify({ id: ++id, method, params, sessionId })}\0`);
    for (;;) {
      const boundary = buffer.indexOf('\0');
      if (boundary < 0) {
        const chunk = await Promise.race([responses.next(), deadline]);
        assert.ok(!chunk.done, `Chrome closed the CDP pipe before ${method}:\n${errors.join('')}`);
        buffer += chunk.value;
        continue;
      }
      const response = JSON.parse(buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 1);
      if (response.id === id) {
        assert.equal(response.error, undefined, `${method}: ${JSON.stringify(response.error)}`);
        return response.result;
      }
    }
  }
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    assert.equal(result.exceptionDetails, undefined, result.exceptionDetails?.exception?.description);
    return result.result.value;
  }
  async function press(key, windowsVirtualKeyCode) {
    const event = { key, code: key, windowsVirtualKeyCode };
    // Enter carries a carriage return in Chromium, which triggers the button's native activation.
    const text = key === 'Enter' ? '\r' : undefined;
    await send('Input.dispatchKeyEvent', { ...event, type: text ? 'keyDown' : 'rawKeyDown', text });
    await send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
  }
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const { frameTree } = await send('Page.getFrameTree');
    await send('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: readFileSync(join(fixture, 'countdown-native.html'), 'utf8')
    });
    const layout = await evaluate(`(() => {
      const verify = (ok, message) => { if (!ok) throw new Error(message); };
      const pixel = document.createElement('canvas').getContext('2d');
      const luminance = (color) => {
        pixel.fillStyle = color;
        pixel.fillRect(0, 0, 1, 1);
        return Array.from(pixel.getImageData(0, 0, 1, 1).data).slice(0, 3).reduce((sum, value, index) => {
          const channel = value / 255;
          const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
          return sum + linear * [0.2126, 0.7152, 0.0722][index];
        }, 0);
      };
      const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return Array.from(document.querySelectorAll('[data-layout]'), (host) => {
        const kind = host.dataset.layout;
        const timer = host.querySelector('[role=timer]');
        const action = host.querySelector('button');
        const date = host.querySelector('time');
        verify(action && date && host.querySelectorAll('time').length === 1, kind + ': expected one action and one date');
        const row = action.parentElement;
        verify(timer.nextElementSibling === row && action.nextElementSibling === date, kind + ': action/date order');
        const box = row.getBoundingClientRect();
        const button = action.getBoundingClientRect();
        const time = date.getBoundingClientRect();
        verify(Math.abs(button.left - box.left) < 1 && Math.abs(time.right - box.right) < 1, kind + ': logical edges');
        verify(kind === 'wide' ? button.right < time.left && time.top < button.bottom : time.top > button.bottom, kind + ': incorrect wrap');
        const range = document.createRange();
        range.selectNodeContents(date);
        const lines = Array.from(range.getClientRects());
        verify(lines.every((line) => line.left >= box.left - 1 && line.right <= box.right + 1) && row.scrollWidth <= row.clientWidth, kind + ': date overflow');
        verify(kind !== 'long' || lines.length > 1, 'Long date must wrap its text');
        const dateContrast = contrast(luminance(getComputedStyle(date).color), luminance(getComputedStyle(host).backgroundColor));
        const buttonContrast = contrast(luminance(getComputedStyle(action).color), luminance(getComputedStyle(action).backgroundColor));
        verify(dateContrast >= 4.5 && buttonContrast >= 4.5, kind + ': insufficient text contrast');
        return { kind, width: box.width, lines: lines.length, dateContrast, buttonContrast };
      });
    })()`);
    assert.equal(layout.length, 3);
    const restingShadow = await evaluate(`getComputedStyle(document.getElementById('wide-action')).boxShadow`);
    await evaluate(
      `document.getElementById('wide-action').addEventListener('click', (event) => { document.body.dataset.activated = String(event.isTrusted); })`
    );
    await press('Tab', 9);
    assert.equal(await evaluate('document.activeElement.id'), 'before');
    await press('Tab', 9);
    assert.equal(await evaluate('document.activeElement.id'), 'wide-action');
    assert.equal(await evaluate(`document.activeElement.matches(':focus-visible')`), true);
    assert.notEqual(
      await evaluate('getComputedStyle(document.activeElement).boxShadow'),
      restingShadow,
      'Focus ring must paint'
    );
    await press('Enter', 13);
    assert.equal(await evaluate('document.body.dataset.activated'), 'true');
    await press('Tab', 9);
    assert.equal(await evaluate('document.activeElement.id'), 'narrow-action', 'No extra timer or date stop');
    context.diagnostic(JSON.stringify({ chrome: version.stdout.trim(), layout, keyboardFocusAndActivation: true }));
  } finally {
    clearTimeout(timeout);
    chrome.kill('SIGKILL');
    commands.destroy();
    replies.destroy();
    chrome.stderr.destroy();
    await exited;
  }
}

const consumer = `
import { ColorSwatchGroup } from '@egdev/ui';
import type { ColorSwatchGroupOption, ColorSwatchGroupProps } from '@egdev/ui';
import { LanguageSwitcher } from '@egdev/ui';
import type { LanguageSwitcherItem, LanguageSwitcherProps } from '@egdev/ui';
import { ShortcutRecorder } from '@egdev/ui';
import type { ShortcutModifier, ShortcutRecorderMessages, ShortcutRecorderProps, ShortcutRecorderValue } from '@egdev/ui';
const colorSwatchOptions: ColorSwatchGroupOption[] = [
  { value: '#Aa00BB', label: 'Purple' },
  { value: '#001122', label: 'Dark', disabled: true },
  { value: 'var(--unsafe)', label: 'Unsafe' },
  { value: '#aa00bb', label: 'Duplicate' }
];
export const colorSwatchProps: ColorSwatchGroupProps = {
  label: 'Accent', options: colorSwatchOptions, value: '#aa00bb',
  customLabel: 'Custom color', onValueChange: (value: string) => { void value; },
  id: 'packed-color-swatches', dir: 'rtl', 'aria-describedby': 'accent-hint', className: 'w-full mt-2'
};
export function ColorSwatchGroupSamples() { return createElement(ColorSwatchGroup, colorSwatchProps); }
export function compactColorSwatchGroupSample() {
  return createElement(ColorSwatchGroup, { ...colorSwatchProps, id: 'packed-compact-color-swatches', size: 'sm', hideValue: true });
}
// @ts-expect-error Only md and sm are supported.
const colorSwatchInvalidSize: ColorSwatchGroupProps = { ...colorSwatchProps, size: 'lg' };
// @ts-expect-error Hiding the current value takes a boolean.
const colorSwatchInvalidHideValue: ColorSwatchGroupProps = { ...colorSwatchProps, hideValue: 'true' };
// @ts-expect-error A visible localized group label is required.
const colorSwatchMissingLabel: ColorSwatchGroupProps = { options: [], value: '#123456', onValueChange: () => {} };
// @ts-expect-error A controlled value is required.
const colorSwatchMissingValue: ColorSwatchGroupProps = { label: 'Accent', options: [], onValueChange: () => {} };
// @ts-expect-error A user-change callback is required.
const colorSwatchMissingChange: ColorSwatchGroupProps = { label: 'Accent', options: [], value: '#123456' };
// @ts-expect-error Options require a visible name.
const colorSwatchOptionNoLabel: ColorSwatchGroupOption = { value: '#123456' };
// @ts-expect-error Uncontrolled selection is not supported.
const colorSwatchDefault: ColorSwatchGroupProps = { ...colorSwatchProps, defaultValue: '#123456' };
// @ts-expect-error Consumers own form serialization.
const colorSwatchName: ColorSwatchGroupProps = { ...colorSwatchProps, name: 'accent' };
// @ts-expect-error Native form validation is not part of the contract.
const colorSwatchRequired: ColorSwatchGroupProps = { ...colorSwatchProps, required: true };
// @ts-expect-error The component owns its children.
const colorSwatchChildren: ColorSwatchGroupProps = { ...colorSwatchProps, children: 'Extra' };
// @ts-expect-error The fieldset's group semantics are protected.
const colorSwatchRole: ColorSwatchGroupProps = { ...colorSwatchProps, role: 'region' };
// @ts-expect-error The visible legend owns the group name.
const colorSwatchAriaLabel: ColorSwatchGroupProps = { ...colorSwatchProps, 'aria-label': 'Other' };
// @ts-expect-error The visible legend owns the group name.
const colorSwatchAriaLabelledBy: ColorSwatchGroupProps = { ...colorSwatchProps, 'aria-labelledby': 'other' };
// @ts-expect-error Inline appearance is not supported.
const colorSwatchStyle: ColorSwatchGroupProps = { ...colorSwatchProps, style: { color: 'red' } };
// @ts-expect-error The component owns its change event.
const colorSwatchOnChange: ColorSwatchGroupProps = { ...colorSwatchProps, onChange: () => {} };
// @ts-expect-error Raw HTML cannot replace the component's controls.
const colorSwatchHtml: ColorSwatchGroupProps = { ...colorSwatchProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error A root ref is not part of this API.
const colorSwatchRef: ColorSwatchGroupProps = { ...colorSwatchProps, ref: null };
// @ts-expect-error Slot composition is not supported.
const colorSwatchSlot: ColorSwatchGroupProps = { ...colorSwatchProps, asChild: true };
// @ts-expect-error The internal hook is not public.
type ColorSwatchPrivateHook = (typeof import('@egdev/ui'))['useColorSwatchGroup'];
export type ColorSwatchNegatives = [typeof colorSwatchMissingLabel, typeof colorSwatchMissingValue, typeof colorSwatchMissingChange, typeof colorSwatchOptionNoLabel, typeof colorSwatchDefault, typeof colorSwatchName, typeof colorSwatchRequired, typeof colorSwatchChildren, typeof colorSwatchRole, typeof colorSwatchAriaLabel, typeof colorSwatchAriaLabelledBy, typeof colorSwatchStyle, typeof colorSwatchOnChange, typeof colorSwatchHtml, typeof colorSwatchRef, typeof colorSwatchSlot, typeof colorSwatchInvalidSize, typeof colorSwatchInvalidHideValue, ColorSwatchPrivateHook];
import { createAccentTheme } from '@egdev/tokens/accent';
import type { CSSProperties } from 'react';
export const packedAccentTheme = createAccentTheme(' #123456 ');
export const packedDefaultAccentTheme = createAccentTheme(null);
export const packedAccentHost = createElement('div', { style: packedAccentTheme.variables as CSSProperties }, 'Scoped accent');
function accentTypeNegatives() {
  // @ts-expect-error The public helper accepts only a string, null or undefined.
  createAccentTheme(123);
  // @ts-expect-error The returned variable map is immutable.
  packedAccentTheme.variables['--color-fg-brand-default'] = 'red';
}
void accentTypeNegatives;
import { AppIcon } from '@egdev/ui';
import type { AppIconProps, AppIconSize } from '@egdev/ui';
import { Pixel } from '@egdev/ui';
import type { PixelProps, PixelState } from '@egdev/ui';
import { StepMeter } from '@egdev/ui';
import type { StepMeterProps } from '@egdev/ui';
import { Prose } from '@egdev/ui';
import type { ProseProps, ProseSize, ProseTone } from '@egdev/ui';
import { EmptyState } from '@egdev/ui';
import type { EmptyStateLevel, EmptyStateProps } from '@egdev/ui';
import { Breadcrumb } from '@egdev/ui';
import type { BreadcrumbItem, BreadcrumbProps } from '@egdev/ui';
import { DetailHeader } from '@egdev/ui';
import type { DetailHeaderLink, DetailHeaderMessages, DetailHeaderMetadataItem, DetailHeaderProps } from '@egdev/ui';
import { Pagination } from '@egdev/ui';
import type { PaginationMessages, PaginationProps } from '@egdev/ui';
import { Embed } from '@egdev/ui';
import type { EmbedProps } from '@egdev/ui';
import { NotesBoard, NotesBoardSide, NotesBoardList } from '@egdev/ui';
import type { NotesBoardProps, NotesBoardSideProps, NotesBoardListProps } from '@egdev/ui';
import { BlogGrid, BlogGridArchive, BlogGridFeature, BlogGridRow, BlogGridRows } from '@egdev/ui';
import type { BlogGridProps, BlogGridArchiveProps, BlogGridFeatureProps, BlogGridRowProps, BlogGridRowsProps } from '@egdev/ui';
import { LiveBandField, LiveBandList, LiveBandRow, LiveBandRows, LiveBandStreams, LiveBandVod } from '@egdev/ui';
import type { LiveBandFieldProps, LiveBandListProps, LiveBandRowProps, LiveBandRowsProps, LiveBandStreamsProps, LiveBandVodProps } from '@egdev/ui';
import { ChapterBreak } from '@egdev/ui';
import type { ChapterBreakProps } from '@egdev/ui';
import { LabStage } from '@egdev/ui';
import type { LabStageProps } from '@egdev/ui';
import { Closing } from '@egdev/ui';
import type { ClosingProps } from '@egdev/ui';
import { Hero } from '@egdev/ui';
import type { HeroProps } from '@egdev/ui';
import { SectionNav } from '@egdev/ui';
import type { SectionNavItem, SectionNavProps } from '@egdev/ui';
import { NowStrip } from '@egdev/ui';
import type { NowStripProps } from '@egdev/ui';
import { Footer, FooterBrand, FooterLegal, FooterMotto, FooterNavigation, FooterSocial } from '@egdev/ui';
import type { FooterProps, FooterBrandProps, FooterLegalProps, FooterMottoProps, FooterNavigationProps, FooterNavigationItem, FooterNavigationLevel, FooterRegister, FooterSocialProps } from '@egdev/ui';
import { TopBar, TopBarBrand, TopBarEnd, TopBarMobileTrigger, TopBarSearchCompact, TopBarSearchFull, TopBarUserMenu } from '@egdev/ui';
import type { TopBarItem, TopBarMobileNavigation, TopBarPartProps, TopBarProps } from '@egdev/ui';
import { SectionShell } from '@egdev/ui';
import type { SectionShellProps, SectionShellRegister } from '@egdev/ui';
const sectionRegisters: SectionShellRegister[] = ['pro', 'show', 'flood', 'deep', 'grafito'];
export const sectionProps: SectionShellProps = { children: 'Content', 'aria-label': 'Packed section', id: 'packed-section' };
export function SectionShellSamples() {
  return createElement(Fragment, null, ...sectionRegisters.map((register) => createElement(SectionShell, { ...sectionProps, key: register, register, wrap: register !== 'deep' })));
}
// @ts-expect-error Protected role.
const sectionRole: SectionShellProps = { ...sectionProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const sectionStyle: SectionShellProps = { ...sectionProps, style: { color: 'red' } };
// @ts-expect-error Raw HTML is protected.
const sectionHtml: SectionShellProps = { ...sectionProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error Register is a closed set.
const sectionInvalid: SectionShellProps = { ...sectionProps, register: 'unknown' };
export function SectionShellHeightSamples() {
  return createElement(Fragment, null,
    createElement(SectionShell, { ...sectionProps, id: 'omitted' }),
    createElement(SectionShell, { ...sectionProps, id: 'viewport', height: 'viewport' }),
    createElement(SectionShell, {
      ...sectionProps, ...{ 'data-zone': 'recordings' }, id: 'content', height: 'content', 'aria-label': 'Archive'
    })
  );
}
// @ts-expect-error Height is a finite section sizing policy, not a CSS length.
const sectionLength: SectionShellProps = { ...sectionProps, height: '100dvh' };
// @ts-expect-error Height does not accept a numeric dimension.
const sectionNumeric: SectionShellProps = { ...sectionProps, height: 420 };
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogCancel, AlertDialogAction } from '@egdev/ui';
import type { AlertDialogProps, AlertDialogContentProps } from '@egdev/ui';
import { AppShell, appShellVariants, CalendarGrid, calendarGridVariants, CommandPalette, Dialog, DialogTrigger, DialogContent, DialogClose, TabBar, tabBarVariants } from '@egdev/ui';
import type { CommandPaletteProps, CommandPaletteItem, CommandPaletteMessages, CommandPaletteFiltering } from '@egdev/ui';
import type { AppShellMessages, AppShellProps, TabBarItem, TabBarMessages, TabBarProps } from '@egdev/ui';
import type { CalendarGridDay, CalendarGridEntry, CalendarGridMessages, CalendarGridProps } from '@egdev/ui';
// @ts-expect-error Internal hook is not public.
type TabBarPrivateHook = (typeof import('@egdev/ui'))['useTabBar'];
// @ts-expect-error Internal part recipe is not public.
type TabBarPrivateRecipe = (typeof import('@egdev/ui'))['tabBarLinkVariants'];
export type TabBarPrivateNegatives = [TabBarPrivateHook, TabBarPrivateRecipe];
export const tabBarItems: TabBarItem[] = [{ id: 'inbox', label: 'Inbox', href: '#inbox', icon: 'compass', count: 250, 'aria-current': 'page' }];
export const tabBarMessages: TabBarMessages = { pendingCount: (count) => count + ' pending' };
export const tabBarProps: TabBarProps = { label: 'Main', items: tabBarItems, messages: tabBarMessages };
export const tabBarSample = createElement(TabBar, tabBarProps);
export const tabBarRecipe = tabBarVariants();
// @ts-expect-error Internal hook is not public.
type AppShellPrivateHook = (typeof import('@egdev/ui'))['useAppShell'];
// @ts-expect-error Internal part recipe is not public.
type AppShellPrivateRecipe = (typeof import('@egdev/ui'))['appShellSkipRowVariants'];
export type AppShellPrivateNegatives = [AppShellPrivateHook, AppShellPrivateRecipe];
export const appShellMessages: AppShellMessages = { skipToContent: 'Skip to content' };
export const appShellProps: AppShellProps = { children: 'Content', messages: appShellMessages, className: 'min-h-full' };
export const appShellSample = createElement(AppShell, appShellProps);
export const appShellSlots = Object.keys(appShellVariants).sort();
export const appShellSwitchingSide = appShellVariants.side({ arrangement: 'switching' });
// @ts-expect-error children is required.
const appShellMissingChildren: AppShellProps = { sideNavigation: null };
// @ts-expect-error role is owned by the shell.
const appShellRole: AppShellProps = { children: 'Body', role: 'main' };
// @ts-expect-error AppShell v0.1 exposes no layout prop.
const appShellLayout: AppShellProps = { children: 'Body', layout: 'switching' };
// @ts-expect-error AppShell v0.1 exposes no asChild.
const appShellAsChild: AppShellProps = { children: 'Body', asChild: true };
export type AppShellNegatives = [typeof appShellMissingChildren, typeof appShellRole, typeof appShellLayout, typeof appShellAsChild];
// @ts-expect-error Internal move model is not public.
type CalendarGridPrivateHook = (typeof import('@egdev/ui'))['useCalendarGrid'];
export type CalendarGridPrivateNegatives = CalendarGridPrivateHook;
export const calendarGridEntries: CalendarGridEntry[] = [{ id: 'clips', label: 'Clips', meta: '10:00 · Done', href: '#clips', status: 'done', movable: true }];
export const calendarGridDays: CalendarGridDay[] = [{ date: '2026-10-05', label: 'Monday, October 5', weekday: 'Mon', dayNumber: '5', entries: calendarGridEntries, 'aria-current': 'date', past: false, acceptsEntries: true }];
export const calendarGridMessages: CalendarGridMessages = { today: 'Today', noEntries: 'No entries', addEntry: (day) => 'Add entry on ' + day, moveEntry: (entry) => 'Move ' + entry, moveTo: 'Move to', entryMoved: (entry, day) => entry + ' moved to ' + day };
export const calendarGridProps: CalendarGridProps = { label: 'Week of October 5', items: calendarGridDays, messages: calendarGridMessages, level: 3 };
export const calendarGridSample = createElement(CalendarGrid, calendarGridProps);
export const calendarGridRecipe = calendarGridVariants();
import type { DialogProps, DialogTriggerProps, DialogContentProps, DialogCloseProps } from '@egdev/ui';
import { Table } from '@egdev/ui';
import type { TableColumn, TableProps, TableRow, TableSort, TableSortDirection, TableColumnFormat, TableVariant, TableSize, TableMaxHeight, TableMessages } from '@egdev/ui';
import { GaugeGroup } from '@egdev/ui';
import type { GaugeGroupItems, GaugeGroupProps, GaugeGroupRing, GaugeGroupSize } from '@egdev/ui';
import { PhotoFrame } from '@egdev/ui';
import type { PhotoFrameProps, PhotoFrameRatio, PhotoFrameVariant, PhotoFrameFocalPoint, PhotoFrameFit, PhotoFrameCaptionPlacement } from '@egdev/ui';
import { Menu, menuVariants, cn } from '@egdev/ui';
import type { MenuProps, MenuEntry, MenuActionItem, MenuLinkItem, MenuSeparatorItem, MenuLabelItem, MenuSubmenuItem, MenuTone, MenuAlign, MenuSide } from '@egdev/ui';
import { createElement, createRef, forwardRef, Fragment } from 'react';
import type { ChangeEvent, ComponentProps, ComponentPropsWithoutRef, ComponentRef, ReactElement } from 'react';
import { ToastProvider, useToast } from '@egdev/ui';
import { ArticleFeature, ArticleFeatureCover, AspectRatio, AttachmentField, Avatar, Badge, Button, ButtonGroup, Carousel, Checkbox, Chip, ChipGroup, Cluster, CommunityCard, CommunityCardAction, CommunityCardMark, CommunityCardMarkImage, Countdown, Divider, Dropzone, Field, FieldMessage, Gauge, Grid, GridItem, Heading, Icon, IconButton, Input, Kbd, Label, Link, ListItem, ListItemActions, ListItemBody, ListItemContent, ListItemFooter, ListItemLeading, ListItemMedia, ListItemMeta, ListItemTitle, ListItemTrailing, Logo, MeterRow, ModuleCard, NavList, Notice, NowCard, NowCardBody, NowCardDetail, NowCardFooter, PageHeader, Popover, PopoverClose, PopoverContent, PopoverTrigger, PreviewFrame, ProgressBar, ProjectCard, ProjectCardCode, ProjectCardFooter, ProjectCardTags, PullQuote, RadioGroup, SearchTrigger, SectionHeader, Select, SelectTile, Skeleton, Slider, Slot, Slottable, SocialLinks, Spinner, Stack, Stat, StatusDot, Surface, Switch, Tabs, TerminalCard, TerminalCardBar, TerminalCardList, Text, Textarea, Timeline, TipCard, Toggle, Tooltip, VisuallyHidden, badgeVariants, chipVariants, dropzoneVariants, navListVariants, noticeVariants, progressBarVariants, radioGroupVariants, sliderVariants, statVariants, surfaceVariants, tabsVariants, tooltipVariants } from '@egdev/ui';
import type {
  ArticleFeatureCoverProps,
  AttachmentFieldMessages,
  AttachmentFieldProps,
  AttachmentItemInfo,
  AttachmentRejection,
  AttachmentRejectionReason,
  ArticleFeatureLevel,
  ArticleFeatureLinkProps,
  ArticleFeatureProps,
  ArticleFeatureSlottedProps,
  AspectRatioProps,
  AvatarProps,
  AvatarSize,
  BadgeProps,
  BadgeTone,
  BadgeVariant,
  ButtonGroupProps,
  ButtonGroupVariant,
  ButtonProps,
  ButtonSize,
  ButtonVariant,
  CarouselItem,
  CarouselMessages,
  CarouselProps,
  CheckboxCheckedState,
  CheckboxProps,
  ChipMode,
  ChipProps,
  ChipGroupOption,
  ChipGroupProps,
  ChipGroupType,
  CountdownProps,
  CountdownSize,
  CountdownTone,
  CountdownUnits,
  DividerOrientation,
  DividerProps,
  DropzoneProps,
  FieldProps,
  FieldMessageProps,
  FieldMessageTone,
  FieldLayout,
  FieldCounter,
  GaugeProps,
  GaugeState,
  GaugeSize,
  IconButtonProps,
  IconButtonVariant,
  IconButtonSize,
  IconName,
  IconProps,
  IconSize,
  InputProps,
  InputSize,
  InputType,
  InputVariant,
  KbdProps,
  LabelProps,
  LabelVariant,
  LinkProps,
  LinkVariant,
  ListItemProps,
  ListItemPartProps,
  ListItemSize,
  ListItemStatus,
  ListItemTitleProps,
  ListItemVariant,
  SliderProps,
  LogoProps,
  LogoSize,
  LogoVariant,
  PageHeaderProps,
  PageHeaderLevel,
  CommunityCardProps,
  CommunityCardMarkProps,
  CommunityCardMarkImageProps,
  CommunityCardActionProps,
  CommunityCardLevel,
  ProjectCardProps,
  ProjectCardTagsProps,
  ProjectCardCodeProps,
  ProjectCardFooterProps,
  ProjectCardCodeLine,
  ProjectCardLevel,
  ProjectCardSize,
  ProjectCardVariant,
  TipCardLevel,
  TipCardProps,
  ModuleCardProps,
  ModuleCardStatus,
  ModuleCardVariant,
  ModuleCardTone,
  ModuleCardLevel,
  ModuleCardMessages,
  NavListAction,
  NavListCollapsibleGroup,
  NavListEntry,
  NavListGroupBase,
  NavListItem,
  NavListLink,
  NavListProps,
  NavListSignal,
  NavListStaticGroup,
  NavListTag,
  PopoverProps,
  PopoverTriggerProps,
  PopoverContentProps,
  PopoverCloseProps,
  PreviewFrameProps,
  PreviewFrameZone,
  MeterRowMessages,
  MeterRowProps,
  MeterRowVariant,
  ProgressBarProps,
  ProgressBarSize,
  ProgressBarVariant,
  RadioGroupOption,
  RadioGroupOrientation,
  RadioGroupProps,
  SearchTriggerProps,
  SocialLinkItem,
  SocialLinksGap,
  SocialLinksProps,
  SocialLinksSize,
  SocialLinksVariant,
  SectionHeaderProps,
  SectionHeaderText,
  SectionHeaderTextRun,
  SectionHeaderVariant,
  SectionHeaderLevel,
  SectionHeaderTone,
  NoticeProps,
  NoticeTone,
  NowCardBodyProps,
  NowCardDetailProps,
  NowCardFooterProps,
  NowCardLevel,
  NowCardProps,
  NowCardSize,
  ToastApi,
  ToastProps,
  ToastProviderProps,
  SelectProps,
  SelectOption,
  SelectSize,
  SelectTileProps,
  SelectTileOption,
  SelectTileRatio,
  SelectTileThumbnail,
  SelectTileType,
  SkeletonProps,
  SkeletonSize,
  SkeletonVariant,
  SlotProps,
  SpinnerProps,
  SpinnerSize,
  StatProps,
  StatusDotProps,
  StatusDotState,
  ClusterProps,
  LayoutGap,
  StackProps,
  GridItemProps,
  GridProps,
  HeadingLevel,
  HeadingProps,
  TextForeground,
  TextProps,
  TextTone,
  TextVariant,
  TitleVariant,
  ToggleProps,
  ToggleSize,
  SurfaceElevation,
  SurfacePadding,
  SurfaceProps,
  SurfaceRadius,
  SurfaceTone,
  SwitchProps,
  SwitchSize,
  TabsProps,
  TabsItem,
  TabsTone,
  TabsVariant,
  TabsSize,
  TerminalCardProps,
  TerminalCardBarProps,
  TerminalCardListProps,
  TerminalCardRow,
  TerminalCardTone,
  TextareaProps,
  TextareaVariant,
  TimelineProps,
  TimelineVariant,
  TimelineSize,
  TimelineTime,
  TimelineEvent,
  TimelineChatItem,
  TimelineMessages,
  TooltipProps,
  PullQuoteProps,
  PullQuoteTone,
  PullQuoteVariant,
  VisuallyHiddenProps
} from '@egdev/ui';
// @ts-expect-error AlertDialog recipes remain internal.
type AlertDialogRecipeNotExported = (typeof import('@egdev/ui'))['alertDialogHeadVariants'];
const alertDialogContentProps: AlertDialogContentProps = { title: 'Delete?', description: 'Cannot undo.', actions: [createElement(AlertDialogCancel, { key: 'cancel', children: 'Cancel' }), createElement(AlertDialogAction, { key: 'action', children: 'Delete' })] };
export const alertDialogProps: AlertDialogProps = { children: [createElement(AlertDialogTrigger, { key: 'trigger', children: 'Open' }), createElement(AlertDialogContent, { ...alertDialogContentProps, key: 'content' })] };
export function alertDialogSample() { return createElement(AlertDialog, alertDialogProps); }
export function alertDialogPlacementFixtures(host: HTMLElement) {
  const omitted: AlertDialogContentProps = { ...alertDialogContentProps };
  const body: AlertDialogContentProps = { ...alertDialogContentProps, container: null, overlayScope: 'viewport' };
  const derived: AlertDialogContentProps = { ...alertDialogContentProps, container: host };
  const contained: AlertDialogContentProps = { ...alertDialogContentProps, container: host, overlayScope: 'container' };
  const viewport: AlertDialogContentProps = { ...alertDialogContentProps, container: host, overlayScope: 'viewport' };
  // @ts-expect-error Container scope requires a non-null host.
  const missingHost: AlertDialogContentProps = { ...alertDialogContentProps, overlayScope: 'container' };
  // @ts-expect-error Null is not a container-scoped host.
  const nullHost: AlertDialogContentProps = { ...alertDialogContentProps, container: null, overlayScope: 'container' };
  // @ts-expect-error Overlay scope is a closed union.
  const invalid: AlertDialogContentProps = { ...alertDialogContentProps, container: host, overlayScope: 'local' };
  const pending: AlertDialogProps = { ...alertDialogProps, pending: true };
  // @ts-expect-error Pending is boolean, not an operation label.
  const invalidPending: AlertDialogProps = { ...alertDialogProps, pending: 'loading' };
  return [omitted, body, derived, contained, viewport, missingHost, nullHost, invalid, pending, invalidPending];
}
export const alertDialogHeaderLayouts: AlertDialogContentProps[] = [
  { ...alertDialogContentProps, headerLayout: 'inline' },
  { ...alertDialogContentProps, headerLayout: 'stacked' }
];
// @ts-expect-error Header layout is a closed string union.
const alertDialogInvalidHeader: AlertDialogContentProps = { ...alertDialogContentProps, headerLayout: 'vertical' };
// @ts-expect-error Header layout is not a boolean flag.
const alertDialogBooleanHeader: AlertDialogContentProps = { ...alertDialogContentProps, headerLayout: true };
export type AlertDialogHeaderNegatives = [typeof alertDialogInvalidHeader, typeof alertDialogBooleanHeader];
// @ts-expect-error A consequence description is required.
const alertDialogMissingDescription: AlertDialogContentProps = { title: 'Delete?', actions: null };
const commandPaletteItem: CommandPaletteItem = { id: 'search', label: 'Search', onSelect: () => {} };
const commandPaletteFiltering: CommandPaletteFiltering = 'builtin';
const commandPaletteMessages: Partial<CommandPaletteMessages> = { empty: 'Nothing found.' };
export const commandPaletteProps: CommandPaletteProps = { items: [commandPaletteItem], filtering: commandPaletteFiltering, messages: commandPaletteMessages };
export const commandPaletteSample = createElement(CommandPalette, commandPaletteProps);
// @ts-expect-error The palette does not export internal recipes.
type CommandPaletteRecipeNotExported = (typeof import('@egdev/ui'))['paletteRow'];
// @ts-expect-error Items are required.
const commandPaletteInvalid: CommandPaletteProps = {};
// @ts-expect-error The palette owns query state and does not expose a hotkey prop.
const commandPaletteHotkey: CommandPaletteProps = { items: [], hotkey: 'mod+k' };
// @ts-expect-error A command action requires an onSelect callback.
const commandPaletteNoSelect: CommandPaletteItem = { id: 'missing', label: 'Missing' };
export const dialogTriggerRef = createRef<HTMLButtonElement>();
export const dialogCloseRef = createRef<HTMLButtonElement>();
const dialogTriggerProps: DialogTriggerProps = { children: 'Open settings' };
const dialogCloseProps: DialogCloseProps = { children: 'Done' };
const dialogContentProps: DialogContentProps = { title: 'Settings', children: 'Preferences' };
export const dialogHeaderLayouts: DialogContentProps[] = [
  { ...dialogContentProps, headerLayout: 'inline' },
  { ...dialogContentProps, headerLayout: 'stacked' }
];
// @ts-expect-error Header layout is a closed string union.
const dialogInvalidHeader: DialogContentProps = { ...dialogContentProps, headerLayout: 'vertical' };
// @ts-expect-error Header layout is not a boolean flag.
const dialogBooleanHeader: DialogContentProps = { ...dialogContentProps, headerLayout: true };
export type DialogHeaderNegatives = [typeof dialogInvalidHeader, typeof dialogBooleanHeader];
export const dialogProps: DialogProps = { children: [createElement(DialogTrigger, { ...dialogTriggerProps, key: 'trigger', ref: dialogTriggerRef }), createElement(DialogContent, { ...dialogContentProps, key: 'content', actions: createElement(DialogClose, { ...dialogCloseProps, ref: dialogCloseRef }) })] };
export const dialogPending: DialogProps = { ...dialogProps, pending: true };
// @ts-expect-error Pending is a boolean lock, not an operation label.
export const dialogInvalidPending: DialogProps = { ...dialogProps, pending: 'saving' };
export function dialogSample() { return createElement(Dialog, dialogProps); }
export function dialogPlacementFixtures(host: HTMLElement) {
  const contained: DialogContentProps = { title: 'Contained', children: 'Body', container: host, bodyPadding: 'compact' };
  const explicit: DialogContentProps = { title: 'Contained', children: 'Body', container: host, overlayScope: 'container', variant: 'sheet' };
  const viewport: DialogContentProps = { title: 'Viewport', children: 'Body', container: host, overlayScope: 'viewport' };
  const defaultHost: DialogContentProps = { title: 'Body portal', children: 'Body', container: null, overlayScope: 'viewport' };
  // @ts-expect-error Container scope requires a non-null host.
  const missingHost: DialogContentProps = { title: 'Invalid', children: 'Body', overlayScope: 'container' };
  // @ts-expect-error Null is not a container-scoped host.
  const nullHost: DialogContentProps = { title: 'Invalid', children: 'Body', container: null, overlayScope: 'container' };
  // @ts-expect-error Body padding is a closed preset union.
  const badPadding: DialogContentProps = { title: 'Invalid', children: 'Body', bodyPadding: 'small' };
  return [contained, explicit, viewport, defaultHost, missingHost, nullHost, badPadding];
}
export const dialogSheetOptions: DialogContentProps[] = [
  { title: 'Full', children: 'Body', variant: 'sheet', size: 'full' },
  { title: 'Clamped', children: 'Body', variant: 'sheet', titleOverflow: 'clamp' },
  { title: 'Actions', children: 'Body', variant: 'sheet', actionsPlacement: 'header' },
  { title: 'Combined', children: 'Body', variant: 'sheet', size: 'full', titleOverflow: 'clamp', actionsPlacement: 'header' }
];
// @ts-expect-error Sheets reject the centered sm preset.
const dialogInvalidSize: DialogContentProps = { title: 'Settings', children: 'Preferences', variant: 'sheet', size: 'sm' };
// @ts-expect-error Sheets reject the centered md preset.
const dialogInvalidMedium: DialogContentProps = { title: 'Settings', children: 'Preferences', variant: 'sheet', size: 'md' };
// @ts-expect-error Sheets reject the centered lg preset.
const dialogInvalidLarge: DialogContentProps = { title: 'Settings', children: 'Preferences', variant: 'sheet', size: 'lg' };
// @ts-expect-error Clamping is sheet-only.
const dialogCenteredClamp: DialogContentProps = { title: 'Settings', children: 'Preferences', titleOverflow: 'clamp' };
// @ts-expect-error Header actions are sheet-only.
const dialogCenteredActions: DialogContentProps = { title: 'Settings', children: 'Preferences', actionsPlacement: 'header' };
// @ts-expect-error Content requires a title.
const dialogMissingTitle: DialogContentProps = { children: 'Preferences' };
// @ts-expect-error The modal implementation does not expose its internal scrim recipe.
type DialogScrimNotExported = (typeof import('@egdev/ui'))['dialogScrimVariants'];

const pixelStates: PixelState[] = ['idle', 'past', 'active'];
export const pixelProps: PixelProps = { id: 'packed-pixel' };
export function PixelSamples() { return createElement(Fragment, null, ...pixelStates.map((state) => createElement(Pixel, { ...pixelProps, key: state, state }))); }
// @ts-expect-error Decorative semantics are protected.
const pixelRole: PixelProps = { role: 'img' };
// @ts-expect-error Hidden semantics are protected.
const pixelHidden: PixelProps = { 'aria-hidden': false };
// @ts-expect-error The data state is derived.
const pixelData: PixelProps = { 'data-state': 'active' };
// @ts-expect-error Decorative markers have no children.
const pixelChildren: PixelProps = { children: 'x' };
// @ts-expect-error Raw HTML is protected.
const pixelHtml: PixelProps = { dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error Accessible labels belong to the host.
const pixelLabel: PixelProps = { 'aria-label': 'x' };
// @ts-expect-error Accessible labels belong to the host.
const pixelLabelledBy: PixelProps = { 'aria-labelledby': 'x' };
// @ts-expect-error No tab stop.
const pixelTab: PixelProps = { tabIndex: 0 };
// @ts-expect-error No editable content.
const pixelEditable: PixelProps = { contentEditable: true };
// @ts-expect-error No interaction handlers.
const pixelClick: PixelProps = { onClick: () => {} };
// @ts-expect-error State is a closed set.
const pixelInvalid: PixelProps = { state: 'unknown' };
// @ts-expect-error Recipe is private.
type PixelPrivate = (typeof import('@egdev/ui'))['pixelVariants'];
export type PixelNegatives = [typeof pixelRole, typeof pixelHidden, typeof pixelData, typeof pixelChildren, typeof pixelHtml, typeof pixelLabel, typeof pixelLabelledBy, typeof pixelTab, typeof pixelEditable, typeof pixelClick, typeof pixelInvalid, PixelPrivate];

export const stepMeterProps: StepMeterProps = { label: 'High progress', value: 3, id: 'packed-step-meter', 'aria-describedby': 'packed-hint', className: 'ms-auto' };
export function StepMeterSamples() {
  return createElement(Fragment, null,
    createElement(StepMeter, stepMeterProps),
    createElement(StepMeter, { label: 'Full progress', value: 6, steps: 6 }),
    createElement(StepMeter, { label: 'Fractional progress', value: 2.9, steps: 10 }));
}
// @ts-expect-error The accessible name is required.
const stepMeterMissingLabel: StepMeterProps = { value: 1 };
// @ts-expect-error The level is required.
const stepMeterMissingValue: StepMeterProps = { label: 'x' };
// @ts-expect-error The level is a number, never a string.
const stepMeterStringValue: StepMeterProps = { ...stepMeterProps, value: '3' };
// @ts-expect-error The total is a number, never a string.
const stepMeterStringSteps: StepMeterProps = { ...stepMeterProps, steps: '4' };
// @ts-expect-error The image role is protected.
const stepMeterRole: StepMeterProps = { ...stepMeterProps, role: 'button' };
// @ts-expect-error The label is the only source of the accessible name.
const stepMeterAriaLabel: StepMeterProps = { ...stepMeterProps, 'aria-label': 'x' };
// @ts-expect-error The label is the only source of the accessible name.
const stepMeterAriaLabelledBy: StepMeterProps = { ...stepMeterProps, 'aria-labelledby': 'x' };
// @ts-expect-error The image is never hidden by the host.
const stepMeterHidden: StepMeterProps = { ...stepMeterProps, 'aria-hidden': true };
// @ts-expect-error No numeric meter semantics are exposed.
const stepMeterValueNow: StepMeterProps = { ...stepMeterProps, 'aria-valuenow': 3 };
// @ts-expect-error The step states are derived.
const stepMeterData: StepMeterProps = { ...stepMeterProps, 'data-state': 'filled' };
// @ts-expect-error The steps are the only content.
const stepMeterChildren: StepMeterProps = { ...stepMeterProps, children: 'x' };
// @ts-expect-error Raw HTML is protected.
const stepMeterHtml: StepMeterProps = { ...stepMeterProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error A second hover-only text source is not supported.
const stepMeterTitle: StepMeterProps = { ...stepMeterProps, title: 'x' };
// @ts-expect-error No tab stop.
const stepMeterTab: StepMeterProps = { ...stepMeterProps, tabIndex: 0 };
// @ts-expect-error No editable content.
const stepMeterEditable: StepMeterProps = { ...stepMeterProps, contentEditable: true };
// @ts-expect-error No interaction handlers.
const stepMeterClick: StepMeterProps = { ...stepMeterProps, onClick: () => {} };
// @ts-expect-error A root ref is not part of this API.
const stepMeterRef: StepMeterProps = { ...stepMeterProps, ref: null };
// @ts-expect-error Slot composition is not supported.
const stepMeterSlot: StepMeterProps = { ...stepMeterProps, asChild: true };
// @ts-expect-error The recipes are private.
type StepMeterPrivateRoot = (typeof import('@egdev/ui'))['stepMeterVariants'];
// @ts-expect-error The recipes are private.
type StepMeterPrivateStep = (typeof import('@egdev/ui'))['stepMeterStepVariants'];
// @ts-expect-error The internal hook is not public.
type StepMeterPrivateHook = (typeof import('@egdev/ui'))['useStepMeter'];
export type StepMeterNegatives = [typeof stepMeterMissingLabel, typeof stepMeterMissingValue, typeof stepMeterStringValue, typeof stepMeterStringSteps, typeof stepMeterRole, typeof stepMeterAriaLabel, typeof stepMeterAriaLabelledBy, typeof stepMeterHidden, typeof stepMeterValueNow, typeof stepMeterData, typeof stepMeterChildren, typeof stepMeterHtml, typeof stepMeterTitle, typeof stepMeterTab, typeof stepMeterEditable, typeof stepMeterClick, typeof stepMeterRef, typeof stepMeterSlot, StepMeterPrivateRoot, StepMeterPrivateStep, StepMeterPrivateHook];

export const proseProps: ProseProps = { size: 'sm', tone: 'raised', id: 'packed-prose', lang: 'en', 'aria-describedby': 'packed-hint', className: 'mx-auto', children: 'Reading text' };
export const proseSizes: ProseSize[] = ['sm', 'md'];
export const proseTones: ProseTone[] = ['canvas', 'raised'];
export function ProseSamples() {
  return createElement(Fragment, null,
    createElement(Prose, {
      id: 'packed-prose',
      lang: 'en',
      className: 'mx-auto',
      size: 'sm',
      tone: 'raised',
      children: createElement(Fragment, null,
        createElement('h2', null, 'Title'),
        createElement('p', null, 'Body with ', createElement('a', { href: '#packed' }, 'a link'), ' and ', createElement('code', null, 'code'), '.'))
    }),
    createElement(Prose, { children: createElement('p', null, 'Default root') }));
}
// @ts-expect-error The content is required.
const proseMissingChildren: ProseProps = {};
// @ts-expect-error The root is a generic div: a landmark wraps Prose.
const proseRole: ProseProps = { children: 'x', role: 'article' };
// @ts-expect-error The root carries no accessible name.
const proseAriaLabel: ProseProps = { children: 'x', 'aria-label': 'x' };
// @ts-expect-error The root carries no accessible name.
const proseAriaLabelledBy: ProseProps = { children: 'x', 'aria-labelledby': 'x' };
// @ts-expect-error Raw HTML is protected: the app converts and sanitizes its content.
const proseHtml: ProseProps = { children: 'x', dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error Slot composition is not supported.
const proseSlot: ProseProps = { children: 'x', asChild: true };
// @ts-expect-error A root ref is not part of this API.
const proseRef: ProseProps = { children: 'x', ref: null };
// @ts-expect-error The size is a closed set.
const proseBadSize: ProseProps = { children: 'x', size: 'lg' };
// @ts-expect-error The tone is a closed set.
const proseBadTone: ProseProps = { children: 'x', tone: 'flood' };
// @ts-expect-error The descendant recipe is private.
type ProsePrivateRecipe = (typeof import('@egdev/ui'))['proseVariants'];
// @ts-expect-error The internal hook is not public.
type ProsePrivateHook = (typeof import('@egdev/ui'))['useProse'];
export type ProseNegatives = [typeof proseMissingChildren, typeof proseRole, typeof proseAriaLabel, typeof proseAriaLabelledBy, typeof proseHtml, typeof proseSlot, typeof proseRef, typeof proseBadSize, typeof proseBadTone, ProsePrivateRecipe, ProsePrivateHook];

// Keep EmptyState samples outside App so the existing button-count/focus harness stays unchanged.
// createElement erases the exotic Button and Link target identity; restore only these known factory targets.
const emptyStateButton = createElement(Button, { variant: 'secondary', children: 'Clear filters' }) as ReactElement<ButtonProps, typeof Button>;
const emptyStateLink = createElement(Link, { href: '#all-posts', children: 'Browse all posts' }) as ReactElement<LinkProps, typeof Link>;
export const emptyStateProps: EmptyStateProps = { title: 'No posts match', level: 2, description: 'Try another filter.', icon: 'search', actions: emptyStateButton, id: 'packed-empty', lang: 'en', 'aria-describedby': 'packed-hint', className: 'mt-6' };
export const emptyStateLevels: EmptyStateLevel[] = [2, 3, 4, 5, 6];
export function EmptyStateSamples() {
  return createElement(Fragment, null,
    createElement(EmptyState, emptyStateProps),
    createElement(EmptyState, { title: 'Nothing here' }),
    createElement(EmptyState, { title: 'No posts yet', icon: 'inbox', actions: emptyStateLink }),
    createElement(EmptyState, { title: 'Hidden extras', description: '   ', actions: null }));
}
// @ts-expect-error The title is required.
const emptyStateMissingTitle: EmptyStateProps = {};
// @ts-expect-error The title is plain text, never a rich node.
const emptyStateRichTitle: EmptyStateProps = { title: createElement('em', null, 'x') };
// @ts-expect-error The heading rank starts at 2: h1 belongs to the page header.
const emptyStateLevelOne: EmptyStateProps = { title: 'x', level: 1 };
// @ts-expect-error The heading rank stops at 6.
const emptyStateLevelSeven: EmptyStateProps = { title: 'x', level: 7 };
// @ts-expect-error The pictogram is a name of the closed icon set.
const emptyStateBadIcon: EmptyStateProps = { title: 'x', icon: 'sparkles' };
// @ts-expect-error The explanation is plain text.
const emptyStateRichDescription: EmptyStateProps = { title: 'x', description: createElement('em', null, 'x') };
// @ts-expect-error An array is not one supported action element.
const emptyStateArrayActions: EmptyStateProps = { title: 'x', actions: [emptyStateButton] };
// @ts-expect-error Text is not a supported action element.
const emptyStateTextActions: EmptyStateProps = { title: 'x', actions: 'Clear' };
// @ts-expect-error There is no children slot.
const emptyStateChildren: EmptyStateProps = { title: 'x', children: 'x' };
// @ts-expect-error The root is a generic container: no role.
const emptyStateRole: EmptyStateProps = { title: 'x', role: 'status' };
// @ts-expect-error The component renders no live region.
const emptyStateLive: EmptyStateProps = { title: 'x', 'aria-live': 'polite' };
// @ts-expect-error A generic container takes no accessible name.
const emptyStateAriaLabel: EmptyStateProps = { title: 'x', 'aria-label': 'x' };
// @ts-expect-error A generic container takes no accessible name.
const emptyStateAriaLabelledBy: EmptyStateProps = { title: 'x', 'aria-labelledby': 'x' };
// @ts-expect-error The root is not a tab stop.
const emptyStateTab: EmptyStateProps = { title: 'x', tabIndex: 0 };
// @ts-expect-error No editable content.
const emptyStateEditable: EmptyStateProps = { title: 'x', contentEditable: true };
// @ts-expect-error Raw HTML is protected.
const emptyStateHtml: EmptyStateProps = { title: 'x', dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error A root ref is not part of this API.
const emptyStateRef: EmptyStateProps = { title: 'x', ref: null };
// @ts-expect-error Slot composition is not supported.
const emptyStateSlot: EmptyStateProps = { title: 'x', asChild: true };
// @ts-expect-error The recipes are private.
type EmptyStatePrivateRecipe = (typeof import('@egdev/ui'))['emptyStateVariants'];
// @ts-expect-error The internal hook is not public.
type EmptyStatePrivateHook = (typeof import('@egdev/ui'))['useEmptyState'];
export type EmptyStateNegatives = [typeof emptyStateMissingTitle, typeof emptyStateRichTitle, typeof emptyStateLevelOne, typeof emptyStateLevelSeven, typeof emptyStateBadIcon, typeof emptyStateRichDescription, typeof emptyStateArrayActions, typeof emptyStateTextActions, typeof emptyStateChildren, typeof emptyStateRole, typeof emptyStateLive, typeof emptyStateAriaLabel, typeof emptyStateAriaLabelledBy, typeof emptyStateTab, typeof emptyStateEditable, typeof emptyStateHtml, typeof emptyStateRef, typeof emptyStateSlot, EmptyStatePrivateRecipe, EmptyStatePrivateHook];

// Keep Breadcrumb samples outside App so the existing link-count/focus harness stays unchanged.
export const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Home', href: '#home' }, { label: 'Editorial', href: '#editorial' }, { label: 'Post title' }];
export const breadcrumbProps: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, onNavigate: (item, event) => { void item.label; void event.button; }, id: 'packed-trail', lang: 'en', 'aria-describedby': 'packed-hint', className: 'mt-6' };
export function BreadcrumbSamples() {
  return createElement(Fragment, null,
    createElement(Breadcrumb, breadcrumbProps),
    createElement(Breadcrumb, { label: 'Single step', items: [{ label: 'Home' }] }),
    createElement(Breadcrumb, { label: 'Trailing href', items: [{ label: 'Home', href: '#home' }, { label: 'Post title', href: '#ignored' }] }),
    createElement(Breadcrumb, { label: 'Long trail', items: [{ label: 'Home', href: '#home' }, { label: 'Editorial', href: '#editorial' }, { label: 'Notes', href: '#notes' }, { label: 'Architecture', href: '#architecture' }, { label: 'A long post title' }] }));
}
// @ts-expect-error The label is required.
const breadcrumbMissingLabel: BreadcrumbProps = { items: breadcrumbItems };
// @ts-expect-error The items are required.
const breadcrumbMissingItems: BreadcrumbProps = { label: 'Breadcrumb' };
// @ts-expect-error The landmark keeps the navigation role.
const breadcrumbRole: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, role: 'presentation' };
// @ts-expect-error The landmark name is label, never aria-label.
const breadcrumbAriaLabel: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, 'aria-label': 'x' };
// @ts-expect-error The landmark name is label, never aria-labelledby.
const breadcrumbAriaLabelledBy: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, 'aria-labelledby': 'x' };
// @ts-expect-error The trail is data: there are no children.
const breadcrumbChildren: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, children: 'x' };
// @ts-expect-error Raw HTML is protected.
const breadcrumbHtml: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error A root ref is not part of this API.
const breadcrumbRef: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, ref: null };
// @ts-expect-error Slot composition is not supported.
const breadcrumbSlot: BreadcrumbProps = { label: 'Breadcrumb', items: breadcrumbItems, asChild: true };
// @ts-expect-error An entry label is a string.
const breadcrumbNumericLabel: BreadcrumbProps = { label: 'Breadcrumb', items: [{ label: 1 }] };
// @ts-expect-error The recipes are private.
type BreadcrumbPrivateRecipe = (typeof import('@egdev/ui'))['breadcrumbVariants'];
// @ts-expect-error The internal hook is not public.
type BreadcrumbPrivateHook = (typeof import('@egdev/ui'))['useBreadcrumb'];
export type BreadcrumbNegatives = [typeof breadcrumbMissingLabel, typeof breadcrumbMissingItems, typeof breadcrumbRole, typeof breadcrumbAriaLabel, typeof breadcrumbAriaLabelledBy, typeof breadcrumbChildren, typeof breadcrumbHtml, typeof breadcrumbRef, typeof breadcrumbSlot, typeof breadcrumbNumericLabel, BreadcrumbPrivateRecipe, BreadcrumbPrivateHook];

// Keep DetailHeader samples outside App so the existing link-count/focus harness stays unchanged.
export const detailHeaderMetadata: DetailHeaderMetadataItem[] = [{ label: 'Date', value: 'December 12, 2026', dateTime: '2026-12-12' }, { label: 'Place', value: 'Example Hall' }];
export const detailHeaderLinks: DetailHeaderLink[] = [{ label: 'Event page', href: 'https://example.com/events/conference' }, { label: 'Recording', href: 'https://example.org/recordings/conference' }];
export const detailHeaderMessages: Partial<DetailHeaderMessages> = { tags: 'Topics', links: 'Related pages' };
export const detailHeaderProps: DetailHeaderProps = { eyebrow: 'Event', title: 'Conference', lede: 'Two days of talks.', level: 1, metadata: detailHeaderMetadata, tags: ['Design', 'Systems'], links: detailHeaderLinks, id: 'packed-header', lang: 'en', 'aria-describedby': 'packed-hint', className: 'mt-6', onClick: () => undefined };
export function DetailHeaderSamples() {
  return createElement(Fragment, null,
    createElement(DetailHeader, detailHeaderProps),
    createElement(DetailHeader, { title: 'Title only' }),
    createElement(DetailHeader, { title: [['Release notes ', 'en'], ['/ ', undefined, true], ['changelog', 'en']], eyebrow: [['Localized page', 'en']], lede: [['Language-tagged runs.', 'en']], level: 3, metadata: [{ label: 'Published', value: 'November 26, 2026', dateTime: '2026-11-26' }], tags: ['Release'], links: [{ label: 'Download', href: 'https://example.org/download' }], messages: detailHeaderMessages, newTabText: '(opens in a new window)' }),
    createElement(DetailHeader, { title: 'Facts only', metadata: [{ label: 'Status', value: 'Active' }] }),
    createElement(DetailHeader, { title: 'Invalid entries', metadata: [{ label: '', value: 'dropped' }], tags: [' '], links: [{ label: 'Plain', href: 'http://example.com' }] }));
}
// @ts-expect-error The title is required.
const detailHeaderMissingTitle: DetailHeaderProps = {};
// @ts-expect-error The root has no children: the content comes from props.
const detailHeaderChildren: DetailHeaderProps = { title: 'x', children: 'x' };
// @ts-expect-error The root has no role.
const detailHeaderRole: DetailHeaderProps = { title: 'x', role: 'region' };
// @ts-expect-error The heading names the content, never aria-label.
const detailHeaderAriaLabel: DetailHeaderProps = { title: 'x', 'aria-label': 'x' };
// @ts-expect-error The heading names the content, never aria-labelledby.
const detailHeaderAriaLabelledBy: DetailHeaderProps = { title: 'x', 'aria-labelledby': 'x' };
// @ts-expect-error The component paints no inline appearance.
const detailHeaderStyle: DetailHeaderProps = { title: 'x', style: { color: 'red' } };
// @ts-expect-error Raw HTML is protected.
const detailHeaderHtml: DetailHeaderProps = { title: 'x', dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error A root ref is not part of this API.
const detailHeaderRef: DetailHeaderProps = { title: 'x', ref: null };
// @ts-expect-error Slot composition is not supported.
const detailHeaderSlot: DetailHeaderProps = { title: 'x', asChild: true };
// @ts-expect-error A heading rank is 1 to 6.
const detailHeaderLevel: DetailHeaderProps = { title: 'x', level: 7 };
// @ts-expect-error A fact needs a value.
const detailHeaderNoValue: DetailHeaderProps = { title: 'x', metadata: [{ label: 'x' }] };
// @ts-expect-error A link needs a destination.
const detailHeaderNoHref: DetailHeaderProps = { title: 'x', links: [{ label: 'x' }] };
// @ts-expect-error The recipes are private.
type DetailHeaderPrivateRecipe = (typeof import('@egdev/ui'))['detailHeaderVariants'];
// @ts-expect-error The internal hook is not public.
type DetailHeaderPrivateHook = (typeof import('@egdev/ui'))['useDetailHeader'];
export type DetailHeaderNegatives = [typeof detailHeaderMissingTitle, typeof detailHeaderChildren, typeof detailHeaderRole, typeof detailHeaderAriaLabel, typeof detailHeaderAriaLabelledBy, typeof detailHeaderStyle, typeof detailHeaderHtml, typeof detailHeaderRef, typeof detailHeaderSlot, typeof detailHeaderLevel, typeof detailHeaderNoValue, typeof detailHeaderNoHref, DetailHeaderPrivateRecipe, DetailHeaderPrivateHook];

// Keep Pagination samples outside App so the existing link-count/focus harness stays unchanged.
export const paginationMessages: Partial<PaginationMessages> = { previous: 'Newer', next: 'Older', page: (page) => 'Results page ' + page };
export const paginationHref = (page: number) => '/editorial?topic=design&page=' + page;
export const paginationProps: PaginationProps = { label: 'Editorial pages', value: 6, pageCount: 12, getHref: paginationHref, onNavigate: (page, event) => { void page.toFixed(0); void event.button; }, id: 'packed-pagination', lang: 'en', 'aria-describedby': 'packed-hint', className: 'mt-6' };
export function PaginationSamples() {
  return createElement(Fragment, null,
    createElement(Pagination, paginationProps),
    createElement(Pagination, { label: 'First page', value: 1, pageCount: 12, getHref: paginationHref }),
    createElement(Pagination, { label: 'Last page', value: 12, pageCount: 12, getHref: paginationHref }),
    createElement(Pagination, { label: 'Short row', value: 5, pageCount: 5, getHref: paginationHref }),
    createElement(Pagination, { label: 'Results pages', value: 3, pageCount: 9, getHref: paginationHref, messages: paginationMessages }),
    createElement(Pagination, { label: 'Single page', value: 1, pageCount: 1, getHref: paginationHref }));
}
// @ts-expect-error The landmark name is required.
const paginationMissingLabel: PaginationProps = { value: 1, pageCount: 2, getHref: paginationHref };
// @ts-expect-error The current page is required.
const paginationMissingValue: PaginationProps = { label: 'x', pageCount: 2, getHref: paginationHref };
// @ts-expect-error The page count is required.
const paginationMissingCount: PaginationProps = { label: 'x', value: 1, getHref: paginationHref };
// @ts-expect-error The destination builder is required.
const paginationMissingHref: PaginationProps = { label: 'x', value: 1, pageCount: 2 };
// @ts-expect-error The current page is a number, not text.
const paginationStringValue: PaginationProps = { label: 'x', value: '1', pageCount: 2, getHref: paginationHref };
// @ts-expect-error A destination is a string.
const paginationNumericHref: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: (page: number) => page };
// @ts-expect-error The landmark keeps the navigation role.
const paginationRole: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, role: 'presentation' };
// @ts-expect-error The landmark name is label, never aria-label.
const paginationAriaLabel: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, 'aria-label': 'x' };
// @ts-expect-error The landmark name is label, never aria-labelledby.
const paginationAriaLabelledBy: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, 'aria-labelledby': 'x' };
// @ts-expect-error The row is derived: there are no children.
const paginationChildren: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, children: 'x' };
// @ts-expect-error A root ref is not part of this API.
const paginationRef: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, ref: null };
// @ts-expect-error Slot composition is not supported.
const paginationSlot: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, asChild: true };
// @ts-expect-error The navigation callback receives the page number, not an entry.
const paginationEntryCallback: PaginationProps = { label: 'x', value: 1, pageCount: 2, getHref: paginationHref, onNavigate: (item: { href: string }) => item.href };
// @ts-expect-error The recipes are private.
type PaginationPrivateRecipe = (typeof import('@egdev/ui'))['paginationVariants'];
// @ts-expect-error The internal hook is not public.
type PaginationPrivateHook = (typeof import('@egdev/ui'))['usePagination'];
export type PaginationNegatives = [typeof paginationMissingLabel, typeof paginationMissingValue, typeof paginationMissingCount, typeof paginationMissingHref, typeof paginationStringValue, typeof paginationNumericHref, typeof paginationRole, typeof paginationAriaLabel, typeof paginationAriaLabelledBy, typeof paginationChildren, typeof paginationRef, typeof paginationSlot, typeof paginationEntryCallback, PaginationPrivateRecipe, PaginationPrivateHook];

// Keep Grid samples outside App so the existing link-count/focus harness stays unchanged.
export const gridProps: GridProps = { columnCount: 12, gap: 5, alignItems: 'stretch', collapseBelow: 1080, id: 'packed-grid', 'aria-label': 'Projects', className: 'mt-6' };
export const gridItemProps: GridItemProps = { span: 7, rowSpan: 2, id: 'packed-grid-item' };
export function GridSamples() {
  return createElement(Fragment, null,
    createElement(Grid, gridProps,
      createElement(GridItem, gridItemProps, 'Featured'),
      createElement(GridItem, { span: 5 }, 'Second')),
    createElement(Grid, { asChild: true, columnCount: 3, gap: 6, collapseBelow: 860 },
      createElement('ul', { 'aria-label': 'Listing' },
        createElement(GridItem, { asChild: true, span: 5, rowSpan: 3 }, createElement('li', null, 'One')),
        createElement(GridItem, { asChild: true }, createElement('li', null, 'Two')))),
    createElement(Grid, { columnCount: 1 }, 'Single column'));
}
// @ts-expect-error Only 860 and 1080 are supported viewport thresholds.
const gridThreshold: GridProps = { collapseBelow: 900 };
// @ts-expect-error Only 1, 2, 3, 4 and 12 columns are supported.
const gridColumns: GridProps = { columnCount: 5 };
// @ts-expect-error The gap is a spacing-token key, not an arbitrary number.
const gridGap: GridProps = { gap: 9 };
// @ts-expect-error Only the five alignment values are supported.
const gridAlign: GridProps = { alignItems: 'around' };
// @ts-expect-error A column span runs from 1 to 12.
const gridItemSpan: GridItemProps = { span: 13 };
// @ts-expect-error A row span runs from 1 to 4.
const gridItemRowSpan: GridItemProps = { rowSpan: 5 };
// @ts-expect-error A root ref is not part of this API.
const gridRef: GridProps = { ref: null };
// @ts-expect-error A root ref is not part of this API.
const gridItemRef: GridItemProps = { ref: null };
// @ts-expect-error The internal hook is not public.
type GridPrivateHook = (typeof import('@egdev/ui'))['useGrid'];
// @ts-expect-error The recipes are private.
type GridPrivateRecipe = (typeof import('@egdev/ui'))['gridVariants'];
export type GridNegatives = [typeof gridThreshold, typeof gridColumns, typeof gridGap, typeof gridAlign, typeof gridItemSpan, typeof gridItemRowSpan, typeof gridRef, typeof gridItemRef];

// Keep Embed samples outside App so the existing link-count/focus harness stays unchanged.
export const embedFrameProps: EmbedProps = { label: 'Keynote recording', src: 'https://video.example/embed/1', ratio: 4 / 3, loading: 'eager', allow: 'fullscreen', allowFullScreen: true, referrerPolicy: 'no-referrer', sandbox: 'allow-scripts', onLoad: (event) => { void event.currentTarget.src; }, id: 'packed-embed', lang: 'en', 'aria-describedby': 'packed-hint', className: 'mt-6' };
export const embedContentProps: EmbedProps = { label: 'Post by @egdev6', ratio: 1, children: createElement('p', null, 'Post'), fallback: createElement('p', null, 'Unavailable') };
export function EmbedSamples() {
  return createElement(Fragment, null,
    createElement(Embed, embedFrameProps),
    createElement(Embed, embedContentProps),
    createElement(Embed, { label: 'Unavailable recording', fallback: createElement('p', null, 'Unavailable') }),
    createElement(Embed, { label: 'Default frame', src: '/embed/1' }));
}
// @ts-expect-error The accessible name is required.
const embedMissingLabel: EmbedProps = { src: '/embed/1' };
// @ts-expect-error The name is label, never title.
const embedTitle: EmbedProps = { ...embedFrameProps, title: 'x' };
// @ts-expect-error The root has no role override.
const embedRole: EmbedProps = { ...embedFrameProps, role: 'region' };
// @ts-expect-error The name is label, never aria-label.
const embedAriaLabel: EmbedProps = { ...embedFrameProps, 'aria-label': 'x' };
// @ts-expect-error The name is label, never aria-labelledby.
const embedAriaLabelledBy: EmbedProps = { ...embedFrameProps, 'aria-labelledby': 'x' };
// @ts-expect-error The component owns the busy hint.
const embedBusy: EmbedProps = { ...embedFrameProps, 'aria-busy': true };
// @ts-expect-error The component adds no tab stop.
const embedTab: EmbedProps = { ...embedFrameProps, tabIndex: 0 };
// @ts-expect-error No inline appearance.
const embedStyle: EmbedProps = { ...embedFrameProps, style: { color: 'red' } };
// @ts-expect-error No injected markup.
const embedHtml: EmbedProps = { ...embedFrameProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error The component has no click handler of its own.
const embedClick: EmbedProps = { ...embedFrameProps, onClick: () => {} };
// @ts-expect-error A frame reports no navigation failure.
const embedError: EmbedProps = { ...embedFrameProps, onError: () => {} };
// @ts-expect-error A root ref is not part of this API.
const embedRef: EmbedProps = { ...embedFrameProps, ref: null };
// @ts-expect-error Slot composition is not supported.
const embedSlot: EmbedProps = { ...embedFrameProps, asChild: true };
// @ts-expect-error Inline documents are not supported.
const embedSrcDoc: EmbedProps = { ...embedFrameProps, srcDoc: '<p>x</p>' };
// @ts-expect-error A frame and children are exclusive.
const embedBoth: EmbedProps = { label: 'x', src: '/embed/1', children: 'y' };
// @ts-expect-error Frame attributes belong to the frame branch.
const embedSandboxChildren: EmbedProps = { label: 'x', children: 'y', sandbox: '' };
// @ts-expect-error Loading belongs to the frame branch.
const embedLoadingChildren: EmbedProps = { label: 'x', children: 'y', loading: 'eager' };
// @ts-expect-error The ratio is a number, never text.
const embedTextRatio: EmbedProps = { label: 'x', src: '/embed/1', ratio: '16 / 9' };
// @ts-expect-error Loading is lazy or eager.
const embedAutoLoading: EmbedProps = { label: 'x', src: '/embed/1', loading: 'auto' };
// @ts-expect-error The recipes are private.
type EmbedPrivateRecipe = (typeof import('@egdev/ui'))['embedVariants'];
// @ts-expect-error The internal hook is not public.
type EmbedPrivateHook = (typeof import('@egdev/ui'))['useEmbed'];
export type EmbedNegatives = [typeof embedMissingLabel, typeof embedTitle, typeof embedRole, typeof embedAriaLabel, typeof embedAriaLabelledBy, typeof embedBusy, typeof embedTab, typeof embedStyle, typeof embedHtml, typeof embedClick, typeof embedError, typeof embedRef, typeof embedSlot, typeof embedSrcDoc, typeof embedBoth, typeof embedSandboxChildren, typeof embedLoadingChildren, typeof embedTextRatio, typeof embedAutoLoading, EmbedPrivateRecipe, EmbedPrivateHook];

const notesSide: NotesBoardSideProps = { children: createElement('ul', { 'aria-label': 'Topics' }, createElement('li', null, createElement(Chip, { mode: 'static', children: 'Design' }))) };
const notesList: NotesBoardListProps = { children: createElement('li', null, createElement(ListItem, { variant: 'editorial', size: 'sm', asChild: true, children: createElement('a', { href: '#note' }, createElement(ListItemLeading, null, createElement('time', { dateTime: '2026-09-12' }, '12 Sep')), createElement(ListItemBody, null, createElement(ListItemTitle, { children: 'Note' })), createElement(ListItemTrailing, null, createElement('span', { 'aria-hidden': true }, '→'))) })) };
export const notesProps: NotesBoardProps = { sticky: true, children: [createElement(NotesBoardSide, { key: 'side', ...notesSide }), createElement(NotesBoardList, { key: 'list', ...notesList })] };
export function NotesBoardSamples() { return createElement(NotesBoard, notesProps); }
// @ts-expect-error Children are required.
const notesMissing: NotesBoardProps = {};
// @ts-expect-error Root role is protected.
const notesRole: NotesBoardProps = { children: null, role: 'region' };
// @ts-expect-error Inline style is protected.
const notesStyle: NotesBoardProps = { children: null, style: {} };
// @ts-expect-error Raw HTML is protected.
const notesHtml: NotesBoardProps = { children: null, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error Parts do not accept className.
const notesPartClass: NotesBoardSideProps = { children: null, className: 'extra' };
// @ts-expect-error Internal recipes are not exported.
type NotesBoardPrivate = (typeof import('@egdev/ui'))['notesBoardVariants'];
export type NotesBoardNegatives = [typeof notesMissing, typeof notesRole, typeof notesStyle, typeof notesHtml, typeof notesPartClass, NotesBoardPrivate];
const blogFeature: BlogGridFeatureProps = { children: createElement(ArticleFeature, { href: '#feature', title: 'Feature', actionLabel: 'Read' }) };
const blogRow: BlogGridRowProps = { children: createElement(ListItem, { variant: 'editorial', asChild: true, children: createElement('a', { href: '#row' }, 'Row') }) };
const blogRows: BlogGridRowsProps = { children: createElement(BlogGridRow, blogRow) };
const blogArchive: BlogGridArchiveProps = { children: createElement(Link, { href: '#archive', children: 'Archive' }) };
export const blogGridProps: BlogGridProps = { id: 'blog-grid', 'aria-label': 'Blog', children: [createElement(BlogGridFeature, { key: 'feature', ...blogFeature }), createElement(BlogGridRows, { key: 'rows', ...blogRows }), createElement(BlogGridArchive, { key: 'archive', ...blogArchive })] };
export function BlogGridSamples({ empty = false }: { empty?: boolean } = {}) { return createElement(BlogGrid, { ...blogGridProps, children: [createElement(BlogGridFeature, { key: 'feature', ...blogFeature }), createElement(BlogGridRows, { key: 'rows', children: empty ? [] : blogRows.children }), createElement(BlogGridArchive, { key: 'archive', ...blogArchive })] }); }
// @ts-expect-error Children are required.
const blogMissing: BlogGridProps = {};
// @ts-expect-error Raw HTML cannot replace children.
const blogHtml: BlogGridProps = { children: null, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error No root Slot API.
const blogSlot: BlogGridProps = { children: null, asChild: true };
// @ts-expect-error No root ref API.
const blogRef: BlogGridProps = { children: null, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Parts do not accept className.
const blogPartClass: BlogGridFeatureProps = { ...blogFeature, className: 'extra' };
// @ts-expect-error Recipes remain private.
type BlogGridPrivate = (typeof import('@egdev/ui'))['blogGridVariants'];
export type BlogGridNegatives = [typeof blogMissing, typeof blogHtml, typeof blogSlot, typeof blogRef, typeof blogPartClass, BlogGridPrivate];
export const chapterBreakProps: ChapterBreakProps = { title: 'Build ', level: 2, id: 'chapter-title', accent: 'together', media: createElement('span', null, 'Decorative') };
export function ChapterBreakSamples({ empty = false }: { empty?: boolean } = {}) { return createElement(ChapterBreak, empty ? { title: 'Plain', level: 3 } : chapterBreakProps); }
export const chapterBreakShow: ChapterBreakProps = { ...chapterBreakProps, titleVariant: 'show' };
export const chapterBreakHero: ChapterBreakProps = { ...chapterBreakProps, titleVariant: 'hero' };
export function ChapterBreakTitleSamples({ titleVariant }: { titleVariant: 'show' | 'hero' }) { return createElement(ChapterBreak, titleVariant === 'show' ? chapterBreakShow : chapterBreakHero); }
// @ts-expect-error Only the hero and show title recipes are supported.
const chapterTitleVariant: ChapterBreakProps = { ...chapterBreakProps, titleVariant: 'display' };
// @ts-expect-error Title is required.
const chapterMissingTitle: ChapterBreakProps = { level: 2 };
// @ts-expect-error Heading rank is required.
const chapterMissingLevel: ChapterBreakProps = { title: 'Title' };
// @ts-expect-error Children are not accepted.
const chapterChildren: ChapterBreakProps = { ...chapterBreakProps, children: 'No' };
// @ts-expect-error Heading rank is limited to native levels.
const chapterLevel: ChapterBreakProps = { ...chapterBreakProps, level: 7 };
// @ts-expect-error Root role is protected.
const chapterRole: ChapterBreakProps = { ...chapterBreakProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const chapterStyle: ChapterBreakProps = { ...chapterBreakProps, style: {} };
// @ts-expect-error Raw HTML is protected.
const chapterHtml: ChapterBreakProps = { ...chapterBreakProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error No Slot API.
const chapterSlot: ChapterBreakProps = { ...chapterBreakProps, asChild: true };
// @ts-expect-error No ref API.
const chapterRef: ChapterBreakProps = { ...chapterBreakProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Recipe is private.
type ChapterPrivate = (typeof import('@egdev/ui'))['chapterBreakVariants'];
// @ts-expect-error Media recipe is private.
type ChapterMediaPrivate = (typeof import('@egdev/ui'))['chapterBreakMediaVariants'];
export type ChapterNegatives = [typeof chapterMissingTitle, typeof chapterMissingLevel, typeof chapterChildren, typeof chapterLevel, typeof chapterRole, typeof chapterStyle, typeof chapterHtml, typeof chapterSlot, typeof chapterRef, typeof chapterTitleVariant, ChapterPrivate, ChapterMediaPrivate];
export const labStageProps: LabStageProps = { title: 'Build ', level: 2, id: 'lab-title', accent: 'together', media: createElement('span', null, 'Decorative'), lede: 'Try ideas.', children: createElement('article', null, createElement('a', { href: '#experiment' }, 'Experiment')) };
export function LabStageSamples({ empty = false }: { empty?: boolean } = {}) { return createElement(LabStage, empty ? { title: 'Plain', level: 3 } : labStageProps); }
export const labStageShow: LabStageProps = { ...labStageProps, titleVariant: 'show' };
export const labStageHero: LabStageProps = { ...labStageProps, titleVariant: 'hero' };
export function LabStageTitleSamples({ titleVariant }: { titleVariant: 'show' | 'hero' }) { return createElement(LabStage, titleVariant === 'show' ? labStageShow : labStageHero); }
// @ts-expect-error Only the hero and show title recipes are supported.
const labTitleVariant: LabStageProps = { ...labStageProps, titleVariant: 'display' };
// @ts-expect-error Title is required.
const labMissingTitle: LabStageProps = { level: 2 };
// @ts-expect-error Heading rank is required.
const labMissingLevel: LabStageProps = { title: 'Title' };
// @ts-expect-error Heading rank is limited to native levels.
const labLevel: LabStageProps = { ...labStageProps, level: 7 };
// @ts-expect-error Root role is protected.
const labRole: LabStageProps = { ...labStageProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const labStyle: LabStageProps = { ...labStageProps, style: {} };
// @ts-expect-error Raw HTML is protected.
const labHtml: LabStageProps = { ...labStageProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error No Slot API.
const labSlot: LabStageProps = { ...labStageProps, asChild: true };
// @ts-expect-error No ref API.
const labRef: LabStageProps = { ...labStageProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Recipe is private.
type LabPrivate = (typeof import('@egdev/ui'))['labStageVariants'];
// @ts-expect-error Media recipe is private.
type LabMediaPrivate = (typeof import('@egdev/ui'))['labStageMediaVariants'];
export type LabStageNegatives = [typeof labMissingTitle, typeof labMissingLevel, typeof labLevel, typeof labRole, typeof labStyle, typeof labHtml, typeof labSlot, typeof labRef, typeof labTitleVariant, LabPrivate, LabMediaPrivate];
export const closingProps: ClosingProps = { title: 'Build ', level: 2, id: 'closing-title', accent: 'together', media: createElement('span', null, 'Decorative'), children: [createElement('a', { key: 'one', href: '#one' }, 'One'), createElement('a', { key: 'two', href: '#two' }, 'Two')] };
export function ClosingSamples() { return createElement(Closing, closingProps); }
export const closingShow: ClosingProps = { ...closingProps, titleVariant: 'show' };
export const closingHero: ClosingProps = { ...closingProps, titleVariant: 'hero' };
export function ClosingTitleSamples({ titleVariant }: { titleVariant: 'show' | 'hero' }) { return createElement(Closing, titleVariant === 'show' ? closingShow : closingHero); }
// @ts-expect-error Only the hero and show title recipes are supported.
const closingTitleVariant: ClosingProps = { ...closingProps, titleVariant: 'display' };
// @ts-expect-error Title is required.
const closingMissingTitle: ClosingProps = { level: 2, children: null };
// @ts-expect-error Heading rank is required.
const closingMissingLevel: ClosingProps = { title: 'Title', children: null };
// @ts-expect-error CTA children are required.
const closingMissingChildren: ClosingProps = { title: 'Title', level: 2 };
// @ts-expect-error Heading rank is limited to native levels.
const closingLevel: ClosingProps = { ...closingProps, level: 7 };
// @ts-expect-error Root role is protected.
const closingRole: ClosingProps = { ...closingProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const closingStyle: ClosingProps = { ...closingProps, style: {} };
// @ts-expect-error Raw HTML is protected.
const closingHtml: ClosingProps = { ...closingProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error No Slot API.
const closingSlot: ClosingProps = { ...closingProps, asChild: true };
// @ts-expect-error No ref API.
const closingRef: ClosingProps = { ...closingProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Recipe is private.
type ClosingPrivate = (typeof import('@egdev/ui'))['closingVariants'];
// @ts-expect-error Media recipe is private.
type ClosingMediaPrivate = (typeof import('@egdev/ui'))['closingMediaVariants'];
export type ClosingNegatives = [typeof closingMissingTitle, typeof closingMissingLevel, typeof closingMissingChildren, typeof closingLevel, typeof closingRole, typeof closingStyle, typeof closingHtml, typeof closingSlot, typeof closingRef, typeof closingTitleVariant, ClosingPrivate, ClosingMediaPrivate];
export const heroProps: HeroProps = { title: 'Build ', accent: 'together', level: 2, id: 'intro', eyebrow: 'Hello', lede: 'Intro', media: createElement('span', null, 'Artwork'), social: createElement('span', null, 'Profiles'), children: createElement('button', null, 'Go') };
export function HeroSamples({ empty = false }: { empty?: boolean }) { return createElement(Hero, empty ? { title: 'Plain', level: 3 } : heroProps); }
export const heroShow: HeroProps = { ...heroProps, titleVariant: 'show' };
export const heroHero: HeroProps = { ...heroProps, titleVariant: 'hero' };
export function HeroTitleSamples({ titleVariant }: { titleVariant: 'show' | 'hero' }) { return createElement(Hero, titleVariant === 'show' ? heroShow : heroHero); }
export function HeroWebsiteSample({ titleVariant = 'show', media = true, long = false }: { titleVariant?: 'show' | 'hero'; media?: boolean; long?: boolean } = {}) {
  return createElement(SectionShell, { register: 'show', 'aria-labelledby': 'intro', children: createElement(Hero, {
    ...heroProps, title: 'Build ', accent: 'more', titleVariant, media: media ? heroProps.media : undefined,
    lede: long ? 'More copy to make the introduction taller than the media. '.repeat(24) : heroProps.lede,
    social: createElement(SocialLinks, { label: 'Project profiles', caption: 'Follow along', size: 'lg', variant: 'outline', inline: true,
      items: Array.from({ length: 6 }, (_, index) => ({ id: String(index), href: 'https://example.org/profile/' + index, label: 'Profile ' + index, icon: createElement(Icon, { name: 'github' }) })) }),
    children: [createElement(Button, { key: 'explore', children: 'Explore' }), createElement(Link, { key: 'more', href: '#more', children: 'Read more' })]
  }) });
}
// @ts-expect-error Only the hero and show title recipes are supported.
const heroTitleVariant: HeroProps = { ...heroProps, titleVariant: 'display' };
// @ts-expect-error Role is protected.
const heroRole: HeroProps = { ...heroProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const heroStyle: HeroProps = { ...heroProps, style: {} };
// @ts-expect-error Raw HTML is protected.
const heroHtml: HeroProps = { ...heroProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error Refs are not supported.
const heroRef: HeroProps = { ...heroProps, ref: null };
// @ts-expect-error Root polymorphism is not supported.
const heroAsChild: HeroProps = { ...heroProps, asChild: true };
// @ts-expect-error Heading rank is required.
const heroMissing: HeroProps = { title: 'Missing level' };
// @ts-expect-error Recipe is private.
type HeroPrivate = (typeof import('@egdev/ui'))['heroVariants'];
export type HeroNegatives = [typeof heroRole, typeof heroStyle, typeof heroHtml, typeof heroRef, typeof heroAsChild, typeof heroMissing, typeof heroTitleVariant, HeroPrivate];
const sectionNavItems: SectionNavItem[] = [{ id: 'one', label: 'One', href: '#one' }, { id: 'two', label: 'Two', href: '#two' }];
export const sectionNavProps: SectionNavProps = { label: 'Sections', disclosureLabel: 'Open index', nextLabel: 'Next section', items: sectionNavItems, activeId: 'one', value: 50 };
export function SectionNavSamples() { return createElement(SectionNav, sectionNavProps); }
// @ts-expect-error Root role is protected.
const sectionNavRole: SectionNavProps = { ...sectionNavProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const sectionNavStyle: SectionNavProps = { ...sectionNavProps, style: {} };
// @ts-expect-error Children are not accepted.
const sectionNavChildren: SectionNavProps = { ...sectionNavProps, children: 'Extra' };
// @ts-expect-error The landmark name is owned by label.
const sectionNavAria: SectionNavProps = { ...sectionNavProps, 'aria-label': 'Other' };
// @ts-expect-error Raw HTML is protected.
const sectionNavHtml: SectionNavProps = { ...sectionNavProps, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error The website register is a document choice, not a component prop.
const sectionNavRegister: SectionNavProps = { ...sectionNavProps, register: 'pulso' };
// @ts-expect-error Recipe is private.
type SectionNavPrivate = (typeof import('@egdev/ui'))['sectionNavRootVariants'];
export type SectionNavNegatives = [typeof sectionNavRole, typeof sectionNavStyle, typeof sectionNavChildren, typeof sectionNavAria, typeof sectionNavHtml, typeof sectionNavRegister, SectionNavPrivate];
const liveField: LiveBandFieldProps = { id: 'live-field', children: [createElement('p', { key: 'text' }, 'Text'), createElement('div', { key: 'photo' }, 'Photo')] };
const liveVod: LiveBandVodProps = { href: '#vod', children: [createElement('span', { key: 'play', 'aria-hidden': true }, '▶'), 'Recording'] };
const managedLiveVod: LiveBandVodProps = { href: '#vod', thumbnail: { src: '/cover.png', alt: 'Workbench' }, durationText: ' 30 minutes ', children: createElement('strong', null, 'Recording') };
const liveRow: LiveBandRowProps = { children: createElement(ListItem, { variant: 'editorial-divided', asChild: true, children: createElement('a', { href: '#row' }, 'Row') }) };
const liveRows: LiveBandRowsProps = { children: createElement(LiveBandRow, liveRow) };
const liveList: LiveBandListProps = { children: [createElement('h2', { key: 'heading' }, 'Past'), createElement(LiveBandRows, { key: 'rows', ...liveRows }), createElement('a', { key: 'archive', href: '#archive' }, 'Archive')] };
const liveStreams: LiveBandStreamsProps = { children: [createElement(LiveBandVod, { key: 'vod', ...liveVod }), createElement(LiveBandList, { key: 'list', ...liveList })] };
export function LiveBandSamples({ empty = false, managed = false }: { empty?: boolean; managed?: boolean } = {}) { return createElement('main', null, createElement(LiveBandField, liveField), createElement(LiveBandStreams, { ...liveStreams, children: [createElement(LiveBandVod, { key: 'vod', ...(managed ? managedLiveVod : liveVod) }), createElement(LiveBandList, { key: 'list', children: [createElement('h2', { key: 'heading' }, 'Past'), createElement(LiveBandRows, { key: 'rows', children: empty ? [] : liveRows.children }), createElement('a', { key: 'archive', href: '#archive' }, 'Archive')] })] })); }
// @ts-expect-error Field protects role.
const liveFieldRole: LiveBandFieldProps = { ...liveField, role: 'region' };
// @ts-expect-error Streams protects inline style.
const liveStreamsStyle: LiveBandStreamsProps = { ...liveStreams, style: {} };
// @ts-expect-error Vod owns its class.
const liveVodClass: LiveBandVodProps = { ...liveVod, className: 'extra' };
// @ts-expect-error Vod requires a destination.
const liveVodMissing: LiveBandVodProps = { children: null };
// @ts-expect-error A supplied thumbnail requires explicit alternative text.
const liveVodNoAlt: LiveBandVodProps = { ...liveVod, thumbnail: { src: '/cover.png' } };
// @ts-expect-error Duration is localized display text, not a numeric time.
const liveVodNumericLength: LiveBandVodProps = { ...liveVod, durationText: 30 };
// @ts-expect-error List only accepts children.
const liveListClass: LiveBandListProps = { ...liveList, className: 'extra' };
// @ts-expect-error Rows protect raw HTML.
const liveRowsHtml: LiveBandRowsProps = { ...liveRows, dangerouslySetInnerHTML: { __html: 'x' } };
// @ts-expect-error Row requires an element.
const liveRowText: LiveBandRowProps = { children: 'text' };
// @ts-expect-error Recipes are private.
type LiveBandPrivate = (typeof import('@egdev/ui'))['liveBandFieldVariants'];
export type LiveBandNegatives = [typeof liveFieldRole, typeof liveStreamsStyle, typeof liveVodClass, typeof liveVodMissing, typeof liveVodNoAlt, typeof liveVodNumericLength, typeof liveListClass, typeof liveRowsHtml, typeof liveRowText, LiveBandPrivate];
export const nowStripProps: NowStripProps = { label: 'Current activity', children: ['One', 'Two', 'Three'].map((title, index) => createElement(NowCard, { key: title, title, size: 'sm', children: createElement(NowCardFooter, { children: createElement(Link, { href: '#' + index, children: title }) }) })) };
export function NowStripSamples() { return createElement(NowStrip, nowStripProps); }
// @ts-expect-error A visible label is required.
const nowStripMissing: NowStripProps = { children: null };
// @ts-expect-error Role is protected.
const nowStripRole: NowStripProps = { ...nowStripProps, role: 'region' };
// @ts-expect-error Inline style is protected.
const nowStripStyle: NowStripProps = { ...nowStripProps, style: {} };
// @ts-expect-error Accessible name is owned by the visible label.
const nowStripAria: NowStripProps = { ...nowStripProps, 'aria-label': 'Other' };
// @ts-expect-error The recipe is private.
type NowStripPrivate = (typeof import('@egdev/ui'))['nowStripVariants'];
export type NowStripNegatives = [typeof nowStripMissing, typeof nowStripRole, typeof nowStripStyle, typeof nowStripAria, NowStripPrivate];
const footerItem: FooterNavigationItem = { href: '#one', label: 'One' };
const footerCurrent: FooterNavigationItem = { href: '#two', label: 'Two', 'aria-current': 'page' };
const footerLevel: FooterNavigationLevel = 2;
const footerMotto: FooterMottoProps = { children: createElement('p', null, 'Motto') };
const footerBrand: FooterBrandProps = { children: createElement(Logo, { href: '/', label: 'Home' }) };
const footerNav: FooterNavigationProps = { label: 'Explore', level: footerLevel, items: [footerItem, footerCurrent] };
const footerSocial: FooterSocialProps = { children: createElement(SocialLinks, { label: 'Profiles', caption: null, items: [{ id: 'github', href: 'https://github.com/example', label: 'GitHub', icon: createElement(Icon, { name: 'github' }) }] }) };
const footerLegal: FooterLegalProps = { children: createElement('a', { href: '#legal' }, 'Legal') };
export const footerProps: FooterProps = { children: [createElement(FooterMotto, { key: 'motto', ...footerMotto }), createElement(FooterBrand, { key: 'brand', ...footerBrand }), createElement(FooterNavigation, { key: 'nav', ...footerNav }), createElement(FooterSocial, { key: 'social', ...footerSocial }), createElement(FooterLegal, { key: 'legal', ...footerLegal })] };
export function FooterSamples() { return createElement(Footer, footerProps); }
export const footerRegisters: readonly FooterRegister[] = ['none', 'grafito'];
export const footerWrappedProps: FooterProps = { wrap: true, register: 'grafito', children: [createElement(FooterNavigation, { key: 'nav', ...footerNav }), createElement(FooterLegal, { key: 'legal', ...footerLegal })] };
export function FooterWrappedSamples() { return createElement(Footer, footerWrappedProps); }
// @ts-expect-error Children are required.
const footerMissing: FooterProps = {};
// @ts-expect-error Root role is protected.
const footerRole: FooterProps = { children: null, role: 'main' };
// @ts-expect-error Style is protected.
const footerStyle: FooterProps = { children: null, style: {} };
// @ts-expect-error Navigation requires an approved heading rank.
const footerRank: FooterNavigationProps = { label: 'Explore', items: [], level: 1 };
// @ts-expect-error Navigation items need destinations.
const footerDestination: FooterNavigationItem = { label: 'Missing' };
// @ts-expect-error The current-page token is restricted to page.
const footerCurrentStep: FooterNavigationItem = { href: '#one', label: 'One', 'aria-current': 'step' };
// @ts-expect-error Internal recipes are not exported.
type FooterPrivate = (typeof import('@egdev/ui'))['footerVariants'];
// @ts-expect-error Register accepts none and grafito only.
const footerRegister: FooterProps = { children: null, register: 'pro' };
// @ts-expect-error A group-edge fade input is outside the contract; the host owns the fade.
const footerFade: FooterProps = { children: null, fade: true };
// @ts-expect-error The wrapper recipe is not exported.
type FooterWrapPrivate = (typeof import('@egdev/ui'))['footerWrapVariants'];
export type FooterNegatives = [typeof footerMissing, typeof footerRole, typeof footerStyle, typeof footerRank, typeof footerDestination, typeof footerCurrentStep, FooterPrivate, typeof footerRegister, typeof footerFade, FooterWrapPrivate];
const topBarItem: TopBarItem = { id: 'home', label: 'Home', href: '#home', 'aria-current': 'page' };
const topBarPart: TopBarPartProps = { children: createElement('a', { href: '/' }, 'Brand') };
export const topBarProps: TopBarProps = { label: 'Main', items: [topBarItem], initialBackground: 'solid', contentWidth: 'full', 'data-state': 'glass', style: { zIndex: 10 }, children: [
  createElement(TopBarUserMenu, { key: 'user', children: createElement('button', null, 'Account') }),
  createElement(TopBarBrand, { key: 'brand', ...topBarPart }),
  createElement(TopBarSearchFull, { key: 'full', children: createElement('button', null, 'Full') }),
  createElement(TopBarSearchCompact, { key: 'compact', children: createElement('button', null, 'Compact') }),
  createElement(TopBarEnd, { key: 'end', children: createElement('span', null, 'Online') }),
  createElement(TopBarMobileTrigger, { key: 'mobile', children: createElement('button', null, 'Menu') })
] };
export function TopBarSamples() { return createElement(TopBar, topBarProps); }
const compactNavigation: TopBarMobileNavigation = {
  label: 'Open packed navigation', title: 'Packed site menu', dismissLabel: 'Close packed menu', endPlacement: 'sheet'
};
const primaryLanguage: LanguageSwitcherItem = { href: '#en', label: 'English', lang: 'en-GB', 'aria-current': 'true' };
const switcherProps: LanguageSwitcherProps = {
  label: 'Language', id: 'packed-languages', dir: 'ltr',
  items: [primaryLanguage, { href: '#fr', label: 'French', lang: 'en-GB', hrefLang: 'fr-FR' }] as const
};
export function LanguageSwitcherSamples() { return createElement(LanguageSwitcher, switcherProps); }
// @ts-expect-error The group name is required.
const unnamedSwitcher: LanguageSwitcherProps = { items: switcherProps.items };
// @ts-expect-error Neither one nor three items is a valid pair.
const oneLanguage: LanguageSwitcherProps = { label: 'Language', items: [primaryLanguage] };
// @ts-expect-error The label language is required independently of the target language.
const noLabelLanguage: LanguageSwitcherItem = { href: '#fr', label: 'French', hrefLang: 'fr' };
// @ts-expect-error A current page is not a current locale.
const pageLanguage: LanguageSwitcherItem = { ...primaryLanguage, 'aria-current': 'page' };
type ForbiddenSwitcherProp = 'children' | 'role' | 'aria-label' | 'aria-labelledby' | 'tabIndex' | 'style' |
  'contentEditable' | 'dangerouslySetInnerHTML' | 'ref' | 'asChild' | 'onChange' | 'defaultValue' | 'onNavigate';
const switcherBoundary: Record<Extract<keyof ComponentProps<typeof LanguageSwitcher>, ForbiddenSwitcherProp>, never> = {};
const replaceLanguage = () => {
  // @ts-expect-error The pair is readonly.
  switcherProps.items[0] = primaryLanguage;
};
export function TopBarMobileSamples() {
  return createElement(TopBar, { ...topBarProps, contentWidth: 'content', mobileNavigation: compactNavigation, items: [
    { id: 'home', label: 'Home', href: '#home' },
    { id: 'about', label: 'About', href: '#about', 'aria-current': 'page' }
  ], children: [
    createElement(TopBarBrand, { key: 'brand', ...topBarPart }),
    createElement(TopBarEnd, { key: 'end', children: [
      createElement('button', { key: 'preferences' }, 'Preferences'),
      createElement(LanguageSwitcher, { ...switcherProps, key: 'language' })
    ] })
  ] });
}
// @ts-expect-error The launcher needs a localized name.
const mobileMissingLabel: TopBarMobileNavigation = { title: 'Menu', dismissLabel: 'Close' };
// @ts-expect-error The sheet needs a localized title.
const mobileMissingTitle: TopBarMobileNavigation = { label: 'Open', dismissLabel: 'Close' };
// @ts-expect-error The dismiss control needs a localized name.
const mobileMissingDismiss: TopBarMobileNavigation = { label: 'Open', title: 'Menu' };
// @ts-expect-error End can only be placed in the bar or sheet.
const mobileInvalidPlacement: TopBarMobileNavigation = { ...compactNavigation, endPlacement: 'inline' };
// @ts-expect-error A navigation name is required.
const topBarMissingLabel: TopBarProps = { items: [], children: null };
// @ts-expect-error Items are required.
const topBarMissingItems: TopBarProps = { label: 'Main', children: null };
// @ts-expect-error Native state is a closed set.
const topBarInvalidState: TopBarProps = { ...topBarProps, 'data-state': 'open' };
// @ts-expect-error The header role cannot be overridden.
const topBarRole: TopBarProps = { ...topBarProps, role: 'navigation' };
// @ts-expect-error Only approved backing values are supported.
const topBarBackground: TopBarProps = { ...topBarProps, initialBackground: 'overlay' };
// @ts-expect-error Only approved row widths are supported.
const topBarWidth: TopBarProps = { ...topBarProps, contentWidth: 'narrow' };
// @ts-expect-error The document opts into Pulso, not a component prop.
const topBarRegister: TopBarProps = { ...topBarProps, register: 'pulso' };
export type TopBarNegatives = [typeof topBarMissingLabel, typeof topBarMissingItems, typeof topBarInvalidState, typeof topBarRole, typeof topBarBackground, typeof topBarWidth, typeof topBarRegister];

// Keep PageHeader samples outside App so the existing button-count/focus harness stays unchanged.
const pageHeaderLevel: PageHeaderLevel = 2;
export const pageHeaderProps: PageHeaderProps = { title: 'Projects', eyebrow: 'Workspace', level: pageHeaderLevel };
// createElement erases the exotic Button target identity; restore only this known factory target.
const pageLinkAction = createElement(Button, { asChild: true, children: createElement('a', { href: '#new' }, 'New project') }) as ReactElement<ButtonProps, typeof Button>;
// Restore only the known IconButton factory target erased by createElement.
const pageLeadingAction = createElement(IconButton, { label: 'Open navigation', icon: createElement('svg'), asChild: true, children: createElement('a', { href: '#navigation' }) }) as ReactElement<IconButtonProps, typeof IconButton>;
export function PageHeaderSamples({ title = 'Projects' }: { title?: string }) {
  return createElement('main', null,
    createElement(PageHeader, { title: 'Minimal', id: 'page-minimal' }),
    createElement(PageHeader, { ...pageHeaderProps, title, id: 'page-single', dir: 'rtl', actions: pageLinkAction }),
    createElement(PageHeader, { title: 'Grouped', id: 'page-grouped', actions: createElement(ButtonGroup, { variant: 'spaced', label: 'Project actions', children: [
      createElement(Button, { key: 'import', variant: 'secondary', disabled: true, children: 'Import' }),
      createElement(Button, { key: 'new', children: 'New project' })
    ] }) }),
    createElement(PageHeader, { title, id: 'page-leading', eyebrow: 'Workspace', lede: 'Browse projects', leadingAction: pageLeadingAction, actions: createElement(ButtonGroup, { variant: 'spaced', label: 'Project actions', children: [
      createElement(Button, { key: 'import', children: 'Import' }),
      createElement(Button, { key: 'new', children: 'New project' })
    ] }) }));
}
// @ts-expect-error A visible title is required.
const missingPageTitle: PageHeaderProps = {};
// @ts-expect-error Heading rank is semantic h1-h6, never a visual size.
const invalidPageLevel: PageHeaderProps = { title: 'Projects', level: 7 };
// @ts-expect-error Plain strings only, not rich headings.
const richPageTitle: PageHeaderProps = { title: createElement('em', null, 'Projects') };
// @ts-expect-error Arrays are not one supported action element.
const arrayPageActions: PageHeaderProps = { title: 'Projects', actions: [createElement(Button, { children: 'New' })] };
// @ts-expect-error Text is not a supported action element.
const textPageActions: PageHeaderProps = { title: 'Projects', actions: 'New' };
// @ts-expect-error Leading action is one IconButton element, not text.
const textPageLeading: PageHeaderProps = { title: 'Projects', leadingAction: 'Back' };
// @ts-expect-error Leading action does not accept arrays.
const arrayPageLeading: PageHeaderProps = { title: 'Projects', leadingAction: [pageLeadingAction] };
// @ts-expect-error Lede is plain text, not a React element.
const elementPageLede: PageHeaderProps = { title: 'Projects', lede: createElement('em', null, 'Overview') };
// @ts-expect-error No arbitrary children slot.
const pageChildren: PageHeaderProps = { title: 'Projects', children: 'Extra' };
// @ts-expect-error No root ref API.
const pageRef: PageHeaderProps = { title: 'Projects', ref: createRef<HTMLElement>() };
// @ts-expect-error No root Slot API.
const pageSlot: PageHeaderProps = { title: 'Projects', asChild: true };
// @ts-expect-error No editorial register axis.
const pageRegister: PageHeaderProps = { title: 'Projects', register: 'show' };
// @ts-expect-error Generated heading content cannot be replaced with HTML.
const pageHtml: PageHeaderProps = { title: 'Projects', dangerouslySetInnerHTML: { __html: 'Other' } };
type tableRow = TableRow & { name: string; score: number };
const tableRows: tableRow[] = [{ id: 'a', name: 'First', score: 2 }];
const tableColumns: TableColumn<tableRow>[] = [{ id: 'name', header: 'Name', cell: (row) => row.name, sortValue: (row) => row.name }];
const tableSort: TableSort = { columnId: 'name', direction: 'ascending' };
const tableDirection: TableSortDirection = tableSort.direction;
const tableFormat: TableColumnFormat = 'text';
const tableVariant: TableVariant = 'data';
const tableSize: TableSize = 'sm';
const tableMaxHeight: TableMaxHeight = 'md';
const tableMessages: Partial<TableMessages> = { empty: 'Nothing' };
export const tableProps: TableProps<tableRow> = { label: 'Items', columns: tableColumns, rows: tableRows, variant: tableVariant, size: tableSize, maxHeight: tableMaxHeight, messages: tableMessages, sort: tableSort };
export function tableSample() { return createElement(Table<tableRow>, tableProps); }
// @ts-expect-error Details cannot enable selection.
const tableInvalidDetails: TableProps<tableRow> = { label: 'Items', columns: tableColumns, rows: tableRows, variant: 'details', selectable: true };
// @ts-expect-error Row accessors are typed against the consumer's row.
const tableInvalidColumn: TableColumn<tableRow> = { id: 'x', header: 'X', cell: (row) => row.missing };
void [tableDirection, tableFormat, tableInvalidDetails, tableInvalidColumn];
const timelineVariant: TimelineVariant = 'chat';
const timelineSize: TimelineSize = 'sm';
const timelineTime: TimelineTime = { text: '12:30', dateTime: '2026-10-29T12:30:00Z' };
const timelineEvent: TimelineEvent = { id: 'release', time: timelineTime, category: 'Release', body: createElement('b', null, 'Published') };
const timelineMessage: TimelineChatItem = { id: 'first', time: timelineTime, platform: { name: 'Community', icon: 'twitch' }, author: { name: 'Alex', avatar: {}, moderator: true }, message: '<b>!help</b>', command: true };
const timelineMessages: Partial<TimelineMessages> = { command: 'Instruction' };
export const timelineProps: TimelineProps = { variant: timelineVariant, size: timelineSize, label: 'Chat, oldest first', items: [timelineMessage], messages: timelineMessages };
export function TimelineSamples({ appended = false, silent = false }: { appended?: boolean; silent?: boolean }) {
  return createElement(Timeline, { ...timelineProps, variant: 'chat', 'aria-live': silent ? 'off' : 'polite', items: appended ? [timelineMessage, { ...timelineMessage, id: 'second', message: 'Next' }] : [timelineMessage] });
}
export function TimelineEvents() {
  return createElement(Timeline, { label: 'Events', items: [timelineEvent] });
}
// @ts-expect-error Stable ids are required data, never generated from array positions.
const unidentifiedEvent: TimelineEvent = { time: timelineTime, category: 'Release', body: 'Published' };
// @ts-expect-error Both visible time and machine-readable datetime are required.
const incompleteTime: TimelineTime = { text: '12:30' };
// @ts-expect-error Chat messages are plain text, never arbitrary ReactNode content.
const richChat: TimelineChatItem = { ...timelineMessage, message: createElement('b', null, 'Hello') };
// @ts-expect-error A collection requires a non-empty accessible-name input.
const unnamedTimeline: TimelineProps = { items: [] };
// @ts-expect-error Items are required even for an empty collection.
const missingTimelineItems: TimelineProps = { label: 'Events' };
// @ts-expect-error Event anatomy rejects chat entries without the chat discriminant.
const mixedTimeline: TimelineProps = { label: 'Events', items: [timelineMessage] };
// @ts-expect-error Chat cannot receive event entries.
const eventChat: TimelineProps = { variant: 'chat', label: 'Chat', items: [timelineEvent] };
// @ts-expect-error Events are always live-off.
const speakingEvents: TimelineProps = { label: 'Events', items: [], 'aria-live': 'polite' };
// @ts-expect-error Assertive priority is unsupported in chat.
const assertiveChat: TimelineProps = { variant: 'chat', label: 'Chat', items: [], 'aria-live': 'assertive' };
// @ts-expect-error Native role is protected.
const menuTimeline: TimelineProps = { label: 'Events', items: [], role: 'menu' };
// @ts-expect-error Caller children cannot replace the collection.
const childrenTimeline: TimelineProps = { label: 'Events', items: [], children: 'Other' };
// @ts-expect-error No public viewport or root ref API.
const refTimeline: TimelineProps = { label: 'Events', items: [], ref: createRef<HTMLDivElement>() };
// @ts-expect-error No slotted composition API.
const slottedTimeline: TimelineProps = { label: 'Events', items: [], asChild: true };
// @ts-expect-error Viewport dimensions use the closed preset set.
const numericTimeline: TimelineProps = { label: 'Events', items: [], size: 200 };
const tileType: SelectTileType = 'single';
const tileRatio: SelectTileRatio = 'portrait';
const tileThumb: SelectTileThumbnail = { src: 'preview.png' };
const tileOptions: SelectTileOption[] = [
  { value: 'camera', label: 'Camera', meta: 'Two layers', live: true, badge: 'Live', thumb: tileThumb },
  { value: 'slides', label: 'Slides' }
];
const singleTile: Extract<SelectTileProps, { type: 'single' }> = { type: tileType, label: 'Scenes', options: tileOptions, ratio: tileRatio, name: 'scene', required: true };
const multipleTile: Extract<SelectTileProps, { type: 'multiple' }> = { type: 'multiple', label: 'Outputs', options: tileOptions, defaultValue: ['slides'] };
export const textOnlyTile: Extract<SelectTileProps, { type: 'single' }> = { ...singleTile, variant: 'text-only' };
export function SelectTileTextOnlySample() { return createElement(SelectTile, textOnlyTile); }
// @ts-expect-error Text-only presentation is single-mode only.
const tileMultipleTextOnly: SelectTileProps = { ...multipleTile, variant: 'text-only' };
// @ts-expect-error Variant is restricted to the approved presentation choices.
const tileCompact: SelectTileProps = { ...singleTile, variant: 'compact' };
export const tileRequests: (string | string[])[] = [];
export function SelectTileSamples({ multiple = false, value }: { multiple?: boolean; value?: string }) {
  if (multiple) {
    const props: Extract<SelectTileProps, { type: 'multiple' }> = {
      ...multipleTile, onValueChange: (next) => tileRequests.push(next)
    };
    return createElement(SelectTile, props);
  }
  const props: Extract<SelectTileProps, { type: 'single' }> = {
    ...singleTile, value, onValueChange: (next) => tileRequests.push(next)
  };
  return createElement(SelectTile, props);
}
// @ts-expect-error Single values are scalar strings, never arrays.
const tileSingleArray: SelectTileProps = { type: 'single', label: 'Scenes', options: [], value: [] };
// @ts-expect-error Multiple groups do not submit native form fields.
const tileMultipleName: SelectTileProps = { type: 'multiple', label: 'Scenes', options: [], name: 'scene' };
// @ts-expect-error Multiple groups cannot require native form validity.
const tileMultipleRequired: SelectTileProps = { type: 'multiple', label: 'Scenes', options: [], required: true };
// @ts-expect-error Live choices require readable badge copy.
const tileUndescribedLive: SelectTileOption = { value: 'camera', label: 'Camera', live: true };
// @ts-expect-error Media proportions accept only the six approved presets.
const tileNumericRatio: SelectTileProps = { ...singleTile, ratio: 1.5 };
// @ts-expect-error SelectTile exposes no public ref API.
const tileRef: SelectTileProps = { ...singleTile, ref: createRef<HTMLDivElement>() };
// @ts-expect-error There is no custom children renderer.
const tileChildren: SelectTileProps = { ...singleTile, children: 'Custom tile' };
// @ts-expect-error There is no asChild composition API.
const tileAsChild: SelectTileProps = { ...singleTile, asChild: true };
export const popoverTriggerRef = createRef<HTMLButtonElement>();
export const popoverCloseRef = createRef<HTMLButtonElement>();
const popoverTriggerProps: PopoverTriggerProps = {
  asChild: true, children: createElement(Button, { children: 'Packed settings' }), id: 'popover-trigger'
};
const popoverCloseProps: PopoverCloseProps = {
  asChild: true, children: createElement(IconButton, { label: 'Close packed settings', icon: createElement(Icon, { name: 'close' }) })
};
const popoverContentProps: PopoverContentProps = {
  label: 'Packed settings', side: 'bottom', align: 'start', className: 'max-w-full',
  children: [
    createElement('input', { key: 'field', 'aria-label': 'Display name', defaultValue: 'Desk' }),
    createElement(PopoverClose, { ...popoverCloseProps, key: 'close', ref: popoverCloseRef })
  ]
};
export function PopoverSamples({ open, onOpenChange, modal = false }: Omit<PopoverProps, 'children'>) {
  return createElement(Popover, { open, onOpenChange, modal, children: [
    createElement(PopoverTrigger, { ...popoverTriggerProps, key: 'trigger', ref: popoverTriggerRef }),
    createElement(PopoverContent, { ...popoverContentProps, key: 'content' })
  ] });
}
// @ts-expect-error A1 reserves the Content id for Radix relationship integrity.
const customPopoverId: PopoverContentProps = { label: 'Settings', children: 'Details', id: 'custom' };
// @ts-expect-error Content requires its dialog name.
const unnamedPopoverContent: PopoverContentProps = { children: 'Details' };
// @ts-expect-error Content does not expose forceMount.
const forcedPopoverContent: PopoverContentProps = { label: 'Settings', children: 'Details', forceMount: true };
// @ts-expect-error Content does not expose an appearance style override.
const styledPopoverContent: PopoverContentProps = { label: 'Settings', children: 'Details', style: { color: 'red' } };
// @ts-expect-error Only Trigger and Close expose refs, not Content.
const refPopoverContent = createElement(PopoverContent, { ...popoverContentProps, ref: createRef<HTMLDivElement>() });
// @ts-expect-error A slotted Trigger requires an element, not text.
const textPopoverTrigger: PopoverTriggerProps = { asChild: true, children: 'Settings' };
// @ts-expect-error Native Trigger always uses type=button.
const submitPopoverTrigger: PopoverTriggerProps = { children: 'Settings', type: 'submit' };
// @ts-expect-error Close requires consumer-supplied named content.
const emptyPopoverClose: PopoverCloseProps = {};
export const menuSelections: string[] = [];
export const menuRecipe: string = menuVariants();
const menuTone: MenuTone = 'danger';
const menuAlign: MenuAlign = 'end';
const menuSide: MenuSide = 'bottom';
const menuAction: MenuActionItem = { id: 'edit', label: 'Edit', icon: 'pencil', shortcut: '⌘E', onSelect: () => menuSelections.push('edit') };
const menuLink: MenuLinkItem = { kind: 'link', id: 'docs', label: 'Documentation', href: '#menu-docs' };
const menuSeparator: MenuSeparatorItem = { kind: 'separator', id: 'separator' };
const menuLabel: MenuLabelItem = { kind: 'label', id: 'label', label: 'Actions' };
const menuSubmenu: MenuSubmenuItem = { kind: 'submenu', id: 'more', label: 'More', items: [menuAction, menuLink] };
export const menuEntries: MenuEntry[] = [menuLabel, menuAction, menuLink, menuSubmenu, menuSeparator, { id: 'delete', label: 'Delete', tone: menuTone }];
export const menuProps: MenuProps = { children: createElement(Button, { children: 'Menu actions', id: 'menu-trigger' }), items: menuEntries, align: menuAlign, side: menuSide };
// This consumer copies the documented static recipe; it never imports the internal helper.
const accountTriggerClass = cn(
  surfaceVariants({ tone: 'surface-1', elevation: 1, padding: 'none', radius: 'full' }),
  'group inline-flex items-center gap-1 min-h-10 pointer-coarse:min-h-11 pl-1 pr-1.5 border-border-hairline-strong text-fg-secondary cursor-pointer hover:bg-surface-2 hover:border-border-brand hover:text-fg-default aria-expanded:bg-surface-2 aria-expanded:border-border-brand aria-expanded:text-fg-default focus-visible:outline-none focus-visible:shadow-focus transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] motion-reduce:transition-none'
);
export function AccountMenuSample() {
  return createElement('div', { className: cn('eg-user-menu inline-flex') }, createElement(Menu, {
    children: createElement('button', { type: 'button', id: 'account-trigger', 'aria-label': 'Account menu', className: accountTriggerClass },
      createElement(Avatar, { size: 'md' }),
      createElement(Icon, { name: 'chevron-down', className: cn('size-4 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)] motion-safe:group-aria-expanded:rotate-180 motion-reduce:transition-none') })),
    header: createElement(Fragment, null, createElement(Avatar, { size: 'lg' }),
      createElement('span', { className: cn('min-w-0') },
      createElement('span', { className: cn('block font-sans text-label-default text-fg-default') }, 'Guest'),
      createElement('span', { className: cn('block font-sans text-label-default text-fg-muted') }, 'Sign in to save content'))),
    items: [{ kind: 'link', id: 'profile', label: 'Profile', href: '#profile' },
      { kind: 'separator', id: 'account-separator' }, { id: 'sign-in', label: 'Sign in', tone: 'primary' }],
    side: 'bottom', align: 'end', className: 'min-w-62.5',
    onNavigate: (_entry, event) => event.preventDefault()
  }));
}
export function MenuSample({ open }: { open?: boolean }) {
  return createElement(Menu, { ...menuProps, open, onNavigate: (_entry, event) => event.preventDefault() });
}
// @ts-expect-error Link entries require href.
const invalidMenuLink: MenuEntry = { kind: 'link', id: 'link', label: 'Missing destination' };
// @ts-expect-error Nested submenus are outside v0.1.
const invalidMenuDepth: MenuSubmenuItem = { kind: 'submenu', id: 'sub', label: 'Sub', items: [menuSubmenu] };
// @ts-expect-error The old type discriminator is not an alias.
const invalidMenuType: MenuEntry = { type: 'item', id: 'old', label: 'Old' };
// @ts-expect-error Menu forwards no native props.
const nativeMenu: MenuProps = { ...menuProps, id: 'unsupported' };
// @ts-expect-error Menu has no public ref API.
const refMenu: ComponentProps<typeof Menu> = { ...menuProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Menu requires one trigger element.
const missingMenuTrigger: MenuProps = { items: [] };
const itemStatus: Exclude<ListItemStatus, 'empty'> = 'off';
const itemVariant: ListItemVariant = 'row';
const itemPartProps: ListItemPartProps = { title: 'Item context' };
export const itemChildRef = createRef<HTMLLIElement>();
export const itemActivations: string[] = [];
export function ListItemSamples({ status = itemStatus }: { status?: Exclude<ListItemStatus, 'empty'> }) {
  return createElement('ul', null, createElement(ListItem, {
    asChild: true, status, variant: itemVariant,
    children: createElement('li', { ref: itemChildRef, id: 'consumer-item' },
      createElement(ListItemBody, null,
        createElement(ListItemContent, null, 'Release notes'),
        createElement(ListItemMedia, null, createElement('img', { src: 'artwork.png', alt: 'Release artwork' }))),
      createElement(ListItemMeta, itemPartProps, status),
      createElement(ListItemActions, null, createElement(Button, {
        onClick: () => itemActivations.push('show'), children: 'Show'
      }))) }));
}
export const itemCard: ListItemProps = { children: createElement(ListItemFooter, null, 'Context') };
export const emptyItem: ListItemProps = {
  status: 'empty', asChild: true,
  children: createElement('button', { type: 'button' }, 'Create item')
};
// @ts-expect-error Root children are required.
const missingItemChildren: ListItemProps = {};
// @ts-expect-error Empty requires Slot composition with a native action.
const emptyContainer: ListItemProps = { status: 'empty', children: 'Create item' };
// @ts-expect-error Empty supports card only.
const compactEmpty: ListItemProps = { status: 'empty', variant: 'compact', asChild: true, children: createElement('button') };
// @ts-expect-error Slot requires one element, not plain text.
const textSlot: ListItemProps = { asChild: true, children: 'Item' };
// @ts-expect-error Root exposes no ref; the Slot child may retain its own.
const itemRef: ListItemProps = { children: 'Item', ref: createRef<HTMLDivElement>() };
// @ts-expect-error Parts expose no ref.
const itemPartRef: ListItemPartProps = { ref: createRef<HTMLDivElement>() };
// @ts-expect-error Populated root is not an interactive role.
const itemRole: ListItemProps = { children: 'Item', role: 'button' };
// @ts-expect-error Populated root exposes no tab stop.
const itemTab: ListItemProps = { children: 'Item', tabIndex: 0 };
// @ts-expect-error Off is presentation, never disabled semantics.
const itemDisabled: ListItemProps = { children: 'Item', 'aria-disabled': true };
// @ts-expect-error Item has no domain create callback.
const itemCreate: ListItemProps = { children: 'Item', onCreate: () => undefined };
// @ts-expect-error The presentation status set is closed.
const unknownItemStatus: ListItemProps = { children: 'Item', status: 'published' };
export const editorialSizes: ListItemSize[] = ['md', 'sm'];
export function EditorialRowSamples({ size = editorialSizes[0] }: { size?: ListItemSize }) {
  // The row element itself must be the anchor: parts live inside it, never inside an inner anchor.
  return createElement('ul', null, createElement('li', null, createElement(ListItem, {
    asChild: true, variant: 'editorial', size,
    children: createElement('a', { href: '#note' },
      createElement(ListItemLeading, null,
        createElement('time', { dateTime: '2026-09-12' }, '12', createElement('small', null, 'SEP'))),
      createElement(ListItemBody, null,
        createElement(ListItemTitle, { level: 3, children: 'Reading the release train' }),
        createElement(ListItemMeta, null, 'Notes · 4 min read')),
      createElement(ListItemTrailing, null, '18:04'))
  })));
}
export function DividedRowSamples() {
  return createElement(ListItem, {
    variant: 'editorial-divided',
    children: [
      createElement(ListItemBody, { key: 'body' },
        createElement(ListItemTitle, { level: 4, children: 'Previous stream' }),
        createElement(ListItemMeta, null, '2026-08-30')),
      createElement(ListItemTrailing, { key: 'trailing' }, '42:11')
    ]
  });
}
// @ts-expect-error Editorial rows do not widen the empty presentation.
const editorialEmpty: ListItemProps = { status: 'empty', variant: 'editorial', asChild: true, children: createElement('button') };
// @ts-expect-error Sizes are a closed preset set.
const largeItem: ListItemProps = { children: 'Item', size: 'lg' };
// @ts-expect-error Heading ranks are h2-h6 only.
const rankOneTitle: ListItemTitleProps = { level: 1, children: 'Title' };
// @ts-expect-error The root owns the size preset, not a heading rank.
const rootLevel: ListItemProps = { children: 'Item', level: 3 };
// @ts-expect-error Editorial parts expose no ref.
const leadingRef: ComponentPropsWithoutRef<typeof ListItemLeading> = { ref: createRef<HTMLDivElement>() };
// @ts-expect-error Editorial parts expose no role.
const trailingRole: ComponentPropsWithoutRef<typeof ListItemTrailing> = { role: 'button' };
// @ts-expect-error Editorial parts expose no tab stop.
const leadingTab: ComponentPropsWithoutRef<typeof ListItemLeading> = { tabIndex: 0 };
// Keep grouped samples outside App so the existing button-count/focus harness stays unchanged.
const groupVariant: ButtonGroupVariant = 'attached';
export const groupProps: ButtonGroupProps = {
  variant: groupVariant, label: 'Save options', className: 'ms-auto',
  children: [createElement(Button, { key: 'save', size: 'sm', children: 'Save' }),
    createElement(IconButton, { key: 'options', label: 'More save options', size: 'md', variant: 'primary',
      icon: createElement(Icon, { name: 'chevron-down' }) })]
};
export function ButtonGroupSamples() {
  return createElement(ButtonGroup, { ...groupProps, id: 'grouped-actions', 'aria-describedby': 'group-help' });
}
// @ts-expect-error A group requires its action children.
const emptyGroup: ButtonGroupProps = {};
// @ts-expect-error Group role is fixed, not an arrow-key toolbar.
const toolbarGroup: ButtonGroupProps = { ...groupProps, role: 'toolbar' };
// @ts-expect-error label owns aria-label; aria-labelledby remains available.
const ariaNamedGroup: ButtonGroupProps = { ...groupProps, 'aria-label': 'Actions' };
// @ts-expect-error No group ref is exported.
const referencedGroup: ButtonGroupProps = { ...groupProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error The approved group axis is horizontal only.
const verticalGroup: ButtonGroupProps = { ...groupProps, orientation: 'vertical' };
// @ts-expect-error Children own sizing; no propagation API.
const sizedGroup: ButtonGroupProps = { ...groupProps, size: 'sm' };
// @ts-expect-error No root Slot composition API.
const slottedGroup: ButtonGroupProps = { ...groupProps, asChild: true };
// @ts-expect-error Only spaced and attached treatments are supported.
const segmentedGroup: ButtonGroupProps = { ...groupProps, variant: 'segmented' };
const buttonVariant: ButtonVariant = 'secondary';
const buttonSize: ButtonSize = 'sm';
export const buttonRef = createRef<HTMLButtonElement>();
export const buttonLinkRef = createRef<HTMLButtonElement>();
export const buttonProps: ButtonProps = { children: 'Save draft', icon: createElement(Icon, { name: 'check' }), variant: buttonVariant, size: buttonSize };
export const wrappedButtonProps: ButtonProps = { children: 'Save a long draft title', labelWrap: true };
// Keep these hosts outside ButtonSamples: the client harness asserts its existing button count.
export function ButtonWrapSamples() {
  return createElement('section', null,
    createElement(Button, { ...wrappedButtonProps, id: 'button-wrap-native' }),
    createElement(Button, { asChild: true, labelWrap: true, children: createElement('a', { href: '#projects', id: 'button-wrap-link' }, 'View long project details') }));
}
// @ts-expect-error labelWrap is a boolean, not a number.
const numericButtonWrap: ButtonProps = { children: 'Save', labelWrap: 1 };
export function ButtonSamples() {
  return createElement('section', { 'aria-label': 'Actions' },
    createElement(Button, { ...buttonProps, id: 'button-native', ref: buttonRef }),
    createElement(Button, { children: 'Saving draft', loading: true, id: 'button-loading' }),
    createElement(Button, { children: 'Unavailable', disabled: true, id: 'button-disabled' }),
    createElement(Button, { asChild: true, ref: buttonLinkRef, iconPosition: 'start', icon: createElement(Icon, { name: 'arrow-right' }),
      children: createElement('a', { href: '#projects', id: 'button-link' }, 'View projects') }));
}
// @ts-expect-error Button requires a visible label.
const missingButtonLabel: ButtonProps = {};
// @ts-expect-error Navigation composes a child anchor, never a Button href prop.
const buttonHref: ButtonProps = { children: 'Projects', href: '#projects' };
// @ts-expect-error Icon-only size treatments belong to IconButton.
const buttonIconVariant: ButtonProps = { children: 'Save', variant: 'icon' };
// @ts-expect-error Button dimensions are only lg, md and sm presets.
const buttonNumericSize: ButtonProps = { children: 'Save', size: 48 };
const slotProps: SlotProps = { 'aria-label': 'Composed documentation' };
export function SlotSample() {
  return createElement(Slot, slotProps,
    createElement('span', { 'aria-hidden': true }, '→'),
    createElement(Slottable, null, createElement('a', { href: '#composition' }, 'Documentation')));
}
export const slotReference = createElement(Slot, { ref: createRef<HTMLElement>() },
  createElement('a', { ref: createRef<HTMLAnchorElement>(), href: '#composition' }, 'Reference'));
// @ts-expect-error Slot itself does not expose an asChild prop.
const unsupportedSlotComposition: SlotProps = { asChild: true };
const unsupportedGaugeRef = createRef<HTMLDivElement>();
const icon = createElement('svg', { viewBox: '0 0 24 24' }, createElement('path', { d: 'M1 1h2v2H1z' }));
const gaugeState: GaugeState = 'warning';
const gaugeSize: GaugeSize = 'sm';
export const aspectWideRef = createRef<HTMLDivElement>();
export const aspectDefaults: AspectRatioProps = {};
export const aspectWide: AspectRatioProps = {
  ratio: 16 / 9, className: 'grid', id: 'media-wide', title: 'Wide media'
};
export function AspectSamples({ wideRatio = 16 / 9 }: { wideRatio?: number }) {
  return createElement('section', { 'aria-label': 'Media frames' },
    createElement(AspectRatio, { id: 'media-square', 'aria-label': 'Square media' }, 'Square content'),
    createElement(AspectRatio, { ...aspectWide, ratio: wideRatio, ref: aspectWideRef },
      createElement('img', { alt: 'Wide media', src: 'wide.png' })));
}
// The public ref is HTMLElement: it hosts the default span or the slotted HTML element, never an inference.
export const hiddenNoteRef = createRef<HTMLElement>();
export const slottedHeadingRef = createRef<HTMLElement>();
// A compliant custom child forwards props and its ref to one non-focusable HTML host.
const HiddenHeading = forwardRef<HTMLHeadingElement, ComponentPropsWithoutRef<'h2'>>((headingProps, ref) =>
  createElement('h2', { ...headingProps, ref })
);
const labelVariant: LabelVariant = 'choice';
export const labelDefaults: LabelProps = { children: 'Email address', htmlFor: 'consumer-email' };
export const labelChoice: LabelProps = {
  children: 'Choose a plan',
  htmlFor: 'consumer-plan',
  id: 'consumer-plan-label',
  variant: labelVariant
};
// The forwarded ref targets the native label element.
export const labelReference = createElement(Label, { ...labelDefaults, ref: createRef<HTMLLabelElement>() });
export function LabelSamples() {
  return createElement('div', { 'aria-label': 'Label samples' }, createElement(Label, labelDefaults), createElement(Label, labelChoice));
}
export const checkboxRef = createRef<HTMLButtonElement>();
export const checkboxDefaults: CheckboxProps = { 'aria-label': 'Notify subscribers' };
export function CheckboxSamples() {
  const mixed: CheckboxCheckedState = 'indeterminate';
  return createElement('section', { 'aria-label': 'Form options' },
    createElement(Checkbox, { ...checkboxDefaults, ref: checkboxRef, id: 'checkbox-default' }),
    createElement(Checkbox, { checked: mixed, id: 'checkbox-mixed', 'aria-label': 'Select all' }),
    createElement(Checkbox, { defaultChecked: true, disabled: true, id: 'checkbox-disabled', 'aria-label': 'Unavailable option' }),
    createElement('form', { id: 'checkbox-form' },
      createElement(Checkbox, { id: 'checkbox-form-control', name: 'notify', value: 'yes', required: true, 'aria-describedby': 'checkbox-hint', className: 'ms-1 ms-2' }),
      createElement('label', { htmlFor: 'checkbox-form-control' }, 'Email notifications'),
      createElement('p', { id: 'checkbox-hint' }, 'Saved with the form')));
}
// @ts-expect-error Checkbox has no asChild composition API.
const slottedCheckbox: CheckboxProps = { asChild: true };
// @ts-expect-error Checkbox owns its internal indicator; children are not public.
const checkboxChildren: CheckboxProps = { children: 'Option' };
// @ts-expect-error Checkbox is a fixed 14.4px control (18px ×0.8, #218), with no size axis.
const checkboxSize: CheckboxProps = { size: 'sm' };
// @ts-expect-error Mixed state is indeterminate, never the ARIA string mixed.
const invalidCheckboxState: CheckboxProps = { checked: 'mixed' };
// @ts-expect-error Native onChange is replaced by checked-change notification.
const checkboxChange: CheckboxProps = { onChange: () => undefined };
// @ts-expect-error Button type is owned by Radix Checkbox.
const checkboxType: CheckboxProps = { type: 'submit' };
const gaugeGroupRing: GaugeGroupRing = { label: 'Session quota', value: 42.5, state: 'warning', stateText: 'Review session' };
const gaugeGroupItems = [gaugeGroupRing, { label: 'Weekly quota', value: NaN }] as const satisfies GaugeGroupItems;
const gaugeGroupSize: GaugeGroupSize = 'sm';
export const gaugeGroupProps: GaugeGroupProps = { id: 'gaugeGroup-root', label: 'Packed usage limits', items: gaugeGroupItems, size: gaugeGroupSize };
export function gaugeGroupSample({ value = 42.5 }: { value?: number } = {}) {
  return createElement(GaugeGroup, { ...gaugeGroupProps, items: [{ ...gaugeGroupRing, value }, gaugeGroupItems[1]] });
}
export function gaugeGroupNumericSample() {
  const items: GaugeGroupItems = [gaugeGroupRing];
  return createElement(GaugeGroup, { id: 'gaugeGroup-numeric', label: 'Packed compact usage', items, size: 32, hideList: true });
}
export function gaugeGroupCompactSample() {
  const items: GaugeGroupItems = [
    { ...gaugeGroupRing, color: '#12ABef' },
    { label: 'Daily quota', value: 65, color: '#5CC8FF' },
    { label: 'Weekly quota', value: 18 }
  ];
  return createElement(GaugeGroup, {
    id: 'gaugeGroup-compact', label: 'Packed three-ring usage', items, size: 32,
    density: 'compact', hideList: true, center: 'Provider mark'
  });
}
// @ts-expect-error Density accepts only default and compact.
const gaugeGroupInvalidDensity: GaugeGroupProps = { ...gaugeGroupProps, density: 'dense' };
// @ts-expect-error A non-normal ring requires condition text.
const gaugeGroupInvalidRing: GaugeGroupRing = { label: 'Session', value: 1, state: 'warning' };
// @ts-expect-error GaugeGroup requires at least one reading.
const gaugeGroupEmptyItems: GaugeGroupItems = [];
// @ts-expect-error GaugeGroup permits no more than three readings.
const gaugeGroupFourItems: GaugeGroupItems = [gaugeGroupRing, gaugeGroupRing, gaugeGroupRing, gaugeGroupRing];
// @ts-expect-error GaugeGroup accepts presets and numbers, not CSS strings.
const gaugeGroupInvalidSize: GaugeGroupProps = { label: 'Usage', items: gaugeGroupItems, size: '64px' };
export const gaugeDefaults: GaugeProps = { label: 'Capacity', value: 42.5 };
export const gaugeWarning: GaugeProps = {
  label: 'Warning capacity', value: 42.5, state: gaugeState, stateText: 'Review capacity',
  valueText: '42.5 capacity units', size: 64.5, center: 0
};
export function GaugeSamples({ value = 42.5 }: { value?: number }) {
  return createElement('section', { 'aria-label': 'Measurements' },
    createElement(Gauge, { ...gaugeDefaults, value }),
    createElement(Gauge, gaugeWarning),
    createElement(Gauge, { label: 'Small capacity', value: 25, size: gaugeSize, center: icon }),
    createElement(Gauge, { label: 'Named capacity', value: 25, center: 'OK' })
  );
}
export const hiddenNote: VisuallyHiddenProps = {
  id: 'capacity-hint', className: 'consumer-hint', title: 'Screen reader hint', lang: 'en',
  children: 'All capacity values are percentages'
};
const skeletonVariant: SkeletonVariant = 'circle';
const skeletonSize: SkeletonSize = 'lg';
export const skeletonDefaults: SkeletonProps = { variant: 'line', size: 'md' };
export const skeletonStatic: SkeletonProps = { variant: 'line', size: 'md', pulse: false };
export const skeletonNative: SkeletonProps = {
  id: 'consumer-skeleton', title: 'Decorative placeholder', lang: 'en', className: 'consumer-skeleton'
};
export function SkeletonSamples() {
  const geometry: [SkeletonVariant, SkeletonSize][] = [
    ['line', 'sm'], ['line', 'md'], ['line', 'lg'],
    ['block', 'sm'], ['block', 'md'], ['block', 'lg'],
    ['circle', 'sm'], ['circle', 'md'], ['circle', 'lg']
  ];
  return createElement('section', { 'aria-label': 'Loading placeholders' },
    geometry.map(([variant, size]) => createElement(Skeleton, { key: variant + '-' + size, variant, size })),
    createElement(Skeleton, { variant: 'line', size: 'md', id: 'line-width', title: 'Line width override', className: 'w-3/4' }),
    createElement(Skeleton, { variant: 'block', size: 'md', id: 'block-width', className: 'w-1/2' }),
    createElement(Skeleton, { variant: 'line', size: 'md', id: 'pulse-default' }),
    createElement(Skeleton, { variant: 'line', size: 'md', id: 'pulse-static', pulse: false }),
    createElement(Skeleton, skeletonNative));
}
export const spinnerStatus: SpinnerProps = { label: 'Loading results', id: 'spinner-status' };
export const spinnerNative: SpinnerProps = {
  id: 'consumer-spinner', title: 'Uploading', lang: 'en', className: 'ms-2 consumer-spinner'
};
export function SpinnerSamples({ loading = true }: { loading?: boolean }) {
  const sizes: SpinnerSize[] = ['sm', 'md', 'lg'];
  return createElement('section', { 'aria-label': 'Activity indicators' },
    createElement(Spinner, spinnerStatus),
    sizes.map((size) => createElement(Spinner, { key: size, size, id: 'spinner-' + size })),
    // The host owns busy state; its spinner stays decorative and unmounts with loading.
    createElement('p', { id: 'busy-save', 'aria-busy': loading },
      loading ? createElement(Spinner, { size: 'sm' }) : null, 'Saving draft'),
    createElement(Spinner, spinnerNative));
}
export const statusDotPlaced: StatusDotProps = {
  state: 'error', id: 'rail-dot', title: 'Error', lang: 'en', className: 'absolute top-1 consumer-dot'
};
export function StatusDotSamples({ pulse }: { pulse?: boolean }) {
  const states: StatusDotState[] = ['running', 'idle', 'warning', 'error', 'stopped'];
  // The dot is decorative: each state word stays in adjacent text.
  return createElement('ul', { 'aria-label': 'Module states' },
    states.map((state) => createElement('li', { key: state }, createElement(StatusDot, { state, id: 'dot-' + state }), state)),
    createElement('li', null, createElement(StatusDot, { state: 'live', id: 'dot-live', pulse }), 'Live now'),
    createElement('li', null, createElement(StatusDot, { state: 'standby', id: 'dot-standby', pulse: false }), 'Upcoming live'),
    createElement('li', null, createElement(StatusDot, { id: 'dot-default' }), 'Default'),
    createElement('li', { style: { position: 'relative' } }, createElement(StatusDot, statusDotPlaced), 'egdev-sync'));
}
export const kbdSymbol: KbdProps = { children: '⌘K', label: 'Command K', id: 'kbd-command' };
export const kbdNative: KbdProps = {
  children: 'Esc', id: 'kbd-native', title: 'Close dialog', className: 'ms-1 ms-2 consumer-kbd'
};
export function KbdSamples() {
  // One Kbd per key; the consumer composes combos with plain text separators (D3).
  return createElement('p', { id: 'kbd-hint' },
    'Press ', createElement(Kbd, kbdSymbol), ' or ',
    createElement(Kbd, { children: 'Ctrl', id: 'kbd-ctrl' }), ' + ',
    createElement(Kbd, { children: 'K', label: '', id: 'kbd-k' }), ' to search. ',
    createElement(Kbd, kbdNative));
}
// Dropzone stays outside App so earlier components' focus harness remains unchanged.
export const receivedFiles: File[][] = [];
export const dropzoneRecipe: string = dropzoneVariants({ variant: 'inline' });
export const dropzoneProps: DropzoneProps = {
  onFiles: (files) => receivedFiles.push(files), accept: 'image/*', multiple: true,
  label: 'Add media', dropLabel: 'Release media', variant: 'inline', id: 'file-target', className: 'mt-2'
};
export function DropzoneSamples({ disabled = false }: { disabled?: boolean }) {
  return createElement(Dropzone, { ...dropzoneProps, disabled });
}
// @ts-expect-error onFiles is required; there is no uncontrolled form-file value.
const missingFilesCallback: DropzoneProps = {};
// @ts-expect-error Dropzone owns the button type.
const submittingDropzone: DropzoneProps = { ...dropzoneProps, type: 'submit' };
// @ts-expect-error No ref API on either React major.
const referencedDropzone: DropzoneProps = { ...dropzoneProps, ref: createRef<HTMLButtonElement>() };
// @ts-expect-error The button content is owned: upload icon and visible label.
const childDropzone: DropzoneProps = { ...dropzoneProps, children: 'Upload' };
// @ts-expect-error No asChild composition API.
const composedDropzone: DropzoneProps = { ...dropzoneProps, asChild: true };
// @ts-expect-error Drag state is internal, not a public over prop.
const forcedDropzone: DropzoneProps = { ...dropzoneProps, over: true };
// @ts-expect-error Drop handling is owned by the hook.
const interceptedDropzone: DropzoneProps = { ...dropzoneProps, onDrop: () => undefined };
// @ts-expect-error Paste handling is owned by the hook.
const interceptedPaste: DropzoneProps = { ...dropzoneProps, onPaste: () => undefined };
// @ts-expect-error No other visual treatments exist.
const invalidDropzone: DropzoneProps = { ...dropzoneProps, variant: 'solid' };
// AttachmentField stays outside App: it owns object URLs, paste scope and a live status region.
export const attachmentChanges: File[][] = [];
export const attachmentRejections: AttachmentRejection[][] = [];
export const attachmentReason: AttachmentRejectionReason = 'type';
export const attachmentMessages: Partial<AttachmentFieldMessages> = {
  itemLabel: (item: AttachmentItemInfo) => 'Picture ' + item.position + ', ' + item.sizeLabel,
  rejectedType: (files: File[], accepted: readonly string[]) => files.length + ' not in ' + accepted.join(', ')
};
export const attachmentUncontrolledProps: AttachmentFieldProps = {
  label: 'Attachments', defaultValue: [], onValueChange: (files) => attachmentChanges.push(files),
  onFilesRejected: (rejections) => attachmentRejections.push(rejections),
  acceptedTypes: ['image/png', 'image/*'], maxFileBytes: 1024, maxFiles: 3, messages: attachmentMessages,
  disabled: false, resetKey: 'save-0', id: 'attachments', className: 'mt-2'
};
export const attachmentControlledProps: AttachmentFieldProps = {
  label: 'Attachments', value: [], onValueChange: (files) => attachmentChanges.push(files), resetKey: 0
};
// @ts-expect-error The reset token accepts only a string or number in uncontrolled mode.
const invalidUncontrolledResetKey: AttachmentFieldProps = { label: 'Attachments', resetKey: true };
// @ts-expect-error The reset token accepts only a string or number in controlled mode.
const invalidControlledResetKey: AttachmentFieldProps = { label: 'Attachments', value: [], onValueChange: () => undefined, resetKey: {} };
export function AttachmentFieldSamples({ disabled = false }: { disabled?: boolean }) {
  return createElement(AttachmentField, { ...attachmentUncontrolledProps, disabled },
    createElement('textarea', { 'aria-label': 'Notes', id: 'attachment-notes' }));
}
// @ts-expect-error value requires onValueChange.
const valueWithoutHandler: AttachmentFieldProps = { label: 'Attachments', value: [] };
// @ts-expect-error value and defaultValue are never combined.
const valueAndDefault: AttachmentFieldProps = { label: 'Attachments', value: [], onValueChange: () => undefined, defaultValue: [] };
// @ts-expect-error Only image MIME types are allowed.
const textTypes: AttachmentFieldProps = { label: 'Attachments', acceptedTypes: ['text/plain'] };
// @ts-expect-error Paste handling is owned by the hook.
const interceptedAttachmentPaste: AttachmentFieldProps = { label: 'Attachments', onPaste: () => undefined };
// @ts-expect-error No ref API on either React major.
const referencedAttachmentField: AttachmentFieldProps = { label: 'Attachments', ref: createRef<HTMLDivElement>() };
// @ts-expect-error No asChild composition API.
const composedAttachmentField: AttachmentFieldProps = { label: 'Attachments', asChild: true };
// ShortcutRecorder stays outside App so the existing focus harness is unchanged.
const shortcutModifier: ShortcutModifier = 'ctrl';
const shortcutValue: ShortcutRecorderValue = { modifiers: [shortcutModifier, 'shift'], key: 'k' };
const shortcutMessages: Partial<ShortcutRecorderMessages> = {
  clear: 'Remove binding', keyLabel: (key) => key.toUpperCase()
};
const shortcutProps: ShortcutRecorderProps = {
  defaultValue: shortcutValue, onValueChange: (value: ShortcutRecorderValue | null) => { void value; },
  messages: shortcutMessages, id: 'packed-shortcut', 'aria-describedby': 'shortcut-help', className: 'mt-2'
};
export const controlledShortcut: ShortcutRecorderProps = {
  value: null, error: 'Unavailable.', 'aria-labelledby': 'shortcut-label', 'aria-invalid': true
};
export function ShortcutRecorderSample() {
  return createElement('section', null,
    createElement('p', { id: 'shortcut-help' }, 'Extra guidance.'),
    createElement(Field, {
      label: 'Quick menu shortcut', hint: 'Use an available binding.', aside: 'Escape cancels recording.',
      children: createElement(ShortcutRecorder, shortcutProps)
    })
  );
}
// @ts-expect-error A normalized shortcut needs at least one modifier.
const missingModifiers: ShortcutRecorderValue = { modifiers: [], key: 'k' };
// @ts-expect-error A public recorder cannot forward a ref.
const referencedShortcut: ShortcutRecorderProps = { ref: createRef<HTMLButtonElement>() };
// @ts-expect-error There is no asChild API on the recorder.
const composedShortcut: ShortcutRecorderProps = { asChild: true };
// @ts-expect-error The package entry never exports the recorder hook.
type PrivateShortcutHook = (typeof import('@egdev/ui'))['useShortcutRecorder'];
// @ts-expect-error The package entry never exports the recorder recipes.
type PrivateShortcutRecipe = (typeof import('@egdev/ui'))['shortcutRecorderVariants'];
// Countdown stays outside App: it owns a client clock, and the caller owns the optional action.
export const countdownExpirations: number[] = [];
export const countdownUnits: CountdownUnits = ['días', 'horas', 'min', 's'];
const countdownSize: CountdownSize = 'sm';
const countdownTone: CountdownTone = 'canvas';
export const countdownProps: CountdownProps = {
  deadline: Date.UTC(2030, 0, 2, 1, 1, 1), deadlineText: 'Jan 2, 2030, 01:01:01 UTC', id: 'launch-timer',
  label: 'Directo en', units: countdownUnits, size: countdownSize, tone: countdownTone,
  onExpire: (deadline) => { countdownExpirations.push(deadline); }, 'aria-describedby': 'launch-hint', className: 'mt-2'
};
export function CountdownSamples({ deadline = countdownProps.deadline }: { deadline?: number }) {
  return createElement('div', null,
    createElement('p', { id: 'launch-hint' }, 'Times are UTC.'),
    createElement(Countdown, { ...countdownProps, deadline }));
}
export function CountdownActionSample({
  deadline = countdownProps.deadline, deadlineText = countdownProps.deadlineText, id = 'with-action'
}: { deadline?: number; deadlineText?: string; id?: string } = {}) {
  return createElement(Countdown, {
    deadline, deadlineText, id, size: 'sm',
    actions: createElement(Button, { id: id + '-action', variant: 'dark', size: 'sm', children: 'Event details' })
  });
}
const countdownWithoutAction: CountdownProps = { ...countdownProps, actions: null };
// @ts-expect-error A string is not an action element.
const stringCountdownAction: CountdownProps = { ...countdownProps, actions: 'Event details' };
// @ts-expect-error A list is not a single element.
const listCountdownActions: CountdownProps = { ...countdownProps, actions: [createElement('button')] };
// @ts-expect-error Booleans are not elements or null.
const booleanCountdownAction: CountdownProps = { ...countdownProps, actions: false };
// @ts-expect-error deadline and deadlineText are required.
const missingDeadline: CountdownProps = { deadlineText: 'Soon' };
// @ts-expect-error No ISO-string coercion: the deadline is Unix epoch milliseconds.
const isoDeadline: CountdownProps = { ...countdownProps, deadline: '2030-01-02T00:00:00Z' };
// @ts-expect-error No Date coercion either.
const dateDeadline: CountdownProps = { ...countdownProps, deadline: new Date() };
// @ts-expect-error units is a fixed four-label tuple.
const shortUnits: CountdownProps = { ...countdownProps, units: ['d', 'h'] };
// @ts-expect-error The timer role is owned.
const alertCountdown: CountdownProps = { ...countdownProps, role: 'alert' };
// @ts-expect-error The live policy is owned: aria-live stays off.
const politeCountdown: CountdownProps = { ...countdownProps, 'aria-live': 'polite' };
// @ts-expect-error The visible label names the timer.
const renamedCountdown: CountdownProps = { ...countdownProps, 'aria-label': 'Timer' };
// @ts-expect-error Content is generated; there are no children.
const childCountdown: CountdownProps = { ...countdownProps, children: 'Soon' };
// @ts-expect-error No ref API on either React major.
const referencedCountdown: CountdownProps = { ...countdownProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error A passive readout has no tab stop.
const focusableCountdown: CountdownProps = { ...countdownProps, tabIndex: 0 };
// @ts-expect-error Only md and sm digit presets exist.
const largeCountdown: CountdownProps = { ...countdownProps, size: 'lg' };
// @ts-expect-error Only inherit and canvas tones exist; there is no legacy onDark flag.
const darkCountdown: CountdownProps = { ...countdownProps, tone: 'onDark' };
// @ts-expect-error There is no tick callback.
const tickingCountdown: CountdownProps = { ...countdownProps, onTick: () => undefined };
// Toast stays isolated from the generic focus/count harness; the store owns identity and ordering.
export const toastActions: string[] = [];
// Mutable holder: bundled consumer chunks must not reassign an imported binding.
export const packedToast: { api: ToastApi | null } = { api: null };
export function ToastSamples() {
  function Probe() {
    packedToast.api = useToast();
    return null;
  }
  const provider: ToastProviderProps = {
    label: 'Packed notifications ({hotkey})', announcementLabel: 'Packed notification',
    children: [createElement('main', { key: 'host' }, 'Toast host'), createElement(Probe, { key: 'probe' })]
  };
  return createElement(ToastProvider, provider);
}
export function packedToastOptions(withAction = true): ToastProps {
  const base = {
    title: 'Post published', tone: 'success', duration: Infinity,
    id: 'packed-toast', dismissLabel: 'Close packed notification',
    description: 'Ready to share.'
  } as const;
  if (withAction) {
    return {
      ...base,
      actions: createElement(Button, {
        size: 'md', onClick: () => toastActions.push('undo'), children: 'Undo packed publication'
      }),
      actionAltText: 'Undo publication from post history'
    };
  }
  return { ...base };
}
// @ts-expect-error A title is required.
const missingToastSummary: ToastProps = {};
// @ts-expect-error An action requires a persistent alternative route.
const missingToastAlternative: ToastProps = { title: 'Published', actions: createElement(Button, null, 'Undo') };
// @ts-expect-error Action children must be elements, not text.
const textToastAction: ToastProps = { title: 'Published', actions: 'Undo', actionAltText: 'History' };
// @ts-expect-error Toast derives urgency; type is not public.
const explicitToastType: ToastProps = { title: 'Published', type: 'foreground' };
// @ts-expect-error Toast has no ref API.
const toastRef: ToastProps = { title: 'Published', ref: createRef<HTMLLIElement>() };
// @ts-expect-error Toast owns its li root.
const slottedToast: ToastProps = { title: 'Published', asChild: true };
// @ts-expect-error Only top/bottom × start/end placements exist.
const centeredToastProvider: ToastProviderProps = { children: null, placement: 'center' };
void missingToastSummary; void missingToastAlternative; void textToastAction;
void explicitToastType; void toastRef; void slottedToast; void centeredToastProvider;

// Carousel stays outside App to preserve the existing intrinsic focus harness.
export const carouselChanges: string[] = [];
const carouselItems: CarouselItem[] = [
  { value: 'alpha', label: 'Alpha', children: createElement(Surface, null, 'First information') },
  { value: 'beta', label: 'Beta', children: createElement(Surface, null, 'Second information') },
  { value: 'gamma', label: 'Gamma', children: createElement(Surface, null, 'Third information') }
];
const carouselMessages: Partial<CarouselMessages> = { nextSlide: 'Next card' };
const carouselProps: CarouselProps = { label: 'Highlights', items: carouselItems, messages: carouselMessages };
export const carouselDefaultLayout: CarouselProps = { ...carouselProps, trackLayout: 'default' };
export const carouselFullWidthLayout: CarouselProps = { ...carouselProps, trackLayout: 'full-width' };
export const carouselDefaultVariant: CarouselProps = { ...carouselProps, variant: 'default' };
export const carouselCurrentEmphasis: CarouselProps = { ...carouselProps, variant: 'current-emphasis' };
export const carouselRailLayout: CarouselProps = {
  ...carouselProps, trackLayout: 'rail', variant: 'current-emphasis', actions: createElement('a', { href: '#archive' }, 'Browse archive'),
  fadeEdges: true, hideScrollbar: true, coverflow: true
};
export const absentCarouselActions: CarouselProps['actions'][] = [null, false, undefined];
export function CarouselSamples({ empty = false, ...props }: Pick<
  CarouselProps, 'value' | 'trackLayout' | 'variant' | 'actions' | 'fadeEdges' | 'hideScrollbar' | 'coverflow'
> & { empty?: boolean }) {
  return createElement(Carousel, { ...carouselProps, ...props, items: empty ? [] : carouselItems,
    onValueChange: (next: string) => carouselChanges.push(next) });
}
// @ts-expect-error The slot accepts one element, not a collection of elements.
const multipleCarouselActions: CarouselProps = { ...carouselProps, actions: [createElement('a'), createElement('button')] };
// @ts-expect-error Only false, not true, represents an absent action.
const trueCarouselAction: CarouselProps = { ...carouselProps, actions: true };
// @ts-expect-error Track layout is a closed inline union.
const invalidCarouselTrackLayout: CarouselProps = { ...carouselProps, trackLayout: 'edge' };
// @ts-expect-error Variant is the approved two-value union.
const invalidCarouselVariant: CarouselProps = { ...carouselProps, variant: 'spotlight' };
// @ts-expect-error Carousel requires a visible collection label.
const unlabelledCarousel: CarouselProps = { items: carouselItems };
// @ts-expect-error Carousel accepts stable string identities, not indexes.
const indexedCarousel: CarouselProps = { ...carouselProps, value: 1 };
// @ts-expect-error Carousel has no autoplay API.
const rotatingCarousel: CarouselProps = { ...carouselProps, autoplay: true };
// @ts-expect-error Carousel owns root semantics.
const selectedCarousel: CarouselProps = { ...carouselProps, role: 'tablist' };
// @ts-expect-error Carousel has no public ref.
const referencedCarousel: CarouselProps = { ...carouselProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Carousel slide entries require accessible names.
const unnamedSlide: CarouselItem = { value: 'missing', children: 'Information' };
// @ts-expect-error Carousel content is supplied through named items, not free root children.
const childCarousel: CarouselProps = { ...carouselProps, children: 'Information' };
// @ts-expect-error Internal helpers are not public composition APIs.
import type { carouselVariants } from '@egdev/ui';
const socialVariant: SocialLinksVariant = 'outline';
const socialSize: SocialLinksSize = 'lg';
const socialGap: SocialLinksGap = 2;
export const socialItems: SocialLinkItem[] = [
  { id: 'github', href: 'https://example.org/github', label: 'Project GitHub', icon: createElement(Icon, { name: 'github' }) },
  { id: 'youtube', href: 'https://example.org/youtube', label: 'Project videos', icon: createElement(Icon, { name: 'youtube' }), external: true, rel: 'me NOOPENER me' }
];
export const socialProps: SocialLinksProps = { items: socialItems, variant: socialVariant, size: socialSize, gap: socialGap };
export function SocialLinksSamples(props: Partial<SocialLinksProps> = {}) {
  return createElement(SocialLinks, { ...socialProps, id: 'social-profiles', ...props });
}
// @ts-expect-error The collection requires explicit data, never fabricated profiles.
const missingSocialItems: SocialLinksProps = {};
// @ts-expect-error No root asChild composition is exposed.
const slottedSocial: SocialLinksProps = { items: socialItems, asChild: true };
// @ts-expect-error Free children cannot replace the generated collection.
const socialChildren: SocialLinksProps = { items: socialItems, children: 'Profiles' };
// @ts-expect-error The accessible list name is label, not a root aria-label.
const socialAria: SocialLinksProps = { items: socialItems, 'aria-label': 'Profiles' };
// @ts-expect-error Root roles are owned by the generated native composition.
const socialRole: SocialLinksProps = { items: socialItems, role: 'navigation' };
// @ts-expect-error Only md and lg atom presets are supported.
const socialSmall: SocialLinksProps = { items: socialItems, size: 'sm' };
// @ts-expect-error The list gap is a token key, limited to 1 or 2.
const socialWideGap: SocialLinksProps = { items: socialItems, gap: 8 };
// @ts-expect-error No public ref API is exposed.
const socialRef = createElement(SocialLinks, { items: socialItems, ref: createRef<HTMLDivElement>() });
// @ts-expect-error Each entry requires its own accessible destination label.
const socialUnnamed: SocialLinkItem = { id: 'missing', href: 'https://example.org', icon: createElement(Icon, { name: 'github' }) };
// @ts-expect-error Per-item external owns target; a raw target escape is not public.
const socialRawTarget: SocialLinkItem = { ...socialItems[0], target: '_blank' };
// @ts-expect-error Glyphs are decorative ReactElements, not network-name strings.
const socialStringIcon: SocialLinkItem = { ...socialItems[0], icon: 'github' };
// Notice stays outside App to preserve the existing generic focus/count harness.
export const noticeTone: NoticeTone = 'warning';
export const noticeRecipe: string = noticeVariants({ tone: noticeTone, size: 'sm' });
export const noticeActivations: string[] = [];
export function NoticeSamples({ summary = 'Queue ready.', tone = 'neutral', size = 'md', role, actions = false }: {
  summary?: string; tone?: NoticeTone; size?: 'md' | 'sm'; role?: 'status' | 'alert'; actions?: boolean;
}) {
  const props: NoticeProps = {
    summary, tone, size, role, id: 'queue-notice', className: 'mt-4', children: 'Review queue details.',
    actions: actions ? createElement(Button, {
      size: 'sm', variant: 'secondary', onClick: () => noticeActivations.push('resume'), children: 'Resume'
    }) : undefined
  };
  return createElement(Notice, props);
}
// @ts-expect-error Notice requires a lead sentence.
const missingNoticeSummary: NoticeProps = {};
// @ts-expect-error The lead sentence is a string, not arbitrary React content.
const richNoticeSummary: NoticeProps = { summary: createElement('strong', null, 'Ready') };
// @ts-expect-error Brand is not a status family.
const brandNotice: NoticeProps = { summary: 'Ready.', tone: 'brand' };
// @ts-expect-error Only md and sm presets exist.
const largeNotice: NoticeProps = { summary: 'Ready.', size: 'lg' };
// @ts-expect-error Native role is restricted to status or alert.
const dialogNotice: NoticeProps = { summary: 'Ready.', role: 'dialog' };
// @ts-expect-error Notice has no public ref API.
const refNotice: NoticeProps = { summary: 'Ready.', ref: createRef<HTMLDivElement>() };
// @ts-expect-error Notice owns the root and does not expose asChild.
const slottedNotice: NoticeProps = { summary: 'Ready.', asChild: true };
// @ts-expect-error Persistent Notice has no dismiss callback.
const dismissibleNotice: NoticeProps = { summary: 'Ready.', onDismiss: () => undefined };

// SearchTrigger stays outside App so the intrinsic button count and focus harness remain unchanged.
export const searchTriggerRef = createRef<HTMLButtonElement>();
export const searchTriggerRefTarget: ComponentRef<typeof SearchTrigger> | null = searchTriggerRef.current;
export const searchActivations: string[] = [];
export const searchTriggerProps: SearchTriggerProps = {
  label: 'Search docs…', shortcut: 'Ctrl K', 'aria-keyshortcuts': 'Control+K', id: 'search-launcher', className: 'w-full',
  onClick: (event) => searchActivations.push(event.currentTarget.id)
};
export function SearchTriggerSamples({ compact = false, disabled = false }: { compact?: boolean; disabled?: boolean }) {
  return createElement(SearchTrigger, { ...searchTriggerProps, compact, disabled, ref: searchTriggerRef });
}
export function DefaultSearchTrigger() {
  return createElement(SearchTrigger);
}
// @ts-expect-error SearchTrigger owns the native button type.
const submittingSearch: SearchTriggerProps = { type: 'submit' };
// @ts-expect-error Content is owned: search icon, label and hint.
const childSearch: SearchTriggerProps = { children: 'Search' };
// @ts-expect-error The accessible name comes from label, never aria-label.
const ariaNamedSearch: SearchTriggerProps = { 'aria-label': 'Find' };
// @ts-expect-error No aria-labelledby naming route either.
const labelledSearch: SearchTriggerProps = { 'aria-labelledby': 'heading' };
// @ts-expect-error The native button role is fixed.
const linkSearch: SearchTriggerProps = { role: 'link' };
// @ts-expect-error A launcher is not a pressed toggle.
const pressedSearch: SearchTriggerProps = { 'aria-pressed': true };
// @ts-expect-error No asChild composition API; hosts wrap it in their own Trigger.
const composedSearch: SearchTriggerProps = { asChild: true };
// @ts-expect-error No onOpen callback; activation is native onClick.
const openingSearch: SearchTriggerProps = { onOpen: () => undefined };
// @ts-expect-error No open state is owned by the launcher.
const openSearch: SearchTriggerProps = { open: true };
// @ts-expect-error compact is a boolean presentation flag.
const stringCompact: SearchTriggerProps = { compact: 'yes' };
// @ts-expect-error shortcut is display text only.
const numericShortcut: SearchTriggerProps = { shortcut: 75 };

// ModuleCard stays outside App so the existing aggregate control-count/focus harness is unchanged.
const moduleCardLevel: ModuleCardLevel = 3;
const moduleCardVariant: ModuleCardVariant = 'banded';
const moduleCardTone: ModuleCardTone = 'overlay';
const moduleCardMessages: Partial<ModuleCardMessages> = { errorStatus: 'Review connection' };
export const moduleCardClicks: string[] = [];
const moduleCardAction = createElement(Button, { children: 'Review capability', onClick: () => moduleCardClicks.push('review') });
const moduleCardDefault: Extract<ModuleCardProps, { status?: 'default' }> = {
  title: 'Packed capability', children: 'Reusable capability details.', level: moduleCardLevel,
  variant: moduleCardVariant, tone: moduleCardTone, actions: moduleCardAction,
  footer: 'Updated recently', messages: moduleCardMessages, id: 'packed-module',
  className: 'col-span-full', 'aria-describedby': 'module-description'
};
const moduleCardError: Extract<ModuleCardProps, { status: 'error' }> = {
  ...moduleCardDefault, status: 'error', children: 'Check the connection before trying again.', actions: moduleCardAction
};
const moduleCardStopped: Extract<ModuleCardProps, { status: 'stopped' }> = {
  title: 'Packed capability', children: 'Enable this capability to continue.', level: moduleCardLevel,
  status: 'stopped', actions: moduleCardAction, id: 'packed-module'
};
export function ModuleCardSamples({ status = 'default' }: { status?: ModuleCardStatus }) {
  const card = status === 'stopped' ? createElement(ModuleCard, moduleCardStopped)
    : status === 'error' ? createElement(ModuleCard, moduleCardError) : createElement(ModuleCard, moduleCardDefault);
  return createElement('div', null, card,
    createElement(ModuleCard, { title: 'Second capability', children: 'Another independent summary.', id: 'second-module' }));
}
// @ts-expect-error A visible heading is required.
const unnamedModule: ModuleCardProps = { children: 'Body' };
// @ts-expect-error Meaningful body content is required.
const bodylessModule: ModuleCardProps = { title: 'Capability' };
// @ts-expect-error Error requires consumer-owned recovery actions.
const actionlessErrorModule: ModuleCardProps = { title: 'Capability', children: 'Problem', status: 'error' };
// @ts-expect-error Stopped requires consumer-owned Start/enable/details actions.
const actionlessStoppedModule: ModuleCardProps = { title: 'Capability', children: 'Paused', status: 'stopped' };
// @ts-expect-error Stopped rejects tonal bands.
const bandedStoppedModule: ModuleCardProps = { ...moduleCardStopped, variant: 'banded' };
// @ts-expect-error Stopped rejects overlay input.
const overlayStoppedModule: ModuleCardProps = { ...moduleCardStopped, tone: 'overlay' };
// @ts-expect-error Root naming/semantics belong to the article.
const relabelledModule: ModuleCardProps = { ...moduleCardDefault, 'aria-label': 'Other' };
// @ts-expect-error Passive articles have no root tab stop API.
const focusableModule: ModuleCardProps = { ...moduleCardDefault, tabIndex: 0 };
// @ts-expect-error There is no public ref API on either supported React major.
const referencedModule: ModuleCardProps = { ...moduleCardDefault, ref: createRef<HTMLElement>() };
// @ts-expect-error ModuleCard is not polymorphic.
const slottedModule: ModuleCardProps = { ...moduleCardDefault, asChild: true };
// @ts-expect-error Wide is parent grid placement, not an own prop.
const wideModule: ModuleCardProps = { ...moduleCardDefault, wide: true };
// @ts-expect-error Material uses tone, never a glass boolean.
const glassModule: ModuleCardProps = { ...moduleCardDefault, glass: true };

// ProjectCard samples stay outside App so the existing aggregate control-count/focus harness is unchanged.
const projectCardLevel: ProjectCardLevel = 3;
const projectCardLines: ProjectCardCodeLine[] = [
  { text: 'pnpm install' },
  { text: '# requires Node 20', kind: 'comment' }
];
const projectCardTagsProps: ProjectCardTagsProps = { items: ['React', 'Vitest'] };
const projectCardCodeProps: ProjectCardCodeProps = { label: 'Install commands', items: projectCardLines };
const projectCardBase: ProjectCardProps = {
  title: 'Packed project',
  level: projectCardLevel,
  index: '01',
  eyebrow: 'Open source',
  id: 'packed-project',
  className: 'col-span-full',
  'aria-describedby': 'project-description',
  children: [
    createElement('p', null, 'Reusable project summary.'),
    createElement(ProjectCardTags, projectCardTagsProps),
    createElement(ProjectCardCode, projectCardCodeProps),
    createElement(ProjectCardFooter, {
      children: createElement(Link, { href: '#packed-project', variant: 'underlined', children: 'View project' })
    })
  ]
};
export function ProjectCardSamples({
  variant = 'default',
  size = 'md'
}: {
  variant?: ProjectCardVariant;
  size?: ProjectCardSize;
}) {
  return createElement(ProjectCard, { ...projectCardBase, variant, size });
}
// The status is a consumer-composed Badge: the card owns no status word, tone or icon.
const projectCardStatus: ProjectCardProps = {
  ...projectCardBase,
  statusBadge: createElement(Badge, {
    tone: 'warning',
    icon: createElement(Icon, { name: 'alert' }),
    children: 'testing'
  })
};
export function ProjectCardStatusSample() {
  return createElement(ProjectCard, projectCardStatus);
}
// The footer takes one to three consumer-supplied actions: the card renders them verbatim in one wrapping row.
const projectCardActions: ProjectCardFooterProps = {
  children: [
    createElement(Link, { key: 'details', href: '#packed-details', variant: 'quiet', children: 'Details' }),
    createElement(Link, { key: 'source', href: '#packed-source', variant: 'quiet', children: 'GitHub' }),
    createElement(Button, { key: 'demo', size: 'sm', variant: 'neutral', children: 'Demo' })
  ]
};
export function ProjectCardActionsSample() {
  return createElement(ProjectCard, {
    title: 'Packed actions',
    id: 'packed-actions',
    children: createElement(ProjectCardFooter, projectCardActions)
  });
}
// @ts-expect-error The generated heading owns the article name.
const relabelledProjectCard: ProjectCardProps = { ...projectCardBase, 'aria-label': 'Other' };
// @ts-expect-error Passive articles have no root tab stop API.
const focusableProjectCard: ProjectCardProps = { ...projectCardBase, tabIndex: 0 };
// @ts-expect-error The article role belongs to the card.
const roleProjectCard: ProjectCardProps = { ...projectCardBase, role: 'region' };
// @ts-expect-error There is no public ref API on either supported React major.
const referencedProjectCard: ProjectCardProps = { ...projectCardBase, ref: createRef<HTMLElement>() };
// @ts-expect-error ProjectCard is not polymorphic.
const slottedProjectCard: ProjectCardProps = { ...projectCardBase, asChild: true };
// @ts-expect-error A visible heading is required.
const unnamedProjectCard: ProjectCardProps = { children: 'Body' };
// @ts-expect-error The status wrapper is card-owned, so it has no class surface.
const styledStatusProjectCard: ProjectCardProps = { ...projectCardBase, statusClassName: 'ml-2' };
// @ts-expect-error Internal hook is not public.
type ProjectCardPrivateHook = (typeof import('@egdev/ui'))['useProjectCard'];
// @ts-expect-error Internal root recipe is not public.
type ProjectCardPrivateRecipe = (typeof import('@egdev/ui'))['projectCardVariants'];
export type ProjectCardPrivateNegatives = [ProjectCardPrivateHook, ProjectCardPrivateRecipe];

// ArticleFeature samples stay outside App so the existing aggregate harnesses remain unchanged.
const articleFeatureCover: ArticleFeatureCoverProps = { coverWord: '/src', badge: 'Featured' };
const articleFeatureLevel: ArticleFeatureLevel = 3;
const articleFeatureNative: ArticleFeatureLinkProps = {
  title: 'Packed featured article',
  href: '#packed-article',
  level: articleFeatureLevel,
  eyebrow: 'Architecture',
  detail: '12 min · 18 Sep 2026',
  actionLabel: 'Read article',
  className: 'col-span-full',
  children: createElement(ArticleFeatureCover, articleFeatureCover)
};
const articleFeatureBase: ArticleFeatureProps = articleFeatureNative;
export function ArticleFeatureSamples() {
  return createElement(ArticleFeature, articleFeatureBase);
}
const articleFeatureSlotted: ArticleFeatureSlottedProps = {
  title: 'Packed slotted article',
  asChild: true,
  children: createElement('a', { href: '/packed-router' }, 'Router anchor')
};
// Both union branches stay visible to packed consumers.
export const articleFeatureBranchSamples: [ArticleFeatureLinkProps, ArticleFeatureSlottedProps] = [
  articleFeatureNative,
  articleFeatureSlotted
];
export function ArticleFeatureSlottedSamples() {
  return createElement(ArticleFeature, articleFeatureSlotted);
}
const articleFeatureMediaCover: ArticleFeatureCoverProps = {
  children: createElement(PhotoFrame, { ratio: 'auto', src: '/grid.svg', alt: '' })
};
const articleFeatureMedia: ArticleFeatureLinkProps = {
  ...articleFeatureNative,
  href: '#packed-media',
  children: createElement(ArticleFeatureCover, articleFeatureMediaCover)
};
export function ArticleFeatureMediaSample() {
  return createElement(ArticleFeature, articleFeatureMedia);
}
// @ts-expect-error The native branch requires href.
const articleFeatureMissingHref: ArticleFeatureProps = { title: 'Missing href' };
// @ts-expect-error The slotted branch accepts no href of its own.
const articleFeatureSlottedHref: ArticleFeatureProps = {
  title: 'Slotted href',
  asChild: true,
  href: '/packed-router',
  children: createElement('a', { href: '/packed-router' })
};
// @ts-expect-error Heading ranks are h2-h6 only.
const articleFeatureRank: ArticleFeatureProps = { ...articleFeatureBase, level: 1 };
// @ts-expect-error The whole-card anchor owns the role.
const articleFeatureRole: ArticleFeatureProps = { ...articleFeatureBase, role: 'article' };
// @ts-expect-error The whole-card anchor owns the single tab stop.
const articleFeatureTab: ArticleFeatureProps = { ...articleFeatureBase, tabIndex: 0 };
// @ts-expect-error The Material frame owns inline appearance.
const articleFeatureStyle: ArticleFeatureProps = { ...articleFeatureBase, style: { width: '20rem' } };
// @ts-expect-error Internal hooks are not public.
type ArticleFeaturePrivateHook = (typeof import('@egdev/ui'))['useArticleFeature'];
// @ts-expect-error Internal root recipe is not public.
type ArticleFeaturePrivateRecipe = (typeof import('@egdev/ui'))['articleFeatureVariants'];
export type ArticleFeaturePrivateNegatives = [ArticleFeaturePrivateHook, ArticleFeaturePrivateRecipe];

// TipCard samples stay outside App so the existing aggregate control-count/focus harness is unchanged.
const tipCardBase: TipCardProps = {
  title: 'Packed tip',
  badge: 'Tip',
  src: 'tip-cover.webp',
  alt: 'Cover of the packed tip',
  focalPoint: 'left',
  id: 'packed-tip',
  className: 'col-span-full'
};
const tipCardRank: TipCardLevel = 6;
export function TipCardSamples({ badge = 'Tip', level = 3, variant }: Pick<TipCardProps, 'badge' | 'level' | 'variant'>) {
  return createElement(TipCard, {
    ...tipCardBase,
    badge,
    level,
    variant,
    title: level === tipCardRank ? 'Packed tip six' : tipCardBase.title
  });
}
// @ts-expect-error Only the documented caption treatments are public.
const unsupportedTipCard: TipCardProps = { ...tipCardBase, variant: 'scrim' };
// @ts-expect-error The generated heading owns the article name.
const relabelledTipCard: TipCardProps = { ...tipCardBase, 'aria-label': 'Other' };
// @ts-expect-error Passive articles have no root tab stop API.
const focusableTipCard: TipCardProps = { ...tipCardBase, tabIndex: 0 };
// @ts-expect-error The article role belongs to the card.
const roleTipCard: TipCardProps = { ...tipCardBase, role: 'region' };
// @ts-expect-error There is no public ref API on either supported React major.
const referencedTipCard: TipCardProps = { ...tipCardBase, ref: createRef<HTMLElement>() };
// @ts-expect-error TipCard is not polymorphic.
const slottedTipCard: TipCardProps = { ...tipCardBase, asChild: true };
// @ts-expect-error The poster carries no children; every content slot is prop-driven.
const childTipCard: TipCardProps = { ...tipCardBase, children: 'Extra' };
// @ts-expect-error A visible heading is required.
const unnamedTipCard: TipCardProps = { src: 'tip-cover.webp', alt: 'Cover' };
// @ts-expect-error A cover image is required.
const unimagedTipCard: TipCardProps = { title: 'Packed tip', alt: 'Cover' };
// @ts-expect-error Cover alternative text is required.
const undescribedTipCard: TipCardProps = { title: 'Packed tip', src: 'tip-cover.webp' };
// @ts-expect-error Internal hook is not public.
type TipCardPrivateHook = (typeof import('@egdev/ui'))['useTipCard'];
// @ts-expect-error Internal root recipe is not public.
type TipCardPrivateRecipe = (typeof import('@egdev/ui'))['tipCardVariants'];
export type TipCardPrivateNegatives = [TipCardPrivateHook, TipCardPrivateRecipe];
// The standalone annotation and Field share public APIs, no workspace aliases.
// NowCard stays outside App so the existing aggregate control-count/focus harness is unchanged.
const nowCardLevel: NowCardLevel = 4;
const nowCardBadge = createElement(Badge, { tone: 'brand', variant: 'soft', children: 'Building' });
const nowCardSample: NowCardProps = {
  title: 'Currently building',
  level: nowCardLevel,
  statusBadge: nowCardBadge,
  'aria-describedby': 'now-description',
  className: 'col-span-full',
  children: [
    createElement(NowCardBody, { key: 'body', children: createElement('p', null, 'Shipping the web catalog layer.') }),
    createElement(NowCardFooter, {
      key: 'foot',
      children: [
        createElement(NowCardDetail, { key: 'detail', children: ['Next stream ', createElement('b', null, 'Thursday')] }),
        createElement(Link, { key: 'live', href: '#live', variant: 'underlined', children: 'Watch live' })
      ]
    })
  ]
};
// v0.4 (#564): the status band is opt-in. The label words and a decorative icon replace the Badge, and the typed
// union is closed.
const nowCardBandLabel = createElement(Fragment, null, createElement(Icon, { name: 'hammer', size: 'sm' }), 'Building');
const nowCardBand: NowCardProps = { ...nowCardSample, statusBadge: nowCardBandLabel, statusPresentation: 'band' };
const nowCardDate: NowCardProps = {
  title: 'Currently streaming', size: 'sm',
  children: createElement(NowCardFooter, { children: [
    createElement(NowCardDetail, { key: 'date', children: createElement(Fragment, null,
      'Next: ', createElement('b', null, createElement('time', { dateTime: '2026-11-05T18:00:00Z' }, 'Thu, Nov 5, 2026 at 18:00 UTC'))) }),
    createElement(IconButton, { key: 'stream', asChild: true, label: 'Open stream', variant: 'outline',
      icon: createElement(Icon, { name: 'twitch' }), children: createElement('a', { href: '#stream' }) })
  ] })
};
export function NowCardSamples({ size = 'md' }: { size?: NowCardSize }) {
  return createElement('div', null,
    createElement(NowCard, { ...nowCardSample, size, id: 'now-card' }),
    createElement(NowCard, { ...nowCardSample, size: 'sm', id: 'now-card-sm' }),
    createElement(NowCard, { ...nowCardBand, id: 'now-card-band' }),
    createElement(NowCard, { ...nowCardBand, size: 'sm', id: 'now-card-band-sm' }),
    createElement(NowCard, { ...nowCardDate, id: 'now-card-date' }),
    // The explicit default presentation is the unchanged pill.
    createElement(NowCard, { ...nowCardSample, statusPresentation: 'badge', id: 'now-card-pill' }),
    // Omitted, null and boolean slots render no wrapper at all.
    createElement(NowCard, { title: 'Currently exploring', id: 'now-omitted', children: createElement(NowCardBody, { children: 'Copy only.' }) }),
    createElement(NowCard, { title: 'Currently exploring', statusBadge: null, id: 'now-null', children: createElement(NowCardBody, { children: 'Copy only.' }) }),
    createElement(NowCard, { title: 'Currently exploring', statusBadge: false, id: 'now-boolean', children: createElement(NowCardBody, { children: 'Copy only.' }) }));
}
// @ts-expect-error A visible heading is required.
const unnamedNow: NowCardProps = {};
// @ts-expect-error Root naming belongs to the generated heading.
const relabelledNow: NowCardProps = { ...nowCardSample, 'aria-label': 'Other' };
// @ts-expect-error Root naming belongs to the generated heading.
const reheadedNow: NowCardProps = { ...nowCardSample, 'aria-labelledby': 'other-heading' };
// @ts-expect-error Passive articles have no root tab stop API.
const focusableNow: NowCardProps = { ...nowCardSample, tabIndex: 0 };
// @ts-expect-error There is no public ref API on either supported React major.
const referencedNow: NowCardProps = { ...nowCardSample, ref: createRef<HTMLElement>() };
// @ts-expect-error NowCard is not polymorphic.
const slottedNow: NowCardProps = { ...nowCardSample, asChild: true };
// @ts-expect-error Only md and sm densities are supported.
const sizedNow: NowCardProps = { ...nowCardSample, size: 'xs' };
// @ts-expect-error Heading rank is semantic 2-6, never a visual size.
const rankedNow: NowCardProps = { ...nowCardSample, level: 1 };
// @ts-expect-error The status presentation is a closed union: only badge and band.
const ribbonNow: NowCardProps = { ...nowCardSample, statusPresentation: 'ribbon' };
// @ts-expect-error Internal hook is not public.
type NowCardPrivateHook = (typeof import('@egdev/ui'))['useNowCard'];
// @ts-expect-error Internal part recipe is not public.
type NowCardPrivateRecipe = (typeof import('@egdev/ui'))['nowCardVariants'];
export type NowCardPrivateNegatives = [NowCardPrivateHook, NowCardPrivateRecipe];
export const messageTones: FieldMessageTone[] = ['description', 'info', 'warning', 'success', 'error'];
export const messageProps = { children: 'Message text', tone: 'description' } satisfies FieldMessageProps;
const richMessageContent = createElement('a', { href: '#setup' }, createElement('code', null, 'config.json'));
const richMessage: FieldMessageProps = { children: richMessageContent, id: 'rich-description' };
export function FieldMessageSamples({ tone = 'description' }: { tone?: FieldMessageTone }) {
  return createElement(Fragment, null,
    createElement('input', { id: 'message-control', 'aria-label': 'Message control', 'aria-describedby': 'standalone-message' }),
    createElement(FieldMessage, { ...messageProps, id: 'standalone-message', tone }),
    createElement(FieldMessage, richMessage),
    createElement(Field, { label: 'Checked name', hint: 'Looks good.', hintTone: 'success', children: createElement(Input, { id: 'message-field-control' }) }));
}
// @ts-expect-error Error presentation belongs to the separate Field.error validation path.
const invalidHintTone: FieldProps = { label: 'Name', children: createElement(Input), hintTone: 'error' };
// @ts-expect-error Info requires a string, not an interactive child.
const richInfo: FieldMessageProps = { children: richMessageContent, tone: 'info' };
// @ts-expect-error Warning requires a string, not an interactive child.
const richWarning: FieldMessageProps = { children: richMessageContent, tone: 'warning' };
// @ts-expect-error Success requires a string, not an interactive child.
const richSuccess: FieldMessageProps = { children: richMessageContent, tone: 'success' };
// @ts-expect-error Error requires a string, not an interactive child.
const richError: FieldMessageProps = { children: richMessageContent, tone: 'error' };
// @ts-expect-error FieldMessage does not expose ref forwarding.
const messageRef: FieldMessageProps = { children: 'Text', ref: createRef<HTMLParagraphElement>() };

// Field samples stay outside App so existing control counts and focus harnesses remain unchanged.
const fieldLayout: FieldLayout = 'stacked';
const trailingFieldLayout: FieldLayout = 'choice-trailing';
const fieldCounter: FieldCounter = { value: 294, max: 280 };
export const fieldControlRef = createRef<HTMLInputElement>();
export const fieldProps: FieldProps = {
  label: 'Post', layout: fieldLayout, hint: 'Keep it short', error: 'Shorten the post',
  aside: createElement('a', { href: '#posting' }, 'Posting guide'),
  counter: fieldCounter, readout: '294 characters', id: 'post-field', className: 'col-span-full',
  children: createElement(Input, { id: 'post-control', ref: fieldControlRef, 'aria-describedby': 'post-external' })
};
export function FieldSamples({ invalid = true }: { invalid?: boolean }) {
  return createElement('section', null,
    createElement('p', { id: 'post-external' }, 'External guidance'),
    createElement(Field, { ...fieldProps, error: invalid ? fieldProps.error : '' }),
    createElement(Field, { label: 'Notifications', layout: 'choice', hint: 'Receive updates', id: 'choice-field', children: createElement(Checkbox) }),
    createElement(Field, { label: 'Release alerts', layout: trailingFieldLayout, hint: 'Receive release news', id: 'trailing-field', children: createElement(Switch) }),
    createElement(Field, { label: 'Ring size', readout: '56 px', error: 'Size is too large', id: 'slider-field', children: createElement(Slider, { label: 'Ring size', defaultValue: 56 }) }));
}
// @ts-expect-error Field requires its label even when hidden.
const unnamedField: FieldProps = { children: createElement(Input), hideLabel: true };
// @ts-expect-error Field requires one element control.
const emptyField: FieldProps = { label: 'Title' };
// @ts-expect-error Text is not a compatible control element.
const textField: FieldProps = { label: 'Title', children: 'Input' };
// @ts-expect-error Field has no own ref API.
const referencedField: FieldProps = { ...fieldProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Field has no asChild API.
const slottedField: FieldProps = { ...fieldProps, asChild: true };
// @ts-expect-error Layout is a closed stacked/choice/choice-trailing axis.
const horizontalField: FieldProps = { ...fieldProps, layout: 'horizontal' };
// @ts-expect-error Control size belongs to the atom, not Field.
const smallField: FieldProps = { ...fieldProps, size: 'sm' };
// @ts-expect-error Counter requires both value and max.
const partialCounterField: FieldProps = { ...fieldProps, counter: { value: 1 } };
// @ts-expect-error Rich secondary content belongs to aside, not hint.
const richHintField: FieldProps = { ...fieldProps, hint: richMessageContent };
// @ts-expect-error Validation messages remain plain strings.
const richErrorField: FieldProps = { ...fieldProps, error: richMessageContent };
// Navigation samples stay outside App so its existing button/focus inventories remain unchanged.
const navTag: NavListTag = { children: 'New', tone: 'brand' };
const navSignal: NavListSignal = { state: 'live', text: 'Voting live' };
const navHome: NavListLink = { id: 'home', label: 'Home', href: '#home', 'aria-current': 'page', count: 0, tag: navTag };
const navBase: NavListGroupBase = { id: 'tools', label: 'Tools', items: [navHome] };
const navStatic: NavListStaticGroup = {
  ...navBase, kind: 'group', items: [{ id: 'guide', label: 'Guide', href: '#guide', lang: 'en-GB', hrefLang: 'fr-FR' }]
};
export const navRequests: boolean[] = [];
export const navNavigations: string[] = [];
const navDisclosure: NavListCollapsibleGroup = {
  id: 'content', kind: 'collapsible-group', label: 'Content', count: 4, signal: navSignal,
  onOpenChange: (next) => navRequests.push(next),
  items: [{ id: 'drafts', label: 'Drafts', href: '#drafts', hrefLang: 'fr', warning: 'Needs attention' }]
};
const navEntries: NavListEntry[] = [navHome, navStatic, navDisclosure];
export const navProps: NavListProps = {
  label: 'Workspace', items: navEntries, id: 'consumer-nav',
  onNavigate: (item, event) => { event.preventDefault(); navNavigations.push(item.id); }
};
export const navRecipe: string = navListVariants();
export function NavListSamples({ open = false }: { open?: boolean } = {}) {
  return createElement(NavList, { ...navProps, items: [navHome, navStatic, { ...navDisclosure, open }] });
}
// @ts-expect-error NavList requires a landmark name.
const unnamedNav: NavListProps = { items: [] };
// @ts-expect-error NavList owns its data-rendered children.
const navChildren: NavListProps = { label: 'Workspace', items: [], children: 'Wrong' };
// @ts-expect-error NavList cannot be changed into a menu.
const navRole: NavListProps = { label: 'Workspace', items: [], role: 'menu' };
// @ts-expect-error Groups contain rows only, never nested groups.
const nestedNav: NavListStaticGroup = { ...navStatic, items: [navStatic] };
// @ts-expect-error The approved discriminant is kind, not the historical type field.
const legacyNavKind: NavListLink = { ...navHome, type: 'link' };
// @ts-expect-error No disabled destination policy is exposed.
const disabledNavLink: NavListLink = { ...navHome, disabled: true };
// @ts-expect-error Signals use only StatusDot's live and standby states.
const invalidNavSignal: NavListSignal = { state: 'running', text: 'Running' };
// @ts-expect-error Navigation tags expose only neutral and brand tones.
const invalidNavTag: NavListTag = { children: 'New', tone: 'danger' };
// @ts-expect-error NavList exposes no ref API.
const navRef: ComponentProps<typeof NavList> = { ...navProps, ref: createRef<HTMLElement>() };
// @ts-expect-error NavList exposes no asChild API.
const slottedNav: NavListProps = { ...navProps, asChild: true };
export const navSelections: [HTMLButtonElement, MouseEvent][] = [];
const navAction: NavListAction = {
  kind: 'action', id: 'updates', label: 'Updates', icon: 'refresh-cw', count: 0,
  onSelect: (event) => navSelections.push([event.currentTarget, event.nativeEvent])
};
export function NavListActionSamples({ current = false } = {}) {
  const mixed: NavListItem[] = [
    { ...navHome, 'aria-current': undefined },
    { ...navAction, 'aria-current': current ? 'true' : undefined }
  ];
  return createElement(NavList, {
    ...navProps, items: [
      { ...navStatic, items: mixed },
      { ...navDisclosure, items: [...navDisclosure.items, { ...navAction, id: 'disclosed-updates' }] }
    ]
  });
}
const actionFields = { id: 'appearance', label: 'Appearance' };
const invalidNavActions: NavListEntry[] = [
  // @ts-expect-error An action must declare its kind.
  { ...actionFields, onSelect: navAction.onSelect },
  // @ts-expect-error An action must declare its callback.
  { ...actionFields, kind: 'action' },
  // @ts-expect-error Actions do not have destinations.
  { ...navAction, href: '#updates' },
  // @ts-expect-error Actions do not have native anchor label language.
  { ...navAction, lang: 'en' },
  // @ts-expect-error Actions do not have native anchor resource language.
  { ...navAction, hrefLang: 'en' },
  // @ts-expect-error Only a destination can be the current page.
  { ...navAction, 'aria-current': 'page' },
  // @ts-expect-error A destination has no action callback.
  { ...navHome, kind: 'link', onSelect: navAction.onSelect },
  // @ts-expect-error Only an action can mark the current in-view section.
  { ...navHome, kind: 'link', 'aria-current': 'true' }
];
export function FieldRowScaleSamples() {
  const props = { layout: 'choice-trailing' as const, label: 'Updates', hint: 'Receive release news' };
  const slider = {
    label: 'Ring size', hint: 'Adjust the ring diameter.', readout: '56 px',
    children: createElement(Slider, { label: 'Ring size', defaultValue: 56 })
  };
  return createElement('section', { id: 'consumer-field-row-scale' }, ['ltr', 'rtl'].flatMap((dir) =>
    [false, true].map((defaultChecked) => createElement('div', { dir, key: dir + defaultChecked },
      createElement(Field, { ...props, children: createElement(Switch, { defaultChecked }) }),
      createElement(Field, { ...props, className: 'settings-row', children: createElement(Switch, { defaultChecked }) })
    ))
  ), createElement('section', { id: 'consumer-field-slider-row-scale' },
    createElement(Field, slider),
    createElement(Field, { ...slider, className: 'settings-row' })
  ));
}
// SectionPanel stays outside App so the intrinsic focus harness remains unchanged.
import { SectionPanel } from '@egdev/ui';
import type { SectionPanelLevel, SectionPanelProps, SectionPanelVariant } from '@egdev/ui';
const panelRank: SectionPanelLevel = 3;
const sectionPanelProps: SectionPanelProps = {
  id: 'packed-section-panel', title: 'Alert settings', level: panelRank,
  children: createElement('button', { type: 'button' }, 'Save settings')
};
export function SectionPanelSample({ variant = 'banded' }: { variant?: SectionPanelVariant }) {
  return createElement(SectionPanel, { ...sectionPanelProps, variant });
}
// @ts-expect-error The body is required.
const bodylessSectionPanel: SectionPanelProps = { title: 'Alerts' };
// @ts-expect-error The visible heading owns the name.
const relabelledSectionPanel: SectionPanelProps = { ...sectionPanelProps, 'aria-label': 'Other' };
// @ts-expect-error The panel does not expose a Material tone.
const overlaySectionPanel: SectionPanelProps = { ...sectionPanelProps, tone: 'overlay' };
// @ts-expect-error No public ref is available on either React major.
const referencedSectionPanel: SectionPanelProps = { ...sectionPanelProps, ref: createRef<HTMLElement>() };

// SectionHeader stays outside App so the intrinsic focus harness remains unchanged.
const sectionVariant: SectionHeaderVariant = 'split';
const sectionLevel: SectionHeaderLevel = 3;
const sectionTone: SectionHeaderTone = 'raised';
export const sectionHeaderProps: SectionHeaderProps = {
  title: 'Build ', accent: 'together.', eyebrow: 'Our work', lede: 'Thoughtful tools.',
  titleId: 'consumer-section-title', id: 'consumer-section-header', className: 'mt-6'
};
export function SectionHeaderSamples({ variant = sectionVariant, optional = true }: { variant?: SectionHeaderVariant; optional?: boolean }) {
  return createElement(SectionHeader, {
    ...sectionHeaderProps, variant, level: sectionLevel, tone: sectionTone,
    eyebrow: optional ? sectionHeaderProps.eyebrow : undefined,
    lede: optional ? sectionHeaderProps.lede : undefined
  });
}
const spanishRun: SectionHeaderTextRun = ['Hotel ', 'es'];
const sectionRuns: SectionHeaderText = [spanishRun, ['/ ', undefined, true], ['Hotel', 'en']];
const sectionTextForDisplay = (value: SectionHeaderText): string =>
  typeof value === 'string' ? value.toUpperCase() : value.map(([text]) => text).join('');
export const multilingualSectionProps: SectionHeaderProps = {
  title: sectionRuns, eyebrow: [['Trabajo ', 'es'], ['Work', 'en']],
  lede: [['Hola ', 'es'], ['Hello', 'en']], lang: 'fr', dir: 'rtl'
};
export function SectionHeaderMultilingualSamples() {
  return createElement(SectionHeader, multilingualSectionProps);
}
// @ts-expect-error The widened title must be narrowed before applying string methods.
const unguardedSectionText = (value: SectionHeaderText) => value.toUpperCase();
// @ts-expect-error Object-shaped rich text is not a run.
const objectSectionText: SectionHeaderText = [{ text: 'No' }];
// @ts-expect-error A run accepts at most three tuple entries.
const longSectionText: SectionHeaderText = [['No', 'en', false, 'extra']];
// @ts-expect-error A run's language must be a string.
const numericLanguage: SectionHeaderText = [['No', 7]];
// @ts-expect-error Visible title is required.
const missingSectionTitle: SectionHeaderProps = {};
// @ts-expect-error Content is owned, not arbitrary children.
const childSection: SectionHeaderProps = { title: 'Build', children: 'Injected' };
// @ts-expect-error No HTML injection API.
const injectedSection: SectionHeaderProps = { title: 'Build', dangerouslySetInnerHTML: { __html: '<em>x</em>' } };
// @ts-expect-error No public ref API on either React major.
const referencedSection: SectionHeaderProps = { title: 'Build', ref: createRef<HTMLElement>() };
// @ts-expect-error No asChild composition API.
const composedSection: SectionHeaderProps = { title: 'Build', asChild: true };
// @ts-expect-error The source layout alias is not public.
const layoutSection: SectionHeaderProps = { title: 'Build', layout: 'split' };
// @ts-expect-error Actions belong in PageHeader, not this editorial molecule.
const actionSection: SectionHeaderProps = { title: 'Build', actions: 'Go' };
// @ts-expect-error Only stack, split and inline are supported.
const heroSection: SectionHeaderProps = { title: 'Build', variant: 'hero' };
// @ts-expect-error Heading ranks stop at six.
const seventhSection: SectionHeaderProps = { title: 'Build', level: 7 };
// @ts-expect-error The raised/canvas host context has no flood treatment.
const floodSection: SectionHeaderProps = { title: 'Build', tone: 'flood' };
// @ts-expect-error titleId is plain text.
const numericSectionId: SectionHeaderProps = { title: 'Build', titleId: 1 };
// TerminalCard samples stay outside App: the passive group adds no harness elements.
// @ts-expect-error Internal hook is not public.
type TerminalCardPrivateHook = (typeof import('@egdev/ui'))['useTerminalCard'];
// @ts-expect-error Internal root recipe is not public.
type TerminalCardPrivateRecipe = (typeof import('@egdev/ui'))['terminalCardVariants'];
export type TerminalCardPrivateNegatives = [TerminalCardPrivateHook, TerminalCardPrivateRecipe];
const terminalRows: TerminalCardRow[] = [
  { term: 'user', value: 'egdev' },
  { term: 'status', value: 'online', tone: 'success' },
  { term: 'build', value: 'agent-teams', caret: true }
];
export const terminalCardProps: TerminalCardProps = { label: 'Consumer profile', id: 'consumer-terminal-card', children: null };
export function TerminalCardSamples() {
  return createElement(
    TerminalCard,
    { ...terminalCardProps },
    createElement(TerminalCardBar, { key: 'bar', shell: 'zsh', children: '~/egdev' }),
    createElement(TerminalCardList, { key: 'list', items: terminalRows })
  );
}
// @ts-expect-error A group label is required; blank names render nothing.
const missingTerminalLabel: TerminalCardProps = { children: null };
// @ts-expect-error The root role is owned: the card is always a named group.
const terminalRole: TerminalCardProps = { label: 'Profile', children: null, role: 'table' };
// @ts-expect-error The accessible name is owned by the required label prop.
const terminalAriaLabel: TerminalCardProps = { label: 'Profile', children: null, 'aria-label': 'Injected' };
// @ts-expect-error Protected semantics: the passive card exposes no inline style API.
const terminalStyle: TerminalCardProps = { label: 'Profile', children: null, style: { width: 1 } };
// @ts-expect-error No public ref API.
const terminalRef: TerminalCardProps = { label: 'Profile', children: null, ref: createRef<HTMLDivElement>() };
// @ts-expect-error No asChild composition API.
const terminalAsChild: TerminalCardProps = { label: 'Profile', children: null, asChild: true };
// @ts-expect-error Only default and success are supported row tones.
const terminalTone: TerminalCardRow = { term: 'region', value: 'eu-west-1', tone: 'neon' };
// @ts-expect-error The caret is a boolean flag, not content.
const terminalCaret: TerminalCardRow = { term: 'region', value: 'eu-west-1', caret: 'true' };
// CommunityCard samples stay outside App: the passive article adds no harness elements.
// @ts-expect-error Internal hook is not public.
type CommunityCardPrivateHook = (typeof import('@egdev/ui'))['useCommunityCard'];
// @ts-expect-error Internal root recipe is not public.
type CommunityCardPrivateRecipe = (typeof import('@egdev/ui'))['communityCardVariants'];
export type CommunityCardPrivateNegatives = [CommunityCardPrivateHook, CommunityCardPrivateRecipe];
const communityWordmark: ReactElement = createElement('span', {
  role: 'img',
  'aria-label': 'Stack and Flow',
  children: 'STACK & FLOW'
});
const communityLogoSrc = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 42"/%3E';
export const communityCardProps: CommunityCardProps = {
  title: 'Packed community',
  eyebrow: 'Open community',
  id: 'consumer-community-card',
  className: 'col-span-full',
  'aria-describedby': 'community-copy',
  children: [
    createElement(CommunityCardMark, { key: 'mark', children: communityWordmark }),
    createElement('p', { key: 'copy', id: 'community-copy' }, 'Where members share work in progress and ship together.'),
    createElement(CommunityCardAction, {
      key: 'action',
      children: createElement(Button, { children: 'Join the Discord' })
    })
  ]
};
const imageMark: CommunityCardMarkImageProps = { src: communityLogoSrc, alt: '', width: 64, height: 42 };
// @ts-expect-error Source is required.
const noImageSource: CommunityCardMarkImageProps = { alt: '', width: 64, height: 42 };
// @ts-expect-error Alt is required even for a decorative image.
const noImageAlt: CommunityCardMarkImageProps = { src: communityLogoSrc, width: 64, height: 42 };
// @ts-expect-error Both intrinsic dimensions are required.
const noImageWidth: CommunityCardMarkImageProps = { src: communityLogoSrc, alt: '', height: 42 };
// @ts-expect-error Both intrinsic dimensions are required.
const noImageHeight: CommunityCardMarkImageProps = { src: communityLogoSrc, alt: '', width: 64 };
// @ts-expect-error Native string dimension syntax is intentionally not accepted.
const stringImageWidth: CommunityCardMarkImageProps = { ...imageMark, width: '64' };
// @ts-expect-error The image accepts no ref.
const imageRef: CommunityCardMarkImageProps = { ...imageMark, ref: createRef<HTMLImageElement>() };
// @ts-expect-error The image is a void element with no children API.
const imageChildren: CommunityCardMarkImageProps = { ...imageMark, children: 'Injected' };
export function CommunityCardSamples() {
  return createElement(Fragment, null,
    createElement(CommunityCard, { key: 'named', ...communityCardProps }),
    createElement(CommunityCard, {
      key: 'mark-image', id: 'consumer-mark-image', title: 'Packed image part',
      children: createElement(CommunityCardMark, { children: createElement(CommunityCardMarkImage, imageMark) })
    }),
    createElement(CommunityCard, {
      key: 'decorative',
      title: 'Decorative only',
      eyebrow: 'Open community',
      children: [
        createElement(CommunityCardMark, {
          key: 'mark',
          children: createElement('img', { src: communityLogoSrc, alt: '' })
        }),
        createElement('p', { key: 'copy' }, 'Streams, builds and code reviews with a community of builders.')
      ]
    }),
    createElement(CommunityCard, {
      key: 'mark-only',
      title: 'Mark without eyebrow',
      children: [
        createElement(CommunityCardMark, {
          key: 'mark',
          children: createElement('img', { src: communityLogoSrc, alt: 'Gentleman Programming' })
        }),
        createElement('p', { key: 'copy' }, 'The top row collapses to the single supplied child.')
      ]
    }),
    createElement(CommunityCard, {
      key: 'link-action',
      title: 'Link action',
      children: [
        createElement('p', { key: 'copy' }, 'Exactly one supplied action owns the only tab stop.'),
        createElement(CommunityCardAction, {
          key: 'action',
          children: createElement(Link, { href: '#community', variant: 'underlined', children: 'Join the Discord' })
        })
      ]
    }),
    createElement(CommunityCard, { key: 'title-only', title: 'Title only' })
  );
}
// @ts-expect-error A visible heading is required.
const missingCommunityTitle: CommunityCardProps = { children: 'Body' };
// @ts-expect-error Only native heading ranks 2-6 are supported.
const communityLevel1: CommunityCardProps = { ...communityCardProps, level: 1 };
// @ts-expect-error The generated heading owns the article name.
const communityAriaLabel: CommunityCardProps = { ...communityCardProps, 'aria-label': 'Injected' };
// @ts-expect-error The generated heading owns the article name.
const communityAriaLabelledBy: CommunityCardProps = { ...communityCardProps, 'aria-labelledby': 'other' };
// @ts-expect-error The article role belongs to the card.
const communityRole: CommunityCardProps = { ...communityCardProps, role: 'region' };
// @ts-expect-error Passive articles have no root tab stop API.
const communityTabIndex: CommunityCardProps = { ...communityCardProps, tabIndex: 0 };
// @ts-expect-error Protected semantics: the passive card exposes no inline style API.
const communityStyle: CommunityCardProps = { ...communityCardProps, style: { width: 1 } };
// @ts-expect-error Protected semantics: content is not replaceable HTML.
const communityInnerHtml: CommunityCardProps = { ...communityCardProps, dangerouslySetInnerHTML: { __html: '<p>x</p>' } };
// @ts-expect-error Protected semantics: the card adds no editability.
const communityEditable: CommunityCardProps = { ...communityCardProps, contentEditable: true };
// @ts-expect-error Protected semantics: the card holds no pressed state.
const communityPressed: CommunityCardProps = { ...communityCardProps, 'aria-pressed': true };
// @ts-expect-error Protected semantics: the passive card never announces.
const communityLive: CommunityCardProps = { ...communityCardProps, 'aria-live': 'polite' };
// @ts-expect-error No public ref API on either supported React major.
const communityRef: CommunityCardProps = { ...communityCardProps, ref: createRef<HTMLElement>() };
// @ts-expect-error CommunityCard is not polymorphic.
const communityAsChild: CommunityCardProps = { ...communityCardProps, asChild: true };
// @ts-expect-error Exactly one mark element is required.
const emptyCommunityMark: CommunityCardMarkProps = { children: null };
// @ts-expect-error Exactly one action element is required.
const emptyCommunityAction: CommunityCardActionProps = { children: null };
export type CommunityCardNegatives = [
  typeof missingCommunityTitle,
  typeof communityLevel1,
  typeof communityAriaLabel,
  typeof communityAriaLabelledBy,
  typeof communityRole,
  typeof communityTabIndex,
  typeof communityStyle,
  typeof communityInnerHtml,
  typeof communityEditable,
  typeof communityPressed,
  typeof communityLive,
  typeof communityRef,
  typeof communityAsChild,
  typeof emptyCommunityMark,
  typeof emptyCommunityAction
];
// Task-progress samples stay outside App to preserve the existing focus harness.
const meterRowVariant: MeterRowVariant = 'muted';
const meterRowMessages: MeterRowMessages = { indeterminate: 'Preparing import' };
const meterRowProps: MeterRowProps = { label: 'Import files', value: 60, variant: meterRowVariant, help: 'Keep this tab open', messages: meterRowMessages, id: 'consumer-meter-row' };
export function MeterRowSamples({ value = 60, help = 'Keep this tab open' }: { value?: number; help?: string }) {
  return createElement(MeterRow, { ...meterRowProps, value, help });
}
// @ts-expect-error The task name is required.
const unlabelledMeterRow: MeterRowProps = { value: 60 };
// @ts-expect-error Completion percent is required.
const valuelessMeterRow: MeterRowProps = { label: 'Import files' };
// @ts-expect-error Row content is generated, never caller children.
const childMeterRow: MeterRowProps = { ...meterRowProps, children: 'Progress' };
// @ts-expect-error Sole progress semantics belong to the composed atom.
const roleMeterRow: MeterRowProps = { ...meterRowProps, role: 'meter' };
// @ts-expect-error There is no row ref API on either React major.
const refMeterRow: MeterRowProps = { ...meterRowProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error No asChild composition API.
const slottedMeterRow: MeterRowProps = { ...meterRowProps, asChild: true };
// @ts-expect-error The bar size is fixed at lg.
const sizedMeterRow: MeterRowProps = { ...meterRowProps, size: 'sm' };
// @ts-expect-error Edge placement belongs to the sm atom, not this row.
const edgeMeterRow: MeterRowProps = { ...meterRowProps, edge: true };
// @ts-expect-error The indicator owns descriptions internally.
const describedMeterRow: MeterRowProps = { ...meterRowProps, 'aria-describedby': 'other' };
// @ts-expect-error No automatic live-announcement API.
const liveMeterRow: MeterRowProps = { ...meterRowProps, 'aria-live': 'polite' };
// @ts-expect-error No focus stop is exposed.
const focusableMeterRow: MeterRowProps = { ...meterRowProps, tabIndex: 0 };
// @ts-expect-error Help is persistent plain text, not rich content.
const richMeterRow: MeterRowProps = { ...meterRowProps, help: createElement('a', null, 'Help') };
// @ts-expect-error No arbitrary measurement bounds API.
const boundedMeterRow: MeterRowProps = { ...meterRowProps, min: 20 };
// @ts-expect-error No completion event API.
const eventMeterRow: MeterRowProps = { ...meterRowProps, onValueChange: () => undefined };
// Tabs is a separate scene: earlier App control/focus counts must remain unchanged.
const tabsTone: TabsTone = 'danger';
const tabsSize: TabsSize = 'sm';
const tabsVariant: TabsVariant = 'segmented';
export const tabsItems: TabsItem[] = [
  { value: 'queue', label: 'Queue', count: 0, content: createElement('p', null, 'Queued posts') },
  { value: 'drafts', label: 'Drafts', count: 312, tone: tabsTone, content: createElement('p', null, 'Draft posts') },
  { value: 'blocked', label: 'Unavailable', disabled: true, content: 'Unavailable posts' }
];
export const tabsProps: TabsProps = { items: tabsItems, label: 'Post views', id: 'consumer-tabs', className: 'mt-2 mt-4' };
export const tabsWidthProps: TabsProps = { ...tabsProps, variant: 'segmented', fullWidth: true };
export const tabsWrapProps: TabsProps = { ...tabsProps, variant: 'segmented', labelWrap: true };
export const tabsCombinedProps: TabsProps = { ...tabsProps, variant: 'segmented', fullWidth: true, labelWrap: true };
export const tabsChanges: string[] = [];
export const tabsRecipe: string = tabsVariants();
export function TabsSamples({ value, segmented = false, fullWidth = false, labelWrap = false, actions }: { value?: string; segmented?: boolean; fullWidth?: boolean; labelWrap?: boolean; actions?: TabsProps['actions'] }) {
  return createElement(Tabs, { ...tabsProps, value, fullWidth, labelWrap, actions, ...(segmented ? { variant: tabsVariant, size: tabsSize } : {}), onValueChange: (next) => tabsChanges.push(next) });
}
// @ts-expect-error fullWidth accepts a boolean, not a string.
const stringFullWidthTabs: TabsProps = { ...tabsProps, fullWidth: 'true' };
// @ts-expect-error labelWrap accepts a boolean, not a number.
const numericLabelWrapTabs: TabsProps = { ...tabsProps, labelWrap: 1 };
// @ts-expect-error A named tablist is required.
const unlabelledTabs: TabsProps = { items: tabsItems };
// @ts-expect-error Views must be supplied through items.
const missingTabsItems: TabsProps = { label: 'Views' };
// @ts-expect-error Every item needs its panel content, even when it is null.
const panellessTab: TabsItem = { value: 'queue', label: 'Queue' };
// @ts-expect-error Item identities are strings, not indices.
const numericTab: TabsItem = { value: 1, label: 'Queue', content: null };
// @ts-expect-error No public ref API on either React major.
const referencedTabs: TabsProps = { ...tabsProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error The data-driven component owns its children.
const childTabs: TabsProps = { ...tabsProps, children: 'Panel' };
// @ts-expect-error Horizontal-only; no public orientation axis.
const verticalTabs: TabsProps = { ...tabsProps, orientation: 'vertical' };
// @ts-expect-error Automatic activation is fixed.
const manualTabs: TabsProps = { ...tabsProps, activationMode: 'manual' };
// @ts-expect-error No asChild API.
const slottedTabs: TabsProps = { ...tabsProps, asChild: true };
// @ts-expect-error onChange is replaced by onValueChange.
const legacyTabsChange: TabsProps = { ...tabsProps, onChange: () => undefined };
// @ts-expect-error No direction prop in v0.1.
const directedTabs: TabsProps = { ...tabsProps, dir: 'rtl' };
// @ts-expect-error Counts are raw numbers, not formatted strings.
const formattedTab: TabsItem = { value: 'queue', label: 'Queue', content: null, count: '99+' };
// @ts-expect-error Only underline/segmented treatments exist.
const pillTabs: TabsProps = { ...tabsProps, variant: 'pill' };
export const tabsFillProps: TabsProps = { ...tabsProps, variant: 'outline', fill: true };
export const tabsFillOffProps: TabsProps = { ...tabsProps, fill: false };
// @ts-expect-error fill is a boolean opt-in, never a string.
const stringFillTabs: TabsProps = { ...tabsProps, fill: 'yes' };
// @ts-expect-error Only md/sm underline sizes exist.
const largeTabs: TabsProps = { ...tabsProps, size: 'lg' };

// Stat stays outside App: it is passive, adds no buttons and leaves the focus harness unchanged.
export const statRecipe: string = statVariants({ size: 'sm' });
export const statProps: StatProps = {
  label: 'Subs', value: 4, delta: '+1 10 s ago', id: 'subs-total', title: 'Subscriptions', className: 'col-span-2'
};
export function StatSamples({ highlighted = false, value = 4 }: { highlighted?: boolean; value?: StatProps['value'] }) {
  return createElement('div', { id: 'totals' },
    createElement(Stat, { ...statProps, value, highlighted }),
    createElement(Stat, { label: 'Superchats', value: null, size: 'sm', unavailableText: 'Unavailable', id: 'superchats-total' }));
}
// @ts-expect-error label is required: it is the visible label and the group name.
const unlabelledStat: StatProps = { value: 4 };
// @ts-expect-error value is required; null is the explicit no-data figure.
const valuelessStat: StatProps = { label: 'Subs' };
// @ts-expect-error The group content is owned: label, figure and delta.
const childStat: StatProps = { ...statProps, children: 'Subs 4' };
// @ts-expect-error Stat owns role="group".
const regionStat: StatProps = { ...statProps, role: 'region' };
// @ts-expect-error No ref API on either React major.
const referencedStat: StatProps = { ...statProps, ref: createRef<HTMLDivElement>() };
// @ts-expect-error No asChild composition API.
const composedStat: StatProps = { ...statProps, asChild: true };
// @ts-expect-error Only the md and sm figure scales exist.
const largeStat: StatProps = { ...statProps, size: 'lg' };
// @ts-expect-error The legacy glass treatment is not part of Stat.
const glassStat: StatProps = { ...statProps, glass: true };
// @ts-expect-error Figures are text or numbers, never structured objects.
const objectStat: StatProps = { ...statProps, value: { amount: 4 } };
// @ts-expect-error highlighted is a boolean, not a timer duration.
const timedStat: StatProps = { ...statProps, highlighted: 3000 };
const photoFrameRatio: PhotoFrameRatio = 'auto';
const photoFrameVariant: PhotoFrameVariant = 'framed';
const photoFrameFocalPoint: PhotoFrameFocalPoint = 'left-top';
const photoFrameFit: PhotoFrameFit = 'contain';
export const photoFrameProps: PhotoFrameProps = { src: '/grid.svg', alt: 'Grid', ratio: photoFrameRatio, variant: photoFrameVariant, focalPoint: photoFrameFocalPoint, fit: photoFrameFit, imageCaption: 'Grid caption', id: 'consumer-photo-frame' };
export const photoFrameNumericProps: PhotoFrameProps = { src: '/grid.svg', alt: 'Grid', ratio: 716 / 890, focalPoint: photoFrameFocalPoint, id: 'consumer-photo-frame-numeric' };
export function photoFrameSamples({ src = photoFrameProps.src }: { src?: string }) {
  return createElement(PhotoFrame, { ...photoFrameProps, src });
}
const captionPlacement: PhotoFrameCaptionPlacement = 'overlay';
export function photoFrameNumericSamples({ overlay = false }: { overlay?: boolean } = {}) {
  return createElement(PhotoFrame, {
    ...photoFrameNumericProps,
    ...(overlay ? { variant: 'accented', captionPlacement, imageCaption: 'Studio context' } : {})
  });
}
// @ts-expect-error PhotoFrame requires image inputs.
const photoFrameMissing: PhotoFrameProps = {};
// @ts-expect-error The ratio union is exhaustive: only presets, auto or a number.
const photoFrameUnknownRatio: PhotoFrameProps = { ...photoFrameProps, ratio: 'wide' };
// @ts-expect-error PhotoFrame fit accepts only cover and contain.
const photoFrameUnknownFit: PhotoFrameProps = { ...photoFrameProps, fit: 'fill' };
// @ts-expect-error PhotoFrame is passive and has no children API.
const photoFrameChildren: PhotoFrameProps = { ...photoFrameProps, children: 'child' };
// @ts-expect-error PhotoFrame has no ref API.
const photoFrameRef: PhotoFrameProps = { ...photoFrameProps, ref: createRef<HTMLElement>() };
// PullQuote stays outside App so earlier components' focus harness remains unchanged.
const pullQuoteVariant: PullQuoteVariant = 'display';
const pullQuoteTone: PullQuoteTone = 'raised';
export const pullQuoteProps: PullQuoteProps = {
  text: 'Build ', accent: 'carefully.', source: 'Field notes', cite: 'https://example.com/notes',
  id: 'consumer-quote', lang: 'en', className: 'mt-2'
};
export function PullQuoteSamples({ text = pullQuoteProps.text, display = false }: { text?: string; display?: boolean }) {
  return createElement(PullQuote, { ...pullQuoteProps, text, ...(display ? { variant: pullQuoteVariant, tone: pullQuoteTone } : {}) });
}
// @ts-expect-error text is required.
const missingQuoteText: PullQuoteProps = {};
// @ts-expect-error Content is plain text/accent/source strings, not children.
const childQuote: PullQuoteProps = { ...pullQuoteProps, children: 'Child' };
// @ts-expect-error The figure role is owned: display never becomes a heading.
const headingQuote: PullQuoteProps = { ...pullQuoteProps, role: 'heading' };
// @ts-expect-error No HTML injection.
const injectedQuote: PullQuoteProps = { ...pullQuoteProps, dangerouslySetInnerHTML: { __html: '<em>x</em>' } };
// @ts-expect-error No ref API on either React major.
const referencedQuote: PullQuoteProps = { ...pullQuoteProps, ref: createRef<HTMLElement>() };
// @ts-expect-error No asChild composition API.
const composedQuote: PullQuoteProps = { ...pullQuoteProps, asChild: true };
// @ts-expect-error Only pull and display presentations exist.
const heroQuote: PullQuoteProps = { ...pullQuoteProps, variant: 'hero' };
// @ts-expect-error Only canvas and raised accent tones exist.
const floodQuote: PullQuoteProps = { ...pullQuoteProps, tone: 'flood' };
// @ts-expect-error The source caption is plain text, never a link element.
const linkedSource: PullQuoteProps = { ...pullQuoteProps, source: createElement('a', { href: '/' }, 'Home') };

export const linkNativeRef = createRef<HTMLAnchorElement>();
export const linkSlotRef = createRef<HTMLAnchorElement>();
export const linkChildRef = createRef<HTMLAnchorElement>();
const RouterLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'>>((props, ref) =>
  createElement('a', { ...props, ref })
);
export const linkDefaults: LinkProps = { href: '#docs', children: 'Documentation' };
const linkUnderlinedVariant: LinkVariant = 'underlined';
const linkQuietVariant: LinkVariant = 'quiet';
export function LinkSamples({ external = true }: { external?: boolean }) {
  return createElement('section', { 'aria-label': 'Text navigation' },
    createElement(Link, { ...linkDefaults, id: 'link-native', ref: linkNativeRef, className: 'mt-2 mt-4 self-start' }),
    createElement(Link, { ...linkDefaults, variant: linkUnderlinedVariant, id: 'link-underlined', children: 'Read the guide' }),
    createElement(Link, { ...linkDefaults, variant: linkQuietVariant, id: 'link-quiet', children: 'Read the quiet guide' }),
    createElement(Link, { href: '#external', external, rel: 'author noopener', id: 'link-external', children: 'Repository' }),
    createElement(Link, { href: '#legal', arrow: false, id: 'link-plain', children: 'Legal information' }),
    createElement(Link, { asChild: true, external, rel: 'author', ref: linkSlotRef, newTabText: '(new window)',
      children: createElement(RouterLink, { href: '#router', id: 'link-router', ref: linkChildRef, target: '_self', rel: 'help' }, 'Router documentation') }));
}
export const composedButtonLinkRefs = [createRef<HTMLAnchorElement>(), createRef<HTMLAnchorElement>()];
export function ComposedButtonLinkSamples() {
  return createElement('section', { 'aria-label': 'Button-style external links' },
    (['start', 'end'] as const).map((iconPosition, index) => createElement(Button, {
      key: iconPosition, asChild: true, iconPosition, icon: createElement(Icon, { name: 'arrow-right' }),
      children: createElement(Link, {
        ref: composedButtonLinkRefs[index], href: '#guide-' + iconPosition, external: true, arrow: false,
        rel: 'author author noopener', newTabText: '(new window)', children: 'Read the ' + iconPosition + ' guide'
      })
    }))
  );
}
// @ts-expect-error A native link requires its destination.
const missingLinkDestination: LinkProps = { children: 'Docs' };
// @ts-expect-error asChild delegates href to the child, never to Link.
const slottedLinkDestination: LinkProps = { asChild: true, href: '#docs', children: createElement('a', { href: '#docs' }) };
// @ts-expect-error Descriptive children remain required.
const missingLinkContent: LinkProps = { href: '#docs' };
// @ts-expect-error Disabled links are not supported; use plain text without a destination.
const disabledLink: LinkProps = { href: '#docs', children: 'Docs', disabled: true };
// @ts-expect-error Link only accepts plain, quiet and its deprecated underlined alias.
const variantLink: LinkProps = { href: '#docs', children: 'Docs', variant: 'primary' };
// @ts-expect-error The public ref is an anchor ref, never a button ref.
const wrongLinkRef: ComponentProps<typeof Link> = { href: '#docs', children: 'Docs', ref: createRef<HTMLButtonElement>() };

const badgeTones: BadgeTone[] = ['neutral', 'info', 'success', 'warning', 'danger', 'brand'];
const badgeTreatments: BadgeVariant[] = ['soft', 'solid'];
export const badgeDefaults: BadgeProps = { children: 'Draft' };
export const badgeRecipe: string = badgeVariants({ tone: 'brand', variant: 'solid' });
export function BadgeSamples() {
  return createElement('section', { 'aria-label': 'Static labels' },
    createElement(Badge, { ...badgeDefaults, id: 'badge-default', title: 'Publication', className: 'mt-1 mt-2 consumer-badge' }),
    badgeTones.flatMap((tone) => badgeTreatments.map((variant) => createElement(Badge, {
      key: tone + '-' + variant, tone, variant, id: 'badge-' + tone + '-' + variant,
      icon: createElement(Icon, { name: 'check', className: 'size-3.5' }), children: 'Published'
    }))));
}
// @ts-expect-error Badge requires visible text content.
const missingBadgeText: BadgeProps = {};
// @ts-expect-error Badge has no ref API on either React major.
const referencedBadge: BadgeProps = { children: 'Draft', ref: createRef<HTMLSpanElement>() };
// @ts-expect-error Badge is not polymorphic.
const slottedBadge: BadgeProps = { children: 'Draft', asChild: true };
// @ts-expect-error The tone family is closed.
const invalidBadgeTone: BadgeProps = { children: 'Draft', tone: 'critical' };
// @ts-expect-error Only soft and solid treatments exist.
const invalidBadgeVariant: BadgeProps = { children: 'Draft', variant: 'outline' };
// @ts-expect-error Badge has no size axis in v0.1.
const sizedBadge: BadgeProps = { children: 'Draft', size: 'sm' };

export const sliderSample: SliderProps = {
  label: 'Volume', defaultValue: 40, name: 'volume', id: 'packed-slider',
  'aria-describedby': 'slider-hint', className: 'w-48 w-64 consumer-slider',
  valueText: (value) => value + ' percent'
};
export const sliderRecipe: string = sliderVariants();
export const sliderEvents: number[] = [];
export const sliderCommits: number[] = [];
export function SliderSamples() {
  return createElement('form', { id: 'slider-form' },
    createElement('p', { id: 'slider-hint' }, 'Applies to overlays'),
    createElement(Slider, { ...sliderSample,
      onValueChange: (value) => sliderEvents.push(value),
      onValueCommit: (value) => sliderCommits.push(value) }),
    createElement(Slider, { label: 'Fixed threshold', value: 120, id: 'packed-controlled-slider' }),
    createElement(Slider, { label: 'Disabled volume', disabled: true, defaultValue: 25, id: 'packed-disabled-slider',
      onValueChange: (value) => sliderEvents.push(value) }));
}

// RadioGroup: data-driven options named by label, inside a form for submission (D2-D5, AC-07).
export const radioOptions: RadioGroupOption[] = [
  { value: 'public', label: 'Public' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'private', label: 'Private', disabled: true }
];
const radioOrientation: RadioGroupOrientation = 'horizontal';
export const radioNative: RadioGroupProps = {
  label: 'Native visibility', options: radioOptions, id: 'radio-native', 'aria-describedby': 'radio-hint',
  className: 'ms-1 ms-2 consumer-radio'
};
export const radioItemRecipe: string = radioGroupVariants.item();
type RadioSampleProps = { format?: string; onFormatChange?: (value: string) => void };
export function RadioGroupSamples({ format = 'video', onFormatChange }: RadioSampleProps) {
  return createElement('form', { id: 'radio-form' },
    createElement(RadioGroup, { label: 'Visibility', options: radioOptions, name: 'visibility', required: true, id: 'radio-visibility' }),
    createElement(RadioGroup, {
      label: 'Format', id: 'radio-format', name: 'format', orientation: radioOrientation, value: format,
      onValueChange: onFormatChange,
      options: [{ value: 'video', label: 'Video' }, { value: 'live', label: 'Live' }]
    }),
    createElement(RadioGroup, { label: 'Locked', id: 'radio-locked', options: radioOptions, defaultValue: 'public', disabled: true }),
    createElement('p', { id: 'radio-hint' }, 'Applies to new uploads.'),
    createElement(RadioGroup, radioNative));
}
// Switch: bare track named by a native label or aria-label, inside a form for submission (D2, AC-08).
const compactSize: SwitchSize = 'sm';
export const compactSwitchRef = createRef<HTMLButtonElement>();
function CompactSwitch() {
  return createElement(Switch, { id: 'switch-compact', 'aria-label': 'Compact alerts',
    size: compactSize, name: 'compact', value: 'enabled', ref: compactSwitchRef });
}
export function SwitchSizeSamples() {
  return createElement('section', { id: 'consumer-switch-sizes', style: { inlineSize: '144px' } },
    createElement(CompactSwitch),
    createElement(Field, { label: 'Publish release notifications', hint: 'Only this workspace',
      layout: 'choice-trailing', children: createElement(Switch, { size: 'lg' }) }));
}
export const switchRef = createRef<HTMLButtonElement>();
export const switchNative: SwitchProps = {
  id: 'switch-native', 'aria-label': 'Native switch', 'aria-describedby': 'switch-hint', className: 'ms-1 ms-2 consumer-switch'
};
type SwitchSampleProps = { overlay?: boolean; onOverlayChange?: (checked: boolean) => void };
export function SwitchSamples({ overlay = true, onOverlayChange }: SwitchSampleProps) {
  return createElement('form', { id: 'switch-form' },
    createElement('label', { htmlFor: 'switch-alerts' }, 'Stream alerts'),
    createElement(Switch, { id: 'switch-alerts', name: 'alerts', required: true, ref: switchRef }),
    createElement(Switch, {
      id: 'switch-overlay', 'aria-label': 'Overlay visible', name: 'overlay', value: 'visible',
      checked: overlay, onCheckedChange: onOverlayChange
    }),
    createElement(Switch, { id: 'switch-locked', 'aria-label': 'Locked', disabled: true, defaultChecked: true }),
    createElement('p', { id: 'switch-hint' }, 'Applies immediately.'),
    createElement(Switch, switchNative), createElement(CompactSwitch));
}
export function verifySwitchRefType(host: ComponentRef<typeof Switch>) {
  const button: HTMLButtonElement = host;
  return button;
}
export const switchRefProps: ComponentProps<typeof Switch> = { ref: createRef<HTMLButtonElement>(), 'aria-label': 'Ref' };
// Tooltip wraps one consumer trigger; samples render outside App so its focus harness stays unchanged.
export const tooltipRecipe: string = tooltipVariants();
export const tooltipSearch: TooltipProps = {
  content: 'Search the catalogue',
  children: createElement('button', { type: 'button', 'aria-label': 'Search', id: 'tooltip-search' }, '⌕')
};
export function TooltipSamples() {
  return createElement('div', { id: 'tooltip-host' },
    createElement(Tooltip, tooltipSearch),
    createElement(Tooltip, { content: 'egdev-publish, running', side: 'right', className: 'text-center consumer-tooltip',
      children: createElement('button', { type: 'button', id: 'tooltip-module' }, 'Publish') }));
}
export const progressAnnounced: ProgressBarProps = { label: 'Upload progress', value: 45, id: 'progress-upload' };
export const progressNative: ProgressBarProps = {
  value: 10, id: 'progress-native', title: 'Scroll position', className: 'w-full w-48 consumer-progress'
};
const progressGoalSize: ProgressBarSize = 'lg';
const progressSeries: ProgressBarVariant = 'muted';
export const progressEdgeRecipe: string = progressBarVariants({ size: 'sm', edge: true });
export function ProgressBarSamples({ value = 45 }: { value?: number }) {
  return createElement('section', { 'aria-label': 'Progress indicators' },
    createElement(ProgressBar, { ...progressAnnounced, value }),
    // Decorative: the visible counter carries the progress as text (D4).
    createElement('p', { id: 'progress-counter' }, '03/12', createElement(ProgressBar, { value: 25, id: 'progress-decorative' })),
    createElement(ProgressBar, { size: progressGoalSize, label: 'Subscriber goal', value: 74, valueText: '37 of 50 subscribers', id: 'progress-goal' }),
    createElement(ProgressBar, { size: progressGoalSize, label: 'Storage quota', value: 74, color: '#12ABef', id: 'progress-colored' }),
    createElement(ProgressBar, { variant: progressSeries, label: 'Last week', value: 140, id: 'progress-muted' }),
    createElement(ProgressBar, { variant: progressSeries, label: 'Last week', value: 140, color: '#12ABef', id: 'progress-muted-colored' }),
    createElement('span', { id: 'progress-edge-host', className: 'relative overflow-hidden' }, '03 Think',
      createElement(ProgressBar, { edge: true, label: 'Section progress', value: 40, id: 'progress-edge' })),
    createElement(ProgressBar, progressNative));
}
// Textarea: a bare native control; the consumer names it and owns value state (D1, D9).
export const textareaRef = createRef<HTMLTextAreaElement>();
export const textareaChanges: string[] = [];
const textareaVariant: TextareaVariant = 'code';
const recordTextareaChange: TextareaProps['onChange'] = (event) => {
  textareaChanges.push(event.target.value);
};
export const textareaNative: TextareaProps = {
  id: 'textarea-notes', name: 'notes', rows: 3, maxLength: 1250, placeholder: 'Write a note',
  'aria-describedby': 'textarea-hint', className: 'mt-2 mt-4 consumer-textarea'
};
export function TextareaSamples() {
  return createElement('section', { 'aria-label': 'Text entry' },
    createElement('label', { htmlFor: 'textarea-notes' }, 'First comment'),
    createElement(Textarea, {
      ...textareaNative, ref: textareaRef, defaultValue: 'Draft',
      onChange: recordTextareaChange
    }),
    createElement('p', { id: 'textarea-hint' }, 'Shown below the post'),
    createElement(Textarea, { id: 'textarea-code', 'aria-label': 'Custom CSS', variant: textareaVariant }),
    createElement(Textarea, { id: 'textarea-prose', 'aria-label': 'Long-form draft', variant: 'prose' }),
    createElement(Textarea, { id: 'textarea-invalid', 'aria-label': 'Invalid notes', 'aria-invalid': true }),
    createElement(Textarea, { id: 'textarea-disabled', 'aria-label': 'Archived notes', disabled: true }),
    createElement(Textarea, { id: 'textarea-readonly', 'aria-label': 'Published notes', readOnly: true, defaultValue: 'Published' }));
}
export const inputRef = createRef<HTMLInputElement>();
export const inputChanges: string[] = [];
const inputSize: InputSize = 'sm';
const inputVariant: InputVariant = 'code';
const inputType: InputType = 'search';
export const inputNative: InputProps = {
  id: 'input-native', name: 'slug', placeholder: 'project-slug', autoComplete: 'off', required: true,
  'aria-describedby': 'input-native-hint', className: 'w-64 w-80 consumer-input'
};
export function InputSamples({ inputValue = 'Launch notes' }: { inputValue?: string }) {
  // Field-style composition: the consumer owns the label, hint and error text (D1, D7).
  return createElement('section', { 'aria-label': 'Text entry' },
    createElement('label', { htmlFor: 'input-title' }, 'Post title'),
    createElement(Input, { id: 'input-title', ref: inputRef, value: inputValue,
      onChange: (event: ChangeEvent<HTMLInputElement>) => { inputChanges.push(event.target.value); } }),
    createElement(Input, inputNative),
    createElement('p', { id: 'input-native-hint' }, 'Lowercase letters only.'),
    createElement(Input, { id: 'input-search', 'aria-label': 'Search', type: inputType, size: inputSize, variant: inputVariant, icon }),
    createElement(Input, { id: 'input-loading', 'aria-label': 'Pending search', loading: true, icon }),
    createElement(Input, { id: 'input-invalid', 'aria-label': 'Post text', 'aria-invalid': true, 'aria-describedby': 'input-error' }),
    createElement('p', { id: 'input-error' }, 'Keep the post under 280 characters.'),
    createElement(Input, { id: 'input-disabled', 'aria-label': 'Locked', disabled: true, defaultValue: 'fixed' }),
    createElement(Input, { id: 'input-readonly', 'aria-label': 'Token', readOnly: true, defaultValue: 'abc123' }));
}
export const logoHome: LogoProps = { href: '#home', label: 'egdev, home', id: 'logo-home', rel: 'home' };
export const logoNative: LogoProps = { id: 'consumer-logo', title: 'egdev', lang: 'en', className: 'ms-2 consumer-logo' };
export function LogoSamples() {
  const sizes: LogoSize[] = ['sm', 'md', 'lg'];
  const variant: LogoVariant = 'mark';
  return createElement('section', { 'aria-label': 'Brand logos' },
    createElement(Logo, { id: 'logo-default' }),
    sizes.map((size) => createElement(Logo, { key: size, variant, size, id: 'logo-mark-' + size })),
    createElement(Logo, logoHome),
    createElement(Logo, logoNative));
}
export function VisuallyHiddenSamples() {
  return createElement('section', { 'aria-label': 'Hidden support content' },
    createElement(VisuallyHidden, { ...hiddenNote, ref: hiddenNoteRef }),
    createElement(VisuallyHidden, { asChild: true, ref: slottedHeadingRef,
      children: createElement('h2', { id: 'hidden-heading' }, 'Measurement details') }),
    createElement(VisuallyHidden, { asChild: true,
      children: createElement(HiddenHeading, { id: 'forwarded-heading' }, 'Forwarded details') }));
}
export const stackDefaults: StackProps = { gap: 4 };
export const clusterRow: ClusterProps = { gap: 6, alignItems: 'start', justifyContent: 'between' };
type LayoutSampleProps = { stackGap?: LayoutGap };
export function LayoutSamples({ stackGap = 4 }: LayoutSampleProps) {
  return createElement('section', { 'aria-label': 'Layout containers' },
    createElement(Stack, { ...stackDefaults, gap: stackGap, 'aria-label': 'Token sections' },
      createElement('p', { id: 'stack-first' }, 'First section'),
      createElement('p', { id: 'stack-second' }, 'Second section')),
    createElement(Cluster, { ...clusterRow, 'aria-label': 'Token actions' },
      createElement('button', { type: 'button' }, 'Action one'),
      createElement('button', { type: 'button' }, 'Action two')));
}
const titleVariant: TitleVariant = 'hero';
const textVariant = 'eyebrow' satisfies TextVariant;
const raisedTone: TextTone = 'raised';
export const headingHero: HeadingProps = { children: 'Build ', variant: titleVariant, accent: 'in public', id: 'title-hero' };
export const headingCompact: HeadingProps = { children: 'Compact band', variant: 'compact', foreground: 'secondary', id: 'title-compact', level: 3 };
export const headingCompactDefault: HeadingProps = { children: 'Inherited heading', variant: 'compact' };
// @ts-expect-error Compact has no accent tone.
const compactTone: HeadingProps = { variant: 'compact', tone: 'raised', children: 'No' };
// @ts-expect-error Compact has no trailing accent.
const compactAccent: HeadingProps = { variant: 'compact', accent: 'No', children: 'No' };
// @ts-expect-error Compact has no accent layout.
const compactBreak: HeadingProps = { variant: 'compact', accentBreak: false, children: 'No' };
// @ts-expect-error Foreground is restricted to compact headings.
const headingSectionForeground: HeadingProps = { variant: 'section', foreground: 'warning', children: 'No' };
// @ts-expect-error Text does not have the compact heading recipe.
const textCompact: TextProps = { variant: 'compact', children: 'No' };
export type CompactHeadingNegatives = [typeof compactTone, typeof compactAccent, typeof compactBreak, typeof headingSectionForeground, typeof textCompact];
export const textRaised: TextProps = { children: 'Ship ', variant: 'section', tone: raisedTone, accent: 'today', accentBreak: false };
const bodyForeground: TextForeground = 'warning';
export const bodyText: TextProps = { variant: 'body-large', foreground: bodyForeground, children: 'Copy' };
export const ledeText: TextProps = { variant: 'lede', foreground: 'on-flood', children: 'Copy' };
// @ts-expect-error Body does not accept the display accent context.
const bodyTone: TextProps = { variant: 'body', tone: 'raised', children: 'Copy' };
// @ts-expect-error Body does not accept a trailing display accent.
const bodyAccent: TextProps = { variant: 'body-large', accent: 'No', children: 'Copy' };
// @ts-expect-error Body does not accept accent layout.
const bodyAccentBreak: TextProps = { variant: 'lede', accentBreak: false, children: 'Copy' };
// @ts-expect-error Foreground is body-only, not a section title option.
const sectionForeground: TextProps = { variant: 'section', foreground: 'warning', children: 'Copy' };
// @ts-expect-error Foreground is body-only, not an eyebrow option.
const eyebrowForeground: TextProps = { variant: 'eyebrow', foreground: 'warning', children: 'Copy' };
// @ts-expect-error Foreground is body-only, not an inverse title option.
const inverseForeground: TextProps = { variant: 'inverse', foreground: 'warning', children: 'Copy' };
export type TextBodyNegatives = [typeof bodyTone, typeof bodyAccent, typeof bodyAccentBreak, typeof sectionForeground, typeof eyebrowForeground, typeof inverseForeground];
export const truncatedText: TextProps = { variant: 'body', children: 'Full content', truncate: true };
export const untruncatedText: TextProps = { variant: 'body', children: 'Full content', truncate: false };
export const textTruncatedChildRef = createRef<HTMLSpanElement>();
// @ts-expect-error Text truncation is boolean, not a string.
const invalidTruncation: TextProps = { children: 'Copy', truncate: 'true' };
// @ts-expect-error Heading does not expose Text truncation.
const headingTruncation: HeadingProps = { children: 'Heading', truncate: true };
export type TextTruncationNegatives = [typeof invalidTruncation, typeof headingTruncation];
const floodEyebrow: TextProps = { variant: 'eyebrow', tone: 'flood', id: 'flood-eyebrow', children: 'Live' };
const floodEyebrowSlot: TextProps = { tone: 'flood', asChild: true, truncate: true, children: createElement('span', { id: 'flood-eyebrow-slot', lang: 'en' }, 'Complete flood label') };
// @ts-expect-error Canvas is for title accents, not eyebrows.
const canvasEyebrow: TextProps = { tone: 'canvas', children: 'No' };
// @ts-expect-error Flood does not widen title accents.
const floodTextTone: TextTone = 'flood';
// @ts-expect-error Display recipes cannot select the eyebrow treatment.
const floodTitle: TextProps = { variant: 'hero', tone: 'flood', children: 'No' };
// @ts-expect-error Body copy uses foreground, not tone.
const floodBody: TextProps = { variant: 'body', tone: 'flood', children: 'No' };
// @ts-expect-error Heading does not gain the eyebrow tone.
const floodHeading: HeadingProps = { tone: 'flood', children: 'No' };
type FloodEyebrowNegatives = [typeof canvasEyebrow, typeof floodTextTone, typeof floodTitle, typeof floodBody, typeof floodHeading];
type TypographySampleProps = { headingLevel?: HeadingLevel };
export function TypographySamples({ headingLevel = 1 }: TypographySampleProps) {
  return createElement('section', { 'aria-labelledby': 'title-hero' },
    createElement(Text, { variant: textVariant, id: 'title-eyebrow', children: 'Weekly stream' }),
    createElement(SectionShell, { register: 'flood', children: [
      createElement(Text, { ...floodEyebrow, key: 'eyebrow' }),
      createElement(Text, { ...floodEyebrowSlot, key: 'slot' })
    ] }),
    createElement(Heading, { ...headingHero, level: headingLevel }),
    createElement(Heading, headingCompact),
    createElement(Heading, { variant: 'display', accent: '.', accentBreak: false, id: 'title-punctuation', children: 'Talk' }),
    createElement(Heading, { variant: 'inverse', accent: 'time', id: 'title-inverse', children: 'Show ' }),
    createElement(Text, { ...textRaised, id: 'title-raised' }),
    createElement(Text, { ...bodyText, id: 'text-body', lang: 'en', children: ['Read ', createElement('strong', { key: 'strong' }, 'important'), ' copy.'] }),
    createElement(Text, { ...ledeText, id: 'text-lede', asChild: true, children: createElement('span', { lang: 'fr' }, 'Before ', createElement('strong', null, 'important'), ' after') }),
    createElement(Text, { variant: 'body', id: 'text-inherit', children: 'Inherited copy' }),
    createElement(Text, { ...truncatedText, id: 'text-truncated', title: 'Full important content', children: ['Full ', createElement('strong', { key: 'strong' }, 'important'), ' content'] }),
    createElement(Text, { id: 'text-truncated-eyebrow', truncate: true, children: 'Complete eyebrow copy' }),
    createElement(Text, { variant: 'hero', accent: 'glow', truncate: true, asChild: true,
      children: createElement('span', { id: 'text-truncated-slot', className: 'consumer-span', ref: textTruncatedChildRef }, 'Complete ') }),
    createElement(Text, { variant: 'section', accent: 'inline', accentBreak: false, asChild: true,
      children: createElement('span', { id: 'title-slotted', className: 'consumer-span' }, 'Slotted ') }));
}
export const appIconDefaults: AppIconProps = { monogram: 'AB', label: 'Application' };
export function AppIconSamples({ src }: { src?: string } = {}) {
  const sizes: AppIconSize[] = ['sm', 'md', 'lg'];
  return createElement('section', null,
    ...sizes.map((size) => createElement(AppIcon, { ...appIconDefaults, key: size, size, id: 'app-icon-' + size, src })),
    createElement(AppIcon, { monogram: '👩🏽‍💻', id: 'app-icon-decorative' }));
}
// @ts-expect-error A monogram is required.
const appIconMissing: AppIconProps = {};
// @ts-expect-error Content belongs to the component.
const appIconChildren: AppIconProps = { monogram: 'A', children: 'other' };
// @ts-expect-error There is no public ref API.
const appIconRef: AppIconProps = { monogram: 'A', ref: createRef<HTMLSpanElement>() };
// @ts-expect-error There is no asChild API.
const appIconAsChild: AppIconProps = { monogram: 'A', asChild: true };
// @ts-expect-error The role is owned by the component.
const appIconRole: AppIconProps = { monogram: 'A', role: 'button' };
// @ts-expect-error Inline styling is not supported.
const appIconStyle: AppIconProps = { monogram: 'A', style: { color: 'red' } };
// @ts-expect-error The internal image has no public alt prop.
const appIconAlt: AppIconProps = { monogram: 'A', alt: 'Other' };
// @ts-expect-error Dimensions use presets only.
const appIconSize: AppIconProps = { monogram: 'A', size: 30 };
// @ts-expect-error Internal recipe stays private.
type AppIconRecipe = (typeof import('@egdev/ui'))['appIconVariants'];
export const avatarDefaults: AvatarProps = { label: 'Example channel' };
export function AvatarSamples() {
  const sizes: AvatarSize[] = ['sm', 'md', 'lg', 'xl'];
  return createElement('section', { 'aria-label': 'Identities' },
    sizes.map((size) => createElement(Avatar, { ...avatarDefaults, key: size, size, id: 'avatar-' + size })),
    createElement(Avatar, { id: 'avatar-decorative' }),
    createElement(Avatar, { label: 'Channel on LinkedIn, paused', id: 'avatar-paused', size: 'xl',
      paused: true, className: 'ms-1 ms-2 [--eg-avatar-ring:var(--color-bg-canvas)]' }),
    // badgeIcon was removed (S10): origin glyphs wrap the Avatar with the public Indicator.
    createElement(Indicator, { variant: 'icon', badgeIcon: 'linkedin', tone: 'neutral', position: 'bottom-right',
      children: createElement(Avatar, { label: 'Channel on LinkedIn', size: 'lg', id: 'avatar-indicator' }) }));
}
// @ts-expect-error Avatar owns its internal content.
const avatarChildren: AvatarProps = { children: 'AB' };
// @ts-expect-error Avatar has no public ref API.
const avatarRef: AvatarProps = { ref: createRef<HTMLSpanElement>() };
// @ts-expect-error Avatar has no asChild API.
const avatarSlotted: AvatarProps = { asChild: true };
// @ts-expect-error Naming is through label, not a native role override.
const avatarRole: AvatarProps = { role: 'button' };
// @ts-expect-error Naming attributes are component-owned.
const avatarLabel: AvatarProps = { 'aria-label': 'Wrong' };
// @ts-expect-error The image part has an empty alt; name the root through label.
const avatarAlt: AvatarProps = { alt: 'Wrong' };
// @ts-expect-error No arbitrary dimensions.
const avatarSize: AvatarProps = { size: 30 };
// @ts-expect-error badgeIcon was removed; wrap Avatar with Indicator for origin glyphs.
const avatarBadge: AvatarProps = { badgeIcon: 'unknown' };
export const iconDefaults: IconProps = { name: 'plus' };
const downloadGlyph: IconName = 'download';
const externalLinkGlyph: IconName = 'external-link';
const arrowLeftGlyph: IconName = 'arrow-left';
const paletteGlyph: IconName = 'palette';
const iconPreset: IconSize = 'lg';
type IconSampleProps = { iconName?: IconName };
export function IconSamples({ iconName = 'plus' }: IconSampleProps) {
  return createElement('section', { 'aria-label': 'Glyphs' },
    createElement(Icon, { ...iconDefaults, name: iconName, id: 'icon-decorative' }),
    createElement('p', { id: 'icon-labelled-host' },
      createElement(Icon, { name: 'search', label: 'Search status', size: 'sm', filled: true })),
    createElement(Icon, { name: downloadGlyph, id: 'icon-download' }),
    createElement(Icon, { name: arrowLeftGlyph, id: 'icon-arrow-left' }),
    createElement(Icon, { name: paletteGlyph, id: 'icon-palette' }),
    createElement('p', { id: 'icon-external-link-host' },
      createElement(Icon, { name: externalLinkGlyph, label: 'Open external link' })),
    createElement(Icon, { name: 'check', size: iconPreset, id: 'icon-override', className: 'size-4.5 text-fg-brand-default' }));
}
// Surface: a div ref by default; an HTMLElement ref on the actual slotted host with asChild.
export const iconButtonRef = createRef<HTMLButtonElement>();
export const iconButtonLinkRef = createRef<HTMLButtonElement>();
export const iconButtonCalls: string[] = [];
const iconButtonBase: IconButtonProps = { label: 'Search', icon: createElement(Icon, { name: 'search' }) };
export function IconButtonSamples() {
  const variants: IconButtonVariant[] = ['ghost', 'outline', 'primary', 'secondary'];
  const sizes: IconButtonSize[] = ['sm', 'md', 'lg'];
  return createElement('section', { 'aria-label': 'Icon actions' },
    variants.flatMap((variant) => sizes.map((size) => createElement(IconButton, {
      ...iconButtonBase, key: variant + size, variant, size, id: 'icon-button-' + variant + '-' + size,
      ref: variant === 'ghost' && size === 'md' ? iconButtonRef : undefined,
      onClick: () => iconButtonCalls.push('button')
    }))),
    createElement(IconButton, { ...iconButtonBase, id: 'icon-button-disabled', disabled: true,
      onClick: () => iconButtonCalls.push('disabled') }),
    createElement(IconButton, { ...iconButtonBase, asChild: true, ref: iconButtonLinkRef,
      onClick: (event) => { event.preventDefault(); iconButtonCalls.push('root'); },
      children: createElement('a', { id: 'icon-button-link', href: '#search', target: '_blank', rel: 'noreferrer',
        onClick: () => iconButtonCalls.push('child') }) }),
    createElement(IconButton, { ...iconButtonBase, asChild: true, disabled: true,
      onClick: () => iconButtonCalls.push('disabled-root'),
      children: createElement('a', { id: 'icon-button-disabled-link', href: '#search', tabIndex: 0,
        onClick: () => iconButtonCalls.push('disabled-child') }) }));
}
// @ts-expect-error IconButton always requires a non-empty naming input through label.
const unnamedIconButton: IconButtonProps = { icon: createElement(Icon, { name: 'search' }) };
// @ts-expect-error A label does not replace the required decorative ReactElement.
const missingIconButtonGlyph: IconButtonProps = { label: 'Search' };
// @ts-expect-error IconButton icon must be one ReactElement, not text.
const textIconButton: IconButtonProps = { ...iconButtonBase, icon: 'Search' };
// @ts-expect-error AccessibleIcon supplies hidden text; duplicate aria-label naming is excluded.
const ariaNamedIconButton: IconButtonProps = { ...iconButtonBase, 'aria-label': 'Search' };
// @ts-expect-error IconButton has no pressed API; use Toggle.
const pressedIconButton: IconButtonProps = { ...iconButtonBase, pressed: true };
// @ts-expect-error IconButton has no loading API; use Button with visible text.
const loadingIconButton: IconButtonProps = { ...iconButtonBase, loading: true };
// @ts-expect-error IconButton links compose with asChild; href belongs to the child.
const linkedIconButton: IconButtonProps = { ...iconButtonBase, href: '#search' };
// @ts-expect-error IconButton has no dark treatment.
const darkIconButton: IconButtonProps = { ...iconButtonBase, variant: 'dark' };
// @ts-expect-error IconButton geometry is preset-only.
const numericIconButton: IconButtonProps = { ...iconButtonBase, size: 44 };
export const surfaceDivRef = createRef<HTMLDivElement>();
export const surfaceSectionRef = createRef<HTMLElement>();
export const surfaceArticleRef = createRef<HTMLElement>();
export const surfaceArticleChildRef = createRef<HTMLElement>();
const SurfaceArticle = forwardRef<HTMLElement, ComponentPropsWithoutRef<'article'>>((articleProps, ref) =>
  createElement('article', { ...articleProps, ref })
);
const surfaceTone: SurfaceTone = 'surface-2';
const surfacePadding: SurfacePadding = 'sm';
const surfaceRadius: SurfaceRadius = 'none';
export const surfaceBand: SurfaceProps = { tone: surfaceTone, elevation: 0, radius: surfaceRadius, padding: surfacePadding };
export const surfaceBandRecipe: string = surfaceVariants({ tone: 'surface-2', elevation: 0, radius: 'none' });
export function SurfaceSamples({ surfaceElevation = 1 }: { surfaceElevation?: SurfaceElevation }) {
  return createElement('section', { 'aria-label': 'Material surfaces' },
    createElement(Surface, { 'aria-label': 'Material card', elevation: surfaceElevation, ref: surfaceDivRef }, 'Card'),
    createElement(Surface, { ...surfaceBand, 'aria-label': 'Header band', className: 'w-full' }, 'Band'),
    createElement(Surface, { tone: 'overlay', 'aria-label': 'Glass panel' }, 'Glass'),
    // The slotted branch requires its single element child in props, as for VisuallyHidden.
    createElement(Surface, { tone: 'well', asChild: true, ref: surfaceSectionRef,
      children: createElement('section', { 'aria-label': 'Recessed section' }, 'Well') }),
    createElement(Surface, { tone: 'surface-3', asChild: true, ref: surfaceArticleRef,
      children: createElement(SurfaceArticle, { 'aria-label': 'Article surface', ref: surfaceArticleChildRef }, 'Entry') }));
}
const selectOptions: SelectOption[] = [
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
  { value: 'archived', label: 'Archived', disabled: true }
];
const selectSize: SelectSize = 'sm';
export const selectRef = createRef<HTMLButtonElement>();
export const selectDefaults: SelectProps = { options: selectOptions, 'aria-label': 'Visibility' };
export function SelectSamples() {
  return createElement('form', { id: 'visibility-form' },
    createElement('label', { htmlFor: 'select-default' }, 'Visibility'),
    createElement(Select, { ...selectDefaults, id: 'select-default', name: 'visibility', required: true,
      defaultValue: 'public', ref: selectRef, className: 'w-auto mb-1 mb-3' }),
    createElement(Select, { options: selectOptions, id: 'select-compact', size: selectSize,
      'aria-label': 'Compact visibility', placeholder: 'Choose visibility' }),
    createElement(Select, { options: selectOptions, id: 'select-disabled', disabled: true, name: 'disabled-visibility',
      'aria-label': 'Disabled visibility', defaultValue: 'private' }));
}
// @ts-expect-error Select requires its options data.
const missingSelectOptions: SelectProps = {};
// @ts-expect-error Select accepts string option labels, not React elements.
const richSelectOption: SelectOption = { value: 'rich', label: createElement('span', null, 'Rich') };
// @ts-expect-error Select has no public open-state API.
const openSelect: SelectProps = { options: selectOptions, open: true };
// @ts-expect-error Select has no compound-child API.
const childrenSelect: SelectProps = { options: selectOptions, children: 'Public' };
// @ts-expect-error Select has no asChild API.
const slottedSelect: SelectProps = { options: selectOptions, asChild: true };
// @ts-expect-error Select only supports md and sm.
const largeSelect: SelectProps = { options: selectOptions, size: 'lg' };
const toggleSize: ToggleSize = 'sm';
export const toggleRef = createRef<HTMLButtonElement>();
export const toggleDefaults: ToggleProps = { children: 'Show grid' };
export function ToggleSamples() {
  return createElement('section', { 'aria-label': 'Toggle samples' },
    createElement(Toggle, { ...toggleDefaults, id: 'toggle-default', ref: toggleRef }),
    createElement(Toggle, { id: 'toggle-controlled', pressed: true, children: 'Pin', icon: createElement(Icon, { name: 'bookmark' }) }),
    createElement(Toggle, { id: 'toggle-disabled', size: toggleSize, defaultPressed: true, disabled: true, label: 'Pin layer', icon }));
}
// @ts-expect-error Icon-only content requires an accessible label.
const unnamedToggle: ToggleProps = { icon };
// @ts-expect-error Visible text and the icon-only label are mutually exclusive.
const ambiguousToggle: ToggleProps = { children: 'Pin', label: 'Pin', icon };
// @ts-expect-error Toggle always renders a button; asChild is not public.
const slottedToggle: ToggleProps = { children: 'Pin', asChild: true };
// @ts-expect-error aria-pressed is owned by Radix, not an incoming override.
const overriddenToggle: ToggleProps = { children: 'Pin', 'aria-pressed': 'mixed' };
// @ts-expect-error Only preset dimensions are public.
const numericToggle: ToggleProps = { children: 'Pin', size: 40 };
// @ts-expect-error Toggle does not expose private CVA recipes.
import type { toggleVariants } from '@egdev/ui';
const chipGroupType: ChipGroupType = 'single';
const chipGroupOptions: ChipGroupOption[] = [
  { value: 'react', label: 'React', icon: '→' },
  { value: 'css', label: 'CSS' },
  { value: 'locked', label: 'Locked', disabled: true }
];
export const chipGroupSingleChanges: string[] = [];
export const chipGroupMultipleChanges: string[][] = [];
const chipGroupSingle: Extract<ChipGroupProps, { type: 'single' }> = { type: chipGroupType, label: 'Topic', options: chipGroupOptions, defaultValue: 'react' };
const chipGroupMultiple: Extract<ChipGroupProps, { type: 'multiple' }> = { type: 'multiple', label: 'Topics', options: chipGroupOptions, defaultValue: ['react'] };
// Separate mount avoids changing the existing App's focus and button-count harness.
export function ChipGroupSamples() {
  return createElement('form', { id: 'chip-group-form' },
    createElement(ChipGroup, { ...chipGroupSingle, id: 'chip-group-single', onValueChange: (next: string) => chipGroupSingleChanges.push(next) }),
    createElement(ChipGroup, { ...chipGroupMultiple, id: 'chip-group-multiple', onValueChange: (next: string[]) => chipGroupMultipleChanges.push(next) }));
}
// @ts-expect-error A mode discriminator is required.
const missingChipGroupType: ChipGroupProps = { label: 'Topics', options: [] };
// @ts-expect-error A group requires its accessible name.
const missingChipGroupLabel: ChipGroupProps = { type: 'single', options: [] };
// @ts-expect-error Choices are required, though they may be empty.
const missingChipGroupOptions: ChipGroupProps = { type: 'single', label: 'Topics' };
// @ts-expect-error Single values are strings, not arrays.
const arraySingleChipGroup: ChipGroupProps = { type: 'single', label: 'Topics', options: [], value: [] };
// @ts-expect-error Multiple defaults are arrays, not strings.
const stringMultipleChipGroup: ChipGroupProps = { type: 'multiple', label: 'Topics', options: [], defaultValue: 'react' };
// @ts-expect-error Callback payload must match the chosen mode.
const wrongChipGroupCallback: ChipGroupProps = { type: 'multiple', label: 'Topics', options: [], onValueChange: (next: string) => console.log(next) };
// @ts-expect-error ChipGroup has no form name API.
const namedChipGroup: ChipGroupProps = { ...chipGroupSingle, name: 'topics' };
// @ts-expect-error ChipGroup is not a mandatory form choice.
const requiredChipGroup: ChipGroupProps = { ...chipGroupSingle, required: true };
// @ts-expect-error No ref API is exposed.
const referencedChipGroup: ChipGroupProps = { ...chipGroupSingle, ref: createRef<HTMLDivElement>() };
// @ts-expect-error No asChild composition is exposed.
const slottedChipGroup: ChipGroupProps = { ...chipGroupSingle, asChild: true };
// @ts-expect-error Standard option anatomy owns children.
const childChipGroup: ChipGroupProps = { ...chipGroupSingle, children: 'Injected' };
// @ts-expect-error Group owns its role and naming.
const roleChipGroup: ChipGroupProps = { ...chipGroupSingle, role: 'radiogroup' };
// @ts-expect-error Horizontal wrapping is fixed, not a public axis.
const verticalChipGroup: ChipGroupProps = { ...chipGroupSingle, orientation: 'vertical' };
// @ts-expect-error Group recipes stay internal.
import type { chipGroupVariants } from '@egdev/ui';
export const chipChanges: boolean[] = [];
// Toggle branch on purpose: a union-typed object cannot be spread into the mode-discriminated Chip.
export const chipDefaults: Extract<ChipProps, { mode?: 'toggle' }> = { children: 'Design' };
export const chipRecipe: string = chipVariants();
const chipMode: ChipMode = 'static';
export const chipModeName: ChipMode = chipMode;
const chipStatic: Extract<ChipProps, { mode: 'static' }> = { mode: 'static', children: 'Open Source' };
const chipLink: Extract<ChipProps, { mode: 'link' }> = { mode: 'link', href: '#topics', children: 'Topics' };
const chipExternalLink: Extract<ChipProps, { mode: 'link' }> = {
  mode: 'link',
  href: 'https://example.com',
  external: true,
  newTabText: '(new window)',
  children: 'Documentation'
};
const chipCurrentLink: Extract<ChipProps, { mode: 'link' }> = {
  mode: 'link',
  href: '#topics',
  'aria-current': 'true',
  children: 'Topics'
};
export function ChipSamples() {
  return createElement('section', { 'aria-label': 'Chip samples' },
    createElement(Chip, { ...chipDefaults, id: 'chip-default', onPressedChange: (next) => chipChanges.push(next) }),
    createElement(Chip, { id: 'chip-controlled', pressed: true, children: 'Saved',
      icon: createElement(Icon, { name: 'bookmark', className: 'size-3.5' }) }),
    createElement(Chip, { id: 'chip-disabled', defaultPressed: true, disabled: true, children: 'Archived' }),
    createElement('ul', { 'aria-label': 'Topics' },
      createElement('li', null, createElement(Chip, { ...chipStatic, id: 'chip-static' })),
      createElement('li', null, createElement(Chip, { ...chipLink, id: 'chip-link' })),
      createElement('li', null, createElement(Chip, { ...chipCurrentLink, id: 'chip-current' })),
      createElement('li', null, createElement(Chip, { ...chipExternalLink, id: 'chip-external' }))));
}
// @ts-expect-error Chip always requires its visible label.
const unlabelledChip: ChipProps = {};
// @ts-expect-error Chip always renders a button; asChild is not public.
const slottedChip: ChipProps = { children: 'Design', asChild: true };
// @ts-expect-error aria-pressed is owned by Radix, not an incoming override.
const overriddenChip: ChipProps = { children: 'Design', 'aria-pressed': true };
// @ts-expect-error The Chip button type is always button.
const submitChip: ChipProps = { children: 'Design', type: 'submit' };
// @ts-expect-error Pressed state is boolean, not value selection.
const valuedChip: ChipProps = { children: 'Design', value: 'design' };
// @ts-expect-error Chip has no size axis in v0.1.
const sizedChip: ChipProps = { children: 'Design', size: 'sm' };
// @ts-expect-error Chip has no public ref API in v0.1.
const referencedChip: ChipProps = { children: 'Design', ref: createRef<HTMLButtonElement>() };
// @ts-expect-error pressed is a boolean, not a string state.
const stringPressedChip: ChipProps = { children: 'Design', pressed: 'on' };
// @ts-expect-error Chip does not expose its private icon recipe.
import type { chipIconVariants } from '@egdev/ui';
// @ts-expect-error Static mode rejects pressed state.
const pressedStaticChip: ChipProps = { mode: 'static', children: 'Design', pressed: true };
// @ts-expect-error Static mode rejects a disabled flag.
const disabledStaticChip: ChipProps = { mode: 'static', children: 'Design', disabled: true };
// @ts-expect-error Static mode rejects a destination.
const linkedStaticChip: ChipProps = { mode: 'static', children: 'Design', href: '#topics' };
// @ts-expect-error Link mode requires its destination.
const hrefLessLinkChip: ChipProps = { mode: 'link', children: 'Design' };
// @ts-expect-error Link mode rejects pressed state.
const pressedLinkChip: ChipProps = { mode: 'link', href: '#topics', children: 'Design', pressed: true };
// @ts-expect-error Link mode narrows aria-current to page or true: step is rejected.
const stepCurrentLinkChip: ChipProps = { mode: 'link', href: '#topics', children: 'Design', 'aria-current': 'step' };
// @ts-expect-error Link mode narrows aria-current to page or true: a boolean is rejected.
const booleanCurrentLinkChip: ChipProps = { mode: 'link', href: '#topics', children: 'Design', 'aria-current': true };
// @ts-expect-error Toggle mode rejects a destination.
const hrefToggleChip: ChipProps = { children: 'Design', href: '#topics' };
// @ts-expect-error mode is a closed union of the three roles.
const unknownModeChip: ChipProps = { mode: 'button', children: 'Design' };
export const dividerDefaults: DividerProps = {};
export const dividerSemanticVertical: DividerProps = {
  orientation: 'vertical', decorative: false, className: 'consumer-rule'
};
const dividerOrientation: DividerOrientation = 'vertical';
export function DividerSamples({ semantic }: { semantic?: boolean }) {
  return createElement('section', { 'aria-label': 'Separations' },
    // Fixed empty span: no children, no ref and no ARIA overrides reach the host.
    createElement(Divider, dividerDefaults),
    createElement(Divider, dividerSemanticVertical),
    createElement(Divider, semantic
      ? { orientation: dividerOrientation, decorative: false, className: 'consumer-rule' }
      : { className: 'consumer-rule' }));
}

import { Indicator } from '@egdev/ui';
import type { IndicatorProps, IndicatorVariant, IndicatorTone, IndicatorSize, IndicatorPosition } from '@egdev/ui';
// @ts-expect-error Geometry is private, not a package-root API.
import type { indicatorMarkerGeometryVariants } from '@egdev/ui';
export const indicatorConsumerChanges: string[] = [];
const waveVariant = 'count' satisfies IndicatorVariant;
const waveTone: IndicatorTone = 'danger';
const waveSize: IndicatorSize = 'sm';
const wavePosition: IndicatorPosition = 'bottom-left';
const waveDot: IndicatorProps = { children: 'Updated' };
const waveIcon: IndicatorProps = { variant: 'icon', badgeIcon: 'linkedin', children: 'Channel on LinkedIn' };
export function IndicatorConsumerSamples({ count = 100 }: { count?: number } = {}) {
  return createElement('section', null,
    createElement(Indicator, { id: 'packed-wave', variant: waveVariant, tone: waveTone, size: waveSize, position: wavePosition, dir: 'rtl', count, max: 99,
      children: createElement('button', { id: 'packed-wave-action', type: 'button', 'aria-label': 'Inbox, ' + count + ' unread', onClick: () => indicatorConsumerChanges.push('activate') }, 'Inbox') }),
    createElement(Indicator, waveDot), createElement(Indicator, waveIcon));
}
// @ts-expect-error Count mode requires count.
const waveMissingCount: IndicatorProps = { children: 'Anchor', variant: 'count' };
// @ts-expect-error Dot mode cannot carry a count.
const waveDotCount: IndicatorProps = { children: 'Anchor', count: 2 };
// @ts-expect-error Icon mode requires its closed glyph name.
const waveMissingIcon: IndicatorProps = { children: 'Anchor', variant: 'icon' };
// @ts-expect-error max belongs only to count mode.
const waveDotMax: IndicatorProps = { children: 'Anchor', max: 2 };
// @ts-expect-error Root semantics remain passive.
const waveRole: IndicatorProps = { children: 'Anchor', role: 'status' };
// @ts-expect-error Inline paint is forbidden.
const waveStyle: IndicatorProps = { children: 'Anchor', style: { color: 'red' } };
// @ts-expect-error No public Root ref.
const waveRef: ComponentProps<typeof Indicator> = { children: 'Anchor', ref: createRef<HTMLDivElement>() };
// @ts-expect-error No cloning/composition API.
const waveSlot: IndicatorProps = { children: 'Anchor', asChild: true };

import { Sidebar } from '@egdev/ui';
import type { SidebarMessages, SidebarProps, ProductIdentity } from '@egdev/ui';
const sidebarIdentity: ProductIdentity = { name: 'Workspace', node: createElement('span', null, 'W'), href: '/home' };
const sidebarProps: SidebarProps = { product: sidebarIdentity, children: 'Navigation', footer: 'Account', className: 'w-80' };
export function sidebarConsumerSample() { return createElement(Sidebar, sidebarProps); }
const sidebarMessages: SidebarMessages = { collapse: 'Hide navigation labels', expand: 'Show navigation labels' };
const sidebarCollapsed: SidebarProps = {
  ...sidebarProps,
  children: createElement(NavList, navProps),
  collapsed: true,
  messages: sidebarMessages,
  onCollapsedChange: (collapsed: boolean) => { void collapsed; }
};
export function sidebarRailSample() { return createElement(Sidebar, { ...sidebarCollapsed, collapsed: undefined, defaultCollapsed: true }); }
// @ts-expect-error Sidebar does not own navigation semantics.
const sidebarRole: SidebarProps = { children: 'Body', role: 'navigation' };
// @ts-expect-error Sidebar does not accept raw HTML.
const sidebarHTML: SidebarProps = { children: 'Body', dangerouslySetInnerHTML: { __html: 'Body' } };
// @ts-expect-error Sidebar collapse state is a boolean, never a presentation string.
const sidebarInvalidCollapsed: SidebarProps = { children: 'Body', collapsed: 'collapsed' };
// @ts-expect-error Compact presentation belongs to the Sidebar, not NavList's root API.
const navCompact: NavListProps = { ...navProps, compact: true };
const previewZone: PreviewFrameZone = { id: 'title', label: 'Title area', x: 10, y: 10, width: 80, height: 20 };
const previewFrameProps: PreviewFrameProps = {
  figureCaption: 'Packed preview',
  zones: [previewZone],
  children: createElement('span', null, 'Artwork')
};
export function previewFrameConsumerSample() {
  return createElement(PreviewFrame, previewFrameProps);
}
// @ts-expect-error The ratio is width divided by height, never a CSS string.
const previewFrameStringRatio: PreviewFrameProps = { ...previewFrameProps, ratio: '16/9' };
// @ts-expect-error Zone tones are limited to info and warning.
const previewFrameZoneTone: PreviewFrameZone = { ...previewZone, tone: 'danger' };
// @ts-expect-error The validation hook stays internal.
type PreviewFrameHookNotExported = (typeof import('@egdev/ui'))['usePreviewFrame'];
// @ts-expect-error Zone recipes stay internal.
type PreviewFrameZoneVariantsNotExported = (typeof import('@egdev/ui'))['zoneVariants'];
void previewFrameStringRatio;
void previewFrameZoneTone;
// @ts-expect-error Product name is required.
const sidebarMissingName: ProductIdentity = { node: 'W' };

import { Panel, PanelHeader, PanelBody, PanelFooter } from '@egdev/ui';
import type { PanelProps, PanelVariant, PanelTone, PanelHeaderProps, PanelBodyProps, PanelFooterProps } from '@egdev/ui';
// @ts-expect-error Presentation context is private.
import type { PanelContext } from '@egdev/ui';
export const panelConsumerChanges: string[] = [];
const panelWaveVariant: PanelVariant = 'banded';
const panelWaveTone: PanelTone = 'surface-1';
const panelWaveHeader: PanelHeaderProps = { children: createElement('h2', null, 'Packed panel') };
const panelWaveBody: PanelBodyProps = { children: createElement('button', { type: 'button', id: 'packed-panel-wave-action', onClick: () => panelConsumerChanges.push('activate') }, 'Child action') };
const panelWaveFooter: PanelFooterProps = { children: 'Metadata' };
const panelWaveProps: PanelProps = { children: 'Composition supplied below' };
const panelAccentProps: PanelProps = { children: 'Content', accentEdge: 'start', tone: 'overlay', variant: 'banded' };
const panelOptionalAccent: PanelProps = { children: 'Content', accentEdge: undefined };
export const panelFillProps: PanelProps = { children: 'Content', fill: true, variant: 'banded' };
export const panelFillOffProps: PanelProps = { children: 'Content', fill: false };
// @ts-expect-error fill is a boolean opt-in, never a string.
const panelFillString: PanelProps = { children: 'Content', fill: 'yes' };
// @ts-expect-error fill belongs to Panel, not its zones.
const panelPartFill: PanelBodyProps = { children: null, fill: true };
export type PanelFillNegatives = [typeof panelFillString, typeof panelPartFill];
export function PanelConsumerSamples({ tone = panelWaveTone, variant = panelWaveVariant, accentEdge, dir }: { tone?: PanelTone; variant?: PanelVariant; accentEdge?: PanelProps['accentEdge']; dir?: 'ltr' | 'rtl' } = {}) {
  return createElement(Surface, { tone: 'surface-2', radius: 'xl', padding: 'md', children:
    createElement(Panel, { ...panelWaveProps, id: 'packed-panel-wave', tone, variant, accentEdge, dir, children: [
      createElement(PanelHeader, { ...panelWaveHeader, key: 'header' }),
      createElement(PanelBody, { ...panelWaveBody, key: 'body' }),
      createElement(PanelFooter, { ...panelWaveFooter, key: 'footer' })
    ] }) });
}
export function PanelAccentConsumerSamples({ accent = '#123456' }: { accent?: string | null } = {}) {
  return createElement('section', { 'aria-label': 'Panel accent scope', style: createAccentTheme(accent).variables as CSSProperties },
    PanelConsumerSamples({ accentEdge: 'start', dir: 'rtl' }));
}
// @ts-expect-error Only the logical start edge is supported.
const panelAccentEnd: PanelProps = { children: null, accentEdge: 'end' };
// @ts-expect-error Physical edge selection is not supported.
const panelAccentLeft: PanelProps = { children: null, accentEdge: 'left' };
// @ts-expect-error Boolean edge values are not supported.
const panelAccentBoolean: PanelProps = { children: null, accentEdge: false };
// @ts-expect-error Null is normalized only at an untyped boundary.
const panelAccentNull: PanelProps = { children: null, accentEdge: null };
// @ts-expect-error The choice belongs to Panel, not its zones.
const panelPartAccent: PanelBodyProps = { children: null, accentEdge: 'start' };
export type PanelAccentNegatives = [typeof panelAccentEnd, typeof panelAccentLeft, typeof panelAccentBoolean, typeof panelAccentNull, typeof panelPartAccent];
// @ts-expect-error Root owns passive semantics.
const panelWaveRole: PanelProps = { children: 'Body', role: 'region' };
// @ts-expect-error Root has no HTML injection API.
const panelWaveHTML: PanelProps = { children: 'Body', dangerouslySetInnerHTML: { __html: 'Body' } };
// @ts-expect-error No public ref.
const panelWaveRef: ComponentProps<typeof Panel> = { children: 'Body', ref: createRef<HTMLDivElement>() };
// @ts-expect-error No asChild composition.
const panelWaveSlot: PanelProps = { children: 'Body', asChild: true };
// @ts-expect-error Part paint is recipe-owned.
const panelWavePartStyle: PanelBodyProps = { children: 'Body', style: { color: 'red' } };
// @ts-expect-error Tone is a closed frame-ownership union.
const panelWaveToneError: PanelProps = { children: 'Body', tone: 'brand' };

import { Collapsible, CollapsibleTrigger, CollapsibleContent, CollapsibleHeader } from '@egdev/ui';
import type { CollapsibleProps, CollapsibleTriggerProps, CollapsibleContentProps, CollapsibleHeaderProps } from '@egdev/ui';
// @ts-expect-error State/class preparation helpers are private.
import type { useCollapsible } from '@egdev/ui';
export const collapsibleConsumerChanges: boolean[] = [];
export const collapsibleConsumerRef = createRef<HTMLButtonElement>();
const collapsibleWaveTrigger: CollapsibleTriggerProps = { children: 'Packed disclosure' };
const collapsibleWaveContent: CollapsibleContentProps = { children: createElement('input', { 'aria-label': 'Disclosure field', defaultValue: 'Initial' }) };
export function CollapsibleConsumerSamples({ open, disabled = false, initial = false }: { open?: boolean; disabled?: boolean; initial?: boolean } = {}) {
  const children = [
    createElement(CollapsibleTrigger, { ...collapsibleWaveTrigger, key: 'trigger', ref: collapsibleConsumerRef }),
    createElement(CollapsibleContent, { ...collapsibleWaveContent, key: 'content' })
  ];
  const props: CollapsibleProps = open === undefined
    ? { children, defaultOpen: initial, disabled, onOpenChange: next => collapsibleConsumerChanges.push(next) }
    : { children, open, disabled, onOpenChange: next => collapsibleConsumerChanges.push(next) };
  return createElement(Collapsible, { ...props, id: 'packed-collapsible-wave' });
}
export function CollapsibleRetainedSample() {
  const header: CollapsibleHeaderProps = { children: createElement(CollapsibleTrigger, { motion: 'none', children: 'Details' }), actions: createElement('button', null, 'Update') };
  const content: CollapsibleContentProps = { children: createElement('input', { name: 'note', defaultValue: 'Initial' }), presence: 'keep-mounted', padding: 'sm' };
  return createElement(Collapsible, null, createElement(CollapsibleHeader, header), createElement(CollapsibleContent, content));
}
// @ts-expect-error Presence is a closed union.
const collapsibleBadPresence: CollapsibleContentProps = { children: 'Body', presence: 'hidden' };
// @ts-expect-error Header has no inline appearance API.
const collapsibleHeaderStyle: CollapsibleHeaderProps = { children: 'Label', style: { color: 'red' } };
// @ts-expect-error Header does not expose role.
const collapsibleHeaderRole: CollapsibleHeaderProps = { children: 'Label', role: 'group' };
// @ts-expect-error Header does not expose tabIndex.
const collapsibleHeaderTab: CollapsibleHeaderProps = { children: 'Label', tabIndex: 0 };
// @ts-expect-error Controlled visibility requires callback.
const collapsibleWaveMissingChange: CollapsibleProps = { children: 'Pair', open: true };
// @ts-expect-error Modes cannot be combined.
const collapsibleWaveMixed: CollapsibleProps = { children: 'Pair', open: true, defaultOpen: false, onOpenChange: () => {} };
// @ts-expect-error Content id is native-owned.
const collapsibleWaveId: CollapsibleContentProps = { children: 'Body', id: 'foreign' };
// @ts-expect-error Presence is native-owned.
const collapsibleWaveForce: CollapsibleContentProps = { children: 'Body', forceMount: true };
// @ts-expect-error Hidden shell state is native-owned.
const collapsibleWaveHidden: CollapsibleContentProps = { children: 'Body', hidden: false };
// @ts-expect-error Only Root owns disabled.
const collapsibleWaveDisabled: CollapsibleTriggerProps = { children: 'Label', disabled: true };
// @ts-expect-error Native trigger type is fixed.
const collapsibleWaveSubmit: CollapsibleTriggerProps = { children: 'Label', type: 'submit' };
// @ts-expect-error Root exposes no ref.
const collapsibleWaveRootRef: ComponentProps<typeof Collapsible> = { children: 'Pair', ref: createRef<HTMLDivElement>() };
// @ts-expect-error Content exposes no ref.
const collapsibleWaveContentRef: ComponentProps<typeof CollapsibleContent> = { children: 'Body', ref: createRef<HTMLDivElement>() };

export function App({ gaugeValue, wideRatio, stackGap, surfaceElevation, dividerSemantic, headingLevel, iconName, spinnerLoading, linkExternal, statusDotPulse, inputValue, progressValue }: { gaugeValue?: number; wideRatio?: number; stackGap?: LayoutGap; surfaceElevation?: SurfaceElevation; dividerSemantic?: boolean; headingLevel?: HeadingLevel; iconName?: IconName; spinnerLoading?: boolean; linkExternal?: boolean; statusDotPulse?: boolean; inputValue?: string; progressValue?: number } = {}) {
  // Intrinsic controls are consumer harness elements, not additional SDK components.
  return createElement('main', null,
    createElement('button', { type: 'button' }, 'Before measurements'),
    createElement('input', { id: 'consumer-email', type: 'email' }),
    createElement(GaugeSamples, { value: gaugeValue }),
    createElement(AspectSamples, { wideRatio }),
    createElement(LayoutSamples, { stackGap }),
    createElement(TypographySamples, { headingLevel }),
    createElement(SurfaceSamples, { surfaceElevation }),
    createElement(VisuallyHiddenSamples),
    createElement(DividerSamples, { semantic: dividerSemantic }),
    createElement(LabelSamples),
    createElement(SkeletonSamples),
    createElement(IconSamples, { iconName }),
    createElement(IconButtonSamples),
    createElement(CheckboxSamples),
    createElement(AvatarSamples),
    createElement(SpinnerSamples, { loading: spinnerLoading }),
    createElement(StatusDotSamples, { pulse: statusDotPulse }),
    createElement(KbdSamples),
    createElement(ButtonSamples),
    createElement(LinkSamples, { external: linkExternal }),
    createElement(BadgeSamples),
    createElement(SliderSamples),
    createElement(ProgressBarSamples, { value: progressValue }),
    createElement(TextareaSamples),
    createElement(InputSamples, { inputValue }),
    createElement(LogoSamples),
    createElement(SelectSamples),
    createElement(ToggleSamples),
    createElement(ChipSamples),
    createElement('button', { type: 'button' }, 'After measurements'));
}
// @ts-expect-error Skeleton is decorative: it never accepts content.
const skeletonChildren: SkeletonProps = { children: 'Not permitted' };
// @ts-expect-error Skeleton never renders markup; hidden actions stay impossible.
const skeletonMarkup: SkeletonProps = { dangerouslySetInnerHTML: { __html: '<button>Hidden action</button>' } };
// @ts-expect-error Skeleton has no public ref API on either React major.
const referencedSkeleton: SkeletonProps = { ref: createRef<HTMLSpanElement>() };
// @ts-expect-error Skeleton cannot delegate its decorative span to a child.
const slottedSkeleton: SkeletonProps = { asChild: true };
// @ts-expect-error Skeleton owns decorative semantics; status regions are host decisions.
const semanticSkeleton: SkeletonProps = { role: 'status' };
// @ts-expect-error Hiddenness is component-owned and always true.
const overriddenSkeleton: SkeletonProps = { 'aria-hidden': false };
// @ts-expect-error Decorative placeholders never announce or report busy state.
const liveSkeleton: SkeletonProps = { 'aria-live': 'polite', 'aria-busy': true };
// @ts-expect-error Placeholders are not interactive or labelled.
const actionableSkeleton: SkeletonProps = { 'aria-label': 'Loading', tabIndex: 0, contentEditable: true };
// @ts-expect-error Placeholder geometry is preset-owned; numeric sizes are not supported.
const numericSkeleton: SkeletonProps = { variant: 'circle', size: 16 };
// @ts-expect-error pulse is a boolean switch, not a preset string.
const skeletonPulsePreset: SkeletonProps = { pulse: 'false' };
// @ts-expect-error Arbitrary silhouettes and presets are not part of Skeleton's API.
const invalidSkeleton: SkeletonProps = { variant: 'xl', size: 'xl' };
// @ts-expect-error Spinner content is component-owned: the arc and optional label only.
const spinnerChildren: SpinnerProps = { children: 'Loading' };
// @ts-expect-error Spinner derives status or decorative semantics from label.
const spinnerRole: SpinnerProps = { role: 'alert' };
// @ts-expect-error Hiddenness follows the label; consumers cannot override it.
const spinnerHidden: SpinnerProps = { 'aria-hidden': false };
// @ts-expect-error The status region is polite by role; live politeness is not configurable.
const spinnerLive: SpinnerProps = { 'aria-live': 'assertive' };
// @ts-expect-error Spinner has no public ref API (D10).
const referencedSpinner: SpinnerProps = { ref: createRef<HTMLSpanElement>() };
// @ts-expect-error Spinner cannot delegate its root to a child.
const slottedSpinner: SpinnerProps = { asChild: true };
// @ts-expect-error Sizes are Icon-scale presets; numeric sizes are not supported.
const numericSpinner: SpinnerProps = { size: 24 };
// @ts-expect-error Only sm, md and lg presets exist.
const invalidSpinner: SpinnerProps = { size: 'xl' };
// @ts-expect-error Color is inherited through currentColor; there is no tone prop (D5).
const tonedSpinner: SpinnerProps = { tone: 'brand' };
// @ts-expect-error Logo artwork is component-owned: no children.
const logoChildren: LogoProps = { children: 'egdev' };
// @ts-expect-error The image role is component-owned.
const logoRole: LogoProps = { role: 'presentation' };
// @ts-expect-error The accessible name comes from label, not aria-label.
const logoAriaLabel: LogoProps = { 'aria-label': 'egdev' };
// @ts-expect-error The accessible name comes from label, not aria-labelledby.
const logoLabelledBy: LogoProps = { href: '/', 'aria-labelledby': 'brand' };
// @ts-expect-error The image is always exposed; it cannot be hidden.
const logoHidden: LogoProps = { 'aria-hidden': true };
// @ts-expect-error Anchor attributes exist only in link mode, with href.
const logoTarget: LogoProps = { target: '_blank' };
// @ts-expect-error Logo has no public ref API (D8).
const referencedLogo: LogoProps = { ref: createRef<HTMLSpanElement>() };
// @ts-expect-error Router links wrap an unlinked Logo; there is no asChild (D4).
const slottedLogo: LogoProps = { href: '/', asChild: true };
// @ts-expect-error Heights are sm, md and lg presets only.
const numericLogo: LogoProps = { size: 32 };
// @ts-expect-error Only the mark and wordmark artwork exist.
const invalidLogo: LogoProps = { variant: 'icon' };
// @ts-expect-error The artwork is never recolored: there is no tone prop (D3).
const tonedLogo: LogoProps = { tone: 'brand' };
// @ts-expect-error StatusDot is an empty decorative marker; it never accepts content.
const statusDotChildren: StatusDotProps = { children: 'Running' };
// @ts-expect-error StatusDot is always hidden; consumers cannot assign a role.
const statusDotRole: StatusDotProps = { role: 'img' };
// @ts-expect-error Hiddenness is component-owned (D8).
const statusDotHidden: StatusDotProps = { 'aria-hidden': false };
// @ts-expect-error The state word lives in adjacent text, not an aria-label (D8).
const statusDotLabel: StatusDotProps = { 'aria-label': 'Running' };
// @ts-expect-error The dot has no accessible name relationship.
const statusDotLabelledBy: StatusDotProps = { 'aria-labelledby': 'module-name' };
// @ts-expect-error StatusDot has no public ref API.
const referencedStatusDot: StatusDotProps = { ref: createRef<HTMLSpanElement>() };
// @ts-expect-error StatusDot cannot delegate its root to a child.
const slottedStatusDot: StatusDotProps = { asChild: true };
// @ts-expect-error Only the seven documented states exist.
const invalidStatusDot: StatusDotProps = { state: 'paused' };
// @ts-expect-error The free ring colour prop was dropped: the ring always uses the surface token (D5).
const ringedStatusDot: StatusDotProps = { ring: 'red' };
// @ts-expect-error pulse is a boolean switch, not a string.
const stringPulseStatusDot: StatusDotProps = { pulse: 'false' };
// @ts-expect-error Kbd key text is required.
const missingKbdText: KbdProps = { label: 'Command K' };
// @ts-expect-error Kbd children are plain text, not elements.
const elementKbd: KbdProps = { children: createElement('span', null, 'K') };
// @ts-expect-error Kbd never renders markup.
const markupKbd: KbdProps = { children: 'K', dangerouslySetInnerHTML: { __html: '<b>K</b>' } };
// @ts-expect-error Kbd has no public ref API (D5).
const referencedKbd: KbdProps = { children: 'K', ref: createRef<HTMLElement>() };
// @ts-expect-error Kbd cannot delegate its root to a child.
const slottedKbd: KbdProps = { children: 'K', asChild: true };
// @ts-expect-error Kbd has a single flat treatment; there are no variants (D4).
const variantKbd: KbdProps = { children: 'K', variant: 'raised' };
// @ts-expect-error Slider requires a thumb accessible name.
const unnamedSlider: SliderProps = { value: 30 };
// @ts-expect-error The public API is scalar, not Radix's array shape.
const rangeSlider: SliderProps = { label: 'Range', value: [20, 80] };
// @ts-expect-error Slider has no vertical orientation API.
const verticalSlider: SliderProps = { label: 'Volume', orientation: 'vertical' };
// @ts-expect-error Slider has no asChild API.
const slottedSlider: SliderProps = { label: 'Volume', asChild: true };
// @ts-expect-error Slider exposes no ref API on either React major.
const referencedSlider: SliderProps = { label: 'Volume', ref: createRef<HTMLSpanElement>() };
// @ts-expect-error Track, range and thumb content are internal.
const childSlider: SliderProps = { label: 'Volume', children: 'Not permitted' };
// @ts-expect-error Direction is not public in v0.1.
const directedSlider: SliderProps = { label: 'Volume', dir: 'rtl' };
// @ts-expect-error Use onValueChange, not native onChange.
const nativeChangeSlider: SliderProps = { label: 'Volume', onChange: () => {} };
// @ts-expect-error RadioGroup requires its accessible group name (D4).
const unnamedRadio: RadioGroupProps = { options: radioOptions };
// @ts-expect-error RadioGroup renders its options from data; children are not accepted (D2).
const childRadio: RadioGroupProps = { label: 'Visibility', options: radioOptions, children: 'Public' };
// @ts-expect-error Options carry text labels only in v0.1 (D3).
const richRadio: RadioGroupProps = { label: 'Visibility', options: [{ value: 'a', label: createElement('b', null, 'A') }] };
// @ts-expect-error Options have no per-option description in v0.1 (D3).
const describedRadio: RadioGroupProps = { label: 'Visibility', options: [{ value: 'a', label: 'A', description: 'Hint' }] };
// @ts-expect-error Orientation is vertical or horizontal only (D5).
const diagonalRadio: RadioGroupProps = { label: 'Visibility', options: radioOptions, orientation: 'diagonal' };
// @ts-expect-error RadioGroup has no size axis in v0.1 (D8).
const sizedRadio: RadioGroupProps = { label: 'Visibility', options: radioOptions, size: 'sm' };
// @ts-expect-error Selection is reported through onValueChange, not onChange.
const changeRadio: RadioGroupProps = { label: 'Visibility', options: radioOptions, onChange: () => undefined };
// @ts-expect-error The group name comes from label; aria-label is owned.
const ariaRadio: RadioGroupProps = { label: 'Visibility', options: radioOptions, 'aria-label': 'Other' };
// @ts-expect-error RadioGroup cannot delegate its root to a child.
const slottedRadio: RadioGroupProps = { label: 'Visibility', options: radioOptions, asChild: true };
// @ts-expect-error RadioGroup makes no ref promise.
const referencedRadio: ComponentProps<typeof RadioGroup> = { label: 'Visibility', options: radioOptions, ref: createRef<HTMLDivElement>() };
// @ts-expect-error Switch is a bare track; the visible text is a consumer label (D2).
const labelledSwitch: SwitchProps = { label: 'Stream alerts' };
// @ts-expect-error Switch renders only its thumb; children are not accepted.
const childSwitch: SwitchProps = { children: 'On' };
// @ts-expect-error Switch accepts only sm, md and lg presets.
const invalidSwitchSize: SwitchProps = { size: 'xl' };
// @ts-expect-error Switch cannot delegate its root to a child.
const slottedSwitch: SwitchProps = { asChild: true };
// @ts-expect-error Changes are reported through onCheckedChange, not onChange (D3).
const changeSwitch: SwitchProps = { onChange: () => undefined };
// @ts-expect-error The submitted value is a string.
const numericSwitch: SwitchProps = { value: 1 };
// @ts-expect-error onCheckedChange receives the next boolean, not a string.
const stringChangeSwitch: SwitchProps = { onCheckedChange: (checked: 'on') => checked };
// @ts-expect-error The ref targets the root button, not a div (D9).
const divRefSwitch: ComponentProps<typeof Switch> = { ref: createRef<HTMLDivElement>() };
// @ts-expect-error Tooltip content is required.
const missingTooltipContent: TooltipProps = { children: createElement('button') };
// @ts-expect-error Tooltip content is plain text, not rich content (D4).
const richTooltip: TooltipProps = { content: createElement('kbd', null, 'K'), children: createElement('button') };
// @ts-expect-error The trigger is one element, not text (D2).
const textTrigger: TooltipProps = { content: 'Hint', children: 'Trigger' };
// @ts-expect-error Visibility is uncontrolled in v0.1 (D7).
const controlledTooltip: TooltipProps = { content: 'Hint', children: createElement('button'), open: true };
// @ts-expect-error Radix default delays are fixed; there are no delay props (D6).
const delayedTooltip: TooltipProps = { content: 'Hint', children: createElement('button'), delayDuration: 0 };
// @ts-expect-error Only the four sides are supported; align is fixed to center (D5).
const cornerTooltip: TooltipProps = { content: 'Hint', children: createElement('button'), side: 'top-start' };
// @ts-expect-error Tooltip exposes no ref or asChild of its own.
const slottedTooltip: TooltipProps = { content: 'Hint', children: createElement('button'), asChild: true };
// @ts-expect-error ProgressBar value is required.
const missingProgressValue: ProgressBarProps = { label: 'Upload' };
// @ts-expect-error ProgressBar value is a number in percent, not text.
const textProgressValue: ProgressBarProps = { value: '45' };
// @ts-expect-error D7: the lg goal bar cannot be pinned to an edge.
const edgeGoal: ProgressBarProps = { value: 45, size: 'lg', edge: true };
// @ts-expect-error Only sm and lg presets exist.
const mediumProgress: ProgressBarProps = { value: 45, size: 'md' };
// @ts-expect-error Only default and muted treatments exist.
const brandProgress: ProgressBarProps = { value: 45, variant: 'brand' };
// @ts-expect-error D2: the scale is fixed to 0–100; there is no max prop.
const maxProgress: ProgressBarProps = { value: 37, max: 50 };
// @ts-expect-error ProgressBar renders its own fill; it accepts no children.
const childProgress: ProgressBarProps = { value: 45, children: 'Fill' };
// @ts-expect-error Radix owns the progressbar role.
const roleProgress: ProgressBarProps = { value: 45, role: 'meter' };
// @ts-expect-error Radix owns aria-valuenow; value drives it.
const valueNowProgress: ProgressBarProps = { value: 45, 'aria-valuenow': 45 };
// @ts-expect-error label owns the accessible name and decorative state (D4).
const hiddenProgress: ProgressBarProps = { value: 45, 'aria-hidden': false };
// @ts-expect-error ProgressBar has no public ref API.
const referencedProgress: ProgressBarProps = { value: 45, ref: createRef<HTMLDivElement>() };
// @ts-expect-error ProgressBar cannot delegate its root to a child.
const slottedProgress: ProgressBarProps = { value: 45, asChild: true };
// @ts-expect-error Textarea renders its value, never children (D9).
const childrenTextarea: TextareaProps = { children: 'Draft' };
// @ts-expect-error Only default, code and prose treatments exist (D2).
const richTextarea: TextareaProps = { variant: 'rich' };
// @ts-expect-error There is no size axis in v0.1 (D4).
const sizedTextarea: TextareaProps = { size: 'sm' };
// @ts-expect-error Textarea cannot delegate its native root to a child.
const slottedTextarea: TextareaProps = { asChild: true };
// @ts-expect-error The forwarded ref targets an HTMLTextAreaElement, not a div.
const divTextareaRef: ComponentProps<typeof Textarea> = { ref: createRef<HTMLDivElement>() };
// @ts-expect-error Choice, range and file inputs have their own components (D6).
const checkboxInput: InputProps = { type: 'checkbox' };
// @ts-expect-error The own size axis replaces the native size attribute (D5).
const nativeSizeInput: InputProps = { size: 20 };
// @ts-expect-error Only md and sm presets exist (D4).
const largeInput: InputProps = { size: 'lg' };
// @ts-expect-error The code treatment is named code, not mono (D8).
const monoInput: InputProps = { variant: 'mono' };
// @ts-expect-error Invalid is the native aria-invalid attribute, not an own prop (D7).
const invalidPropInput: InputProps = { invalid: true };
// @ts-expect-error Change notification is native onChange only (D11).
const valueChangeInput: InputProps = { onValueChange: () => {} };
// @ts-expect-error A void input element never accepts children.
const childInput: InputProps = { children: 'Text' };
// @ts-expect-error Input has no asChild delegation.
const slottedInput: InputProps = { asChild: true };
// @ts-expect-error The forwarded ref targets the native input, not a generic div (D12).
const wrongInputRef: ComponentProps<typeof Input> = { ref: createRef<HTMLDivElement>() };
export const inputElementRef: ComponentProps<typeof Input> = { ref: createRef<HTMLInputElement>() };
// @ts-expect-error Hidden content is required, not optional.
const missingHiddenChildren: VisuallyHiddenProps = { id: 'orphan-hint' };
// @ts-expect-error VisuallyHidden inherits span props; the anchor-only href is rejected.
const anchorHiddenProps: VisuallyHiddenProps = { href: '#capacity', children: 'Skip to capacity' };
export function verifyHiddenRefType(host: ComponentRef<typeof VisuallyHidden>) {
  const htmlHost: HTMLElement = host;
  // @ts-expect-error The public ref is HTMLElement; an h2-specific host is never inferred.
  const headingHost: HTMLHeadingElement = host;
  return htmlHost;
}
// @ts-expect-error A passive measurement still requires an accessible name.
const unnamedGauge: GaugeProps = { value: 42 };
// @ts-expect-error A label does not replace the controlled measurement.
const missingGaugeValue: GaugeProps = { label: 'Capacity' };
// @ts-expect-error Non-normal conditions require visible stateText.
const unexplainedWarning: GaugeProps = { label: 'Capacity', value: 42, state: 'warning' };
// @ts-expect-error Critical conditions also require visible stateText.
const unexplainedCritical: GaugeProps = { label: 'Capacity', value: 42, state: 'critical' };
// @ts-expect-error Muted is a condition, not disabled semantics, and requires stateText.
const unexplainedMuted: GaugeProps = { label: 'Capacity', value: 42, state: 'muted' };
// @ts-expect-error Gauge has no public ref API on either React major.
const referencedGauge: GaugeProps = { label: 'Capacity', value: 42, ref: unsupportedGaugeRef };
// @ts-expect-error Gauge cannot delegate its meter semantics to a child.
const slottedGauge: GaugeProps = { label: 'Capacity', value: 42, asChild: true };
// @ts-expect-error A passive measurement does not expose click actions.
const actionableGauge: GaugeProps = { label: 'Capacity', value: 42, onClick: () => {} };
// @ts-expect-error Arbitrary presets are not part of Gauge's size API.
const invalidGaugeSize: GaugeProps = { label: 'Capacity', value: 42, size: 'xl' };
// @ts-expect-error Gauge owns passive meter semantics.
const interactiveGauge: GaugeProps = { label: 'Capacity', value: 42, role: 'button' };
// @ts-expect-error AspectRatio never delegates its element to a child.
const slottedAspect: AspectRatioProps = { asChild: true };
// @ts-expect-error Ratio must be a number, not a preset string.
const stringAspectRatio: AspectRatioProps = { ratio: '16 / 9' };
// @ts-expect-error Divider owns its separator semantics.
const dividerRole: DividerProps = { role: 'separator' };
// @ts-expect-error Divider renders a fixed empty span; children are not public.
const dividerChildren: DividerProps = { children: null };
// @ts-expect-error Composition through asChild is not public.
const dividerAsChild: DividerProps = { asChild: true };
// @ts-expect-error Hiding a boundary is not a consumer decision.
const dividerAriaHidden: DividerProps = { 'aria-hidden': true };
// @ts-expect-error Radix derives ARIA orientation from the orientation prop.
const dividerAriaOrientation: DividerProps = { 'aria-orientation': 'vertical' };
// @ts-expect-error A passive rule never becomes a Tab stop.
const dividerTabIndex: DividerProps = { tabIndex: 0 };
// @ts-expect-error Divider owns its empty rule content.
const dividerHtml: DividerProps = { dangerouslySetInnerHTML: { __html: '<hr />' } };
// @ts-expect-error Divider has no public ref API on either React major.
const referencedDivider: DividerProps = { ref: unsupportedGaugeRef };
// @ts-expect-error Only horizontal and vertical axes exist.
const diagonalDivider: DividerProps = { orientation: 'diagonal' };

// @ts-expect-error A visible label requires content.
const emptyLabel: LabelProps = { htmlFor: 'consumer-email' };
// @ts-expect-error Arbitrary typography presets are not part of the Label API.
const invalidLabelVariant: LabelProps = { children: 'Email address', htmlFor: 'consumer-email', variant: 'compact' };
// @ts-expect-error Label composes native content and has no asChild delegation.
const slottedLabel: LabelProps = { children: 'Email address', htmlFor: 'consumer-email', asChild: true };
// @ts-expect-error Gap keys are exact spacing tokens, not arbitrary pixel lengths.
const arbitraryStackGap: StackProps = { gap: 9 };
// @ts-expect-error Unsupported alignment choices are rejected by the union type.
const invalidClusterAlignment: ClusterProps = { alignItems: 'around' };
// @ts-expect-error Eyebrow is not a heading recipe.
const eyebrowHeading: HeadingProps = { children: 'Not a heading', variant: 'eyebrow' };
// @ts-expect-error Heading semantics come from level only, never asChild.
const slottedHeading: HeadingProps = { children: 'Slotted', asChild: true };
// @ts-expect-error Text never takes a heading level.
const leveledText: TextProps = { children: 'Copy', level: 2 };
// @ts-expect-error The eyebrow has no accent.
const accentedEyebrow: TextProps = { children: 'Weekly', accent: 'stream' };
// @ts-expect-error Inverse has no tone choice.
const tonedInverse: HeadingProps = { children: 'Show', variant: 'inverse', tone: 'raised' };
// @ts-expect-error Neither export accepts HTML injection.
const injectedText: TextProps = { children: 'Copy', dangerouslySetInnerHTML: { __html: '<b>x</b>' } };
// @ts-expect-error Heading owns its native level; aria-level is excluded.
const ariaLevelHeading: HeadingProps = { children: 'Title', 'aria-level': 3 };
// @ts-expect-error The glyph set is closed; unknown names have no runtime fallback.
const unknownGlyph: IconProps = { name: 'sparkles' };
// @ts-expect-error The approved glyph is external-link, not the external alias.
const externalGlyph: IconName = 'external';
// @ts-expect-error Icon sizes are presets; containers use size-* utilities instead.
const numericIconSize: IconProps = { name: 'plus', size: 18 };
// @ts-expect-error Naming goes through label and AccessibleIcon, never a manual role.
const iconRole: IconProps = { name: 'plus', role: 'img' };
// @ts-expect-error Geometry attributes stay component-owned.
const iconWidth: IconProps = { name: 'plus', width: 24 };
// @ts-expect-error Paint attributes stay component-owned; color comes from currentColor.
const iconFill: IconProps = { name: 'plus', fill: 'red' };
// @ts-expect-error Icon draws only internal path data.
const iconChildren: IconProps = { name: 'plus', children: null };
// @ts-expect-error Icon exposes no ref on either React major.
const referencedIcon: IconProps = { name: 'plus', ref: unsupportedGaugeRef };
// @ts-expect-error A well is always recessed; it rejects elevation.
const elevatedWell: SurfaceProps = { tone: 'well', elevation: 2 };
// @ts-expect-error An overlay always floats at level 3; it rejects elevation.
const elevatedOverlay: SurfaceProps = { tone: 'overlay', elevation: 0 };
// @ts-expect-error Material levels are the approved tones only.
const brandSurface: SurfaceProps = { tone: 'brand' };
// @ts-expect-error asChild needs exactly one element child, not text.
const slottedSurfaceText: SurfaceProps = { asChild: true, children: 'Text' };
// @ts-expect-error The default div promises only an HTMLDivElement ref.
const wideSurfaceRef: ComponentProps<typeof Surface> = { ref: createRef<HTMLElement>() };
`;

function assertToggleCSS(css) {
  for (const selector of [
    String.raw`.data-\[state\=on\]\:bg-surface-3`,
    String.raw`.data-\[state\=on\]\:bg-\[image\:var\(--gradient-sheen\)\]`,
    String.raw`.data-\[state\=on\]\:border-border-hairline-strong`,
    String.raw`.group-data-\[state\=on\]\/toggle\:text-fg-brand-raised`,
    String.raw`.active\:scale-97`,
    String.raw`.data-disabled\:opacity-45`,
    String.raw`.motion-reduce\:active\:scale-100`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(selector), 'Missing Toggle selector ' + selector);
  }
  for (const token of [
    'gradient-sheen',
    'shadow-edge-strong',
    'shadow-elev-1',
    'shadow-focus',
    'duration-fast',
    'duration-press',
    'ease-out',
    'ease-snappy'
  ]) {
    assert.ok(css.includes('var(--' + token + ')'), 'Missing Toggle token ' + token);
  }
  assert.match(css, /--tw-scale-x:\s*97%/);
  assert.match(css, /--tw-scale-y:\s*97%/);
  assert.match(css, /scale:\s*var\(--tw-scale-x\)\s+var\(--tw-scale-y\)/);
  assert.match(css, /box-sizing:\s*border-box/);
  assert.doesNotMatch(css, /\.eg-toggle\s*[,{]/);
}

// Chip ships its sheen/edge pill, red-tinted on state, focus and reduced-motion press resets.
function assertChipCSS(css) {
  // ChipGroup shares this recipe and adds wrapping layout and a decorative selected check (#221).
  for (const selector of [
    '.flex-wrap',
    '.gap-2',
    String.raw`.group-data-\[state\=on\]\/item\:w-3\.5`,
    String.raw`.group-data-\[state\=on\]\/item\:opacity-100`,
    String.raw`.disabled\:cursor-not-allowed`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(selector), 'Missing ChipGroup selector ' + selector);
  }
  assert.ok(!css.includes(String.raw`.data-\[state\=on\]\:underline`), 'Selected underline must not ship');
  assert.doesNotMatch(css, /\.eg-chip-group[^{]*\{/);
  for (const selector of [
    String.raw`.\[background\:var\(--gradient-sheen\)\,var\(--color-surface-1\)\]`,
    String.raw`.hover\:\[background\:var\(--gradient-sheen\)\,var\(--color-surface-2\)\]`,
    String.raw`.data-\[state\=on\]\:\[background\:var\(--gradient-chip-active\)\,var\(--color-surface-1\)\]`,
    String.raw`.data-\[state\=on\]\:shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-glow-base\)\]`,
    String.raw`.data-\[state\=on\]\:border-state-selected\/60`,
    String.raw`.data-\[state\=on\]\:focus-visible\:shadow-focus`,
    String.raw`.active\:scale-\[\.97\]`,
    String.raw`.active\:translate-y-px`,
    String.raw`.motion-reduce\:active\:translate-none`,
    String.raw`.motion-reduce\:active\:scale-none`,
    String.raw`.pointer-coarse\:min-h-14`
  ]) {
    assert.ok(css.includes(selector), 'Missing Chip selector ' + selector);
  }
  for (const token of [
    'gradient-sheen',
    'gradient-chip-active',
    'color-surface-1',
    'color-surface-2',
    'shadow-edge-strong',
    'shadow-glow-base',
    'duration-press',
    'ease-snappy'
  ]) {
    assert.ok(css.includes('var(--' + token + ')'), 'Missing Chip token ' + token);
  }
  assert.match(css, /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-glow-base\)/);
  assert.match(css, /translate:\s*none/);
  assert.match(css, /scale:\s*none/);
  // Link-mode current state (v0.3, #576): recipe R1 is emitted under the attribute value each utility names, the
  // current paint follows the hover rules, the focus ring follows the current edge shadow, and the forced-colours
  // outline follows outline-none.
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = (token, suffix, declaration) => {
    assert.match(
      css,
      new RegExp(escapeRegExp(escapeClass(token)) + suffix + '\\s*\\{[^}]*' + declaration.source, declaration.flags),
      'Missing Chip current-state rule ' + token + suffix
    );
  };
  const at = (token, suffix) => {
    const match = new RegExp(escapeRegExp(escapeClass(token)) + suffix + '\\s*\\{').exec(css);
    assert.ok(match, 'Missing Chip selector ' + token + suffix);
    return match.index;
  };
  const ringAt = at('focus-visible:shadow-focus', ':focus-visible');
  const noneAt = at('focus-visible:outline-none', ':focus-visible');
  for (const value of ['page', 'true']) {
    const attribute = '\\[aria-current="?' + value + '"?\\]';
    const named = (utility) => 'aria-[current=' + value + ']:' + utility;
    rule(named('border-state-selected'), attribute, /border-color:\s*var\(--color-state-selected[,)]/);
    rule(
      named('[background:var(--gradient-chip-active),var(--color-surface-1)]'),
      attribute,
      /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)/
    );
    rule(named('shadow-[var(--shadow-edge-strong)]'), attribute, /--tw-shadow:\s*var\(--shadow-edge-strong\)/);
    rule(named('text-fg-default'), attribute, /color:\s*var\(--color-fg-default[,)]/);
    rule(named('focus-visible:shadow-focus'), attribute + ':focus-visible', focusShadowDeclaration);
    rule('forced-colors:aria-[current=' + value + ']:outline-solid', attribute, /outline-style:\s*solid/);
    rule(
      'forced-colors:aria-[current=' + value + ']:outline-(length:--focus-width)',
      attribute,
      /outline-width:\s*var\(--focus-width\)/
    );
    rule(
      'forced-colors:aria-[current=' + value + ']:outline-[color:Highlight]',
      attribute,
      /outline-color:\s*highlight/i
    );
    const edgeAt = at(named('shadow-[var(--shadow-edge-strong)]'), attribute);
    const compoundAt = at(named('focus-visible:shadow-focus'), attribute + ':focus-visible');
    assert.ok(
      ringAt < edgeAt && edgeAt < compoundAt,
      'The ' + value + ' focus ring must follow the current edge shadow'
    );
    assert.ok(
      at(named('border-state-selected'), attribute) > at('hover:border-border-hairline-strong', ':hover'),
      'The ' + value + ' paint must keep itself under hover'
    );
    assert.ok(
      at('forced-colors:aria-[current=' + value + ']:outline-solid', attribute) > noneAt,
      'The ' + value + ' forced-colours outline must follow outline-none'
    );
  }
  rule('forced-colors:focus-visible:outline-solid', ':focus-visible', /outline-style:\s*solid/);
  rule(
    'forced-colors:focus-visible:outline-(length:--focus-width)',
    ':focus-visible',
    /outline-width:\s*var\(--focus-width\)/
  );
  rule('forced-colors:focus-visible:outline-[color:Highlight]', ':focus-visible', /outline-color:\s*highlight/i);
  assert.ok(
    at('forced-colors:focus-visible:outline-solid', ':focus-visible') > noneAt,
    'The forced-colours focus outline must follow outline-none'
  );
}

// Checkbox ships only its fixed geometry and Radix-state token recipes, never a marker rule.
function assertCheckboxCSS(css) {
  for (const selector of [
    String.raw`.size-4\.5`,
    '.size-3',
    '.inline-grid',
    '.place-items-center',
    String.raw`.disabled\:opacity-45`,
    String.raw`.aria-invalid\:data-\[state\=unchecked\]\:border-status-danger`,
    // #219 option A closed additions: invalid border width and tinted well (unchecked only).
    String.raw`.aria-invalid\:data-\[state\=unchecked\]\:border-\(length\:--border-width-invalid\)`,
    String.raw`.aria-invalid\:data-\[state\=unchecked\]\:bg-status-danger-bg`,
    String.raw`.data-\[state\=checked\]\:\[\&\>svg\:last-child\]\:hidden`,
    String.raw`.data-\[state\=indeterminate\]\:\[\&\>svg\:first-child\]\:hidden`
  ]) {
    assert.ok(css.includes(selector), 'Missing Checkbox utility ' + selector);
  }
  for (const state of ['checked', 'indeterminate']) {
    const prefix = `.data-\\[state\\=${state}\\]\\:`;
    for (const suffix of [
      String.raw`bg-\[image\:var\(--gradient-btn-primary\)\]`,
      String.raw`shadow-\[var\(--shadow-btn-primary\)\]`,
      String.raw`focus-visible\:shadow-\[var\(--shadow-focus\)\]`
    ]) {
      assert.ok(css.includes(prefix + suffix), 'Missing Checkbox state utility ' + prefix + suffix);
    }
  }
  assert.match(css, /\.size-4\\\.5\s*\{[^}]*width:\s*calc\(var\(--space-1\)\s*\*\s*4\.5\)/);
  assert.match(css, /\.inline-grid\s*\{[^}]*display:\s*inline-grid/);
  assert.doesNotMatch(css, /\.eg-checkbox\s*[,{]/, 'Checkbox has no hand-authored stylesheet');
}

function assertButtonCSS(css) {
  for (const selector of [
    '.box-border',
    '.border-solid',
    '.min-h-12',
    '.min-h-10',
    '.text-cta-label',
    '.text-label-default',
    '.whitespace-normal',
    '.wrap-anywhere',
    '.text-center'
  ]) {
    assert.ok(css.includes(selector), 'Missing Button utility ' + selector);
  }
  for (const token of [
    'gradient-btn-primary',
    'gradient-btn-primary-hover',
    'gradient-btn-secondary',
    'gradient-btn-secondary-hover',
    'shadow-btn-primary',
    'shadow-btn-primary-hover',
    'shadow-btn-pressed',
    'shadow-focus',
    'duration-press',
    'ease-snappy'
  ]) {
    assert.ok(css.includes('var(--' + token + ')'), 'Missing Button binding ' + token);
  }
  assert.ok(css.includes('data-state=loading') || css.includes('data-state="loading"'));
  assert.match(css, /--tw-translate-y:\s*1px\s*;/);
  assert.match(css, /translate:\s*var\(--tw-translate-x\) var\(--tw-translate-y\)/);
  assert.match(css, /--tw-scale-x:\s*97%\s*;/);
  assert.match(css, /scale:\s*var\(--tw-scale-x\) var\(--tw-scale-y\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
}

// Surface ships no stylesheet: only token-backed CVA utilities, including fallback variants.
function assertSelectCSS(css) {
  for (const utility of [
    String.raw`.min-h-11`,
    String.raw`.min-h-9`,
    String.raw`.py-1\.5`,
    String.raw`.border-\(length\:--border-width\)`,
    String.raw`.min-w-\[var\(--radix-select-trigger-width\)\]`,
    String.raw`.max-h-\[var\(--radix-select-content-available-height\)\]`,
    String.raw`.data-\[state\=open\]\:shadow-\[var\(--shadow-well\)\,var\(--shadow-focus\)\]`,
    String.raw`.data-highlighted\:bg-fg-default\/6`,
    String.raw`.data-disabled\:opacity-45`,
    String.raw`.data-placeholder\:text-fg-muted`,
    String.raw`.focus-visible\:ring-\[length\:var\(--focus-width\)\]`,
    String.raw`.focus-visible\:ring-focus-ring-inverse`,
    String.raw`.aria-invalid\:border-status-danger`,
    // #219 option A closed additions: invalid border width and tinted well.
    String.raw`.aria-invalid\:border-\(length\:--border-width-invalid\)`,
    String.raw`.aria-invalid\:bg-status-danger-bg`,
    String.raw`.transition-colors`
  ]) {
    assert.ok(css.includes(utility), 'Missing Select utility ' + utility);
  }
  for (const token of [
    '--shadow-well',
    '--shadow-focus',
    '--shadow-edge-strong',
    '--shadow-elev-3',
    '--blur-overlay',
    '--focus-width'
  ]) {
    assert.ok(css.includes('var(' + token + ')'), 'Select must consume ' + token);
  }
  assert.match(css, /min-height:\s*calc\(var\(--space-1\) \* 11\)/);
  assert.match(css, /min-height:\s*calc\(var\(--space-1\) \* 9\)/);
  assert.match(css, /prefers-reduced-transparency:\s*reduce/);
  assert.match(css, /backdrop-filter:\s*none/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.ok(css.includes(String.raw`.motion-reduce\:transition-none`));
  assert.doesNotMatch(css, /\.eg-select(?:-content)?\s*\{/, 'Select has no stylesheet');
}

function assertPopoverCSS(css) {
  for (const selector of [
    String.raw`.w-\[calc\(var\(--space-24\)\*4\)\]`,
    String.raw`.max-w-\[var\(--radix-popover-content-available-width\)\]`,
    String.raw`.max-h-\[var\(--radix-popover-content-available-height\)\]`,
    String.raw`.data-\[state\=open\]\:starting\:opacity-0`,
    String.raw`.pointer-coarse\:min-h-\[var\(--space-12\)\]`,
    String.raw`.focus-visible\:outline-focus-ring`
  ]) {
    assert.ok(css.includes(selector), 'Missing Popover utility ' + selector);
  }
  assert.match(css, /outline-color:\s*var\(--color-focus-ring[,)]/);
  assert.match(css, /max-height:\s*var\(--radix-popover-content-available-height\)/);
  // SectionNav's portalled list uses a scanned class on PopoverContent, not a bare marker rule.
  const dockUtilities =
    /(?<=^|[{}])\s*:root\[data-eg-register="?pulso"?\](?:\[data-eg-pulso-glass="?bounded"?\])? \.(?:[\w-]|\\\S)+\\\.eg-popover\\\](?:[\w-]|\\\S)+\.eg-popover(?::focus-visible)?\s*(?=\{)/g;
  assert.ok(
    !/(?<!\\)\.eg-popover(?![\w-])[^{}]*\{/.test(css.replaceAll(dockUtilities, '')),
    'Popover has no authored stylesheet'
  );
}

function assertFloodEyebrows(document) {
  for (const [id, tag, copy] of [
    ['flood-eyebrow', 'P', 'Live'],
    ['flood-eyebrow-slot', 'SPAN', 'Complete flood label']
  ]) {
    const root = document.getElementById(id);
    assert.equal(root.tagName, tag);
    assert.equal(root.textContent, copy);
    assert.equal(root.children.length, 0);
    assert.ok(root.closest('section.bg-bg-flood.bg-none'));
    for (const name of ['eg-text', 'text-label-eyebrow', 'text-fg-on-flood', 'before:bg-fg-on-flood']) {
      assert.ok(root.classList.contains(name), id + ' must select ' + name);
    }
    for (const name of ['text-fg-secondary', 'before:bg-fg-brand-default']) {
      assert.ok(!root.classList.contains(name), id + ' must omit ' + name);
    }
    for (const name of ['tone', 'truncate', 'role', 'aria-live', 'tabindex', 'style']) {
      assert.equal(root.hasAttribute(name), false);
    }
  }
  const slot = document.getElementById('flood-eyebrow-slot');
  assert.equal(slot.getAttribute('lang'), 'en');
  assert.ok(slot.classList.contains('truncate') && slot.classList.contains('before:inline-block'));
}

function assertSurfaceCSS(css) {
  for (const selector of [
    '.bg-surface-0',
    '.bg-surface-overlay',
    '.border-border-hairline-strong',
    '.backdrop-blur-overlay',
    '.backdrop-saturate-150',
    '.shadow-edge'
  ]) {
    assert.ok(css.includes(selector), 'Missing Surface utility ' + selector);
  }
  for (const value of [
    'background-image: var(--gradient-sheen)',
    '--tw-shadow: var(--shadow-well)',
    '--tw-shadow: var(--shadow-edge), var(--shadow-elev-1)',
    '--tw-shadow: var(--shadow-edge-strong), var(--shadow-elev-3)'
  ]) {
    assert.ok(css.includes(value), 'Surface recipe must emit ' + value);
  }
  // The reduced-transparency block may hold other components' rules before Surface's; match within the block only.
  assert.match(
    css,
    /prefers-reduced-transparency:\s*reduce\)\s*\{(?:\s*[^{}]+\{[^{}]*\})*?\s*\.\\\[\\@media[^{]*bg-surface-2\s*\{/
  );
  assert.match(
    css,
    /@supports not \(backdrop-filter:[^{]+\{\s*\.not-supports-\\\[backdrop-filter\\\]\\:bg-surface-2\s*\{/
  );
  assert.doesNotMatch(css, /\.eg-surface\s*[,{]/, 'Surface marker must not become a shipped CSS rule');
}

// Reused inside the installed fixture, against shipped CSS and both consumer build paths.
function assertColorSwatchGroupCSS(css) {
  const utility = 'bg-[color:var(--eg-swatch-color)]';
  const selector =
    '.' + [...utility].map((char) => (/[\w-]/.test(char) ? char : String.fromCharCode(92) + char)).join('');
  const start = css.indexOf(selector);
  assert.ok(start >= 0, 'Packed CSS must include the static ColorSwatchGroup paint utility');
  const end = css.indexOf('}', start);
  assert.ok(end > start, 'The swatch utility must have a complete CSS rule');
  assert.match(css.slice(start, end + 1), /background-color:\s*var\(--eg-swatch-color\)/);
  assert.match(css, /\.size-10\s*\{/);
  assert.match(css, /\.sr-only\s*\{[^}]*clip-path:\s*inset\(50%\)/);
  assert.doesNotMatch(css, /\.eg-color-swatch-group\s*[,{]/, 'The public marker must not become a stylesheet recipe');
}

// Reused inside the installed fixture, against shipped CSS and both consumer build paths.
function assertGaugeCSS(css) {
  assert.match(
    css,
    /\.\\\[--eg-gauge-fill\\:var\\\(--eg-gauge-ring-color\\\)\\\]\s*\{[^}]*--eg-gauge-fill:\s*var\(--eg-gauge-ring-color\)/
  );
  assert.match(css, /\.eg-gauge-group-slot\s*\{[^}]*inset:\s*var\(--eg-gauge-group-slot-inset\)/);
  assert.match(css, /\.eg-gauge-group-center\s*\{[^}]*inset:\s*var\(--eg-gauge-group-center-inset\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*var\(--space-0\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*calc\(var\(--space-1\)\s*\+\s*var\(--space-1\)\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*calc\(\(var\(--space-1\)\s*\+\s*var\(--space-1\)\)\s*\*\s*2\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*calc\(var\(--eg-gauge-stroke\)\s*\*\s*1\.5\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*calc\(var\(--eg-gauge-stroke\)\s*\*\s*3\)/);
  assert.match(css, /--eg-gauge-group-center-inset:\s*calc\(var\(--eg-gauge-stroke\)\s*\*\s*2\.5\)/);
  assert.match(css, /--eg-gauge-group-center-inset:\s*calc\(var\(--eg-gauge-stroke\)\s*\*\s*4\)/);
  for (const selector of ['.eg-gauge-arc', '.eg-gauge-center', '.inline-flex', '.gap-2', '.text-label-default']) {
    assert.ok(css.includes(selector), 'Missing Gauge selector ' + selector);
  }
  assert.match(css, /conic-gradient\(var\(--eg-gauge-fill\) calc\(var\(--eg-gauge-value\) \* 1%\)/);
  assert.match(css, /mask:\s*radial-gradient\(/);
  assert.match(css, /\.eg-gauge-center\s*\{[^}]*inset:\s*30%/);
  for (const size of ['space-4', 'space-10', 'space-14', 'space-20', 'eg-gauge-size']) {
    for (const [prefix, property] of [
      ['w', 'width'],
      ['h', 'height']
    ]) {
      assert.ok(
        css.includes('.' + prefix + '-\\[var\\(--' + size + '\\)\\]'),
        'Missing static Gauge dimension ' + size
      );
      assert.ok(css.includes(property + ': var(--' + size + ')'), 'Missing Gauge geometry binding ' + size);
    }
  }
  for (const stroke of ['3px', '4px', '6px']) {
    assert.ok(css.includes('--eg-gauge-stroke: ' + stroke), 'Missing preset stroke ' + stroke);
  }
  assert.match(css, /--eg-gauge-stroke:\s*calc\(var\(--eg-gauge-size\)\s*\/\s*14\)/);
  assert.match(css, /--eg-gauge-track:\s*color-mix\(in oklab,\s*var\(--color-fg-default\)\s*10%,\s*transparent\)/);
  assert.doesNotMatch(css, /--alpha\s*\(/);
  for (const [state, token] of [
    ['warning', 'status-warning'],
    ['critical', 'status-danger'],
    ['muted', 'fg-muted']
  ]) {
    assert.ok(
      css.includes('data-state=' + state) || css.includes('data-state="' + state + '"'),
      'Missing state ' + state
    );
    assert.ok(css.includes('--eg-gauge-fill: var(--color-' + token + ')'), 'Missing state token ' + token);
  }
  for (const selector of [
    '.bg-transparent',
    '.bg-none',
    String.raw`.\[box-shadow\:none\]`,
    String.raw`.rounded-\[var\(--radius-full\)\]`,
    '.border-0',
    '.p-0'
  ]) {
    assert.ok(css.includes(selector), 'Missing native transparent-frame utility ' + selector);
  }
  assert.match(css, /\.bg-transparent\s*\{[^}]*background-color:\s*(?:transparent|#0000(?:0000)?)\s*;/);
  assert.match(css, /\.bg-none\s*\{[^}]*background-image:\s*none\s*;/);
  assert.match(css, /\.\\\[box-shadow\\:none\\\]\s*\{[^}]*box-shadow:\s*none\s*;/);
  assert.match(css, /@layer components\s*\{/);
  assert.match(css, /@layer utilities\s*\{/);
  for (const token of ['space-2', 'font-sans', 'text-label-default', 'color-fg-brand-default', 'radius-full']) {
    assert.ok(css.includes('var(--' + token), 'Gauge must consume token ' + token);
  }
}

// Reused inside the installed fixture, against shipped CSS and both consumer build paths.
function assertDividerCSS(css, modules) {
  // eg-divider is a stable public marker, not a utility: CSS carries the orientation
  // recipes, and the JavaScript reachable from the package root carries the marker.
  assert.doesNotMatch(css, /\.eg-divider\s*[,{]/, 'Divider marker must not become a CSS rule');
  assert.ok(
    modules.some(({ source }) => source.includes('eg-divider')),
    'Divider JS must carry the stable marker'
  );
  assert.ok(css.includes(String.raw`min-w-0`), 'Missing Divider base guard utility');
  // The horizontal rule fades physically to the right from the brand border token to a 0% stop.
  assert.ok(css.includes(String.raw`bg-linear-to-r`), 'Missing Divider gradient direction');
  assert.match(css, /--tw-gradient-position:\s*to\s+right/, 'Divider fade must be physical to the right');
  assert.match(
    css,
    /--tw-gradient-from:\s*var\(--color-border-brand(?:,\s*[^)]+)?\)/,
    'Divider fade must start at the brand border token'
  );
  assert.match(
    css,
    /--tw-gradient-to:\s*color-mix\([^;]*--color-border-brand[^;]*0%[^;]*transparent\)/,
    'Divider fade must end at a 0% brand stop'
  );
  // Tailwind escapes the data-orientation variant selector; locate the utility
  // class prefix first, then bind the rule body to its attribute selector.
  const rule = (orientation, property, value) => {
    const escaped = `.data-\\[orientation\\=${orientation}\\]\\:`;
    const literal = escaped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const ruleBody = new RegExp(
      literal + '[^\\n]*\\[data-orientation="' + orientation + '"\\]\\s*\\{[^}]*' + property + ':\\s*' + value + '\\s*;'
    );
    // Consumer builds interleave imported layers; test every utility-prefix occurrence.
    let from = 0;
    while (true) {
      const start = css.indexOf(escaped, from);
      if (start === -1) {
        return false;
      }
      if (ruleBody.test(css.slice(start, start + 4000))) {
        return true;
      }
      from = start + escaped.length;
    }
  };
  assert.match(
    css,
    /--tw-gradient-from:\s*var\(--color-border-brand(?:,\s*[^)]+)?\)/,
    'Divider fade must start at the brand border token'
  );
  assert.match(
    css,
    /--tw-gradient-to:\s*color-mix\([^;]*--color-border-brand[^;]*0%[^;]*transparent\)/,
    'Divider fade must end at a 0% brand stop'
  );
  assert.match(css, /--tw-gradient-position:\s*to\s+right/, 'Divider fade must be physical to the right');
  assert.ok(css.includes(String.raw`h-\[var\(--border-width\)\]`), 'Missing horizontal hairline height class');
  assert.ok(css.includes(String.raw`w-\[var\(--border-width\)\]`), 'Missing vertical hairline width class');
  assert.ok(
    rule('horizontal', 'height', 'var\\(--border-width\\)'),
    'Horizontal rule must bind the border-width token'
  );
  assert.ok(rule('vertical', 'width', 'var\\(--border-width\\)'), 'Vertical rule must bind the border-width token');
  assert.ok(rule('horizontal', 'min-width', 'var\\(--space-6\\)'), 'Horizontal rule must keep the space-6 minimum');
  assert.ok(
    rule('vertical', 'min-width', '(?:var\\(--space-0\\)|0px?|0)'),
    'Vertical rule must keep the space-0 minimum'
  );
  assert.ok(rule('horizontal', 'flex', '(?:1\\s+1\\s+auto|auto)'), 'Horizontal rule must flex to available length');
  assert.ok(rule('vertical', 'flex', '(?:none|0\\s+0\\s+auto)'), 'Vertical rule must not flex');
  assert.ok(rule('vertical', 'align-self', 'center'), 'Vertical rule must center on the cross axis');
  assert.ok(
    rule('vertical', 'height', 'calc\\(var\\(--space-1\\)\\s*\\*\\s*4\\.5\\)'),
    'Vertical rule height must derive from space-1'
  );
  assert.ok(
    rule('vertical', 'background-color', 'var\\(--color-border-brand(?:,\\s*var\\(--[a-z0-9-]+\\)\\)?)'),
    'Vertical rule must paint solid brand'
  );
}

function assertLabelCSS(css) {
  for (const selector of ['.text-label-default', '.text-fg-secondary', '.font-sans']) {
    assert.ok(css.includes(selector), 'Missing Label selector ' + selector);
  }
  assert.ok(/var\(--text-label-default--font-weight(?:,\s*600)?\)/.test(css), 'Missing Label base recipe weight token');
  assert.ok(/var\(--text-label-default--line-height(?:,\s*1\.2)?\)/.test(css), 'Missing Label line height token');
  assert.ok(
    css.includes('.font-\\[var\\(--text-body-default--font-weight\\)\\]'),
    'Missing Label choice weight utility'
  );
  assert.match(css, /font-weight:\s*var\(--text-body-default--font-weight\)/, 'Missing Label choice weight binding');
}

function assertAppIconCSS(css) {
  for (const selector of [
    '.inline-grid',
    '.overflow-hidden',
    '.rounded-md',
    '.p-0',
    '.size-8',
    '.size-10',
    '.size-12',
    '.size-full',
    '.font-sans',
    '.text-label-default',
    '.text-body-default',
    '.object-contain',
    '.object-center'
  ]) {
    assert.ok(css.includes(selector), 'Missing AppIcon utility ' + selector);
  }
  assert.match(css, /object-fit:\s*contain/);
  assert.match(css, /object-position:\s*center/);
  assert.match(css, /var\(--radius-md\)/);
  assert.doesNotMatch(css, /\.eg-app-icon\s*[,{]/);
}

// Avatar's additive utilities must work without changing prior component guards.
function assertAvatarCSS(css) {
  for (const selector of [
    '.inline-grid',
    '.bg-linear-135',
    '.from-bg-deep',
    '.to-primitive-red-neon',
    '.object-cover',
    String.raw`.size-2\.75`,
    String.raw`.size-3\.25`,
    String.raw`.size-5\.5`,
    String.raw`.size-7\.5`
  ]) {
    assert.ok(css.includes(selector), 'Missing Avatar utility ' + selector);
  }
  assert.match(css, /--tw-gradient-position:\s*135deg/);
  assert.match(css, /--tw-gradient-from:\s*var\(--color-bg-deep[,)]/);
  assert.match(css, /--tw-gradient-to:\s*var\(--color-primitive-red-neon[,)]/);
  // The removed badge was the only consumer of this ring utility; it must leave every shipped CSS.
  assert.doesNotMatch(css, /--tw-ring-color:\s*var\(--eg-avatar-ring/);
  assert.match(css, /opacity-60\[data-state="paused"\]\s*\{\s*opacity:\s*60%/);
  assert.match(css, /grayscale\[data-state="paused"\]\s*\{\s*--tw-grayscale:\s*grayscale\(100%\)/);
  assert.match(css, /object-fit:\s*cover/);
}

// Icon's static utilities must work in shipped CSS and both consumer build paths.
function assertIconButtonCSS(css) {
  for (const selector of [
    '.inline-grid',
    '.place-items-center',
    '.size-8',
    '.size-10',
    '.size-12',
    '.border-solid',
    '.p-0',
    '.transition-colors'
  ]) {
    assert.ok(css.includes(selector), 'Missing IconButton selector ' + selector);
  }
  const rule = (token) => {
    const selector = '.' + token.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
    const start = css.indexOf(selector);
    assert.ok(start >= 0, 'Missing IconButton selector ' + token);
    const end = css.indexOf('}', css.indexOf('{', start));
    assert.ok(end > start, 'Unclosed IconButton selector ' + token);
    return css.slice(start, end + 1);
  };
  const size = rule('after:size-14');
  assert.match(size, /:after/);
  assert.match(size, /width:\s*var\(--space-14\)/);
  assert.match(size, /height:\s*var\(--space-14\)/);
  for (const axis of ['left', 'top']) {
    assert.match(
      rule('after:' + axis + '-[calc(50%_-_var(--space-14)_/_2)]'),
      /calc\(50%\s*-\s*var\(--space-14\)\s*\/\s*2\)/
    );
  }
  assert.match(rule('[&:not([data-disabled]):active]:bg-surface-3'), /background-color:\s*var\(--color-surface-3/);
  assert.match(rule('[&:not([data-disabled]):active:not(:focus-visible)]:shadow-btn-pressed'), /--tw-shadow:/);
  assert.match(rule('focus-visible:shadow-focus'), /--tw-shadow:/);
  assert.match(rule('motion-reduce:transition-none'), /transition-property:\s*none/);
  for (const reset of ['transform-none', 'translate-none', 'scale-100']) {
    assert.ok(rule(reset), 'IconButton must ship legacy reset ' + reset);
  }
  assert.match(css, /prefers-reduced-motion:\s*no-preference/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.ok(css.includes('data-disabled'), 'Disabled styles must follow the attribute');
}

function assertIconCSS(css) {
  for (const [selector, declarations] of [
    ['.inline-block', [/display:\s*inline-block\s*;/]],
    ['.shrink-0', [/flex-shrink:\s*0\s*;/]],
    ['.align-middle', [/vertical-align:\s*middle\s*;/]],
    ['.stroke-current', [/stroke:\s*currentcolor\s*;/i]],
    [String.raw`.stroke-\(length\:--icon-stroke\)`, [/stroke-width:\s*var\(--icon-stroke\)\s*;/]],
    ['.fill-none', [/fill:\s*none\s*;/]],
    ['.fill-current', [/fill:\s*currentcolor\s*;/i]],
    ['.size-4', [/width:\s*var\(--space-4\)\s*;/, /height:\s*var\(--space-4\)\s*;/]],
    [String.raw`.size-\(--icon-size\)`, [/width:\s*var\(--icon-size\)\s*;/, /height:\s*var\(--icon-size\)\s*;/]],
    ['.size-7', [/width:\s*var\(--space-7\)\s*;/, /height:\s*var\(--space-7\)\s*;/]]
  ]) {
    // #766: the shipped stylesheet is whitespace-compacted, so accept `selector{` and `selector {`.
    const opener = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{');
    const blocks = css
      .split(opener)
      .slice(1)
      .map((rest) => rest.slice(0, rest.indexOf('}')));
    assert.ok(blocks.length > 0, 'Missing Icon utility ' + selector);
    for (const declaration of declarations) {
      assert.ok(
        blocks.some((block) => declaration.test(block)),
        selector + ' must ship ' + declaration
      );
    }
  }
}

// Skeleton ships token-backed silhouette utilities plus the approved pulse animation: no dynamic geometry.
function assertSkeletonCSS(css) {
  for (const dimension of ['h-3', 'h-4', 'h-5', 'h-12', 'h-20', 'h-24', 'size-8', 'size-12', 'size-16']) {
    assert.ok(css.includes('.' + dimension), 'Missing Skeleton geometry utility ' + dimension);
  }
  for (const radius of ['rounded-sm', 'rounded-md', 'rounded-full']) {
    assert.ok(css.includes('.' + radius), 'Missing Skeleton radius utility ' + radius);
  }
  for (const base of ['.block', '.box-border', '.shrink-0', '.w-full', '.bg-border-default', '.border-0', '.p-0']) {
    assert.ok(css.includes(base), 'Missing Skeleton base utility ' + base);
  }
  assert.ok(
    css.includes('background-color: var(--color-border-default, var(--color-primitive-graphite-800))'),
    'Skeleton surface must consume the border token with its exact packed fallback'
  );
  // The v0.2 pulse consumes the canonical --animate-pulse token and stops under reduced motion.
  assert.match(
    css,
    /\.animate-pulse\s*\{[^}]*animation:\s*var\(--animate-pulse[,)]/,
    'Missing the pulse utility bound to the canonical --animate-pulse token'
  );
  assert.ok(css.includes('motion-reduce\\:animate-none'), 'Missing the reduced-motion static override utility');
  // The eg-skeleton marker itself never carries an animation rule; the utility class does.
  assert.doesNotMatch(css, /\.eg-skeleton[^{]*\{[^}]*(?:animation|transition):/, 'Skeleton marker must stay static');
}

// All Slider parts ship token-backed utilities, with no extra stylesheet or app Tailwind requirement.
function assertSliderCSS(css) {
  for (const utility of [
    '.touch-none',
    '.select-none',
    '.h-6',
    '.h-1',
    '.grow',
    '.size-4',
    '.bg-control-well',
    '.bg-state-selected',
    '.bg-fg-default',
    '.transition-shadow',
    String.raw`.pointer-coarse\:h-14`,
    String.raw`.data-\[disabled\]\:opacity-45`,
    String.raw`.focus-visible\:shadow-\[var\(--shadow-focus\)\]`,
    // #219 option A closed additions: invalid border width and tinted thumb fill.
    String.raw`.aria-invalid\:border-status-danger`,
    String.raw`.aria-invalid\:border-\(length\:--border-width-invalid\)`,
    String.raw`.aria-invalid\:bg-status-danger-bg`,
    String.raw`.shadow-\[var\(--shadow-well\)\]`,
    String.raw`.shadow-\[var\(--shadow-elev-1\)\]`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(utility), 'Missing Slider utility ' + utility);
  }
  assert.match(css, /@media\s*\(pointer:\s*coarse\)/, 'Slider touch target needs a coarse-pointer query');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/, 'Slider respects reduced motion');
  assert.doesNotMatch(css, /\.eg-slider[^{]*\{/, 'Slider marker must not introduce an appearance rule');
}

// StatusDot ships ring/glow geometry, token fills and its motion-safe pulse with top-level keyframes.
function assertStatusDotCSS(css) {
  for (const utility of [
    '.inline-block',
    '.rounded-full',
    '.size-2',
    '.size-2\\.5',
    '.ring-2',
    '.ring-bg-surface',
    '.shadow-glow-hot',
    '.bg-status-success',
    '.bg-status-info',
    '.bg-status-warning',
    '.bg-status-danger',
    '.bg-primitive-neutral-600',
    '.bg-fg-brand-default',
    '.bg-primitive-white'
  ]) {
    assert.ok(css.includes(utility), 'Missing StatusDot utility ' + utility);
  }
  assert.match(
    css,
    /\.ring-bg-surface\s*\{[^}]*--tw-ring-color:\s*var\(--color-bg-surface[,)]/,
    'Ring must use the surface token'
  );
  assert.match(
    css,
    /prefers-reduced-motion:\s*no-preference\)\s*\{\s*\.motion-safe\\:animate-\\\[eg-status-dot-pulse_2\\\.4s_var\\\(--ease-out\\\)_infinite\\\]\s*\{\s*animation:\s*eg-status-dot-pulse 2\.4s var\(--ease-out\) infinite/,
    'The pulse must only run without a reduced-motion preference'
  );
  assert.match(
    css,
    /@keyframes eg-status-dot-pulse\s*\{[^@]*scale\(0?\.72\)[^@]*opacity:\s*(?:75%|0?\.75)/,
    'StatusDot pulse keyframes must ship'
  );
}

// Kbd ships its flat token utilities and the hairline border-style initial value; no Kbd stylesheet.
function assertKbdCSS(css) {
  for (const utility of [
    '.inline-block',
    '.whitespace-nowrap',
    '.rounded-sm',
    '.border-border-subtle',
    '.font-sans',
    '.text-label-default',
    '.text-fg-secondary'
  ]) {
    assert.ok(css.includes(utility), 'Missing Kbd utility ' + utility);
  }
  assert.match(css, /\.border\s*\{[^}]*border-width:\s*1px/, 'Kbd hairline must ship');
  assert.match(
    css,
    /\.px-1\\\.5\s*\{[^}]*padding-inline:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*1\.5\)/,
    'Kbd inline padding'
  );
  assert.match(
    css,
    /\.py-0\\\.5\s*\{[^}]*padding-block:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*0\.5\)/,
    'Kbd block padding'
  );
  assert.match(css, /--tw-border-style:\s*solid/, 'The hairline border style must resolve without Tailwind');
}

function assertCompactSwitch(control) {
  assert.equal(control.getAttribute('role'), 'switch');
  assert.equal(control.getAttribute('aria-label'), 'Compact alerts');
  assert.equal(control.getAttribute('size'), null);
  assert.equal(control.value, 'enabled');
  assert.ok(['w-7', 'h-4'].every((name) => control.classList.contains(name)));
  assert.ok(control.firstElementChild.classList.contains('size-2.5'));
}

// Switch ships its well/checked/thumb token utilities and Tailwind's translate initial values; no Switch stylesheet.
function assertSwitchCSS(css) {
  for (const utility of [
    '.box-border',
    '.border-control-boundary',
    '.bg-control-well',
    '.bg-fg-secondary',
    '.rounded-full',
    '.shadow-\\[var\\(--shadow-well\\)\\]',
    '.data-\\[state\\=checked\\]\\:border-state-selected',
    '.data-\\[state\\=checked\\]\\:bg-\\[image\\:var\\(--gradient-state-selected\\)\\]',
    '.data-\\[state\\=checked\\]\\:shadow-\\[var\\(--shadow-state-selected\\)\\]',
    '.data-\\[state\\=checked\\]\\:bg-on-selected',
    '.data-\\[state\\=checked\\]\\:focus-visible\\:shadow-\\[var\\(--shadow-focus\\)\\]',
    // #219 option A closed additions: invalid border width and tinted well (unchecked only).
    '.aria-invalid\\:data-\\[state\\=unchecked\\]\\:border-\\(length\\:--border-width-invalid\\)',
    '.aria-invalid\\:data-\\[state\\=unchecked\\]\\:bg-status-danger-bg',
    '.disabled\\:opacity-45',
    '.motion-reduce\\:transition-none'
  ]) {
    assert.ok(css.includes(utility), 'Missing Switch utility ' + utility);
  }
  assert.match(css, /\.w-9\s*\{[^}]*width:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*9\)/, 'Switch track width');
  assert.match(
    css,
    /\.size-3\\\.5\s*\{[^}]*width:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*3\.5\)/,
    'Switch thumb size'
  );
  assert.match(
    css,
    /\.data-\\\[state\\=checked\\\]\\:translate-x-4\[data-state="checked"\]\s*\{[^}]*translate:\s*var\(--tw-translate-x\)/,
    'Switch thumb travel'
  );
  assert.match(
    css,
    /transition-property:\s*translate,\s*background-color/,
    'The thumb animates the translate property'
  );
  assert.match(css, /--tw-translate-y:\s*0/, 'The translate pair must resolve without Tailwind');
  for (const token of 'w-7 h-4 size-2.5 w-9 h-5 size-3.5 w-11 h-6 size-4.5'.split(' ')) {
    assert.match(css, cssRuleOpening(`.${token.replace('.', '\\.')}`), `Missing Switch geometry ${token}`);
  }
  const checked = String.raw`\[data-state="checked"\]\s*\{[^}]*--tw-translate-x:\s*`;
  const state = String.raw`data-\\\[state\\=checked\\\]\\:`;
  for (const travel of [3, 4, 5]) {
    const ltr = String.raw`\.${state}translate-x-${travel}${checked}`;
    const rtl = String.raw`\.rtl\\:${state}-translate-x-${travel}:where\([^{}]+\)${checked}`;
    const space = String.raw`var\(--space-${travel}\)`;
    assert.match(css, new RegExp(ltr + space));
    assert.match(css, new RegExp(String.raw`${rtl}calc\(${space}\s*\*\s*-1\)`));
  }
  assert.doesNotMatch(css, /\.eg-switch[^{]*\{/, 'Switch has no stylesheet: its marker carries no rule');
}

// Tooltip ships the Material overlay recipe, its fallbacks and the enter fade as utilities; no Tooltip stylesheet.
function assertTooltipCSS(css) {
  for (const utility of [
    '.bg-surface-overlay',
    '.backdrop-saturate-150',
    '.border-border-hairline-strong',
    '.text-fg-default',
    '.transition-opacity',
    '.starting\\:opacity-0',
    '.motion-reduce\\:transition-none'
  ]) {
    assert.ok(css.includes(utility), 'Missing Tooltip utility ' + utility);
  }
  assert.match(
    css,
    /backdrop-blur-\\\[var\\\(--blur-overlay\\\)\\\]\s*\{[^}]*blur\(var\(--blur-overlay\)\)/,
    'Tooltip blur'
  );
  assert.match(css, /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-elev-3\)/, 'Tooltip two-layer shadow');
  assert.match(css, /max-width:\s*var\(--radix-tooltip-content-available-width\)/, 'Tooltip width follows Radix');
  assert.match(css, /transition-duration:\s*var\(--duration-fast\)/, 'Tooltip fade duration token');
  assert.match(css, /@starting-style\s*\{\s*\.starting\\:opacity-0\s*\{\s*opacity:\s*0%?/, 'Tooltip enter fade');
  assert.match(
    css,
    /prefers-reduced-transparency\\:reduce\\\)\\\]\\:bg-surface-2\s*\{[^}]*background-color:\s*var\(--color-surface-2/,
    'Tooltip solid fallback'
  );
  assert.doesNotMatch(css, /\.eg-tooltip[^{]*\{/, 'Tooltip marker must not become a shipped CSS rule');
}

// ProgressBar ships token tracks/fills, the static scale utility and token motion; no ProgressBar stylesheet.
function assertProgressBarCSS(css) {
  for (const utility of [
    '.bg-border-subtle',
    '.bg-surface-0',
    '.shadow-well',
    '.bg-bg-glass',
    '.inset-x-0',
    '.bottom-0',
    '.pointer-events-none',
    '.bg-fg-brand-default',
    '.bg-fg-muted',
    '.shadow-edge-strong',
    '.origin-left',
    '.transition-transform',
    'motion-reduce\\:transition-none'
  ]) {
    assert.ok(css.includes(utility), 'Missing ProgressBar utility ' + utility);
  }
  assert.match(
    css,
    /\.h-0\\\.5\s*\{[^}]*height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*0\.5\)/,
    'sm hairline height'
  );
  assert.match(css, /\.h-2\\\.5\s*\{[^}]*height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*2\.5\)/, 'lg goal height');
  assert.match(
    css,
    /\.bg-\\\[image\\:var\\\(--gradient-progress\\\)\\\]\s*\{[^}]*background-image:\s*var\(--gradient-progress\)/,
    'lg gradient fill'
  );
  assert.match(
    css,
    /\.bg-\\\[color\\:var\\\(--eg-progress-fill\\\)\\\]\s*\{[^}]*background-color:\s*var\(--eg-progress-fill\)/,
    'The packed custom fill must read the validated color'
  );
  const forced = [...css.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)]
    .map(([, rules]) => rules)
    .join('\n');
  assert.match(forced, /\.forced-colors\\:bg-\\\[color\\:CanvasText\\\]\s*\{[^}]*background-color:\s*CanvasText\s*;/i);
  assert.match(forced, /\.forced-colors\\:forced-color-adjust-none\s*\{[^}]*forced-color-adjust:\s*none/);
  assert.match(forced, /\.forced-colors\\:shadow-none\s*\{[^}]*--tw-shadow:\s*0 0 #0000/);
  assert.match(
    css,
    /\.scale-x-\\\[var\\\(--eg-progress-value\\\)\\\]\s*\{[^}]*--tw-scale-x:\s*var\(--eg-progress-value\)[^}]*scale:\s*var\(--tw-scale-x\)\s+var\(--tw-scale-y\)/,
    'The fill scale must read --eg-progress-value'
  );
  assert.match(css, /--tw-scale-y:\s*1/, 'The y scale must resolve without Tailwind');
  assert.match(
    css,
    /\.duration-\\\[var\\\(--duration-base\\\)\\\]\s*\{[^}]*transition-duration:\s*var\(--duration-base\)/
  );
  assert.match(css, /\.ease-\\\[var\\\(--ease-out\\\)\\\]\s*\{[^}]*transition-timing-function:\s*var\(--ease-out\)/);
  assert.doesNotMatch(
    css,
    /\.eg-progress-fill[^{]*\{/,
    'ProgressBar has no stylesheet: its fill marker carries no rule'
  );
}
// Textarea ships its well, sheet and state utilities from the token theme; no Textarea stylesheet.
function assertTextareaCSS(css) {
  for (const utility of [
    '.resize-y',
    '.box-border',
    '.rounded-md',
    '.bg-surface-0',
    '.bg-surface-1',
    '.bg-primitive-neutral-950',
    '.border-border-control',
    '.border-border-hairline',
    '.font-mono',
    '.text-code',
    '.text-body-default',
    '.text-fg-default'
  ]) {
    assert.ok(css.includes(utility), 'Missing Textarea utility ' + utility);
  }
  assert.match(
    css,
    /\.min-h-30\s*\{[^}]*min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*30\)/,
    'Textarea well minimum'
  );
  assert.match(
    css,
    /\.min-h-70\s*\{[^}]*min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*70\)/,
    'Textarea prose minimum'
  );
  assert.match(
    css,
    /\.shadow-\\\[var\\\(--shadow-well\\\)\\\]\s*\{[^}]*--tw-shadow:\s*var\(--shadow-well\)/,
    'Textarea well shadow'
  );
  assert.match(
    css,
    /\.bg-\\\[image\\:var\\\(--gradient-sheen\\\)\\\]\s*\{[^}]*background-image:\s*var\(--gradient-sheen\)/,
    'Prose sheen'
  );
  assert.match(
    css,
    /\.aria-invalid\\:border-status-danger\[aria-invalid="true"\]\s*\{[^}]*border-color:\s*var\(--color-status-danger/,
    'Invalid border'
  );
  // #219 option A closed additions: invalid border width and tinted well.
  assert.match(
    css,
    /\.aria-invalid\\:border-\\\(length\\:--border-width-invalid\\\)\[aria-invalid="true"\]\s*\{[^}]*border-width:\s*var\(--border-width-invalid\)/,
    'Invalid border width'
  );
  assert.match(
    css,
    /\.aria-invalid\\:bg-status-danger-bg\[aria-invalid="true"\]\s*\{[^}]*background-color:\s*var\(--color-status-danger-bg/,
    'Invalid tinted well'
  );
  assert.match(css, /\.disabled\\:opacity-45:disabled\s*\{[^}]*opacity:\s*45%/, 'Disabled opacity');
  assert.ok(css.includes('.motion-reduce\\:transition-none'), 'Reduced motion removes the transition');
  assert.doesNotMatch(css, /\.eg-textarea[^{]*\{/, 'Textarea marker must not become a shipped CSS rule');
}

// Input ships its Material well, state variants and presets as token utilities; no Input stylesheet.
function assertInputCSS(css) {
  for (const utility of [
    '.border-control-boundary',
    '.bg-control-well',
    '.bg-primitive-neutral-950',
    '.font-mono',
    '.text-code',
    '.text-body-default',
    '.placeholder\\:text-fg-muted',
    '.hover\\:border-fg-muted',
    '.aria-invalid\\:border-status-danger',
    // #219 option A closed additions: invalid border width and tinted well.
    '.aria-invalid\\:border-\\(length\\:--border-width-invalid\\)',
    '.aria-invalid\\:bg-status-danger-bg',
    '.read-only\\:hover\\:border-border-control',
    '.disabled\\:cursor-not-allowed',
    '.motion-reduce\\:transition-none'
  ]) {
    assert.ok(css.includes(utility), 'Missing Input utility ' + utility);
  }
  assert.match(css, /--tw-shadow:\s*var\(--shadow-well\),\s*var\(--shadow-focus\)/, 'Input focus ring must ship');
  assert.match(
    css,
    /\.min-h-11\s*\{[^}]*min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*11\)/,
    'Input md height'
  );
  assert.match(
    css,
    /\.min-h-9\s*\{[^}]*min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*9\)/,
    'Input sm height'
  );
  assert.match(
    css,
    /\.pl-9\s*\{[^}]*padding-left:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*9\)/,
    'Input icon offset'
  );
  assert.match(css, /\.pr-9\s*\{[^}]*padding-right:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*9\)/);
  assert.match(css, /\.right-3\s*\{[^}]*right:\s*var\(--space-3\)/);
  assert.match(css, /:has\(:is\(:disabled\)\)\s*\{[^}]*opacity:\s*45%/, 'Input disabled dimming');
  assert.match(css, /transition-duration:\s*var\(--duration-fast\)/, 'Input transition duration token');
  assert.doesNotMatch(css, /\.eg-input[^{]*\{/, 'Input has no stylesheet: its marker carries no rule');
}

// Countdown ships its owner-approved digit and spacing recipes as token utilities; no stylesheet.
function assertCountdownCSS(css) {
  for (const selector of [
    '.text-countdown-md',
    '.text-countdown-sm',
    '.gap-x-countdown-column',
    '.min-w-countdown-unit',
    '.gap-x-3',
    '.ms-auto',
    '.text-end',
    '.wrap-anywhere',
    '.tabular-nums',
    '.not-italic',
    '.text-inherit',
    String.raw`.mt-2\.5`
  ]) {
    assert.ok(css.includes(selector), 'Missing Countdown utility ' + selector);
  }
  assert.match(css, /font-size:\s*var\(--text-countdown-md[,)]/);
  assert.match(css, /font-size:\s*var\(--text-countdown-sm[,)]/);
  assert.match(css, /column-gap:\s*var\(--spacing-countdown-column[,)]/);
  assert.match(css, /min-width:\s*var\(--spacing-countdown-unit[,)]/);
}

function assertToastCSS(css) {
  for (const selector of [
    String.raw`.shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-elev-3\)\]`,
    String.raw`.w-\[min\(calc\(100vw-2\*var\(--space-6\)\)\,calc\(var\(--space-24\)\*4\)\)\]`,
    String.raw`.data-\[swipe\=move\]\:translate-x-\[var\(--radix-toast-swipe-move-x\)\]`,
    String.raw`.motion-reduce\:data-\[swipe\=cancel\]\:transition-none`,
    String.raw`.starting\:opacity-0`
  ]) {
    assert.ok(css.includes(selector), `Missing Toast utility ${selector}`);
  }
  assert.match(css, /@starting-style/);
}

function assertPageHeaderCSS(css) {
  for (const selector of [
    String.raw`.basis-\[calc\(var\(--space-24\)\*3\)\]`,
    '.gap-x-6',
    '.gap-y-4',
    '.text-heading-small',
    '.text-label-eyebrow',
    '.text-body-default',
    '.text-fg-secondary',
    '.items-start',
    '.gap-3',
    '.flex-none',
    '.flex-1',
    '.wrap-anywhere'
  ]) {
    assert.ok(css.includes(selector), 'Missing PageHeader utility ' + selector);
  }
  assert.match(css, /flex-basis:\s*calc\(var\(--space-24\)\s*\*\s*3\)/);
  assert.match(css, /font-size:\s*var\(--text-heading-small[,)]/);
  assert.match(css, /font-size:\s*var\(--text-label-eyebrow[,)]/);
  assert.match(css, /font-size:\s*var\(--text-body-default[,)]/);
  assert.match(css, /color:\s*var\(--color-fg-secondary[,)]/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(css, /\.eg-page-header\s*[,{]/);
}

// Field's layout and attribute-driven state utilities must ship without a consumer Tailwind compiler.
function assertFieldCSS(css) {
  for (const selector of [
    String.raw`.grid-cols-\[auto_1fr\]`,
    String.raw`.group-has-\[\:is\(\:disabled\,\[data-disabled\]\)\:not\(\[data-field-aside\]_\*\)\]\:opacity-45`,
    String.raw`.data-\[state\=over\]\:text-status-danger`,
    String.raw`.pointer-coarse\:min-h-14`
  ]) {
    assert.ok(css.includes(selector), 'Missing Field utility ' + selector);
  }
  assert.match(css, /grid-template-columns:\s*auto 1fr/);
  assert.match(css, /font-weight:\s*var\(--text-body-muted--font-weight[,)]/);
  assert.match(css, /@media\s*\(pointer:\s*coarse\)/);
}

// Timeline ships static CVA geometry and states without a consumer Tailwind compiler.
function assertTimelineCSS(css) {
  for (const multiplier of [2, 3, 4]) {
    assert.match(css, new RegExp(String.raw`max-height:\s*calc\(var\(--space-24\)\s*\*\s*${multiplier}\)`));
  }
  assert.match(css, /outline-color:\s*var\(--color-focus-ring[,)]/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.ok(css.includes(String.raw`.data-\[state\=highlighted\]\:bg-bg-brand-subtle`));
  assert.ok(css.includes(String.raw`.not-data-\[state\=highlighted\]\:data-\[kind\=command\]\:bg-fg-default\/3`));
}

// SocialLinks adds only static list resets/typography; atoms and layouts retain their recipes.
function assertSocialLinksCSS(css) {
  for (const selector of [
    '.list-none',
    '.shrink-0',
    '.text-label-eyebrow',
    '.font-display',
    '.text-fg-secondary',
    '.flex-wrap'
  ]) {
    assert.ok(css.includes(selector), 'Missing SocialLinks utility ' + selector);
  }
  assert.match(css, /font-size:\s*var\(--text-label-eyebrow[,)]/);
  assert.match(css, /letter-spacing:\s*(?:var\(--tw-tracking,\s*)?var\(--text-label-eyebrow--letter-spacing[,)]/);
  for (const gap of [1, 2, 3, 4]) {
    assert.ok(css.includes('.gap-' + gap));
    assert.ok(css.includes('var(--space-' + gap + ')'));
  }
}

// SectionHeader ships only local arrangement; Heading, Text and Divider own their recipes.
function assertSectionHeaderCSS(css) {
  for (const name of [
    'grid-cols-[minmax(0,auto)_minmax(0,1fr)]',
    'section-header-split:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]',
    'section-header-split:justify-self-end',
    'data-[orientation=horizontal]:min-w-0',
    'max-w-[var(--bp-sm)]',
    'gap-y-6',
    'gap-x-12',
    'col-span-full',
    'text-body-muted'
  ]) {
    assert.ok(css.includes('.' + name.replace(/[^\w-]/g, '\\$&')), 'Missing SectionHeader utility ' + name);
  }
  assert.match(css, /@media\s*\(width >= 860px\)/);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*0\.8fr\)/);
  assert.match(css, /font-size:\s*var\(--text-body-muted[,)]/);
  assert.match(css, /max-width:\s*var\(--bp-sm\)/);
}

// Menu owns geometry and entry treatments, while the shared Surface recipe supplies Material.
function assertFieldMessageCSS(css) {
  for (const name of ['fg-muted', 'status-info', 'status-warning', 'status-success', 'status-danger']) {
    assert.ok(css.includes('.text-' + name), 'Missing FieldMessage text utility ' + name);
    assert.ok(css.includes('--color-' + name), 'Missing FieldMessage token ' + name);
  }
  assert.ok(css.includes('.items-start'));
  assert.ok(css.includes('.gap-1\\.5'));
  assert.ok(css.includes('var(--text-body-muted--font-weight)'));
}

function assertMenuCSS(css) {
  for (const selector of [
    String.raw`.min-w-57\.5`,
    String.raw`.min-w-62\.5`,
    String.raw`.aria-expanded\:bg-surface-2`,
    String.raw`.aria-expanded\:border-border-brand`,
    String.raw`.motion-safe\:group-aria-expanded\:rotate-180`,
    String.raw`.py-2\.25`,
    String.raw`.max-h-\[var\(--radix-dropdown-menu-content-available-height\)\]`,
    String.raw`.data-highlighted\:bg-status-danger\/10`,
    String.raw`.group-data-highlighted\:text-fg-brand-default`,
    String.raw`.focus-visible\:inset-ring-focus-ring-inverse`,
    String.raw`.starting\:opacity-0`,
    String.raw`.motion-safe\:starting\:-translate-y-1\.5`,
    String.raw`.transition-\[opacity\,translate\]`
  ]) {
    assert.ok(css.includes(selector), 'Missing Menu utility ' + selector);
  }
  assert.match(css, /var\(--radix-dropdown-menu-content-available-height\)/);
  assert.match(css, /var\(--color-surface-overlay\)/);
  assert.match(css, /prefers-reduced-transparency:\s*reduce/);
  assert.match(css, /@starting-style/);
}

// Notice's molecule source must be scanned for native and Tailwind consumers alike.
function assertNoticeCSS(css) {
  for (const color of ['fg-secondary', 'status-info', 'status-success', 'status-warning', 'status-danger']) {
    for (const [prefix, opacity] of [
      ['border', 30],
      ['from', 11],
      ['to', 4]
    ]) {
      assert.ok(css.includes(`.${prefix}-${color}\\/${opacity}`), `Missing Notice ${prefix}-${color}/${opacity}`);
    }
  }
  assert.ok(css.includes('.bg-linear-to-b'));
  assert.ok(css.includes(String.raw`.basis-\[calc\(var\(--space-24\)\*2\.5\)\]`));
  assert.match(css, /flex-wrap:\s*wrap/);
  assert.match(css, /font-size:\s*var\(--text-body-default[,)]/);
  assert.match(css, /font-size:\s*var\(--text-label-default[,)]/);
}

// Static grouping utilities must ship even when the consumer has no Tailwind compiler.
function assertButtonGroupCSS(css) {
  for (const selector of [
    '.inline-flex',
    '.flex-wrap',
    '.flex-nowrap',
    '.items-stretch',
    '.gap-3',
    String.raw`.gap-0\.5`,
    String.raw`.\*\:not-first\:rounded-s-sm`,
    String.raw`.\*\:not-last\:rounded-e-sm`,
    String.raw`.\*\:focus-visible\:relative`,
    String.raw`.\*\:focus-visible\:z-raised`
  ]) {
    assert.ok(css.includes(selector), 'Missing ButtonGroup utility ' + selector);
  }
  assert.match(css, /border-start-start-radius:\s*var\(--radius-sm(?:,\s*3\.2px)?\)/);
  assert.match(css, /border-end-end-radius:\s*var\(--radius-sm(?:,\s*3\.2px)?\)/);
  assert.doesNotMatch(css, /\.eg-button-group\s*[,{]/);
}

// SearchTrigger utilities ship token geometry, coarse targets and native-state colors without preflight.
function assertSearchTriggerCSS(css) {
  for (const selector of [
    '.min-w-48',
    '.min-h-10',
    '.w-10',
    '.h-auto',
    '.ps-3',
    '.pe-2',
    '.ms-auto',
    String.raw`.pointer-coarse\:min-h-14`,
    String.raw`.pointer-coarse\:w-14`,
    String.raw`.transition-\[border-color\,color\]`,
    String.raw`.enabled\:hover\:border-border-brand`,
    String.raw`.enabled\:hover\:text-fg-secondary`,
    String.raw`.font-\[var\(--text-body-default--font-weight\)\]`,
    String.raw`.focus-visible\:shadow-focus`,
    String.raw`.disabled\:opacity-45`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(selector), 'Missing SearchTrigger utility ' + selector);
  }
  assert.match(css, /min-width:\s*calc\(var\(--space-1\)\s*\*\s*48\)/);
  assert.match(css, /min-height:\s*calc\(var\(--space-1\)\s*\*\s*11\)/);
  assert.match(css, /padding-inline-start:\s*var\(--space-3\)/);
  assert.match(css, /margin-inline-start:\s*auto/);
  assert.match(css, /transition-property:\s*border-color,\s*color/);
  assert.match(css, /@media\s*\(pointer:\s*coarse\)/);
  assert.match(css, /font-weight:\s*var\(--text-body-default--font-weight\)/);
}

// Tabs molecule utilities must reach both native and Tailwind consumers.
function assertTabsCSS(css) {
  for (const selector of [
    String.raw`.p-0\.75`,
    '.grid-flow-col',
    String.raw`.auto-cols-\[1fr\]`,
    '.self-stretch',
    '.wrap-anywhere',
    '.whitespace-normal',
    '.whitespace-nowrap',
    '.text-start',
    '.justify-start',
    '.justify-center',
    String.raw`.min-h-8\.5`,
    String.raw`.rounded-\[calc\(var\(--radius-md\)---spacing\(0\.75\)\)\]`,
    String.raw`.\[scrollbar-width\:none\]`,
    String.raw`.data-\[state\=active\]\:after\:bg-state-selected`,
    String.raw`.data-\[state\=active\]\:after\:shadow-\[var\(--shadow-state-indicator\)\]`,
    '.isolate',
    '.border-transparent',
    String.raw`.data-\[state\=active\]\:border-border-brand`,
    String.raw`.data-\[state\=active\]\:bg-state-selected-surface`,
    String.raw`.data-\[state\=active\]\:before\:content-\[\'\'\]`,
    String.raw`.data-\[state\=active\]\:before\:pointer-events-none`,
    String.raw`.data-\[state\=active\]\:before\:absolute`,
    String.raw`.data-\[state\=active\]\:before\:inset-0`,
    String.raw`.data-\[state\=active\]\:before\:-z-10`,
    String.raw`.data-\[state\=active\]\:before\:rounded-\[inherit\]`,
    String.raw`.data-\[state\=active\]\:before\:bg-border-brand`,
    String.raw`.data-\[state\=active\]\:focus-visible\:shadow-focus`,
    String.raw`.focus-visible\:inset-ring-focus-ring`,
    String.raw`.motion-reduce\:after\:transition-none`,
    String.raw`.bg-status-danger\/14`
  ]) {
    assert.ok(css.includes(selector), 'Missing Tabs utility ' + selector);
  }
  assert.match(css, /\.grid\s*\{[^}]*display:\s*grid/);
  assert.match(css, /\.w-full\s*\{[^}]*width:\s*100%/);
  assert.match(css, /\.py-1\s*\{[^}]*padding-block:/);
  assert.match(css, /padding:\s*calc\(var\(--space-1\)\s*\*\s*0\.75\)/);
  assert.match(css, /min-height:\s*calc\(var\(--space-1\)\s*\*\s*8\.5\)/);
  assert.match(css, /border-radius:\s*calc\(var\(--radius-md\)\s*-\s*[^;]+\)/);
  assert.match(css, /scrollbar-width:\s*none/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  for (const selector of [
    '.h-full',
    '.min-h-0',
    '.flex-1',
    '.shrink-0',
    '.overflow-y-auto',
    String.raw`.\[scrollbar-gutter\:stable\]`,
    String.raw`.focus-visible\:-outline-offset-2`
  ]) {
    assert.ok(css.includes(selector), 'Missing fill utility ' + selector);
  }
  assert.match(
    css,
    /\.has-\\\[\\>\\\[data-fill\\\]\\\]\\:\\\[scrollbar-gutter\\:auto\\\]:has\(\s*>\s*\[data-fill\]\s*\)\s*\{[^}]*scrollbar-gutter:\s*auto/,
    'Missing the Panel Body :has(> [data-fill]) gutter rule'
  );
}

// PullQuote quote recipes, logical filet and measure ship without preflight or a stylesheet.
function assertPullQuoteCSS(css) {
  for (const selector of [
    '.text-quote-pull',
    '.text-quote-display',
    '.max-w-quote-pull',
    '.border-fg-brand-default',
    '.text-fg-brand-raised',
    '.uppercase',
    String.raw`.border-s-\[length\:calc\(var\(--border-width\)\*2\)\]`,
    String.raw`.ps-4\.5`,
    String.raw`.py-0\.5`,
    String.raw`.gap-5\.5`
  ]) {
    assert.ok(css.includes(selector), 'Missing PullQuote utility ' + selector);
  }
  assert.match(css, /max-width:\s*var\(--container-quote-pull/);
  assert.match(css, /font-size:\s*var\(--text-quote-pull/);
  assert.match(css, /font-size:\s*var\(--text-quote-display/);
  assert.match(css, /border-inline-start-width:\s*calc\(var\(--border-width\)\s*\*\s*2\)/);
  assert.match(css, /padding-inline-start:\s*calc\(var\(--space-1\)\s*\*\s*4\.5\)/);
}

function assertSectionPanelSample(doc, variant) {
  const panel = doc.getElementById('packed-section-panel');
  assert.equal(panel.tagName, 'SECTION');
  const heading = panel.querySelector('h3');
  assert.ok(heading.id);
  assert.equal(panel.getAttribute('aria-labelledby'), heading.id);
  assert.equal(heading.textContent, 'Alert settings');
  assert.equal(panel.dataset.variant, variant);
  assert.equal(panel.firstElementChild.classList.contains('bg-surface-2'), variant === 'banded');
  assert.equal(panel.querySelector('.eg-section-panel__body button').textContent, 'Save settings');
  return panel;
}

function assertModuleCardCSS(css) {
  for (const selector of [
    String.raw`.data-\[state\=stopped\]\:bg-transparent`,
    String.raw`.data-\[state\=stopped\]\:bg-none`,
    String.raw`.data-\[state\=stopped\]\:shadow-none`,
    String.raw`.data-\[state\=stopped\]\:border-dashed`,
    String.raw`.data-\[state\=error\]\:border-status-danger\/40`,
    String.raw`.data-\[tone\=overlay\]\:bg-none`,
    String.raw`.group-data-\[tone\=overlay\]\/module-card\:px-5`,
    '.col-span-full',
    '.border-x-0',
    '.border-b-0',
    '.border-t-0',
    '.overflow-visible',
    '.transform-none',
    '.transition-none',
    '.rounded-t-xl',
    '.rounded-b-xl'
  ]) {
    assert.ok(css.includes(selector), 'Missing ModuleCard utility ' + selector);
  }
  assert.match(css, /grid-column:\s*1\s*\/\s*-1/);
  assert.match(css, /background-color:\s*var\(--color-surface-3[,)]/);
  assert.match(css, /prefers-reduced-transparency:\s*reduce/);
}

// The row ships its own reflow/help utilities; ProgressBar retains its separate CSS assertions.
function assertProjectCardCSS(css) {
  for (const selector of [
    String.raw`.\[-webkit-text-stroke\:var\(--border-width\)_var\(--color-border-brand\)\]`,
    String.raw`.\[-webkit-text-stroke\:var\(--border-width\)_var\(--color-fg-brand-default\)\]`,
    '.border-border-brand',
    String.raw`.shadow-\[var\(--shadow-hot\)\]`,
    '.text-title-display',
    '.text-title-section',
    '.text-heading-small',
    '.text-body-large',
    '.text-label-eyebrow',
    '.text-code',
    '.p-3',
    '.p-6'
  ]) {
    assert.ok(css.includes(selector), 'Missing ProjectCard utility ' + selector);
  }
  assert.match(css, /background-color:\s*var\(--color-surface-0[,)]/);
  // The header row and status wrapper use only utilities that the shipped stylesheet already emits.
  assert.match(css, /\.ms-auto\s*\{[^}]*margin-inline-start:\s*auto/);
  assert.match(css, /\.max-w-full\s*\{[^}]*max-width:\s*100%/);
  assert.match(css, /\.self-stretch\s*\{[^}]*align-self:\s*stretch/);
  assert.match(css, /\.flex-wrap\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.gap-3\s*\{[^}]*gap:\s*var\(--space-3\)/);
  assert.match(css, /\.gap-4\s*\{[^}]*gap:\s*var\(--space-4\)/);
}

function assertMeterRowCSS(css) {
  for (const selector of [
    '.gap-x-3',
    '.gap-y-1',
    '.text-label-default',
    String.raw`.\[overflow-wrap\:anywhere\]`,
    String.raw`.leading-\[var\(--text-body-default--line-height\)\]`,
    String.raw`.font-\[var\(--text-body-muted--font-weight\)\]`
  ]) {
    assert.ok(css.includes(selector), 'Missing MeterRow utility ' + selector);
  }
  assert.match(css, /line-height:\s*var\(--text-body-default--line-height[,)]/);
  assert.match(css, /font-weight:\s*var\(--text-body-muted--font-weight[,)]/);
}

// Stat ships its Material card, figure recipes and highlight utilities; part markers carry no rules.
function assertStatCSS(css) {
  for (const selector of [
    '.text-display-stat',
    '.text-display-stat-sm',
    '.tabular-nums',
    '.sr-only',
    String.raw`.bg-\[image\:var\(--gradient-sheen\)\]`,
    String.raw`.shadow-\[var\(--shadow-edge\)\,var\(--shadow-elev-1\)\]`,
    String.raw`.transition-\[border-color\,box-shadow\]`,
    String.raw`.duration-\[var\(--duration-base\)\]`,
    String.raw`.data-\[state\=highlighted\]\:border-border-brand`,
    String.raw`.data-\[state\=highlighted\]\:shadow-\[var\(--shadow-edge\)\,var\(--shadow-glow-base\)\]`,
    String.raw`.group-data-\[state\=highlighted\]\/stat\:text-fg-brand-raised`,
    String.raw`.data-\[state\=unavailable\]\:text-fg-muted`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(selector), 'Missing Stat utility ' + selector);
  }
  assert.match(css, /font-size:\s*var\(--text-display-stat[,)]/, 'Stat md figure uses its token recipe');
  assert.match(css, /font-size:\s*var\(--text-display-stat-sm[,)]/, 'Stat sm figure uses its token recipe');
  assert.match(
    css,
    /--tw-shadow:\s*var\(--shadow-edge\),\s*var\(--shadow-glow-base\)/,
    'Highlight keeps the light edge'
  );
  assert.match(css, /transition-property:\s*border-color,\s*box-shadow/, 'Stat highlight transition list');
  assert.doesNotMatch(css, /\.eg-stat-(?:label|value|delta)\s*\{/, 'Stat part markers carry no stylesheet rules');
}

// AttachmentField utilities ship for native CSS consumers; the root recipe adds no stylesheet.
function assertAttachmentFieldCSS(css) {
  for (const selector of ['.w-20', '.absolute', String.raw`.end-1`, '.top-1', '.list-none']) {
    assert.ok(css.includes(selector), 'Missing AttachmentField utility ' + selector);
  }
  assert.match(css, /width:\s*var\(--space-20\)/);
  assert.match(css, /list-style-type:\s*none/);
  assert.doesNotMatch(css, /\.eg-attachment-field[^\s]*\s*\{/, 'No AttachmentField stylesheet rules');
}

// The packed recorder uses the shared utility layer, not a component stylesheet.
function assertShortcutRecorderCSS(css) {
  for (const utility of [
    'flex',
    'min-w-0',
    'flex-wrap',
    'items-start',
    'gap-4',
    'flex-col',
    'gap-2',
    'items-center',
    'gap-1',
    'gap-3'
  ]) {
    assert.ok(new RegExp(`\\.${utility}\\s*\\{`).test(css), `Missing ShortcutRecorder utility ${utility}`);
  }
  assert.doesNotMatch(css, /\.eg-shortcut-recorder[\w-]*\s*\{/, 'No ShortcutRecorder stylesheet rules');
}

// Dropzone utilities ship for native CSS consumers without enabling Tailwind preflight.
function assertDropzoneCSS(css) {
  for (const selector of [
    '.min-w-24',
    '.min-h-24',
    '.min-h-14',
    '.border-dashed',
    '.transition-colors',
    String.raw`.gap-1\.5`,
    String.raw`.gap-2\.5`,
    String.raw`.data-\[state\=over\]\:bg-alpha-red-07`,
    String.raw`.data-\[state\=over\]\:border-border-brand`,
    String.raw`.data-\[state\=over\]\:text-fg-default`,
    String.raw`.focus-visible\:shadow-focus`,
    String.raw`.disabled\:opacity-45`,
    String.raw`.disabled\:pointer-events-none`,
    String.raw`.disabled\:cursor-not-allowed`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(selector), 'Missing Dropzone utility ' + selector);
  }
  assert.match(css, /min-width:\s*var\(--space-24\)/);
  assert.match(css, /min-height:\s*var\(--space-14\)/);
  assert.match(css, /transition-property:[^;]*background-color[^;]*border-color[^;]*;/);
  assert.match(css, /background-image:\s*none/);
  assert.match(css, /box-shadow:\s*none/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
}

// Spinner ships Icon-scale presets, inherited stroke utilities and the canonical spin token with keyframes.
function assertSpinnerCSS(css) {
  for (const utility of [
    '.inline-flex',
    '.shrink-0',
    '.size-4',
    '.size-7',
    '.size-full',
    '.fill-none',
    '.stroke-current'
  ]) {
    assert.ok(css.includes(utility), 'Missing Spinner utility ' + utility);
  }
  assert.match(css, /\.size-\\\(--icon-size\\\)\s*\{[^}]*width:\s*var\(--icon-size\)/, 'md must use --icon-size');
  assert.match(
    css,
    /\.stroke-\\\(length\\:--icon-stroke\\\)\s*\{[^}]*stroke-width:\s*var\(--icon-stroke\)/,
    'Arc stroke must use --icon-stroke'
  );
  assert.match(
    css,
    /\.animate-spin\s*\{[^}]*animation:\s*var\(--animate-spin[,)]/,
    'Missing the spin utility bound to the canonical --animate-spin token'
  );
  assert.match(css, /@keyframes spin\s*\{\s*to\s*\{\s*transform:\s*rotate\(360deg\)/, 'Spin keyframes must ship');
  assert.ok(css.includes('motion-reduce\\:animate-none'), 'Reduced motion must stop the rotation');
  assert.doesNotMatch(css, /\.eg-spinner[^{]*\{/, 'Spinner has no stylesheet: its marker carries no rule');
}

// Assert the same static recipe in packed native and Tailwind consumer builds.
function assertBadgeCSS(css) {
  const rule = (utility) => {
    const selector = `.${utility.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`)}`;
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`${escaped}\\s*\\{([^}]+)`).exec(css);
    assert.ok(match, `Missing Badge utility ${utility}`);
    return match[1];
  };
  for (const tone of ['fg-secondary', 'status-info', 'status-success', 'status-warning', 'status-danger']) {
    assert.ok(rule(`text-${tone}`).includes(`var(--color-${tone}`));
    assert.ok(rule(`bg-${tone}`).includes(`var(--color-${tone}`));
    for (const [prefix, opacity] of [
      ['border', '30%'],
      ['bg', '8%']
    ]) {
      const body = rule(`${prefix}-${tone}/${prefix === 'border' ? 30 : 8}`);
      assert.ok(body.includes(`var(--color-${tone}`) && body.includes(opacity), `${tone} ${opacity}`);
    }
  }
  for (const [utility, token] of [
    ['text-primitive-red-250', 'color-primitive-red-250'],
    ['border-alpha-red-22', 'color-alpha-red-22'],
    ['bg-alpha-red-12', 'color-alpha-red-12'],
    ['bg-action-primary-solid-bg', 'color-action-primary-solid-bg'],
    ['text-action-primary-solid-fg', 'color-action-primary-solid-fg'],
    ['text-fg-on-status', 'color-fg-on-status']
  ]) {
    assert.ok(rule(utility).includes(`var(--${token}`), utility);
  }
  for (const [utility, factor] of [
    ['size-3.5', '3.5'],
    ['gap-1.5', '1.5'],
    ['py-1.5', '1.5'],
    ['px-2.5', '2.5']
  ]) {
    assert.ok(rule(utility).includes(`calc(var(--space-1) * ${factor})`), utility);
  }
  for (const utility of [
    'inline-flex',
    'items-center',
    'shrink-0',
    'rounded-full',
    'border',
    'border-transparent',
    'whitespace-nowrap',
    'font-sans',
    'text-label-default',
    'shadow-none'
  ]) {
    rule(utility);
  }
  const theme = readFileSync(fileURLToPath(import.meta.resolve('@egdev/tokens/theme.css')), 'utf8');
  const edge = /--shadow-edge:\s*([^;]+);/.exec(theme)?.[1];
  assert.ok(edge);
  assert.ok(
    rule('shadow-edge').includes(`--tw-shadow: ${edge.replace(/(rgba\([^)]+\))/, 'var(--tw-shadow-color, $1)')};`)
  );
  assert.match(rule('shadow-none'), /--tw-shadow:\s*0 0 #0000\s*;/);
  assert.doesNotMatch(css, /\.eg-badge\s*[,{]/, 'Badge has no stylesheet');
}

function assertBadgeDOM(document) {
  const badges = [...document.querySelectorAll('section[aria-label="Static labels"] > .eg-badge')];
  assert.equal(badges.length, 13, 'Default plus twelve tone/treatment combinations');
  const plain = document.getElementById('badge-default');
  assert.equal(plain.textContent, 'Draft');
  assert.equal(plain.childElementCount, 0, 'No automatic icon');
  assert.equal(plain.getAttribute('data-tone'), 'neutral');
  assert.equal(plain.getAttribute('data-variant'), 'soft');
  assert.equal(plain.getAttribute('title'), 'Publication');
  assert.ok(plain.classList.contains('mt-2') && !plain.classList.contains('mt-1'));
  for (const badge of badges) {
    assert.equal(badge.tagName, 'SPAN');
    for (const attribute of ['role', 'tabindex', 'aria-live', 'data-state', 'tone', 'variant', 'icon']) {
      assert.equal(badge.hasAttribute(attribute), false, attribute);
    }
    assert.ok(badge.classList.contains('text-label-default'), 'Typography survives foreground merging');
    const tone = badge.getAttribute('data-tone');
    const solid = badge.getAttribute('data-variant') === 'solid';
    const color = tone === 'neutral' ? 'fg-secondary' : 'status-' + tone;
    assert.ok(badge.classList.contains(solid ? 'shadow-none' : 'shadow-edge'));
    if (solid) {
      assert.ok(badge.classList.contains('border-transparent'));
      assert.ok(badge.classList.contains(tone === 'brand' ? 'bg-action-primary-solid-bg' : 'bg-' + color));
      assert.ok(badge.classList.contains(tone === 'brand' ? 'text-action-primary-solid-fg' : 'text-fg-on-status'));
    } else {
      assert.ok(badge.classList.contains(tone === 'brand' ? 'bg-alpha-red-12' : 'bg-' + color + '/8'));
      assert.ok(badge.classList.contains(tone === 'brand' ? 'border-alpha-red-22' : 'border-' + color + '/30'));
      assert.ok(badge.classList.contains(tone === 'brand' ? 'text-primitive-red-250' : 'text-' + color));
    }
    if (badge !== plain) {
      const wrapper = badge.firstElementChild;
      assert.equal(wrapper.getAttribute('aria-hidden'), 'true');
      assert.ok(wrapper.classList.contains('size-3.5') && wrapper.classList.contains('shrink-0'));
      assert.ok(wrapper.querySelector('svg.eg-icon').classList.contains('size-3.5'));
      assert.equal(badge.lastChild.textContent, 'Published');
    }
  }
}

// RadioGroup ships its row, well/checked radio and indicator token utilities; no RadioGroup stylesheet.
function assertRadioGroupCSS(css) {
  for (const utility of [
    '.min-h-10',
    '.size-5',
    '.size-2',
    '.gap-x-6',
    '.gap-y-1',
    '.place-items-center',
    '.border-control-boundary',
    '.bg-control-well',
    '.bg-on-selected',
    '.shadow-\\[var\\(--shadow-well\\)\\]',
    '.has-\\[\\[data-state\\=checked\\]\\]\\:text-fg-default',
    '.has-\\[\\[data-disabled\\]\\]\\:opacity-45',
    '.hover\\:border-fg-muted',
    '.data-\\[state\\=checked\\]\\:border-state-selected',
    '.data-\\[state\\=checked\\]\\:bg-\\[image\\:var\\(--gradient-state-selected\\)\\]',
    '.data-\\[state\\=checked\\]\\:shadow-\\[var\\(--shadow-state-selected\\)\\]',
    '.data-\\[state\\=checked\\]\\:focus-visible\\:shadow-\\[var\\(--shadow-focus\\)\\]',
    // #219 option A closed additions: the invalid group treatment on every radio.
    '.group-aria-invalid\\:border-status-danger',
    '.group-aria-invalid\\:border-\\(length\\:--border-width-invalid\\)',
    '.group-aria-invalid\\:bg-status-danger-bg',
    '.disabled\\:pointer-events-none',
    '.cursor-pointer'
  ]) {
    assert.ok(css.includes(utility), 'Missing RadioGroup utility ' + utility);
  }
  assert.match(css, /\.min-h-10\s*\{[^}]*min-height:\s*var\(--space-10\)/, 'RadioGroup 32px row');
  assert.match(css, /\.size-5\s*\{[^}]*width:\s*var\(--space-5\)/, 'RadioGroup 16px radio');
  assert.match(css, /transition-property:\s*border-color,\s*box-shadow/, 'The radio animates border and shadow only');
  assert.doesNotMatch(css, /\.eg-radio-group[^{]*\{/, 'RadioGroup has no stylesheet: its marker carries no rule');
}

// Logo ships token heights, the logo-token inks and the link focus ring; its legacy marker stays in components.
function assertLogoCSS(css) {
  for (const utility of [
    '.inline-block',
    '.leading-none',
    '.rounded-sm',
    '.h-9',
    '.h-10',
    '.h-11',
    '.h-full',
    '.w-auto'
  ]) {
    assert.ok(css.includes(utility), 'Missing Logo utility ' + utility);
  }
  assert.match(css, /\.h-9\s*\{[^}]*height:\s*calc\(var\(--space-1\)\s*\*\s*9\)/, 'lg must be 9 spacing steps');
  assert.match(css, /\.fill-\\\(--logo-red\\\)\s*\{[^}]*fill:\s*var\(--logo-red\)/, 'Light face must use --logo-red');
  assert.match(css, /\.fill-\\\(--logo-red-shade\\\)\s*\{[^}]*fill:\s*var\(--logo-red-shade\)/, 'Shade face token');
  assert.match(css, /\.fill-primitive-white\s*\{[^}]*fill:\s*var\(--color-primitive-white/, 'White name primitive');
  assert.match(
    css,
    new RegExp(String.raw`\.focus-visible\\:shadow-focus:focus-visible\s*\{[^}]*${focusShadowDeclaration.source}`),
    'Link focus ring'
  );
  assert.match(
    css,
    /\.focus-visible\\:outline-none:focus-visible\s*\{[^}]*outline-style:\s*none/,
    'Link outline reset'
  );
}

function assertIndicatorConsumerCSS(css) {
  for (const selector of [
    '.-top-1',
    '.-right-1',
    '.-bottom-1',
    '.-left-1',
    '.outline-bg-surface',
    '.min-w-4\\.5',
    '.outline-\\[length\\:var\\(--focus-width\\)\\]'
  ]) {
    assert.ok(css.includes(selector), 'Missing indicator packed CSS utility ' + selector);
  }
}

function assertPanelConsumerCSS(css) {
  for (const selector of [
    '.bg-none',
    '.shadow-none',
    '.backdrop-filter-none',
    '.first\\:rounded-t-\\[calc\\(var\\(--radius-xl\\)-var\\(--border-width\\)\\)\\]',
    '.last\\:rounded-b-xl'
  ]) {
    assert.ok(css.includes(selector), 'Missing panel packed CSS utility ' + selector);
  }
  for (const name of [
    'before:absolute',
    'before:pointer-events-none',
    'before:z-raised',
    "before:content-['']",
    'before:[inline-size:var(--space-1)]',
    'before:bg-fg-brand-default',
    'before:[inset-inline-start:var(--border-width)]',
    'before:[inset-block:var(--border-width)]',
    'before:rounded-ss-[calc(var(--radius-xl)-var(--border-width))]',
    'before:rounded-es-[calc(var(--radius-xl)-var(--border-width))]',
    'before:[inset-inline-start:0]',
    'before:[inset-block:0]',
    'before:rounded-ss-xl',
    'before:rounded-es-xl'
  ]) {
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(css.includes(selector), 'Missing packed Panel accent edge utility ' + name);
  }
  for (const selector of [
    '.h-full',
    '.min-h-0',
    '.flex-1',
    '.shrink-0',
    '.overflow-y-auto',
    String.raw`.\[scrollbar-gutter\:stable\]`,
    String.raw`.focus-visible\:-outline-offset-2`
  ]) {
    assert.ok(css.includes(selector), 'Missing fill utility ' + selector);
  }
  assert.match(
    css,
    /\.has-\\\[\\>\\\[data-fill\\\]\\\]\\:\\\[scrollbar-gutter\\:auto\\\]:has\(\s*>\s*\[data-fill\]\s*\)\s*\{[^}]*scrollbar-gutter:\s*auto/,
    'Missing the Panel Body :has(> [data-fill]) gutter rule'
  );
}

function assertDialogConsumerCSS(css) {
  for (const selector of ['.absolute', String.raw`.p-\[var\(--space-3\)\]`]) {
    assert.ok(css.includes(selector), `Missing Dialog utility ${selector}`);
  }
  assert.match(css, /\.absolute\s*\{[^}]*position:\s*absolute/);
  assert.match(css, /\.fixed\s*\{[^}]*position:\s*fixed/);
  assert.match(css, /\.inset-0\s*\{[^}]*inset:\s*(?:var\(--space-0\)|0)/);
  assert.match(css, /\.p-\\\[var\\\(--space-3\\\)\\\]\s*\{[^}]*padding:\s*var\(--space-3\)/);
  // Header recipes must work for packed consumers without a Tailwind compiler.
  assert.match(css, /\.flex\s*\{[^}]*display:\s*flex/);
  assert.match(css, /\.flex-col\s*\{[^}]*flex-direction:\s*column/);
  assert.match(css, /\.flex-row\s*\{[^}]*flex-direction:\s*row/);
  assert.match(css, /\.items-center\s*\{[^}]*align-items:\s*center/);
  assert.match(css, /\.items-start\s*\{[^}]*align-items:\s*flex-start/);
  assert.match(css, /\.self-start\s*\{[^}]*align-self:\s*flex-start/);
  assert.match(css, /\.max-w-full\s*\{[^}]*max-width:\s*100%/);
  assert.match(css, /\.min-w-0\s*\{[^}]*min-width:\s*var\(--space-0\)/);
  assert.match(css, /\.gap-\\\[var\\\(--space-3\\\)\\\]\s*\{[^}]*gap:\s*var\(--space-3\)/);
  assert.match(css, /\.line-clamp-2\s*\{[^}]*-webkit-line-clamp:\s*2/);
  assert.match(css, /\.wrap-anywhere\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.match(css, /\.basis-0\s*\{[^}]*flex-basis:/);
  assert.match(css, /\.min-h-min\s*\{[^}]*min-height:\s*min-content/);
  assert.match(css, /\.max-w-none\s*\{[^}]*max-width:\s*none/);
  assert.match(css, /\.box-border\s*\{[^}]*box-sizing:\s*border-box/);
}

function assertCollapsibleConsumerCSS(css) {
  for (const selector of [
    '.whitespace-normal',
    '.p-2',
    '.data-\\[state\\=closed\\]\\:hidden',
    '.\\[\\&\\:not\\(\\[aria-disabled\\=true\\]\\)\\:active\\]\\:translate-none',
    '.\\[\\&\\:not\\(\\[aria-disabled\\=true\\]\\)\\:active\\]\\:scale-100',
    '.group-data-\\[state\\=open\\]\\/collapsible\\:rotate-0',
    '.group-data-\\[state\\=open\\]\\/collapsible\\:rotate-180',
    '.motion-reduce\\:group-data-\\[state\\=open\\]\\/collapsible\\:rotate-0'
  ]) {
    assert.ok(css.includes(selector), 'Missing collapsible packed CSS utility ' + selector);
  }
}

function assertArticleFeatureConsumerCSS(css) {
  // Frame, well plate, ghost word, hover recipe and action label ship as scanned token
  // utilities; the eg-article-feature marker never becomes a component CSS rule.
  for (const selector of [
    '.text-heading-small',
    '.text-title-display',
    '.text-alpha-white-07',
    '.text-meta',
    '.text-label-default',
    '.text-fg-brand-raised',
    '.text-fg-secondary',
    '.text-fg-default',
    '.text-fg-on-status',
    '.border-border-brand',
    '.font-display',
    '.no-underline',
    '.cursor-pointer',
    '.hover\\:border-border-brand',
    '.focus-visible\\:shadow-focus',
    '.motion-reduce\\:transition-none',
    '.wrap-anywhere',
    '.leading-none',
    '.top-4',
    '.left-4',
    '.px-4',
    '.mt-auto',
    '.gap-4'
  ]) {
    assert.ok(css.includes(selector), 'Missing ArticleFeature packed CSS utility ' + selector);
  }
  // Token rules keep their var() arguments; fallbacks may accompany the token reference.
  const heading = css.match(/\.text-heading-small\s*\{([^}]*)\}/);
  assert.ok(
    heading && /font-size:\s*var\(--text-heading-small/.test(heading[1]),
    'The title step resolves from the token'
  );
  const ghost = css.match(/\.text-alpha-white-07\s*\{([^}]*)\}/);
  assert.ok(ghost && /color:\s*var\(--color-alpha-white-07/.test(ghost[1]), 'The ghost word uses the alpha token');
  const hover = css.match(/\.hover\\:border-border-brand[^{]*\{([^}]*)\}/);
  assert.ok(
    hover && /border-color:\s*var\(--color-border-brand/.test(hover[1]),
    'The hover hairline uses the brand border token'
  );
  // Legacy component-layer rules are preserved; the new recipe adds only utilities.
  const utilityLayer = /@layer utilities\s*\{/.exec(css);
  assert.ok(utilityLayer, 'Packed CSS must contain its utilities layer');
  assert.doesNotMatch(
    css.slice(utilityLayer.index),
    /\.eg-article-feature[^{},]*\s*[{,]/,
    'ArticleFeature marker must not become a new utilities-layer CSS rule'
  );
}
function assertConsumerRule(css, utility, selector, declaration) {
  const compiled = css
    .replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso')
    .replaceAll('data-eg-pulso-glass="bounded"', 'data-eg-pulso-glass=bounded')
    .replaceAll('data-state=glass', 'data-state="glass"');
  const candidate = '.' + utility.replace(/[^\w-]/g, '\\$&');
  const exact = selector.replaceAll('&', () => candidate);
  const opening = cssRuleOpening(exact).exec(compiled);
  assert.ok(opening, `Missing packed selector ${exact}`);
  assert.match(
    compiled.slice(opening.index + opening[0].length, compiled.indexOf('}', opening.index)),
    declaration,
    utility
  );
}

function assertTerminalCardConsumerCSS(css) {
  // The scoped frame, bar and width must work in both native and Tailwind consumers.
  const root = ':root[data-eg-register=pulso]';
  assertConsumerRule(
    css,
    `[${root}_&]:border-alpha-red-22`,
    `${root} &`,
    /border-color:\s*var\(--color-alpha-red-22[,)]/
  );
  assertConsumerRule(
    css,
    `[${root}_&]:bg-primitive-neutral-950`,
    `${root} &`,
    /background-color:\s*var\(--color-primitive-neutral-950[,)]/
  );
  assertConsumerRule(
    css,
    `[:where(${root}_&)]:w-[min(100%,var(--container-pulso-terminal))]`,
    `:where(${root} &)`,
    /width:\s*min\(100%,\s*var\(--container-pulso-terminal\)\)/
  );
  for (const [utility, declaration] of [
    ['bg-transparent', /background-color:\s*transparent/],
    ['bg-none', /background-image:\s*none/],
    ['shadow-none', /--tw-shadow:\s*0 0 #0000/],
    ['border-b-border-subtle', /border-bottom-color:\s*var\(--color-border-subtle[,)]/]
  ]) {
    assertConsumerRule(css, `[${root}_.eg-terminal-card_&]:${utility}`, `${root} .eg-terminal-card &`, declaration);
  }
  // Frame, bar band, wrap, tone ink and caret pulse ship as scanned token utilities; the
  // eg-terminal-card marker never becomes a component CSS rule.
  for (const selector of [
    '.bg-surface-1',
    '.bg-surface-2',
    '.rounded-xl',
    '.rounded-t-xl',
    '.border-b',
    '.overflow-hidden',
    '.min-w-0',
    '.grid-cols-\\[auto_1fr\\]',
    '.gap-x-4',
    '.gap-y-1\\.5',
    '.\\[overflow-wrap\\:anywhere\\]',
    '.tabular-nums',
    '.font-mono',
    '.animate-pulse',
    '.motion-reduce\\:animate-none',
    '.w-2',
    '.h-4',
    '.bg-fg-brand-default',
    '.align-text-bottom',
    '.ms-auto',
    '.text-fg-brand-raised',
    '.text-fg-default',
    '.text-fg-secondary',
    '.text-status-success',
    '.data-\\[tone\\=success\\]\\:text-status-success',
    '.text-body-default',
    '.text-label-default'
  ]) {
    assert.ok(css.includes(selector), 'Missing TerminalCard packed CSS utility ' + selector);
  }
  const gridRule = css.match(/\.grid-cols-\\\[auto_1fr\\\]\s*\{([^}]*)\}/);
  assert.ok(
    gridRule && /grid-template-columns:\s*auto\s+1fr/.test(gridRule[1]),
    'The definition grid keeps its two-column wrap layout'
  );
  const wrapRule = css.match(/\.\\\[overflow-wrap\\\:anywhere\\\]\s*\{([^}]*)\}/);
  assert.ok(
    wrapRule && /overflow-wrap:\s*anywhere/.test(wrapRule[1]),
    'Long terms and values wrap instead of truncating'
  );
  const toneRule = css.match(/\.data-\\\[tone\\\=success\\\]\\\:text-status-success[^{]*\{([^}]*)\}/);
  assert.ok(
    toneRule && /color:\s*var\(--color-status-success(?:,[^)]*)?\)/.test(toneRule[1]),
    'Success tone repaints the value through the status token'
  );
  const pulseRule = css.match(/\.animate-pulse\s*\{([^}]*)\}/);
  assert.ok(
    pulseRule && /var\(--animate-pulse[,)]/.test(pulseRule[1]),
    'The caret pulses through the existing token animation'
  );
  const reduceAt = css.indexOf('prefers-reduced-motion: reduce');
  assert.ok(reduceAt !== -1, 'Reduced-motion support must ship');
  assert.ok(
    /animation:\s*none/.test(css.slice(reduceAt, reduceAt + 1500)),
    'The caret pulse must stop under reduced motion'
  );
}

function assertPixelConsumerCSS(css) {
  const utilitiesStart = css.search(/@layer utilities\s*\{/);
  assert.ok(utilitiesStart >= 0);
  const utilities = css.slice(utilitiesStart);
  for (const name of [
    'inline-block',
    'flex-none',
    'w-2',
    'h-3',
    '[clip-path:polygon(0_0,100%_33.8%,100%_100%,0_66.2%)]',
    'filter-none',
    'transition-none',
    'bg-fg-default/18',
    'bg-bg-deep',
    'bg-fg-brand-default'
  ]) {
    assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), 'Missing Pixel utility ' + name);
  }
  assert.match(utilities, /clip-path:\s*polygon\(0\s+0,\s*100%\s+33\.8%,\s*100%\s+100%,\s*0\s+66\.2%\)/);
  assert.match(utilities, /color-mix\(in\s+\w+,\s*var\(--color-fg-default\b[^%]*?\)\s+18%,\s*transparent\)/);
  assert.doesNotMatch(utilities, /\.eg-pixel\s*\{/);
}

function assertProseConsumerCSS(css) {
  const utilitiesStart = css.search(/@layer utilities\s*\{/);
  assert.ok(utilitiesStart >= 0);
  const utilities = css.slice(utilitiesStart);
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The measure reads the owner-confirmed token and keeps its ch fallback for apps on an older tokens version.
  assert.match(utilities, /\.max-w-prose\s*\{[^}]*max-width:\s*var\(--container-prose,\s*65ch\)/);
  for (const [token, target, declaration] of [
    ['[&>:first-child]:mt-0', '> :first-child', /margin-top:\s*var\(--space-0\)/],
    ['[&_h2]:text-heading-section', 'h2', /font-size:\s*var\(--text-heading-section[,)]/],
    ['[&_a:hover]:no-underline', 'a:hover', /text-decoration-line:\s*none/],
    ['[&_a:focus-visible]:[box-shadow:var(--shadow-focus)]', 'a:focus-visible', /box-shadow:\s*var\(--shadow-focus\)/],
    ['[&_li::marker]:text-fg-muted', 'li::marker', /color:\s*var\(--color-fg-muted[,)]/],
    [
      '[&_code:not(pre_code)]:text-fg-brand-default',
      'code:not(pre code)',
      /color:\s*var\(--color-fg-brand-default[,)]/
    ],
    ['[&_pre]:shadow-[var(--shadow-well)]', 'pre', /--tw-shadow:\s*var\(--shadow-well\)/],
    ['[&_th]:bg-surface-2', 'th', /background-color:\s*var\(--color-surface-2[,)]/],
    ['[&_hr]:border-t', 'hr', /border-top-width:\s*1px/]
  ]) {
    assert.match(
      utilities,
      new RegExp(escapeRegExp(escapeClass(token) + ' ' + target) + '\\s*\\{[^}]*' + declaration.source),
      'Missing Prose rule ' + token
    );
  }
  // No stylesheet: nothing in the shipped CSS selects the Prose marker.
  assert.doesNotMatch(css, /\.eg-prose\b/);
}

function assertEmptyStateConsumerCSS(css) {
  const utilitiesStart = css.search(/@layer utilities\s*\{/);
  assert.ok(utilitiesStart >= 0);
  const utilities = css.slice(utilitiesStart);
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [token, declaration] of [
    ['flex-col', /flex-direction:\s*column/],
    ['inline-flex', /display:\s*inline-flex/],
    ['gap-3', /gap:\s*var\(--space-3\)/],
    ['gap-2', /gap:\s*var\(--space-2\)/],
    ['px-4', /padding-inline:\s*var\(--space-4\)/],
    ['py-8', /padding-block:\s*var\(--space-8\)/],
    ['wrap-anywhere', /overflow-wrap:\s*anywhere/],
    ['text-heading-small', /font-size:\s*var\(--text-heading-small[,)]/],
    ['text-body-default', /font-size:\s*var\(--text-body-default[,)]/],
    ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['text-fg-secondary', /color:\s*var\(--color-fg-secondary[,)]/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['max-w-[var(--bp-sm)]', /max-width:\s*var\(--bp-sm\)/]
  ]) {
    assert.match(
      utilities,
      new RegExp(escapeRegExp(escapeClass(token)) + '\\s*\\{[^}]*' + declaration.source),
      'Missing EmptyState rule ' + token
    );
  }
  // No stylesheet: nothing in the shipped CSS selects the EmptyState marker.
  assert.doesNotMatch(css, /\.eg-empty-state\b/);
}

function assertBreadcrumbConsumerCSS(css) {
  const utilitiesStart = css.search(/@layer utilities\s*\{/);
  assert.ok(utilitiesStart >= 0);
  const utilities = css.slice(utilitiesStart);
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [token, declaration] of [
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['wrap-anywhere', /overflow-wrap:\s*anywhere/],
    ['list-none', /list-style-type:\s*none/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['gap-x-2', /column-gap:\s*var\(--space-2\)/],
    ['gap-y-1', /row-gap:\s*var\(--space-1\)/],
    ['gap-2', /gap:\s*var\(--space-2\)/],
    ['min-h-14', /min-height:\s*var\(--space-14\)/],
    ['self-stretch', /align-self:\s*stretch/],
    ['self-center', /align-self:\s*center/],
    ['text-label-default', /font-size:\s*var\(--text-label-default[,)]/],
    ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['-rotate-90', /rotate:\s*calc\(90deg\s*\*\s*-1\)/]
  ]) {
    assert.match(
      utilities,
      new RegExp(escapeRegExp(escapeClass(token)) + '\\s*\\{[^}]*' + declaration.source),
      'Missing Breadcrumb rule ' + token
    );
  }
  // No stylesheet: nothing in the shipped CSS selects the Breadcrumb marker.
  assert.doesNotMatch(css, /\.eg-breadcrumb\b/);
}

// DetailHeader ships no stylesheet: every utility of its nine recipes is emitted for native and Tailwind consumers.
function assertDetailHeaderCSS(css) {
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [token, declaration] of [
    ['flex', /display:\s*flex/],
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['flex-col', /flex-direction:\s*column/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['gap-6', /gap:\s*var\(--space-6\)/],
    ['gap-1', /gap:\s*var\(--space-1\)/],
    ['gap-1.5', /gap:\s*calc\(var\(--space-1\)\s*\*\s*1\.5\)/],
    ['gap-x-8', /column-gap:\s*var\(--space-8\)/],
    ['gap-x-6', /column-gap:\s*var\(--space-6\)/],
    ['gap-y-4', /row-gap:\s*var\(--space-4\)/],
    ['gap-y-3', /row-gap:\s*var\(--space-3\)/],
    ['m-0', /margin:\s*var\(--space-0\)/],
    ['p-0', /padding:\s*var\(--space-0\)/],
    ['list-none', /list-style-type:\s*none/],
    ['font-display', /font-family:\s*var\(--font-display[,)]/],
    ['font-sans', /font-family:\s*var\(--font-sans[,)]/],
    ['text-label-eyebrow', /font-size:\s*var\(--text-label-eyebrow[,)]/],
    ['text-body-default', /font-size:\s*var\(--text-body-default[,)]/],
    ['uppercase', /text-transform:\s*uppercase/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['whitespace-normal', /white-space:\s*normal/],
    ['wrap-anywhere', /overflow-wrap:\s*anywhere/]
  ]) {
    assert.match(
      css,
      new RegExp(escapeRegExp(escapeClass(token)) + '[^{}]*\\{[^}]*' + declaration.source),
      'Missing DetailHeader rule ' + token
    );
  }
  // No stylesheet: nothing in the shipped CSS selects a DetailHeader marker.
  assert.doesNotMatch(css, /\.eg-detail-header\b/);
}

// Pagination ships no stylesheet: every utility of its seven recipes is emitted for native and Tailwind consumers, the
// current-page paint sits behind aria-current, the focus ring comes after it and the forced-colours outline after outline-none.
function assertPaginationCSS(css) {
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const space = (step) => 'var\\(--space-' + step + '[,)]';
  for (const [token, declaration] of [
    ['m-0', new RegExp('margin:\\s*' + space('0'))],
    ['p-0', new RegExp('padding:\\s*' + space('0'))],
    ['list-none', /list-style-type:\s*none/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['justify-center', /justify-content:\s*center/],
    ['gap-1', new RegExp('gap:\\s*' + space('1'))],
    ['gap-2', new RegExp('gap:\\s*' + space('2'))],
    ['box-border', /box-sizing:\s*border-box/],
    ['inline-flex', /display:\s*inline-flex/],
    ['min-h-10', new RegExp('min-height:\\s*' + space('10'))],
    ['min-w-10', new RegExp('min-width:\\s*' + space('10'))],
    ['rounded-md', /border-radius:\s*var\(--radius-md[,)]/],
    ['border-solid', /border-style:\s*solid/],
    ['px-2', new RegExp('padding-inline:\\s*' + space('2'))],
    ['pointer-coarse:min-h-14', new RegExp('min-height:\\s*' + space('14'))],
    ['pointer-coarse:min-w-14', new RegExp('min-width:\\s*' + space('14'))],
    ['font-display', /font-family:\s*var\(--font-display[,)]/],
    ['text-meta', /font-size:\s*var\(--text-meta[,)]/],
    ['tabular-nums', /--tw-numeric-spacing:\s*tabular-nums/],
    ['uppercase', /text-transform:\s*uppercase/],
    ['text-fg-secondary', /color:\s*var\(--color-fg-secondary[,)]/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['no-underline', /text-decoration-line:\s*none/],
    ['transition-colors', /transition-property:\s*color,\s*background-color,\s*border-color/],
    ['duration-(--duration-fast)', /transition-duration:\s*var\(--duration-fast\)/],
    ['ease-(--ease-out)', /transition-timing-function:\s*var\(--ease-out\)/],
    ['motion-reduce:transition-none', /transition-property:\s*none/],
    ['hover:bg-surface-2', /background-color:\s*var\(--color-surface-2[,)]/],
    ['hover:text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['aria-[current=page]:border-state-selected', /border-color:\s*var\(--color-state-selected[,)]/],
    [
      'aria-[current=page]:[background:var(--gradient-chip-active),var(--color-surface-1)]',
      /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)/
    ],
    ['aria-[current=page]:shadow-[var(--shadow-edge-strong)]', /--tw-shadow:\s*var\(--shadow-edge-strong\)/],
    ['aria-[current=page]:text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['focus-visible:outline-none', /outline-style:\s*none/],
    ['focus-visible:shadow-focus', focusShadowDeclaration],
    ['aria-[current=page]:focus-visible:shadow-focus', focusShadowDeclaration],
    ['forced-colors:focus-visible:outline-solid', /outline-style:\s*solid/],
    ['forced-colors:focus-visible:outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
    ['forced-colors:focus-visible:outline-[color:Highlight]', /outline-color:\s*highlight/i],
    ['forced-colors:aria-[current=page]:outline-solid', /outline-style:\s*solid/],
    ['forced-colors:aria-[current=page]:outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
    ['forced-colors:aria-[current=page]:outline-[color:Highlight]', /outline-color:\s*highlight/i],
    ['data-[disabled]:opacity-45', /opacity:\s*(?:\.45|45%)/],
    ['rtl:rotate-180', /rotate:\s*180deg/]
  ]) {
    assert.match(
      css,
      new RegExp(escapeRegExp(escapeClass(token)) + '[^{}]*\\{[^}]*' + declaration.source, declaration.flags),
      'Missing Pagination rule ' + token
    );
  }
  // Cascade: with equal specificity the later rule wins, so the order of the emitted rules is part of the contract.
  const at = (token, suffix) => {
    const match = new RegExp(escapeRegExp(escapeClass(token)) + suffix + '\\s*\\{').exec(css);
    assert.ok(match, 'Missing Pagination selector ' + token + suffix);
    return match.index;
  };
  const current = '\\[aria-current="?page"?\\]';
  const edge = at('aria-[current=page]:shadow-[var(--shadow-edge-strong)]', current);
  const ring = at('focus-visible:shadow-focus', ':focus-visible');
  const compound = at('aria-[current=page]:focus-visible:shadow-focus', current + ':focus-visible');
  assert.ok(compound > edge && compound > ring, 'The focus ring must come after the current-page edge shadow');
  assert.ok(
    at('forced-colors:focus-visible:outline-solid', ':focus-visible') >
      at('focus-visible:outline-none', ':focus-visible'),
    'The forced-colours outline must come after outline-none'
  );
  assert.ok(
    at('aria-[current=page]:[background:var(--gradient-chip-active),var(--color-surface-1)]', current) >
      at('hover:bg-surface-2', ':hover'),
    'The current page must keep its own paint under hover'
  );
  // No stylesheet: nothing in the shipped CSS selects the Pagination marker.
  assert.doesNotMatch(css, /\.eg-pagination\b/);
}

// Grid ships no stylesheet: both recipes ship for native and Tailwind consumers.
// Inclusive collapse rules come after the span rules at the same specificity.
function assertGridConsumerCSS(css) {
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const space = (step) => 'var\\(--space-' + step + '[,)]';
  const base = [
    ['grid', /display:\s*grid/],
    ['min-w-0', new RegExp('min-width:\\s*(?:0\\b|' + space('0') + ')')]
  ];
  for (const count of [1, 2, 3, 4, 12]) {
    base.push([
      'grid-cols-' + count,
      new RegExp('grid-template-columns:\\s*repeat\\(' + count + ',\\s*minmax\\(0,\\s*1fr\\)\\)')
    ]);
  }
  for (const gap of [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24]) {
    base.push(['gap-' + gap, new RegExp('gap:\\s*' + space(String(gap)))]);
  }
  for (const [name, value] of [
    ['start', 'flex-start'],
    ['center', 'center'],
    ['end', 'flex-end'],
    ['stretch', 'stretch'],
    ['baseline', 'baseline']
  ]) {
    base.push(['items-' + name, new RegExp('align-items:\\s*' + value + '\\s*(?:;|$)')]);
  }
  for (let span = 1; span <= 12; span += 1) {
    base.push(['col-span-' + span, new RegExp('grid-column:\\s*span ' + span + ' / span ' + span)]);
  }
  for (let span = 1; span <= 4; span += 1) {
    base.push(['row-span-' + span, new RegExp('grid-row:\\s*span ' + span + ' / span ' + span)]);
  }
  for (const [token, declaration] of base) {
    assert.match(
      css,
      new RegExp(escapeRegExp(escapeClass(token)) + '[^{}]*\\{[^}]*' + declaration.source, declaration.flags),
      'Missing Grid rule ' + token
    );
  }
  const indexOfRule = (source, selector) => {
    const match = new RegExp('(?:^|[{}\\s])' + selector + '\\s*\\{').exec(source);
    return match ? match.index : -1;
  };
  // Brace-matched ranges of the inclusive blocks of one threshold, written `width<=N` or lowered to `max-width: N`.
  const inclusiveBlocks = (source, threshold) => {
    const header = new RegExp('@media\\s*\\((?:width<=|max-width:\\s*)' + threshold + 'px\\)\\s*\\{', 'g');
    const ranges = [];
    for (const match of source.matchAll(header)) {
      let depth = 1;
      let end = match.index + match[0].length;
      while (depth > 0 && end < source.length) {
        if (source[end] === '\\') {
          end += 2;
          continue;
        }
        depth += source[end] === '{' ? 1 : source[end] === '}' ? -1 : 0;
        end += 1;
      }
      ranges.push([match.index, end]);
    }
    return ranges;
  };
  const lastSpan = (source) =>
    Math.max(
      ...base
        .map(([token]) => token)
        .filter((token) => /^(?:col|row)-span-/.test(token))
        .map((token) => indexOfRule(source, escapeRegExp(escapeClass(token))))
    );
  assert.ok(lastSpan(css) > 0, 'The Grid span rules must be emitted');
  for (const threshold of [860, 1080]) {
    const token = (ending) => '[@media(width<=' + threshold + 'px)]:' + ending;
    for (const [ending, combinator, declaration] of [
      ['grid-cols-1', '', /grid-template-columns:\s*repeat\(1,\s*minmax\(0,\s*1fr\)\)/],
      ['[&>*]:col-auto', ' > \\*', /grid-column:\s*auto/],
      ['[&>*]:row-auto', ' > \\*', /grid-row:\s*auto/]
    ]) {
      const selector = escapeRegExp(escapeClass(token(ending))) + combinator;
      assert.match(
        css,
        new RegExp(selector + '\\s*\\{[^}]*' + declaration.source),
        'Missing Grid collapse rule ' + token(ending)
      );
      const position = indexOfRule(css, selector);
      assert.ok(
        inclusiveBlocks(css, threshold).some(([from, to]) => position > from && position < to),
        token(ending) + ' must sit in the inclusive ' + threshold + 'px query'
      );
      assert.ok(position > lastSpan(css), token(ending) + ' must be emitted after every span rule');
    }
  }
  // The scan reads types.ts as text: a bare utility word in a doc comment would ship a global rule (`collapse` did).
  assert.doesNotMatch(css, /(?:^|[{}\s])\.collapse\s*\{/, 'No stray .collapse utility from the prose of Grid types.ts');
  // No stylesheet: nothing in the shipped CSS selects the markers.
  assert.doesNotMatch(css, /\.eg-grid(?:-item)?\b/);
}

// Embed ships no stylesheet: every utility of its four recipes and of the Surface well it composes is emitted for native and
// Tailwind consumers with the token declarations of the spec's emission inventory, and nothing selects the marker.
function assertEmbedCSS(css) {
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [token, declaration] of [
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['overflow-hidden', /overflow:\s*hidden/],
    ['bg-surface-0', /background-color:\s*var\(--color-surface-0[,)]/],
    ['border-border-hairline', /border-color:\s*var\(--color-border-hairline[,)]/],
    ['shadow-[var(--shadow-well)]', /--tw-shadow:\s*var\(--shadow-well\)/],
    ['rounded-xl', /border-radius:\s*var\(--radius-xl[,)]/],
    ['p-0', /padding:\s*var\(--space-0\)/],
    ['absolute', /position:\s*absolute/],
    ['inset-0', /inset:\s*var\(--space-0\)/],
    ['grid', /display:\s*grid/],
    ['place-items-center', /place-items:\s*center/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['relative', /position:\s*relative/],
    ['block', /display:\s*block/],
    ['size-full', /width:\s*100%/],
    ['size-full', /height:\s*100%/],
    ['border-0', /border-width:\s*0px/],
    ['box-border', /box-sizing:\s*border-box/],
    ['p-6', /padding:\s*var\(--space-6\)/],
    ['text-center', /text-align:\s*center/],
    ['font-sans', /font-family:\s*var\(--font-sans[,)]/],
    ['text-body-default', /font-size:\s*var\(--text-body-default[,)]/]
  ]) {
    assert.match(
      css,
      new RegExp(escapeRegExp(escapeClass(token)) + '[^{}]*\\{[^}]*' + declaration.source, declaration.flags),
      'Missing Embed rule ' + token
    );
  }
  // No stylesheet: nothing in the shipped CSS selects the Embed marker.
  assert.doesNotMatch(css, /\.eg-embed\b/);
}

function assertStepMeterConsumerCSS(css) {
  const utilitiesStart = css.search(/@layer utilities\s*\{/);
  assert.ok(utilitiesStart >= 0);
  const utilities = css.slice(utilitiesStart);
  for (const name of [
    'inline-flex',
    'inline-block',
    'flex-none',
    'items-center',
    'gap-1',
    'w-3.5',
    'h-3.75',
    '[clip-path:polygon(0_0,100%_47.6%,100%_100%,0_52.4%)]',
    'bg-alpha-red-22',
    'data-[state=filled]:bg-fg-brand-default',
    'transition-none',
    'forced-colors:forced-color-adjust-none',
    'forced-colors:data-[state=filled]:bg-[color:CanvasText]',
    'forced-colors:data-[state=empty]:bg-transparent'
  ]) {
    assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), 'Missing StepMeter utility ' + name);
  }
  assert.match(utilities, /\.w-3\\\.5\s*\{[^}]*width:\s*calc\(var\(--space-1\)\s*\*\s*3\.5\)/);
  assert.match(utilities, /\.h-3\\\.75\s*\{[^}]*height:\s*calc\(var\(--space-1\)\s*\*\s*3\.75\)/);
  assert.match(utilities, /clip-path:\s*polygon\(0\s+0,\s*100%\s+47\.6%,\s*100%\s+100%,\s*0\s+52\.4%\)/);
  assert.match(utilities, /\.bg-alpha-red-22\s*\{[^}]*background-color:\s*var\(--color-alpha-red-22\b/);
  assert.match(
    utilities,
    /\.data-\\\[state\\=filled\\\]\\:bg-fg-brand-default\[data-state="?filled"?\]\s*\{[^}]*background-color:\s*var\(--color-fg-brand-default\b/
  );
  const forced = [...utilities.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{/g)]
    .map((match) => {
      let depth = 1;
      for (let index = match.index + match[0].length; index < utilities.length; index++) {
        if (utilities[index] === '{') {
          depth++;
        } else if (utilities[index] === '}' && --depth === 0) {
          return utilities.slice(match.index, index + 1);
        }
      }
      return '';
    })
    .join('\n');
  assert.match(forced, /\.forced-colors\\:forced-color-adjust-none\s*\{[^}]*forced-color-adjust:\s*none/);
  assert.match(
    forced,
    /\.forced-colors\\:data-\\\[state\\=filled\\\]\\:bg-\\\[color\\:CanvasText\\\]\[data-state="?filled"?\]\s*\{[^}]*background-color:\s*CanvasText/
  );
  assert.match(
    forced,
    /\.forced-colors\\:data-\\\[state\\=empty\\\]\\:bg-transparent\[data-state="?empty"?\]\s*\{[^}]*background-color:\s*transparent/
  );
  assert.doesNotMatch(css, /eg-step-meter/);
}

function assertNotesBoardConsumerCSS(css) {
  function block(text, opening) {
    const match = opening.exec(text);
    assert.ok(match, 'Missing NotesBoard CSS block');
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed NotesBoard CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const narrow = block(utilities, /@media\s*\(\s*width\s*<=\s*1080px\s*\)\s*\{/);
  for (const name of [
    '[@media(width<=1080px)]:grid-cols-1',
    '[@media(width<=1080px)]:gap-8',
    '[@media(width<=1080px)]:static',
    '[@media(width<=1080px)]:self-auto'
  ]) {
    assert.ok(narrow.includes('.' + name.replace(/[^\w-]/g, '\\$&')), 'Missing NotesBoard bounded reset ' + name);
  }
  assert.match(utilities, /top:\s*calc\(var\(--nav-height\)\s*\+\s*var\(--space-10\)\)/);
  assert.doesNotMatch(utilities, /\.eg-notes(?:__[\w-]+)?\s*\{/);
  assert.match(block(css, /@layer components\s*\{/), /\.eg-notes/);
}

function assertBlogGridConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const responsive = block(utilities, /@media\s*\(\s*width\s*<=\s*1080px\s*\)\s*\{/);
  for (const name of ['grid-cols-1', 'grid-rows-none', 'col-auto', 'row-auto', 'h-auto', 'flex-none', '[&>a]:h-auto']) {
    const full = `[@media(width<=1080px)]:${name}`;
    assert.ok(
      responsive.includes('.' + full.replace(/[^\w-]/g, '\\$&')),
      `Missing responsive BlogGrid utility ${full}`
    );
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*7fr\)\s+minmax\(0,\s*5fr\)/);
  assert.doesNotMatch(utilities, /\.eg-blog-grid(?:__[\w-]+)?\s*\{/);
  assert.match(block(css, /@layer components\s*\{/), /\.eg-blog-grid/);
}

function assertChapterBreakConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const compact = block(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  for (const suffix of ['grid-cols-1', 'gap-2', 'order-first', 'w-[min(100%,34svh,calc(var(--space-24)*4))]']) {
    const name = `[@media(width<=860px)]:${suffix}`;
    assert.ok(compact.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*1\.25fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(utilities, /width:\s*min\(100%,\s*58vh\)/);
  assert.match(compact, /width:\s*min\(100%,\s*34svh,\s*(?:calc\()?var\(--space-24(?:,\s*[^)]*)?\)\s*\*\s*4\)?\)/);
  assert.doesNotMatch(utilities, /\.eg-chapter-break\s*\{/);
}

function assertLabStageConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const compact = block(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  for (const suffix of ['grid-cols-1', 'gap-2', 'order-first', 'w-[min(100%,36svh,calc(var(--space-24)*4))]']) {
    const name = `[@media(width<=860px)]:${suffix}`;
    assert.ok(compact.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*1\.1fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(utilities, /width:\s*min\(100%,\s*72vh\)/);
  assert.match(compact, /width:\s*min\(100%,\s*36svh,\s*(?:calc\()?var\(--space-24(?:,\s*[^)]*)?\)\s*\*\s*4\)?\)/);
  assert.doesNotMatch(utilities, /\.eg-lab\s*\{/);
  assert.ok(utilities.includes('.h-auto'), 'Missing legacy height reset');
}

function assertClosingConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const compact = block(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  for (const suffix of ['grid-cols-1', 'gap-2', 'order-first', 'w-[min(100%,34svh,calc(var(--space-24)*4))]']) {
    const name = `[@media(width<=860px)]:${suffix}`;
    assert.ok(compact.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*1\.25fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(utilities, /width:\s*min\(100%,\s*62vh\)/);
  assert.match(compact, /width:\s*min\(100%,\s*34svh,\s*(?:calc\()?var\(--space-24(?:,\s*[^)]*)?\)\s*\*\s*4\)?\)/);
  assert.doesNotMatch(utilities, /\.eg-closing\s*\{/);
  assert.match(block(css, /@layer components\s*\{/), /\.eg-closing/);
}

function assertHeroConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const narrow = block(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  const wide = block(utilities, /@media\s*\(\s*width\s*>=\s*961px\s*\)\s*\{/);
  for (const name of [
    '[@media(width<=860px)]:grid-cols-1',
    '[@media(width<=860px)]:gap-4',
    '[@media(width<=860px)]:order-first',
    '[@media(width<=860px)]:max-w-[min(34svh,calc(var(--space-24)*4))]'
  ]) {
    assert.ok(narrow.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  for (const name of [
    '[@media(width>=961px)]:mb-3',
    '[@media(width>=961px)]:mb-5',
    '[@media(width>=961px)]:mt-7',
    '[@media(width>=961px)]:mb-8',
    '[@media(width>=961px)]:max-w-[min(56svh,calc(var(--space-24)*7))]'
  ]) {
    assert.ok(wide.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  assert.doesNotMatch(utilities, /\.eg-hero\s*\{/);
  assert.match(block(css, /@layer components\s*\{/), /\.eg-hero/);
}

function assertSectionNavConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  const compact = block(utilities, /@media\s*\(\s*width\s*<=\s*520px\s*\)\s*\{/);
  for (const suffix of ['h-14', 'px-3', 'min-w-14', 'min-h-14']) {
    const name = `[@media(width<=520px)]:${suffix}`;
    assert.ok(compact.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  assert.match(utilities, /safe-area-inset-right/);
  assert.match(utilities, /safe-area-inset-bottom/);
  for (const [selector, declaration] of [
    ['font-display', /font-family:\s*var\(--font-display[,)]/],
    ['text-meta', /font-size:\s*var\(--text-meta[,)]/],
    ['tabular-nums', /font-variant-numeric:/],
    ['text-fg-brand-raised', /color:\s*var\(--color-fg-brand-raised[,)]/],
    ['uppercase', /text-transform:\s*uppercase/]
  ]) {
    assert.match(
      block(utilities, new RegExp('\\.' + selector + '\\s*\\{')),
      declaration,
      'Missing SectionNav utility .' + selector
    );
  }
  assert.doesNotMatch(utilities, /\.eg-section-nav\s*\{/);
  assert.match(block(css, /@layer components\s*\{/), /\.eg-section-nav/);
}

function assertLiveBandConsumerCSS(css) {
  function block(text, pattern) {
    const match = pattern.exec(text);
    assert.ok(match, `Missing CSS block ${pattern}`);
    let depth = 1;
    for (let i = match.index + match[0].length; i < text.length; i++) {
      if (text[i] === '\\') {
        i++;
      } else if (text[i] === '{') {
        depth++;
      } else if (text[i] === '}' && --depth === 0) {
        return text.slice(match.index, i + 1);
      }
    }
    assert.fail('Unclosed CSS block');
  }
  const utilities = block(css, /@layer utilities\s*\{/);
  for (const width of [860, 1080]) {
    const media = block(utilities, new RegExp(`@media\\s*\\(\\s*width\\s*<=\\s*${width}px\\s*\\)\\s*\\{`));
    const name = `[@media(width<=${width}px)]:grid-cols-1`;
    assert.ok(media.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  for (const track of ['1.1', '1.15']) {
    assert.match(
      utilities,
      new RegExp(`grid-template-columns:\\s*minmax\\(0,\\s*${track.replace('.', '\\.')}fr\\)\\s+minmax\\(0,\\s*1fr\\)`)
    );
  }
  assert.doesNotMatch(utilities, /\.eg-live-band\s*\{/);
  assert.match(block(css, /@layer components\s*\{/), /\.eg-live-band/);
  assert.match(utilities, /grid-template-rows:\s*auto\s+clamp\(0px,\s*calc\(28\.125cqi\s*-\s*var\(--space-7\)\)/);
  assert.match(block(utilities, /\.bg-surface-2\s*\{/), /background-color:\s*var\(--color-surface-2\b/);
  assert.match(block(utilities, /\.object-cover\s*\{/), /object-fit:\s*cover/);
}

function assertNowStripConsumerCSS(css) {
  const start = cssRuleOpening('@layer utilities').exec(css)?.index ?? -1;
  assert.ok(start >= 0);
  const utilities = css.slice(start);
  const match = /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/.exec(utilities);
  assert.ok(match);
  let depth = 1;
  let end = match.index + match[0].length;
  for (; end < utilities.length && depth > 0; end++) {
    if (utilities[end] === '{') {
      depth++;
    } else if (utilities[end] === '}') {
      depth--;
    }
  }
  assert.equal(depth, 0);
  assert.ok(utilities.slice(match.index, end).includes(String.raw`.\[\@media\(width\<\=860px\)\]\:grid-cols-1`));
  assert.match(utilities, /border-bottom-width:\s*var\(--border-width[,)]/);
  assert.match(utilities, /border-bottom-style:\s*solid/);
  assert.doesNotMatch(utilities, /\.eg-now-strip\s*\{/);
  assert.match(css.slice(0, start), /\.eg-now-strip/);
}

function assertFooterConsumerCSS(css) {
  const start = cssRuleOpening('@layer utilities').exec(css)?.index ?? -1;
  assert.ok(start >= 0, 'Footer requires shipped utilities');
  let depth = 0;
  let end = css.indexOf('{', start);
  for (; end < css.length; end++) {
    if (css[end] === '{') {
      depth++;
    } else if (css[end] === '}' && --depth === 0) {
      end++;
      break;
    }
  }
  const utilities = css.slice(start, end);
  assert.doesNotMatch(utilities, /\.eg-footer(?:__[\w-]+)?\s*\{/);
  assert.match(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)/);
  assert.match(utilities, /border-top-style:\s*solid/);
  assert.match(utilities, /border-bottom-style:\s*solid/);
  assert.match(utilities, /border-(?:top|bottom)-width:\s*var\(--border-width[,)]/);
  // v0.4 (#561, #565): the Grafito wash with its reduced-transparency fallback, and the content wrapper utilities.
  for (const selector of [
    String.raw`.bg-surface-0\/50`,
    '.bg-none',
    String.raw`.\[\@media\(prefers-reduced-transparency\:reduce\)\]\:bg-surface-0`,
    '.box-border',
    '.w-full',
    '.mx-auto',
    String.raw`.max-w-\[var\(--content-max\)\]`,
    String.raw`.px-\[var\(--gutter\)\]`
  ]) {
    assert.ok(utilities.includes(selector), 'Missing Footer packed utility ' + selector);
  }
  assert.match(utilities, /prefers-reduced-transparency:\s*reduce/);
  assert.match(utilities, /max-width:\s*var\(--content-max\)/);
  assert.match(utilities, /padding-inline:\s*var\(--gutter\)/);
}

function assertTopBarConsumerCSS(css) {
  const start = cssRuleOpening('@layer utilities').exec(css)?.index ?? -1;
  assert.ok(start >= 0, 'Missing utilities layer');
  const utilities = css.slice(start);
  for (const selector of [
    String.raw`.\@container`,
    String.raw`.\@max-\[900px\]\:hidden`,
    String.raw`.\@max-\[900px\]\:block`,
    String.raw`.\[\@container_\(width\=900px\)\]\:hidden`,
    String.raw`.\[\@container_\(width\=900px\)\]\:block`,
    String.raw`.data-\[state\=glass\]\:bg-surface-overlay`,
    String.raw`.data-\[state\=glass\]\:border-border-hairline-strong`,
    String.raw`.data-\[state\=glass\]\:bg-none`,
    String.raw`.data-\[state\=transparent\]\:bg-transparent`,
    String.raw`.data-\[state\=transparent\]\:bg-none`,
    String.raw`.after\:h-\[calc\(var\(--space-1\)\*0\.625\)\]`,
    String.raw`.aria-\[current\=page\]\:after\:bg-bg-flood`,
    String.raw`.aria-\[current\=page\]\:font-\[var\(--text-label-default--font-weight\)\]`,
    String.raw`.aria-\[current\=page\]\:underline`,
    String.raw`.focus-visible\:outline-focus-ring`,
    String.raw`.after\:size-14`,
    '.min-h-14',
    '.min-w-14',
    '.wrap-anywhere',
    '.text-body-large',
    '.gap-8'
  ]) {
    assert.ok(utilities.includes(selector), 'Missing TopBar packed utility ' + selector);
  }
  assert.match(utilities, /@container\s*\(width\s*<\s*900px\)/);
  assert.match(utilities, /@container\s*\(width\s*=\s*900px\)/);
  assert.match(utilities, /prefers-reduced-transparency:\s*reduce/);
  assert.match(utilities, /var\(--color-surface-overlay[,)]/);
  assert.match(utilities, /var\(--color-surface-2[,)]/);
  assert.doesNotMatch(utilities, /\.eg-topbar(?:__[\w-]+)?\s*[{,]/);
  assert.match(css.slice(0, start), /\.eg-topbar/);
}

function assertPulsoTopBarCSS(css) {
  const root = ':root[data-eg-register=pulso]';
  const certified = `${root}[data-eg-pulso-glass=bounded]`;
  // #698 S1: glass applies by default inside the support gate; reduced transparency and forced colors override it.
  const reduced = '[@media(prefers-reduced-transparency:reduce)]';
  const either = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
  const support = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
  const scope = `[${root}_&]`;
  const state = 'data-[state=glass]';
  assertConsumerRule(
    css,
    `${scope}:max-w-[calc(var(--content-max)+2*var(--gutter))]`,
    `${root} &`,
    /max-width:\s*calc\(var\(--content-max\) \+ 2 \* var\(--gutter\)\)/
  );
  for (const [utility, declaration] of [
    ['border-b-alpha-red-22', /border-bottom-color:\s*var\(--color-alpha-red-22[,)]/],
    ['bg-primitive-neutral-950', /background-color:\s*var\(--color-primitive-neutral-950[,)]/],
    ['[backdrop-filter:none]', /backdrop-filter:\s*none;/]
  ]) {
    assertConsumerRule(css, `${scope}:${state}:${utility}`, `${root} &[data-state="glass"]`, declaration);
  }
  for (const [utility, declaration] of [
    ['bg-[color:var(--color-surface-pulso-topbar)]', /background-color:\s*var\(--color-surface-pulso-topbar\)/],
    [
      '[backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]',
      /backdrop-filter:\s*blur\(var\(--blur-glass\)\) saturate\(var\(--saturation-pulso-topbar\)\);/
    ]
  ]) {
    assertConsumerRule(
      css,
      `${support}:[${certified}_&]:${state}:${utility}`,
      `${certified} &[data-state="glass"]`,
      declaration
    );
  }
  // Reduced transparency restores the opaque fill and drops the filter; forced colors, alone or with it, restore
  // system paint on the same selector chain.
  for (const [gates, utility, declaration] of [
    [`${reduced}:${support}`, 'bg-primitive-neutral-950', /background-color:\s*var\(--color-primitive-neutral-950[,)]/],
    [`forced-colors:${support}`, 'bg-[color:Canvas]', /background-color:\s*Canvas/i],
    [`forced-colors:${reduced}:${support}`, 'bg-[color:Canvas]', /background-color:\s*Canvas/i],
    [`${either}:${support}`, '[backdrop-filter:none]', /backdrop-filter:\s*none;/]
  ]) {
    assertConsumerRule(
      css,
      `${gates}:[${certified}_&]:${state}:${utility}`,
      `${certified} &[data-state="glass"]`,
      declaration
    );
  }
  assert.doesNotMatch(
    css,
    /not\s*\(\s*prefers-reduced-transparency/,
    'The stylesheet must never negate the preference'
  );
}

function assertSectionShellConsumerCSS(css) {
  for (const selector of [
    String.raw`.min-h-\[var\(--section-min-height\)\]`,
    String.raw`.pt-\[calc\(var\(--nav-height\)\+var\(--space-8\)\)\]`,
    String.raw`.max-w-\[var\(--content-max\)\]`,
    String.raw`.px-\[var\(--gutter\)\]`,
    String.raw`.bg-\[image\:var\(--gradient-section-show\)\]`,
    String.raw`.\[\&\>\*\]\:w-auto`
  ]) {
    assert.ok(css.includes(selector), 'Missing SectionShell utility ' + selector);
  }
  assert.match(css, /prefers-reduced-transparency:\s*reduce/);
  const componentsLayer = cssRuleOpening('@layer components').exec(css)?.index ?? -1;
  const utilitiesLayer = cssRuleOpening('@layer utilities').exec(css)?.index ?? -1;
  assert.ok(componentsLayer >= 0 && utilitiesLayer > componentsLayer, 'Legacy section rules precede utility resets');
  assert.match(
    css.slice(componentsLayer, utilitiesLayer),
    /\.eg-section\s*\{[^}]*min-height:\s*var\(--section-min-height\)/
  );
  const utilities = css.slice(utilitiesLayer);
  assert.match(utilities, /\.min-h-0\s*\{[^}]*min-height:\s*(?:var\(--space-0\)|0(?:px)?)\s*;/);
  assert.match(utilities, /\.pt-8\s*\{[^}]*padding-top:\s*var\(--space-8\)/);
}

function assertCommunityMarkImage(document) {
  const card = document.getElementById('consumer-mark-image');
  assert.equal(card.tagName, 'ARTICLE');
  assert.equal(document.getElementById(card.getAttribute('aria-labelledby')).textContent, 'Packed image part');
  const slot = card.querySelector('.eg-community-card__band .eg-community-card__mark');
  assert.equal(slot.children.length, 1);
  const img = slot.firstElementChild;
  assert.ok(img.matches('img.eg-community-card__mark-image.object-contain'));
  assert.match(img.getAttribute('src'), /^data:image\/svg\+xml,/);
  assert.equal(img.getAttribute('width'), '64');
  assert.equal(img.getAttribute('height'), '42');
  assert.equal(img.getAttribute('alt'), '');
  assert.deepEqual(img.getAttributeNames().sort(), ['alt', 'class', 'height', 'src', 'width']);
}

function assertCommunityCardConsumerCSS(css) {
  // Preserve legacy component-layer CSS; the new recipe must add only scanned utilities.
  const opening = cssRuleOpening('@layer utilities').exec(css);
  assert.ok(opening, 'Packed CSS must contain its utilities layer');
  const utilities = css.slice(opening.index);
  assert.doesNotMatch(
    utilities,
    /\.eg-community-card(?:__[a-z-]+)?\s*[{,]/,
    'CommunityCard marker must not become a new utilities-layer CSS rule'
  );
  // Band Material styles and the supplied mark image cap ship as scanned token utilities (no stylesheet).
  for (const selector of [
    '.bg-surface-2',
    '.rounded-t-xl',
    '.border-b',
    '.ms-auto',
    '.max-h-16',
    '.max-w-full',
    '.object-contain',
    '.w-auto',
    '.h-auto',
    '.shrink-0',
    '.backdrop-filter-none',
    '.\\[\\&\\>img\\]\\:max-h-16',
    '.\\[\\&\\>img\\]\\:object-contain',
    '.text-title-section',
    '.text-body-default',
    '.mt-auto'
  ]) {
    assert.ok(css.includes(selector), 'Packed styles must retain CommunityCard utility ' + selector);
  }
  // The 48rem responsive padding ships as the owner-authorized local variants inside a real media query.
  const medium = /@media \(width\s*>=\s*48rem\)/.exec(css);
  assert.ok(medium, 'CommunityCard 48rem media query must be present');
  let depth = 0;
  let mediaEnd = medium.index;
  for (; mediaEnd < css.length; mediaEnd++) {
    if (css[mediaEnd] === '{') {
      depth++;
    } else if (css[mediaEnd] === '}' && --depth === 0) {
      mediaEnd++;
      break;
    }
  }
  const mediaBlock = css.slice(medium.index, mediaEnd);
  for (const selector of ['.min-\\[48rem\\]\\:p-8', '.min-\\[48rem\\]\\:px-8', '.min-\\[48rem\\]\\:py-5']) {
    assert.ok(mediaBlock.includes(selector), 'CommunityCard 48rem media query must retain ' + selector);
  }
  // Supplied mark image CSS emission: the consumer image keeps its aspect inside the token cap.
  assert.match(
    css,
    /\.\\\[\\\&\\\>img\\\]\\:object-contain[^{]*\{[^}]*object-fit:\s*contain/,
    'Mark image object-contain must emit under the token theme'
  );
}

const footerMottoUtility =
  '[:root[data-eg-register=pulso]_&>.eg-text]:[max-inline-size:min(100%,var(--container-footer-motto,100%))]';
const footerMottoSelector = `:root[data-eg-register=pulso] .${footerMottoUtility.replace(/[^\w-]/g, '\\$&')} > .eg-text`;

// Check the scoped delta in either consumer build, independent of layer block ordering.
function assertCommunityPulsoCSS(css) {
  const root = ':root[data-eg-register=pulso]';
  for (const [utility, declaration] of [
    ['border-0', /border-width:\s*0(?:px)?;/],
    ['h-auto', /height:\s*auto;/],
    ['bg-transparent', /background-color:\s*transparent;/],
    ['bg-none', /background-image:\s*none;/],
    ['shadow-none', /--tw-shadow:\s*0 0 #0000/],
    ['bg-primitive-neutral-950', /background-color:\s*var\(--color-primitive-neutral-950[,)]/],
    ['text-heading-section', /font-size:\s*var\(--text-heading-section[,)]/],
    ['leading-(--leading-pulso-community-title)', /line-height:\s*var\(--leading-pulso-community-title\)/],
    ['p-6', /padding:\s*var\(--space-6[,)]/]
  ]) {
    assertConsumerRule(css, `[${root}_&]:${utility}`, `${root} &`, declaration);
  }
  const host = '[data-eg-pulso-glass=bounded]';
  // #698 S1: glass applies by default inside the support gate; reduced transparency and forced colors override it.
  const support = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
  const glass = `${support}:[${root}_&:is(${host},${host}_*)]`;
  for (const [utility, declaration] of [
    ['bg-bg-glass', /background-color:\s*var\(--color-bg-glass[,)]/],
    ['backdrop-blur-[var(--blur-glass)]', /blur\(var\(--blur-glass\)\)/],
    ['shadow-[var(--shadow-card)]', /--tw-shadow:\s*var\(--shadow-card\)/]
  ]) {
    assertConsumerRule(css, `${glass}:${utility}`, `${root} &:is(${host}, ${host} *)`, declaration);
  }
  for (const [gates, utility, declaration] of [
    [
      '[@media(prefers-reduced-transparency:reduce)]',
      'bg-primitive-neutral-950',
      /background-color:\s*var\(--color-primitive-neutral-950[,)]/
    ],
    ['forced-colors', 'bg-[color:Canvas]', /background-color:\s*Canvas/i]
  ]) {
    assertConsumerRule(
      css,
      `${gates}:${support}:[${root}_&:is(${host},${host}_*)]:${utility}`,
      `${root} &:is(${host}, ${host} *)`,
      declaration
    );
  }
  for (const [utility, declaration] of [
    ['max-w-(--measure-pulso-community-copy)', /max-width:\s*var\(--measure-pulso-community-copy\)/],
    ['font-(weight:--text-body-muted--font-weight)', /font-weight:\s*var\(--text-body-muted--font-weight\)/],
    ['leading-(--leading-pulso-community-copy)', /line-height:\s*var\(--leading-pulso-community-copy\)/]
  ]) {
    assertConsumerRule(css, `[${root}_&>p]:${utility}`, `${root} & > p`, declaration);
  }
  const wide = /@media \(width\s*>\s*760px\)\s*\{/.exec(css);
  assert.ok(wide, 'CommunityCard wide layout must be gated above 760px');
  const start = wide.index + wide[0].length;
  let end = start;
  for (let depth = 1; depth > 0 && end < css.length; end++) {
    depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
  }
  const wideRules = css.slice(start, end - 1);
  assertConsumerRule(wideRules, `[@media(width>760px)]:[${root}_&]:p-8`, `${root} &`, /padding:\s*var\(--space-8[,)]/);
  assertConsumerRule(
    wideRules,
    `[@media(width>760px)]:[${root}_&]:min-h-[calc(var(--space-16)+var(--space-2))]`,
    `${root} &`,
    /min-height:\s*calc\(var\(--space-16\)\s*\+\s*var\(--space-2\)\)/
  );
}

const uiSourceDir = join(root, 'packages/ui/src');
const uiModulePaths = readdirSync(uiSourceDir, { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && /\.tsx?$/.test(file.name) && !/\.(?:d|stories|test)\.tsx?$/.test(file.name))
  .map((file) =>
    relative(uiSourceDir, join(file.parentPath, file.name))
      .split(sep)
      .join('/')
      .replace(/\.tsx?$/, '.js')
  )
  .filter((file) => !file.startsWith('test/'));

// Read only the graph reachable from the installed root, not orphaned files or dependencies.
// With preserveModulesRoot: 'src', each reachable JS file must map to an authored UI module.
const uiGraph = `
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const authoredModules = new Set(${JSON.stringify(uiModulePaths)});
export function readInstalledUiModules() {
  const entry = realpathSync(fileURLToPath(import.meta.resolve('@egdev/ui')));
  const dist = dirname(entry);
  const modules = new Map();
  const pending = [entry];
  while (pending.length) {
    const file = pending.pop();
    if (modules.has(file)) continue;
    const path = relative(dist, file).split(sep).join('/');
    assert.ok(authoredModules.has(path), 'UI must not bundle non-UI modules, including React: ' + path);
    const source = readFileSync(file, 'utf8');
    assert.ok(source.trim(), 'Empty packed UI module: ' + path);
    const imports = ts.preProcessFile(source, true).importedFiles.map(({ fileName }) => fileName);
    modules.set(file, { source, imports });
    for (const specifier of imports) {
      if (specifier.startsWith('./') || specifier.startsWith('../')) {
        pending.push(realpathSync(resolve(dirname(file), specifier)));
      }
    }
  }
  assert.ok(modules.size > 1, 'UI must ship separate modules reachable from its root');
  return [...modules.values()];
}
`;

const entries = `
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readInstalledUiModules } from './ui-graph.mjs';
const focusShadowDeclaration = ${focusShadowDeclaration};
const entry = fileURLToPath(import.meta.resolve('@egdev/ui'));
assert.ok(!realpathSync(entry).startsWith(${JSON.stringify(root)}), 'UI must be installed outside the workspace');
const ui = JSON.parse(readFileSync(resolve(dirname(entry), '../package.json'), 'utf8'));
const uiModules = readInstalledUiModules();
const accentEntry = fileURLToPath(import.meta.resolve('@egdev/tokens/accent'));
assert.ok(!realpathSync(accentEntry).startsWith(${JSON.stringify(root)}), 'Accent must be installed outside the workspace');
const { createAccentTheme } = await import('@egdev/tokens/accent');
const customAccent = createAccentTheme(' #123456 ');
const defaultAccent = createAccentTheme(null);
assert.equal(customAccent.normalizedAccent, '#123456');
assert.equal(customAccent.mode, 'custom');
assert.equal(defaultAccent.normalizedAccent, '#ff0036');
assert.equal(defaultAccent.mode, 'default');
assert.equal(defaultAccent.variables['--color-fg-brand-default'], 'var(--color-primitive-red-neon)');
assert.notEqual(customAccent.variables['--color-fg-brand-default'], defaultAccent.variables['--color-fg-brand-default']);
assert.deepEqual(Object.keys(customAccent.variables).sort(), Object.keys(defaultAccent.variables).sort());
assert.equal(Object.hasOwn(await import('@egdev/ui'), 'createAccentTheme'), false);

assert.equal(ui.exports['.'].import, './dist/index.js');
assert.equal(ui.exports['.'].types, './dist/index.d.ts');
assert.equal(ui.types, ui.exports['.'].types);
assert.ok(readFileSync(resolve(dirname(entry), 'index.d.ts'), 'utf8').trim(), 'Public declaration must be reachable');
assert.equal(ui.exports['./styles.css'], './dist/styles.css');
const styles = fileURLToPath(import.meta.resolve('@egdev/ui/styles.css'));
assert.ok(!realpathSync(styles).startsWith(${JSON.stringify(root)}), 'CSS must resolve outside the workspace');
const shippedStyles = readFileSync(styles, 'utf8');
assert.doesNotMatch(shippedStyles, /@(import|reference|source|tailwind|theme|custom-variant|apply)\\b/, 'Packed CSS must be ready for native consumption');
assert.ok(shippedStyles.includes('.eg-gauge-arc'), 'Packed styles must retain Gauge geometry');
assert.ok(shippedStyles.includes('.min-w-0'), 'Packed styles must retain the AspectRatio min-width guard');
assert.ok(uiModules.some(({ source }) => source.includes('eg-divider')), 'Packed JS must retain the Divider marker');
assert.ok(uiModules.some(({ source }) => source.includes('eg-terminal-card')), 'Packed JS must retain the TerminalCard marker');
assert.doesNotMatch(shippedStyles, /\\.eg-terminal-card__?[a-z]*\\s*[{,]/, 'TerminalCard marker must not become a shipped CSS rule');
assert.ok(uiModules.some(({ source }) => source.includes('eg-community-card')), 'Packed JS must retain the CommunityCard marker');
${cssBlock.toString()}
${cssRuleOpening.toString()}
${assertTopBarConsumerCSS.toString()}
assertTopBarConsumerCSS(shippedStyles);
${assertCommunityCardConsumerCSS.toString()}
assertCommunityCardConsumerCSS(shippedStyles);
${assertFooterConsumerCSS.toString()}
assertFooterConsumerCSS(shippedStyles);
${assertNotesBoardConsumerCSS.toString()}
assertNotesBoardConsumerCSS(shippedStyles);
${assertPixelConsumerCSS.toString()}
assertPixelConsumerCSS(shippedStyles);
${assertStepMeterConsumerCSS.toString()}
assertStepMeterConsumerCSS(shippedStyles);
${assertProseConsumerCSS.toString()}
assertProseConsumerCSS(shippedStyles);
${assertEmptyStateConsumerCSS.toString()}
assertEmptyStateConsumerCSS(shippedStyles);
${assertBreadcrumbConsumerCSS.toString()}
assertBreadcrumbConsumerCSS(shippedStyles);
${assertDetailHeaderCSS.toString()}
assertDetailHeaderCSS(shippedStyles);
${assertPaginationCSS.toString()}
assertPaginationCSS(shippedStyles);
${assertGridConsumerCSS.toString()}
assertGridConsumerCSS(shippedStyles);
${assertEmbedCSS.toString()}
assertEmbedCSS(shippedStyles);
${assertBlogGridConsumerCSS.toString()}
assertBlogGridConsumerCSS(shippedStyles);
${assertLiveBandConsumerCSS.toString()}
assertLiveBandConsumerCSS(shippedStyles);
${assertChapterBreakConsumerCSS.toString()}
assertChapterBreakConsumerCSS(shippedStyles);
${assertLabStageConsumerCSS.toString()}
assertLabStageConsumerCSS(shippedStyles);
${assertClosingConsumerCSS.toString()}
assertClosingConsumerCSS(shippedStyles);
${assertHeroConsumerCSS.toString()}
assertHeroConsumerCSS(shippedStyles);
${assertSectionNavConsumerCSS.toString()}
assertSectionNavConsumerCSS(shippedStyles);
${assertNowStripConsumerCSS.toString()}
assertNowStripConsumerCSS(shippedStyles);
${assertSectionShellConsumerCSS.toString()}
assertSectionShellConsumerCSS(shippedStyles);
${assertConsumerRule.toString()}
${assertTerminalCardConsumerCSS.toString()}
assertTerminalCardConsumerCSS(shippedStyles);
${assertArticleFeatureConsumerCSS.toString()}
assertArticleFeatureConsumerCSS(shippedStyles);
assert.doesNotMatch(shippedStyles, /\.eg-divider\s*[,{]/, 'Divider marker must not become a shipped CSS rule');
assert.ok(!shippedStyles.includes('.eg-visually-hidden'), 'VisuallyHidden must not add shipped CSS; Radix hides inline');
for (const utility of ['.flex-col', '.flex-nowrap', '.flex-row', '.flex-wrap', '.gap-0', '.gap-4', '.gap-6', '.items-stretch', '.items-start', '.justify-between']) {
  assert.ok(shippedStyles.includes(utility), 'Packed styles must retain layout utility ' + utility);
}
for (const utility of ['.text-title-section', '.text-title-hero', '.text-title-show', '.text-title-display', '.text-fg-brand-raised', '.text-fg-on-flood', 'text-shadow: var(--text-shadow-title-hero)', '.before\\\\:rotate-45']) {
  assert.ok(shippedStyles.includes(utility), 'Packed styles must retain typography utility ' + utility);
}
for (const utility of ['.text-body-default', '.text-body-large', '.text-body-muted', '.text-status-warning', '.text-status-danger', '.text-fg-on-flood']) {
  assert.ok(shippedStyles.includes(utility), 'Packed styles must retain body utility ' + utility);
}
for (const name of ['block', 'min-w-0', 'truncate', 'before:inline-block', 'before:me-2.5']) {
  const selector = '.' + name.replace(/[^a-zA-Z0-9_-]/g, (char) => String.fromCharCode(92) + char);
  assert.ok(shippedStyles.includes(selector), 'Packed styles must include Text truncation utility ' + name);
}
const floodMark = shippedStyles.match(/\\.before\\\\:bg-fg-on-flood::before\\s*\\{([^}]*)\\}/);
assert.match(floodMark?.[1] ?? '', /background-color:\\s*var\\(--color-fg-on-flood[,)]/);
const truncationStart = shippedStyles.indexOf('.truncate');
const truncationRule = shippedStyles.slice(truncationStart, truncationStart + 200).replaceAll(' ', '').replaceAll(String.fromCharCode(10), '');
for (const declaration of ['overflow:hidden', 'text-overflow:ellipsis', 'white-space:nowrap']) {
  assert.ok(truncationRule.includes(declaration), 'Packed truncation rule must include ' + declaration);
}
const compactRule = shippedStyles.match(/\\.text-heading-small\\s*\\{([^}]*)\\}/);
assert.ok(compactRule, 'Packed CSS must include compact heading metrics');
for (const [property, token] of [['font-size', '--text-heading-small'], ['line-height', '--text-heading-small--line-height'], ['font-weight', '--text-heading-small--font-weight'], ['letter-spacing', '--text-heading-small--letter-spacing']]) {
  const declaration = compactRule[1].split(';').find((value) => value.trim().startsWith(property + ':'));
  assert.ok(declaration?.includes('var(' + token), 'Packed compact metrics must include ' + property + ': ' + token);
}
const emphasisClass = '[&_strong]:[font-weight:var(--text-heading-small--font-weight)]';
const emphasisSelector = '.' + emphasisClass.replace(/[^a-zA-Z0-9_-]/g, (char) => String.fromCharCode(92) + char);
const emphasisIndex = shippedStyles.indexOf(emphasisSelector);
assert.ok(emphasisIndex >= 0, 'Packed CSS must retain the escaped strong selector');
assert.ok(shippedStyles.slice(emphasisIndex, emphasisIndex + 400).includes('font-weight: var(--text-heading-small--font-weight)'), 'Packed strong weight must use the token');
const pulsoMotto = ${JSON.stringify(footerMottoSelector)};
const scopedStyles = shippedStyles.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
assert.match(scopedStyles, cssRuleOpening(pulsoMotto), 'Packed CSS must retain the scoped Footer motto selector');
const uncomposed = scopedStyles
  .replace(cssRuleOpening(${JSON.stringify(heroCapSelector)}), '')
  .replace(cssRuleOpening(pulsoMotto), '');
assert.doesNotMatch(uncomposed, /\\.eg-(?:text|heading)\\s*[,{]/, 'Text/Heading markers must not become global shipped CSS rules');
${assertSurfaceCSS.toString()}
assertSurfaceCSS(shippedStyles);
${assertColorSwatchGroupCSS.toString()}
assertColorSwatchGroupCSS(shippedStyles);
${assertPopoverCSS.toString()}
assertPopoverCSS(shippedStyles);
${assertLinkCSS.toString()}
assertLinkCSS(shippedStyles);
${assertNavListCSS.toString()}
assertNavListCSS(shippedStyles);
${assertLanguageSwitcherCSS.toString()}
assertLanguageSwitcherCSS(shippedStyles);
${assertIndicatorConsumerCSS.toString()}
assertIndicatorConsumerCSS(shippedStyles);
${assertPanelConsumerCSS.toString()}
assertPanelConsumerCSS(shippedStyles);
${assertCollapsibleConsumerCSS.toString()}
assertCollapsibleConsumerCSS(shippedStyles);
${assertDialogConsumerCSS.toString()}
assertDialogConsumerCSS(shippedStyles);
assert.deepEqual(Object.keys(await import('@egdev/ui')).sort(), [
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
${assertCheckboxCSS.toString()}
assertCheckboxCSS(shippedStyles);
${assertButtonCSS.toString()}
${assertBadgeCSS.toString()}
assertBadgeCSS(shippedStyles);
${assertGaugeCSS.toString()}
${assertDividerCSS.toString()}
${assertSkeletonCSS.toString()}
${assertIconCSS.toString()}
${assertIconButtonCSS.toString()}
${assertSpinnerCSS.toString()}
${assertLogoCSS.toString()}
${assertStatusDotCSS.toString()}
${assertKbdCSS.toString()}
${assertAvatarCSS.toString()}
${assertSliderCSS.toString()}
${assertRadioGroupCSS.toString()}
${assertSwitchCSS.toString()}
${assertTooltipCSS.toString()}
${assertProgressBarCSS.toString()}
${assertTextareaCSS.toString()}
${assertInputCSS.toString()}
${assertDropzoneCSS.toString()}
${assertAttachmentFieldCSS.toString()}
${assertStatCSS.toString()}
${assertTimelineCSS.toString()}
${assertSectionHeaderCSS.toString()}
${assertSearchTriggerCSS.toString()}
${assertSocialLinksCSS.toString()}
${assertMenuCSS.toString()}
assertMenuCSS(shippedStyles);
${assertFieldMessageCSS.toString()}
assertFieldMessageCSS(shippedStyles);
${assertTabsCSS.toString()}
${assertNoticeCSS.toString()}
assertNoticeCSS(shippedStyles);
${assertToastCSS.toString()}
assertToastCSS(shippedStyles);
${assertPullQuoteCSS.toString()}
${assertPageHeaderCSS.toString()}
assertPageHeaderCSS(shippedStyles);
${assertButtonGroupCSS.toString()}
assertButtonGroupCSS(shippedStyles);
${assertCountdownCSS.toString()}
${assertModuleCardCSS.toString()}
assertModuleCardCSS(shippedStyles);
${assertProjectCardCSS.toString()}
assertProjectCardCSS(shippedStyles);
${assertFieldCSS.toString()}
assertFieldCSS(shippedStyles);
${assertMeterRowCSS.toString()}
assertMeterRowCSS(shippedStyles);
assertCountdownCSS(shippedStyles);
${assertCarouselCSS.toString()}
assertCarouselCSS(shippedStyles);
assertDropzoneCSS(shippedStyles);
assertAttachmentFieldCSS(shippedStyles);
${assertShortcutRecorderCSS.toString()}
assertShortcutRecorderCSS(shippedStyles);
assertStatCSS(shippedStyles);
assertSectionHeaderCSS(shippedStyles);
${assertListItemCSS.toString()}
assertListItemCSS(shippedStyles);
assertSearchTriggerCSS(shippedStyles);
assertTimelineCSS(shippedStyles);
assertSocialLinksCSS(shippedStyles);
assertTabsCSS(shippedStyles);
assertPullQuoteCSS(shippedStyles);
assertIconButtonCSS(shippedStyles);
${assertToggleCSS.toString()}
${assertChipCSS.toString()}
${assertSelectCSS.toString()}
assertSelectCSS(shippedStyles);
assertButtonCSS(shippedStyles);
assertAvatarCSS(shippedStyles);
${assertAppIconCSS.toString()}
assertAppIconCSS(shippedStyles);
assertGaugeCSS(shippedStyles);
assertIconCSS(shippedStyles);
assertDividerCSS(shippedStyles, uiModules);
assertSkeletonCSS(shippedStyles);
assertSpinnerCSS(shippedStyles);
assertLogoCSS(shippedStyles);
assertStatusDotCSS(shippedStyles);
assertKbdCSS(shippedStyles);
assertSliderCSS(shippedStyles);
assertRadioGroupCSS(shippedStyles);
assertSwitchCSS(shippedStyles);
assertTooltipCSS(shippedStyles);
assertProgressBarCSS(shippedStyles);
assertTextareaCSS(shippedStyles);
assertInputCSS(shippedStyles);
assertToggleCSS(shippedStyles);
assertChipCSS(shippedStyles);
${assertLabelCSS.toString()}
assertLabelCSS(shippedStyles);
const theme = readFileSync(fileURLToPath(import.meta.resolve('@egdev/tokens/theme.css')), 'utf8');
for (const [, token] of theme.matchAll(/(--[\\w-]+)\\s*:/g)) {
  assert.doesNotMatch(shippedStyles, new RegExp(token + '\\\\s*:'), 'UI must not redefine canonical token ' + token);
}
const local = createRequire(import.meta.url);
const fromUI = createRequire(entry);
for (const name of ['react', 'react-dom']) {
  assert.equal(realpathSync(local.resolve(name)), realpathSync(fromUI.resolve(name)), name + ' must have one physical instance');
}
assert.ok(uiModules.some(({ imports }) => imports.some((specifier) => /^react($|\\/)/.test(specifier))), 'UI must import external React');
console.log(JSON.stringify({ ui: ui.version, react: (await import('react')).version, dedup: ['react', 'react-dom'], externalReact: true }));
`;

function assertLanguageSwitcherCSS(css) {
  assert.ok(css.includes(String.raw`.group-aria-\[current\=true\]\/language-link\:block`));
  assert.ok(css.includes(String.raw`.forced-colors\:group-focus-visible\/language-link\:underline`));
  assert.match(css, /\.min-w-14\s*\{[^}]*min-width:\s*var\(--space-14[,)]/);
  assert.match(css, /\.wrap-anywhere\s*\{[^}]*overflow-wrap:\s*anywhere/);
}

function assertLanguageSwitcherMarkup(root) {
  const group = root.querySelector('div.eg-language-switcher[role="group"][aria-label="Language"]');
  assert.ok(group);
  assert.equal(group.id, 'packed-languages');
  assert.deepEqual(
    [...group.querySelectorAll('ul > li > a')].map((a) =>
      ['href', 'lang', 'hreflang', 'aria-current'].map((key) => a.getAttribute(key))
    ),
    [
      ['#en', 'en-GB', 'en-GB', 'true'],
      ['#fr', 'en-GB', 'fr-FR', null]
    ]
  );
  assert.equal(group.querySelectorAll('svg[aria-hidden="true"]').length, 1);
  return group;
}

function assertNavListCSS(css) {
  for (const selector of [
    '.w-75',
    '.text-nav-row',
    '.text-nav-group',
    '.text-nav-count',
    String.raw`.group-data-\[state\=closed\]\/nav-trigger\:-rotate-90`,
    String.raw`.hover\:bg-surface-2`,
    '.border-transparent',
    '.border-bg-flood',
    '.shadow-edge',
    String.raw`.group-aria-\[current\=page\]\/nav-link\:block`,
    String.raw`.group-aria-\[current\=true\]\/nav-link\:block`,
    String.raw`.aria-\[current\=true\]\:text-fg-default`,
    String.raw`.font-\[family-name\:inherit\]`,
    '.border-0',
    '.bg-transparent',
    '.text-start',
    '.w-full',
    String.raw`.focus-visible\:outline-\[var\(--color-focus-ring-inverse\)\]`,
    String.raw`.motion-reduce\:transform-none`
  ]) {
    assert.ok(css.includes(selector), 'Missing NavList/Sidebar utility ' + selector);
  }
  assert.match(css, /outline-color:\s*var\(--color-focus-ring-inverse[,)]/);
  assert.match(css, /outline-width:\s*var\(--focus-width[,)]/);
  for (const [property, multiplier] of [
    ['min-width', '7.5'],
    ['padding-inline', '2.5'],
    ['padding-block', '2.1875'],
    ['padding-block', '1.5625'],
    ['margin-top', '5.625'],
    ['margin-bottom', '1.875'],
    ['gap', '3.125'],
    ['border-inline-start-width', '0.625'],
    ['width', '75']
  ]) {
    const factor = multiplier === '0.625' ? '0?\\.625' : multiplier.replace('.', '\\.');
    assert.match(css, new RegExp(property + ':\\s*calc\\(var\\(--space-1\\)\\s*\\*\\s*' + factor + '\\)'));
  }
  assert.match(css, /border-color:\s*var\(--color-bg-flood[,)]/);
  assert.match(css, /background-color:\s*var\(--color-surface-2[,)]/);
  assert.match(css, /:nth-child\(1\s+of\s+\[data-nav-group\]\)/);
  assert.match(css, /margin-top:\s*calc\(var\(--space-1\)\s*\*\s*1\.25\)/);
  assert.doesNotMatch(css, /\.eg-nav-list\s*\{/);
}

function assertCarouselCSS(css) {
  for (const selector of [
    '.basis-full',
    '.snap-x',
    '.snap-mandatory',
    '.snap-center',
    '.scroll-auto',
    '.overflow-x-auto',
    '.gap-0',
    '.p-0',
    String.raw`.\[scrollbar-width\:none\]`,
    String.raw`.\[\&\:\:-webkit-scrollbar\]\:hidden`,
    String.raw`.focus-visible\:outline-solid`,
    String.raw`.focus-visible\:outline-\(length\:--focus-width\)`,
    String.raw`.focus-visible\:outline-focus-ring`,
    String.raw`.focus-visible\:-outline-offset-\(--focus-width\)`,
    String.raw`.group-data-\[state\=dragging\]\:snap-none`,
    String.raw`.group-data-\[state\=dragging\]\:cursor-grabbing`,
    String.raw`.focus-visible\:shadow-\[var\(--shadow-focus\)\]`,
    // v0.4 current-slide emphasis (#557): padding, reserved frame, attribute-gated paint, motion and forced colours.
    '.px-6',
    '.pt-5',
    '.pb-7',
    '.rounded-xl',
    '.border-solid',
    '.border-transparent',
    String.raw`.aria-\[current\=true\]\:border-border-brand[aria-current="true"]`,
    String.raw`.aria-\[current\=true\]\:shadow-\[var\(--shadow-glow-base\)\][aria-current="true"]`,
    String.raw`.aria-\[current\=true\]\:focus-visible\:shadow-\[var\(--shadow-focus\)\,var\(--shadow-glow-base\)\][aria-current="true"]:focus-visible`,
    String.raw`.transition-\[border-color\,box-shadow\]`,
    String.raw`.focus-visible\:transition-none:focus-visible`,
    String.raw`.motion-reduce\:transition-none`,
    String.raw`.forced-colors\:aria-\[current\=true\]\:outline-solid[aria-current="true"]`,
    String.raw`.forced-colors\:aria-\[current\=true\]\:outline-\(length\:--focus-width\)[aria-current="true"]`,
    String.raw`.forced-colors\:aria-\[current\=true\]\:outline-\[color\:Highlight\][aria-current="true"]`,
    String.raw`.basis-\(--eg-carousel-rail-basis\)`,
    String.raw`.\[\&\>\*\+\*\]\:ms-7`,
    String.raw`.not-empty\:before\:flex-`,
    String.raw`.not-empty\:after\:flex-`,
    String.raw`.forced-colors\:focus-visible\:outline-offset-\(--focus-width\)`
  ]) {
    assert.ok(css.includes(selector), 'Missing Carousel utility ' + selector);
  }
  assert.match(css, /mask-image:\s*var\(--mask-pulso-rail-edge,/);
  assert.match(css, /perspective:\s*1400px/);
  assert.match(css, /transform-style:\s*preserve-3d/);
  assert.match(css, /translateZ\([^;{}]*var\(--eg-rail-ad\)[^;{}]*rotateY\([^;{}]*var\(--eg-rail-d\)/);
  assert.match(css, /--eg-carousel-rail-basis:\s*min\([^;]+var\(--space-20\)[^;]+var\(--space-24\)/);
  assert.match(css, /flex-basis:\s*var\(--eg-carousel-rail-basis\)/);
  assert.match(css, /gap:\s*var\(--space-7[,)]/);
  assert.match(css, /scrollbar-width:\s*none/);
  assert.match(css, /::-webkit-scrollbar[^{}]*\{[^{}]*display:\s*none/);
  assert.match(css, /outline-offset:\s*calc\(var\(--focus-width\)\s*\*\s*-1\)/);
  assert.match(css, /padding-top:\s*var\(--space-5[,)]/);
  assert.match(css, /padding-bottom:\s*var\(--space-7[,)]/);
  assert.match(css, /border-radius:\s*var\(--radius-xl[,)]/);
  assert.match(css, /--tw-shadow:\s*var\(--shadow-focus\),\s*var\(--shadow-glow-base\)/);
  assert.match(
    css,
    /\.aria-\\\[current\\=true\\\]\\:border-border-brand\[aria-current="true"\]\s*\{[^}]*border-color:\s*var\(--color-border-brand[,)]/
  );
  assert.match(css, /outline-color:\s*highlight/i);
}

function assertLinkCSS(css) {
  const components = cssBlock(css, cssRuleOpening('@layer components'));
  const glyph = String.raw`\.eg-icon:where\(:not\(\.eg-link\.eg-btn\s*>\s*\.eg-btn__icon\s+\*\)\)`;
  const motion = new RegExp(
    String.raw`(?<=^|[{};])\s*\.eg-link:hover\s+${glyph}\s*,\s*\.eg-link\.is-hover\s+${glyph}\s*\{\s*transform:\s*translate\(2px,\s*-2px\);?\s*\}`
  );
  assert.match(components, motion, 'Packed Link motion must guard both selectors in the components layer');
  for (const selector of [
    '.border-0',
    '.text-link-default',
    '.text-fg-default',
    '.decoration-fg-brand-default',
    '.text-label-default',
    '.underline',
    String.raw`.underline-offset-\(--space-1\)`,
    '.cursor-pointer',
    '.transform-none',
    '.pb-0',
    '.transition-colors',
    String.raw`.transition-\[translate\]`,
    String.raw`.duration-\(--duration-fast\)`,
    String.raw`.ease-\(--ease-out\)`,
    String.raw`.hover\:no-underline`,
    String.raw`.motion-safe\:group-hover\/link\:translate-x-1`,
    String.raw`.motion-reduce\:translate-none`,
    String.raw`.motion-reduce\:transition-none`,
    String.raw`.focus-visible\:\[box-shadow\:var\(--shadow-focus\)\]`,
    String.raw`.focus-visible\:rounded-sm`
  ]) {
    assert.ok(css.includes(selector), 'Missing Link utility ' + selector);
  }
  assert.match(css, /\.decoration-fg-brand-default\s*\{[^}]*text-decoration-color:\s*var\(--color-fg-brand-default/);
  assert.match(css, /\.transform-none\s*\{[^}]*transform:\s*none/);
  assert.match(css, /translate:\s*var\(--tw-translate-x\) var\(--tw-translate-y\)/);
  assert.match(css, /transition-property:\s*translate/);
  assert.match(css, /transition-duration:\s*var\(--duration-fast\)/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*no-preference\)/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
}

function assertComposedButtonLinkDOM(section) {
  const anchors = [...section.querySelectorAll('a')];
  assert.equal(anchors.length, 2);
  for (const [index, position] of ['start', 'end'].entries()) {
    const anchor = anchors[index];
    assert.equal(anchor.parentElement, section);
    assert.ok(anchor.matches('a.eg-btn.eg-link:not([role]):not([tabindex])'));
    assert.equal(anchor.getAttribute('href'), '#guide-' + position);
    assert.equal(anchor.getAttribute('target'), '_blank');
    assert.equal(anchor.rel, 'author noopener noreferrer');
    assert.equal(anchor.textContent.trim(), 'Read the ' + position + ' guide (new window)');
    const slot = anchor.querySelector(':scope > .eg-btn__icon[aria-hidden="true"]');
    assert.ok(slot?.querySelector('svg.eg-icon[aria-hidden="true"][focusable="false"]'));
    assert.equal(anchor.querySelectorAll('svg').length, 1, 'Link must not add its own arrow');
  }
  return anchors;
}

function assertListItemCSS(css) {
  for (const selector of [
    String.raw`.data-\[state\=new\]\:bg-\[image\:var\(--gradient-post-new\)\]`,
    String.raw`.data-\[state\=failed\]\:border-status-danger\/40`,
    String.raw`.data-\[state\=done\]\:bg-none`,
    String.raw`.data-\[state\=off\]\:shadow-none`,
    String.raw`.data-\[state\=empty\]\:focus-visible\:shadow-focus`,
    String.raw`.data-\[state\=empty\]\:disabled\:opacity-45`,
    String.raw`.group-data-\[state\=dragging\]\/list-item\:opacity-50`,
    String.raw`.data-\[variant\=row\]\:flex-wrap`,
    String.raw`.data-\[variant\=editorial\]\:flex-row`,
    String.raw`.data-\[variant\=editorial-divided\]\:data-\[state\=default\]\:bg-none`,
    String.raw`.data-\[variant\=editorial-divided\]\:data-\[state\=default\]\:shadow-none`,
    String.raw`.data-\[variant\=editorial-divided\]\:data-\[state\=default\]\:border-b`,
    String.raw`.data-\[state\=default\]\:data-\[variant\=editorial\]\:\[\&\:is\(a\)\]\:hover\:border-border-brand`,
    String.raw`.data-\[state\=default\]\:data-\[variant\=editorial-divided\]\:\[\&\:is\(a\)\]\:hover\:bg-surface-2`,
    String.raw`.data-\[variant\=editorial\]\:\[\&\:is\(a\)\]\:focus-visible\:shadow-focus`,
    String.raw`.data-\[variant\=editorial\]\:duration-\(--duration-fast\)`,
    String.raw`.data-\[variant\=editorial\]\:ease-\(--ease-out\)`,
    String.raw`.data-\[variant\=editorial\]\:motion-reduce\:transition-none`,
    String.raw`.data-\[variant\=editorial\]\:\[\&\:is\(a\)\]\:no-underline`,
    String.raw`.data-\[variant\=editorial-divided\]\:\[\&\:is\(a\)\]\:no-underline`,
    String.raw`.group-data-\[size\=sm\]\/list-item\:w-\[var\(--space-16\)\]`
  ]) {
    assert.ok(css.includes(selector), 'Missing packed ListItem utility ' + selector);
  }
  assert.match(css, /calc\(var\(--space-20\)\s*\+\s*var\(--space-2\)\)/);
}

function assertNowCardDate(document) {
  const card = document.getElementById('now-card-date');
  const footer = card.querySelector('.eg-now-card__foot');
  const detail = footer.querySelector('.eg-now-card__detail');
  const actions = [...card.querySelectorAll('a[href], button, [tabindex]')];
  assert.equal(detail.textContent, 'Next: Thu, Nov 5, 2026 at 18:00 UTC');
  assert.equal(detail.querySelector('b > time')?.dateTime, '2026-11-05T18:00:00Z');
  assert.equal(actions.length, 1, 'The icon-only link is the only tab stop');
  const [link] = actions;
  assert.equal(detail.nextElementSibling, link);
  assert.equal(link.getAttribute('href'), '#stream');
  assert.equal(link.tabIndex, 0);
  assert.equal(link.textContent, 'Open stream');
  assert.equal(link.querySelector('svg')?.getAttribute('aria-hidden'), 'true');
  return link;
}

const ssr = `
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { JSDOM } from ${JSON.stringify(import.meta.resolve('jsdom'))};
import { AspectRatio, Divider, Gauge } from '@egdev/ui';
import { CommunityCardSamples, ShortcutRecorderSample } from './consumer.ts';
const shortcut = new JSDOM(renderToString(createElement(ShortcutRecorderSample)));
try {
  const doc = shortcut.window.document;
  const root = doc.querySelector('.eg-shortcut-recorder');
  assert.ok(root.classList.contains('mt-2'));
  assert.equal(root.getAttribute('data-state'), 'idle');
  assert.equal(root.hasAttribute('aria-describedby'), false);
  assert.deepEqual([...root.querySelectorAll('kbd')].map(({ textContent }) => textContent), ['Ctrl', 'Shift', 'K']);
  const [record, clear] = root.querySelectorAll('button');
  assert.equal(record.id, 'packed-shortcut');
  assert.equal(doc.querySelector('label').htmlFor, record.id);
  assert.equal(doc.querySelector('label').textContent, 'Quick menu shortcut');
  assert.deepEqual(
    record.getAttribute('aria-describedby').split(' ').map((id) => doc.getElementById(id).textContent),
    ['Extra guidance.', 'Use an available binding.', 'Escape cancels recording.', 'Ctrl Shift K']
  );
  assert.equal(clear.textContent, 'Remove binding');
  assert.equal(clear.hasAttribute('aria-describedby'), false);
} finally { shortcut.window.close(); }
${assertCommunityMarkImage.toString()}
const communityMarkup = new JSDOM(renderToString(createElement(CommunityCardSamples)));
try { assertCommunityMarkImage(communityMarkup.window.document); }
finally { communityMarkup.window.close(); }
const { ColorSwatchGroupSamples, compactColorSwatchGroupSample } = await import('./consumer.ts');
const { ComposedButtonLinkSamples } = await import('./consumer.ts');
${assertComposedButtonLinkDOM.toString()}
const composedLinkDOM = new JSDOM(renderToString(createElement(ComposedButtonLinkSamples)));
try {
  assertComposedButtonLinkDOM(composedLinkDOM.window.document.querySelector('section'));
} finally {
  composedLinkDOM.window.close();
}
const colorSwatchDOM = new JSDOM(renderToString(createElement(ColorSwatchGroupSamples)));
try {
  const doc = colorSwatchDOM.window.document;
  const root = doc.querySelector('fieldset.eg-color-swatch-group');
  assert.ok(root);
  assert.equal(root.id, 'packed-color-swatches');
  assert.equal(root.getAttribute('dir'), 'rtl');
  const group = root.querySelector('[role="radiogroup"]');
  const legend = root.querySelector('legend');
  assert.equal(legend.textContent, 'Accent');
  assert.equal(group.getAttribute('aria-labelledby'), legend.id);
  assert.equal(group.getAttribute('dir'), 'rtl');
  const radios = [...group.querySelectorAll('[role="radio"]')];
  assert.equal(radios.length, 2);
  assert.deepEqual(radios.map((radio) => radio.getAttribute('aria-checked')), ['true', 'false']);
  assert.equal(radios[1].disabled, true);
  const input = root.querySelector('input[type="color"]');
  assert.ok(input);
  assert.equal(group.contains(input), false);
  assert.equal(doc.querySelector('label[for="' + input.id + '"]').textContent, 'Custom color');
  assert.equal(input.value, '#aa00bb');
  assert.match(root.querySelector('output').textContent, /Accent.*#aa00bb/);
  assert.equal(root.querySelector('output').getAttribute('aria-live'), 'polite');
  assert.equal(root.querySelector('output').classList.contains('sr-only'), false);
  assert.ok(group.classList.contains('gap-3'));
  assert.ok(radios[0].classList.contains('size-14'));
  const patches = [...root.querySelectorAll('[style]')].filter((node) => node.style.getPropertyValue('--eg-swatch-color'));
  assert.deepEqual(patches.map((node) => node.style.getPropertyValue('--eg-swatch-color')), ['#aa00bb', '#001122']);
  for (const patch of patches) {
    assert.equal(patch.getAttribute('aria-hidden'), 'true');
    assert.ok(patch.classList.contains('bg-[color:var(--eg-swatch-color)]'));
    assert.ok(patch.classList.contains('size-12'));
  }
  assert.ok(!root.textContent.includes('Unsafe') && !root.textContent.includes('Duplicate'));
} finally { colorSwatchDOM.window.close(); }
const compactSwatchDOM = new JSDOM(renderToString(createElement(compactColorSwatchGroupSample)));
try {
  const root = compactSwatchDOM.window.document.getElementById('packed-compact-color-swatches');
  const group = root.querySelector('[role="radiogroup"]');
  const radio = group.querySelector('[role="radio"]');
  assert.ok(group.classList.contains('gap-2'));
  assert.ok(group.parentElement.classList.contains('gap-2'));
  assert.ok(radio.classList.contains('size-12'));
  assert.ok(radio.querySelector('[style]').classList.contains('size-10'));
  const output = root.querySelector('output');
  assert.equal(output.textContent, 'Accent: #aa00bb');
  assert.equal(output.getAttribute('aria-live'), 'polite');
  assert.equal(output.hasAttribute('aria-hidden'), false);
  assert.ok(output.classList.contains('sr-only'));
} finally { compactSwatchDOM.window.close(); }
const { AppIconSamples } = await import('./consumer.ts');
const appIconDocument = new JSDOM(renderToString(createElement(AppIconSamples, { src: 'logo.png' })));
for (const [size, utility] of [['sm', 'size-8'], ['md', 'size-10'], ['lg', 'size-12']]) {
  const icon = appIconDocument.window.document.getElementById('app-icon-' + size);
  assert.equal(icon.getAttribute('role'), 'img');
  assert.equal(icon.getAttribute('aria-label'), 'Application');
  assert.ok(icon.classList.contains(utility) && icon.classList.contains('eg-app-icon') && icon.classList.contains('eg-surface'));
  assert.equal(icon.textContent, 'AB');
  assert.equal(icon.firstElementChild.getAttribute('aria-hidden'), 'true');
  assert.equal(icon.querySelector('img'), null);
  assert.equal(icon.hasAttribute('tabindex'), false);
}
assert.equal(appIconDocument.window.document.getElementById('app-icon-decorative').getAttribute('aria-hidden'), 'true');
appIconDocument.window.close();
const { PixelSamples } = await import('./consumer.ts');
const pixelDocument = new JSDOM(renderToString(createElement(PixelSamples)));
const pixels = [...pixelDocument.window.document.querySelectorAll('span.eg-pixel')];
assert.deepEqual(pixels.map((pixel) => pixel.getAttribute('data-state')), ['idle', 'past', 'active']);
for (const pixel of pixels) {
  assert.equal(pixel.getAttribute('aria-hidden'), 'true');
  assert.equal(pixel.childNodes.length, 0);
  assert.equal(pixel.hasAttribute('role'), false);
}
pixelDocument.window.close();
const { StepMeterSamples } = await import('./consumer.ts');
const stepMeterDocument = new JSDOM(renderToString(createElement(StepMeterSamples)));
const stepMeters = [...stepMeterDocument.window.document.querySelectorAll('span.eg-step-meter')];
assert.deepEqual(stepMeters.map((meter) => meter.getAttribute('aria-label')), ['High progress', 'Full progress', 'Fractional progress']);
assert.deepEqual(stepMeters.map((meter) => meter.children.length), [4, 6, 10]);
assert.deepEqual(stepMeters.map((meter) => [...meter.children].filter((step) => step.getAttribute('data-state') === 'filled').length), [3, 6, 2]);
assert.equal(stepMeters[0].getAttribute('id'), 'packed-step-meter');
assert.equal(stepMeters[0].getAttribute('aria-describedby'), 'packed-hint');
assert.ok(stepMeters[0].classList.contains('ms-auto'));
for (const meter of stepMeters) {
  assert.equal(meter.getAttribute('role'), 'img');
  assert.equal(meter.hasAttribute('data-state'), false);
  assert.equal(meter.hasAttribute('tabindex'), false);
  for (const step of meter.children) {
    assert.equal(step.tagName, 'SPAN');
    assert.ok(step.classList.contains('eg-step-meter__step'));
    assert.equal(step.childNodes.length, 0);
    assert.equal(step.hasAttribute('role'), false);
  }
}
stepMeterDocument.window.close();
const { ProseSamples } = await import('./consumer.ts');
const proseDocument = new JSDOM(renderToString(createElement(ProseSamples)));
const proseRoots = [...proseDocument.window.document.querySelectorAll('div.eg-prose')];
assert.equal(proseRoots.length, 2);
const [proseRaised, proseDefault] = proseRoots;
assert.equal(proseRaised.getAttribute('id'), 'packed-prose');
assert.equal(proseRaised.getAttribute('lang'), 'en');
for (const name of ['mx-auto', 'max-w-prose', 'text-body-default', '[&_code:not(pre_code)]:text-fg-brand-raised']) {
  assert.ok(proseRaised.classList.contains(name), name);
}
for (const name of ['max-w-prose', 'text-body-large', '[&_code:not(pre_code)]:text-fg-brand-default']) {
  assert.ok(proseDefault.classList.contains(name), name);
}
for (const root of proseRoots) {
  for (const attribute of ['role', 'tabindex', 'data-state', 'aria-label', 'aria-labelledby', 'size', 'tone']) {
    assert.equal(root.hasAttribute(attribute), false, attribute);
  }
}
assert.deepEqual([...proseRaised.children].map((node) => node.tagName), ['H2', 'P']);
assert.equal(proseRaised.querySelector('a[href="#packed"]').textContent, 'a link');
proseDocument.window.close();
const { EmptyStateSamples } = await import('./consumer.ts');
const emptyStateDocument = new JSDOM(renderToString(createElement(EmptyStateSamples)));
const emptyStateRoots = [...emptyStateDocument.window.document.querySelectorAll('div.eg-empty-state')];
assert.equal(emptyStateRoots.length, 4);
const [emptyFull, emptyTitleOnly, emptyLink, emptyBlankDescription] = emptyStateRoots;
assert.equal(emptyFull.getAttribute('id'), 'packed-empty');
assert.equal(emptyFull.getAttribute('lang'), 'en');
assert.equal(emptyFull.getAttribute('aria-describedby'), 'packed-hint');
assert.ok(emptyFull.classList.contains('mt-6'));
assert.deepEqual([...emptyFull.children].map((node) => node.tagName), ['SPAN', 'H2', 'P', 'DIV']);
assert.equal(emptyFull.children[0].getAttribute('aria-hidden'), 'true');
assert.ok(emptyFull.children[0].querySelector('svg.eg-icon.size-7'));
assert.equal(emptyFull.querySelector('h2').textContent, 'No posts match');
assert.equal(emptyFull.querySelector('button').textContent, 'Clear filters');
assert.deepEqual([...emptyTitleOnly.children].map((node) => node.tagName), ['H3']);
assert.deepEqual([...emptyLink.children].map((node) => node.tagName), ['SPAN', 'H3', 'DIV']);
assert.ok(emptyLink.querySelector('a[href="#all-posts"]').textContent.includes('Browse all posts'));
assert.deepEqual([...emptyBlankDescription.children].map((node) => node.tagName), ['H3']);
for (const root of emptyStateRoots) {
  for (const attribute of ['role', 'title', 'tabindex', 'aria-label', 'aria-labelledby', 'aria-live', 'data-state']) {
    assert.equal(root.hasAttribute(attribute), false, attribute);
  }
}
emptyStateDocument.window.close();
const { BreadcrumbSamples } = await import('./consumer.ts');
const breadcrumbDocument = new JSDOM(renderToString(createElement(BreadcrumbSamples)));
const breadcrumbRoots = [...breadcrumbDocument.window.document.querySelectorAll('nav.eg-breadcrumb')];
assert.equal(breadcrumbRoots.length, 4);
const [trailFull, trailSingle, trailTrailingHref, trailLong] = breadcrumbRoots;
assert.equal(trailFull.getAttribute('aria-label'), 'Breadcrumb');
assert.equal(trailFull.getAttribute('id'), 'packed-trail');
assert.equal(trailFull.getAttribute('lang'), 'en');
assert.equal(trailFull.getAttribute('aria-describedby'), 'packed-hint');
assert.ok(trailFull.classList.contains('mt-6'));
assert.deepEqual([...trailFull.children].map((node) => node.tagName), ['OL']);
assert.equal(trailFull.querySelectorAll('ol > li').length, 3);
assert.deepEqual([...trailFull.querySelectorAll('a')].map((link) => link.getAttribute('href')), ['#home', '#editorial']);
assert.equal(trailFull.querySelectorAll('[aria-current]').length, 1);
assert.equal(trailFull.querySelector('span[aria-current="page"]').textContent, 'Post title');
assert.equal(trailFull.querySelectorAll('svg[aria-hidden="true"][focusable="false"]').length, 2);
assert.equal(trailFull.textContent, 'HomeEditorialPost title');
assert.equal(trailSingle.querySelectorAll('li').length, 1);
assert.equal(trailSingle.querySelectorAll('a, svg').length, 0);
assert.equal(trailSingle.querySelector('span[aria-current="page"]').textContent, 'Home');
assert.equal(trailTrailingHref.querySelectorAll('a').length, 1);
assert.equal(trailTrailingHref.querySelector('a[href="#ignored"]'), null);
assert.equal(trailTrailingHref.querySelector('span[aria-current="page"]').textContent, 'Post title');
assert.equal(trailLong.querySelectorAll('ol > li').length, 5);
assert.equal(trailLong.querySelectorAll('svg').length, 4);
assert.equal(trailLong.querySelectorAll('a').length, 4);
for (const root of breadcrumbRoots) {
  for (const attribute of ['role', 'aria-labelledby', 'tabindex', 'data-state', 'style']) {
    assert.equal(root.hasAttribute(attribute), false, attribute);
  }
}
breadcrumbDocument.window.close();
const { DetailHeaderSamples } = await import('./consumer.ts');
const detailHeaderDocument = new JSDOM(renderToString(createElement(DetailHeaderSamples)));
const detailHeaderRoots = [...detailHeaderDocument.window.document.querySelectorAll('.eg-detail-header')];
assert.equal(detailHeaderRoots.length, 5);
const [headerFull, headerTitleOnly, headerLocalized, headerFacts, headerInvalid] = detailHeaderRoots;
for (const root of detailHeaderRoots) {
  assert.equal(root.tagName, 'DIV');
  assert.equal(root.querySelectorAll('header').length, 1);
  for (const attribute of ['role', 'aria-label', 'aria-labelledby', 'tabindex', 'data-state', 'style', 'title']) {
    assert.equal(root.hasAttribute(attribute), false, attribute);
  }
  for (const element of root.querySelectorAll('dl, dl > div, dt, dd, time, ul, li')) {
    assert.equal(element.hasAttribute('style'), false, element.tagName);
  }
}
assert.equal(headerFull.getAttribute('id'), 'packed-header');
assert.equal(headerFull.getAttribute('lang'), 'en');
assert.equal(headerFull.getAttribute('aria-describedby'), 'packed-hint');
assert.ok(headerFull.classList.contains('mt-6'));
assert.deepEqual([...headerFull.children].map((node) => node.tagName), ['HEADER', 'DL', 'UL', 'UL']);
assert.equal(headerFull.querySelector('h1').textContent, 'Conference');
assert.deepEqual([...headerFull.querySelectorAll('dt')].map((node) => node.textContent), ['Date', 'Place']);
assert.equal(headerFull.querySelector('time').getAttribute('datetime'), '2026-12-12');
const [fullTags, fullLinks] = headerFull.querySelectorAll('ul');
assert.equal(fullTags.getAttribute('role'), 'list');
assert.equal(fullTags.getAttribute('aria-label'), 'Tags');
assert.deepEqual([...fullTags.querySelectorAll('li')].map((node) => node.textContent), ['Design', 'Systems']);
assert.deepEqual([...fullTags.querySelectorAll('li > .eg-chip > span')].map((node) => node.className), ['whitespace-normal wrap-anywhere', 'whitespace-normal wrap-anywhere']);
assert.equal(fullLinks.getAttribute('role'), 'list');
assert.equal(fullLinks.getAttribute('aria-label'), 'Links');
assert.deepEqual([...fullLinks.querySelectorAll('a')].map((link) => link.getAttribute('href')), ['https://example.com/events/conference', 'https://example.org/recordings/conference']);
for (const link of fullLinks.querySelectorAll('a')) {
  assert.equal(link.getAttribute('target'), '_blank');
  const rel = link.getAttribute('rel').split(/\\s+/);
  assert.ok(rel.includes('noopener') && rel.includes('noreferrer'));
}
assert.deepEqual([...fullLinks.querySelectorAll('a')].map((link) => link.textContent), ['Event page (opens in a new tab)', 'Recording (opens in a new tab)']);
assert.deepEqual([...headerTitleOnly.children].map((node) => node.tagName), ['HEADER']);
assert.equal(headerTitleOnly.querySelectorAll('dl, ul, li, a, time').length, 0);
assert.equal(headerLocalized.querySelector('h3').textContent, 'Release notes / changelog');
assert.equal(headerLocalized.querySelector('h3 span[aria-hidden="true"]').textContent, '/ ');
assert.equal(headerLocalized.querySelector('h3 span[lang="en"]').textContent, 'Release notes ');
assert.deepEqual([...headerLocalized.querySelectorAll('ul')].map((list) => list.getAttribute('aria-label')), ['Topics', 'Related pages']);
assert.equal(headerLocalized.querySelector('a').textContent, 'Download (opens in a new window)');
assert.deepEqual([...headerFacts.children].map((node) => node.tagName), ['HEADER', 'DL']);
assert.equal(headerFacts.querySelector('time'), null);
assert.deepEqual([...headerInvalid.children].map((node) => node.tagName), ['HEADER']);
assert.equal(headerInvalid.querySelectorAll('a, dl, ul').length, 0);
detailHeaderDocument.window.close();
const { GridSamples } = await import('./consumer.ts');
const gridDocument = new JSDOM(renderToString(createElement(GridSamples)));
const gridRoots = [...gridDocument.window.document.querySelectorAll('.eg-grid')];
assert.equal(gridRoots.length, 3);
const [gridFeature, gridListRoot, gridSingle] = gridRoots;
const gridCollapse = (element, threshold) => [...element.classList].filter((name) => name.includes('[@media(width<=' + threshold + 'px)]')).sort();
const gridUtilities = (threshold) => ['[@media(width<=' + threshold + 'px)]:[&>*]:col-auto', '[@media(width<=' + threshold + 'px)]:[&>*]:row-auto', '[@media(width<=' + threshold + 'px)]:grid-cols-1'].sort();
assert.equal(gridFeature.tagName, 'DIV');
for (const name of ['grid', 'min-w-0', 'grid-cols-12', 'gap-5', 'items-stretch', 'mt-6']) assert.ok(gridFeature.classList.contains(name), name);
assert.deepEqual(gridCollapse(gridFeature, 1080), gridUtilities(1080));
assert.deepEqual(gridCollapse(gridFeature, 860), []);
assert.deepEqual([...gridFeature.getAttributeNames()].sort(), ['aria-label', 'class', 'id']);
assert.equal(gridFeature.getAttribute('id'), 'packed-grid');
assert.equal(gridFeature.getAttribute('aria-label'), 'Projects');
assert.deepEqual([...gridFeature.children].map((cell) => [cell.tagName, cell.textContent, [...cell.classList].filter((name) => /span/.test(name))]), [['DIV', 'Featured', ['col-span-7', 'row-span-2']], ['DIV', 'Second', ['col-span-5']]]);
assert.equal(gridFeature.children[0].getAttribute('id'), 'packed-grid-item');
// asChild merges onto the supplied list and items: no wrapper element.
assert.equal(gridListRoot.tagName, 'UL');
assert.equal(gridListRoot.getAttribute('aria-label'), 'Listing');
assert.ok(gridListRoot.classList.contains('grid-cols-3') && gridListRoot.classList.contains('gap-6'));
assert.deepEqual(gridCollapse(gridListRoot, 860), gridUtilities(860));
assert.deepEqual([...gridListRoot.children].map((item) => [item.tagName, item.textContent, [...item.classList].filter((name) => /span/.test(name))]), [['LI', 'One', ['col-span-5', 'row-span-3']], ['LI', 'Two', []]]);
assert.equal(gridSingle.textContent, 'Single column');
assert.ok(gridSingle.classList.contains('grid-cols-1'));
assert.deepEqual(gridCollapse(gridSingle, 860).concat(gridCollapse(gridSingle, 1080)), []);
assert.equal(gridDocument.window.document.querySelectorAll('[style], [role], [tabindex], [data-state]').length, 0);
gridDocument.window.close();
const { PaginationSamples } = await import('./consumer.ts');
const paginationDocument = new JSDOM(renderToString(createElement(PaginationSamples)));
const paginationRoots = [...paginationDocument.window.document.querySelectorAll('nav.eg-pagination')];
// The single-page sample renders nothing, so five of the six samples are landmarks.
assert.equal(paginationRoots.length, 5);
const [pagesFull, pagesFirst, pagesLast, pagesShort, pagesLocalized] = paginationRoots;
const pageRow = (root) => [...root.querySelectorAll('li')].map((item) => item.textContent);
const pageHref = (page) => '/editorial?topic=design&page=' + page;
for (const root of paginationRoots) {
  assert.deepEqual([...root.children].map((node) => node.tagName), ['UL']);
  assert.equal(root.querySelector('ul').getAttribute('role'), 'list');
  for (const attribute of ['role', 'aria-labelledby', 'tabindex', 'data-state', 'style']) {
    assert.equal(root.hasAttribute(attribute), false, attribute);
  }
  assert.equal(root.querySelectorAll('[style], [data-state], [tabindex], button, [role="button"]').length, 0);
  assert.equal(root.querySelectorAll('[aria-current]').length, 1);
  assert.equal(root.querySelector('[aria-current]').tagName, 'A');
}
assert.equal(pagesFull.getAttribute('aria-label'), 'Editorial pages');
assert.equal(pagesFull.getAttribute('id'), 'packed-pagination');
assert.equal(pagesFull.getAttribute('lang'), 'en');
assert.equal(pagesFull.getAttribute('aria-describedby'), 'packed-hint');
assert.ok(pagesFull.classList.contains('mt-6'));
assert.deepEqual(pageRow(pagesFull), ['Previous', '1', '…', '5', '6', '7', '…', '12', 'Next']);
assert.deepEqual([...pagesFull.querySelectorAll('a')].map((link) => link.getAttribute('href')), [5, 1, 5, 6, 7, 12, 7].map(pageHref));
assert.deepEqual([...pagesFull.querySelectorAll('a')].map((link) => link.getAttribute('rel')), ['prev', null, null, null, null, null, 'next']);
assert.deepEqual([...pagesFull.querySelectorAll('a')].map((link) => link.getAttribute('aria-label') ?? link.textContent), ['Previous', 'Page 1', 'Page 5', 'Page 6', 'Page 7', 'Page 12', 'Next']);
assert.equal(pagesFull.querySelector('a[aria-current="page"]').textContent, '6');
assert.deepEqual([...pagesFull.querySelectorAll('li[aria-hidden="true"]')].map((item) => item.textContent), ['…', '…']);
assert.equal(pagesFull.querySelectorAll('svg[aria-hidden="true"][focusable="false"]').length, 2);
assert.deepEqual(pageRow(pagesFirst), ['Previous', '1', '2', '3', '4', '5', '…', '12', 'Next']);
assert.equal(pagesFirst.querySelector('li').getAttribute('aria-hidden'), 'true');
assert.equal(pagesFirst.querySelector('li:first-child a'), null);
assert.equal(pagesFirst.querySelector('li span[data-disabled]').textContent, 'Previous');
assert.equal(pagesFirst.querySelectorAll('a').length, 7);
assert.equal(pagesFirst.querySelector('a[aria-current="page"]').textContent, '1');
assert.deepEqual(pageRow(pagesLast), ['Previous', '1', '…', '8', '9', '10', '11', '12', 'Next']);
assert.equal(pagesLast.querySelector('li:last-child').getAttribute('aria-hidden'), 'true');
assert.equal(pagesLast.querySelector('li:last-child a'), null);
assert.equal(pagesLast.querySelectorAll('a').length, 7);
assert.equal(pagesLast.querySelector('a[aria-current="page"]').textContent, '12');
assert.deepEqual(pageRow(pagesShort), ['Previous', '1', '2', '3', '4', '5', 'Next']);
assert.equal(pagesShort.textContent.includes('…'), false);
assert.equal(pagesShort.querySelectorAll('li[aria-hidden="true"]').length, 1);
assert.equal(pagesShort.querySelector('a[aria-current="page"]').textContent, '5');
assert.deepEqual([...pagesLocalized.querySelectorAll('a')].map((link) => link.getAttribute('aria-label') ?? link.textContent), ['Newer', 'Results page 1', 'Results page 2', 'Results page 3', 'Results page 4', 'Results page 5', 'Results page 9', 'Older']);
assert.deepEqual([...pagesLocalized.querySelectorAll('a')].map((link) => link.textContent), ['Newer', '1', '2', '3', '4', '5', '9', 'Older']);
assert.equal(pagesLocalized.querySelector('a[aria-current="page"]').getAttribute('aria-label'), 'Results page 3');
paginationDocument.window.close();
const { NotesBoardSamples } = await import('./consumer.ts');
const notesDocument = new JSDOM(renderToString(createElement(NotesBoardSamples)));
const notesBoard = notesDocument.window.document.querySelector('.eg-notes');
assert.deepEqual([...notesBoard.children].map((node) => node.tagName), ['DIV', 'OL']);
assert.equal(notesBoard.querySelector('ul[aria-label="Topics"] li button, ul[aria-label="Topics"] li a, ul[aria-label="Topics"] [tabindex], ul[aria-label="Topics"] [aria-pressed]'), null);
const notesLink = notesBoard.querySelector('ol > li > a[href="#note"]');
assert.ok(notesLink);
assert.equal(notesLink.querySelector('time').getAttribute('datetime'), '2026-09-12');
assert.equal(notesLink.querySelector('[aria-hidden="true"]').textContent, '→');
assert.equal(notesBoard.querySelector('a a'), null);
notesDocument.window.close();
const { ChapterBreakSamples } = await import('./consumer.ts');
for (const empty of [false, true]) {
  const dom = new JSDOM(renderToString(createElement(ChapterBreakSamples, { empty })));
  try {
    const root = dom.window.document.querySelector('.eg-chapter-break');
    assert.ok(root);
    const grid = root.firstElementChild;
    if (empty) {
      assert.equal(root.querySelector('h3')?.textContent, 'Plain');
      assert.equal(grid.children.length, 1);
      assert.ok(grid.classList.contains('grid-cols-1'));
      assert.equal(grid.classList.contains('grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'), false);
    } else {
      const media = grid.lastElementChild;
      assert.equal(root.querySelector('h2')?.id, 'chapter-title');
      assert.equal(root.querySelector('h2')?.textContent, 'Build together');
      assert.equal(media.getAttribute('aria-hidden'), 'true');
      assert.equal(media.textContent, 'Decorative');
      assert.ok(grid.firstElementChild.contains(root.querySelector('h2')));
      for (const name of ['grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]', '[@media(width<=860px)]:grid-cols-1', '[@media(width<=860px)]:gap-2']) assert.ok(grid.classList.contains(name));
      for (const name of ['w-[min(100%,58vh)]', '[@media(width<=860px)]:order-first', '[@media(width<=860px)]:w-[min(100%,34svh,calc(var(--space-24)*4))]']) assert.ok(media.classList.contains(name));
    }
  } finally { dom.window.close(); }
}
const { ChapterBreakTitleSamples } = await import('./consumer.ts');
for (const titleVariant of ['show', 'hero']) {
  const dom = new JSDOM(renderToString(createElement(ChapterBreakTitleSamples, { titleVariant })));
  try {
    const root = dom.window.document.querySelector('.eg-chapter-break');
    assert.ok(root);
    const heading = root.querySelector('h2#chapter-title');
    assert.ok(heading);
    const accent = heading.querySelector('.eg-heading__accent');
    assert.ok(accent);
    assert.equal(heading.textContent, 'Build together');
    assert.equal(heading.classList.contains('text-title-show'), titleVariant === 'show');
    assert.equal(heading.classList.contains('text-title-hero'), titleVariant === 'hero');
    assert.equal(accent.classList.contains('[text-shadow:none]'), titleVariant === 'show');
    assert.equal(accent.classList.contains('[text-shadow:var(--text-shadow-title-hero)]'), titleVariant === 'hero');
    assert.deepEqual(root.getAttributeNames(), ['class']);
  } finally { dom.window.close(); }
}
const { LabStageSamples } = await import('./consumer.ts');
for (const empty of [false, true]) {
  const dom = new JSDOM(renderToString(createElement(LabStageSamples, { empty })));
  try {
    const root = dom.window.document.querySelector('.eg-lab');
    assert.ok(root);
    assert.ok(root.classList.contains('h-auto'));
    const grid = root.firstElementChild;
    if (empty) {
      assert.equal(root.querySelector('h3')?.textContent, 'Plain');
      assert.equal(grid.children.length, 1);
      assert.equal(root.querySelector('article'), null);
      assert.ok(grid.classList.contains('grid-cols-1'));
      assert.equal(grid.classList.contains('grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'), false);
    } else {
      const media = grid.lastElementChild;
      assert.equal(root.querySelector('h2')?.id, 'lab-title');
      assert.equal(root.querySelector('h2')?.textContent, 'Build together');
      assert.equal(media.getAttribute('aria-hidden'), 'true');
      assert.equal(media.textContent, 'Decorative');
      const article = root.querySelector('article');
      assert.equal(article?.querySelector('a')?.getAttribute('href'), '#experiment');
      assert.ok(root.querySelector('p').compareDocumentPosition(article) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
      assert.ok(grid.firstElementChild.contains(root.querySelector('h2')));
      for (const name of ['grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]', '[@media(width<=860px)]:grid-cols-1', '[@media(width<=860px)]:gap-2']) assert.ok(grid.classList.contains(name));
      for (const name of ['w-[min(100%,72vh)]', '[@media(width<=860px)]:order-first', '[@media(width<=860px)]:w-[min(100%,36svh,calc(var(--space-24)*4))]']) assert.ok(media.classList.contains(name));
    }
  } finally { dom.window.close(); }
}
const { LabStageTitleSamples } = await import('./consumer.ts');
for (const titleVariant of ['show', 'hero']) {
  const dom = new JSDOM(renderToString(createElement(LabStageTitleSamples, { titleVariant })));
  try {
    const root = dom.window.document.querySelector('.eg-lab');
    assert.ok(root);
    const heading = root.querySelector('h2#lab-title');
    assert.ok(heading);
    const accent = heading.querySelector('.eg-heading__accent');
    assert.ok(accent);
    assert.equal(heading.textContent, 'Build together');
    assert.equal(heading.classList.contains('text-title-show'), titleVariant === 'show');
    assert.equal(heading.classList.contains('text-title-hero'), titleVariant === 'hero');
    assert.equal(accent.classList.contains('[text-shadow:none]'), titleVariant === 'show');
    assert.equal(accent.classList.contains('[text-shadow:var(--text-shadow-title-hero)]'), titleVariant === 'hero');
    assert.deepEqual(root.getAttributeNames(), ['class']);
  } finally { dom.window.close(); }
}
const { ClosingSamples } = await import('./consumer.ts');
{
  const dom = new JSDOM(renderToString(createElement(ClosingSamples)));
  try {
    const root = dom.window.document.querySelector('.eg-closing');
    assert.ok(root);
    const grid = root.firstElementChild;
    const media = grid.lastElementChild;
    assert.equal(root.querySelector('h2')?.id, 'closing-title');
    assert.equal(root.querySelector('h2')?.textContent, 'Build together');
    assert.equal(media.getAttribute('aria-hidden'), 'true');
    assert.equal(media.textContent, 'Decorative');
    for (const name of ['[@media(width<=860px)]:grid-cols-1', '[@media(width<=860px)]:gap-2']) assert.ok(grid.classList.contains(name));
    for (const name of ['[@media(width<=860px)]:order-first', '[@media(width<=860px)]:w-[min(100%,34svh,calc(var(--space-24)*4))]']) assert.ok(media.classList.contains(name));
    assert.deepEqual([...root.querySelectorAll('a')].map((a) => a.getAttribute('href')), ['#one', '#two']);
    assert.ok(grid.firstElementChild.contains(root.querySelector('h2')));
  } finally { dom.window.close(); }
}
const { ClosingTitleSamples } = await import('./consumer.ts');
for (const titleVariant of ['show', 'hero']) {
  const dom = new JSDOM(renderToString(createElement(ClosingTitleSamples, { titleVariant })));
  try {
    const root = dom.window.document.querySelector('.eg-closing');
    assert.ok(root);
    const heading = root.querySelector('h2#closing-title');
    assert.ok(heading);
    const accent = heading.querySelector('.eg-heading__accent');
    assert.ok(accent);
    assert.equal(heading.textContent, 'Build together');
    assert.equal(heading.classList.contains('text-title-show'), titleVariant === 'show');
    assert.equal(heading.classList.contains('text-title-hero'), titleVariant === 'hero');
    assert.equal(accent.classList.contains('[text-shadow:none]'), titleVariant === 'show');
    assert.equal(accent.classList.contains('[text-shadow:var(--text-shadow-title-hero)]'), titleVariant === 'hero');
    assert.deepEqual(root.getAttributeNames(), ['class']);
  } finally { dom.window.close(); }
}
const { HeroSamples } = await import('./consumer.ts');
for (const empty of [false, true]) {
  const dom = new JSDOM(renderToString(createElement(HeroSamples, { empty })));
  try {
    const root = dom.window.document.querySelector('.eg-hero');
    assert.ok(root);
    if (empty) {
      assert.equal(root.children.length, 1);
      assert.equal(root.firstElementChild.children.length, 1);
      assert.equal(root.querySelector('h3')?.textContent, 'Plain');
      assert.equal(root.querySelector('[aria-hidden]'), null);
    } else {
      const copy = root.children[0], media = root.children[1], slot = media.firstElementChild;
      assert.equal(root.querySelector('h2#intro')?.textContent, 'Build together');
      assert.equal(slot.getAttribute('aria-hidden'), 'true');
      for (const name of ['[@media(width<=860px)]:grid-cols-1', '[@media(width<=860px)]:gap-4']) assert.ok(root.classList.contains(name));
      assert.ok(copy.children[0].classList.contains('[@media(width>=961px)]:mb-3'));
      assert.ok(copy.children[1].classList.contains('[@media(width>=961px)]:mb-5'));
      for (const name of ['[@media(width>=961px)]:mt-7', '[@media(width>=961px)]:mb-8']) assert.ok(copy.children[3].classList.contains(name));
      assert.ok(media.classList.contains('[@media(width<=860px)]:order-first'));
      for (const name of ['[@media(width<=860px)]:max-w-[min(34svh,calc(var(--space-24)*4))]', '[@media(width>=961px)]:max-w-[min(56svh,calc(var(--space-24)*7))]']) assert.ok(slot.classList.contains(name));
    }
  } finally { dom.window.close(); }
}
const { HeroTitleSamples } = await import('./consumer.ts');
for (const titleVariant of ['show', 'hero']) {
  const dom = new JSDOM(renderToString(createElement(HeroTitleSamples, { titleVariant })));
  try {
    const root = dom.window.document.querySelector('.eg-hero');
    assert.ok(root);
    const heading = root.querySelector('h2#intro');
    assert.ok(heading);
    const accent = heading.querySelector('.eg-heading__accent');
    assert.ok(accent);
    assert.equal(heading.textContent, 'Build together');
    assert.equal(heading.classList.contains('text-title-show'), titleVariant === 'show');
    assert.equal(heading.classList.contains('text-title-hero'), titleVariant === 'hero');
    assert.equal(accent.classList.contains('[text-shadow:none]'), titleVariant === 'show');
    assert.equal(accent.classList.contains('[text-shadow:var(--text-shadow-title-hero)]'), titleVariant === 'hero');
    assert.deepEqual(root.getAttributeNames(), ['class']);
  } finally { dom.window.close(); }
}
const { SectionNavSamples } = await import('./consumer.ts');
{
  const dom = new JSDOM(renderToString(createElement(SectionNavSamples)));
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll('nav,[role="navigation"]').length, 1);
    const nav = doc.querySelector('nav[aria-label="Sections"]');
    assert.ok(nav);
    for (const name of ['right-[calc(var(--space-6)+env(safe-area-inset-right,0px))]', 'bottom-[calc(var(--space-6)+env(safe-area-inset-bottom,0px))]']) assert.ok(nav.classList.contains(name));
    const trigger = nav.querySelector('button[aria-label="Open index"]');
    const next = nav.querySelector('a[aria-label="Next section"]');
    assert.equal(trigger?.getAttribute('aria-expanded'), 'false');
    assert.equal(next?.getAttribute('href'), '#two');
    for (const node of [trigger, next]) {
      for (const name of ['[@media(width<=520px)]:min-w-14', '[@media(width<=520px)]:min-h-14']) assert.ok(node.classList.contains(name));
    }
    for (const name of ['[@media(width<=520px)]:h-14', '[@media(width<=520px)]:px-3']) assert.ok(trigger.parentElement.classList.contains(name));
    const [number, separator, label] = [...trigger.children].filter((node) => node.tagName === 'SPAN');
    assert.equal(number?.textContent, '01');
    assert.equal(separator?.getAttribute('aria-hidden'), 'true');
    assert.equal(label?.textContent, 'One');
    for (const name of ['font-display', 'text-meta', 'tabular-nums', 'text-fg-brand-raised']) assert.ok(number.classList.contains(name), 'SectionNav number must carry ' + name);
    for (const name of ['font-display', 'text-meta', 'uppercase']) assert.ok(label.classList.contains(name), 'SectionNav label must carry ' + name);
    assert.equal(number.nextSibling?.nodeType, 3);
    assert.equal(trigger.textContent, '01 One');
    assert.equal(doc.querySelector('[role="dialog"]'), null);
  } finally { dom.window.close(); }
}
const { LiveBandSamples } = await import('./consumer.ts');
for (const [empty, managed] of [[false, false], [true, false], [false, true]]) {
  const dom = new JSDOM(renderToString(createElement(LiveBandSamples, { empty, managed })));
  try {
    const doc = dom.window.document;
    assert.deepEqual([...doc.querySelector('.eg-live-band').children].map((node) => node.textContent), ['Text', 'Photo']);
    assert.ok(doc.querySelector('.eg-live-band').classList.contains('[@media(width<=860px)]:grid-cols-1'));
    const vod = doc.querySelector('a[href="#vod"]');
    assert.ok(vod.parentElement.classList.contains('[@media(width<=1080px)]:grid-cols-1'));
    assert.ok(vod.classList.contains('eg-surface'));
    assert.ok(vod.querySelector('[aria-hidden="true"]'));
    if (managed) {
      assert.equal(vod.querySelector('img')?.getAttribute('alt'), 'Workbench');
      assert.equal(vod.querySelector('figure')?.dataset.ratio, String(16 / 9));
      assert.equal(vod.querySelector('svg')?.getAttribute('focusable'), 'false');
      assert.equal(vod.textContent, '30 minutesRecording');
      assert.equal(vod.lastElementChild.textContent, 'Recording');
      assert.ok(!vod.hasAttribute('thumbnail') && !vod.hasAttribute('durationtext'));
    } else {
      assert.equal(vod.querySelector('figure, svg'), null);
      assert.equal(vod.firstElementChild.textContent, '▶');
      assert.equal(vod.lastChild.nodeValue, 'Recording');
    }
    assert.deepEqual([...doc.querySelectorAll('a')].map((a) => a.getAttribute('href')), empty ? ['#vod', '#archive'] : ['#vod', '#row', '#archive']);
    assert.equal(doc.querySelectorAll('ul').length, empty ? 0 : 1);
    if (!empty) { assert.equal(doc.querySelectorAll('ul > li').length, 1); assert.equal(doc.querySelector('ul > li > a')?.getAttribute('href'), '#row'); }
    assert.equal(doc.querySelector('ul a[href="#archive"]'), null);
    assert.equal(doc.querySelector('a a'), null);
  } finally { dom.window.close(); }
}
const { BlogGridSamples } = await import('./consumer.ts');
for (const empty of [false, true]) {
  const dom = new JSDOM(renderToString(createElement(BlogGridSamples, { empty })));
  try {
    const root = dom.window.document.querySelector('.eg-blog-grid');
    assert.deepEqual([...root.querySelectorAll('a')].map((a) => a.getAttribute('href')), empty ? ['#feature', '#archive'] : ['#feature', '#row', '#archive']);
    assert.equal(root.querySelector('a a'), null);
    assert.equal(root.querySelectorAll('ul').length, empty ? 0 : 1);
    if (!empty) assert.equal(root.querySelector('ul > li > a')?.getAttribute('href'), '#row');
    assert.equal(root.querySelector('ul a[href="#archive"]'), null);
  } finally { dom.window.close(); }
}
const { FooterSamples } = await import('./consumer.ts');
const footerDocument = new JSDOM(renderToString(createElement(FooterSamples)));
const footer = footerDocument.window.document.querySelector('footer');
const footerNav = footer.querySelector('nav');
assert.equal(footerDocument.window.document.getElementById(footerNav.getAttribute('aria-labelledby')).textContent, 'Explore');
assert.equal(footerNav.querySelector('a').getAttribute('href'), '#one');
assert.equal(footer.querySelector('ul[aria-label="Profiles"] a')?.getAttribute('href'), 'https://github.com/example');
assert.equal(footer.querySelectorAll('nav').length, 1);
assert.equal(footer.querySelector('a a'), null);
const footerCurrentLinks = [...footerNav.querySelectorAll('[aria-current]')];
assert.equal(footerCurrentLinks.length, 1);
assert.equal(footerCurrentLinks[0].getAttribute('href'), '#two');
assert.equal(footerCurrentLinks[0].getAttribute('aria-current'), 'page');
footerDocument.window.close();
const { FooterWrappedSamples } = await import('./consumer.ts');
const wrappedFooterDocument = new JSDOM(renderToString(createElement(FooterWrappedSamples)));
const wrappedFooter = wrappedFooterDocument.window.document.querySelector('footer');
assert.equal(wrappedFooter.children.length, 1);
assert.ok(wrappedFooter.firstElementChild.classList.contains('eg-footer__wrap'));
for (const name of ['bg-surface-0/50', 'bg-none', '[@media(prefers-reduced-transparency:reduce)]:bg-surface-0']) {
  assert.ok(wrappedFooter.classList.contains(name), 'Missing wrapped Footer root class ' + name);
}
assert.equal(wrappedFooter.hasAttribute('wrap'), false);
assert.equal(wrappedFooter.hasAttribute('register'), false);
assert.ok([...wrappedFooter.querySelectorAll('nav a')].every((anchor) => anchor.classList.contains('text-fg-default') && !anchor.classList.contains('text-link-default')));
wrappedFooterDocument.window.close();
const { NowStripSamples } = await import('./consumer.ts');
const nowStripDocument = new JSDOM(renderToString(createElement(NowStripSamples)));
const nowStripGroup = nowStripDocument.window.document.querySelector('[role="group"].eg-now-strip');
assert.ok(nowStripGroup);
assert.equal(nowStripDocument.window.document.getElementById(nowStripGroup.getAttribute('aria-labelledby')).textContent, 'Current activity');
assert.equal(nowStripGroup.querySelectorAll('article').length, 3);
assert.deepEqual([...nowStripGroup.querySelectorAll('a')].map((link) => link.getAttribute('href')), ['#0', '#1', '#2']);
nowStripDocument.window.close();
const { TopBarSamples, TopBarMobileSamples, LanguageSwitcherSamples } = await import('./consumer.ts');
${assertLanguageSwitcherMarkup.toString()}
const languageDOM = new JSDOM(renderToString(createElement(LanguageSwitcherSamples)));
try {
  assertLanguageSwitcherMarkup(languageDOM.window.document);
} finally { languageDOM.window.close(); }
const topBarDOM = new JSDOM(renderToString(createElement(TopBarSamples)));
try {
  const header = topBarDOM.window.document.querySelector('header.eg-topbar');
  assert.ok(header);
  const nav = header.querySelector('nav[aria-label="Main"]');
  assert.equal(nav.querySelector('a[href="#home"]').getAttribute('aria-current'), 'page');
  assert.deepEqual([...header.querySelectorAll('a,button,span')].map((node) => node.textContent), ['Brand', 'Home', 'Full', 'Compact', 'Online', 'Account', 'Menu']);
  assert.ok(header.classList.contains('bg-surface-1'));
  assert.ok(!nav.parentElement.classList.contains('max-w-[var(--content-max)]'));
} finally { topBarDOM.window.close(); }
const mobileTopBarHTML = renderToString(createElement(TopBarMobileSamples));
const mobileTopBarDOM = new JSDOM('<!doctype html><html data-eg-register="pulso"><body>' + mobileTopBarHTML + '</body></html>');
try {
  const doc = mobileTopBarDOM.window.document;
  const header = doc.querySelector('header.eg-topbar');
  assert.equal(header.getAttribute('data-state'), 'glass');
  const scope = '[:root[data-eg-register=pulso]_&]:data-[state=glass]:';
  for (const paint of ['border-b-alpha-red-22', 'bg-primitive-neutral-950', 'shadow-none', '[backdrop-filter:none]']) {
    assert.ok(header.classList.contains(scope + paint), paint);
  }
  const bounded = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:';
  assert.ok(header.classList.contains(bounded + 'bg-[color:var(--color-surface-pulso-topbar)]'));
  // Reduced transparency and forced colors restore the opaque and system fills on the same chain.
  assert.ok(header.classList.contains('[@media(prefers-reduced-transparency:reduce)]:' + bounded + 'bg-primitive-neutral-950'));
  assert.ok(header.classList.contains('forced-colors:' + bounded + 'bg-[color:Canvas]'));
  assert.ok(!header.className.includes('not_(prefers-reduced-transparency'));
  assert.ok([...header.querySelector('nav').parentElement.classList].some((name) => name.endsWith(':max-w-[calc(var(--content-max)+2*var(--gutter))]')));
  const launcher = header.querySelector('button[aria-haspopup="dialog"]');
  assert.equal(launcher.textContent, 'Open packed navigation');
  assert.equal(launcher.getAttribute('aria-expanded'), 'false');
  assert.ok(launcher.parentElement.classList.contains('[@container_(width=900px)]:block'));
  const end = [...doc.querySelectorAll('button')].find((button) => button.textContent === 'Preferences');
  assert.ok(end.parentElement.parentElement.classList.contains('[@container_(width=900px)]:hidden'));
  assert.ok(end.parentElement.contains(assertLanguageSwitcherMarkup(doc)));
  assert.equal(doc.querySelector('[role="dialog"], [mobilenavigation]'), null);
} finally { mobileTopBarDOM.window.close(); }
writeFileSync(new URL('./top-bar-hydration.html', import.meta.url), mobileTopBarHTML);
const { SectionShellSamples, SectionShellHeightSamples } = await import('./consumer.ts');
{
  const sectionDocument = new JSDOM(renderToString(createElement(SectionShellSamples)));
  try {
    const sections = [...sectionDocument.window.document.querySelectorAll('section')];
    assert.equal(sections.length, 5);
    for (const section of sections) {
      assert.equal(section.getAttribute('aria-label'), 'Packed section');
      assert.ok(section.classList.contains('eg-section'));
      assert.equal(section.textContent, 'Content');
    }
    assert.equal(sections[3].querySelector('.eg-section__wrap'), null);
    assert.ok(sections[0].querySelector('.eg-section__wrap'));
  } finally { sectionDocument.window.close(); }
}
{
  const sectionDocument = new JSDOM(renderToString(createElement(SectionShellHeightSamples)));
  try {
    const [omitted, viewport, content] = sectionDocument.window.document.querySelectorAll('section');
    assert.equal(viewport.className, omitted.className);
    for (const frame of [omitted, viewport, content]) {
      assert.ok(frame.classList.contains('eg-section'));
      assert.ok(!frame.hasAttribute('height'));
      assert.ok(frame.firstElementChild.classList.contains('eg-section__wrap'));
    }
    assert.equal(content.getAttribute('aria-label'), 'Archive');
    assert.equal(content.id, 'content');
    assert.equal(content.getAttribute('data-zone'), 'recordings');
    for (const utility of ['min-h-0', 'pt-8', 'pb-8']) {
      assert.ok(content.classList.contains(utility), 'Missing packed archive utility ' + utility);
    }
  } finally { sectionDocument.window.close(); }
}
const { ToastSamples } = await import('./consumer.ts');
assert.equal(renderToString(createElement(ToastSamples)), '<main>Toast host</main>', 'Toast records stay client-side through Portal');
import { IndicatorConsumerSamples } from './consumer.ts';
import { writeFileSync } from 'node:fs';
const { EmbedSamples } = await import('./consumer.ts');
const embedHTML = renderToString(createElement(EmbedSamples));
writeFileSync(new URL('./embed-hydration.html', import.meta.url), embedHTML);
// The server never starts a request: no frame and no src in the markup of any sample.
for (const forbidden of ['<iframe', 'video.example', '/embed/1']) assert.equal(embedHTML.includes(forbidden), false, forbidden);
const embedDOM = new JSDOM(embedHTML);
try {
  const embeds = [...embedDOM.window.document.querySelectorAll('div.eg-embed')];
  assert.equal(embeds.length, 4);
  const [embedFrame, embedContent, embedFallback, embedDefault] = embeds;
  assert.deepEqual(embeds.map((embed) => embed.getAttribute('data-state')), ['loading', 'ready', 'fallback', 'loading']);
  const reservedOf = (embed) => embed.querySelector('[data-radix-aspect-ratio-wrapper]').style.paddingBottom;
  assert.deepEqual(embeds.map(reservedOf), ['75%', '100%', String(100 / (16 / 9)) + '%', String(100 / (16 / 9)) + '%']);
  assert.equal(embedFrame.getAttribute('id'), 'packed-embed');
  assert.equal(embedFrame.getAttribute('lang'), 'en');
  assert.equal(embedFrame.getAttribute('aria-describedby'), 'packed-hint');
  assert.ok(embedFrame.classList.contains('mt-6'));
  // Frame branch: busy, a decorative Spinner, and no role or name on the root (the frame carries it once mounted).
  for (const embed of [embedFrame, embedDefault]) {
    assert.equal(embed.getAttribute('aria-busy'), 'true');
    assert.equal(embed.hasAttribute('role'), false);
    assert.equal(embed.hasAttribute('aria-label'), false);
    assert.equal(embed.querySelector('.eg-spinner').getAttribute('aria-hidden'), 'true');
  }
  // Content branch: the children in the box, ready, a group named by the label; the fallback is not rendered.
  assert.equal(embedContent.getAttribute('role'), 'group');
  assert.equal(embedContent.getAttribute('aria-label'), 'Post by @egdev6');
  assert.equal(embedContent.hasAttribute('aria-busy'), false);
  assert.equal(embedContent.querySelector('.eg-aspect-ratio > p').textContent, 'Post');
  assert.equal(embedContent.textContent, 'Post');
  assert.equal(embedContent.querySelector('.eg-spinner'), null);
  // Fallback state: a group named by the label holding the consumer fallback.
  assert.equal(embedFallback.getAttribute('role'), 'group');
  assert.equal(embedFallback.getAttribute('aria-label'), 'Unavailable recording');
  assert.equal(embedFallback.hasAttribute('aria-busy'), false);
  assert.equal(embedFallback.querySelector('.eg-aspect-ratio > div > p').textContent, 'Unavailable');
  // The only part with padding is sized border-box in the markup itself, so a host without a preflight cannot overflow.
  const embedFallbackLayer = embedFallback.querySelector('.eg-aspect-ratio > div');
  for (const name of ['box-border', 'grid', 'size-full', 'place-items-center', 'p-6']) assert.ok(embedFallbackLayer.classList.contains(name), 'Missing fallback layer class ' + name);
  for (const embed of embeds) {
    for (const name of ['eg-surface', 'bg-surface-0', 'border-border-hairline', 'rounded-xl', 'p-0', 'min-w-0', 'overflow-hidden']) {
      assert.ok(embed.classList.contains(name), 'Missing Embed root class ' + name);
    }
    assert.equal(embed.hasAttribute('style'), false);
    assert.equal(embed.hasAttribute('tabindex'), false);
    assert.equal(embed.querySelectorAll('[tabindex], iframe, script').length, 0);
    for (const node of embed.querySelectorAll('[style]')) {
      assert.ok(node.hasAttribute('data-radix-aspect-ratio-wrapper') || node.classList.contains('eg-aspect-ratio'));
    }
  }
} finally { embedDOM.window.close(); }
{
  const { Embed } = await import('@egdev/ui');
  const embedWarnings = [];
  const embedWarn = console.warn;
  console.warn = (message) => embedWarnings.push(message);
  try {
    // A scheme that is not http(s) never reaches the markup, whatever the obfuscation.
    for (const src of ['javascript:alert(1)', 'data:text/html,x', 'blob:https://video.example/x', ' vbscript:x', 'jav' + String.fromCharCode(9) + 'ascript:alert(1)']) {
      const markup = renderToString(createElement(Embed, { label: 'Keynote recording', src, fallback: createElement('p', null, 'Unavailable') }));
      assert.doesNotMatch(markup, /<iframe|script:|data:text|blob:/i);
      assert.match(markup, /data-state="fallback"/);
    }
    // An unnamed frame is never rendered.
    assert.equal(renderToString(createElement(Embed, { label: '  ', src: '/embed/1' })), '');
  } finally { console.warn = embedWarn; }
  assert.ok(embedWarnings.includes('Embed requires a non-empty label. Nothing was rendered.'));
  assert.ok(embedWarnings.includes('Embed ignored a src that is not an http(s) URL. The fallback state was rendered.'));
}
const { gaugeGroupSample, gaugeGroupNumericSample, gaugeGroupCompactSample, sidebarRailSample } = await import('./consumer.ts');
const gaugeGroupHTML = renderToString(createElement(gaugeGroupSample));
writeFileSync(new URL('./gauge-group-hydration.html', import.meta.url), gaugeGroupHTML);
const gaugeGroupDOM = new JSDOM(gaugeGroupHTML);
try {
  const gaugeGroupRoot = gaugeGroupDOM.window.document.getElementById('gaugeGroup-root');
  const gaugeGroupMeter = gaugeGroupRoot.querySelector('[role="meter"]');
  assert.equal(gaugeGroupRoot.getAttribute('role'), 'group');
  assert.equal(gaugeGroupRoot.getAttribute('aria-label'), 'Packed usage limits');
  assert.equal(gaugeGroupRoot.querySelectorAll('[role="meter"]').length, 1);
  assert.equal(gaugeGroupMeter.getAttribute('aria-valuenow'), '42.5');
  assert.equal(gaugeGroupMeter.getAttribute('aria-valuetext'), '42.5 / 100');
  assert.equal(gaugeGroupDOM.window.document.getElementById(gaugeGroupMeter.getAttribute('aria-describedby')).textContent, 'Review session');
  assert.equal(gaugeGroupRoot.querySelectorAll('.eg-gauge-arc').length, 1);
  assert.ok(gaugeGroupRoot.textContent.includes('Data unavailable'));
} finally { gaugeGroupDOM.window.close(); }
const numericGroupDOM = new JSDOM(renderToString(createElement(gaugeGroupNumericSample)));
try {
  const group = numericGroupDOM.window.document.getElementById('gaugeGroup-numeric');
  const list = group.querySelector('ol[role="list"]');
  const frame = group.querySelector('[aria-hidden="true"]');
  assert.equal(group.getAttribute('aria-label'), 'Packed compact usage');
  assert.equal(frame.style.getPropertyValue('--eg-gauge-group-size'), '32px');
  assert.ok(frame.classList.contains('w-[var(--eg-gauge-group-size)]'));
  assert.ok(frame.classList.contains('h-[var(--eg-gauge-group-size)]'));
  assert.ok(list.classList.contains('sr-only'));
  assert.equal(list.hasAttribute('aria-hidden'), false);
  assert.equal(list.children.length, 1);
  assert.equal(list.firstElementChild.firstElementChild.textContent, 'Single');
  assert.equal(list.querySelector('[role="meter"]').getAttribute('aria-label'), 'Session quota');
} finally { numericGroupDOM.window.close(); }
const compactGroupDOM = new JSDOM(renderToString(createElement(gaugeGroupCompactSample)));
try {
  const document = compactGroupDOM.window.document;
  const group = document.getElementById('gaugeGroup-compact');
  const frame = group.querySelector('[aria-hidden="true"]');
  const list = group.querySelector('ol[role="list"]');
  assert.equal(group.getAttribute('aria-label'), 'Packed three-ring usage');
  assert.equal(group.hasAttribute('density'), false);
  assert.equal(frame.style.getPropertyValue('--eg-gauge-group-size'), '32px');
  const slots = [...frame.querySelectorAll('.eg-gauge-group-slot')];
  assert.deepEqual(slots.map((slot) => [...slot.classList].filter((name) => name.startsWith('[--eg-gauge-group-slot-inset:'))), [
    ['[--eg-gauge-group-slot-inset:var(--space-0)]'],
    ['[--eg-gauge-group-slot-inset:calc(var(--eg-gauge-stroke)*1.5)]'],
    ['[--eg-gauge-group-slot-inset:calc(var(--eg-gauge-stroke)*3)]']
  ]);
  const arcs = slots.map((slot) => slot.querySelector('.eg-gauge-arc'));
  assert.deepEqual(arcs.map((arc) => arc.style.getPropertyValue('--eg-gauge-ring-color')), ['', '#5cc8ff', '']);
  assert.deepEqual(arcs.map((arc) => arc.classList.contains('[--eg-gauge-fill:var(--eg-gauge-ring-color)]')), [false, true, false]);
  assert.ok(arcs[0].classList.contains('data-[state=warning]:[--eg-gauge-fill:var(--color-status-warning)]'));
  assert.ok(arcs[2].classList.contains('[--eg-gauge-fill:var(--color-fg-brand-default)]'));
  const center = frame.querySelector('.eg-gauge-group-center');
  assert.equal(center.textContent, 'Provider mark');
  assert.ok(center.classList.contains('[--eg-gauge-group-center-inset:calc(var(--eg-gauge-stroke)*4)]'));
  assert.ok(list.classList.contains('sr-only'));
  assert.equal(list.hasAttribute('aria-hidden'), false);
  const meters = [...list.querySelectorAll('[role="meter"]')];
  assert.deepEqual(meters.map((meter) => meter.getAttribute('aria-label')), ['Session quota', 'Daily quota', 'Weekly quota']);
  assert.equal(document.getElementById(meters[0].getAttribute('aria-describedby')).textContent, 'Review session');
} finally { compactGroupDOM.window.close(); }
const sidebarDOM = new JSDOM(renderToString(createElement(sidebarRailSample)));
try {
  const document = sidebarDOM.window.document;
  const sidebar = document.querySelector('.eg-sidebar');
  const toggle = sidebar.querySelector('button[aria-controls]');
  assert.equal(sidebar.getAttribute('data-state'), 'collapsed');
  assert.equal(toggle.type, 'button');
  assert.equal(toggle.textContent, 'Show navigation labels');
  assert.equal(toggle.querySelector('span').hasAttribute('aria-hidden'), false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  const home = document.getElementById(toggle.getAttribute('aria-controls')).querySelector('a[href="#home"]');
  assert.equal(home.getAttribute('aria-current'), 'page');
  // A compact row keeps the expanded row's padding and takes its minimum height (a current row adds its border box); the 44.8px square is gone.
  for (const name of ['gap-0', 'px-[calc(var(--space-1)*2.5)]', 'min-h-[calc(var(--space-1)*4.375_+_var(--text-nav-row)*var(--text-label-default--line-height)_+_var(--border-width)*2)]']) {
    assert.ok(home.classList.contains(name), name);
  }
  for (const name of ['size-14', 'mx-auto']) {
    assert.equal(home.classList.contains(name), false, name);
  }
  assert.equal(home.textContent, 'Home, New, 0');
} finally { sidebarDOM.window.close(); }
const waveHTML = renderToString(createElement(IndicatorConsumerSamples));
writeFileSync(new URL('./first-wave-hydration.html', import.meta.url), waveHTML);
const waveDOM = new JSDOM(waveHTML);
try {
  const doc = waveDOM.window.document;

  const wave = doc.getElementById('packed-wave');
  assert.equal(wave.firstElementChild.tagName, 'BUTTON');
  assert.equal(wave.lastElementChild.textContent, '99+');
  assert.equal(wave.lastElementChild.getAttribute('aria-hidden'), 'true');
  assert.ok(wave.lastElementChild.classList.contains('-left-1'));
  assert.equal(wave.hasAttribute('role'), false);
  assert.equal(wave.hasAttribute('aria-live'), false);

} finally { waveDOM.window.close(); }

import { PanelConsumerSamples, PanelAccentConsumerSamples, packedAccentTheme } from './consumer.ts';
const panelWaveHTML = renderToString(createElement(PanelConsumerSamples));
writeFileSync(new URL('./panel-wave-hydration.html', import.meta.url), panelWaveHTML);
const panelWaveDOM = new JSDOM(panelWaveHTML);
try {
  const doc = panelWaveDOM.window.document;
  const panelWave = doc.getElementById('packed-panel-wave');
  assert.ok(panelWave.classList.contains('eg-surface'));
  assert.equal(panelWave.getAttribute('data-tone'), 'surface-1');
  assert.equal(panelWave.getAttribute('data-variant'), 'banded');
  assert.deepEqual([...panelWave.children].map(node => node.className.match(/eg-panel__(header|body|footer)/)?.[1]), ['header', 'body', 'footer']);
  assert.equal(panelWave.querySelectorAll('button').length, 1);
  assert.equal(panelWave.hasAttribute('role'), false);
  assert.equal(panelWave.classList.contains('relative'), false);
  assert.equal(panelWave.classList.contains('before:absolute'), false);
} finally { panelWaveDOM.window.close(); }
const panelAccentDOM = new JSDOM(renderToString(createElement(PanelAccentConsumerSamples)));
try {
  const doc = panelAccentDOM.window.document;
  const host = doc.querySelector('section[aria-label="Panel accent scope"]');
  const panel = doc.getElementById('packed-panel-wave');
  assert.equal(host.style.getPropertyValue('--color-fg-brand-default'), packedAccentTheme.variables['--color-fg-brand-default']);
  assert.ok(host.contains(panel));
  assert.equal(panel.getAttribute('dir'), 'rtl');
  assert.equal(panel.hasAttribute('accentedge'), false);
  assert.equal(panel.hasAttribute('style'), false);
  assert.equal(panel.children.length, 3);
  for (const name of ['relative', 'before:absolute', 'before:pointer-events-none', 'before:z-raised', 'before:[inline-size:var(--space-1)]', 'before:bg-fg-brand-default', 'before:[inset-inline-start:var(--border-width)]']) {
    assert.ok(panel.classList.contains(name), 'Missing packed Panel accent class ' + name);
  }
} finally { panelAccentDOM.window.close(); }

import { CollapsibleConsumerSamples, CollapsibleRetainedSample } from './consumer.ts';
const collapsibleRetainedDOM = new JSDOM(renderToString(createElement(CollapsibleRetainedSample)));
try {
  const doc = collapsibleRetainedDOM.window.document;
  const header = doc.querySelector('.eg-collapsible__header');
  const trigger = header.querySelector('button');
  const action = header.querySelector('.eg-collapsible__actions button');
  const content = doc.querySelector('.eg-collapsible__content');
  assert.equal(trigger.contains(action), false);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(content.getAttribute('data-state'), 'closed');
  assert.ok(content.classList.contains('data-[state=closed]:hidden'));
  assert.ok(content.classList.contains('p-2'));
  assert.ok(content.querySelector('input[name=note]'));
} finally { collapsibleRetainedDOM.window.close(); }
const collapsibleWaveHTML = renderToString(createElement(CollapsibleConsumerSamples));
writeFileSync(new URL('./collapsible-wave-hydration.html', import.meta.url), collapsibleWaveHTML);
const collapsibleWaveDOM = new JSDOM(collapsibleWaveHTML);
try {
  const doc = collapsibleWaveDOM.window.document;
  const collapsibleWave = doc.getElementById('packed-collapsible-wave');
  const trigger = collapsibleWave.querySelector('button');
  const content = collapsibleWave.querySelector('.eg-collapsible__content');
  assert.equal(trigger.getAttribute('type'), 'button');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(trigger.hasAttribute('aria-controls'), false);
  assert.ok(content.id && content.hidden);
  assert.equal(content.querySelector('input'), null);
} finally { collapsibleWaveDOM.window.close(); }

import { PageHeaderSamples } from './consumer.ts';
const pageDocument = new JSDOM(renderToString(createElement(PageHeaderSamples)));
try {
  const doc = pageDocument.window.document;
  const minimal = doc.getElementById('page-minimal');
  assert.equal(minimal.tagName, 'HEADER');
  assert.equal(minimal.children.length, 1);
  assert.equal(minimal.querySelector('h1').textContent, 'Minimal');
  assert.equal(minimal.hasAttribute('title'), false);
  const single = doc.getElementById('page-single');
  assert.equal(single.querySelector('h2').textContent, 'Projects');
  assert.equal(single.querySelector('p').textContent, 'Workspace');
  assert.equal(single.querySelector('[role="group"]'), null);
  assert.equal(single.querySelector('a').getAttribute('href'), '#new');
  const grouped = doc.getElementById('page-grouped');
  assert.equal(grouped.querySelectorAll('[role="group"]').length, 1);
  assert.equal(grouped.querySelectorAll('button').length, 2);
  assert.equal(grouped.querySelector('button').disabled, true);
  const leading = doc.getElementById('page-leading');
  const link = leading.querySelector('a');
  const eyebrow = leading.querySelector('p');
  const heading = leading.querySelector('h1');
  const lede = heading.nextElementSibling;
  const group = leading.querySelector('[role="group"]');
  assert.equal(link.getAttribute('href'), '#navigation');
  assert.equal(link.textContent, 'Open navigation');
  assert.equal(eyebrow.textContent, 'Workspace');
  assert.equal(lede.textContent, 'Browse projects');
  assert.equal(heading.hasAttribute('aria-describedby'), false);
  assert.ok(link.compareDocumentPosition(eyebrow) & pageDocument.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(eyebrow.compareDocumentPosition(heading) & pageDocument.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(lede.compareDocumentPosition(group) & pageDocument.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(group.querySelectorAll('button').length, 2);
  assert.equal(leading.hasAttribute('leadingaction'), false);
  assert.equal(leading.hasAttribute('lede'), false);
  for (const root of doc.querySelectorAll('header')) {
    assert.equal(root.hasAttribute('role'), false);
    assert.equal(root.hasAttribute('tabindex'), false);
    assert.equal(root.hasAttribute('aria-live'), false);
  }
} finally {
  pageDocument.window.close();
}
import { SectionPanelSample } from './consumer.ts';
${assertSectionPanelSample.toString()}
const sectionPanelDocument = new JSDOM(renderToString(createElement(SectionPanelSample)));
try {
  assertSectionPanelSample(sectionPanelDocument.window.document, 'banded');
} finally {
  sectionPanelDocument.window.close();
}
import { ModuleCardSamples } from './consumer.ts';
const moduleDocument = new JSDOM(renderToString(createElement(ModuleCardSamples, { status: 'error' })));
try {
  const document = moduleDocument.window.document;
  const card = document.getElementById('packed-module');
  const heading = document.getElementById(card.getAttribute('aria-labelledby'));
  assert.equal(card.tagName, 'ARTICLE');
  assert.equal(heading.tagName, 'H3');
  assert.equal(heading.textContent, 'Packed capability');
  assert.equal(card.hasAttribute('title'), false);
  assert.equal(card.getAttribute('data-state'), 'error');
  assert.equal(card.getAttribute('data-variant'), 'banded');
  assert.equal(card.getAttribute('data-tone'), 'overlay');
  assert.equal(card.querySelector('.eg-badge').textContent, 'Review connection');
  assert.equal(card.querySelector('button').textContent, 'Review capability');
  assert.equal(card.querySelector('.eg-module-card__foot').textContent, 'Updated recently');
  assert.ok(card.querySelector('.eg-module-card__head').classList.contains('bg-surface-3'));
  assert.notEqual(heading.id, document.getElementById('second-module').getAttribute('aria-labelledby'));
  assert.equal(card.hasAttribute('aria-live'), false);
} finally {
  moduleDocument.window.close();
}
import { NowCardSamples } from './consumer.ts';
const nowDocument = new JSDOM(renderToString(createElement(NowCardSamples)));
try {
  const document = nowDocument.window.document;
  const card = document.getElementById('now-card');
  const heading = document.getElementById(card.getAttribute('aria-labelledby'));
  assert.equal(card.tagName, 'ARTICLE');
  assert.equal(heading.tagName, 'H4');
  assert.equal(heading.textContent, 'Currently building');
  // Badge-first DOM/reading order: the wrapper is the article's first content, before the heading.
  const badgeWrapper = card.firstElementChild;
  assert.ok(badgeWrapper.classList.contains('eg-now-card__badge'));
  assert.equal(badgeWrapper.textContent, 'Building');
  assert.equal(badgeWrapper.hasAttribute('aria-hidden'), false);
  assert.ok(badgeWrapper.compareDocumentPosition(heading) & nowDocument.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(card.getAttribute('data-size'), 'md');
  const body = card.querySelector('.eg-now-card__body');
  assert.ok(body.classList.contains('p-6'));
  assert.ok(body.classList.contains('text-body-large'));
  const foot = card.querySelector('.eg-now-card__foot');
  assert.ok(foot.classList.contains('bg-surface-0'));
  assert.ok(foot.classList.contains('border-t'));
  assert.ok(foot.classList.contains('rounded-b-xl'));
  assert.ok(foot.classList.contains('justify-between'));
  assert.ok(card.querySelector('.eg-now-card__detail'));
  assert.equal(card.querySelectorAll('a').length, 1, 'exactly one footer tab stop');
  assert.equal(card.querySelector('a').getAttribute('href'), '#live');
  assert.equal(card.hasAttribute('role'), false);
  assert.equal(card.hasAttribute('tabindex'), false);
  assert.equal(card.hasAttribute('aria-label'), false);
  const sm = document.getElementById('now-card-sm');
  assert.equal(sm.getAttribute('data-size'), 'sm');
  const smBody = sm.querySelector('.eg-now-card__body');
  assert.ok(smBody.classList.contains('p-4'));
  assert.ok(smBody.classList.contains('text-body-default'));
  assert.match(smBody.textContent, /Shipping the web catalog layer\./, 'sm renders the full copy');
  assert.ok(sm.querySelector('.eg-now-card__foot'), 'sm renders the full footer');
  for (const id of ['now-omitted', 'now-null', 'now-boolean']) {
    assert.equal(document.getElementById(id).querySelector('.eg-now-card__badge'), null, id);
  }
  // v0.4 (#564): the band paints recipe R1 around the supplied label, the prop never reaches the article, and the
  // explicit default presentation is the same pill as the omitted one.
  for (const [id, inset, size] of [['now-card-band', 'mx-6', 'md'], ['now-card-band-sm', 'mx-4', 'sm']]) {
    const band = document.getElementById(id);
    assert.equal(band.getAttribute('data-size'), size, id);
    assert.equal(band.hasAttribute('statuspresentation'), false, id);
    const wrapper = band.firstElementChild;
    assert.ok(wrapper.classList.contains('eg-now-card__badge'), id);
    for (const utility of [inset, 'mt-6', 'mb-3', 'items-center', 'gap-2', 'rounded-sm', 'border', 'border-alpha-red-22', 'bg-alpha-red-12', 'px-2.5', 'py-1.5', 'font-display', 'text-label-eyebrow', 'text-primitive-red-250', 'uppercase', 'shadow-edge', 'wrap-anywhere']) {
      assert.ok(wrapper.classList.contains(utility), id + ' ' + utility);
    }
    for (const utility of ['px-6', 'pt-6', 'pb-3']) {
      assert.equal(wrapper.classList.contains(utility), false, id + ' ' + utility);
    }
    assert.equal(wrapper.textContent, 'Building', id);
    assert.equal(wrapper.hasAttribute('aria-hidden'), false, id);
    assert.equal(wrapper.querySelector('svg').getAttribute('aria-hidden'), 'true', id);
  }
  const pill = document.getElementById('now-card-pill');
  assert.equal(pill.hasAttribute('statuspresentation'), false);
  assert.equal(pill.firstElementChild.className, badgeWrapper.className);
  ${assertNowCardDate.toString()}
  assertNowCardDate(document);
} finally {
  nowDocument.window.close();
}
import { App, AttachmentFieldSamples, ButtonGroupSamples, ButtonWrapSamples, CarouselSamples, ChipGroupSamples, CountdownSamples, DefaultSearchTrigger, DropzoneSamples, FieldSamples, ListItemSamples, MeterRowSamples, NavListSamples, NoticeSamples, PopoverSamples, PullQuoteSamples, RadioGroupSamples, SearchTriggerSamples, SectionHeaderSamples, SlotSample, SocialLinksSamples, StatSamples, SwitchSamples, TabsSamples, TerminalCardSamples, TimelineSamples, TimelineEvents, TooltipSamples, noticeRecipe, progressEdgeRecipe, statRecipe, tabsRecipe } from './consumer.ts';
// Separate SSR evidence keeps the existing ButtonSamples and client button count unchanged.
{
  const wrapDocument = new JSDOM(renderToString(createElement(ButtonWrapSamples)));
  try {
    const document = wrapDocument.window.document;
    for (const [id, tag, label] of [
      ['button-wrap-native', 'BUTTON', 'Save a long draft title'],
      ['button-wrap-link', 'A', 'View long project details']
    ]) {
      const host = document.getElementById(id);
      assert.equal(host.tagName, tag);
      assert.equal(host.textContent, label);
      for (const utility of ['whitespace-normal', 'wrap-anywhere', 'text-center']) {
        assert.ok(host.classList.contains(utility), id + ' missing ' + utility);
      }
      assert.equal(host.classList.contains('whitespace-nowrap'), false);
      assert.equal(host.hasAttribute('labelwrap'), false);
    }
  } finally {
    wrapDocument.window.close();
  }
}
// TerminalCard SSR: named group, definition pairs, success tone and decorative caret.
{
  const terminalMarkup = renderToString(createElement(TerminalCardSamples));
  assert.equal(terminalMarkup, renderToString(createElement(TerminalCardSamples)));
  const terminalDocument = new JSDOM(terminalMarkup);
  try {
    const terminalRoot = terminalDocument.window.document.querySelector('.eg-terminal-card');
    assert.equal(terminalRoot.getAttribute('role'), 'group');
    assert.equal(terminalRoot.getAttribute('aria-label'), 'Consumer profile');
    assert.equal(terminalRoot.id, 'consumer-terminal-card');
    assert.ok(terminalRoot.classList.contains('eg-surface') && terminalRoot.classList.contains('box-border'));
    assert.ok(terminalRoot.classList.contains('[:root[data-eg-register=pulso]_&]:border-alpha-red-22'));
    const terminalBar = terminalRoot.querySelector('.eg-terminal-card__bar');
    assert.ok(terminalBar.querySelector('svg').getAttribute('aria-hidden') === 'true');
    assert.equal(terminalBar.querySelector('.eg-terminal-card__shell').textContent, 'zsh');
    const terminalCells = terminalRoot.querySelectorAll('dl > dt, dl > dd');
    assert.equal(terminalCells.length, 6);
    assert.equal(terminalCells[2].tagName, 'DT');
    assert.equal(terminalCells[3].getAttribute('data-tone'), 'success');
    assert.equal(terminalCells[3].textContent, 'online');
    const terminalCaret = terminalRoot.querySelector('.eg-terminal-card__caret');
    assert.ok(terminalCaret, 'The caret row renders exactly one decorative cursor');
    assert.equal(terminalCaret.getAttribute('aria-hidden'), 'true');
    assert.equal(terminalCaret.parentElement.tagName, 'DD');
    assert.ok(terminalCaret.classList.contains('animate-pulse'));
    assert.ok(terminalCaret.classList.contains('motion-reduce:animate-none'));
    assert.equal(terminalRoot.querySelector('[tabindex], [aria-live]'), null);
  } finally {
    terminalDocument.window.close();
  }
}
import { ProjectCardActionsSample, ProjectCardSamples, ProjectCardStatusSample } from './consumer.ts';
for (const [projectVariant, projectSize] of [
  ['default', 'md'],
  ['featured', 'sm']
]) {
  const projectDocument = new JSDOM(renderToString(createElement(ProjectCardSamples, { variant: projectVariant, size: projectSize })));
  try {
    const document = projectDocument.window.document;
    const card = document.getElementById('packed-project');
    const heading = document.getElementById(card.getAttribute('aria-labelledby'));
    assert.equal(card.tagName, 'ARTICLE');
    assert.equal(heading.tagName, 'H3');
    assert.equal(heading.textContent, 'Packed project');
    assert.equal(card.getAttribute('data-variant'), projectVariant);
    assert.equal(card.getAttribute('data-size'), projectSize);
    assert.equal(card.hasAttribute('role'), false);
    assert.equal(card.hasAttribute('tabindex'), false);
    assert.equal(card.hasAttribute('aria-live'), false);
    const index = card.querySelector('span[aria-hidden="true"]');
    assert.ok(index, 'The decorative index renders aria-hidden');
    assert.equal(index.textContent, '01');
    assert.equal(card.querySelector('ul.eg-project-card__tags').children.length, 2);
    const pre = card.querySelector('pre.eg-project-card__code');
    assert.equal(pre.getAttribute('aria-label'), 'Install commands');
    assert.equal(pre.querySelectorAll('span[aria-hidden="true"]').length, 1, 'One decorative prompt glyph');
    assert.ok(card.querySelector('.eg-project-card__foot a[href="#packed-project"]'), 'One supplied footer action');
    assert.equal(card.querySelector('.eg-project-card__badge'), null, 'Without a status there is no wrapper');
    assert.equal(document.querySelectorAll('a').length, 1, 'The footer link is the only tab stop');
  } finally {
    projectDocument.window.close();
  }
}
const statusDocument = new JSDOM(renderToString(createElement(ProjectCardStatusSample)));
try {
  const document = statusDocument.window.document;
  const card = document.getElementById('packed-project');
  const wrapper = card.querySelector('.eg-project-card__badge');
  assert.ok(wrapper, 'A supplied status renders in one wrapper');
  assert.equal(card.querySelectorAll('.eg-project-card__badge').length, 1);
  const row = wrapper.parentElement;
  assert.equal(row.parentElement, card, 'The row is a direct child of the card');
  const heading = document.getElementById(card.getAttribute('aria-labelledby'));
  assert.equal(heading.textContent, 'Packed project', 'The heading alone names the card');
  const following = statusDocument.window.Node.DOCUMENT_POSITION_FOLLOWING;
  assert.ok(row.compareDocumentPosition(heading) & following, 'The row precedes the heading');
  assert.equal(row.lastElementChild, wrapper, 'The status is the last element of the row');
  assert.equal(row.firstElementChild.querySelector('span[aria-hidden="true"]').textContent, '01', 'The lead keeps the index');
  assert.ok(row.classList.contains('self-stretch'));
  assert.ok(wrapper.classList.contains('ms-auto'));
  const badge = wrapper.querySelector('.eg-badge');
  assert.equal(badge.getAttribute('data-tone'), 'warning');
  assert.equal(badge.textContent, 'testing');
  assert.ok(badge.querySelector('span[aria-hidden="true"] > svg'), 'The Badge icon stays decorative');
  assert.equal(card.hasAttribute('role'), false);
  assert.equal(card.hasAttribute('tabindex'), false);
  assert.equal(card.hasAttribute('statusbadge'), false);
  assert.equal(document.querySelectorAll('a').length, 1, 'The footer link is still the only tab stop');
} finally {
  statusDocument.window.close();
}
const actionsDocument = new JSDOM(renderToString(createElement(ProjectCardActionsSample)));
try {
  const document = actionsDocument.window.document;
  const card = document.getElementById('packed-actions');
  const footers = card.querySelectorAll('.eg-project-card__foot');
  assert.equal(footers.length, 1, 'One footer holds the supplied actions');
  const controls = [...footers[0].children];
  assert.deepEqual(
    controls.map((control) => control.tagName),
    ['A', 'A', 'BUTTON'],
    'The actions render verbatim in supplied order'
  );
  assert.deepEqual(
    controls.map((control) => control.textContent),
    ['Details', 'GitHub', 'Demo']
  );
  assert.ok(footers[0].classList.contains('flex-wrap'), 'The footer row wraps');
  assert.equal(card.hasAttribute('role'), false);
  assert.equal(card.hasAttribute('tabindex'), false);
  assert.equal(card.querySelectorAll('a, button').length, 3, 'The three supplied actions are the only tab stops');
  assert.equal(card.querySelector('ul, ol, [role="list"]'), null, 'The footer adds no list semantics');
} finally {
  actionsDocument.window.close();
}
import { TipCardSamples } from './consumer.ts';
for (const [tipBadge, tipLevel, tipTitle, variant] of [
  ['Tip', 3, 'Packed tip', undefined],
  ['   ', 6, 'Packed tip six', 'default'],
  ['Tip', 3, 'Packed tip', 'overlay'],
  ['   ', 6, 'Packed tip six', 'overlay']
]) {
  const tipDocument = new JSDOM(renderToString(createElement(TipCardSamples, { badge: tipBadge, level: tipLevel, variant })));
  try {
    const document = tipDocument.window.document;
    const card = document.getElementById('packed-tip');
    const heading = document.getElementById(card.getAttribute('aria-labelledby'));
    assert.equal(card.tagName, 'ARTICLE');
    assert.equal(heading.tagName, tipLevel === 6 ? 'H6' : 'H3', 'The supplied rank names the poster');
    assert.equal(heading.textContent, tipTitle);
    assert.equal(card.getAttribute('data-level'), String(tipLevel));
    assert.ok(heading.classList.contains('wrap-anywhere'), 'The mono label wraps');
    assert.equal(card.hasAttribute('role'), false);
    assert.equal(card.hasAttribute('tabindex'), false);
    assert.equal(card.hasAttribute('aria-live'), false);
    const figure = card.querySelector('figure');
    const wrapper = figure.querySelector('[data-radix-aspect-ratio-wrapper]');
    assert.match(wrapper.getAttribute('style'), /padding-bottom:\s*150%/, 'The card fixes 2:3 internally');
    assert.equal(figure.getAttribute('data-ratio'), String(2 / 3));
    assert.equal(figure.querySelector('img').getAttribute('alt'), 'Cover of the packed tip');
    assert.ok(figure.querySelector('img').className.includes('object-left'), 'The focal point reaches the crop');
    const caption = card.querySelector('.eg-tip-card__cap');
    assert.equal(caption, figure.nextElementSibling);
    assert.equal(caption.classList.contains('bg-surface-0'), variant === 'overlay');
    assert.equal(figure.parentElement === card, variant !== 'overlay');
    assert.equal(card.hasAttribute('variant'), false);
    const badge = card.querySelector('.eg-badge');
    if (tipBadge === 'Tip') {
      assert.equal(badge.textContent, 'Tip');
      assert.equal(badge.nextElementSibling, heading, 'The badge precedes the label in the caption row');
    } else {
      assert.equal(badge, null, 'Whitespace-only badge leaves no empty pill');
    }
  } finally {
    tipDocument.window.close();
  }
}
import { photoFrameNumericSamples, photoFrameSamples } from './consumer.ts';
const photoFrameDocument = new JSDOM(renderToString(createElement(photoFrameSamples)));
try {
  const photoFrameFigure = photoFrameDocument.window.document.querySelector('figure');
  assert.equal(photoFrameFigure.id, 'consumer-photo-frame');
  assert.equal(photoFrameFigure.getAttribute('data-ratio'), 'auto');
  assert.equal(photoFrameFigure.querySelector('[data-radix-aspect-ratio-wrapper]'), null);
  assert.equal(photoFrameFigure.querySelector('img').getAttribute('alt'), 'Grid');
  assert.equal(photoFrameFigure.querySelector('img').getAttribute('loading'), 'lazy');
  assert.ok(photoFrameFigure.querySelector('img').classList.contains('object-left-top'));
  assert.ok(photoFrameFigure.querySelector('img').classList.contains('object-contain'));
  assert.equal(photoFrameFigure.querySelector('img').classList.contains('object-cover'), false);
  assert.equal(photoFrameFigure.querySelector('figcaption').textContent, 'Grid caption');
  assert.equal(photoFrameFigure.hasAttribute('role'), false);
} finally { photoFrameDocument.window.close(); }
// A numeric proportion keeps the AspectRatio reservation without any inline image appearance.
const photoFrameNumericDocument = new JSDOM(renderToString(createElement(photoFrameNumericSamples)));
try {
  const numericFigure = photoFrameNumericDocument.window.document.querySelector('figure');
  const numericWrapper = numericFigure.querySelector('[data-radix-aspect-ratio-wrapper]');
  assert.equal(numericFigure.getAttribute('data-ratio'), String(716 / 890));
  assert.ok(Math.abs(Number.parseFloat(numericWrapper.style.paddingBottom) - 100 / (716 / 890)) < 0.001);
  assert.equal(numericFigure.querySelector('img').hasAttribute('style'), false);
} finally { photoFrameNumericDocument.window.close(); }
const photoFrameOverlayDocument = new JSDOM(renderToString(createElement(photoFrameNumericSamples, { overlay: true })));
try {
  const figure = photoFrameOverlayDocument.window.document.querySelector('figure');
  assert.equal(figure.getAttribute('data-variant'), 'accented');
  assert.equal(figure.hasAttribute('captionplacement'), false);
  assert.equal(figure.querySelectorAll('figcaption').length, 1);
  assert.equal(figure.lastElementChild.tagName, 'FIGCAPTION');
  assert.equal(figure.lastElementChild.textContent, 'Studio context');
  assert.ok(figure.querySelector('.eg-photo__label').classList.contains('bg-surface-2'));
} finally { photoFrameOverlayDocument.window.close(); }
// Navigation SSR covers native semantics and a fully controlled open group on both React majors.
const navDocument = new JSDOM(renderToString(createElement(NavListSamples, { open: true })));
try {
  const nav = navDocument.window.document.querySelector('nav');
  assert.equal(nav.getAttribute('aria-label'), 'Workspace');
  assert.ok(nav.classList.contains('eg-nav-list'));
  assert.equal(nav.querySelector('a').getAttribute('aria-current'), 'page');
  assert.ok(nav.querySelector('a').classList.contains('eg-surface'));
  assert.equal(nav.querySelector('button').getAttribute('aria-expanded'), 'true');
  const draft = nav.querySelector('[href="#drafts"]');
  assert.ok(draft.textContent.includes('Needs attention'));
  assert.equal(draft.getAttribute('hreflang'), 'fr');
  assert.equal(draft.getAttribute('lang'), null);
  assert.equal(nav.querySelector('[href="#home"]').getAttribute('hreflang'), null);
  const staticLink = nav.querySelector('ul[aria-labelledby] a');
  assert.equal(staticLink.getAttribute('lang'), 'en-GB');
  assert.equal(staticLink.getAttribute('hreflang'), 'fr-FR');
  assert.equal(nav.getAttribute('lang'), null);
  assert.equal(nav.querySelector('[role="menu"]'), null);
} finally {
  navDocument.window.close();
}
const { SelectTileSamples } = await import('./consumer.ts');
for (const multiple of [false, true]) {
  const tiles = new JSDOM(renderToString(createElement(SelectTileSamples, { multiple })));
  try {
    const group = tiles.window.document.querySelector('.eg-select-tile');
    assert.equal(group.getAttribute('role'), multiple ? 'group' : 'radiogroup');
    const buttons = group.querySelectorAll('button');
    assert.equal(buttons.length, 2);
    assert.equal(buttons[0].children.length, 0);
    assert.equal(tiles.window.document.getElementById(buttons[0].getAttribute('aria-labelledby')).textContent, 'Camera');
    assert.equal(buttons[1].getAttribute(multiple ? 'aria-pressed' : 'aria-checked'), multiple ? 'true' : 'false');
    assert.equal(group.querySelector('img').getAttribute('alt'), '');
    assert.equal(group.querySelector('[data-radix-aspect-ratio-wrapper]').style.paddingBottom, multiple ? '56.25%' : '125%');
    assert.equal(group.querySelectorAll('input').length, multiple ? 0 : 2, 'Single SSR inputs remain Radix-owned');
  } finally {
    tiles.window.close();
  }
}
const { SelectTileTextOnlySample } = await import('./consumer.ts');
const textTiles = new JSDOM(renderToString(createElement(SelectTileTextOnlySample)));
try {
  const group = textTiles.window.document.querySelector('.eg-select-tile');
  assert.equal(group.getAttribute('role'), 'radiogroup');
  assert.equal(group.hasAttribute('variant'), false);
  assert.equal(group.querySelector('img, [data-radix-aspect-ratio-wrapper]'), null);
  assert.equal(group.querySelectorAll('button').length, 2);
  assert.ok(group.textContent.includes('Camera'));
} finally {
  textTiles.window.close();
}
// Popover SSR renders only the named button: the dialog is an internal client portal.
const popoverDocument = new JSDOM(renderToString(createElement(PopoverSamples)));
try {
  const trigger = popoverDocument.window.document.getElementById('popover-trigger');
  assert.equal(trigger.tagName, 'BUTTON');
  assert.equal(trigger.type, 'button');
  assert.equal(trigger.textContent, 'Packed settings');
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(popoverDocument.window.document.querySelector('[role="dialog"]'), null);
} finally {
  popoverDocument.window.close();
}
const carouselDocument = new JSDOM(renderToString(createElement(CarouselSamples)));
try {
  const document = carouselDocument.window.document;
  const root = document.querySelector('.eg-carousel');
  assert.equal(root.getAttribute('aria-roledescription'), 'carousel');
  assert.equal(document.getElementById(root.getAttribute('aria-labelledby')).textContent, 'Highlights');
  assert.equal(root.querySelectorAll('[aria-roledescription="slide"]').length, 3);
  assert.equal(root.querySelectorAll('[tabindex="0"]').length, 1);
  assert.equal(root.querySelector('[aria-current="true"]').getAttribute('aria-label'), '1 of 3: Alpha');
  assert.equal(root.querySelector('[role="status"]').textContent, '');
  assert.equal(root.querySelector('.eg-progress').getAttribute('aria-hidden'), 'true');
  assert.ok(root.textContent.includes('01 / 03'));
} finally { carouselDocument.window.close(); }
assert.ok(renderToString(createElement(CarouselSamples, { empty: true })).includes('No slides'));
const fullWidthCarousel = new JSDOM(renderToString(createElement(CarouselSamples, { trackLayout: 'full-width' })));
try {
  const root = fullWidthCarousel.window.document.querySelector('.eg-carousel');
  const track = root.querySelector('[aria-roledescription="slide"]').parentElement;
  assert.equal(root.hasAttribute('tracklayout'), false);
  for (const name of ['gap-0', 'p-0', 'overflow-x-auto', '[scrollbar-width:none]', '[&::-webkit-scrollbar]:hidden']) {
    assert.ok(track.classList.contains(name), name);
  }
  const slide = root.querySelector('[aria-current="true"]');
  for (const name of ['basis-full', 'snap-center', 'focus-visible:-outline-offset-(--focus-width)']) {
    assert.ok(slide.classList.contains(name), name);
  }
  assert.equal(slide.classList.contains('focus-visible:shadow-[var(--shadow-focus)]'), false);
} finally { fullWidthCarousel.window.close(); }
// v0.4 current-slide emphasis (#557): consumed by the hook, never forwarded, classes only.
const emphasisCarousel = new JSDOM(renderToString(createElement(CarouselSamples, { variant: 'current-emphasis' })));
const emphasisFullWidth = new JSDOM(renderToString(createElement(CarouselSamples, { variant: 'current-emphasis', trackLayout: 'full-width' })));
try {
  const root = emphasisCarousel.window.document.querySelector('.eg-carousel');
  const track = root.querySelector('[aria-roledescription="slide"]').parentElement;
  assert.equal(root.hasAttribute('variant'), false);
  assert.equal(root.querySelectorAll('[aria-current="true"]').length, 1);
  assert.equal(root.querySelector('[aria-current="true"]').getAttribute('aria-label'), '1 of 3: Alpha');
  for (const name of ['px-6', 'pt-5', 'pb-7']) {
    assert.ok(track.classList.contains(name), name);
  }
  assert.equal(track.classList.contains('p-2'), false);
  for (const slide of root.querySelectorAll('[aria-roledescription="slide"]')) {
    for (const name of ['rounded-xl', 'border-transparent', 'aria-[current=true]:border-border-brand', 'aria-[current=true]:shadow-[var(--shadow-glow-base)]', 'forced-colors:aria-[current=true]:outline-[color:Highlight]']) {
      assert.ok(slide.classList.contains(name), name);
    }
    assert.equal(slide.classList.contains('rounded-lg'), false);
  }
  const wide = emphasisFullWidth.window.document.querySelector('.eg-carousel');
  assert.equal(wide.hasAttribute('variant'), false);
  assert.ok(wide.querySelector('[aria-roledescription="slide"]').parentElement.classList.contains('p-0'));
  for (const slide of wide.querySelectorAll('[aria-roledescription="slide"]')) {
    assert.equal(slide.classList.contains('border-transparent'), false);
    assert.equal(slide.classList.contains('rounded-lg'), true);
  }
} finally { emphasisCarousel.window.close(); emphasisFullWidth.window.close(); }
const railCarousel = new JSDOM(renderToString(createElement(CarouselSamples, {
  trackLayout: 'rail', variant: 'current-emphasis', value: 'beta',
  actions: createElement('a', { href: '#archive' }, 'Browse archive')
})));
try {
  const root = railCarousel.window.document.querySelector('.eg-carousel');
  const action = root.querySelector('a[href="#archive"]');
  const slides = [...root.querySelectorAll('[aria-roledescription="slide"]')];
  assert.equal(action?.textContent, 'Browse archive');
  assert.equal(slides[0].parentElement.contains(action), false);
  assert.equal(slides.length, 3);
  assert.equal(slides[1].getAttribute('aria-current'), 'true');
  assert.ok(slides.every((slide) => slide.classList.contains('basis-(--eg-carousel-rail-basis)')));
  assert.equal(root.matches('[tracklayout], [variant], [actions]'), false);
} finally { railCarousel.window.close(); }
const coverflowCarousel = new JSDOM(renderToString(createElement(CarouselSamples, {
  trackLayout: 'rail', fadeEdges: true, hideScrollbar: true, coverflow: true, value: 'beta'
})));
try {
  const root = coverflowCarousel.window.document.querySelector('.eg-carousel');
  const current = root.querySelector('[aria-roledescription="slide"][aria-current="true"]');
  const viewport = current.parentElement;
  assert.ok(viewport.classList.contains('overflow-x-auto'));
  assert.ok(viewport.classList.contains('[scrollbar-width:none]'));
  assert.ok(viewport.classList.contains('perspective-[1400px]'));
  assert.ok(viewport.parentElement.classList.contains('focus-within:mask-none'));
  assert.equal(viewport.classList.contains('focus-within:mask-none'), false);
  assert.equal(current.style.getPropertyValue('--eg-rail-d'), '0');
  assert.equal(current.style.getPropertyValue('--eg-rail-ad'), '0');
  assert.equal(root.matches('[fadeedges], [hidescrollbar], [coverflow]'), false);
} finally { coverflowCarousel.window.close(); }
// MeterRow SSR has one semantic owner, coherent text and generated description references.
for (const value of [42.5, Number.NaN]) {
  const dom = new JSDOM(renderToString(createElement(MeterRowSamples, { value })));
  try {
    const document = dom.window.document;
    const row = document.getElementById('consumer-meter-row');
    const bar = row.querySelector('[role="progressbar"]');
    assert.equal(row.hasAttribute('role'), false);
    assert.equal(row.querySelectorAll('[role="progressbar"]').length, 1);
    assert.equal(bar.getAttribute('aria-label'), 'Import files');
    assert.equal(bar.getAttribute('aria-valuenow'), Number.isFinite(value) ? '42.5' : null);
    assert.equal(bar.getAttribute('aria-valuetext'), Number.isFinite(value) ? '42.5%' : null);
    const ids = bar.getAttribute('aria-describedby').split(' ');
    assert.equal(ids.map((id) => document.getElementById(id).textContent).join(' '), Number.isFinite(value) ? 'Keep this tab open' : 'Preparing import Keep this tab open');
    assert.equal(row.querySelector('output, meter, [aria-live]'), null);
  } finally {
    dom.window.close();
  }
}
// Menu's body portal is client-only; SSR exposes only the consumer-owned trigger.
const { AccountMenuSample: SSRAccountMenuSample } = await import('./consumer.ts');
const accountDocument = new JSDOM(renderToString(createElement(SSRAccountMenuSample)));
try {
  const trigger = accountDocument.window.document.querySelector('#account-trigger');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(trigger.getAttribute('aria-label'), 'Account menu');
  assert.ok(trigger.closest('.eg-user-menu'));
  assert.equal(accountDocument.window.document.querySelector('[role="menu"]'), null);
} finally { accountDocument.window.close(); }
const { MenuSample } = await import('./consumer.ts');
const menuDocument = new JSDOM(renderToString(createElement(MenuSample)));
try {
  const menuTrigger = menuDocument.window.document.querySelector('#menu-trigger');
  assert.equal(menuTrigger.tagName, 'BUTTON');
  assert.equal(menuTrigger.getAttribute('aria-haspopup'), 'menu');
  assert.equal(menuTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(menuDocument.window.document.querySelector('[role="menu"]'), null);
} finally {
  menuDocument.window.close();
}

// ChipGroup SSR preserves both mode-specific semantics, data order and shared Chip anatomy.
const chipGroupDocument = new JSDOM(renderToString(createElement(ChipGroupSamples)));
try {
  const document = chipGroupDocument.window.document;
  const single = document.getElementById('chip-group-single');
  const multiple = document.getElementById('chip-group-multiple');
  for (const group of [single, multiple]) {
    assert.equal(group.getAttribute('role'), 'group');
    assert.ok(group.classList.contains('eg-chip-group'));
    assert.equal(group.querySelectorAll('button.eg-chip').length, 3);
    assert.equal(group.querySelector('[aria-hidden="true"]').textContent, '→');
    assert.ok(group.querySelector('button:last-child').disabled);
  }
  assert.equal(single.getAttribute('aria-label'), 'Topic');
  assert.equal(single.querySelector('[role="radio"]').getAttribute('aria-checked'), 'true');
  assert.equal(multiple.querySelector('button').getAttribute('aria-pressed'), 'true');
  assert.equal(document.querySelectorAll('input').length, 0, 'ToggleGroup has no hidden form inputs');
} finally {
  chipGroupDocument.window.close();
}
const itemDocument = new JSDOM(renderToString(createElement(ListItemSamples)));
try {
  const item = itemDocument.window.document.getElementById('consumer-item');
  assert.equal(item.tagName, 'LI');
  assert.equal(item.getAttribute('data-state'), 'off');
  assert.equal(item.getAttribute('data-variant'), 'row');
  assert.equal(item.querySelector('button').textContent, 'Show');
  assert.equal(item.querySelector('img').alt, 'Release artwork');
  for (const name of ['role', 'tabindex', 'aria-disabled', 'aria-selected', 'draggable']) {
    assert.equal(item.hasAttribute(name), false);
  }
} finally {
  itemDocument.window.close();
}
const noticeDocument = new JSDOM(renderToString(createElement(NoticeSamples, { tone: 'danger', size: 'sm' })));
try {
  const notice = noticeDocument.window.document.getElementById('queue-notice');
  assert.equal(notice.getAttribute('role'), 'alert');
  assert.equal(notice.getAttribute('data-size'), 'sm');
  assert.equal(notice.querySelector('strong').textContent, 'Queue ready.');
  assert.equal(notice.querySelector('svg').parentElement.getAttribute('aria-hidden'), 'true');
  assert.equal(notice.querySelector('[role], [aria-live], .eg-notice__actions'), null);
  assert.ok(notice.classList.contains('eg-notice') && notice.classList.contains('eg-surface'));
  assert.ok(noticeRecipe.split(' ').includes('eg-surface'));
  assert.doesNotMatch(noticeRecipe, /eg-notice|eg-toast|role=|aria-/);
} finally {
  noticeDocument.window.close();
}
const groupDocument = new JSDOM(renderToString(createElement(ButtonGroupSamples)));
try {
  const group = groupDocument.window.document.getElementById('grouped-actions');
  assert.equal(group.tagName, 'DIV');
  assert.equal(group.getAttribute('role'), 'group');
  assert.equal(group.getAttribute('aria-label'), 'Save options');
  assert.equal(group.getAttribute('aria-describedby'), 'group-help');
  assert.ok(group.classList.contains('eg-button-group'));
  assert.ok(group.classList.contains('gap-0.5'));
  assert.ok(group.classList.contains('flex-nowrap'));
  assert.ok(group.classList.contains('*:not-first:rounded-s-sm'));
  assert.equal(group.children.length, 2);
  assert.ok([...group.children].every((item) => item.tagName === 'BUTTON'));
  assert.equal(group.querySelector('[aria-haspopup], [aria-expanded]'), null);
} finally {
  groupDocument.window.close();
}
// Countdown SSR is the deterministic initializing placeholder: no digits, clock read or live region.
const tabsDocument = new JSDOM(renderToString(createElement(TabsSamples, { segmented: true })));
try {
  const document = tabsDocument.window.document;
  const root = document.getElementById('consumer-tabs');
  assert.ok(root.classList.contains('eg-tabs') && root.classList.contains('mt-4'));
  assert.ok(!root.classList.contains('mt-2'));
  const list = root.querySelector('[role="tablist"]');
  assert.equal(list.getAttribute('aria-label'), 'Post views');
  assert.ok(list.classList.contains('eg-surface') && list.classList.contains('p-0.75'));
  assert.ok(!list.classList.contains('p-0') && !list.classList.contains('p-6'));
  const triggers = [...list.querySelectorAll('[role="tab"]')];
  assert.deepEqual(triggers.map((tab) => tab.textContent), ['Queue 0', 'Drafts 312', 'Unavailable']);
  for (const trigger of triggers) {
    for (const name of ['isolate', 'border', 'border-transparent', 'data-[state=active]:border-border-brand', 'data-[state=active]:bg-state-selected-surface', 'data-[state=active]:before:bg-border-brand', 'data-[state=active]:before:pointer-events-none']) {
      assert.ok(trigger.classList.contains(name), 'Segmented trigger must carry ' + name);
    }
    const panel = document.getElementById(trigger.getAttribute('aria-controls'));
    assert.equal(panel.getAttribute('aria-labelledby'), trigger.id);
    assert.equal(panel.getAttribute('role'), 'tabpanel');
    assert.equal(panel.hidden, trigger.getAttribute('aria-selected') !== 'true');
  }
  assert.equal(root.querySelector('[role="tabpanel"]:not([hidden])').textContent, 'Queued posts');
  assert.ok(!root.textContent.includes('Draft posts'));
  assert.ok(tabsRecipe.includes('eg-tabs'));
} finally {
  tabsDocument.window.close();
}
const wrappedTabsDocument = new JSDOM(renderToString(createElement(TabsSamples, { segmented: true, fullWidth: true, labelWrap: true })));
try {
  const root = wrappedTabsDocument.window.document.getElementById('consumer-tabs');
  const list = root.querySelector('[role="tablist"]');
  assert.ok(['eg-surface', 'grid', 'grid-flow-col', 'auto-cols-[1fr]', 'w-full', 'self-stretch', 'overflow-x-auto'].every((name) => list.classList.contains(name)));
  assert.ok(!list.classList.contains('inline-flex') && !list.classList.contains('[scrollbar-width:none]'));
  const tab = list.querySelector('[role="tab"]');
  // Full width + label wrap keeps words whole (wrap-break-word); wrap-anywhere is for label wrap alone.
  assert.ok(['whitespace-normal', 'wrap-break-word', 'text-start', 'justify-start', 'py-1'].every((name) => tab.classList.contains(name)));
  assert.ok(!tab.classList.contains('wrap-anywhere'), 'Full-width wrapped tabs do not break words anywhere');
  assert.ok(!tab.classList.contains('whitespace-nowrap') && !tab.classList.contains('justify-center'));
  assert.ok(tab.querySelector('span').classList.contains('whitespace-nowrap'));
  assert.equal(tab.textContent, 'Queue 0');
  assert.equal(root.hasAttribute('fullwidth'), false);
  assert.equal(root.hasAttribute('labelwrap'), false);
} finally {
  wrappedTabsDocument.window.close();
}
const actionTabsDocument = new JSDOM(renderToString(createElement(TabsSamples, {
  segmented: true,
  fullWidth: true,
  labelWrap: true,
  actions: createElement('button', { type: 'button' }, 'Add account')
})));
try {
  const root = actionTabsDocument.window.document.getElementById('consumer-tabs');
  const list = root.querySelector('[role="tablist"]');
  const area = list.parentElement;
  const row = area.parentElement;
  const action = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Add account');
  assert.ok(action, 'Packed Tabs renders the supplied action');
  assert.equal(action.parentElement, area.nextElementSibling);
  assert.ok(action.parentElement.classList.contains('shrink-0'));
  assert.ok(!list.contains(action) && !area.contains(action));
  assert.equal(area.children.length, 3, 'The slot follows the list and both compact scroll buttons');
  const panel = root.querySelector('[role="tabpanel"]:not([hidden])');
  assert.equal(panel.parentElement, root);
  assert.equal(row.nextElementSibling, panel);
  assert.equal(panel.textContent, 'Queued posts');
  assert.equal(root.hasAttribute('actions'), false);
} finally {
  actionTabsDocument.window.close();
}
const countdownDocument = new JSDOM(renderToString(createElement(CountdownSamples)));
try {
  const timer = countdownDocument.window.document.getElementById('launch-timer');
  assert.equal(timer.getAttribute('role'), 'timer');
  assert.equal(timer.getAttribute('aria-live'), 'off');
  assert.equal(timer.getAttribute('data-state'), 'initializing');
  const label = countdownDocument.window.document.getElementById(timer.getAttribute('aria-labelledby'));
  assert.equal(label.textContent, 'Directo en');
  const described = timer.getAttribute('aria-describedby').split(' ');
  assert.equal(described[0], 'launch-hint', 'Consumer descriptions are kept first');
  const time = timer.querySelector('time');
  assert.equal(time.getAttribute('datetime'), '2030-01-02T01:01:01.000Z');
  assert.equal(time.textContent, 'Jan 2, 2030, 01:01:01 UTC');
  assert.deepEqual(described.slice(1), [time.id, timer.lastElementChild.id]);
  assert.equal(timer.lastElementChild.textContent, 'Calculating time remaining');
  assert.ok(timer.classList.contains('eg-countdown') && timer.classList.contains('mt-2'));
  assert.equal(timer.querySelector('.eg-countdown__row'), null, 'No digits before a client sample');
  assert.equal(timer.hasAttribute('tabindex'), false);
} finally {
  countdownDocument.window.close();
}
const unavailableCountdown = renderToString(createElement(CountdownSamples, { deadline: Number.NaN }));
assert.ok(unavailableCountdown.includes('data-state="unavailable"') && unavailableCountdown.includes('Time unavailable'));
assert.doesNotMatch(unavailableCountdown, /<time|eg-countdown__row/);
// Field SSR uses real public types/controls; DOM text assertions tolerate React's text separators.
const { FieldMessageSamples: SSRFieldMessageSamples } = await import('./consumer.ts');
for (const tone of ['description', 'info', 'warning', 'success', 'error']) {
  const dom = new JSDOM(renderToString(createElement(SSRFieldMessageSamples, { tone })));
  try {
    const document = dom.window.document;
    const message = document.getElementById('standalone-message');
    assert.equal(message.tagName, 'P');
    assert.equal(message.textContent, 'Message text');
    assert.ok(message.classList.contains('eg-field-message'));
    assert.equal(message.querySelector('svg') === null, tone === 'description');
    const rich = document.getElementById('rich-description');
    assert.equal(rich.tagName, 'DIV');
    assert.equal(rich.querySelector('a[href="#setup"] > code').textContent, 'config.json');
    assert.equal(rich.hasAttribute('tabindex'), false);
    assert.equal(document.querySelector('[role="alert"], [role="status"], [aria-live]'), null);
    assert.equal(document.getElementById('message-control').getAttribute('aria-invalid'), null);
    const fieldControl = document.getElementById('message-field-control');
    const guidance = document.getElementById(fieldControl.getAttribute('aria-describedby'));
    assert.equal(guidance.textContent, 'Looks good.');
    assert.ok(guidance.classList.contains('text-status-success'));
    assert.equal(fieldControl.getAttribute('aria-invalid'), null);
  } finally { dom.window.close(); }
}
const fieldDocument = new JSDOM(renderToString(createElement(FieldSamples)));
try {
  const document = fieldDocument.window.document;
  const field = document.getElementById('post-field');
  const input = document.getElementById('post-control');
  assert.ok(field.classList.contains('eg-field') && field.classList.contains('col-span-full'));
  assert.equal(field.getAttribute('data-state'), 'invalid');
  assert.equal(field.querySelector('label').htmlFor, input.id);
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  const descriptions = input.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id).textContent);
  assert.deepEqual(descriptions, ['External guidance', 'Shorten the post', '294 / 280', 'Posting guide']);
  const aside = field.querySelector('[data-field-aside]');
  assert.equal(input.getAttribute('aria-describedby').split(' ').at(-1), aside.id);
  assert.equal(aside.querySelector('a').getAttribute('href'), '#posting');
  assert.equal(input.compareDocumentPosition(aside), document.defaultView.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(field.querySelector('output').getAttribute('for'), input.id);
  assert.equal(field.querySelector('[data-state="over"]').textContent, '294 / 280');
  assert.equal(field.querySelector('[aria-live], [role="alert"]'), null);
  const choice = document.getElementById('choice-field');
  assert.equal(choice.firstElementChild.getAttribute('role'), 'checkbox');
  const trailing = document.getElementById('trailing-field');
  // Radix may render a hidden native input after the switch (SSR/forms); the visible order stays label, message, control.
  assert.ok([3, 4].includes(trailing.children.length));
  if (trailing.children.length === 4) assert.equal(trailing.children[3].tagName, 'INPUT');
  assert.equal(trailing.children[0].querySelector('label').textContent, 'Release alerts');
  assert.equal(trailing.children[1].querySelector('.eg-field-message').textContent, 'Receive release news');
  assert.equal(trailing.children[2].getAttribute('role'), 'switch');
  assert.equal(trailing.children[0].querySelector('label').htmlFor, trailing.children[2].id);
  const slider = document.getElementById('slider-field').querySelector('[role="slider"]');
  assert.equal(slider.getAttribute('aria-invalid'), 'true');
  assert.equal(document.getElementById(slider.getAttribute('aria-describedby')).textContent, 'Size is too large');
} finally {
  fieldDocument.window.close();
}
// SocialLinks SSR: genuine anchors, one hidden name and explicit opt-in new browsing contexts.
const socialDocument = new JSDOM(renderToString(createElement(SocialLinksSamples)));
try {
  const document = socialDocument.window.document;
  const list = document.querySelector('ul[role="list"]');
  assert.equal(list.getAttribute('aria-label'), 'Social profiles');
  assert.equal(list.children.length, 2);
  assert.ok([...list.children].every((item) => item.tagName === 'LI'));
  const [same, external] = list.querySelectorAll('a');
  assert.equal(same.textContent, 'Project GitHub');
  assert.equal(same.hasAttribute('target'), false);
  assert.equal(external.textContent, 'Project videos (opens in a new tab)');
  assert.equal(external.getAttribute('target'), '_blank');
  assert.equal(external.getAttribute('rel'), 'me NOOPENER noreferrer');
  assert.equal(external.hasAttribute('aria-label'), false);
  assert.equal(document.querySelectorAll('button,[role="button"]').length, 0);
  assert.ok(same.classList.contains('size-12'));
  assert.equal(document.querySelectorAll('.eg-social__label').length, 1);
  assert.equal(renderToString(createElement(SocialLinksSamples, { items: [] })), '');
  const ghost = renderToString(createElement(SocialLinksSamples, { caption: null, variant: 'ghost', size: 'md', inline: true, gap: 1 }));
  assert.ok(ghost.includes('size-10') && ghost.includes('gap-5') && !ghost.includes('gap-1') && ghost.includes('flex-wrap'));
  assert.ok(!ghost.includes('eg-social__label'));
} finally {
  socialDocument.window.close();
}
// Stat SSR: a labelled group per figure, unformatted values and the hidden no-data dash.
const timelineDocument = new JSDOM(renderToString(createElement(TimelineSamples)) + renderToString(createElement(TimelineEvents)));
try {
  const log = timelineDocument.window.document.querySelector('[role="log"]');
  assert.equal(log.getAttribute('aria-live'), 'polite');
  assert.equal(log.getAttribute('aria-relevant'), 'additions');
  assert.equal(log.getAttribute('aria-atomic'), 'false');
  assert.equal(log.querySelectorAll('ol[role="list"] > li').length, 1);
  assert.ok(log.textContent.includes('Community') && log.textContent.includes('Moderator') && log.textContent.includes('Instruction'));
  assert.equal(log.querySelector('.eg-timeline__cmd').textContent, '<b>!help</b>');
  assert.equal(log.querySelector('.eg-avatar').getAttribute('aria-hidden'), 'true');
  assert.equal(log.querySelector('[role="group"]').tabIndex, 0);
  assert.equal(timelineDocument.window.document.querySelector('[role="region"]').getAttribute('aria-live'), 'off');
} finally { timelineDocument.window.close(); }
const statDocument = new JSDOM(renderToString(createElement(StatSamples, { highlighted: true, value: '1,200' })));
try {
  const document = statDocument.window.document;
  const subs = document.getElementById('subs-total');
  assert.equal(subs.getAttribute('role'), 'group');
  assert.equal(subs.getAttribute('data-state'), 'highlighted');
  assert.equal(subs.title, 'Subscriptions');
  assert.ok(subs.classList.contains('eg-stat') && subs.classList.contains('col-span-2'));
  const label = document.getElementById(subs.getAttribute('aria-labelledby'));
  assert.ok(label !== null && label.parentElement === subs, 'Stat group is named by its own visible label');
  assert.equal(label.textContent, 'Subs');
  assert.deepEqual([...subs.children].map((child) => child.className.split(' ')[0]), ['eg-stat-label', 'eg-stat-value', 'eg-stat-delta']);
  assert.equal(subs.querySelector('.eg-stat-value').textContent, '1,200');
  assert.equal(subs.querySelector('.eg-stat-delta').textContent, '+1 10 s ago');
  const superchats = document.getElementById('superchats-total');
  assert.equal(superchats.hasAttribute('data-state'), false);
  assert.equal(superchats.querySelector('.eg-stat-delta'), null);
  const figure = superchats.querySelector('.eg-stat-value');
  assert.equal(figure.getAttribute('data-state'), 'unavailable');
  assert.equal(figure.firstElementChild.getAttribute('aria-hidden'), 'true');
  assert.equal(figure.firstElementChild.textContent, '—');
  assert.equal(figure.lastElementChild.className, 'sr-only');
  assert.equal(figure.lastElementChild.textContent, 'Unavailable');
  assert.ok(figure.classList.contains('text-display-stat-sm'));
  assert.notEqual(label.id, document.getElementById(superchats.getAttribute('aria-labelledby')).id);
  assert.ok(statRecipe.includes('px-3') && statRecipe.startsWith('eg-stat '));
} finally {
  statDocument.window.close();
}
// SectionHeader SSR: multilingual runs preserve language, decoration and lede typography.
{
  const { SectionHeaderMultilingualSamples } = await import('./consumer.ts');
  const markup = renderToString(createElement(SectionHeaderMultilingualSamples));
  assert.equal(markup, renderToString(createElement(SectionHeaderMultilingualSamples)));
  const dom = new JSDOM(markup);
  try {
    const header = dom.window.document.querySelector('header.eg-section-head');
    const heading = header.querySelector('h2');
    assert.equal(header.getAttribute('lang'), 'fr');
    assert.equal(header.getAttribute('dir'), 'rtl');
    assert.equal(heading.textContent, 'Hotel / Hotel');
    assert.deepEqual([...heading.children].map((span) => span.getAttribute('lang')), ['es', null, 'en']);
    assert.equal(heading.children[1].getAttribute('aria-hidden'), 'true');
    assert.equal(heading.children[0].hasAttribute('aria-hidden'), false);
    const lede = header.querySelector('p.eg-section-head__lede');
    assert.ok(lede.classList.contains('eg-text') && lede.classList.contains('text-body-muted'));
    assert.deepEqual([...lede.children].map((span) => span.getAttribute('lang')), ['es', 'en']);
    assert.equal(header.firstElementChild.children.length, 1);
  } finally {
    dom.window.close();
  }
}
// SectionHeader SSR: native heading/IDs, complete phrase and a presentational inline rule.
for (const variant of ['stack', 'split', 'inline']) {
  const markup = renderToString(createElement(SectionHeaderSamples, { variant }));
  assert.equal(markup, renderToString(createElement(SectionHeaderSamples, { variant })));
  const dom = new JSDOM(markup);
  try {
    const header = dom.window.document.querySelector('header.eg-section-head');
    const heading = header.querySelector('h3');
    assert.equal(header.id, 'consumer-section-header');
    assert.equal(header.hasAttribute('title'), false);
    assert.equal(heading.id, 'consumer-section-title');
    assert.equal(heading.textContent, 'Build together.');
    assert.ok(heading.classList.contains('text-title-section'));
    assert.ok(heading.lastElementChild.classList.contains('inline'));
    assert.ok(heading.lastElementChild.classList.contains('text-fg-brand-raised'));
    assert.equal(header.querySelector('.eg-divider')?.getAttribute('role') ?? null, variant === 'inline' ? 'none' : null);
    assert.equal(header.querySelector('[tabindex], [aria-live], [data-state], [role="separator"]'), null);
  } finally {
    dom.window.close();
  }
  const fallback = renderToString(createElement(SectionHeaderSamples, { variant, optional: false }));
  assert.ok(fallback.includes('flex flex-col items-start gap-5'));
  assert.ok(!fallback.includes('eg-divider') && !fallback.includes('eg-section-head__lede'));
}
// SearchTrigger SSR: deterministic native launcher, decorative icon/hint and no fabricated popup claims.
const searchDocument = new JSDOM(
  renderToString(createElement(DefaultSearchTrigger)) +
    renderToString(createElement(SearchTriggerSamples)) +
    renderToString(createElement(SearchTriggerSamples, { compact: true }))
);
try {
  assert.equal(renderToString(createElement(SearchTriggerSamples)), renderToString(createElement(SearchTriggerSamples)));
  const [plain, full, compact] = searchDocument.window.document.body.children;
  for (const button of [plain, full, compact]) {
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.getAttribute('type'), 'button');
    assert.ok(button.classList.contains('eg-search') && button.classList.contains('eg-surface'));
    assert.equal(button.querySelector('svg').getAttribute('aria-hidden'), 'true');
    for (const name of ['aria-haspopup', 'aria-expanded', 'aria-controls', 'data-state', 'role']) {
      assert.equal(button.hasAttribute(name), false, name);
    }
  }
  assert.equal(plain.getAttribute('aria-label'), 'Search…');
  assert.equal(plain.textContent, 'Search…');
  assert.equal(plain.querySelector('kbd'), null);
  assert.equal(plain.hasAttribute('aria-keyshortcuts'), false);
  assert.equal(full.getAttribute('aria-label'), 'Search docs…');
  assert.equal(full.getAttribute('aria-keyshortcuts'), 'Control+K');
  assert.equal(full.querySelector('kbd').textContent, 'Ctrl K');
  assert.equal(full.querySelector('kbd').parentElement.getAttribute('aria-hidden'), 'true');
  assert.ok(full.classList.contains('min-w-48') && full.classList.contains('w-full'));
  assert.equal(compact.getAttribute('aria-label'), 'Search docs…');
  assert.equal(compact.textContent, '');
  assert.equal(compact.querySelector('kbd'), null);
  assert.ok(compact.classList.contains('min-w-0') && !compact.classList.contains('min-w-48'));
} finally {
  searchDocument.window.close();
}
const attachmentDocument = new JSDOM(renderToString(createElement(AttachmentFieldSamples)));
try {
  const root = attachmentDocument.window.document.body.firstElementChild;
  assert.equal(root.tagName, 'DIV');
  assert.ok(root.classList.contains('eg-attachment-field') && root.classList.contains('mt-2'));
  assert.equal(root.id, 'attachments');
  assert.equal(root.querySelector('ul'), null, 'The list is absent without items');
  assert.equal(root.querySelector('textarea').id, 'attachment-notes');
  const status = root.querySelector('[role="status"]');
  assert.equal(status.getAttribute('aria-live'), 'polite');
  assert.equal(status.textContent, '');
  assert.equal(root.querySelectorAll('[aria-live]').length, 1);
  assert.equal(root.querySelector('input[type="file"]').accept, 'image/png,image/*');
} finally {
  attachmentDocument.window.close();
}
const dropzoneDocument = new JSDOM(renderToString(createElement(DropzoneSamples)));
try {
  const body = dropzoneDocument.window.document.body;
  const button = body.firstElementChild;
  const input = button.nextElementSibling;
  assert.equal(body.children.length, 2, 'Dropzone renders a fragment without a wrapper');
  assert.equal(button.tagName, 'BUTTON');
  assert.equal(button.type, 'button');
  assert.equal(button.textContent, 'Add media');
  assert.equal(button.getAttribute('data-state'), 'idle');
  assert.ok(button.classList.contains('eg-dropzone') && button.classList.contains('flex-row'));
  assert.equal(button.querySelector('svg').getAttribute('aria-hidden'), 'true');
  assert.equal(input.tagName, 'INPUT');
  assert.equal(input.type, 'file');
  assert.equal(input.hidden, true);
  assert.equal(input.tabIndex, -1);
  assert.equal(input.accept, 'image/*');
  assert.equal(input.multiple, true);
  assert.equal(input.hasAttribute('name'), false);
  assert.equal(input.hasAttribute('required'), false);
} finally {
  dropzoneDocument.window.close();
}
// PullQuote SSR: native figure > blockquote > p plus figcaption, cite on the blockquote only.
const quoteDocument = new JSDOM(renderToString(createElement(PullQuoteSamples)));
try {
  const body = quoteDocument.window.document.body;
  const figure = body.firstElementChild;
  assert.equal(body.children.length, 1, 'PullQuote renders one figure');
  assert.equal(figure.tagName, 'FIGURE');
  assert.equal(figure.id, 'consumer-quote');
  assert.equal(figure.lang, 'en');
  assert.ok(['eg-quote', 'max-w-quote-pull', 'mt-2'].every((name) => figure.classList.contains(name)));
  assert.equal(figure.hasAttribute('cite'), false);
  assert.equal(figure.hasAttribute('role'), false);
  const quotation = figure.firstElementChild;
  assert.equal(quotation.tagName, 'BLOCKQUOTE');
  assert.equal(quotation.getAttribute('cite'), 'https://example.com/notes');
  assert.equal(quotation.querySelector('p').textContent, 'Build carefully.');
  assert.ok(quotation.querySelector('p > .eg-quote__accent').classList.contains('inline'));
  const caption = figure.lastElementChild;
  assert.equal(caption.tagName, 'FIGCAPTION');
  assert.equal(caption.textContent, 'Field notes');
  assert.ok(figure.querySelector('cite, a, h1, h2, h3, h4, h5, h6, [aria-live]') === null, 'No cite, link, heading or live region');
} finally {
  quoteDocument.window.close();
}
assert.equal(renderToString(createElement(PullQuoteSamples, { text: ' ' })), '', 'Blank text renders nothing on the server');
// RadioGroup SSR: named Radix radiogroups; without a DOM, Radix always emits each hidden radio input.
const radioDocument = new JSDOM(renderToString(createElement(RadioGroupSamples)));
try {
  const radioForm = radioDocument.window.document.getElementById('radio-form');
  const groups = [...radioForm.querySelectorAll('div.eg-radio-group')];
  assert.equal(groups.length, 4, 'One root per RadioGroup');
  for (const group of groups) {
    assert.equal(group.getAttribute('role'), 'radiogroup');
    assert.ok(group.getAttribute('aria-label'), 'Each group is named by its label');
    for (const control of group.querySelectorAll('button[role="radio"]')) {
      for (const name of ['border-control-boundary', 'bg-control-well', 'data-[state=checked]:border-state-selected', 'data-[state=checked]:bg-[image:var(--gradient-state-selected)]', 'data-[state=checked]:shadow-[var(--shadow-state-selected)]']) {
        assert.ok(control.classList.contains(name), 'Radio must carry ' + name);
      }
      assert.equal(control.getAttribute('type'), 'button');
      assert.equal(control.nextElementSibling?.getAttribute('type'), 'radio', 'Radix hidden input follows the radio');
      const label = control.nextElementSibling.nextElementSibling;
      assert.equal(label?.tagName, 'LABEL');
      assert.equal(label.getAttribute('for'), control.id, 'The visible label names its radio');
    }
  }
  const visibility = radioDocument.window.document.getElementById('radio-visibility');
  assert.equal(visibility.getAttribute('aria-label'), 'Visibility');
  assert.equal(visibility.getAttribute('aria-required'), 'true');
  assert.equal(visibility.getAttribute('aria-orientation'), 'vertical');
  assert.equal(visibility.querySelectorAll('input[name="visibility"][required]').length, 3);
  assert.equal(visibility.querySelector('button[value="private"]').hasAttribute('disabled'), true);
  const format = radioDocument.window.document.getElementById('radio-format');
  assert.equal(format.getAttribute('aria-orientation'), 'horizontal');
  assert.ok(format.className.includes('flex-wrap'), 'Horizontal groups wrap');
  assert.equal(format.querySelector('button[value="video"]').getAttribute('aria-checked'), 'true');
  assert.equal(format.querySelector('button[value="video"]').children.length, 1, 'The checked radio shows its indicator');
  assert.ok(format.querySelector('button[value="video"]').firstElementChild.classList.contains('bg-on-selected'));
  assert.equal(format.querySelector('button[value="live"]').children.length, 0);
  const locked = radioDocument.window.document.getElementById('radio-locked');
  assert.equal(locked.hasAttribute('data-disabled'), true);
  assert.equal(locked.querySelectorAll('button[disabled]').length, 3);
  const nativeGroup = radioDocument.window.document.getElementById('radio-native');
  assert.equal(nativeGroup.getAttribute('aria-describedby'), 'radio-hint');
  assert.ok(nativeGroup.className.startsWith('eg-radio-group '), 'The public marker leads the root classes');
  assert.ok(nativeGroup.className.endsWith(' ms-2 consumer-radio'), 'Consumer layout classes merge last');
  assert.ok(!nativeGroup.className.split(' ').includes('ms-1'), 'Conflicting margin utilities resolve through cn()');
  assert.ok(!nativeGroup.querySelector('.consumer-radio'), 'Rows and radios take no consumer classes');
  const ids = [...radioForm.querySelectorAll('button[role="radio"]')].map((control) => control.id);
  assert.equal(new Set(ids).size, ids.length, 'Item ids are unique across instances');
} finally {
  radioDocument.window.close();
}

// Switch SSR: Radix switch buttons with thumbs; without a DOM, Radix always emits its hidden form input.
${assertCompactSwitch.toString()}
const switchDocument = new JSDOM(renderToString(createElement(SwitchSamples)));
try {
  const switchForm = switchDocument.window.document.getElementById('switch-form');
  const switches = [...switchForm.querySelectorAll('button.eg-switch')];
  assert.equal(switches.length, 5, 'One root button per Switch');
  assertCompactSwitch(switchForm.querySelector('#switch-compact'));
  for (const control of switches) {
    for (const name of ['border-control-boundary', 'bg-control-well', 'data-[state=checked]:border-state-selected', 'data-[state=checked]:bg-[image:var(--gradient-state-selected)]', 'data-[state=checked]:shadow-[var(--shadow-state-selected)]']) {
      assert.ok(control.classList.contains(name), 'Switch must carry ' + name);
    }
    assert.ok(control.firstElementChild.classList.contains('data-[state=checked]:bg-on-selected'));
    assert.equal(control.getAttribute('role'), 'switch');
    assert.equal(control.getAttribute('type'), 'button');
    assert.equal(control.children.length, 1, 'Each Switch renders exactly its thumb');
    assert.equal(control.firstElementChild.tagName, 'SPAN');
    assert.equal(control.firstElementChild.getAttribute('data-state'), control.getAttribute('data-state'));
    assert.equal(control.nextElementSibling?.getAttribute('type'), 'checkbox', 'Radix bubble input follows the button');
    assert.equal(control.nextElementSibling?.getAttribute('aria-hidden'), 'true');
  }
  const alerts = switchDocument.window.document.getElementById('switch-alerts');
  assert.equal(alerts.getAttribute('aria-checked'), 'false');
  assert.equal(alerts.getAttribute('aria-required'), 'true');
  assert.equal(alerts.getAttribute('value'), 'on');
  assert.equal(alerts.nextElementSibling.getAttribute('name'), 'alerts');
  assert.equal(switchForm.querySelector('label').getAttribute('for'), 'switch-alerts');
  const overlay = switchDocument.window.document.getElementById('switch-overlay');
  assert.equal(overlay.getAttribute('aria-checked'), 'true');
  assert.equal(overlay.getAttribute('data-state'), 'checked');
  assert.equal(overlay.nextElementSibling.getAttribute('value'), 'visible');
  const locked = switchDocument.window.document.getElementById('switch-locked');
  assert.equal(locked.hasAttribute('disabled'), true);
  assert.equal(locked.hasAttribute('data-disabled'), true);
  assert.equal(locked.getAttribute('aria-checked'), 'true');
  const nativeSwitch = switchDocument.window.document.getElementById('switch-native');
  assert.equal(nativeSwitch.getAttribute('aria-describedby'), 'switch-hint');
  assert.ok(nativeSwitch.className.startsWith('eg-switch '), 'The public marker leads the root classes');
  assert.ok(nativeSwitch.className.endsWith(' ms-2 consumer-switch'), 'Consumer layout classes merge last');
  assert.ok(!nativeSwitch.className.split(' ').includes('ms-1'), 'Conflicting margin utilities resolve through cn()');
  assert.ok(!nativeSwitch.firstElementChild.className.includes('consumer-switch'), 'The thumb takes no consumer classes');
} finally {
  switchDocument.window.close();
}

// Tooltips are closed on the server: only the consumer triggers render, with Radix's closed state.
const tooltipDocument = new JSDOM(renderToString(createElement(TooltipSamples)));
try {
  const host = tooltipDocument.window.document.getElementById('tooltip-host');
  assert.equal(host.children.length, 2, 'Each Tooltip renders only its trigger, without a wrapper');
  const search = tooltipDocument.window.document.getElementById('tooltip-search');
  assert.equal(search.getAttribute('aria-label'), 'Search', 'The trigger keeps its own name');
  assert.equal(search.getAttribute('data-state'), 'closed');
  assert.equal(search.hasAttribute('aria-describedby'), false);
  assert.ok(tooltipDocument.window.document.querySelector('[role="tooltip"], .eg-tooltip') === null);
  assert.ok(!tooltipDocument.serialize().includes('Search the catalogue'), 'Closed content is not server-rendered');
} finally {
  tooltipDocument.window.close();
}
const slotDocument = new JSDOM(renderToString(createElement(SlotSample)));
try {
  const target = slotDocument.window.document.body;
  assert.equal(target.children.length, 1);
  assert.equal(target.firstElementChild.tagName, 'A');
  assert.equal(target.firstElementChild.getAttribute('aria-label'), 'Composed documentation');
  assert.equal(target.firstElementChild.textContent, '→Documentation');
  assert.equal(target.firstElementChild.hasAttribute('class'), false);
} finally {
  slotDocument.window.close();
}
const decorativeDivider = new JSDOM(renderToString(createElement(Divider)));
try {
  const host = decorativeDivider.window.document.body;
  assert.equal(host.children.length, 1, 'Divider must render exactly one element');
  const rule = host.firstElementChild;
  assert.equal(rule.tagName, 'SPAN', 'Divider must own one empty span host');
  assert.equal(rule.textContent, '');
  assert.equal(rule.childElementCount, 0, 'Divider must render a fixed empty span');
  assert.ok(rule.className.includes('eg-divider'), 'Divider must keep its stable marker');
  assert.equal(rule.getAttribute('data-orientation'), 'horizontal');
  assert.equal(rule.getAttribute('role'), 'none', 'Decorative default must be Radix role none');
  assert.equal(rule.hasAttribute('aria-orientation'), false);
  assert.equal(rule.hasAttribute('aria-hidden'), false);
  assert.equal(rule.hasAttribute('tabindex'), false);
  assert.equal(rule.hasAttribute('data-state'), false);
} finally {
  decorativeDivider.window.close();
}
const semanticDivider = new JSDOM(renderToString(createElement(Divider, { orientation: 'vertical', decorative: false })));
try {
  const rule = semanticDivider.window.document.body.firstElementChild;
  assert.equal(rule.tagName, 'SPAN');
  assert.equal(rule.textContent, '');
  assert.equal(rule.getAttribute('role'), 'separator', 'Meaningful boundaries must delegate to Radix separator semantics');
  assert.equal(rule.getAttribute('aria-orientation'), 'vertical');
  assert.equal(rule.getAttribute('data-orientation'), 'vertical');
} finally {
  semanticDivider.window.close();
}
const html = renderToString(createElement(App));
const toggleDocument = new JSDOM(html);
try {
  const document = toggleDocument.window.document;
  const toggle = document.getElementById('toggle-default');
  assert.equal(toggle.tagName, 'BUTTON');
  assert.ok(toggle.classList.contains('eg-toggle'));
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(document.getElementById('toggle-controlled').getAttribute('data-state'), 'on');
  assert.equal(document.getElementById('toggle-disabled').textContent, 'Pin layer');
  assert.ok(document.getElementById('toggle-disabled').disabled);
} finally {
  toggleDocument.window.close();
}
const chipDocument = new JSDOM(html);
try {
  const document = chipDocument.window.document;
  const chip = document.getElementById('chip-default');
  assert.equal(chip.tagName, 'BUTTON');
  assert.equal(chip.getAttribute('type'), 'button');
  assert.ok(chip.classList.contains('eg-chip'));
  assert.equal(chip.getAttribute('aria-pressed'), 'false');
  assert.equal(chip.getAttribute('data-state'), 'off');
  const saved = document.getElementById('chip-controlled');
  assert.equal(saved.getAttribute('data-state'), 'on');
  assert.equal(saved.firstElementChild.tagName, 'SPAN');
  assert.equal(saved.firstElementChild.getAttribute('aria-hidden'), 'true', 'The leading icon is decorative');
  assert.equal(saved.textContent, 'Saved');
  const archived = document.getElementById('chip-disabled');
  assert.ok(archived.disabled);
  assert.ok(archived.hasAttribute('data-disabled'));
  assert.equal(archived.getAttribute('aria-pressed'), 'true');
  const currentChip = document.getElementById('chip-current');
  assert.equal(currentChip.tagName, 'A');
  assert.equal(currentChip.getAttribute('aria-current'), 'true', 'The consumer aria-current reaches the anchor');
  assert.ok(currentChip.classList.contains('eg-chip'));
  assert.ok(currentChip.classList.contains('aria-[current=true]:border-state-selected'), 'The current recipe rides in the class list');
  assert.equal(currentChip.hasAttribute('aria-pressed'), false);
  assert.equal(currentChip.hasAttribute('data-state'), false);
  assert.equal(document.getElementById('chip-link').hasAttribute('aria-current'), false, 'A link chip is not current on its own');
} finally {
  chipDocument.window.close();
}
for (const text of ['eg-gauge', '<svg', 'role="meter"', 'aria-label="Capacity"', 'Review capacity', 'eg-aspect-ratio', 'min-w-0', 'padding-bottom:100%', 'Email address', 'eg-stack', 'flex-col', 'flex-nowrap', 'gap-4', 'eg-cluster', 'flex-row', 'flex-wrap', 'gap-6', 'items-start', 'justify-between', 'eg-icon', 'viewBox="0 0 24 24"', 'Search status', 'eg-surface', 'bg-surface-1', 'bg-surface-overlay', 'shadow-[var(--shadow-well)]']) {
  assert.ok(html.includes(text), 'SSR must render ' + text);
}
const dom = new JSDOM(html);
try {
  const document = dom.window.document;
  const iconButtons = document.querySelectorAll('.eg-icon-btn');
  assert.equal(iconButtons.length, 15, 'All IconButton treatments/sizes, disabled button and two slotted links render');
  for (const button of iconButtons) {
    assert.equal(button.textContent, 'Search');
    assert.equal(button.hasAttribute('aria-label'), false, 'AccessibleIcon hidden text supplies the name');
    assert.equal(button.querySelector('svg').getAttribute('aria-hidden'), 'true');
    assert.equal(button.querySelector('svg').getAttribute('focusable'), 'false');
    assert.equal(button.querySelector('span').style.position, 'absolute', 'Radix owns the hidden label');
    assert.equal(button.hasAttribute('aria-pressed'), false);
    if (button.tagName === 'BUTTON') assert.equal(button.getAttribute('type'), 'button');
  }
  const iconLink = document.getElementById('icon-button-link');
  assert.equal(iconLink.tagName, 'A');
  assert.equal(iconLink.getAttribute('href'), '#search');
  assert.equal(iconLink.hasAttribute('type'), false);
  assert.equal(document.getElementById('icon-button-disabled-link').getAttribute('tabindex'), '-1');
  const select = document.getElementById('select-default');
  assert.equal(select.tagName, 'BUTTON');
  assert.equal(select.getAttribute('role'), 'combobox');
  assert.equal(select.getAttribute('aria-expanded'), 'false');
  assert.ok(select.classList.contains('eg-select') && select.classList.contains('min-h-11'));
  assert.ok(select.classList.contains('w-auto') && select.classList.contains('mb-3'));
  assert.ok(!select.classList.contains('w-full') && !select.classList.contains('mb-1'));
  assert.ok(select.querySelector('svg.eg-icon[aria-hidden="true"]'), 'Select composes the decorative Icon');
  assert.ok(document.getElementById('select-compact').textContent.includes('Choose visibility'));
  assert.ok(document.getElementById('select-compact').classList.contains('min-h-9'));
  assert.ok(document.getElementById('select-disabled').disabled);
  const checkbox = document.getElementById('checkbox-default');
  assert.ok(checkbox?.classList.contains('eg-checkbox'), 'SSR must retain Checkbox');
  assert.equal(checkbox.tagName, 'BUTTON');
  assert.equal(checkbox.getAttribute('role'), 'checkbox');
  assert.equal(checkbox.getAttribute('aria-checked'), 'false');
  const mixedCheckbox = document.getElementById('checkbox-mixed');
  assert.equal(mixedCheckbox.getAttribute('aria-checked'), 'mixed');
  assert.equal(mixedCheckbox.querySelector('span').getAttribute('data-state'), 'indeterminate');
  assert.equal(mixedCheckbox.querySelectorAll('svg[aria-hidden="true"]').length, 2);
  assert.equal(document.getElementById('checkbox-form').querySelector('input').getAttribute('name'), 'notify');
  const link = document.getElementById('link-native');
  assert.equal(link.tagName, 'A');
  assert.equal(link.getAttribute('href'), '#docs');
  assert.ok(link.classList.contains('eg-link') && link.classList.contains('mt-4') && !link.classList.contains('mt-2'));
  assert.equal(link.textContent, 'Documentation');
  assert.ok(link.classList.contains('text-link-default'));
  assert.ok(link.classList.contains('underline') && link.classList.contains('underline-offset-(--space-1)'));
  assert.ok(link.classList.contains('hover:no-underline') && !link.classList.contains('hover:text-link-hover'));
  // The deprecated underlined value is an alias: identical classes to the default, no brand border.
  const underlinedLink = document.getElementById('link-underlined');
  assert.deepEqual([...underlinedLink.classList].sort(), [...link.classList].filter((name) => !['mt-4', 'self-start'].includes(name)).sort());
  assert.ok(!underlinedLink.classList.contains('border-b') && !underlinedLink.classList.contains('border-border-brand'));
  // quiet swaps only the ink and adds the brand underline colour; every other class is the default's.
  const quietLink = document.getElementById('link-quiet');
  assert.equal(quietLink.tagName, 'A');
  assert.ok(quietLink.classList.contains('eg-link') && quietLink.classList.contains('text-fg-default'));
  assert.ok(quietLink.classList.contains('decoration-fg-brand-default'));
  assert.ok(!quietLink.classList.contains('text-link-default') && quietLink.getAttribute('variant') === null);
  assert.ok(quietLink.classList.contains('underline') && quietLink.classList.contains('hover:no-underline'));
  assert.ok(quietLink.classList.contains('border-0') && quietLink.classList.contains('pb-0'));
  assert.deepEqual(
    [...quietLink.classList].filter((name) => !['text-fg-default', 'decoration-fg-brand-default'].includes(name)).sort(),
    [...underlinedLink.classList].filter((name) => name !== 'text-link-default').sort()
  );
  assert.ok(link.classList.contains('border-0'));
  assert.ok(!link.classList.contains('border-b'));
  assert.equal(link.querySelector('svg').getAttribute('aria-hidden'), 'true');
  assert.ok(link.querySelector('svg').classList.contains('size-4'));
  assert.ok(link.querySelector('svg').classList.contains('transform-none'));
  assert.ok(document.getElementById('link-plain').querySelector('svg') === null);
  for (const id of ['link-external', 'link-router']) {
    const external = document.getElementById(id);
    assert.equal(external.tagName, 'A');
    assert.equal(external.getAttribute('target'), '_blank');
    assert.ok(external.rel.split(' ').includes('noopener') && external.rel.split(' ').includes('noreferrer'));
    assert.ok(external.rel.split(' ').includes('author'));
    assert.equal(external.querySelector('span').style.position, 'absolute');
    assert.equal(external.querySelector('span').textContent, id === 'link-router' ? '(new window)' : '(opens in a new tab)');
    assert.ok(external.querySelector('svg').innerHTML.includes('M5 12h14'));
  }
  assert.equal(document.getElementById('link-router').getAttribute('href'), '#router');
  ${assertBadgeDOM.toString()}
  assertBadgeDOM(document);
  const normal = document.querySelector('.eg-gauge[aria-label="Capacity"]');
  assert.equal(normal.getAttribute('role'), 'meter');
  assert.equal(normal.getAttribute('data-state'), 'normal');
  assert.equal(normal.getAttribute('aria-valuenow'), '42.5');
  assert.equal(normal.getAttribute('aria-valuetext'), '42.5 / 100');
  assert.ok(normal.querySelector('[class*="--space-14"]'), 'Default size must use the md token');
  assert.ok(normal.querySelector('.eg-gauge-center') === null, 'Default center must be absent');
  const warning = document.querySelector('.eg-gauge[aria-label="Warning capacity"]');
  assert.equal(warning.getAttribute('data-state'), 'warning');
  assert.equal(warning.style.getPropertyValue('--eg-gauge-size'), '64.5px');
  assert.equal(warning.getAttribute('aria-valuetext'), '42.5 capacity units');
  assert.equal(document.getElementById(warning.getAttribute('aria-describedby')).textContent, 'Review capacity');
  assert.equal(warning.querySelector('.eg-gauge-center').textContent, '0');
  for (const gauge of document.querySelectorAll('.eg-gauge')) {
    assert.equal(gauge.getAttribute('aria-valuemin'), '0');
    assert.equal(gauge.getAttribute('aria-valuemax'), '100');
    assert.ok(Number.isFinite(Number(gauge.getAttribute('aria-valuenow'))));
    assert.ok(gauge.querySelector('[aria-live], button, a, input, [tabindex]') === null, 'Gauge must stay passive');
    assert.equal(gauge.hasAttribute('aria-live'), false);
    const center = gauge.querySelector('.eg-gauge-center');
    if (center) assert.equal(center.getAttribute('aria-hidden'), 'true');
  }
  const separations = document.querySelector('section[aria-label="Separations"]');
  assert.ok(separations, 'SSR must render the Divider samples section');
  assert.equal(separations.children.length, 3, 'Each Divider usage must render exactly one element');
  assert.equal(separations.children[0].getAttribute('role'), 'none', 'Decorative default must be Radix role none');
  assert.equal(separations.children[0].getAttribute('data-orientation'), 'horizontal');
  assert.equal(separations.children[1].getAttribute('role'), 'separator', 'Meaningful boundaries must delegate to Radix separator semantics');
  assert.equal(separations.children[1].getAttribute('aria-orientation'), 'vertical');
  assert.equal(separations.children[1].getAttribute('data-orientation'), 'vertical');
  assert.ok(separations.children[2].className.includes('eg-divider'), 'Divider must keep its stable marker');
  assert.ok(separations.children[2].className.includes('consumer-rule'), 'Native className must survive');
const square = document.querySelector('#media-square');
const wide = document.querySelector('#media-wide');
assert.ok(square && wide, 'SSR must render AspectRatio samples');
assert.equal(square.tagName, 'DIV');
assert.ok(square.classList.contains('eg-aspect-ratio'), 'AspectRatio must carry its stable marker');
assert.ok(square.classList.contains('min-w-0'), 'AspectRatio must carry its CVA base guard');
assert.equal(square.getAttribute('aria-label'), 'Square media');
assert.equal(square.textContent, 'Square content');
assert.equal(square.style.getPropertyValue('position'), 'absolute', 'The marker div is Radix inner generic div');
const squareFrame = square.parentElement;
assert.equal(squareFrame.getAttribute('data-radix-aspect-ratio-wrapper'), '');
assert.equal(squareFrame.style.getPropertyValue('padding-bottom'), '100%', 'Default ratio must be a square');
assert.equal(wide.parentElement.style.getPropertyValue('padding-bottom'), '56.25%', '16/9 must derive its geometry');
assert.equal(wide.getAttribute('id'), 'media-wide');
assert.equal(wide.parentElement.getAttribute('data-radix-aspect-ratio-wrapper'), '');
assert.equal(wide.querySelector('img')?.getAttribute('alt'), 'Wide media');
for (const frame of [square, wide]) {
  assert.equal(frame.getAttribute('role'), null);
  assert.equal(frame.hasAttribute('aria-live'), false);
  assert.ok(frame.querySelector('[aria-live], button, a, input, [tabindex]') === null, 'Frame must stay passive');
}
  const hiddenNote = document.querySelector('span.eg-visually-hidden');
  assert.ok(hiddenNote, 'Default VisuallyHidden must render the stable span marker');
  assert.equal(hiddenNote.id, 'capacity-hint');
  assert.ok(hiddenNote.className.includes('consumer-hint'), 'Native span attributes must survive');
  for (const decl of ['position:absolute', 'clip:rect(0, 0, 0, 0)', 'width:1px', 'overflow:hidden']) {
    assert.ok(hiddenNote.getAttribute('style').includes(decl), 'Hidden note must carry inline geometry ' + decl);
  }
  assert.equal(hiddenNote.textContent, 'All capacity values are percentages');
  const slottedHeading = document.getElementById('hidden-heading');
  assert.equal(slottedHeading.tagName, 'H2', 'asChild must slot the hiding geometry onto the h2 host');
  assert.ok(slottedHeading.className.includes('eg-visually-hidden'));
  assert.ok(slottedHeading.getAttribute('style').includes('clip:rect(0, 0, 0, 0)'));
  const forwardedHeading = document.getElementById('forwarded-heading');
  assert.equal(forwardedHeading.tagName, 'H2', 'A forwarding child must reach one HTML host');
  assert.ok(forwardedHeading.className.includes('eg-visually-hidden'));
  assert.ok(document.querySelector('.eg-visually-hidden span') === null, 'No nested wrapper span may remain');
  const shapes = [...document.querySelectorAll('section[aria-label="Loading placeholders"] > .eg-skeleton')];
  assert.equal(shapes.length, 14, 'All nine presets, two width overrides, two pulse samples and the native sample must render');
  const expectedGeometry = [
    ['h-3', 'rounded-sm'],
    ['h-4', 'rounded-sm'],
    ['h-5', 'rounded-sm'],
    ['h-12', 'rounded-md'],
    ['h-20', 'rounded-md'],
    ['h-24', 'rounded-md'],
    ['size-8', 'rounded-full'],
    ['size-12', 'rounded-full'],
    ['size-16', 'rounded-full']
  ];
  expectedGeometry.forEach(([dimension, radius], index) => {
    const classes = shapes[index].className.split(' ');
    assert.ok(classes.includes(dimension), 'Skeleton ' + index + ' must carry ' + dimension);
    assert.ok(classes.includes(radius), 'Skeleton ' + index + ' must carry ' + radius);
  });
  for (const shape of shapes) {
    assert.equal(shape.tagName, 'SPAN');
    assert.equal(shape.getAttribute('aria-hidden'), 'true');
    assert.equal(shape.textContent, '');
    assert.equal(shape.getAttribute('role'), null);
    assert.equal(shape.getAttribute('tabindex'), null);
    assert.equal(shape.hasAttribute('aria-live'), false);
    assert.equal(shape.hasAttribute('data-state'), false);
    assert.equal(shape.className.includes('animate-pulse'), shape.id !== 'pulse-static', 'Skeleton pulse state mismatch');
    assert.equal(shape.hasAttribute('pulse'), false, 'The pulse switch must never reach the DOM');
  }
  // Class-string comparison only: never pass DOM nodes to deep equality.
  const pulseDefault = document.getElementById('pulse-default');
  const pulseStatic = document.getElementById('pulse-static');
  assert.ok(pulseDefault && pulseStatic, 'Missing pulse samples');
  assert.ok(
    pulseDefault.className.includes('animate-pulse') && pulseDefault.className.includes('motion-reduce:animate-none'),
    'The default Skeleton must pulse with the reduced-motion opt-out'
  );
  const pulsingClasses = pulseDefault.className
    .split(' ')
    .filter((name) => name !== 'animate-pulse' && name !== 'motion-reduce:animate-none')
    .sort()
    .join(' ');
  assert.equal(
    pulseStatic.className.split(' ').sort().join(' '),
    pulsingClasses,
    'pulse:false must render exactly the static v0.1 class string'
  );
  for (const [id, override] of [['line-width', 'w-3/4'], ['block-width', 'w-1/2']]) {
    const shape = document.getElementById(id);
    assert.ok(shape, 'Missing width override sample ' + id);
    assert.ok(shape.className.includes(override), id + ' must keep the consumer width');
    assert.ok(!shape.className.includes('w-full'), id + ' must replace the preset full width');
  }
  const nativeSkeleton = document.getElementById('consumer-skeleton');
  assert.equal(nativeSkeleton.getAttribute('title'), 'Decorative placeholder');
  assert.ok(nativeSkeleton.className.includes('consumer-skeleton'), 'Native span class merge must survive');
  assert.equal(nativeSkeleton.getAttribute('lang'), 'en');
  const indicators = document.querySelector('section[aria-label="Activity indicators"]');
  assert.ok(indicators, 'SSR must render Spinner samples');
  const spinners = [...indicators.querySelectorAll('.eg-spinner')];
  assert.equal(spinners.length, 6, 'Status, three presets, busy-host and native Spinners must render');
  const spinnerStatus = document.getElementById('spinner-status');
  assert.equal(spinnerStatus.getAttribute('role'), 'status');
  assert.equal(spinnerStatus.hasAttribute('aria-hidden'), false);
  assert.equal(spinnerStatus.textContent, 'Loading results', 'The label is the only text of the status');
  assert.equal(indicators.querySelectorAll('[role="status"]').length, 1, 'Only the labelled Spinner is a live region');
  for (const [size, utility] of [['sm', 'size-4'], ['md', 'size-(--icon-size)'], ['lg', 'size-7']]) {
    const sized = document.getElementById('spinner-' + size);
    assert.ok(sized.className.split(' ').includes(utility), 'Spinner ' + size + ' must carry ' + utility);
    assert.equal(sized.getAttribute('aria-hidden'), 'true', 'Unlabelled Spinners are decorative');
    assert.equal(sized.getAttribute('role'), null);
  }
  for (const spinner of spinners) {
    const arc = spinner.querySelector('svg');
    assert.equal(arc.getAttribute('aria-hidden'), 'true');
    assert.ok(arc.getAttribute('class').includes('animate-spin motion-reduce:animate-none'), 'Arc must rotate via the token');
    assert.equal(spinner.getAttribute('tabindex'), null);
    assert.equal(spinner.hasAttribute('aria-live'), false);
    assert.equal(spinner.hasAttribute('data-state'), false);
  }
  const busyHost = document.getElementById('busy-save');
  assert.equal(busyHost.getAttribute('aria-busy'), 'true', 'The host owns busy state');
  assert.equal(busyHost.querySelector('.eg-spinner').getAttribute('aria-hidden'), 'true');
  const nativeSpinner = document.getElementById('consumer-spinner');
  assert.equal(nativeSpinner.getAttribute('title'), 'Uploading');
  assert.equal(nativeSpinner.getAttribute('lang'), 'en');
  assert.ok(nativeSpinner.className.endsWith('ms-2 consumer-spinner'), 'Consumer layout classes merge last');
  const sliderRoot = document.getElementById('packed-slider');
  assert.ok(sliderRoot, 'SSR renders Slider root');
  const sliderThumb = sliderRoot.querySelector('[role="slider"]');
  assert.equal(sliderThumb.getAttribute('aria-label'), 'Volume');
  assert.equal(sliderThumb.getAttribute('aria-valuemin'), '0');
  assert.equal(sliderThumb.getAttribute('aria-valuemax'), '100');
  assert.equal(sliderThumb.getAttribute('aria-valuetext'), '40 percent');
  assert.equal(sliderThumb.getAttribute('aria-describedby'), 'slider-hint');
  assert.equal(sliderRoot.hasAttribute('aria-describedby'), false);
  assert.equal(sliderThumb.style.display, 'none', 'Radix reveals the thumb after its collection mounts');
  assert.equal(sliderRoot.querySelector('input').name, 'volume');
  assert.ok(sliderRoot.firstElementChild.classList.contains('bg-control-well'));
  assert.ok(sliderRoot.firstElementChild.firstElementChild.classList.contains('bg-state-selected'));
  assert.ok(sliderRoot.classList.contains('w-64') && !sliderRoot.classList.contains('w-full'));
  const moduleStates = document.querySelector('ul[aria-label="Module states"]');
  assert.ok(moduleStates, 'SSR must render StatusDot samples');
  const dots = [...moduleStates.querySelectorAll('.eg-status-dot')];
  assert.equal(dots.length, 9, 'Five status, live, standby, default and placed StatusDots must render');
  for (const dot of dots) {
    assert.equal(dot.tagName, 'SPAN');
    assert.equal(dot.getAttribute('aria-hidden'), 'true', 'StatusDot is always decorative');
    assert.equal(dot.childNodes.length, 0, 'StatusDot never renders content');
    for (const attribute of ['role', 'aria-label', 'aria-labelledby', 'tabindex', 'state', 'pulse']) {
      assert.equal(dot.hasAttribute(attribute), false, 'StatusDot must not render ' + attribute);
    }
  }
  for (const [state, fill] of [['running', 'bg-status-success'], ['idle', 'bg-status-info'], ['warning', 'bg-status-warning'], ['error', 'bg-status-danger'], ['stopped', 'bg-primitive-neutral-600']]) {
    const dot = document.getElementById('dot-' + state);
    assert.equal(dot.getAttribute('data-state'), state);
    for (const utility of ['size-2', 'ring-2', 'ring-bg-surface', fill]) {
      assert.ok(dot.classList.contains(utility), 'StatusDot ' + state + ' must carry ' + utility);
    }
    assert.ok(!dot.className.includes('animate') && !dot.className.includes('shadow-glow-hot'), state + ' never glows or pulses');
    assert.equal(dot.parentElement.textContent, state, 'The adjacent text carries the state word');
  }
  const liveDot = document.getElementById('dot-live');
  assert.equal(liveDot.getAttribute('data-state'), 'live');
  assert.ok(['size-2.5', 'shadow-glow-hot', 'bg-fg-brand-default'].every((utility) => liveDot.classList.contains(utility)));
  assert.ok(liveDot.className.includes('motion-safe:animate-[eg-status-dot-pulse_2.4s_var(--ease-out)_infinite]'), 'Live pulses by default');
  assert.ok(!liveDot.className.includes('ring-'), 'Signal dots have no ring');
  const standbyDot = document.getElementById('dot-standby');
  assert.ok(standbyDot.classList.contains('bg-primitive-white') && !standbyDot.className.includes('animate'), 'pulse:false standby is static');
  assert.equal(document.getElementById('dot-default').getAttribute('data-state'), 'stopped');
  const placedDot = document.getElementById('rail-dot');
  assert.equal(placedDot.getAttribute('title'), 'Error');
  assert.equal(placedDot.getAttribute('lang'), 'en');
  assert.ok(placedDot.className.startsWith('eg-status-dot '), 'The public marker stays first');
  assert.ok(placedDot.className.endsWith('absolute top-1 consumer-dot'), 'Consumer layout classes merge last');
  const kbdHint = document.getElementById('kbd-hint');
  assert.ok(kbdHint, 'SSR must render Kbd samples');
  const keys = [...kbdHint.querySelectorAll('kbd.eg-kbd')];
  assert.equal(keys.length, 4, 'One native kbd per key');
  assert.equal(kbdHint.textContent, 'Press ⌘KCommand K or Ctrl + K to search. Esc');
  const commandKey = document.getElementById('kbd-command');
  assert.equal(commandKey.children.length, 2, 'A labelled key renders a hidden glyph and hidden spoken text');
  assert.equal(commandKey.children[0].getAttribute('aria-hidden'), 'true');
  assert.equal(commandKey.children[0].textContent, '⌘K');
  assert.equal(commandKey.children[1].textContent, 'Command K');
  assert.equal(commandKey.children[1].hasAttribute('aria-hidden'), false);
  assert.ok(commandKey.children[1].getAttribute('style').includes('clip:rect(0, 0, 0, 0)'), 'Spoken name is visually hidden');
  for (const id of ['kbd-ctrl', 'kbd-k']) {
    const plain = document.getElementById(id);
    assert.equal(plain.children.length, 0, 'Plain and empty-label keys read their text as-is');
    assert.ok(plain.querySelector('[aria-hidden]') === null);
  }
  for (const key of keys) {
    assert.equal(key.getAttribute('role'), null);
    assert.equal(key.getAttribute('aria-label'), null);
    assert.equal(key.getAttribute('tabindex'), null);
    assert.equal(key.hasAttribute('data-state'), false);
  }
  const nativeButton = document.getElementById('button-native');
  assert.equal(nativeButton.tagName, 'BUTTON');
  assert.equal(nativeButton.getAttribute('type'), 'button');
  assert.ok(nativeButton.classList.contains('eg-btn') && nativeButton.classList.contains('min-h-10'));
  assert.equal(nativeButton.querySelector('.eg-btn__icon').getAttribute('aria-hidden'), 'true');
  const loadingButton = document.getElementById('button-loading');
  assert.equal(loadingButton.getAttribute('aria-busy'), 'true');
  assert.equal(loadingButton.getAttribute('aria-disabled'), 'true');
  assert.ok(!loadingButton.hasAttribute('disabled') && loadingButton.querySelector('.eg-spinner'));
  assert.ok(document.getElementById('button-disabled').hasAttribute('disabled'));
  const buttonLink = document.getElementById('button-link');
  assert.equal(buttonLink.tagName, 'A');
  assert.equal(buttonLink.getAttribute('href'), '#projects');
  assert.equal(buttonLink.hasAttribute('type'), false);
  assert.ok(buttonLink.firstElementChild.classList.contains('eg-btn__icon'));
  const nativeKbd = document.getElementById('kbd-native');
  assert.equal(nativeKbd.getAttribute('title'), 'Close dialog');
  assert.ok(nativeKbd.className.startsWith('eg-kbd '), 'The public marker leads the root classes');
  assert.ok(nativeKbd.className.endsWith(' ms-2 consumer-kbd'), 'Consumer layout classes merge last');
  assert.ok(!nativeKbd.className.split(' ').includes('ms-1'), 'Conflicting margin utilities resolve through cn()');
  const bars = [...document.querySelectorAll('.eg-progress')];
  assert.equal(bars.length, 8, 'SSR must render ProgressBar samples');
  for (const bar of bars) {
    assert.equal(bar.getAttribute('role'), 'progressbar', 'Radix owns the progressbar role');
    assert.equal(bar.getAttribute('aria-valuemin'), '0');
    assert.equal(bar.getAttribute('aria-valuemax'), '100');
    assert.equal(bar.children.length, 1, 'One fill per bar');
    assert.ok(bar.firstElementChild.classList.contains('eg-progress-fill'));
    assert.equal(bar.hasAttribute('tabindex'), false);
  }
  const upload = document.getElementById('progress-upload');
  assert.equal(upload.getAttribute('aria-label'), 'Upload progress');
  assert.equal(upload.getAttribute('aria-valuenow'), '45');
  assert.equal(upload.getAttribute('aria-valuetext'), '45%');
  assert.equal(upload.getAttribute('data-state'), 'loading');
  assert.equal(upload.hasAttribute('aria-hidden'), false);
  assert.equal(upload.firstElementChild.getAttribute('style'), '--eg-progress-value:0.45', 'Only the geometry custom property is inline');
  const decorativeBar = document.getElementById('progress-decorative');
  assert.equal(decorativeBar.getAttribute('aria-hidden'), 'true', 'Without a label the bar is decorative');
  assert.equal(decorativeBar.hasAttribute('aria-label'), false);
  assert.equal(document.getElementById('progress-counter').textContent, '03/12');
  const goal = document.getElementById('progress-goal');
  assert.equal(goal.getAttribute('aria-valuetext'), '37 of 50 subscribers');
  for (const name of ['h-2.5', 'rounded-full', 'bg-surface-0', 'shadow-well']) assert.ok(goal.classList.contains(name), 'lg well ' + name);
  for (const name of ['bg-[image:var(--gradient-progress)]', 'shadow-edge-strong', 'rounded-[inherit]']) {
    assert.ok(goal.firstElementChild.classList.contains(name), 'lg fill ' + name);
  }
  const colored = document.getElementById('progress-colored');
  const coloredFill = colored.firstElementChild;
  assert.equal(colored.className, goal.className, 'Custom paint must not change the lg well');
  assert.equal(colored.hasAttribute('style'), false, 'Color applies only to the fill');
  assert.equal(colored.hasAttribute('color'), false, 'No native color attribute');
  assert.equal(colored.getAttribute('aria-valuenow'), '74');
  assert.equal(coloredFill.style.getPropertyValue('--eg-progress-value'), '0.74');
  assert.equal(coloredFill.style.getPropertyValue('--eg-progress-fill'), '#12abef');
  for (const name of ['bg-[color:var(--eg-progress-fill)]', 'rounded-[inherit]', 'shadow-edge-strong',
    'forced-colors:bg-[color:CanvasText]', 'forced-colors:forced-color-adjust-none', 'forced-colors:shadow-none']) {
    assert.ok(coloredFill.classList.contains(name), 'custom fill ' + name);
  }
  assert.equal(coloredFill.classList.contains('bg-[image:var(--gradient-progress)]'), false, 'The custom goal is flat');
  const mutedBar = document.getElementById('progress-muted');
  assert.equal(mutedBar.getAttribute('aria-valuenow'), '100', 'Out-of-range values clamp to 100');
  assert.equal(mutedBar.getAttribute('data-state'), 'complete');
  assert.ok(mutedBar.firstElementChild.classList.contains('bg-fg-muted'));
  assert.ok(!mutedBar.firstElementChild.classList.contains('bg-fg-brand-default'));
  const mutedWithColor = document.getElementById('progress-muted-colored').cloneNode(true);
  mutedWithColor.id = mutedBar.id;
  assert.equal(mutedWithColor.outerHTML, mutedBar.outerHTML, 'Muted markup is unchanged by a valid color');
  const edgeBar = document.getElementById('progress-edge');
  assert.equal(edgeBar.className, progressEdgeRecipe, 'The edge strip renders the public recipe');
  const nativeBar = document.getElementById('progress-native');
  assert.equal(nativeBar.getAttribute('title'), 'Scroll position');
  assert.ok(nativeBar.className.startsWith('eg-progress '), 'The public marker leads the root classes');
  assert.ok(nativeBar.className.endsWith(' w-48 consumer-progress'), 'Consumer layout classes merge last');
  assert.ok(!nativeBar.className.split(' ').includes('w-full'), 'Conflicting width utilities resolve through cn()');
  const notes = document.getElementById('textarea-notes');
  assert.ok(notes, 'SSR must render Textarea samples');
  assert.equal(notes.tagName, 'TEXTAREA', 'Textarea renders one native textarea root');
  assert.equal(notes.value, 'Draft');
  assert.equal(notes.getAttribute('rows'), '3');
  assert.equal(notes.getAttribute('maxlength'), '1250');
  assert.equal(notes.getAttribute('aria-describedby'), 'textarea-hint');
  assert.ok(notes.className.startsWith('eg-textarea '), 'The public marker leads the root classes');
  assert.ok(notes.className.endsWith(' mt-4 consumer-textarea'), 'Consumer layout classes merge last');
  assert.ok(!notes.className.split(' ').includes('mt-2'), 'Conflicting margin utilities resolve through cn()');
  assert.equal(document.querySelector('label[for="textarea-notes"]').textContent, 'First comment');
  for (const [id, utility] of [['textarea-notes', 'bg-surface-0'], ['textarea-code', 'bg-primitive-neutral-950'], ['textarea-prose', 'bg-surface-1']]) {
    assert.ok(document.getElementById(id).classList.contains(utility), id + ' must render ' + utility);
  }
  assert.equal(document.getElementById('textarea-invalid').getAttribute('aria-invalid'), 'true');
  assert.equal(document.getElementById('textarea-disabled').hasAttribute('disabled'), true);
  assert.equal(document.getElementById('textarea-readonly').hasAttribute('readonly'), true);
  for (const node of document.querySelectorAll('textarea.eg-textarea')) {
    assert.equal(node.hasAttribute('variant'), false);
    assert.equal(node.hasAttribute('data-state'), false);
    assert.equal(node.getAttribute('role'), null);
  }
  const titleInput = document.getElementById('input-title');
  assert.ok(titleInput, 'SSR must render Input samples');
  assert.equal(titleInput.tagName, 'INPUT');
  assert.equal(titleInput.getAttribute('type'), 'text', 'Input defaults to type text');
  assert.equal(titleInput.getAttribute('value'), 'Launch notes');
  assert.equal(titleInput.parentElement.tagName, 'SPAN');
  assert.ok(titleInput.parentElement.className.startsWith('eg-input '), 'The public marker leads the root classes');
  assert.equal(titleInput.parentElement.children.length, 1, 'No icon wrapper without an icon');
  assert.equal(document.querySelector('label[for="input-title"]').textContent, 'Post title');
  for (const name of ['min-h-11', 'px-3', 'py-2', 'text-body-default', 'bg-control-well', 'border-control-boundary', 'shadow-[var(--shadow-well)]']) {
    assert.ok(titleInput.classList.contains(name), 'Default Input must carry ' + name);
  }
  const nativeInput = document.getElementById('input-native');
  for (const [attribute, value] of [['name', 'slug'], ['placeholder', 'project-slug'], ['autocomplete', 'off'], ['aria-describedby', 'input-native-hint']]) {
    assert.equal(nativeInput.getAttribute(attribute), value, 'Input must forward ' + attribute);
  }
  assert.equal(nativeInput.hasAttribute('required'), true);
  assert.ok(nativeInput.parentElement.className.endsWith(' w-80 consumer-input'), 'Consumer layout classes merge last on the root');
  assert.ok(!nativeInput.parentElement.classList.contains('w-64') && !nativeInput.parentElement.classList.contains('w-full'));
  assert.ok(!nativeInput.classList.contains('w-80') && !nativeInput.classList.contains('consumer-input'), 'className never reaches the control');
  const searchInput = document.getElementById('input-search');
  assert.equal(searchInput.getAttribute('type'), 'search');
  assert.equal(searchInput.hasAttribute('size'), false, 'The own size axis never reaches the native size attribute');
  const searchIcon = searchInput.previousElementSibling;
  assert.equal(searchIcon.getAttribute('aria-hidden'), 'true', 'The leading icon is decorative');
  assert.equal(searchIcon.firstElementChild.tagName.toLowerCase(), 'svg');
  for (const name of ['min-h-9', 'pl-9', 'font-mono', 'text-code', 'bg-primitive-neutral-950']) {
    assert.ok(searchInput.classList.contains(name), 'sm/code/icon Input must carry ' + name);
  }
  for (const name of ['font-sans', 'bg-control-well', 'bg-surface-0', 'text-label-default']) {
    assert.ok(!searchInput.classList.contains(name), 'The code treatment must replace ' + name);
  }
  assert.equal(document.getElementById('input-invalid').getAttribute('aria-invalid'), 'true');
  assert.equal(document.getElementById('input-disabled').hasAttribute('disabled'), true);
  assert.equal(document.getElementById('input-readonly').hasAttribute('readonly'), true);
  const pendingInput = document.getElementById('input-loading');
  assert.equal(pendingInput.getAttribute('aria-busy'), 'true');
  assert.equal(pendingInput.hasAttribute('disabled'), false);
  assert.equal(pendingInput.hasAttribute('readonly'), false);
  assert.equal(pendingInput.hasAttribute('loading'), false);
  assert.ok(pendingInput.classList.contains('pl-9') && pendingInput.classList.contains('pr-9'));
  assert.equal(pendingInput.parentElement.querySelector('.eg-spinner').getAttribute('aria-hidden'), 'true');
  assert.equal(pendingInput.parentElement.querySelector('[role="status"]'), null);
  for (const control of document.querySelectorAll('.eg-input > input')) {
    assert.equal(control.hasAttribute('data-state'), false, 'Input states stay native, never mirrored');
    assert.equal(control.getAttribute('role'), null);
  }
  const brand = document.querySelector('section[aria-label="Brand logos"]');
  assert.ok(brand, 'SSR must render Logo samples');
  const logos = [...brand.querySelectorAll('.eg-logo')];
  assert.equal(logos.length, 6, 'Default, three mark presets, home link and native Logos must render');
  const defaultLogo = document.getElementById('logo-default');
  assert.equal(defaultLogo.tagName, 'SPAN');
  assert.equal(defaultLogo.getAttribute('role'), 'img');
  assert.equal(defaultLogo.getAttribute('aria-label'), 'egdev');
  assert.ok(defaultLogo.className.split(' ').includes('h-10'), 'The default Logo is 32px high');
  assert.equal(defaultLogo.querySelector('svg').getAttribute('viewBox'), '0 0 653 258', 'The default is the wordmark');
  assert.equal(defaultLogo.querySelectorAll('path').length, 8);
  for (const [size, utility] of [['sm', 'h-9'], ['md', 'h-10'], ['lg', 'h-11']]) {
    const sized = document.getElementById('logo-mark-' + size);
    assert.ok(sized.className.split(' ').includes(utility), 'Logo ' + size + ' must carry ' + utility);
    assert.equal(sized.querySelectorAll('polygon').length, 7, 'The mark draws the seven V4 polygons');
  }
  const homeLogo = document.getElementById('logo-home');
  assert.equal(homeLogo.tagName, 'A');
  assert.equal(homeLogo.getAttribute('href'), '#home');
  assert.equal(homeLogo.getAttribute('rel'), 'home');
  assert.equal(homeLogo.getAttribute('aria-label'), 'egdev, home');
  assert.equal(homeLogo.getAttribute('role'), null, 'The link keeps its native role');
  for (const logo of logos) {
    const art = logo.querySelector('svg');
    assert.equal(art.getAttribute('aria-hidden'), 'true', 'Logo artwork is always hidden');
    assert.equal(art.getAttribute('focusable'), 'false');
    assert.equal(logo.textContent, '', 'The accessible name is the only name');
    assert.equal(logo.hasAttribute('data-state'), false);
  }
  const nativeLogo = document.getElementById('consumer-logo');
  assert.equal(nativeLogo.getAttribute('title'), 'egdev');
  assert.equal(nativeLogo.getAttribute('lang'), 'en');
  assert.ok(nativeLogo.className.endsWith('ms-2 consumer-logo'), 'Consumer layout classes merge last');
  const tokenStack = document.querySelector('.eg-stack[aria-label="Token sections"]');
  assert.ok(tokenStack, 'SSR must render Stack samples');
  assert.ok(tokenStack.classList.contains('flex-col') && tokenStack.classList.contains('flex-nowrap'));
  assert.ok(tokenStack.classList.contains('gap-4') && tokenStack.classList.contains('items-stretch'));
  assert.equal(tokenStack.tagName, 'DIV');
  assert.equal(tokenStack.children.length, 2, 'No phantom flex items for null children');
  const tokenCluster = document.querySelector('.eg-cluster[aria-label="Token actions"]');
  assert.ok(tokenCluster, 'SSR must render Cluster samples');
  assert.ok(tokenCluster.classList.contains('flex-row') && tokenCluster.classList.contains('flex-wrap'));
  assert.ok(tokenCluster.classList.contains('gap-6') && tokenCluster.classList.contains('items-start') && tokenCluster.classList.contains('justify-between'));
  const card = document.querySelector('.eg-surface[aria-label="Material card"]');
  assert.ok(card, 'SSR must render the default Surface');
  assert.equal(card.tagName, 'DIV');
  for (const name of ['bg-surface-1', 'bg-[image:var(--gradient-sheen)]', 'p-6', 'rounded-xl', 'text-fg-default']) {
    assert.ok(card.classList.contains(name), 'Default Surface must carry ' + name);
  }
  const band = document.querySelector('.eg-surface[aria-label="Header band"]');
  assert.ok(band.classList.contains('shadow-edge') && band.classList.contains('rounded-none') && band.classList.contains('p-3'));
  assert.ok(band.className.endsWith('w-full'), 'Layout className merges last on the Surface root');
  const glass = document.querySelector('.eg-surface[aria-label="Glass panel"]');
  assert.ok(glass.classList.contains('not-supports-[backdrop-filter]:bg-surface-2'), 'Overlay must keep its solid fallback');
  const recessed = document.querySelector('section[aria-label="Recessed section"]');
  assert.ok(recessed && recessed.classList.contains('eg-surface'), 'asChild must merge onto the section without a wrapper');
  assert.equal(recessed.parentElement.getAttribute('aria-label'), 'Material surfaces');
  assert.equal(document.querySelector('article[aria-label="Article surface"]')?.classList.contains('bg-surface-3'), true);
  for (const surface of [card, band, glass, recessed]) {
    assert.equal(surface.getAttribute('role'), null);
    assert.equal(surface.hasAttribute('tabindex'), false);
    assert.equal(surface.hasAttribute('style'), false);
  }
  for (const layout of [tokenStack, tokenCluster]) {
    assert.equal(layout.getAttribute('role'), null);
    assert.equal(layout.hasAttribute('aria-live'), false);
    assert.ok(layout.className.includes('min-w-0'));
  }
  // Text/Heading: native semantics, level independent of recipe, accent placement and tone.
  ${assertFloodEyebrows.toString()}
  assertFloodEyebrows(document);
  const eyebrow = document.getElementById('title-eyebrow');
  assert.equal(eyebrow.tagName, 'P');
  assert.ok(eyebrow.classList.contains('eg-text') && eyebrow.classList.contains('text-label-eyebrow'));
  const hero = document.getElementById('title-hero');
  assert.equal(hero.tagName, 'H1', 'Heading level must select the native element');
  assert.ok(hero.classList.contains('eg-heading') && hero.classList.contains('text-title-hero'));
  assert.equal(hero.textContent, 'Build in public', 'Accent must stay in the accessible text, in order');
  const heroAccent = hero.querySelector('.eg-heading__accent');
  assert.ok(heroAccent.classList.contains('block') && heroAccent.className.includes('[text-shadow:var(--text-shadow-title-hero)]'));
  assert.equal(heroAccent.getAttribute('aria-hidden'), null);
  assert.equal(document.getElementById('title-punctuation').textContent, 'Talk.', 'No separator is injected');
  const inverse = document.getElementById('title-inverse');
  assert.equal(inverse.tagName, 'H2', 'Heading defaults to h2');
  assert.ok(inverse.classList.contains('text-title-display') && inverse.classList.contains('text-fg-on-flood'));
  assert.ok(inverse.querySelector('.eg-heading__accent').classList.contains('text-fg-on-flood'));
  const compactHeading = document.getElementById('title-compact');
  assert.equal(compactHeading.tagName, 'H3');
  assert.equal(compactHeading.textContent, 'Compact band');
  assert.ok(compactHeading.classList.contains('eg-heading') && compactHeading.classList.contains('font-display') && compactHeading.classList.contains('text-heading-small') && compactHeading.classList.contains('text-fg-secondary'));
  assert.equal(compactHeading.hasAttribute('foreground'), false);
  const raised = document.getElementById('title-raised').querySelector('.eg-text__accent');
  assert.ok(raised.classList.contains('text-fg-brand-raised') && raised.classList.contains('inline'));
  assert.ok(raised.className.includes('[text-shadow:none]'));
  const body = document.getElementById('text-body');
  assert.equal(body.tagName, 'P');
  assert.equal(body.getAttribute('lang'), 'en');
  assert.ok(body.classList.contains('text-body-large') && body.classList.contains('text-status-warning'));
  assert.ok(body.classList.contains('[&_strong]:[font-weight:var(--text-heading-small--font-weight)]'));
  assert.equal(body.textContent, 'Read important copy.');
  assert.equal(body.querySelector('strong').textContent, 'important');
  const bodySlot = document.getElementById('text-lede');
  assert.equal(bodySlot.tagName, 'SPAN');
  assert.equal(bodySlot.getAttribute('lang'), 'fr');
  assert.ok(bodySlot.classList.contains('text-body-muted') && bodySlot.classList.contains('text-fg-on-flood'));
  assert.equal(bodySlot.textContent, 'Before important after');
  const inherited = document.getElementById('text-inherit');
  assert.ok(inherited.classList.contains('text-body-default'));
  assert.equal([...inherited.classList].some((name) => name.startsWith('text-fg-') || name.startsWith('text-status-')), false);
  for (const node of [body, bodySlot, inherited]) {
    for (const attribute of ['foreground', 'role', 'tabindex', 'aria-live']) assert.equal(node.hasAttribute(attribute), false);
  }
  const truncated = document.getElementById('text-truncated');
  assert.equal(truncated.tagName, 'P');
  assert.equal(truncated.getAttribute('title'), 'Full important content');
  assert.equal(truncated.textContent, 'Full important content');
  assert.equal(truncated.querySelector('strong').textContent, 'important');
  const truncatedSlot = document.getElementById('text-truncated-slot');
  assert.equal(truncatedSlot.tagName, 'SPAN');
  assert.equal(truncatedSlot.textContent, 'Complete glow');
  assert.ok(truncatedSlot.classList.contains('consumer-span'));
  assert.ok(truncatedSlot.lastElementChild.classList.contains('inline'));
  const truncatedEyebrow = document.getElementById('text-truncated-eyebrow');
  assert.ok(truncatedEyebrow.classList.contains('before:inline-block'));
  assert.ok(truncatedEyebrow.classList.contains('before:me-2.5'));
  assert.equal(truncatedEyebrow.classList.contains('inline-flex'), false);
  for (const node of [truncated, truncatedSlot, truncatedEyebrow]) {
    for (const name of ['block', 'min-w-0', 'truncate']) assert.ok(node.classList.contains(name));
    for (const attr of ['truncate', 'role', 'tabindex', 'aria-label', 'aria-live']) assert.equal(node.hasAttribute(attr), false);
  }
  const slotted = document.getElementById('title-slotted');
  assert.equal(slotted.tagName, 'SPAN', 'asChild must render the single slotted element');
  assert.ok(slotted.classList.contains('eg-text') && slotted.classList.contains('consumer-span'));
  assert.equal(slotted.lastElementChild.className.includes('eg-text__accent'), true, 'Accent must land inside the slotted root');
  assert.equal(slotted.textContent, 'Slotted inline');
  for (const node of [eyebrow, hero, inverse, slotted]) {
    assert.equal(node.getAttribute('role'), null);
    assert.equal(node.hasAttribute('tabindex') || node.hasAttribute('aria-live') || node.hasAttribute('aria-level'), false);
  }
  for (const [size, disc, glyph] of [
    ['sm', 'size-6', 'size-3.25'], ['md', 'size-7.5', 'size-4'],
    ['lg', 'size-10', 'size-(--icon-size)'], ['xl', 'size-12', 'size-6']
  ]) {
    const identity = document.getElementById('avatar-' + size);
    assert.equal(identity.getAttribute('role'), 'img');
    assert.equal(identity.getAttribute('aria-label'), 'Example channel');
    assert.ok(identity.classList.contains(disc));
    assert.ok(identity.querySelector('svg').classList.contains(glyph));
    assert.equal(identity.querySelector('img') === null, true, 'SSR must render fallback, not an unloaded image');
  }
  const decorativeAvatar = document.getElementById('avatar-decorative');
  assert.equal(decorativeAvatar.getAttribute('aria-hidden'), 'true');
  assert.equal(decorativeAvatar.getAttribute('role'), null);
  const pausedAvatar = document.getElementById('avatar-paused');
  assert.equal(pausedAvatar.getAttribute('data-state'), 'paused');
  assert.equal(pausedAvatar.getAttribute('aria-label'), 'Channel on LinkedIn, paused');
  assert.equal(pausedAvatar.querySelector('.eg-avatar__badge'), null, 'SSR must not render the removed badge');
  assert.equal(pausedAvatar.hasAttribute('tabindex'), false);
  // The Indicator-wrapped sample documents the badgeIcon migration at the package boundary.
  const indicatorAvatar = document.getElementById('avatar-indicator');
  assert.ok(indicatorAvatar, 'SSR must render the Indicator-wrapped Avatar');
  assert.ok(indicatorAvatar.classList.contains('eg-avatar'));
  assert.ok(indicatorAvatar.parentElement.classList.contains('eg-indicator'));
  const indicatorMarker = indicatorAvatar.parentElement.querySelector(':scope > span[aria-hidden="true"]');
  assert.ok(indicatorMarker, 'SSR must render the Indicator icon marker');
  assert.ok(indicatorMarker.querySelector('.eg-icon'), 'SSR marker must contain the system glyph');
  assert.equal(indicatorMarker.getAttribute('aria-hidden'), 'true');
  const decorativeIcon = document.getElementById('icon-decorative');
  assert.ok(decorativeIcon, 'SSR must render the decorative Icon');
  assert.equal(decorativeIcon.tagName.toLowerCase(), 'svg');
  assert.equal(decorativeIcon.getAttribute('aria-hidden'), 'true');
  assert.equal(decorativeIcon.getAttribute('focusable'), 'false');
  assert.equal(decorativeIcon.getAttribute('role'), null);
  assert.ok(decorativeIcon.classList.contains('eg-icon') && decorativeIcon.classList.contains('size-(--icon-size)'));
  assert.ok(decorativeIcon.classList.contains('fill-none') && decorativeIcon.classList.contains('stroke-current'));
  assert.equal(decorativeIcon.querySelectorAll('path').length, 2, 'plus must render its two Lucide paths');
  const labelledHost = document.getElementById('icon-labelled-host');
  assert.ok(labelledHost, 'SSR must render the labelled Icon host');
  const labelledIcon = labelledHost.querySelector('svg.eg-icon');
  assert.ok(labelledIcon, 'SSR must render the labelled Icon');
  assert.equal(labelledIcon.getAttribute('aria-hidden'), 'true', 'AccessibleIcon hides the svg itself');
  assert.ok(labelledIcon.classList.contains('size-4') && labelledIcon.classList.contains('fill-current'));
  assert.equal(labelledHost.textContent, 'Search status', 'AccessibleIcon must supply exactly one visually hidden name');
  assert.ok(labelledHost.querySelector('title') === null);
  const downloadIcon = document.getElementById('icon-download');
  const externalLinkHost = document.getElementById('icon-external-link-host');
  const externalLinkIcon = externalLinkHost.querySelector('svg.eg-icon');
  for (const icon of [downloadIcon, externalLinkIcon]) {
    assert.equal(icon.getAttribute('viewBox'), '0 0 24 24');
    assert.equal(icon.getAttribute('aria-hidden'), 'true');
    assert.equal(icon.getAttribute('focusable'), 'false');
    assert.ok(icon.classList.contains('stroke-current'));
    assert.equal(icon.querySelectorAll('path').length, 3);
  }
  assert.equal(downloadIcon.querySelector('path').getAttribute('d'), 'M12 15V3');
  assert.equal(externalLinkIcon.querySelector('path').getAttribute('d'), 'M15 3h6v6');
  assert.equal(externalLinkHost.textContent, 'Open external link');
  const arrowLeftIcon = document.getElementById('icon-arrow-left');
  assert.ok(arrowLeftIcon, 'SSR must render arrow-left');
  assert.equal(arrowLeftIcon.getAttribute('viewBox'), '0 0 24 24');
  assert.equal(arrowLeftIcon.getAttribute('aria-hidden'), 'true');
  assert.equal(arrowLeftIcon.getAttribute('focusable'), 'false');
  assert.deepEqual([...arrowLeftIcon.querySelectorAll('path')].map((path) => path.getAttribute('d')),
    ['M19 12h-14', 'm12 5-7 7 7 7']);
  const paletteIcon = document.getElementById('icon-palette');
  assert.ok(paletteIcon?.classList.contains('fill-none'), 'SSR must render the unfilled palette root');
  assert.equal(paletteIcon.getAttribute('fill'), null);
  assert.equal(paletteIcon.querySelectorAll('circle').length, 4);
  assert.equal(paletteIcon.querySelectorAll('circle[fill="currentColor"]').length, 4);
  const overrideIcon = document.getElementById('icon-override');
  assert.ok(overrideIcon, 'SSR must render the consumer-sized Icon');
  assert.ok(overrideIcon.classList.contains('size-4.5') && overrideIcon.classList.contains('text-fg-brand-default'));
  assert.ok(!overrideIcon.classList.contains('size-7'), 'twMerge must let the consumer size-* win over the preset');
  // Native for/id named association and the approved typography recipe classes.
  const emailLabel = document.querySelector('label[for="consumer-email"]');
  assert.ok(emailLabel, 'Label must associate natively through for');
  assert.ok(emailLabel.className.includes('eg-label'), 'Label must expose its public marker');
  assert.ok(emailLabel.className.includes('text-label-default'), 'Label must render its base recipe');
  assert.equal(document.getElementById('consumer-email').tagName, 'INPUT');
  const planLabel = document.getElementById('consumer-plan-label');
  assert.equal(planLabel.getAttribute('for'), 'consumer-plan');
  assert.ok(planLabel.className.includes('text-fg-secondary'), 'Label choice must keep the foreground color');
  assert.ok(
    planLabel.className.includes('font-[var(--text-body-default--font-weight)]'),
    'Label choice must carry the token-backed weight utility'
  );
} finally {
  dom.window.close();
}
for (const ratio of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
  const fallback = renderToString(createElement(AspectRatio, { ratio }, 'Fallback'));
  assert.ok(fallback.includes('padding-bottom:100%'), 'Invalid ratio ' + ratio + ' must fall back to a square');
  assert.ok(fallback.includes('eg-aspect-ratio') && fallback.includes('Fallback'));
}
for (const [value, normalized] of [[-1, 0], [42.5, 42.5], [101, 100]]) {
  const rendered = renderToString(createElement(Gauge, { label: 'Bounded capacity', value }));
  assert.ok(rendered.includes('aria-valuenow="' + normalized + '"'));
  assert.ok(rendered.includes('aria-valuetext="' + normalized + ' / 100"'));
  assert.ok(rendered.includes('--eg-gauge-value:' + normalized));
}
for (const value of [NaN, Infinity, -Infinity]) {
  const rendered = renderToString(createElement(Gauge, {
    label: 'Disconnected capacity', value, state: 'critical', stateText: 'Hidden condition', center: 'Hidden center'
  }));
  assert.ok(rendered.includes('Disconnected capacity') && rendered.includes('Data unavailable'));
  assert.doesNotMatch(rendered, /role="meter"|aria-value(?:now|min|max|text)=|eg-gauge-arc|--eg-gauge-value|Hidden condition|Hidden center|aria-live=|<button|tabindex=/);
}
const { ArticleFeatureSamples, ArticleFeatureSlottedSamples, ArticleFeatureMediaSample } = await import('./consumer.ts');
const articleFeatureHTML = renderToString(createElement(ArticleFeatureSamples));
writeFileSync(new URL('./article-feature-hydration.html', import.meta.url), articleFeatureHTML);
const articleFeatureDOM = new JSDOM(articleFeatureHTML);
try {
  const doc = articleFeatureDOM.window.document;
  const card = doc.querySelector('a.eg-article-feature');
  assert.ok(card, 'The whole card is one anchor');
  // Parse the tree instead of banning aria-hidden wholesale: the decorative arrow is aria-hidden
  // inside the single anchor, while the card root itself never hides from assistive technology.
  assert.equal(card.getAttribute('aria-hidden'), null);
  assert.equal(doc.querySelectorAll('a').length, 1, 'No nested action anchor exists');
  assert.equal(card.getAttribute('href'), '#packed-article');
  assert.equal(card.getAttribute('data-level'), '3');
  const cover = card.querySelector('[data-cover="generative"]');
  assert.ok(cover, 'The generative cover renders');
  assert.equal(cover.querySelector('[data-radix-aspect-ratio-wrapper]').style.paddingBottom, '50%', 'The cover reserves 16:8');
  assert.ok(cover.querySelector('[aria-hidden="true"]').textContent.includes('/src'));
  assert.ok(card.querySelector('.eg-article-feature__meta'), 'The context row renders');
  const action = card.querySelector('.eg-article-feature__action');
  assert.ok(action, 'The paint-only action label renders');
  assert.equal(action.querySelector('a, button'), null);
} finally {
  articleFeatureDOM.window.close();
}
const slottedFeatureHTML = renderToString(createElement(ArticleFeatureSlottedSamples));
const slottedFeatureDOM = new JSDOM(slottedFeatureHTML);
try {
  const doc = slottedFeatureDOM.window.document;
  assert.equal(doc.querySelectorAll('a').length, 1, 'The consumer anchor receives the whole card');
  const card = doc.querySelector('a.eg-article-feature');
  assert.equal(card.getAttribute('href'), '/packed-router');
  assert.ok(card.querySelector('h3'), 'The generated heading lands inside the consumer anchor');
} finally {
  slottedFeatureDOM.window.close();
}
const mediaFeatureHTML = renderToString(createElement(ArticleFeatureMediaSample));
const mediaFeatureDOM = new JSDOM(mediaFeatureHTML);
try {
  const cover = mediaFeatureDOM.window.document.querySelector('[data-cover="media"]');
  assert.ok(cover, 'The media cover renders');
  assert.equal(cover.querySelector('[data-radix-aspect-ratio-wrapper]').style.paddingBottom, '50%', 'The media branch keeps the 16:8 reservation');
  assert.ok(cover.querySelector('figure[data-ratio="auto"]'), 'The auto PhotoFrame fills the reservation');
} finally {
  mediaFeatureDOM.window.close();
}
console.log(JSON.stringify({ ssr: ['Gauge finite, bounded and unavailable', 'decorative centers', 'visible conditions', 'Checkbox binary/mixed ARIA, Icon indicator and form input', 'Badge defaults and twelve passive tone/treatment combinations with decorative icons', 'Slider bounds, formatted name and Radix server-hidden thumb', 'Countdown deterministic initializing and unavailable placeholders', 'ArticleFeature whole-card anchor, reserved covers and paint-only action'], bytes: html.length }));
`;

const csr = `
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync as readWaveFile } from 'node:fs';
import { JSDOM } from ${JSON.stringify(import.meta.resolve('jsdom'))};
const stage = (csrStage) => console.log(JSON.stringify({ csrStage }));
stage('setup:start');
const dom = new JSDOM('<div id="app"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'MutationObserver', 'HTMLFormElement', 'HTMLSelectElement', 'HTMLInputElement', 'DocumentFragment', 'NodeFilter', 'KeyboardEvent', 'FormData', 'File']) {
  Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
}
for (const name of ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  globalThis[name] = dom.window[name].bind(dom.window);
}
// jsdom has no layout observers; Radix Slider and Tooltip measure through ResizeObserver.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
// Geometry-only jsdom shims; real Radix interaction remains installed and unmocked.
HTMLElement.prototype.scrollIntoView = () => {};
HTMLElement.prototype.hasPointerCapture = () => false;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
stage('setup:complete');
const { act, createElement, createRef } = await import('react');
const { Avatar, Badge, Button, Icon, Label, Link, Pressable, SearchTrigger, Slot, Slottable } = await import('@egdev/ui');
const { createRoot, hydrateRoot } = await import('react-dom/client');
const { renderToString } = await import('react-dom/server');
const { CountdownActionSample } = await import('./consumer.ts');
const { ToastSamples, packedToast, packedToastOptions, toastActions } = await import('./consumer.ts');
const { PageHeaderSamples } = await import('./consumer.ts');
const { photoFrameNumericSamples, photoFrameSamples } = await import('./consumer.ts');
const { ModuleCardSamples, moduleCardClicks, SectionPanelSample } = await import('./consumer.ts');
${assertSectionPanelSample.toString()}
const { App, AttachmentFieldSamples, attachmentChanges, attachmentRejections, ButtonGroupSamples, CarouselSamples, ChipGroupSamples, CountdownSamples, DropzoneSamples, FieldSamples, fieldControlRef, ListItemSamples, MeterRowSamples, NavListSamples, navRequests, navNavigations, NoticeSamples, PopoverSamples, popoverTriggerRef, popoverCloseRef, PullQuoteSamples, RadioGroupSamples, SearchTriggerSamples, SectionHeaderSamples, SocialLinksSamples, StatSamples, SwitchSamples, compactSwitchRef, TabsSamples, TimelineSamples, TooltipSamples, aspectWideRef, buttonLinkRef, buttonRef, carouselChanges, checkboxRef, chipChanges, chipGroupMultipleChanges, chipGroupSingleChanges, chipRecipe, countdownExpirations, hiddenNoteRef, iconButtonCalls, iconButtonLinkRef, iconButtonRef, inputChanges, inputRef, itemActivations, itemChildRef, linkChildRef, linkNativeRef, linkSlotRef, noticeActivations, receivedFiles, searchActivations, searchTriggerProps, searchTriggerRef, selectRef, sliderCommits, sliderEvents, slottedHeadingRef, surfaceArticleChildRef, surfaceArticleRef, surfaceDivRef, surfaceSectionRef, switchRef, tabsChanges, textareaChanges, textareaRef, toggleRef, tooltipRecipe } = await import('./consumer.ts');
stage('imports:complete');
const root = createRoot(document.getElementById('app'));
try {
  const { ComposedButtonLinkSamples, composedButtonLinkRefs } = await import('./consumer.ts');
  ${assertComposedButtonLinkDOM.toString()}
  await act(async () => root.render(createElement(ComposedButtonLinkSamples)));
  const composedLinks = assertComposedButtonLinkDOM(document.querySelector('section'));
  assert.ok(composedButtonLinkRefs.every(({ current }, index) => current === composedLinks[index]));
  await act(async () => root.render(null));
  assert.ok(composedButtonLinkRefs.every(({ current }) => current === null));
  const { CommunityCardSamples } = await import('./consumer.ts');
  ${assertCommunityMarkImage.toString()}
  await act(async () => root.render(createElement(CommunityCardSamples)));
  assertCommunityMarkImage(document);
  await act(async () => root.render(null));
  const { TipCardSamples } = await import('./consumer.ts');
  for (const variant of [undefined, 'overlay', 'default']) {
    await act(async () => root.render(createElement(TipCardSamples, { variant })));
    const tip = document.querySelector('#packed-tip');
    const figure = tip.querySelector('figure');
    const caption = tip.querySelector('.eg-tip-card__cap');
    assert.equal(figure.nextElementSibling, caption);
    assert.equal(figure.parentElement === tip, variant !== 'overlay');
    assert.equal(caption.classList.contains('bg-surface-0'), variant === 'overlay');
    assert.equal(tip.getAttribute('aria-labelledby'), caption.querySelector('h3').id);
    assert.equal(tip.hasAttribute('variant'), false);
    assert.equal(tip.querySelector('a, button, [tabindex]'), null);
  }
  const { HeroWebsiteSample } = await import('./consumer.ts');
  document.documentElement.setAttribute('data-eg-register', 'pulso');
  await act(async () => root.render(createElement(HeroWebsiteSample)));
  const heroHeading = document.querySelector('h2#intro');
  assert.equal(heroHeading.textContent, 'Build more');
  const heroProfiles = [...document.querySelectorAll('ul[aria-label="Project profiles"] > li > a')];
  assert.deepEqual(heroProfiles.map((anchor) => anchor.href), Array.from({ length: 6 }, (_, n) => 'https://example.org/profile/' + n));
  heroProfiles[0].focus();
  await act(async () => root.render(createElement(HeroWebsiteSample, { titleVariant: 'hero' })));
  assert.equal(document.querySelector('h2#intro'), heroHeading);
  assert.equal(document.activeElement, heroProfiles[0]);
  await act(async () => root.render(null));
  document.documentElement.removeAttribute('data-eg-register');
  const { NowCardSamples } = await import('./consumer.ts');
  await act(async () => root.render(createElement(NowCardSamples)));
  ${assertNowCardDate.toString()}
  const streamLink = assertNowCardDate(document);
  streamLink.focus();
  assert.equal(document.activeElement, streamLink);
  await act(async () => root.render(null));
  // Pressable forwards native and slotted refs in both React versions.
  const pressableButtonRef = createRef();
  const pressableSlotRef = createRef();
  const pressableChildRef = createRef();
  await act(async () => root.render(createElement('div', { id: 'packed-pressable' },
    createElement(Pressable, { label: 'Readings', ref: pressableButtonRef }, 'Open'),
    createElement(Pressable, { label: 'Notes', asChild: true, radius: 'full', ref: pressableSlotRef },
      createElement('a', { href: '#notes', ref: pressableChildRef }, 'Open')))));
  const [pressableButton, pressableLink] = document.getElementById('packed-pressable').children;
  assert.equal(pressableButtonRef.current, pressableButton);
  assert.equal(pressableSlotRef.current, pressableLink);
  assert.equal(pressableChildRef.current, pressableLink);
  assert.equal(pressableButton.tagName, 'BUTTON');
  assert.equal(pressableButton.type, 'button');
  assert.equal(pressableButton.getAttribute('aria-label'), 'Readings');
  assert.ok(pressableButton.classList.contains('rounded-md'));
  assert.equal(pressableLink.tagName, 'A');
  assert.equal(pressableLink.getAttribute('href'), '#notes');
  assert.equal(pressableLink.getAttribute('aria-label'), 'Notes');
  assert.ok(pressableLink.classList.contains('rounded-full'));
  assert.equal(pressableLink.hasAttribute('radius'), false);
  await act(async () => root.render(null));
  assert.deepEqual([pressableButtonRef.current, pressableSlotRef.current, pressableChildRef.current], [null, null, null]);
  // Grid client render: both parts mount without a wrapper, and a rerender swaps the utility of a changed prop.
  const { GridSamples } = await import('./consumer.ts');
  const { Grid, GridItem } = await import('@egdev/ui');
  await act(async () => root.render(createElement(GridSamples)));
  const gridClientRoots = [...document.querySelectorAll('.eg-grid')];
  assert.equal(gridClientRoots.length, 3);
  assert.equal(document.getElementById('app').children.length, 3);
  assert.deepEqual(gridClientRoots.map((node) => node.tagName), ['DIV', 'UL', 'DIV']);
  assert.ok(gridClientRoots[0].classList.contains('grid-cols-12'));
  assert.deepEqual([...gridClientRoots[0].children].map((cell) => cell.classList.contains('eg-grid-item')), [true, true]);
  assert.deepEqual([...gridClientRoots[1].children].map((item) => item.tagName), ['LI', 'LI']);
  await act(async () => root.render(createElement(Grid, { columnCount: 3, gap: 8, collapseBelow: 860, 'aria-label': 'Rerender' }, createElement(GridItem, { span: 2 }, 'Cell'))));
  const gridRerendered = document.querySelector('.eg-grid');
  assert.ok(gridRerendered.classList.contains('grid-cols-3') && gridRerendered.classList.contains('gap-8'));
  assert.equal(gridRerendered.classList.contains('grid-cols-12'), false);
  await act(async () => root.render(createElement(Grid, { columnCount: 2, gap: 8, 'aria-label': 'Rerender' }, createElement(GridItem, { span: 2 }, 'Cell'))));
  assert.equal(document.querySelector('.eg-grid'), gridRerendered);
  assert.ok(gridRerendered.classList.contains('grid-cols-2'));
  assert.equal(gridRerendered.classList.contains('grid-cols-3'), false);
  assert.equal([...gridRerendered.classList].some((name) => name.includes('@media')), false);
  await act(async () => root.render(null));
  // Real Radix with a deterministic container observer; jsdom is not a layout engine.
  const { TopBarMobileSamples } = await import('./consumer.ts');
  const packedTopBarHost = document.createElement('div');
  packedTopBarHost.innerHTML = readWaveFile(new URL('./top-bar-hydration.html', import.meta.url), 'utf8');
  const header = packedTopBarHost.querySelector('header.eg-topbar');
  document.documentElement.setAttribute('data-eg-register', 'pulso');
  document.body.append(packedTopBarHost);
  const Observer = globalThis.ResizeObserver;
  let resized;
  let observed;
  globalThis.ResizeObserver = class {
    constructor(callback) { resized = callback; }
    observe(target) { observed = target; }
    disconnect() {}
  };
  let hydratedTopBar;
  try {
    const recoveries = [];
    await act(async () => {
      hydratedTopBar = hydrateRoot(packedTopBarHost, createElement(TopBarMobileSamples), {
        onRecoverableError: (error) => recoveries.push(error)
      });
    });
    assert.deepEqual(recoveries, []);
    assert.equal(packedTopBarHost.querySelector('header.eg-topbar'), header);
    assert.equal(observed, header.firstElementChild);
    const launcher = header.querySelector('button[aria-haspopup="dialog"]');
    assert.equal(launcher.textContent, 'Open packed navigation');
    const measure = (width) => act(async () => resized([{ contentRect: { width } }]));
    ${assertLanguageSwitcherMarkup.toString()}
    await measure(901);
    assertLanguageSwitcherMarkup(document.querySelector('header.eg-topbar'));
    await measure(900);
    assert.equal(document.body.textContent.includes('Preferences'), false);
    assert.equal(document.querySelector('.eg-language-switcher'), null);
    await act(async () => launcher.click());
    const sheet = document.getElementById(launcher.getAttribute('aria-controls'));
    assert.equal(sheet.querySelector('h2').textContent, 'Packed site menu');
    assert.equal(sheet.querySelector('nav a[aria-current="page"]').textContent, 'About');
    assert.equal(document.activeElement, sheet.querySelector('nav a'));
    assert.equal(header.contains(sheet), false);
    assert.equal(header.getAttribute('data-state'), 'glass');
    assert.equal(sheet.getAttribute('data-state') === 'glass', false);
    assert.equal(sheet.querySelector('nav button'), null);
    const group = assertLanguageSwitcherMarkup(sheet);
    assert.equal(document.querySelectorAll('.eg-language-switcher').length, 1);
    const nav = sheet.querySelector('nav');
    assert.ok(!nav.contains(group) && (nav.compareDocumentPosition(group) & window.Node.DOCUMENT_POSITION_FOLLOWING));
    assert.ok([...sheet.querySelectorAll('button')].some((button) => button.textContent === 'Preferences'));
    const close = [...sheet.querySelectorAll('button')].find((button) => button.textContent === 'Close packed menu');
    await act(async () => close.click());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    assert.equal(document.activeElement, launcher);
    assert.equal(document.querySelector('.eg-language-switcher'), null);
    await act(async () => launcher.click());
    await measure(900.5);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    assert.equal(document.querySelector('[role="dialog"]'), null);
    assert.equal(document.activeElement, header.querySelector('nav a[aria-current="page"]'));
    assertLanguageSwitcherMarkup(document.querySelector('header.eg-topbar'));
    assert.equal(document.body.hasAttribute('data-scroll-locked'), false);
    assert.equal(document.querySelector('[mobilenavigation]'), null);
  } finally {
    await act(async () => hydratedTopBar?.unmount());
    globalThis.ResizeObserver = Observer;
    packedTopBarHost.remove();
    document.documentElement.removeAttribute('data-eg-register');
  }

  const { LiveBandSamples } = await import('./consumer.ts');
  await act(async () => root.render(createElement(LiveBandSamples, { managed: true })));
  const packedVod = document.querySelector('a[href="#vod"]');
  const packedPreview = packedVod.querySelector('img');
  assert.equal(packedPreview.closest('figure').dataset.ratio, String(16 / 9));
  assert.equal(packedVod.querySelector('svg[aria-hidden="true"]').getAttribute('focusable'), 'false');
  assert.equal(packedVod.textContent, '30 minutesRecording');
  assert.equal(packedVod.querySelector('a, button, [tabindex]'), null);
  await act(async () => {
    const navigated = once(window, 'hashchange', { signal: AbortSignal.timeout(3000) });
    packedPreview.click();
    await navigated;
  });
  assert.equal(window.location.hash, '#vod');
  window.history.replaceState(null, '', '/');
  await act(async () => root.render(createElement(LiveBandSamples)));
  assert.equal(document.querySelector('a[href="#vod"]'), packedVod);
  assert.equal(packedVod.querySelector('figure, svg'), null);
  assert.equal(packedVod.textContent, '▶Recording');
  await act(async () => root.render(null));
  const { TerminalCardSamples } = await import('./consumer.ts');
  document.documentElement.setAttribute('data-eg-register', 'pulso');
  await act(async () => root.render(createElement(TerminalCardSamples)));
  const terminal = document.getElementById('consumer-terminal-card');
  assert.equal(terminal.getAttribute('aria-label'), 'Consumer profile');
  assert.ok(terminal.classList.contains('[:root[data-eg-register=pulso]_&]:border-alpha-red-22'));
  assert.equal(terminal.querySelector('[data-tone=success]').textContent, 'online');
  await act(async () => root.render(null));
  document.documentElement.removeAttribute('data-eg-register');
  const { Dialog, DialogTrigger, DialogContent, DialogClose } = await import('@egdev/ui');
  const packedTriggerRef = createRef();
  const packedCloseRef = createRef();
  for (const options of [
    {}, { size: 'full' }, { titleOverflow: 'clamp' }, { actionsPlacement: 'header' },
    { size: 'full', titleOverflow: 'clamp', actionsPlacement: 'header' }
  ]) {
    await act(async () => root.render(createElement(Dialog, { open: true },
      createElement(DialogTrigger, { ref: packedTriggerRef }, 'Open packed sheet'),
      createElement(DialogContent, { variant: 'sheet', title: 'Complete packed title', ...options,
        actions: createElement(DialogClose, { ref: packedCloseRef }, 'Done') },
        createElement('input', { 'aria-label': 'Packed body' }))
    )));
    const panel = document.querySelector('[role="dialog"]');
    assert.ok(panel && panel.classList.contains('eg-dialog'));
    assert.equal(packedTriggerRef.current?.textContent, 'Open packed sheet');
    assert.equal(packedCloseRef.current?.textContent, 'Done');
    assert.equal(panel.getAttribute('aria-labelledby'), panel.querySelector('h2').id);
    assert.equal(panel.classList.contains('max-w-none'), options.size === 'full');
    assert.equal(panel.querySelector('h2').classList.contains('line-clamp-2'), options.titleOverflow === 'clamp');
    assert.equal(Boolean(panel.querySelector('header .eg-dialog__foot')), options.actionsPlacement === 'header');
    assert.equal(Boolean(panel.querySelector('footer')), options.actionsPlacement !== 'header');
    assert.equal(panel.hasAttribute('titleoverflow'), false);
    assert.equal(panel.hasAttribute('actionsplacement'), false);
    await act(async () => root.render(null));
    assert.equal(packedTriggerRef.current, null);
    assert.equal(packedCloseRef.current, null);
  }
  const dialogRequests = [];
  let dialogOuterClicks = 0;
  let dialogChildClicks = 0;
  const packedDialog = (pending) => createElement(Dialog, { open: true, pending, onOpenChange: (open) => dialogRequests.push(open) },
    createElement(DialogContent, { title: 'Packed pending', variant: 'sheet', actionsPlacement: 'header',
      actions: createElement(DialogClose, { asChild: true, ref: packedCloseRef, onClick: () => dialogOuterClicks++ },
        createElement('button', { type: 'button', 'aria-disabled': false, onClick: () => dialogChildClicks++ }, 'Done')) }, 'Body'));
  await act(async () => root.render(packedDialog(true)));
  const pendingDialog = document.querySelector('[role="dialog"]');
  assert.equal(pendingDialog.getAttribute('aria-busy'), 'true');
  assert.equal(pendingDialog.hasAttribute('pending'), false);
  assert.equal(packedCloseRef.current.getAttribute('aria-disabled'), 'true');
  assert.equal(pendingDialog.querySelector('header').contains(packedCloseRef.current), true);
  await act(async () => packedCloseRef.current.click());
  assert.deepEqual([dialogOuterClicks, dialogChildClicks, dialogRequests.length], [0, 0, 0]);
  await act(async () => root.render(packedDialog(false)));
  assert.equal(packedCloseRef.current.getAttribute('aria-disabled'), 'false');
  await act(async () => packedCloseRef.current.click());
  assert.deepEqual([dialogOuterClicks, dialogChildClicks, dialogRequests], [1, 1, [false]]);
  await act(async () => root.render(null));
  assert.equal(packedCloseRef.current, null);
  const { AlertDialog: PackedAlertDialog, AlertDialogContent: PackedAlertContent, AlertDialogCancel: PackedAlertCancel, AlertDialogAction: PackedAlertAction } = await import('@egdev/ui');
  const alertHost = document.createElement('div');
  document.body.append(alertHost);
  const alertCancelRef = createRef();
  const alertActionRef = createRef();
  const alertRequests = [];
  let alertOuterClicks = 0;
  let alertChildClicks = 0;
  const packedAlert = (pending) => createElement(PackedAlertDialog, {
    open: true, pending, onOpenChange: (open) => alertRequests.push(open),
    children: createElement(PackedAlertContent, {
      title: 'Packed alert', description: 'Decide.', container: alertHost,
      actions: [
        createElement(PackedAlertCancel, { key: 'cancel', ref: alertCancelRef, children: 'Cancel' }),
        createElement(PackedAlertAction, { key: 'action', ref: alertActionRef, asChild: true, onClick: () => alertOuterClicks++,
          children: createElement('button', { type: 'button', 'aria-disabled': false, onClick: () => alertChildClicks++, children: 'Delete' }) })
      ]
    })
  });
  await act(async () => root.render(packedAlert(true)));
  const alertPanel = alertHost.querySelector('[role="alertdialog"]');
  const alertOverlay = alertPanel.closest('.eg-alert-dialog-backdrop');
  assert.equal(alertOverlay.parentElement, alertHost);
  assert.ok(alertOverlay.classList.contains('absolute'));
  assert.equal(alertPanel.getAttribute('aria-busy'), 'true');
  for (const name of ['container', 'overlayscope', 'pending']) assert.equal(alertPanel.hasAttribute(name), false);
  assert.equal(alertCancelRef.current.textContent, 'Cancel');
  assert.equal(alertActionRef.current.getAttribute('aria-disabled'), 'true');
  await act(async () => alertActionRef.current.click());
  assert.deepEqual([alertOuterClicks, alertChildClicks, alertRequests.length], [0, 0, 0]);
  await act(async () => root.render(packedAlert(false)));
  assert.equal(alertActionRef.current.getAttribute('aria-disabled'), 'false');
  await act(async () => alertActionRef.current.click());
  assert.deepEqual([alertOuterClicks, alertChildClicks, alertRequests.length], [1, 1, 1]);
  assert.deepEqual(alertRequests, [false]);
  await act(async () => root.render(null));
  assert.equal(alertCancelRef.current, null);
  assert.equal(alertActionRef.current, null);
  alertHost.remove();
  const { TypographySamples, textTruncatedChildRef } = await import('./consumer.ts');
  await act(async () => root.render(createElement(TypographySamples)));
  ${assertFloodEyebrows.toString()}
  assertFloodEyebrows(document);
  const truncatedSlot = document.getElementById('text-truncated-slot');
  assert.equal(textTruncatedChildRef.current, truncatedSlot);
  assert.equal(truncatedSlot.textContent, 'Complete glow');
  assert.ok(truncatedSlot.classList.contains('truncate'));
  await act(async () => root.render(null));
  assert.equal(textTruncatedChildRef.current, null);
  const { IndicatorConsumerSamples, indicatorConsumerChanges } = await import('./consumer.ts');
  const { Embed } = await import('@egdev/ui');
  const { EmbedSamples } = await import('./consumer.ts');
  const embedHost = document.createElement('section');
  embedHost.innerHTML = readWaveFile(new URL('./embed-hydration.html', import.meta.url), 'utf8');
  document.body.append(embedHost);
  assert.equal(embedHost.querySelectorAll('iframe').length, 0);
  const embedServerRoots = [...embedHost.querySelectorAll('div.eg-embed')];
  const embedRecoveries = [];
  let embedHydrated;
  await act(async () => {
    embedHydrated = hydrateRoot(embedHost, createElement(EmbedSamples), { onRecoverableError: error => embedRecoveries.push(error) });
  });
  // Hydration finds the server markup unchanged, keeps its nodes, and the frames mount only afterwards.
  assert.deepEqual(embedRecoveries, []);
  assert.deepEqual([...embedHost.querySelectorAll('div.eg-embed')], embedServerRoots);
  const embedFrames = [...embedHost.querySelectorAll('iframe')];
  assert.deepEqual(embedFrames.map((frame) => [frame.getAttribute('title'), frame.getAttribute('src'), frame.getAttribute('loading')]), [['Keynote recording', 'https://video.example/embed/1', 'eager'], ['Default frame', '/embed/1', 'lazy']]);
  assert.equal(embedFrames[0].getAttribute('allow'), 'fullscreen');
  assert.ok(embedFrames[0].hasAttribute('allowfullscreen'));
  assert.equal(embedFrames[0].getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(embedFrames[0].getAttribute('sandbox'), 'allow-scripts');
  for (const name of ['allow', 'allowfullscreen', 'referrerpolicy', 'sandbox']) assert.equal(embedFrames[1].hasAttribute(name), false, name);
  assert.deepEqual(embedFrames.map((frame) => frame.closest('div.eg-embed').getAttribute('data-state')), ['loading', 'loading']);
  await act(async () => embedFrames[0].dispatchEvent(new Event('load')));
  const embedLoaded = embedFrames[0].closest('div.eg-embed');
  assert.equal(embedLoaded.getAttribute('data-state'), 'ready');
  assert.equal(embedLoaded.hasAttribute('aria-busy'), false);
  assert.equal(embedLoaded.querySelector('.eg-spinner'), null);
  assert.equal(embedFrames[1].closest('div.eg-embed').getAttribute('data-state'), 'loading');
  await act(async () => embedHydrated.unmount());
  assert.equal(embedHost.querySelector('iframe'), null);
  embedHost.remove();
  // A client render: the frame mounts after the first render, loads once, and a new src is a fresh frame again.
  await act(async () => root.render(createElement(Embed, { label: 'Keynote recording', src: '/embed/1' })));
  const embedFirstFrame = document.querySelector('iframe');
  assert.equal(embedFirstFrame.getAttribute('src'), '/embed/1');
  assert.equal(document.querySelector('div.eg-embed').getAttribute('data-state'), 'loading');
  await act(async () => embedFirstFrame.dispatchEvent(new Event('load')));
  assert.equal(document.querySelector('div.eg-embed').getAttribute('data-state'), 'ready');
  await act(async () => root.render(createElement(Embed, { label: 'Keynote recording', src: '/embed/2' })));
  assert.notEqual(document.querySelector('iframe'), embedFirstFrame);
  assert.equal(embedFirstFrame.isConnected, false);
  assert.equal(document.querySelector('div.eg-embed').getAttribute('data-state'), 'loading');
  await act(async () => root.render(createElement(Embed, { label: 'Keynote recording', src: '', fallback: createElement('p', null, 'Unavailable') })));
  assert.equal(document.querySelector('iframe'), null);
  assert.equal(document.querySelector('div.eg-embed').getAttribute('data-state'), 'fallback');
  await act(async () => root.render(null));
  const { gaugeGroupSample } = await import('./consumer.ts');
  const gaugeGroupHost = document.createElement('section');
  gaugeGroupHost.innerHTML = readWaveFile(new URL('./gauge-group-hydration.html', import.meta.url), 'utf8');
  document.body.append(gaugeGroupHost);
  const gaugeGroupServerNode = gaugeGroupHost.querySelector('#gaugeGroup-root');
  const gaugeGroupServerCue = gaugeGroupServerNode.querySelector('[role="meter"]').getAttribute('aria-describedby');
  const gaugeGroupRecoveries = [];
  let gaugeGroupHydrated;
  await act(async () => {
    gaugeGroupHydrated = hydrateRoot(gaugeGroupHost, createElement(gaugeGroupSample), { onRecoverableError: error => gaugeGroupRecoveries.push(error) });
  });
  assert.deepEqual(gaugeGroupRecoveries, []);
  assert.equal(gaugeGroupHost.querySelector('#gaugeGroup-root'), gaugeGroupServerNode);
  assert.equal(gaugeGroupServerNode.querySelector('[role="meter"]').getAttribute('aria-describedby'), gaugeGroupServerCue);
  await act(async () => gaugeGroupHydrated.render(createElement(gaugeGroupSample, { value: NaN })));
  assert.equal(gaugeGroupServerNode.querySelectorAll('[role="meter"]').length, 0);
  assert.equal(gaugeGroupServerNode.querySelectorAll('.eg-gauge-arc').length, 0);
  await act(async () => gaugeGroupHydrated.render(createElement(gaugeGroupSample, { value: 22.5 })));
  const gaugeGroupRecoveredMeter = gaugeGroupServerNode.querySelector('[role="meter"]');
  assert.equal(gaugeGroupRecoveredMeter.getAttribute('aria-valuenow'), '22.5');
  assert.equal(gaugeGroupRecoveredMeter.getAttribute('aria-describedby'), gaugeGroupServerCue);
  assert.equal(gaugeGroupServerNode.querySelectorAll('.eg-gauge-arc').length, 1);
  await act(async () => gaugeGroupHydrated.unmount());
  gaugeGroupHost.remove();
  const waveHost = document.createElement('section');
  waveHost.innerHTML = readWaveFile(new URL('./first-wave-hydration.html', import.meta.url), 'utf8');
  document.body.append(waveHost);
  const waveServerNode = waveHost.querySelector('#packed-wave');
  const waveRecoveries = [];
  let waveHydrated;
  await act(async () => {
    waveHydrated = hydrateRoot(waveHost, createElement(IndicatorConsumerSamples), { onRecoverableError: error => waveRecoveries.push(error) });
  });
  assert.deepEqual(waveRecoveries, [], 'First-wave SSR hydrates without recovery');
  assert.equal(waveHost.querySelector('#packed-wave'), waveServerNode, 'Hydration retains the server root');
  await act(async () => waveHydrated.unmount());
  waveHost.remove();
  await act(async () => root.render(createElement(IndicatorConsumerSamples)));

  const wave = document.getElementById('packed-wave');
  const waveAction = document.getElementById('packed-wave-action');
  waveAction.focus();
  await act(async () => waveAction.click());
  assert.deepEqual(indicatorConsumerChanges, ['activate']);
  await act(async () => root.render(createElement(IndicatorConsumerSamples, { count: 0 })));
  assert.equal(document.getElementById('packed-wave-action'), waveAction);
  assert.equal(document.activeElement, waveAction);
  assert.equal(wave.children.length, 1);
  await act(async () => root.render(createElement(IndicatorConsumerSamples, { count: 101 })));
  assert.equal(wave.lastElementChild.textContent, '99+');
  assert.equal(wave.lastElementChild.getAttribute('aria-hidden'), 'true');
  assert.equal(document.activeElement, waveAction);

  await act(async () => root.render(null));
  stage('first-wave:indicator:complete');
  const { PanelConsumerSamples, panelConsumerChanges } = await import('./consumer.ts');
  const panelWaveHost = document.createElement('section');
  panelWaveHost.innerHTML = readWaveFile(new URL('./panel-wave-hydration.html', import.meta.url), 'utf8');
  document.body.append(panelWaveHost);
  const panelWaveServerNode = panelWaveHost.querySelector('#packed-panel-wave');
  const panelWaveRecoveries = [];
  let panelWaveHydrated;
  await act(async () => {
    panelWaveHydrated = hydrateRoot(panelWaveHost, createElement(PanelConsumerSamples), { onRecoverableError: error => panelWaveRecoveries.push(error) });
  });
  assert.deepEqual(panelWaveRecoveries, [], 'First-wave SSR hydrates without recovery');
  assert.equal(panelWaveHost.querySelector('#packed-panel-wave'), panelWaveServerNode, 'Hydration retains the server root');
  await act(async () => panelWaveHydrated.unmount());
  panelWaveHost.remove();
  await act(async () => root.render(createElement(PanelConsumerSamples)));

  const panelWave = document.getElementById('packed-panel-wave');
  const panelWaveAction = document.getElementById('packed-panel-wave-action');
  panelWaveAction.focus();
  await act(async () => panelWaveAction.click());
  assert.deepEqual(panelConsumerChanges, ['activate']);
  assert.equal(panelWave.classList.contains('before:absolute'), false);
  await act(async () => root.render(createElement(PanelConsumerSamples, { accentEdge: 'start', dir: 'rtl' })));
  assert.equal(document.getElementById('packed-panel-wave'), panelWave);
  assert.equal(document.getElementById('packed-panel-wave-action'), panelWaveAction);
  assert.equal(document.activeElement, panelWaveAction);
  assert.equal(panelWave.getAttribute('dir'), 'rtl');
  assert.equal(panelWave.hasAttribute('accentedge'), false);
  assert.ok(panelWave.classList.contains('before:absolute'));
  assert.ok(panelWave.classList.contains('before:bg-fg-brand-default'));
  await act(async () => root.render(createElement(PanelConsumerSamples, { tone: 'overlay', variant: 'default' })));
  assert.equal(panelWave.classList.contains('before:absolute'), false);
  assert.equal(document.getElementById('packed-panel-wave'), panelWave);
  assert.equal(document.getElementById('packed-panel-wave-action'), panelWaveAction);
  assert.equal(document.activeElement, panelWaveAction);
  assert.equal(panelWave.getAttribute('data-tone'), 'overlay');
  await act(async () => root.render(createElement(PanelConsumerSamples, { tone: 'inherit' })));
  const inherited = document.getElementById('packed-panel-wave');
  assert.equal(inherited.classList.contains('eg-surface'), false);
  const inheritedHost = inherited.closest('.eg-surface');
  assert.ok(inheritedHost && inheritedHost !== inherited);
  assert.ok(inheritedHost.classList.contains('bg-surface-2'), 'Inherit is explicitly hosted on the existing raised recipe');

  await act(async () => root.render(null));
  stage('first-wave:panel:complete');
  const { CollapsibleConsumerSamples, collapsibleConsumerChanges } = await import('./consumer.ts');
  const collapsibleWaveHost = document.createElement('section');
  collapsibleWaveHost.innerHTML = readWaveFile(new URL('./collapsible-wave-hydration.html', import.meta.url), 'utf8');
  document.body.append(collapsibleWaveHost);
  const collapsibleWaveServerNode = collapsibleWaveHost.querySelector('#packed-collapsible-wave');
  const collapsibleWaveRecoveries = [];
  let collapsibleWaveHydrated;
  await act(async () => {
    collapsibleWaveHydrated = hydrateRoot(collapsibleWaveHost, createElement(CollapsibleConsumerSamples), { onRecoverableError: error => collapsibleWaveRecoveries.push(error) });
  });
  assert.deepEqual(collapsibleWaveRecoveries, [], 'First-wave SSR hydrates without recovery');
  assert.equal(collapsibleWaveHost.querySelector('#packed-collapsible-wave'), collapsibleWaveServerNode, 'Hydration retains the server root');
  await act(async () => collapsibleWaveHydrated.unmount());
  collapsibleWaveHost.remove();
  await act(async () => root.render(createElement(CollapsibleConsumerSamples)));

  const { collapsibleConsumerRef } = await import('./consumer.ts');
  let collapsibleWave = document.getElementById('packed-collapsible-wave');
  let collapsibleWaveTrigger = collapsibleWave.querySelector('button');
  let collapsibleWaveContent = collapsibleWave.querySelector('.eg-collapsible__content');
  assert.equal(collapsibleConsumerRef.current, collapsibleWaveTrigger);
  assert.equal(collapsibleWaveTrigger.hasAttribute('aria-controls'), false);
  const collapsibleWaveContentId = collapsibleWaveContent.id;
  collapsibleWaveTrigger.focus();
  await act(async () => collapsibleWaveTrigger.click());
  assert.deepEqual(collapsibleConsumerChanges, [true]);
  assert.equal(collapsibleWaveTrigger.getAttribute('aria-controls'), collapsibleWaveContentId);
  assert.equal(document.activeElement, collapsibleWaveTrigger);
  collapsibleWaveContent.querySelector('input').value = 'Edited';
  await act(async () => collapsibleWaveTrigger.click());
  assert.equal(collapsibleWaveContent.hidden, true);
  assert.equal(collapsibleWaveContent.querySelector('input'), null);
  assert.equal(collapsibleWaveTrigger.hasAttribute('aria-controls'), false);
  await act(async () => collapsibleWaveTrigger.click());
  assert.equal(collapsibleWaveContent.querySelector('input').value, 'Initial');
  await act(async () => root.render(null));
  assert.equal(collapsibleConsumerRef.current, null);
  collapsibleConsumerChanges.length = 0;
  await act(async () => root.render(createElement(CollapsibleConsumerSamples, { open: false })));
  collapsibleWave = document.getElementById('packed-collapsible-wave');
  collapsibleWaveTrigger = collapsibleWave.querySelector('button');
  await act(async () => collapsibleWaveTrigger.click());
  assert.deepEqual(collapsibleConsumerChanges, [true]);
  assert.equal(collapsibleWaveTrigger.getAttribute('aria-expanded'), 'false');
  await act(async () => root.render(createElement(CollapsibleConsumerSamples, { open: true, disabled: true })));
  assert.equal(collapsibleWaveTrigger.disabled, true);
  assert.equal(collapsibleWaveTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(collapsibleWave.querySelector('input').disabled, false);
  assert.deepEqual(collapsibleConsumerChanges, [true]);

  await act(async () => root.render(null));
  stage('first-wave:collapsible:complete');
  await act(async () => root.render(createElement(FieldSamples)));
  const fieldInput = document.getElementById('post-control');
  assert.equal(fieldControlRef.current, fieldInput);
  assert.equal(fieldInput.getAttribute('aria-invalid'), 'true');
  const fieldAside = document.querySelector('#post-field [data-field-aside]');
  const fieldChoice = document.querySelector('#choice-field [role="checkbox"]');
  await act(async () => document.querySelector('#choice-field label').click());
  assert.equal(fieldChoice.getAttribute('aria-checked'), 'true');
  const fieldTrailing = document.querySelector('#trailing-field [role="switch"]');
  assert.equal(fieldTrailing.getAttribute('aria-checked'), 'false');
  await act(async () => document.querySelector('#trailing-field label').click());
  assert.equal(fieldTrailing.getAttribute('aria-checked'), 'true');
  await act(async () => document.querySelector('#trailing-field label').click());
  assert.equal(fieldTrailing.getAttribute('aria-checked'), 'false');
  await act(async () => root.render(createElement(FieldSamples, { invalid: false })));
  assert.equal(fieldControlRef.current, fieldInput);
  assert.equal(fieldInput.hasAttribute('aria-invalid'), false);
  const fieldDescriptions = fieldInput.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id).textContent);
  assert.deepEqual(fieldDescriptions, ['External guidance', 'Keep it short', '294 / 280', 'Posting guide']);
  assert.equal(document.getElementById(fieldInput.getAttribute('aria-describedby').split(' ').at(-1)), fieldAside);
  assert.equal(document.querySelector('#slider-field [role="slider"]').getAttribute('aria-invalid'), 'true');
  await act(async () => root.render(null));
  assert.equal(fieldControlRef.current, null);
  stage('field-message:start');
  const { FieldMessageSamples, messageTones } = await import('./consumer.ts');
  await act(async () => root.render(createElement(FieldMessageSamples)));
  const messageControl = document.getElementById('message-control');
  const messageRoot = document.getElementById('standalone-message');
  await act(async () => messageControl.focus());
  for (const tone of messageTones) {
    await act(async () => root.render(createElement(FieldMessageSamples, { tone })));
    assert.equal(document.getElementById('standalone-message'), messageRoot);
    assert.equal(document.activeElement, messageControl);
    assert.equal(messageControl.getAttribute('aria-invalid'), null);
    assert.equal(messageRoot.querySelector('svg') === null, tone === 'description');
    if (tone !== 'description') assert.equal(messageRoot.querySelector('svg').getAttribute('aria-hidden'), 'true');
    assert.equal(messageRoot.getAttribute('role'), null);
    assert.equal(messageRoot.getAttribute('aria-live'), null);
  }
  await act(async () => root.render(null));
  stage('field-message:complete');

  const { SelectTileSamples, tileRequests } = await import('./consumer.ts');
  await act(async () => root.render(createElement(SelectTileSamples, { value: 'slides' })));
  let tiles = document.querySelector('.eg-select-tile');
  assert.equal(tiles.getAttribute('role'), 'radiogroup');
  await act(async () => tiles.querySelector('button').click());
  assert.deepEqual(tileRequests.splice(0), ['camera']);
  assert.equal(tiles.querySelectorAll('button')[1].getAttribute('aria-checked'), 'true', 'Controlled owner remains authoritative');
  await act(async () => root.render(createElement(SelectTileSamples, { value: 'camera' })));
  assert.equal(tileRequests.length, 0, 'Acknowledgement emits no callback');
  assert.equal(document.querySelector('.eg-tile').getAttribute('data-state'), 'live');
  // Remount when changing cardinality; switching type during a mount is unsupported.
  await act(async () => root.render(null));
  await act(async () => root.render(createElement(SelectTileSamples, { multiple: true })));
  tiles = document.querySelector('.eg-select-tile');
  await act(async () => tiles.querySelector('button').click());
  assert.deepEqual(tileRequests.splice(0), [['slides', 'camera']]);
  assert.equal(tiles.querySelector('input'), null);
  const image = tiles.querySelector('img');
  await act(async () => image.dispatchEvent(new window.Event('error')));
  assert.equal(tiles.querySelector('img'), null);
  assert.equal(tiles.querySelector('.eg-tile [aria-hidden="true"]').textContent, 'Camera');
  await act(async () => root.render(null));
  stage('mount:start');
  await act(async () => root.render(createElement(App)));
  stage('mount:complete');
  ${assertBadgeDOM.toString()}
  assertBadgeDOM(document);
  assert.ok(hiddenNoteRef.current instanceof HTMLElement, 'The public ref must expose an HTMLElement');
  assert.equal(hiddenNoteRef.current?.tagName, 'SPAN');
  assert.ok(slottedHeadingRef.current instanceof HTMLElement);
  assert.equal(slottedHeadingRef.current?.tagName, 'H2', 'The slotted ref must expose the h2 host');
  const buttons = [...document.querySelectorAll('button:not(.eg-checkbox)')];
  // 26 on main + 3 Chip buttons (default, controlled, disabled) = 29.
  assert.equal(buttons.length, 29, 'Existing harness controls plus three Button hosts, three Select triggers, three Toggle controls, three Chip controls and thirteen native IconButton hosts');
  assert.ok(buttonRef.current === document.getElementById('button-native'), 'Native Button ref reaches the button on both React majors');
  assert.ok(buttonLinkRef.current === document.getElementById('button-link'), 'Slotted Button ref reaches the anchor on both React majors');
  const toggle = document.getElementById('toggle-default');
  assert.ok(toggleRef.current === toggle, 'Toggle ref targets the actual button on this React major');
  assert.equal(toggle.tagName, 'BUTTON');
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  await act(async () => toggle.click());
  assert.equal(toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(toggle.getAttribute('data-state'), 'on');
  const controlledToggle = document.getElementById('toggle-controlled');
  await act(async () => controlledToggle.click());
  assert.equal(controlledToggle.getAttribute('aria-pressed'), 'true', 'Controlled state needs incoming updates');
  const disabledToggle = document.getElementById('toggle-disabled');
  await act(async () => disabledToggle.click());
  assert.equal(disabledToggle.getAttribute('aria-pressed'), 'true');
  assert.ok(disabledToggle.disabled);
  assert.equal(disabledToggle.textContent, 'Pin layer');
  const chip = document.getElementById('chip-default');
  assert.equal(chip.getAttribute('aria-pressed'), 'false');
  await act(async () => chip.click());
  assert.equal(chip.getAttribute('aria-pressed'), 'true');
  assert.equal(chip.getAttribute('data-state'), 'on');
  await act(async () => chip.click());
  assert.equal(chip.getAttribute('data-state'), 'off');
  assert.deepEqual(chipChanges, [true, false], 'Chip reports each next boolean');
  const controlledChip = document.getElementById('chip-controlled');
  await act(async () => controlledChip.click());
  assert.equal(controlledChip.getAttribute('aria-pressed'), 'true', 'Controlled Chip keeps its pressed prop');
  const disabledChip = document.getElementById('chip-disabled');
  await act(async () => disabledChip.click());
  assert.equal(disabledChip.getAttribute('aria-pressed'), 'true');
  assert.ok(disabledChip.disabled);
  assert.ok(chipRecipe.split(' ').includes('eg-chip'), 'Public chipVariants resolves the stable root marker');
  assert.equal(chipRecipe.includes('aria-[current'), false, 'The toggle recipe carries no current-state utility');
  const currentChipNode = document.getElementById('chip-current');
  assert.equal(currentChipNode.getAttribute('aria-current'), 'true');
  assert.ok(currentChipNode.classList.contains('forced-colors:aria-[current=true]:outline-[color:Highlight]'));
  assert.equal(document.getElementById('chip-link').hasAttribute('aria-current'), false);
  buttons[0].focus();
  assert.ok(document.activeElement === buttons[0], 'First intrinsic button must receive focus');
  buttons[1].focus();
  assert.ok(document.activeElement === buttons[1], 'Last intrinsic button must receive focus');
  stage('icon-button:activation:start');
  const iconAction = document.getElementById('icon-button-ghost-md');
  const iconLink = document.getElementById('icon-button-link');
  assert.ok(iconButtonRef.current === iconAction, 'IconButton native ref must reach the button on each React major');
  assert.ok(iconButtonLinkRef.current === iconLink, 'IconButton asChild ref must reach the anchor');
  iconAction.focus();
  assert.ok(document.activeElement === iconAction, 'Native icon action accepts focus');
  await act(async () => { iconAction.click(); iconLink.click(); document.getElementById('icon-button-disabled').click(); });
  assert.deepEqual(iconButtonCalls, ['button', 'child', 'root']);
  const disabledIconLink = document.getElementById('icon-button-disabled-link');
  assert.equal(disabledIconLink.tabIndex, -1);
  assert.equal(disabledIconLink.getAttribute('aria-disabled'), 'true');
  const disabledClick = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => disabledIconLink.dispatchEvent(disabledClick));
  assert.equal(disabledClick.defaultPrevented, true, 'Disabled anchor blocks navigation');
  assert.deepEqual(iconButtonCalls, ['button', 'child', 'root'], 'Neither disabled root nor child may activate');
  stage('icon-button:activation:complete');
  stage('checkbox:interaction:start');
  const checkbox = document.getElementById('checkbox-default');
  assert.ok(checkboxRef.current === checkbox, 'Checkbox ref must target the button on both React majors');
  assert.equal(checkbox.tagName, 'BUTTON');
  assert.equal(checkbox.getAttribute('aria-checked'), 'false');
  await act(async () => checkbox.click());
  assert.equal(checkbox.getAttribute('aria-checked'), 'true');
  assert.equal(checkbox.querySelector('span').getAttribute('data-state'), 'checked');
  assert.equal(document.getElementById('checkbox-mixed').getAttribute('aria-checked'), 'mixed');
  const disabledCheckbox = document.getElementById('checkbox-disabled');
  await act(async () => disabledCheckbox.click());
  assert.equal(disabledCheckbox.getAttribute('aria-checked'), 'true');
  assert.equal(disabledCheckbox.disabled, true);
  const form = document.getElementById('checkbox-form');
  const field = document.getElementById('checkbox-form-control');
  assert.equal(form.querySelector('input').required, true);
  assert.equal(new dom.window.FormData(form).get('notify'), null);
  await act(async () => form.querySelector('label').click());
  assert.equal(field.getAttribute('aria-checked'), 'true');
  assert.equal(new dom.window.FormData(form).get('notify'), 'yes');
  assert.ok(field.classList.contains('ms-2') && !field.classList.contains('ms-1'));
  await act(async () => form.reset());
  assert.equal(field.getAttribute('aria-checked'), 'false');
  stage('checkbox:interaction:complete');
  stage('gauge:rerender:start');
  const measurement = () => document.querySelector('section[aria-label="Measurements"] > .eg-gauge');
  assert.equal(measurement().getAttribute('aria-valuenow'), '42.5');
  await act(async () => root.render(createElement(App, { gaugeValue: 101 })));
  assert.equal(measurement().getAttribute('aria-valuenow'), '100');
  assert.equal(measurement().style.getPropertyValue('--eg-gauge-value'), '100');
  await act(async () => root.render(createElement(App, { gaugeValue: NaN })));
  assert.equal(measurement().hasAttribute('role'), false);
  assert.ok(measurement().querySelector('[aria-valuenow], .eg-gauge-arc') === null, 'Unavailable gauge must drop meter parts');
  assert.ok(measurement().textContent.includes('Data unavailable'));
  await act(async () => root.render(createElement(App, { gaugeValue: 0 })));
  assert.equal(measurement().getAttribute('aria-valuenow'), '0');
  assert.equal(measurement().textContent.includes('Data unavailable'), false);
  assert.ok(measurement().querySelector('[aria-live], button, a, input, [tabindex]') === null, 'Recovered gauge must stay passive');
  assert.equal(measurement().hasAttribute('aria-live'), false);
  stage('gauge:rerender:complete');
  stage('aspect:rerender:start');
  const mediaSquare = () => document.querySelector('#media-square');
  const mediaWide = () => document.querySelector('#media-wide');
  assert.ok(mediaSquare() && mediaWide(), 'CSR must mount AspectRatio samples');
  assert.ok(aspectWideRef.current === mediaWide(), 'Ref must target the inner generic div');
  assert.equal(mediaWide().style.getPropertyValue('position'), 'absolute');
  assert.equal(mediaWide().parentElement.style.getPropertyValue('padding-bottom'), '56.25%');
  assert.equal(mediaWide().getAttribute('id'), 'media-wide');
  assert.ok(mediaWide().classList.contains('eg-aspect-ratio'), 'CSR must keep the stable marker');
  assert.ok(mediaWide().classList.contains('min-w-0'), 'CSR must keep the CVA base guard');
  assert.equal(mediaSquare().textContent, 'Square content');
  assert.equal(mediaWide().querySelector('img')?.getAttribute('alt'), 'Wide media');
  const originalRoot = mediaWide();
  const originalChild = mediaWide().querySelector('img');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, wideRatio: 4 })));
  assert.ok(mediaWide() === originalRoot, 'Ratio updates must preserve the same root element');
  assert.ok(mediaWide().querySelector('img') === originalChild, 'Ratio updates must preserve descendant identity');
  assert.equal(mediaWide().parentElement.style.getPropertyValue('padding-bottom'), '25%');
  assert.ok(aspectWideRef.current === mediaWide(), 'Rerender must preserve the inner ref target');
  assert.equal(mediaWide().querySelector('img')?.getAttribute('alt'), 'Wide media', 'Rerender must preserve children');
  assert.equal(mediaWide().getAttribute('id'), 'media-wide');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, wideRatio: -1 })));
  assert.equal(mediaWide().parentElement.style.getPropertyValue('padding-bottom'), '100%', 'Invalid ratio must fall back to a square');
  assert.ok(aspectWideRef.current === mediaWide(), 'Invalid ratio rerender must preserve the inner ref target');
  assert.ok(aspectWideRef.current === mediaWide(), 'Invalid-ratio rerender must preserve the inner ref target');
  stage('aspect:rerender:complete');
  stage('divider:rerender:start');
  const separations = document.querySelector('section[aria-label="Separations"]');
  assert.ok(separations, 'Divider samples must render inside the consumer app');
  assert.equal(separations.children.length, 3, 'Each Divider usage must render exactly one element');
  const decorativeRule = separations.children[0];
  const semanticRule = separations.children[1];
  const rerenderRule = separations.children[2];
  assert.equal(decorativeRule.tagName, 'SPAN', 'Divider must own one empty span host');
  assert.equal(decorativeRule.textContent, '');
  assert.equal(decorativeRule.childElementCount, 0, 'Divider must render a fixed empty span');
  assert.ok(decorativeRule.className.includes('eg-divider'), 'Divider must keep its stable marker');
  assert.equal(decorativeRule.getAttribute('data-orientation'), 'horizontal');
  assert.equal(decorativeRule.getAttribute('role'), 'none', 'Decorative default must be Radix role none');
  assert.equal(decorativeRule.hasAttribute('aria-orientation'), false);
  assert.equal(decorativeRule.hasAttribute('aria-hidden'), false);
  assert.equal(decorativeRule.hasAttribute('data-state'), false);
  assert.equal(decorativeRule.getAttribute('tabindex'), null);
  assert.equal(decorativeRule.tabIndex, -1, 'A passive rule must never become a Tab stop');
  assert.equal(semanticRule.getAttribute('role'), 'separator');
  assert.equal(semanticRule.getAttribute('aria-orientation'), 'vertical');
  assert.equal(semanticRule.getAttribute('data-orientation'), 'vertical');
  assert.equal(semanticRule.textContent, '');
  assert.equal(semanticRule.tabIndex, -1);
  assert.ok(semanticRule.className.includes('consumer-rule'), 'Native className must survive');
  const rerenderRecipe = rerenderRule.className;
  assert.equal(rerenderRule.getAttribute('role'), 'none');
  assert.equal(rerenderRule.getAttribute('data-orientation'), 'horizontal');
  await act(async () => root.render(createElement(App, { dividerSemantic: true })));
  assert.ok(separations.children[2] === rerenderRule, 'Rerender must preserve the divider host');
  assert.equal(rerenderRule.getAttribute('role'), 'separator', 'Semantic rerender must delegate to Radix');
  assert.equal(rerenderRule.getAttribute('aria-orientation'), 'vertical');
  assert.equal(rerenderRule.getAttribute('data-orientation'), 'vertical');
  assert.equal(rerenderRule.className, rerenderRecipe, 'Orientation semantics must never mirror into classes');
  await act(async () => root.render(createElement(App)));
  assert.ok(separations.children[2] === rerenderRule, 'Restoring defaults must preserve the divider host');
  assert.equal(rerenderRule.getAttribute('role'), 'none');
  assert.equal(rerenderRule.hasAttribute('aria-orientation'), false);
  assert.equal(rerenderRule.getAttribute('data-orientation'), 'horizontal');
  assert.equal(rerenderRule.className, rerenderRecipe);
  for (const rule of separations.querySelectorAll('.eg-divider')) {
    assert.equal(rule.getAttribute('tabindex'), null);
    assert.equal(rule.tabIndex, -1, 'No divider may add a Tab stop');
  }
  stage('divider:rerender:complete');
  const skeletons = document.querySelectorAll('.eg-skeleton');
  assert.equal(skeletons.length, 14, 'Consumer Skeletons must mount behind the intrinsic controls');
  for (const shape of skeletons) {
    assert.equal(shape.getAttribute('aria-hidden'), 'true');
    assert.equal(shape.textContent, '');
    assert.ok(shape.querySelector('button, a, input, [tabindex]') === null);
  }
  // Class-string comparison only: never pass DOM nodes to deep equality.
  const csrPulseDefault = document.getElementById('pulse-default');
  const csrPulseStatic = document.getElementById('pulse-static');
  assert.ok(csrPulseDefault && csrPulseStatic, 'Missing CSR pulse samples');
  assert.ok(
    csrPulseDefault.className.includes('animate-pulse') && csrPulseDefault.className.includes('motion-reduce:animate-none'),
    'The CSR default Skeleton must pulse'
  );
  assert.ok(!csrPulseStatic.className.includes('animate-pulse'), 'The CSR pulse:false Skeleton must stay static');
  stage('spinner:rerender:start');
  const busyHost = () => document.getElementById('busy-save');
  assert.equal(document.querySelectorAll('section[aria-label="Activity indicators"] .eg-spinner').length, 6, 'Standalone consumer Spinners must mount; Button owns another decorative Spinner');
  assert.equal(busyHost().querySelectorAll('.eg-spinner').length, 1);
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, spinnerLoading: false })));
  assert.equal(busyHost().getAttribute('aria-busy'), 'false');
  assert.ok(busyHost().querySelector('.eg-spinner') === null, 'The decorative Spinner must unmount with loading');
  assert.equal(busyHost().textContent, 'Saving draft');
  assert.equal(document.getElementById('spinner-status').getAttribute('role'), 'status', 'Status Spinner persists');
  stage('spinner:rerender:complete');
  stage('status-dot:rerender:start');
  const liveDot = () => document.getElementById('dot-live');
  assert.equal(document.querySelectorAll('.eg-status-dot').length, 9, 'Consumer StatusDots must mount');
  assert.ok(liveDot().className.includes('motion-safe:animate-'), 'The CSR live dot must pulse by default');
  const liveNode = liveDot();
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, statusDotPulse: false })));
  assert.ok(liveDot() === liveNode, 'Toggling pulse must keep the same dot node');
  assert.ok(!liveDot().className.includes('animate'), 'pulse:false must stop the CSR live dot');
  assert.equal(liveDot().getAttribute('aria-hidden'), 'true');
  assert.equal(liveDot().getAttribute('data-state'), 'live');
  stage('status-dot:rerender:complete');
  stage('kbd:passive:start');
  const csrKeys = document.querySelectorAll('#kbd-hint kbd.eg-kbd');
  assert.equal(csrKeys.length, 4, 'Consumer Kbds must mount');
  for (const key of csrKeys) {
    assert.equal(key.tabIndex, -1, 'A passive key must never become a Tab stop');
    assert.equal(key.getAttribute('role'), null);
  }
  assert.equal(document.getElementById('kbd-command').children[0].getAttribute('aria-hidden'), 'true');
  stage('kbd:passive:complete');
  stage('slider:keyboard:start');
  const sliderRoot = document.getElementById('packed-slider');
  const sliderThumb = sliderRoot.querySelector('[role="slider"]');
  assert.equal(sliderThumb.getAttribute('aria-label'), 'Volume');
  assert.equal(sliderThumb.getAttribute('aria-describedby'), 'slider-hint');
  assert.equal(sliderRoot.hasAttribute('aria-describedby'), false);
  assert.equal(sliderThumb.getAttribute('aria-valuenow'), '40');
  assert.equal(sliderThumb.getAttribute('aria-valuetext'), '40 percent');
  assert.equal(sliderThumb.tabIndex, 0);
  assert.ok(sliderRoot.classList.contains('eg-slider') && sliderRoot.classList.contains('w-64'));
  assert.ok(!sliderRoot.classList.contains('w-full') && !sliderRoot.classList.contains('w-48'));
  await act(async () => {
    sliderThumb.focus();
    sliderThumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  });
  assert.ok(document.activeElement === sliderThumb, 'Radix keeps focus on the thumb');
  assert.equal(sliderThumb.getAttribute('aria-valuenow'), '41');
  assert.equal(sliderThumb.getAttribute('aria-valuetext'), '41 percent');
  assert.deepEqual(sliderEvents, [41], 'The callback is scalar on both React majors');
  assert.deepEqual(sliderCommits, [41]);
  assert.equal(new dom.window.FormData(document.getElementById('slider-form')).get('volume'), '41');
  const fixedSlider = document.querySelector('#packed-controlled-slider [role="slider"]');
  assert.equal(fixedSlider.getAttribute('aria-valuenow'), '100', 'Controlled values clamp without incoming callbacks');
  const disabledSlider = document.querySelector('#packed-disabled-slider [role="slider"]');
  assert.equal(disabledSlider.hasAttribute('tabindex'), false);
  assert.equal(disabledSlider.hasAttribute('data-disabled'), true);
  await act(async () => disabledSlider.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })));
  assert.equal(disabledSlider.getAttribute('aria-valuenow'), '25');
  assert.deepEqual(sliderEvents, [41], 'Disabled interaction must not emit');
  stage('slider:keyboard:complete');
  stage('progress:rerender:start');
  const upload = () => document.getElementById('progress-upload');
  assert.equal(document.querySelectorAll('.eg-progress').length, 8, 'Consumer ProgressBars must mount');
  assert.equal(upload().tabIndex, -1, 'A passive progressbar must never become a Tab stop');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, progressValue: 100 })));
  assert.equal(upload().getAttribute('aria-valuenow'), '100');
  assert.equal(upload().getAttribute('data-state'), 'complete');
  assert.equal(upload().firstElementChild.getAttribute('data-state'), 'complete', 'Radix mirrors state on the fill');
  assert.equal(upload().firstElementChild.style.getPropertyValue('--eg-progress-value'), '1');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, progressValue: NaN })));
  assert.equal(upload().getAttribute('data-state'), 'indeterminate', 'Non-finite values are indeterminate');
  assert.equal(upload().hasAttribute('aria-valuenow'), false);
  assert.equal(upload().hasAttribute('aria-valuetext'), false);
  assert.equal(upload().firstElementChild.style.getPropertyValue('--eg-progress-value'), '0', 'Indeterminate fill stays empty');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, progressValue: -5 })));
  assert.equal(upload().getAttribute('aria-valuenow'), '0', 'Negative values clamp to 0');
  assert.equal(upload().getAttribute('data-state'), 'loading');
  stage('progress:rerender:complete');
  stage('textarea:native:start');
  const notesNode = document.getElementById('textarea-notes');
  assert.ok(textareaRef.current === notesNode, 'Textarea must forward its HTMLTextAreaElement ref');
  notesNode.focus();
  assert.ok(document.activeElement === notesNode, 'Textarea must be focusable');
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set;
  await act(async () => {
    setValue.call(notesNode, 'Draft\\nSecond line');
    notesNode.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.deepEqual(textareaChanges, ['Draft\\nSecond line'], 'Native onChange must report the multi-line value');
  assert.equal(document.getElementById('textarea-disabled').disabled, true, 'Disabled Textarea leaves the Tab order');
  const readOnlyNode = document.getElementById('textarea-readonly');
  readOnlyNode.focus();
  assert.ok(document.activeElement === readOnlyNode, 'Read-only Textarea stays focusable');
  stage('textarea:native:complete');
  stage('input:controlled:start');
  const titleControl = () => document.getElementById('input-title');
  assert.ok(inputRef.current instanceof dom.window.HTMLInputElement, 'The forwarded ref must expose an HTMLInputElement');
  assert.ok(inputRef.current === titleControl(), 'The ref must target the native input, not the root');
  assert.equal(titleControl().value, 'Launch notes');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, inputValue: 'Release notes' })));
  assert.ok(inputRef.current === titleControl(), 'Controlled updates must preserve the same input');
  assert.equal(titleControl().value, 'Release notes', 'Controlled value must follow the consumer');
  titleControl().focus();
  assert.ok(document.activeElement === titleControl(), 'The text control must be focusable');
  const disabledControl = document.getElementById('input-disabled');
  disabledControl.focus();
  assert.ok(document.activeElement !== disabledControl, 'A disabled Input must not take focus');
  const readOnlyControl = document.getElementById('input-readonly');
  readOnlyControl.focus();
  assert.ok(document.activeElement === readOnlyControl, 'A read-only Input stays focusable');
  assert.equal(inputChanges.length, 0, 'Rerendering a controlled value emits no change events');
  stage('input:controlled:complete');
  const homeLink = document.getElementById('logo-home');
  homeLink.focus();
  assert.ok(document.activeElement === homeLink, 'The linked Logo must be a native tab stop');
  assert.equal(document.querySelectorAll('[role="img"].eg-logo').length, 5, 'Unlinked Logos remain named images');
  stage('layout:rerender:start');
  const layoutStack = () => document.querySelector('.eg-stack[aria-label="Token sections"]');
  const layoutCluster = () => document.querySelector('.eg-cluster[aria-label="Token actions"]');
  assert.ok(layoutStack() && layoutCluster(), 'CSR must mount layout samples');
  const layoutRootId = layoutStack().id || 'unnamed-stack-root';
  const layoutFirstId = layoutStack().querySelector('#stack-first')?.id;
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, stackGap: 8 })));
  assert.ok(layoutStack().querySelector('#stack-first')?.id === layoutFirstId, 'Gap updates must preserve the same root and children');
  assert.ok(layoutStack().className.includes(layoutRootId === 'unnamed-stack-root' ? 'eg-stack' : layoutRootId), 'Stack root identity must persist');
  assert.ok(layoutStack().classList.contains('gap-8'), 'Gap updates must resolve the new token class');
  assert.ok(!layoutStack().classList.contains('gap-4'), 'twMerge must drop the replaced gap utility');
  assert.ok(layoutCluster().classList.contains('flex-wrap'), 'Cluster keeps wrapping behavior across renders');
  stage('layout:rerender:complete');
  stage('typography:rerender:start');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, headingLevel: 3 })));
  const rerankedHero = document.getElementById('title-hero');
  assert.equal(rerankedHero.tagName, 'H3', 'Level updates must swap the native heading element');
  assert.ok(rerankedHero.classList.contains('text-title-hero'), 'Level updates must not resize the recipe');
  assert.equal(rerankedHero.textContent, 'Build in public');
  stage('typography:rerender:complete');
  stage('icon:rerender:start');
  const glyphRoot = () => document.getElementById('icon-decorative');
  const glyphBefore = glyphRoot();
  assert.ok(glyphBefore, 'CSR must mount the decorative Icon');
  await act(async () => root.render(createElement(App, { iconName: 'minus' })));
  assert.ok(glyphRoot() === glyphBefore, 'Glyph changes must keep the same svg root');
  assert.equal(glyphRoot().querySelectorAll('path').length, 1, 'minus must replace the plus paths');
  assert.equal(glyphRoot().querySelector('path')?.getAttribute('d'), 'M5 12h14');
  for (const [name, firstPath] of [['download', 'M12 15V3'], ['external-link', 'M15 3h6v6']]) {
    await act(async () => root.render(createElement(App, { iconName: name })));
    assert.ok(glyphRoot() === glyphBefore, 'New glyph changes must keep the same svg root');
    assert.equal(glyphRoot().querySelectorAll('path').length, 3);
    assert.equal(glyphRoot().querySelector('path')?.getAttribute('d'), firstPath);
  }
  await act(async () => root.render(createElement(App, { iconName: 'palette' })));
  assert.equal(glyphRoot(), glyphBefore, 'Palette must keep the same svg root');
  assert.ok(glyphBefore.classList.contains('fill-none'));
  assert.equal(glyphBefore.getAttribute('fill'), null);
  assert.equal(glyphBefore.querySelectorAll('circle').length, 4);
  assert.equal(glyphBefore.querySelectorAll('circle[fill="currentColor"]').length, 4);
  for (const [name, paths] of [
    ['arrow-left', ['M19 12h-14', 'm12 5-7 7 7 7']],
    ['arrow-right', ['M5 12h14', 'm12 5 7 7-7 7']],
    ['arrow-left', ['M19 12h-14', 'm12 5-7 7 7 7']]
  ]) {
    await act(async () => root.render(createElement(App, { iconName: name })));
    assert.ok(glyphRoot() === glyphBefore, 'Arrow changes must keep the same svg root');
    assert.deepEqual([...glyphRoot().querySelectorAll('path')].map((path) => path.getAttribute('d')), paths);
  }
  assert.equal(glyphRoot().getAttribute('tabindex'), null, 'Default Icons never enter the tab order');
  stage('icon:rerender:complete');
  stage('select:interaction:start');
  const selectTrigger = document.getElementById('select-default');
  assert.ok(selectRef.current === selectTrigger, 'Select forwards the HTMLButtonElement ref');
  assert.equal(selectTrigger.textContent, 'Public');
  assert.equal(new dom.window.FormData(document.getElementById('visibility-form')).get('visibility'), 'public');
  assert.equal(new dom.window.FormData(document.getElementById('visibility-form')).has('disabled-visibility'), false);
  assert.equal(document.getElementById('select-disabled').disabled, true);
  assert.ok(selectTrigger.classList.contains('mb-3') && !selectTrigger.classList.contains('mb-1'));
  const key = async (target, key) => {
    await act(async () => {
      target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  };
  selectTrigger.focus();
  await key(selectTrigger, 'Enter');
  const listbox = document.querySelector('[role="listbox"]');
  assert.ok(listbox?.classList.contains('eg-select-content'), 'Select opens its portalled listbox');
  assert.ok(!document.getElementById('app').contains(listbox), 'Popup must be outside the application root');
  const archivedOption = document.querySelector('[role="option"][aria-disabled="true"]');
  assert.equal(archivedOption.textContent, 'Archived');
  await key(document.activeElement, 'End');
  assert.equal(document.activeElement.textContent, 'Private', 'End skips the disabled final option');
  await key(document.activeElement, 'Enter');
  assert.ok(!document.querySelector('[role="listbox"]'), 'Selection closes the popup');
  assert.ok(document.activeElement === selectTrigger, 'Selection restores trigger focus');
  assert.equal(selectTrigger.textContent, 'Private');
  assert.equal(new dom.window.FormData(document.getElementById('visibility-form')).get('visibility'), 'private');
  await key(selectTrigger, 'Enter');
  assert.ok(document.querySelector('[role="option"][data-state="checked"] svg[aria-hidden="true"]'), 'Selection has a non-color check');
  await key(document.activeElement, 'Escape');
  assert.ok(!document.querySelector('[role="listbox"]'));
  assert.equal(selectTrigger.textContent, 'Private');
  stage('select:interaction:complete');
  stage('surface:refs:start');
  const surfaceCard = () => document.querySelector('.eg-surface[aria-label="Material card"]');
  assert.equal(surfaceDivRef.current?.tagName, 'DIV', 'The default Surface ref must expose the div');
  assert.ok(surfaceDivRef.current === surfaceCard(), 'The default ref must target the rendered card');
  assert.equal(surfaceSectionRef.current?.tagName, 'SECTION', 'The slotted ref must expose the section host');
  assert.ok(surfaceArticleRef.current === surfaceArticleChildRef.current, 'Surface and child refs must compose on the article');
  assert.equal(surfaceArticleRef.current?.tagName, 'ARTICLE');
  await act(async () => root.render(createElement(App, { gaugeValue: 42.5, stackGap: 8, surfaceElevation: 3 })));
  assert.ok(surfaceDivRef.current === surfaceCard(), 'Elevation updates must preserve the same Surface root');
  assert.ok(surfaceCard().classList.contains('shadow-[var(--shadow-edge-strong),var(--shadow-elev-3)]'), 'Elevation 3 must resolve its recipe');
  assert.ok(surfaceCard().classList.contains('border-border-hairline-strong'), 'Elevation 3 must use the strong hairline');
  assert.ok(!surfaceCard().classList.contains('shadow-[var(--shadow-edge),var(--shadow-elev-1)]'), 'The replaced elevation recipe must be gone');
  stage('surface:refs:complete');
  stage('link:refs:start');
  assert.ok(linkNativeRef.current === document.getElementById('link-native'), 'Native Link ref targets the anchor');
  assert.ok(linkSlotRef.current === document.getElementById('link-router'), 'Slotted Link ref targets the child anchor');
  assert.ok(linkChildRef.current === linkSlotRef.current, 'Link and child refs compose on the same anchor');
  await act(async () => root.render(createElement(App, { linkExternal: false })));
  assert.equal(document.getElementById('link-external').hasAttribute('target'), false);
  assert.ok(document.getElementById('link-external').querySelector('span') === null);
  assert.equal(document.getElementById('link-router').getAttribute('target'), '_self');
  assert.equal(document.getElementById('link-router').getAttribute('rel'), 'help');
  assert.ok(document.getElementById('link-router').querySelector('span') === null);
  stage('link:refs:complete');
  const avatar = document.getElementById('avatar-paused');
  assert.equal(avatar.getAttribute('data-state'), 'paused');
  assert.equal(avatar.querySelector('.eg-avatar__badge'), null, 'CSR must not render the removed badge');
  const csrIndicator = document.getElementById('avatar-indicator');
  assert.ok(csrIndicator, 'CSR must render the Indicator-wrapped Avatar');
  assert.ok(csrIndicator.parentElement.classList.contains('eg-indicator'));
  assert.ok(csrIndicator.parentElement.querySelector(':scope > span[aria-hidden="true"] .eg-icon'));
  assert.ok(avatar.classList.contains('ms-2') && !avatar.classList.contains('ms-1'));
  const preloads = [];
  const BrowserImage = window.Image;
  window.Image = function () {
    const image = document.createElement('img');
    preloads.push(image);
    return image;
  };
  try {
    await act(async () => root.render(createElement(Avatar, { label: 'Loaded identity', src: 'portrait.png' })));
    const identity = document.querySelector('.eg-avatar');
    assert.ok(identity.querySelector('svg'), 'Radix fallback must show while loading');
    const image = preloads.at(-1);
    Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: 100 } });
    await act(async () => image.dispatchEvent(new window.Event('load')));
    assert.equal(identity.querySelector('img').getAttribute('alt'), '');
    assert.equal(identity.querySelector('img').getAttribute('src'), 'portrait.png');
    assert.equal(identity.querySelector('svg') === null, true);
    assert.equal(identity.getAttribute('aria-label'), 'Loaded identity');
    await act(async () => root.render(createElement(Avatar, { label: 'Paused identity', src: 'broken.png', paused: true })));
    await act(async () => preloads.at(-1).dispatchEvent(new window.Event('error')));
    assert.ok(identity.querySelector('svg'), 'Radix fallback must recover after a changed src fails');
    assert.equal(identity.getAttribute('data-state'), 'paused');
    await act(async () => root.render(createElement(Avatar)));
    assert.equal(identity.getAttribute('aria-hidden'), 'true');
    assert.equal(identity.getAttribute('role'), null);
    assert.equal(identity.getAttribute('aria-label'), null);
    assert.equal(identity.getAttribute('data-state'), 'active');
    assert.equal(identity.getAttribute('tabindex'), null);
    const { AppIconSamples } = await import('./consumer.ts');
    const firstAppPreload = preloads.length;
    await act(async () => root.render(createElement(AppIconSamples, { src: 'broken.png' })));
    const appIcon = document.getElementById('app-icon-md');
    assert.equal(appIcon.textContent, 'AB');
    assert.equal(appIcon.querySelector('img'), null);
    assert.equal(preloads.length - firstAppPreload, 3);
    await act(async () => { for (const image of preloads.slice(firstAppPreload)) image.dispatchEvent(new window.Event('error')); });
    assert.equal(appIcon.textContent, 'AB');
    const secondAppPreload = preloads.length;
    await act(async () => root.render(createElement(AppIconSamples, { src: 'working.png' })));
    assert.equal(preloads.length - secondAppPreload, 3);
    await act(async () => {
      for (const image of preloads.slice(secondAppPreload)) {
        Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: 100 } });
        image.dispatchEvent(new window.Event('load'));
      }
    });
    assert.equal(appIcon.querySelector('img').getAttribute('alt'), '');
    assert.equal(appIcon.querySelector('img').getAttribute('src'), 'working.png');
    assert.ok(appIcon.querySelector('img').classList.contains('object-contain'));
    assert.equal(appIcon.textContent, '');
    await act(async () => root.render(createElement(AppIconSamples)));
    assert.equal(appIcon.textContent, 'AB');
    assert.equal(appIcon.querySelector('img'), null);
    assert.equal(appIcon.getAttribute('aria-label'), 'Application');
  } finally {
    window.Image = BrowserImage;
  }
  console.log(JSON.stringify({ csr: ['intrinsic consumer focus harness', 'Gauge rerender, passivity and non-finite recovery'] }));
  const slotRef = createRef();
  const childRef = createRef();
  const calls = [];
  await act(async () => root.render(createElement(Slot, {
    ref: slotRef, onClick: () => calls.push('slot'), 'aria-label': 'Composed documentation'
  }, createElement('span', { 'aria-hidden': true }, '→'),
  createElement(Slottable, null, createElement('a', {
    ref: childRef, href: '#composition', onClick: (event) => { event.preventDefault(); calls.push('child'); }
  }, 'Documentation')))));
  const target = document.querySelector('a');
  assert.equal(document.getElementById('app').children.length, 1);
  assert.equal(target.textContent, '→Documentation');
  assert.equal(target.getAttribute('aria-label'), 'Composed documentation');
  assert.equal(target.hasAttribute('class'), false);
  assert.ok(slotRef.current === target, 'Slot ref must target the slotted anchor');
  assert.ok(childRef.current === target, 'Child ref must target the slotted anchor');
  assert.ok(selectRef.current === null, 'Select cleans its trigger ref up on unmount');
  await act(async () => target.click());
  assert.deepEqual(calls, ['child', 'slot']);
  await act(async () => root.render(null));
  assert.ok(slotRef.current === null, 'Slot ref must be cleaned up on unmount');
  assert.ok(childRef.current === null, 'Child ref must be cleaned up on unmount');
  assert.ok(linkNativeRef.current === null && linkSlotRef.current === null && linkChildRef.current === null, 'All Link refs clean up when App unmounts');
  const nativeLinkRef = createRef();
  const slottedLinkRef = createRef();
  const linkEvents = [];
  await act(async () => root.render(createElement(Link, { href: '#native', ref: nativeLinkRef,
    onClick: (event) => { event.preventDefault(); linkEvents.push('native'); } }, 'Native docs')));
  const nativeLink = document.querySelector('a');
  assert.ok(nativeLinkRef.current === nativeLink);
  nativeLink.focus();
  assert.ok(document.activeElement === nativeLink, 'Native Link can receive focus');
  await act(async () => nativeLink.click());
  assert.deepEqual(linkEvents, ['native']);
  await act(async () => root.render(createElement(Link, { asChild: true, external: true, ref: slottedLinkRef,
    onClick: () => linkEvents.push('parent'), children: createElement('a', {
      href: '#router', target: '_self', rel: 'help', onClick: (event) => { event.preventDefault(); linkEvents.push('child'); }
    }, 'Router docs') })));
  const routerLink = document.querySelector('a');
  assert.ok(slottedLinkRef.current === routerLink);
  assert.equal(routerLink.getAttribute('target'), '_blank');
  assert.equal(routerLink.getAttribute('rel'), 'help noopener noreferrer');
  await act(async () => routerLink.click());
  assert.deepEqual(linkEvents, ['native', 'child', 'parent']);
  await act(async () => root.render(null));
  assert.ok(nativeLinkRef.current === null && slottedLinkRef.current === null, 'Native and slotted Link refs clean up');
  stage('tooltip:focus:start');
  await act(async () => root.render(createElement(TooltipSamples)));
  const tooltipTrigger = document.getElementById('tooltip-search');
  await act(async () => tooltipTrigger.focus());
  const bubble = document.querySelector('[role="tooltip"]');
  assert.ok(bubble, 'Keyboard focus must open the tooltip without a provider');
  assert.equal(bubble.textContent, 'Search the catalogue');
  assert.equal(bubble.getAttribute('data-state'), 'instant-open');
  assert.equal(tooltipTrigger.getAttribute('aria-describedby'), bubble.id, 'The trigger is described by the tooltip');
  assert.equal(tooltipTrigger.getAttribute('aria-label'), 'Search', 'The trigger keeps its own name');
  assert.ok(!document.getElementById('app').contains(bubble), 'The bubble renders in a portal');
  assert.ok(bubble.closest('[data-radix-popper-content-wrapper]').parentElement === document.body);
  assert.ok(bubble.className.startsWith('eg-tooltip '), 'The public marker leads the bubble classes');
  assert.equal(bubble.className, tooltipRecipe, 'The bubble carries the public overlay recipe');
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  assert.ok(document.querySelector('[role="tooltip"]') === null, 'Escape closes the tooltip');
  assert.ok(document.activeElement === tooltipTrigger, 'Focus stays on the trigger');
  const moduleTrigger = document.getElementById('tooltip-module');
  await act(async () => moduleTrigger.focus());
  const moduleBubble = document.querySelector('[role="tooltip"]');
  assert.equal(moduleBubble.textContent, 'egdev-publish, running');
  assert.ok(moduleBubble.className.endsWith(' text-center consumer-tooltip'), 'Consumer layout classes merge last');
  await act(async () => root.render(null));
  assert.ok(document.querySelector('[role="tooltip"]') === null, 'Unmount removes the portaled bubble');
  stage('tooltip:focus:complete');
  stage('dropzone:files:start');
  await act(async () => root.render(createElement(DropzoneSamples)));
  const fileTarget = document.getElementById('file-target');
  const fileInput = fileTarget.nextElementSibling;
  assert.equal(fileTarget.type, 'button');
  assert.equal(fileInput.hidden, true);
  let pickerClicks = 0;
  fileInput.addEventListener('click', () => { pickerClicks += 1; });
  await act(async () => fileTarget.click());
  assert.equal(pickerClicks, 1, 'Native activation opens the sibling picker');
  const rejectedByPicker = new window.File(['notes'], 'notes.txt', { type: 'text/plain' });
  const acceptedImage = new window.File(['image'], 'photo.png', { type: 'image/png' });
  const files = [rejectedByPicker, acceptedImage];
  const sendFiles = async (kind, target = fileTarget) => {
    const event = new Event(kind, { bubbles: true, cancelable: true });
    Object.defineProperty(event, kind === 'paste' ? 'clipboardData' : 'dataTransfer', { value: { types: ['Files'], files } });
    await act(async () => target.dispatchEvent(event));
    return event;
  };
  await sendFiles('dragenter');
  await sendFiles('dragenter', fileTarget.querySelector('span'));
  await sendFiles('dragleave', fileTarget.querySelector('span'));
  assert.equal(fileTarget.getAttribute('data-state'), 'over');
  assert.equal(fileTarget.textContent, 'Release media');
  assert.equal((await sendFiles('drop')).defaultPrevented, true);
  assert.equal(receivedFiles.length, 1);
  assert.ok(receivedFiles[0][0] === rejectedByPicker && receivedFiles[0][1] === acceptedImage, 'Drop does not filter by accept');
  assert.equal(fileTarget.getAttribute('data-state'), 'idle');
  await sendFiles('paste');
  assert.equal(receivedFiles.length, 1, 'Unfocused synthetic paste is ignored');
  fileTarget.focus();
  assert.ok(document.activeElement === fileTarget, 'Native button receives focus');
  assert.equal((await sendFiles('paste')).defaultPrevented, true);
  assert.equal(receivedFiles.length, 2);
  Object.defineProperty(fileInput, 'files', { configurable: true, value: files });
  for (let pick = 0; pick < 2; pick += 1) {
    await act(async () => fileInput.dispatchEvent(new Event('change', { bubbles: true })));
    assert.equal(fileInput.value, '');
  }
  assert.equal(receivedFiles.length, 4, 'Repeated picker delivery remains possible after reset');
  await act(async () => root.render(createElement(DropzoneSamples, { disabled: true })));
  assert.ok(document.getElementById('file-target') === fileTarget, 'Disabled rerender keeps button identity');
  assert.equal(fileTarget.disabled, true);
  assert.equal(fileInput.disabled, true);
  await sendFiles('dragenter');
  await sendFiles('drop');
  await sendFiles('paste');
  await act(async () => fileTarget.click());
  assert.equal(receivedFiles.length, 4, 'Disabled paths deliver no files');
  assert.equal(pickerClicks, 1, 'Disabled activation opens no picker');
  assert.equal(fileTarget.getAttribute('data-state'), 'idle');
  await act(async () => root.render(null));
  stage('dropzone:files:complete');
  stage('attachment-field:paste:start');
  {
    const realCreate = URL.createObjectURL;
    const realRevoke = URL.revokeObjectURL;
    let urlCount = 0;
    const revoked = [];
    URL.createObjectURL = () => 'blob:consumer-' + (urlCount += 1);
    URL.revokeObjectURL = (url) => { revoked.push(url); };
    try {
      await act(async () => root.render(createElement(AttachmentFieldSamples)));
      const notes = document.getElementById('attachment-notes');
      const png = new window.File(['png'], 'shot.png', { type: 'image/png' });
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(pasteEvent, 'clipboardData', { value: { files: [png], types: ['Files'], items: [] } });
      await act(async () => notes.dispatchEvent(pasteEvent));
      assert.equal(pasteEvent.defaultPrevented, true);
      assert.equal(attachmentChanges.length, 1);
      assert.ok(attachmentChanges[0][0] === png);
      const thumbnail = document.querySelector('#attachments ul img');
      assert.ok(thumbnail !== null, 'The pasted image renders a thumbnail');
      assert.equal(thumbnail.getAttribute('src'), 'blob:consumer-1');
      const removeButton = document.querySelector('#attachments ul button');
      assert.match(removeButton.textContent, /^Remove Picture 1, /);
      await act(async () => removeButton.click());
      assert.equal(document.querySelector('#attachments ul'), null, 'Removing the last item removes the list');
      assert.deepEqual(revoked, ['blob:consumer-1'], 'The object URL is revoked once');
      assert.ok(document.activeElement?.classList.contains('eg-dropzone'), 'Focus lands on the Dropzone');
      const textFile = new window.File(['x'], 'a.txt', { type: 'text/plain' });
      const rejectEvent = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(rejectEvent, 'clipboardData', { value: { files: [textFile], types: ['Files'], items: [] } });
      await act(async () => notes.dispatchEvent(rejectEvent));
      assert.equal(attachmentRejections.length, 1);
      assert.equal(attachmentRejections[0][0].reason, 'type');
      assert.ok(document.querySelector('#attachments').textContent.includes('1 not in image/png, image/*'));
      await act(async () => root.render(createElement(AttachmentFieldSamples, { disabled: true })));
      assert.equal(document.querySelector('#attachments .eg-dropzone').disabled, true);
      await act(async () => root.render(null));
    } finally {
      URL.createObjectURL = realCreate;
      URL.revokeObjectURL = realRevoke;
    }
  }
  stage('attachment-field:paste:complete');
  stage('countdown:clock:start');
  // A past deadline expires at the first client sample and notifies once per episode.
  const pastDeadline = Date.now() - 1000;
  await act(async () => root.render(createElement(CountdownSamples, { deadline: pastDeadline })));
  const countdownTimer = document.getElementById('launch-timer');
  assert.equal(countdownTimer.getAttribute('data-state'), 'expired');
  assert.deepEqual([...countdownTimer.querySelectorAll('.eg-countdown__value')].map((node) => node.textContent), ['0', '00', '00', '00']);
  assert.deepEqual([...countdownTimer.querySelectorAll('.eg-countdown__name')].map((node) => node.textContent), ['días', 'horas', 'min', 's']);
  assert.equal(countdownTimer.lastElementChild.textContent, 'Time reached');
  assert.deepEqual(countdownExpirations, [pastDeadline]);
  await act(async () => root.render(createElement(CountdownSamples, { deadline: pastDeadline })));
  await act(async () => document.dispatchEvent(new Event('visibilitychange')));
  assert.deepEqual(countdownExpirations, [pastDeadline], 'Rerenders and visibility events do not rearm');
  assert.ok(document.getElementById('launch-timer') === countdownTimer, 'Rerender keeps the timer identity');
  // A future deadline is a new episode: running digits, no notification.
  await act(async () => root.render(createElement(CountdownSamples, { deadline: Date.now() + 3 * 86_400_000 })));
  assert.equal(countdownTimer.getAttribute('data-state'), 'running');
  const digits = [...countdownTimer.querySelectorAll('.eg-countdown__value')].map((node) => node.textContent);
  assert.match(digits[0], /^[23]$/);
  for (const field of digits.slice(1)) assert.match(field, /^[0-5][0-9]$/);
  assert.ok(countdownTimer.querySelector('.eg-countdown__value').classList.contains('text-countdown-sm'));
  await act(async () => root.render(createElement(CountdownSamples, { deadline: Number.NaN })));
  assert.equal(countdownTimer.getAttribute('data-state'), 'unavailable');
  assert.equal(countdownTimer.querySelector('time'), null);
  assert.deepEqual(countdownExpirations, [pastDeadline]);
  await act(async () => root.render(null));
  const footerHost = document.createElement('div');
  const footerView = (deadline) => createElement(CountdownActionSample, { deadline });
  const validDeadline = Date.UTC(2030, 0, 2, 1, 1, 1);
  footerHost.innerHTML = renderToString(footerView(validDeadline));
  document.body.append(footerHost);
  let hydrated;
  try {
    const shell = footerHost.firstElementChild;
    const action = shell.querySelector('button');
    const date = shell.querySelector('time');
    assert.equal(shell.querySelector('[role=timer]').getAttribute('aria-live'), 'off');
    assert.ok(action && action.nextElementSibling === date, 'SSR action precedes the owned date');
    const errors = [];
    action.focus();
    await act(async () => { hydrated = hydrateRoot(footerHost, footerView(validDeadline), { onRecoverableError: (e) => errors.push(e) }); });
    assert.deepEqual(errors, []);
    assert.equal(shell.querySelector('time'), date);
    for (const deadline of [Number.NaN, validDeadline]) {
      await act(async () => hydrated.render(footerView(deadline)));
      assert.equal(document.activeElement, action, 'The action keeps focus across deadline changes');
      assert.equal(shell.querySelector('button'), action);
      assert.equal(shell.querySelector('time')?.id, Number.isNaN(deadline) ? undefined : date.id);
    }
  } finally {
    if (hydrated) await act(async () => hydrated.unmount());
    footerHost.remove();
  }
  stage('countdown:clock:complete');
  stage('module-card:start');
  await act(async () => root.render(createElement(ModuleCardSamples, { status: 'error' })));
  const moduleCard = document.getElementById('packed-module');
  const moduleAction = moduleCard.querySelector('button');
  assert.equal(moduleCard.tagName, 'ARTICLE');
  assert.equal(moduleCard.getAttribute('data-state'), 'error');
  assert.equal(moduleCard.querySelector('.eg-badge').textContent, 'Review connection');
  assert.equal(moduleCard.tabIndex, -1);
  assert.equal(moduleCard.hasAttribute('aria-live'), false);
  moduleAction.focus();
  await act(async () => moduleAction.click());
  assert.deepEqual(moduleCardClicks, ['review']);
  await act(async () => root.render(createElement(ModuleCardSamples, { status: 'stopped' })));
  assert.ok(document.getElementById('packed-module') === moduleCard);
  assert.ok(moduleCard.querySelector('button') === moduleAction);
  assert.ok(document.activeElement === moduleAction, 'Status changes keep stable child focus');
  assert.equal(moduleCard.getAttribute('data-state'), 'stopped');
  assert.equal(moduleCard.getAttribute('data-variant'), 'default');
  assert.equal(moduleCard.getAttribute('data-tone'), 'surface-1');
  assert.equal(moduleCard.querySelector('.eg-badge').textContent, 'Stopped');
  assert.equal(moduleCard.querySelector('.eg-module-card__foot'), null);
  assert.equal(moduleAction.disabled, false);
  assert.equal(moduleAction.getAttribute('data-state'), 'idle');
  await act(async () => root.render(null));
  stage('module-card:complete');
  await act(async () => root.render(createElement(SectionPanelSample)));
  const sectionPanel = assertSectionPanelSample(document, 'banded');
  const sectionPanelHeadingId = sectionPanel.getAttribute('aria-labelledby');
  await act(async () => root.render(createElement(SectionPanelSample, { variant: 'default' })));
  assert.equal(assertSectionPanelSample(document, 'default'), sectionPanel);
  assert.equal(sectionPanel.getAttribute('aria-labelledby'), sectionPanelHeadingId);
  stage('nav-list:disclosure:start');
  await act(async () => root.render(createElement(NavListSamples)));
  const navigation = document.getElementById('consumer-nav');
  const navTrigger = navigation.querySelector('button');
  assert.equal(navTrigger.tagName, 'BUTTON');
  assert.equal(navTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(navigation.querySelector('[href="#drafts"]'), null);
  navTrigger.focus();
  await act(async () => navTrigger.click());
  assert.deepEqual(navRequests, [true]);
  assert.equal(navTrigger.getAttribute('aria-expanded'), 'false', 'Controlled state waits for acknowledgement');
  await act(async () => root.render(createElement(NavListSamples, { open: true })));
  assert.equal(navTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(document.activeElement, navTrigger);
  assert.ok(document.getElementById(navTrigger.getAttribute('aria-controls')));
  assert.deepEqual(navRequests, [true], 'Incoming state does not echo requests');
  const draft = navigation.querySelector('[href="#drafts"]');
  assert.equal(draft.getAttribute('hreflang'), 'fr');
  assert.equal(draft.getAttribute('lang'), null);
  const navEvent = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => draft.dispatchEvent(navEvent));
  assert.equal(navEvent.defaultPrevented, true);
  assert.deepEqual(navNavigations, ['drafts']);
  await act(async () => root.render(createElement(NavListSamples, { open: false })));
  assert.equal(navigation.querySelector('[href="#drafts"]'), null);
  assert.ok(navTrigger.textContent.includes('Voting live'));
  assert.deepEqual(navRequests, [true]);
  await act(async () => root.render(null));
  stage('nav-list:disclosure:complete');
  stage('nav-list:action:start');
  const { NavListActionSamples, navSelections } = await import('./consumer.ts');
  await act(async () => root.render(createElement(NavListActionSamples)));
  const navActionButton = document.querySelector('#consumer-nav ul ul button');
  assert.equal(navActionButton.type, 'button');
  assert.equal(navActionButton.getAttribute('href'), null);
  assert.equal(navActionButton.textContent, 'Updates0');
  const navActionEvent = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => navActionButton.dispatchEvent(navActionEvent));
  assert.deepEqual(navSelections, [[navActionButton, navActionEvent]]);
  assert.deepEqual(navNavigations, ['drafts']);
  assert.equal(navActionButton.getAttribute('aria-current'), null);
  await act(async () => root.render(createElement(NavListActionSamples, { current: true })));
  assert.equal(navActionButton.getAttribute('aria-current'), 'true');
  assert.ok(navActionButton.classList.contains('eg-surface'));
  assert.ok(!navActionButton.classList.contains('bg-transparent'));
  await act(async () => root.render(null));
  stage('nav-list:action:complete');
  stage('carousel:start');
  await act(async () => root.render(createElement(CarouselSamples)));
  const carousel = document.querySelector('.eg-carousel');
  const carouselButtons = carousel.querySelectorAll('button');
  const activeSlide = () => carousel.querySelector('[aria-current="true"]');
  assert.equal(carouselButtons[0].disabled, true);
  await act(async () => { carouselButtons[1].focus(); carouselButtons[1].click(); });
  assert.equal(activeSlide().getAttribute('aria-label'), '2 of 3: Beta');
  assert.equal(document.activeElement, carouselButtons[1]);
  assert.equal(carousel.querySelector('[role="status"]').textContent, '2 of 3: Beta');
  await act(async () => carouselButtons[1].click());
  assert.equal(activeSlide().getAttribute('aria-label'), '3 of 3: Gamma');
  assert.equal(document.activeElement, activeSlide());
  assert.equal(carousel.querySelector('[role="status"]').textContent, '');
  assert.deepEqual(carouselChanges, ['beta', 'gamma']);
  await act(async () => root.render(null));
  carouselChanges.length = 0;
  await act(async () => root.render(createElement(CarouselSamples, { value: 'alpha' })));
  const controlledCarousel = document.querySelector('.eg-carousel');
  await act(async () => controlledCarousel.querySelectorAll('button')[1].click());
  assert.equal(controlledCarousel.querySelector('[aria-current="true"]').getAttribute('aria-label'), '1 of 3: Alpha');
  assert.deepEqual(carouselChanges, ['beta']);
  await act(async () => root.render(createElement(CarouselSamples, { value: 'beta' })));
  assert.equal(controlledCarousel.querySelector('[aria-current="true"]').getAttribute('aria-label'), '2 of 3: Beta');
  assert.deepEqual(carouselChanges, ['beta']);
  carouselChanges.length = 0;
  let railActionClicks = 0;
  const railProps = {
    trackLayout: 'rail', variant: 'current-emphasis', value: 'beta',
    actions: createElement('button', { type: 'button', onClick: () => { railActionClicks++; } }, 'Open archive')
  };
  await act(async () => root.render(createElement(CarouselSamples, railProps)));
  const railAction = [...controlledCarousel.querySelectorAll('button')].find((button) => button.textContent === 'Open archive');
  assert.ok(railAction);
  await act(async () => { railAction.focus(); railAction.click(); });
  assert.equal(railActionClicks, 1);
  const railCurrent = controlledCarousel.querySelector('[aria-current="true"]');
  assert.equal(railCurrent.getAttribute('aria-label'), '2 of 3: Beta');
  await act(async () => railCurrent.focus());
  await act(async () => root.render(createElement(CarouselSamples, { ...railProps, empty: true })));
  assert.equal(document.activeElement, controlledCarousel);
  assert.equal(railAction.disabled, false);
  assert.equal(railAction.isConnected, true);
  assert.equal(controlledCarousel.querySelector('[role="status"]').textContent, '');
  assert.deepEqual(carouselChanges, []);
  await act(async () => root.render(null));
  stage('carousel:complete');
  stage('social-links:native:start');
  await act(async () => root.render(createElement(SocialLinksSamples)));
  const socialLink = document.querySelector('#social-profiles a');
  socialLink.focus();
  assert.equal(document.activeElement, socialLink);
  const socialSpace = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
  assert.equal(socialLink.dispatchEvent(socialSpace), true);
  await act(async () => root.render(createElement(SocialLinksSamples, { caption: null, dir: 'rtl' })));
  assert.equal(document.querySelector('#social-profiles a'), socialLink);
  assert.equal(document.activeElement, socialLink);
  assert.equal(document.querySelector('#social-profiles .eg-social__label'), null);
  assert.equal(document.getElementById('social-profiles').getAttribute('dir'), 'rtl');
  await act(async () => root.render(createElement(SocialLinksSamples, { items: [] })));
  assert.equal(document.getElementById('social-profiles'), null);
  stage('social-links:native:complete');
  stage('meter-row:passive:start');
  await act(async () => root.render(createElement(MeterRowSamples, { value: 142 })));
  const taskRow = document.getElementById('consumer-meter-row');
  const taskBar = taskRow.querySelector('[role="progressbar"]');
  assert.equal(taskBar.getAttribute('aria-valuenow'), '100');
  assert.equal(taskBar.getAttribute('aria-valuetext'), '100%');
  assert.equal(taskRow.tabIndex, -1);
  await act(async () => root.render(createElement(MeterRowSamples, { value: Number.NaN })));
  assert.equal(taskRow.querySelector('[role="progressbar"]'), taskBar);
  assert.equal(taskBar.hasAttribute('aria-valuenow'), false);
  assert.equal(taskBar.hasAttribute('aria-valuetext'), false);
  const taskDescriptions = taskBar.getAttribute('aria-describedby').split(' ');
  assert.equal(taskDescriptions.map((id) => document.getElementById(id).textContent).join(' '), 'Preparing import Keep this tab open');
  await act(async () => root.render(createElement(MeterRowSamples, { value: 42.5, help: ' ' })));
  assert.equal(taskBar.getAttribute('aria-valuetext'), '42.5%');
  assert.equal(taskBar.hasAttribute('aria-describedby'), false);
  assert.equal(taskRow.querySelector('p, [aria-live], output, meter'), null);
  await act(async () => root.render(null));
  stage('meter-row:passive:complete');
  stage('tabs:interaction:start');
  await act(async () => root.render(createElement(TabsSamples)));
  const tabsRoot = document.getElementById('consumer-tabs');
  const tabTriggers = [...tabsRoot.querySelectorAll('[role="tab"]')];
  assert.equal(tabTriggers[0].getAttribute('aria-selected'), 'true');
  await act(async () => tabTriggers[1].dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 })));
  assert.equal(tabTriggers[1].getAttribute('aria-selected'), 'true');
  assert.deepEqual(tabsChanges, ['drafts']);
  assert.equal(tabsRoot.querySelector('[role="tabpanel"]:not([hidden])').textContent, 'Draft posts');
  assert.equal(document.getElementById(tabTriggers[0].getAttribute('aria-controls')).textContent, '');
  await act(async () => {
    tabTriggers[1].focus();
    tabTriggers[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  assert.ok(document.activeElement === tabTriggers[0], 'Arrows loop and skip the disabled final item');
  assert.equal(tabTriggers[0].getAttribute('aria-selected'), 'true');
  await act(async () => tabTriggers[2].dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 })));
  assert.equal(tabTriggers[2].getAttribute('aria-selected'), 'false');
  await act(async () => root.render(null));
  tabsChanges.length = 0;
  await act(async () => root.render(createElement(TabsSamples, { value: 'queue', segmented: true })));
  const controlledTabs = [...document.querySelectorAll('#consumer-tabs [role="tab"]')];
  await act(async () => controlledTabs[1].dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 })));
  assert.equal(controlledTabs[0].getAttribute('aria-selected'), 'true', 'Controlled selection waits for its owner');
  // Radix may request the same selection more than once while its owner has not acknowledged it.
  assert.ok(tabsChanges.length > 0 && tabsChanges.every((change) => change === 'drafts'));
  const requestsBeforeAcknowledgement = tabsChanges.length;
  await act(async () => root.render(createElement(TabsSamples, { value: 'drafts', segmented: true })));
  assert.equal(controlledTabs[1].getAttribute('aria-selected'), 'true');
  assert.equal(tabsChanges.length, requestsBeforeAcknowledgement, 'Prop acknowledgement emits no new selection request');
  await act(async () => root.render(null));
  stage('tabs:interaction:complete');
  stage('stat:passive:start');
  await act(async () => root.render(createElement(StatSamples)));
  const subsStat = document.getElementById('subs-total');
  const subsFigure = subsStat.querySelector('.eg-stat-value');
  assert.equal(subsStat.getAttribute('role'), 'group');
  assert.equal(subsStat.hasAttribute('data-state'), false);
  assert.equal(subsFigure.textContent, '4');
  assert.equal(subsStat.tabIndex, -1, 'Stat is not focusable');
  assert.equal(subsStat.hasAttribute('aria-live'), false, 'Stat owns no live region');
  await act(async () => root.render(createElement(StatSamples, { highlighted: true, value: 5 })));
  assert.ok(document.getElementById('subs-total') === subsStat, 'Highlight rerender keeps group identity');
  assert.ok(subsStat.querySelector('.eg-stat-value') === subsFigure, 'Value rerender keeps figure identity');
  assert.equal(subsStat.getAttribute('data-state'), 'highlighted');
  assert.equal(subsFigure.textContent, '5');
  await act(async () => root.render(createElement(StatSamples, { value: null })));
  assert.equal(subsStat.hasAttribute('data-state'), false, 'Consumer ends the highlight');
  assert.equal(subsFigure.getAttribute('data-state'), 'unavailable');
  assert.equal(subsFigure.textContent, '—No data');
  assert.equal(subsFigure.firstElementChild.getAttribute('aria-hidden'), 'true');
  await act(async () => root.render(createElement(StatSamples, { value: 0 })));
  assert.equal(subsFigure.hasAttribute('data-state'), false);
  assert.equal(subsFigure.textContent, '0', 'A real zero renders after no data');
  await act(async () => root.render(null));
  assert.equal(document.getElementById('totals'), null);
  stage('stat:passive:complete');
  stage('page-header:start');
  await act(async () => root.render(createElement(PageHeaderSamples)));
  const pageSingle = document.getElementById('page-single');
  const pageLink = pageSingle.querySelector('a');
  await act(async () => pageLink.focus());
  assert.ok(document.activeElement === pageLink);
  await act(async () => root.render(createElement(PageHeaderSamples, { title: 'Updated projects' })));
  assert.equal(pageSingle.querySelector('h2').textContent, 'Updated projects');
  assert.ok(pageSingle.querySelector('a') === pageLink, 'Supplied action identity survives passive updates');
  assert.ok(document.activeElement === pageLink, 'PageHeader never moves action focus');
  assert.equal(pageSingle.querySelector('[role="group"]'), null);
  assert.equal(pageSingle.hasAttribute('data-state'), false);
  const pageGrouped = document.getElementById('page-grouped');
  assert.equal(pageGrouped.querySelectorAll('[role="group"]').length, 1);
  assert.equal(pageGrouped.querySelectorAll('button').length, 2);
  const pageLeading = document.getElementById('page-leading');
  const leadingLink = pageLeading.querySelector('a');
  await act(async () => leadingLink.focus());
  await act(async () => root.render(createElement(PageHeaderSamples, { title: 'Final projects' })));
  assert.equal(pageLeading.querySelector('a'), leadingLink);
  assert.equal(document.activeElement, leadingLink);
  assert.equal(pageLeading.querySelector('h1').textContent, 'Final projects');
  assert.equal(pageLeading.querySelector('h1').nextElementSibling.textContent, 'Browse projects');
  await act(async () => root.render(null));
  stage('page-header:complete');
  stage('timeline:start');
  await act(async () => root.render(createElement(TimelineSamples, { silent: true })));
  const transcript = document.querySelector('[role="log"]');
  const transcriptViewport = transcript.querySelector('[role="group"]');
  const firstMessage = transcript.querySelector('li');
  assert.equal(transcript.getAttribute('aria-live'), 'off');
  transcriptViewport.focus();
  transcriptViewport.scrollTop = 11;
  await act(async () => root.render(createElement(TimelineSamples, { appended: true })));
  assert.equal(transcript.getAttribute('aria-live'), 'polite');
  assert.equal(transcript.querySelectorAll('li').length, 2);
  assert.ok(transcript.querySelector('li') === firstMessage);
  assert.ok(document.activeElement === transcriptViewport);
  assert.equal(transcriptViewport.scrollTop, 11);
  assert.equal(transcript.querySelectorAll('[aria-live]').length, 0);
  await act(async () => root.render(null));
  stage('timeline:complete');
  stage('popover:start');
  for (const modal of [false, true]) {
    await act(async () => root.render(createElement(PopoverSamples, { modal })));
    const trigger = document.getElementById('popover-trigger');
    assert.equal(popoverTriggerRef.current, trigger, 'Slotted Trigger forwards its actual button ref');
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(trigger.getAttribute('data-state'), 'idle', 'A2 keeps Button-owned state');
    assert.equal(document.querySelector('[role="dialog"]'), null);
    await act(async () => trigger.click());
    const dialog = document.querySelector('[role="dialog"][aria-label="Packed settings"]');
    assert.ok(dialog && !document.getElementById('app').contains(dialog), 'Content is portalled outside App');
    assert.equal(trigger.getAttribute('aria-controls'), dialog.id, 'Radix owns the relationship (A1)');
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(trigger.getAttribute('data-state'), 'idle', 'Button does not mirror Popover visibility (A2)');
    assert.equal(dialog.getAttribute('data-state'), 'open');
    assert.equal(dialog.getAttribute('aria-modal'), modal ? 'true' : null);
    assert.ok(dialog.classList.contains('eg-popover') && dialog.classList.contains('eg-surface'));
    assert.ok(dialog.classList.contains('bg-surface-overlay') && dialog.classList.contains('max-w-full'));
    assert.equal(document.activeElement, dialog.querySelector('input'), 'First eligible control receives focus');
    const close = dialog.querySelector('button');
    assert.equal(popoverCloseRef.current, close, 'Slotted Close forwards its actual button ref');
    assert.equal(close.textContent, 'Close packed settings', 'AccessibleIcon hidden text supplies the Close name');
    assert.equal(close.hasAttribute('aria-label'), false, 'IconButton does not replace its hidden-text name');
    assert.equal(close.querySelector('svg').getAttribute('aria-hidden'), 'true');
    assert.equal(document.querySelector('button button'), null);
    if (modal) {
      assert.equal(document.getElementById('app').getAttribute('aria-hidden'), 'true');
      assert.equal(document.body.style.pointerEvents, 'none');
    }
    await act(async () => {
      close.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    assert.equal(document.querySelector('[role="dialog"]'), null);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    assert.equal(document.activeElement, trigger, 'Explicit Close restores the stable trigger');
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(trigger.getAttribute('data-state'), 'idle');
    assert.equal(trigger.hasAttribute('aria-controls'), false);
    await act(async () => root.render(null));
  }
  const popoverRequests = [];
  const onPopoverChange = (open) => popoverRequests.push(open);
  await act(async () => root.render(createElement(PopoverSamples, { open: false, onOpenChange: onPopoverChange })));
  await act(async () => document.getElementById('popover-trigger').click());
  assert.deepEqual(popoverRequests, [true]);
  assert.equal(document.querySelector('[role="dialog"]'), null, 'Controlled requests need acknowledgement');
  await act(async () => root.render(createElement(PopoverSamples, { open: true, onOpenChange: onPopoverChange })));
  assert.deepEqual(popoverRequests, [true], 'Incoming controlled updates do not echo callbacks');
  await act(async () => popoverCloseRef.current.click());
  assert.deepEqual(popoverRequests, [true, false]);
  assert.ok(document.querySelector('[role="dialog"]'), 'Owner has not accepted the close request');
  await act(async () => root.render(null));
  stage('popover:complete');
  stage('section-header:start');
  for (const variant of ['split', 'inline']) {
    await act(async () => root.render(createElement(SectionHeaderSamples, { variant })));
    const header = document.getElementById('consumer-section-header');
    assert.equal(header.querySelector('h3').textContent, 'Build together.');
    assert.equal(header.querySelector('.eg-divider')?.getAttribute('role') ?? null, variant === 'inline' ? 'none' : null);
    await act(async () => root.render(createElement(SectionHeaderSamples, { variant, optional: false })));
    assert.ok(header.classList.contains('flex') && header.classList.contains('gap-5'));
    assert.equal(header.children.length, 1, 'No optional placeholders survive rerender');
    assert.equal(header.querySelector('[tabindex], [aria-live], [data-state]'), null);
  }
  stage('section-header:complete');
  stage('menu:start');
  // FocusScope schedules unmount autofocus with setTimeout(0) during the commit.
  // A delay inside the selecting act() can finish before that commit even happens.
  // Yield after act() has flushed it; never focus the trigger from the harness.
  const waitForMenuFocus = async (target) => {
    for (let turn = 0; turn < 100; turn++) {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
      if (document.activeElement === target) return;
    }
  };
  const { MenuSample, menuSelections } = await import('./consumer.ts');
  await act(async () => root.render(createElement(MenuSample)));
  const menuTrigger = document.getElementById('menu-trigger');
  menuTrigger.focus();
  await act(async () => menuTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
  assert.equal(document.querySelector('[role="menu"]'), null, 'A1 keeps closed-trigger ArrowUp inert');
  await act(async () => {
    menuTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  const menuPanel = document.querySelector('[role="menu"]');
  assert.ok(menuPanel && !document.getElementById('app').contains(menuPanel), 'Content is portalled');
  assert.ok(menuPanel.classList.contains('eg-menu') && menuPanel.classList.contains('eg-surface'));
  assert.ok(menuPanel.classList.contains('p-2') && !menuPanel.classList.contains('p-0'));
  assert.equal(menuPanel.querySelector('[kind]'), null);
  const editMenuItem = [...menuPanel.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent === 'Edit⌘E');
  assert.ok(editMenuItem.querySelector('kbd') && editMenuItem.querySelector('svg[aria-hidden="true"]'));
  await waitForMenuFocus(editMenuItem);
  assert.ok(document.activeElement === editMenuItem, 'Keyboard opening focuses the first enabled item');
  await act(async () => {
    editMenuItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  });
  assert.deepEqual(menuSelections, ['edit']);
  assert.equal(document.querySelector('[role="menu"]'), null);
  await waitForMenuFocus(menuTrigger);
  assert.ok(document.activeElement === menuTrigger, 'Selection restores trigger focus');
  await act(async () => root.render(null));
  stage('menu:complete');
  stage('account-menu:start');
  const { AccountMenuSample } = await import('./consumer.ts');
  await act(async () => root.render(createElement(AccountMenuSample)));
  const accountTrigger = document.getElementById('account-trigger');
  assert.equal(accountTrigger.getAttribute('aria-label'), 'Account menu');
  assert.equal(accountTrigger.type, 'button');
  assert.ok(accountTrigger.closest('.eg-user-menu'));
  assert.ok(accountTrigger.classList.contains('eg-surface'));
  assert.equal(accountTrigger.querySelector('.eg-avatar').getAttribute('aria-hidden'), 'true');
  assert.equal(accountTrigger.querySelector('svg').getAttribute('aria-hidden'), 'true');
  accountTrigger.focus();
  await act(async () => accountTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
  const accountPanel = document.querySelector('[role="menu"]');
  assert.ok(accountPanel && !document.getElementById('app').contains(accountPanel));
  assert.equal(accountTrigger.getAttribute('aria-controls'), accountPanel.id);
  assert.equal(accountTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(accountPanel.getAttribute('data-align'), 'end');
  assert.ok(accountPanel.classList.contains('min-w-62.5'));
  assert.match(accountPanel.textContent, /Guest/);
  const profileItem = accountPanel.querySelector('[role="menuitem"]');
  await waitForMenuFocus(profileItem);
  assert.equal(profileItem.textContent, 'Profile');
  await act(async () => profileItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  assert.equal(document.querySelector('[role="menu"]'), null);
  await waitForMenuFocus(accountTrigger);
  assert.equal(accountTrigger.getAttribute('aria-expanded'), 'false');
  await act(async () => root.render(null));
  stage('account-menu:complete');

  stage('list-item:start');
  await act(async () => root.render(createElement(ListItemSamples)));
  const item = document.getElementById('consumer-item');
  assert.ok(itemChildRef.current === item, 'Slot preserves the child-owned ref');
  const itemAction = item.querySelector('button');
  itemAction.focus();
  await act(async () => itemAction.click());
  assert.deepEqual(itemActivations, ['show']);
  await act(async () => root.render(createElement(ListItemSamples, { status: 'dragging' })));
  assert.ok(document.getElementById('consumer-item') === item);
  assert.equal(item.getAttribute('data-state'), 'dragging');
  assert.ok(document.activeElement === itemAction, 'Presentation update preserves action focus');
  await act(async () => root.render(null));
  assert.equal(itemChildRef.current, null);
  stage('list-item:complete');
  stage('notice:start');
  await act(async () => root.render(createElement(NoticeSamples, { role: 'status', actions: true })));
  const notice = document.getElementById('queue-notice');
  const noticeAction = notice.querySelector('button');
  noticeAction.focus();
  await act(async () => noticeAction.click());
  assert.deepEqual(noticeActivations, ['resume']);
  await act(async () => root.render(createElement(NoticeSamples, {
    summary: 'Queue paused.', tone: 'warning', role: 'status', actions: true
  })));
  assert.ok(document.getElementById('queue-notice') === notice, 'Polite updates retain the single root');
  assert.ok(document.activeElement === noticeAction, 'Notice never moves focus to announce');
  assert.equal(notice.querySelector('strong').textContent, 'Queue paused.');
  assert.equal(notice.getAttribute('role'), 'status');
  assert.equal(notice.querySelector('[role], [aria-live]'), null);
  await act(async () => root.render(createElement(NoticeSamples, { tone: 'danger' })));
  assert.equal(notice.getAttribute('role'), 'alert');
  assert.equal(notice.querySelector('.eg-notice__actions'), null);
  await act(async () => root.render(null));
  stage('notice:complete');
  stage('toast:start');
  await act(async () => root.render(createElement(ToastSamples)));
  const toastViewport = document.querySelector('.eg-toast-viewport');
  assert.ok(toastViewport, 'The provider hosts the store viewport');
  await act(async () => packedToast.api.show(packedToastOptions(true)));
  const toast = document.getElementById('packed-toast');
  assert.ok(toast.classList.contains('eg-toast') && toast.classList.contains('eg-surface'));
  assert.equal(toast.classList.contains('eg-notice'), false);
  assert.equal(toast.parentElement, toastViewport);
  assert.equal(toast.querySelector('strong').textContent, 'Post published');
  assert.equal(toast.getAttribute('data-tone'), 'success');
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8', code: 'F8', bubbles: true })));
  assert.equal(document.activeElement, toastViewport);
  const undoPublication = [...toast.querySelectorAll('button')].find((button) => button.textContent.includes('Undo packed publication'));
  assert.equal(undoPublication.getAttribute('data-radix-toast-announce-alt'), 'Undo publication from post history');
  await act(async () => undoPublication.focus());
  await act(async () => undoPublication.click());
  assert.deepEqual(toastActions, ['undo']);
  assert.equal(document.activeElement, toastViewport, 'A1 retains native viewport focus');
  assert.equal(document.getElementById('packed-toast'), null, 'Action activation dismisses the record');
  await act(async () => packedToast.api.show(packedToastOptions(false)));
  await act(async () => packedToast.api.update('packed-toast', { title: 'Renamed in place' }));
  assert.equal(
    document.getElementById('packed-toast').querySelector('strong').textContent,
    'Renamed in place',
    'update keeps the stable id'
  );
  await act(async () => packedToast.api.close('packed-toast'));
  assert.equal(document.getElementById('packed-toast'), null);
  const closeViewport = document.querySelector('.eg-toast-viewport');
  await act(async () => packedToast.api.show(packedToastOptions(false)));
  const closeToast = document.querySelector('#packed-toast .eg-icon-btn');
  assert.equal(closeToast.textContent, 'Close packed notification', 'AccessibleIcon supplies hidden name');
  assert.ok(closeToast.classList.contains('size-12'));
  await act(async () => closeToast.focus());
  await act(async () => closeToast.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  assert.equal(document.getElementById('packed-toast'), null);
  assert.equal(document.activeElement, closeViewport);
  await act(async () => packedToast.api.clear());
  await act(async () => root.render(null));
  assert.equal(document.querySelector('.eg-toast-viewport'), null);
  stage('toast:complete');
  stage('button-group:start');
  await act(async () => root.render(createElement(ButtonGroupSamples)));
  const actionGroup = document.getElementById('grouped-actions');
  assert.equal(actionGroup.getAttribute('role'), 'group');
  assert.equal(actionGroup.getAttribute('aria-label'), 'Save options');
  assert.equal(actionGroup.getAttribute('tabindex'), null);
  const groupedButtons = actionGroup.querySelectorAll('button');
  assert.equal(groupedButtons.length, 2);
  assert.ok([...groupedButtons].every((button) => button.parentElement === actionGroup));
  await act(async () => groupedButtons[0].focus());
  assert.ok(document.activeElement === groupedButtons[0]);
  await act(async () => groupedButtons[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
  assert.ok(document.activeElement === groupedButtons[0], 'Group adds no roving focus');
  assert.equal(actionGroup.querySelector('[aria-expanded], [aria-haspopup]'), null);
  stage('button-group:complete');
  stage('search-trigger:start');
  const documentListeners = [];
  const addDocumentListener = document.addEventListener;
  document.addEventListener = function (type, ...rest) {
    documentListeners.push(type);
    return addDocumentListener.call(this, type, ...rest);
  };
  try {
    await act(async () => root.render(createElement(SearchTriggerSamples)));
    const launcher = document.getElementById('search-launcher');
    assert.ok(searchTriggerRef.current === launcher, 'SearchTrigger ref targets the native button');
    assert.equal(launcher.type, 'button');
    assert.equal(launcher.getAttribute('aria-label'), 'Search docs…');
    await act(async () => launcher.click());
    assert.deepEqual(searchActivations, ['search-launcher']);
    launcher.focus();
    assert.ok(document.activeElement === launcher, 'Native launcher receives focus');
    for (const init of [{ key: 'k', ctrlKey: true }, { key: 'k', metaKey: true }]) {
      await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true })));
    }
    assert.equal(searchActivations.length, 1, 'Displayed shortcut binds nothing');
    await act(async () => root.render(createElement(SearchTriggerSamples, { compact: true })));
    assert.ok(document.getElementById('search-launcher') === launcher, 'Compact rerender keeps button identity');
    assert.ok(document.activeElement === launcher, 'Compact rerender keeps focus');
    assert.equal(launcher.getAttribute('aria-label'), 'Search docs…');
    assert.equal(launcher.querySelector('kbd'), null);
    await act(async () => root.render(createElement(SearchTriggerSamples, { disabled: true })));
    assert.equal(launcher.disabled, true);
    await act(async () => launcher.click());
    assert.equal(searchActivations.length, 1, 'Disabled launcher does not activate');
    const slotRef = createRef();
    const opened = [];
    await act(async () => root.render(createElement(Slot, {
      ref: slotRef, 'aria-haspopup': 'dialog', 'aria-expanded': false, 'aria-controls': 'palette', 'data-state': 'closed',
      onClick: () => opened.push('open')
    }, createElement(SearchTrigger, { ...searchTriggerProps, ref: searchTriggerRef }))));
    const slotted = document.getElementById('search-launcher');
    assert.ok(slotRef.current === slotted && searchTriggerRef.current === slotted, 'Host trigger and consumer refs share one button');
    assert.equal(document.querySelectorAll('#app button').length, 1, 'Host trigger adds no second button');
    assert.equal(slotted.getAttribute('aria-haspopup'), 'dialog');
    assert.equal(slotted.getAttribute('aria-expanded'), 'false');
    assert.equal(slotted.getAttribute('data-state'), 'closed');
    await act(async () => slotted.click());
    assert.deepEqual(opened, ['open']);
    assert.equal(searchActivations.length, 2, 'Composed handlers each run once');
    await act(async () => root.render(null));
    assert.ok(searchTriggerRef.current === null, 'SearchTrigger ref cleans up on unmount');
  } finally {
    document.addEventListener = addDocumentListener;
  }
  assert.equal(documentListeners.filter((type) => type.startsWith('key')).length, 0, 'SearchTrigger registers no key listeners');
  stage('search-trigger:complete');
  stage('photo-frame:start');
  await act(async () => root.render(createElement(photoFrameSamples)));
  const photoFrameFigure = document.getElementById('consumer-photo-frame');
  assert.equal(photoFrameFigure.querySelector('img').getAttribute('src'), '/grid.svg');
  assert.equal(photoFrameFigure.querySelector('img').getAttribute('class').includes('object-left-top'), true);
  assert.equal(photoFrameFigure.getAttribute('data-ratio'), 'auto');
  assert.equal(photoFrameFigure.querySelector('[data-radix-aspect-ratio-wrapper]'), null);
  assert.equal(photoFrameFigure.querySelector('figcaption').textContent, 'Grid caption');
  await act(async () => root.render(createElement(photoFrameSamples, { src: '/grid.svg?next' })));
  assert.equal(photoFrameFigure.querySelector('img').getAttribute('src'), '/grid.svg?next');
  await act(async () => root.render(createElement(photoFrameNumericSamples)));
  const numericFigure = document.getElementById('consumer-photo-frame-numeric');
  assert.equal(numericFigure.getAttribute('data-ratio'), String(716 / 890));
  const numericReservation = numericFigure.querySelector('[data-radix-aspect-ratio-wrapper]');
  const numericImage = numericFigure.querySelector('img');
  assert.ok(numericReservation);
  await act(async () => root.render(createElement(photoFrameNumericSamples, { overlay: true })));
  assert.equal(numericFigure.querySelector('[data-radix-aspect-ratio-wrapper]'), numericReservation);
  assert.equal(numericFigure.querySelector('img'), numericImage);
  assert.equal(numericFigure.lastElementChild.textContent, 'Studio context');
  assert.equal(numericFigure.getAttribute('data-variant'), 'accented');
  await act(async () => root.render(null));
  stage('photo-frame:complete');
  stage('pull-quote:start');
  const quoteWarnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => { quoteWarnings.push(args.join(' ')); };
  try {
    await act(async () => root.render(createElement(PullQuoteSamples)));
    const quote = document.getElementById('consumer-quote');
    assert.equal(quote.tagName, 'FIGURE');
    assert.equal(quote.querySelector('blockquote').getAttribute('cite'), 'https://example.com/notes');
    assert.ok(quote.querySelector('[tabindex], button, a') === null, 'Passive quotation adds no focus stop');
    await act(async () => root.render(createElement(PullQuoteSamples, { display: true })));
    assert.ok(document.getElementById('consumer-quote') === quote, 'Variant rerender keeps figure identity');
    const quoteAccent = quote.querySelector('.eg-quote__accent');
    assert.ok(quoteAccent.classList.contains('block') && quoteAccent.classList.contains('text-fg-brand-raised'));
    assert.ok(quote.querySelector('blockquote').classList.contains('uppercase'), 'Display casing is CSS only');
    assert.equal(quote.querySelector('p').textContent, 'Build carefully.');
    await act(async () => root.render(createElement(PullQuoteSamples, { text: '   ' })));
    assert.ok(document.getElementById('consumer-quote') === null, 'Blank text renders no figure');
    assert.ok(document.querySelector('figcaption') === null, 'Blank text leaves no orphan caption');
    const expectedWarnings = process.env.NODE_ENV === 'production' ? 0 : 1;
    assert.equal(quoteWarnings.filter((line) => line.includes('PullQuote')).length, expectedWarnings);
  } finally {
    console.warn = originalWarn;
  }
  await act(async () => root.render(null));
  stage('pull-quote:complete');
  // Native label activation: clicking the associated label focuses the named control.
  assert.ok(toggleRef.current === null, 'Toggle ref cleans up when App unmounts');
  // The Slot scene unmounted App, so remount it before exercising LabelSamples.
  await act(async () => root.render(createElement(App)));
  // The label click must activate the associated control: jsdom forwards the click
  // to the labeled input, which is the spec promise (focus stays covered by unit tests).
  const emailInput = document.getElementById('consumer-email');
  let activated = 0;
  emailInput.addEventListener('click', () => {
    activated += 1;
  });
  await act(async () => document.querySelector('label[for="consumer-email"]').click());
  assert.equal(activated, 1, 'Label click must activate the associated input exactly once');
  // Badge changes remain passive; the host owns any announcement of new text.
  await act(async () => root.render(createElement(Badge, { tone: 'danger', variant: 'solid', icon: createElement(Icon, { name: 'alert', className: 'size-3.5' }) }, 'Failed')));
  assert.ok(document.querySelector('.eg-badge').classList.contains('bg-status-danger'));
  await act(async () => root.render(createElement(Badge, null, 'Draft')));
  const badge = document.querySelector('.eg-badge');
  assert.equal(badge.getAttribute('data-tone'), 'neutral');
  assert.ok(badge.classList.contains('bg-fg-secondary/8') && !badge.classList.contains('bg-status-danger'));
  assert.equal(badge.childElementCount, 0, 'Removed decorative icon leaves no stale wrapper');
  assert.equal(badge.hasAttribute('aria-live'), false);
  // Label forwards its HTMLLabelElement ref and cleans it up on unmount.
  const labelRef = createRef();
  await act(async () => root.render(createElement(Label, { htmlFor: 'consumer-email', ref: labelRef }, 'Email address')));
  const labelNode = document.querySelector('label[for="consumer-email"]');
  assert.ok(labelNode, 'Label scene must render a native label');
  assert.ok(labelRef.current === labelNode, 'Label must forward its HTMLLabelElement ref');
  await act(async () => root.render(null));
  assert.ok(labelRef.current === null, 'Label ref must be cleaned up on unmount');
  assert.ok(checkboxRef.current === null, 'Checkbox ref must be cleaned up after the App unmounts');
  console.log(JSON.stringify({ checkbox: ['button ref and cleanup', 'uncontrolled click', 'controlled mixed state', 'disabled activation', 'label activation', 'required and checked-only FormData', 'form reset', 'layout merge'] }));
  stage('button:activation:start');
  let buttonCalls = 0;
  const clickButton = () => { buttonCalls += 1; };
  await act(async () => root.render(createElement(Button, { onClick: clickButton, children: 'Save' })));
  const actionButton = document.querySelector('.eg-btn');
  actionButton.focus();
  await act(async () => root.render(createElement(Button, { loading: true, onClick: clickButton, children: 'Save' })));
  assert.ok(document.activeElement === actionButton, 'Loading keeps the native Button focus');
  await act(async () => actionButton.click());
  assert.equal(buttonCalls, 0, 'Loading blocks repeated activation');
  await act(async () => root.render(createElement(Button, { onClick: clickButton, children: 'Save' })));
  await act(async () => actionButton.click());
  assert.equal(buttonCalls, 1, 'Activation returns when loading ends');
  await act(async () => root.render(createElement(Button, { asChild: true, disabled: true, onClick: clickButton,
    children: createElement('a', { href: '#save', onClick: clickButton }, 'Save') })));
  const disabledLink = document.querySelector('a.eg-btn');
  assert.equal(disabledLink.getAttribute('tabindex'), '-1');
  const blockedEvent = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => disabledLink.dispatchEvent(blockedEvent));
  assert.equal(blockedEvent.defaultPrevented, true);
  assert.equal(buttonCalls, 1, 'Disabled Slot blocks child and Button handlers');
  stage('button:activation:complete');
  stage('radio-group:start');
  const radioCalls = [];
  const onFormatChange = (next) => radioCalls.push(next);
  await act(async () => root.render(createElement(RadioGroupSamples, { format: 'video', onFormatChange })));
  const radioForm = document.getElementById('radio-form');
  const visibilityGroup = document.getElementById('radio-visibility');
  const unlisted = visibilityGroup.querySelector('button[value="unlisted"]');
  assert.equal(new dom.window.FormData(radioForm).get('visibility'), null, 'Nothing is submitted before a choice');
  await act(async () => document.querySelector('label[for="' + unlisted.id + '"]').click());
  assert.equal(unlisted.getAttribute('aria-checked'), 'true', 'The associated label selects its radio');
  assert.equal(unlisted.firstElementChild?.getAttribute('data-state'), 'checked', 'The indicator appears when checked');
  assert.equal(new dom.window.FormData(radioForm).get('visibility'), 'unlisted', 'The checked value is submitted');
  await act(async () => visibilityGroup.querySelector('button[value="private"]').click());
  assert.equal(unlisted.getAttribute('aria-checked'), 'true', 'A disabled option cannot be selected');
  await act(async () => radioForm.reset());
  assert.equal(unlisted.getAttribute('aria-checked'), 'false', 'A form reset restores the initial value');
  assert.equal(new dom.window.FormData(radioForm).get('visibility'), null);
  const live = document.getElementById('radio-format').querySelector('button[value="live"]');
  const liveRecipe = live.className;
  await act(async () => live.click());
  assert.deepEqual(radioCalls, ['live'], 'onValueChange receives the selected value');
  assert.equal(live.getAttribute('aria-checked'), 'false', 'A controlled group waits for its consumer');
  await act(async () => root.render(createElement(RadioGroupSamples, { format: 'live', onFormatChange })));
  assert.ok(document.getElementById('radio-format').querySelector('button[value="live"]') === live, 'Controlled updates preserve the radio');
  assert.equal(live.getAttribute('aria-checked'), 'true');
  assert.equal(live.className, liveRecipe, 'Radix state never mirrors into classes');
  assert.equal(new dom.window.FormData(radioForm).get('format'), 'live');
  const lockedPrivate = document.getElementById('radio-locked').querySelector('button[value="unlisted"]');
  await act(async () => lockedPrivate.click());
  assert.equal(lockedPrivate.disabled, true);
  assert.equal(lockedPrivate.getAttribute('aria-checked'), 'false', 'A disabled group cannot change');
  await act(async () => root.render(null));
  stage('radio-group:complete');
  stage('switch:start');
  const switchCalls = [];
  const onOverlayChange = (next) => switchCalls.push(next);
  await act(async () => root.render(createElement(SwitchSamples, { overlay: true, onOverlayChange })));
  const switchForm = document.getElementById('switch-form');
  const alertsSwitch = document.getElementById('switch-alerts');
  assert.ok(switchRef.current === alertsSwitch, 'Switch must forward its ref to the root button');
  assert.equal(alertsSwitch.getAttribute('aria-checked'), 'false');
  assert.equal(new dom.window.FormData(switchForm).get('alerts'), null, 'An off switch submits nothing');
  await act(async () => document.querySelector('label[for="switch-alerts"]').click());
  assert.equal(alertsSwitch.getAttribute('aria-checked'), 'true', 'The associated label toggles the switch');
  assert.equal(alertsSwitch.firstElementChild.getAttribute('data-state'), 'checked');
  assert.equal(new dom.window.FormData(switchForm).get('alerts'), 'on', 'An on switch submits its default value');
  await act(async () => switchForm.reset());
  assert.equal(alertsSwitch.getAttribute('aria-checked'), 'false', 'A form reset restores the initial state');
  assert.equal(new dom.window.FormData(switchForm).get('alerts'), null);
  const overlaySwitch = document.getElementById('switch-overlay');
  const overlayRecipe = overlaySwitch.className;
  await act(async () => overlaySwitch.click());
  assert.deepEqual(switchCalls, [false], 'onCheckedChange receives the next boolean');
  assert.equal(overlaySwitch.getAttribute('aria-checked'), 'true', 'A controlled switch waits for its consumer');
  await act(async () => root.render(createElement(SwitchSamples, { overlay: false, onOverlayChange })));
  assert.ok(document.getElementById('switch-overlay') === overlaySwitch, 'Controlled updates preserve the root');
  assert.equal(overlaySwitch.getAttribute('aria-checked'), 'false');
  assert.equal(overlaySwitch.className, overlayRecipe, 'Radix state never mirrors into classes');
  assert.equal(new dom.window.FormData(switchForm).get('overlay'), null);
  const lockedSwitch = document.getElementById('switch-locked');
  await act(async () => lockedSwitch.click());
  assert.equal(lockedSwitch.disabled, true);
  assert.equal(lockedSwitch.getAttribute('aria-checked'), 'true', 'A disabled switch cannot toggle');
  assert.deepEqual(switchCalls, [false], 'A disabled switch emits nothing');
  ${assertCompactSwitch.toString()}
  const compact = document.getElementById('switch-compact');
  assertCompactSwitch(compact);
  assert.equal(compactSwitchRef.current, compact);
  assert.equal(compact.getAttribute('aria-checked'), 'false');
  assert.equal(new dom.window.FormData(switchForm).get('compact'), null);
  await act(async () => compact.click());
  assert.equal(compact.getAttribute('aria-checked'), 'true');
  assert.equal(new dom.window.FormData(switchForm).get('compact'), 'enabled');
  await act(async () => root.render(null));
  assert.ok(switchRef.current === null && compactSwitchRef.current === null, 'Switch refs clear on unmount');
  stage('switch:complete');
  await act(async () => root.render(createElement(ChipGroupSamples)));
  const singleGroup = document.getElementById('chip-group-single');
  const multipleGroup = document.getElementById('chip-group-multiple');
  const singleItems = [...singleGroup.querySelectorAll('button')];
  const multipleItems = [...multipleGroup.querySelectorAll('button')];
  await act(async () => singleItems[1].click());
  assert.equal(singleItems[1].getAttribute('aria-checked'), 'true');
  await act(async () => singleItems[1].click());
  assert.deepEqual(chipGroupSingleChanges, ['css', '']);
  await act(async () => multipleItems[1].click());
  await act(async () => multipleItems[0].click());
  await act(async () => multipleItems[2].click());
  assert.deepEqual(chipGroupMultipleChanges, [['react', 'css'], ['css']]);
  await act(async () => singleItems[0].focus());
  await act(async () => singleItems[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.equal(document.activeElement, singleItems[1]);
  assert.deepEqual(chipGroupSingleChanges, ['css', ''], 'Arrows move focus without selecting');
  assert.equal(document.querySelectorAll('input').length, 0);
  stage('chip-group:complete');
  console.log(JSON.stringify({ csr: ['Button refs, focus retention, loading recovery and disabled Slot activation', 'intrinsic consumer focus harness', 'Gauge rerender, passivity and non-finite recovery', 'Slot/Slottable target, composed refs, child-first events and ref cleanup', 'VisuallyHidden HTMLElement refs', 'Skeleton passive placeholders and AspectRatio rerender', 'Spinner status/decorative semantics and host-owned unmount', 'StatusDot decorative states and pulse toggle', 'Kbd passive keys outside the Tab order', 'Avatar image loading/error recovery and naming modes', 'Link native/slotted refs, external safety, child-first events and cleanup', 'Badge defaults, twelve combinations and passive icon/tone reset', 'Slider keyboard scalar change/commit, form submission, controlled clamp and disabled inactivity', 'ProgressBar clamped, complete and indeterminate rerenders', 'Textarea forwarded ref, focus and native onChange', 'Input forwarded ref, controlled value and native focus', 'Logo image/link semantics and native link focus', 'Select portal, keyboard selection, disabled option, native forms, focus and ref cleanup', 'Tooltip focus, Escape, portal and unmount', 'Dropzone native picker, drag depth, accept bypass, focused paste, reset and disabled paths', 'PullQuote figure identity, variant/tone rerender, blank-text removal and development warning', 'Countdown client sampling, expiry episode, running rerender and unavailable recovery', 'Stat passive group, highlight and no-data rerenders with stable identity', 'SearchTrigger native activation, inert displayed shortcut, compact identity, disabled guard, host Slot trigger and ref cleanup', 'IconButton native/slotted refs, focus, child-first activation and disabled navigation guards', 'Label activation, forwarded ref and cleanup', 'RadioGroup label selection, disabled options, controlled updates, form submission and reset', 'Switch label toggle, controlled updates, form submission, disabled, form reset and ref cleanup', 'Toggle pressed state, controlled/disabled behavior, button refs and cleanup', 'Chip pressed state, change events, controlled/disabled behavior and public recipe'] }));
} finally {
  stage('unmount:start');
  await act(async () => root.unmount());
  stage('unmount:complete');
  dom.window.close();
  stage('dom:closed');
}
`;

const typographyNames = [
  'display-hero',
  'display-show',
  'display-pro',
  'display-stat',
  'display-stat-sm',
  'heading-section',
  'heading-small',
  'body-large',
  'body-default',
  'body-muted',
  'label-default',
  'label-eyebrow',
  'meta',
  'cta-label',
  'code',
  'title-section',
  'title-hero',
  'title-show',
  'title-display',
  'countdown-md',
  'countdown-sm'
];
// These recipes intentionally have only the listed fields, unlike typographyNames.
const partialTypography = {
  'nav-row': { '': '13.5px' },
  'nav-group': { '': '14px', '--line-height': '1', '--letter-spacing': '0.14em' },
  'nav-count': { '': '11.5px' },
  'row-label': { '': '15px', '--line-height': '1.35', '--font-weight': '500' },
  'row-description': { '': '13px', '--line-height': '1.45', '--font-weight': '400' }
};
const fieldRowRule = (part, token) => `.settings-row.eg-field .eg-${part} {
  font-size: var(--text-row-${token}); line-height: var(--text-row-${token}--line-height);
  font-weight: var(--text-row-${token}--font-weight);
}`;
const spacingClasses = [
  'p-0',
  'p-1',
  'p-2',
  'p-3',
  'p-4',
  'p-5',
  'p-6',
  'p-7',
  'p-8',
  'p-10',
  'p-12',
  'p-14',
  'p-16',
  'p-20',
  'p-24',
  'p-0.5',
  'p-9'
];
// Test-only class list: it drives @source scanning and carries no production values.
const tailwindClasses = [
  'text-fg-secondary',
  'bg-bg-surface',
  'rounded-xl',
  'shadow-edge',
  'font-display',
  'size-4.5',
  'text-fg-brand-default',
  ...typographyNames.map((name) => `text-${name}`),
  ...Object.keys(partialTypography).map((name) => `text-${name}`),
  ...spacingClasses
].join(' ');

// A separate strict fixture makes the new public assignments independently testable on the built tarballs.
const articleFeatureFixture = `
import { ArticleFeature, ArticleFeatureCover, Logo, PhotoFrame } from '@egdev/ui';
import type { ArticleFeatureCoverProps, ArticleFeatureProps } from '@egdev/ui';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const mark = h(Logo, { variant: 'mark', size: 'lg', label: 'Editorial mark' });
const word = { coverWord: '/DESIGN-SYSTEM/DESIGN-SYSTEM', badge: 'Featured' };
const unmarked: ArticleFeatureCoverProps = word;
const noMark: ArticleFeatureCoverProps = { ...word, coverMark: null };
const marked: ArticleFeatureCoverProps = { ...word, coverMark: mark };
// @ts-expect-error Only a React element or null can be a cover mark.
const invalid: ArticleFeatureCoverProps = { ...word, coverMark: 'Editorial mark' };
// @ts-expect-error Only the cover part accepts coverMark, not the card's native anchor.
const invalidCard: ArticleFeatureProps = { title: 'Article', href: '#article', coverMark: mark };
// @ts-expect-error The cover does not inherit native attributes.
const invalidCover: ArticleFeatureCoverProps = { coverMark: mark, tabIndex: 0 };
export type CoverMarkNegatives = [typeof invalid, typeof invalidCard, typeof invalidCover];

const description = 'Article summary';
const cover = (props: ArticleFeatureCoverProps) => h(ArticleFeatureCover, props);
const media = h(PhotoFrame, {
  ratio: 'auto',
  loading: 'eager',
  alt: 'Editorial photograph',
  src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22320%22/%3E'
});
console.log(renderToStaticMarkup(h('main', null,
  h(ArticleFeature, { id: 'narrow', title: 'Narrow article', description, href: '#narrow-target' }, cover(marked)),
  h(ArticleFeature, { asChild: true, title: 'Wide article', description },
    h('a', { id: 'wide', href: '#wide-target' }, cover(marked))),
  h(ArticleFeature, { id: 'word-only', title: 'Word only', description, href: '#unmarked' }, cover(unmarked)),
  h(ArticleFeature, { id: 'null-mark', title: 'Null mark', href: '#null' }, cover(noMark)),
  h(ArticleFeature, { id: 'media', title: 'Media article', href: '#media-target' },
    cover({ badge: 'Featured', coverMark: mark, children: media })),
  h(ArticleFeature, { id: 'media-unmarked', title: 'Media article', href: '#media-target' },
    cover({ badge: 'Featured', children: media })))));
`;

class ChromeCommandTimeout extends Error {}

function launchArticleFeatureChrome(executable, profile, spawnBrowser) {
  const chrome = spawnBrowser(
    executable,
    [
      '--headless',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-pipe',
      '--window-size=900,900',
      '--user-data-dir=' + profile
    ],
    { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] }
  );
  const closed = new Promise((resolve) => chrome.once('close', resolve));
  let stderr = '';
  chrome.stderr.setEncoding('utf8').on('data', (chunk) => {
    stderr = (stderr + chunk).slice(-4_000);
  });
  let id = 0;
  const actions = new Map();
  const fail = (error) => {
    for (const { reject } of actions.values()) {
      reject(error);
    }
  };
  chrome.on('error', fail);
  chrome.stdio[3].on('error', fail);
  chrome.on('close', (code) => fail(new Error(`Chrome exited (${code}): ${stderr}`)));
  let buffer = '';
  chrome.stdio[4].setEncoding('utf8').on('data', (chunk) => {
    const messages = (buffer + chunk).split('\0');
    buffer = messages.pop();
    for (const message of messages) {
      const { id, error, result } = JSON.parse(message);
      const action = actions.get(id);
      if (action) {
        if (error) {
          action.reject(new Error(error.message));
        } else {
          action.resolve(result);
        }
      }
    }
  });
  const send = async (method, params = {}, { sessionId, timeout = 10_000 } = {}) => {
    const requestId = ++id;
    let timer;
    const response = new Promise((resolve, reject) => {
      actions.set(requestId, { resolve, reject });
      timer = setTimeout(() => reject(new ChromeCommandTimeout(`Chrome ${method} timed out: ${stderr}`)), timeout);
      chrome.stdio[3].write(JSON.stringify({ id: requestId, sessionId, method, params }) + '\0');
    });
    try {
      return await response;
    } finally {
      clearTimeout(timer);
      actions.delete(requestId);
    }
  };
  const close = async (signal) => {
    chrome.kill(signal);
    if (signal === 'SIGKILL') {
      // A subprocess can still hold an inherited pipe open after the browser exits.
      for (const stream of chrome.stdio.slice(2)) {
        stream.destroy();
      }
    }
    // The temp profile must no longer be in use when the fixture's teardown removes it.
    await closed;
  };
  return { send, close };
}

async function startArticleFeatureChrome(executable, temporary, spawnBrowser = spawn) {
  for (let attempt = 1; ; attempt++) {
    const chrome = launchArticleFeatureChrome(executable, join(temporary, `chrome-${attempt}`), spawnBrowser);
    try {
      // The first CDP response includes Chrome's cold startup latency on CI runners.
      const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' }, { timeout: 60_000 });
      return { ...chrome, targetId };
    } catch (error) {
      const timedOut = error instanceof ChromeCommandTimeout;
      // Don't wait for a stalled startup to handle graceful termination before retrying.
      await chrome.close(timedOut ? 'SIGKILL' : undefined);
      if (!timedOut || attempt === 2) {
        throw error;
      }
    }
  }
}

function emulateChrome(reply) {
  const launches = [];
  return {
    launches,
    spawnBrowser(_executable, args) {
      assert.ok(
        launches.every(({ closed }) => closed),
        'Wait for Chrome to close before relaunching it'
      );
      const attempt = launches.length + 1;
      const launch = { args, closed: false };
      launches.push(launch);
      const chrome = new EventEmitter();
      const input = new PassThrough();
      const output = new PassThrough();
      chrome.stderr = new PassThrough();
      chrome.stdio = [null, null, chrome.stderr, input, output];
      chrome.kill = (signal) => {
        queueMicrotask(() => {
          // Simulate subprocesses retaining the write ends after the main process is killed.
          if (signal === 'SIGKILL' && chrome.stdio.slice(2).some((stream) => !stream.destroyed)) {
            return;
          }
          launch.closed = true;
          chrome.emit('close', null);
        });
      };
      input.setEncoding('utf8').on('data', (message) => {
        const { id, method } = JSON.parse(message.slice(0, -1));
        const answer = reply(attempt, method);
        if (answer) {
          output.write(JSON.stringify({ id, ...answer }) + '\0');
        }
      });
      return chrome;
    }
  };
}

test('ArticleFeature Chrome gives the first target 60s and retries with a fresh profile', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { launches, spawnBrowser } = emulateChrome((attempt, method) =>
    attempt === 2 && method === 'Target.createTarget' ? { result: { targetId: 'target' } } : undefined
  );
  const opening = startArticleFeatureChrome('google-chrome', tmpdir(), spawnBrowser);
  // Observe rejection even while advancing the simulated clock.
  const outcome = opening.then(
    (chrome) => ({ chrome }),
    (error) => ({ error })
  );
  context.mock.timers.tick(59_999);
  await nextTurn();
  assert.deepEqual(
    launches.map(({ closed }) => closed),
    [false],
    'Chrome must have 60s to create its first target'
  );
  context.mock.timers.tick(1);
  await nextTurn();
  assert.deepEqual(
    launches.map(({ closed }) => closed),
    [true, false]
  );
  const { chrome, error } = await outcome;
  assert.ifError(error);
  try {
    assert.equal(chrome.targetId, 'target');
    const profiles = launches.map(({ args }) => {
      assert.ok(args.includes('--disable-gpu'));
      assert.ok(args.includes('--disable-dev-shm-usage'));
      const profile = args.find((arg) => arg.startsWith('--user-data-dir='));
      assert.ok(profile);
      return profile;
    });
    assert.notEqual(profiles[0], profiles[1]);
    const attach = assert.rejects(chrome.send('Target.attachToTarget', { targetId: chrome.targetId, flatten: true }), {
      message: 'Chrome Target.attachToTarget timed out: '
    });
    context.mock.timers.tick(10_000);
    await attach;
    assert.equal(launches.length, 2);
  } finally {
    await chrome.close();
  }
});

test('ArticleFeature Chrome stops after the second startup timeout', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { launches, spawnBrowser } = emulateChrome(() => undefined);
  const outcome = startArticleFeatureChrome('google-chrome', tmpdir(), spawnBrowser).catch((error) => error);
  context.mock.timers.tick(60_000);
  await nextTurn();
  context.mock.timers.tick(60_000);
  await nextTurn();
  assert.deepEqual(
    launches.map(({ closed }) => closed),
    [true, true]
  );
  assert.equal((await outcome).message, 'Chrome Target.createTarget timed out: ');
});

test('ArticleFeature Chrome does not retry a DevTools error', async () => {
  const { launches, spawnBrowser } = emulateChrome(() => ({ error: { message: 'Cannot create target' } }));
  await assert.rejects(startArticleFeatureChrome('google-chrome', tmpdir(), spawnBrowser), {
    message: 'Cannot create target'
  });
  assert.deepEqual(
    launches.map(({ closed }) => closed),
    [true]
  );
});

// Exercise the prebuilt CSS and server markup in the native browser (no consumer compiler).
async function checkArticleFeatureBrowser(context, fixture, temporary) {
  const executable = 'google-chrome';
  const version = spawnSync(executable, ['--version'], { encoding: 'utf8', timeout: 5_000 });
  if (version.error?.code === 'ENOENT') {
    context.skip('Google Chrome is not installed; native layout and accessibility verification is pending.');
    return;
  }
  assert.equal(version.status, 0, String(version.error ?? version.stderr));
  const html = run(fixture, process.execPath, ['article-feature.ts'], 20_000);
  const tokens = readFileSync(join(fixture, 'node_modules/@egdev/tokens/dist/tokens.css'), 'utf8');
  const ui = readFileSync(join(fixture, 'node_modules/@egdev/ui/dist/styles.css'), 'utf8');
  const server = createServer((req, res) => {
    if (req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html lang="en"><head><link rel="stylesheet" href="/native.css">
        <style>body{background:var(--color-bg-canvas)}
        #narrow,#word-only,#null-mark{width:240px}#wide,#media,#media-unmarked{width:460px}</style></head>
        <body>${html}</body></html>`);
    } else if (req.url === '/native.css') {
      res.writeHead(200, { 'Content-Type': 'text/css' });
      res.end(tokens + '\n' + ui);
    } else {
      res.writeHead(404).end();
    }
  });
  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;
  let chrome;
  try {
    chrome = await startArticleFeatureChrome(executable, temporary);
    const { sessionId } = await chrome.send('Target.attachToTarget', { targetId: chrome.targetId, flatten: true });
    const send = (method, params) => chrome.send(method, params, { sessionId });
    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      assert.equal(exceptionDetails, undefined, result.description);
      return result.value;
    };
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
    await evaluate(`new Promise(resolve => document.readyState === 'complete'
      ? resolve() : addEventListener('load', () => resolve(), { once: true }))`);
    await evaluate('Promise.all(Array.from(document.images, (image) => image.decode()))');
    const details = await evaluate(`Array.from(document.querySelectorAll('main > a'), card => {
      const well = card.querySelector('[data-radix-aspect-ratio-wrapper]');
      const padding = parseFloat(getComputedStyle(well).paddingBottom);
      const word = well.querySelector('span[aria-hidden="true"]');
      const mark = well.querySelector('[aria-label="Editorial mark"]')?.parentElement;
      const plate = word?.parentElement;
      const { width, height } = well.getBoundingClientRect();
      const gap = plate && parseFloat(getComputedStyle(plate).columnGap);
      const space = parseFloat(getComputedStyle(card).getPropertyValue('--space-2'));
      return { id: card.id, width, height, padding, marked: !!mark, gap, space,
        overflow: card.scrollWidth > card.clientWidth,
        badgeOutside: !well.contains(card.querySelector('.eg-badge')),
        wordClipped: !!word && word.scrollWidth > word.clientWidth,
        ordered: !!mark && word.nextElementSibling === mark,
        fits: !!mark && word.getBoundingClientRect().right + gap <= mark.getBoundingClientRect().left + 1
          && mark.getBoundingClientRect().right <= plate.getBoundingClientRect().right,
        clip: word && getComputedStyle(word).overflowX,
        mediaHeight: well.querySelector('figure')?.getBoundingClientRect().height };
    })`);
    assert.deepEqual(
      details.map(({ id }) => id),
      ['narrow', 'wide', 'word-only', 'null-mark', 'media', 'media-unmarked']
    );
    for (const item of details) {
      assert.ok(
        Math.abs(item.width / 2 - item.height) < 1 && Math.abs(item.padding - item.height) < 1,
        JSON.stringify(item)
      );
      assert.ok(!item.overflow && item.badgeOutside, JSON.stringify(item));
    }
    const [narrow, wide, wordOnly, nullMark, media, unmarkedMedia] = details;
    for (const item of [narrow, wide]) {
      assert.ok(
        item.marked && item.ordered && item.fits && item.clip === 'hidden' && item.gap === item.space,
        'The word must yield to the decorative mark: ' + JSON.stringify(item)
      );
    }
    assert.ok(narrow.wordClipped && wide.width > narrow.width);
    assert.deepEqual({ ...wordOnly, id: nullMark.id }, nullMark);
    assert.equal(narrow.width, wordOnly.width);
    assert.ok(!wordOnly.marked && !media.marked && Math.abs(media.mediaHeight - media.height) < 1);
    assert.deepEqual({ ...media, id: unmarkedMedia.id }, unmarkedMedia);
    const { nodes } = await send('Accessibility.getFullAXTree');
    const visible = nodes.filter(({ ignored }) => !ignored);
    assert.deepEqual(
      visible.filter(({ role }) => role.value === 'link').map(({ name }) => name.value),
      [
        'Featured Narrow article Article summary',
        'Featured Wide article Article summary',
        'Featured Word only Article summary',
        'Featured Null mark',
        // Chromium exposes the PhotoFrame alt as its own named image under the figure.
        // The native link name is the same with or without the ignored mark.
        'Featured Media article',
        'Featured Media article'
      ]
    );
    assert.deepEqual(
      visible.filter(({ role }) => role.value === 'image').map(({ name }) => name.value),
      ['Editorial photograph', 'Editorial photograph']
    );
    const key = async (key, windowsVirtualKeyCode, modifiers = 0) => {
      for (const type of ['rawKeyDown', 'keyUp']) {
        await send('Input.dispatchKeyEvent', { type, key, windowsVirtualKeyCode, modifiers });
      }
    };
    const unfocused = await evaluate('getComputedStyle(document.querySelector("#narrow")).boxShadow');
    const host = await evaluate('getComputedStyle(document.body).backgroundColor');
    const luminance = (rgb) => {
      assert.match(rgb, /^rgb\(/);
      const weights = [0.2126, 0.7152, 0.0722];
      return rgb.match(/\d+/g).reduce((total, value, index) => {
        const channel = Number(value) / 255;
        const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        return total + linear * weights[index];
      }, 0);
    };
    const ratios = [];
    for (const id of ['narrow', 'wide']) {
      await key('Tab', 9);
      assert.equal(await evaluate('document.activeElement.id'), id);
      assert.equal(await evaluate('document.activeElement.matches(":focus-visible")'), true);
      const focused = await evaluate('getComputedStyle(document.activeElement).boxShadow');
      assert.notEqual(focused, unfocused);
      const outerRing = focused.match(/rgb\([^)]+\)/g)?.at(-1);
      assert.ok(outerRing, focused);
      const levels = [luminance(outerRing), luminance(host)].sort((a, b) => b - a);
      const ratio = (levels[0] + 0.05) / (levels[1] + 0.05);
      assert.ok(ratio >= 3, `Focus ring against the token canvas: ${ratio}:1`);
      ratios.push(ratio);
      await key('Enter', 13);
      assert.equal(await evaluate('location.hash'), `#${id}-target`);
    }
    await key('Tab', 9);
    assert.equal(await evaluate('document.activeElement.id'), 'word-only');
    await key('Tab', 9, 8);
    assert.equal(await evaluate('document.activeElement.id'), 'wide');
    context.diagnostic(
      `${version.stdout.trim()}: ${narrow.width}px / ${wide.width}px wells, no overlap or overflow; exact AX names, native focus/Enter and ≥${Math.min(...ratios).toFixed(2)}:1 ring contrast`
    );
  } finally {
    try {
      await chrome?.close();
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }
}

function assertPhotoFrameCSS(css) {
  assert.match(css, /margin-block-start:\s*max\([^;]*--space-12/, 'Packed PhotoFrame must retain its bounded overlap');
  assert.match(
    css,
    /box-shadow:\s*var\(--shadow-pulso-glow,\s*none\)/,
    'Packed PhotoFrame must retain its additive glow'
  );
}

// Runs in a real browser against the installed package's emitted CSS. A register belongs to each iframe's root.
function measureHero(styles, scenes) {
  const frame = document.body.appendChild(document.createElement('iframe'));
  frame.style.border = '0';
  const rect = (element) => element?.getBoundingClientRect();
  const results = scenes.map(({ name, width, height, register, markup }) => {
    frame.width = width;
    frame.height = height;
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    doc.open();
    doc.write(
      `<!doctype html><html ${register ? `data-eg-register="${register}"` : ''}><head><style>body{margin:0}html{overflow:hidden}${styles}</style></head><body>${markup}</body></html>`
    );
    doc.close();
    const hero = doc.querySelector('.eg-hero');
    const host = hero.closest('section');
    if (name === 'wrapped') {
      host.style.inlineSize = '240px';
    }
    const [copy, media] = hero.children;
    const heading = doc.querySelector('#intro');
    const computed = view.getComputedStyle(heading);
    const size = parseFloat(computed.fontSize);
    const ratio = parseFloat(computed.lineHeight) / size;
    const peers = [
      ...doc.querySelectorAll(
        'body > .eg-chapter-break .eg-heading, body > .eg-lab .eg-heading, body > .eg-closing .eg-heading'
      )
    ];
    const peerSizes = peers.map((peer) => parseFloat(view.getComputedStyle(peer).fontSize));
    const align = view.getComputedStyle(copy).alignSelf;
    const offset = () => rect(copy).y - rect(hero).y;
    const geometry = () => JSON.stringify([rect(host), rect(hero), rect(copy).width, rect(media)]);
    const initialOffset = offset();
    const initialGeometry = geometry();
    const mediaFirst = media && rect(media).y < rect(copy).y;
    const fits =
      copy.scrollWidth <= copy.clientWidth + 1 &&
      rect(hero).top >= rect(host).top + parseFloat(view.getComputedStyle(host).paddingTop) - 0.05;
    // Recover the centered baseline without changing title size, host, width or content.
    const start = [...copy.classList].find((utility) => utility.endsWith(':[align-self:start]'));
    if (start) {
      copy.classList.remove(start);
    }
    const centeredOffset = offset();
    const stableGeometry = initialGeometry === geometry();
    const social = doc.querySelector('ul[aria-label="Project profiles"]');
    social.scrollIntoView({ block: 'center' });
    const gap = parseFloat(view.getComputedStyle(social).columnGap);
    const links = [...social.querySelectorAll('li > a')];
    const rows = new Set(links.map((link) => rect(link).y)).size;
    const targets = links.every((link) => {
      const box = rect(link);
      const after = view.getComputedStyle(link, '::after');
      const radius = parseFloat(view.getComputedStyle(link).borderRadius);
      return (
        box.width === box.height &&
        radius >= box.width / 2 &&
        parseFloat(after.width) >= 44.79 &&
        parseFloat(after.height) >= 44.79 &&
        [-22, 22].every(
          (delta) => doc.elementFromPoint(box.x + box.width / 2 + delta, box.y + box.height / 2)?.closest('a') === link
        )
      );
    });
    return {
      name,
      width,
      size,
      ratio,
      peerSizes,
      align,
      initialOffset,
      centeredOffset,
      stableGeometry,
      mediaFirst,
      fits,
      gap,
      rows,
      targets
    };
  });
  frame.remove();
  return results;
}

// Provide EGDEV_CONSUMER_CHROME to enable layout probes with an existing Chromium binary, without a new dependency.
async function assertHeroBrowser(styles, mode) {
  const browser = process.env.EGDEV_CONSUMER_CHROME;
  if (!browser) {
    return;
  }
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { HeroWebsiteSample, ChapterBreakTitleSamples, LabStageTitleSamples, ClosingTitleSamples } = await import(
    './consumer.ts'
  );
  const scenes = [
    ['wide', 1440, 900],
    ['narrow', 390, 844],
    ['wrapped', 320, 844],
    ...[859, 860, 861, 960, 961, 962].map((width) => ['boundary', width, 844]),
    ['wider', 1920, 900],
    ['short', 1440, 520],
    ['long', 1440, 900],
    ['no-media', 1440, 900],
    ['hero', 1440, 900],
    ['app', 1440, 900, null],
    ['app-hero', 1440, 900, null],
    ['unknown', 1440, 900, 'unknown'],
    ['nested', 1440, 900, null]
  ].map(([name, width, height, register = 'pulso']) => {
    const titleVariant = name.endsWith('hero') ? 'hero' : 'show';
    const scene = h(HeroWebsiteSample, {
      key: 'scene',
      titleVariant,
      media: name !== 'no-media',
      long: name === 'long'
    });
    const peers = [ChapterBreakTitleSamples, LabStageTitleSamples, ClosingTitleSamples];
    return {
      name,
      width,
      height,
      register,
      titleVariant,
      markup: renderToStaticMarkup([
        name === 'nested' ? h('div', { key: 'nested', 'data-eg-register': 'pulso' }, scene) : scene,
        ...peers.map((Peer, key) => h(Peer, { titleVariant, key }))
      ])
    };
  });
  const file = new URL('./hero-layout.html', import.meta.url);
  const inputs = JSON.stringify([styles, scenes]).replaceAll('<', '\\u003c');
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><pre></pre><script>
    try { document.querySelector('pre').textContent = JSON.stringify((${measureHero.toString()})(...${inputs})); }
    catch (error) { document.querySelector('pre').textContent = JSON.stringify({ error: error.message }); }
    document.currentScript.remove();
    </script>`
  );
  const profile = fileURLToPath(new URL('./hero-chrome/', import.meta.url));
  const env = { ...process.env };
  env.HOME = profile;
  env.XDG_CACHE_HOME = profile;
  env.XDG_CONFIG_HOME = profile;
  const { status, error, stdout, stderr } = spawnSync(
    browser,
    [
      '--headless',
      '--disable-gpu',
      '--disable-background-networking',
      '--disable-extensions',
      '--no-first-run',
      '--no-default-browser-check',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--window-size=2200,1100',
      `--user-data-dir=${profile}`,
      '--dump-dom',
      file.href
    ],
    { encoding: 'utf8', timeout: 20_000, env }
  );
  assert.equal(status, 0, `Packed ${mode} Chrome: ${error ?? stderr}`);
  const rows = JSON.parse(stdout.match(/<pre>([^<]*)<\/pre>/)?.[1] ?? 'null');
  assert.ok(Array.isArray(rows), `Packed ${mode} layout probe did not finish: ${JSON.stringify(rows)}`);
  assert.equal(rows.length, scenes.length);
  const problems = [];
  const near = (a, b) => Math.abs(a - b) < 0.05;
  for (const [index, row] of rows.entries()) {
    const { name, width, height, register, titleVariant } = scenes[index];
    const pulso = register === 'pulso';
    const hero = titleVariant === 'hero';
    const pulsoHero =
      width >= 961
        ? Math.max(52, Math.min(width * 0.085, height * 0.105, 140))
        : Math.max(60, Math.min(width * 0.09, 140));
    const full = hero ? (pulso ? pulsoHero : 103.68) : pulso ? Math.max(56, Math.min(132, width * 0.082)) : 94.464;
    const expected = pulso && !hero ? Math.min(96, full) : full;
    const split = width > 860 && name !== 'no-media';
    const starts = pulso && split;
    const report = (rule, pass) => {
      if (!pass) {
        problems.push(`${rule}: ${JSON.stringify(row)}`);
      }
    };
    report('HE3-01 computed size and line height', near(row.size, expected) && near(row.ratio, 0.86));
    report('HE3-04 full sibling steps', row.peerSizes.length === 3 && row.peerSizes.every((size) => near(size, full)));
    report(
      'HE3-02 scoped alignment and unchanged geometry',
      row.align === (starts ? 'start' : 'auto') && row.stableGeometry && row.initialOffset >= 0 && row.fits
    );
    if (name === 'wide') {
      report('HE3-02 earlier start than the same centered scene', row.initialOffset === 0 && row.centeredOffset > 0);
    }
    if (name === 'long') {
      report('HE3-02 taller copy does not shift', row.initialOffset === 0 && row.centeredOffset === 0);
    }
    if (!split && name !== 'no-media') {
      report('HE3-02 narrow media remains visually first', row.mediaFirst);
    }
    if (name === 'wide' || name === 'wrapped') {
      report(
        'HE3-03 round independent hit targets and wrap',
        near(row.gap, 12) && row.targets && (name === 'wide' ? row.rows === 1 : row.rows > 1)
      );
    }
  }
  const wide = rows[0];
  console.log(JSON.stringify({ mode, hero: wide, layoutCases: rows.length, wrappedRows: rows[2].rows }));
  assert.equal(problems.length, 0, `Packed ${mode} Hero layout:\n${problems.join('\n')}`);
}

const css = `
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { build, version } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { extractTokenDeclarations, PULSO_SELECTOR, toDeclarationMap } from './token-css.mjs';
import { JSDOM } from ${JSON.stringify(import.meta.resolve('jsdom'))};
import { CountdownActionSample, NowCardSamples } from './consumer.ts';
import { readInstalledUiModules } from './ui-graph.mjs';
const focusShadowDeclaration = ${focusShadowDeclaration};
const uiModules = readInstalledUiModules();
const instances = { react: new Set(), 'react-dom': new Set() };
const result = await build({ configFile: false, logLevel: 'error', build: { cssMinify: false }, plugins: [{
  name: 'consumer-react-instances',
  generateBundle() {
    for (const id of this.getModuleIds()) {
      const match = id.replaceAll('\\\\', '/').match(/^(.*\\/node_modules\\/(react|react-dom))\\//);
      if (match) instances[match[2]].add(realpathSync(match[1]));
    }
  }
}] });
const assets = [result].flat().flatMap((bundle) => bundle.output).filter((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
const emitted = assets.map((asset) => String(asset.source)).join('\\n');
assert.ok(assets.length > 0, 'Vite must emit consumer CSS');
assert.ok(!emitted.includes('@theme'), 'Native consumption must not need Tailwind to interpret @theme');
const countdownHosts = [
  ['wide', 620, 'Jan 2, 2030, 01:01:01 UTC'],
  ['narrow', 160, 'Jan 2, 2030, 01:01:01 UTC'],
  ['long', 160, 'Wednesday, January 2, 2030 at 01:01:01 CoordinatedUniversalTimeWithAnUnbrokenTextSegment']
].map(([id, width, deadlineText]) =>
  '<div data-layout="' + id + '" class="bg-bg-flood text-fg-on-flood" style="width:' + width + 'px">' +
  renderToString(createElement(CountdownActionSample, { deadlineText, id })) + '</div>'
).join('');
writeFileSync('countdown-native.html', '<!doctype html><meta charset="utf-8"><style>' + emitted +
  '</style><button id="before">Before</button>' + countdownHosts);
for (const value of ['--color-ambient-bg', 'forced-colors']) {
  assert.ok(emitted.includes(value), 'Native consumer is missing shipped CSS: ' + value);
}
${assertButtonCSS.toString()}
${assertBadgeCSS.toString()}
assertBadgeCSS(emitted);
${cssBlock.toString()}
${cssRuleOpening.toString()}
${assertGaugeCSS.toString()}
${assertDividerCSS.toString()}
${assertSkeletonCSS.toString()}
${assertIconCSS.toString()}
${assertIconButtonCSS.toString()}
${assertSpinnerCSS.toString()}
${assertLogoCSS.toString()}
${assertStatusDotCSS.toString()}
${assertKbdCSS.toString()}
${assertAvatarCSS.toString()}
${assertSliderCSS.toString()}
${assertRadioGroupCSS.toString()}
${assertSwitchCSS.toString()}
${assertTooltipCSS.toString()}
${assertProgressBarCSS.toString()}
${assertTextareaCSS.toString()}
${assertInputCSS.toString()}
${assertDropzoneCSS.toString()}
${assertAttachmentFieldCSS.toString()}
${assertStatCSS.toString()}
${assertTimelineCSS.toString()}
${assertSectionHeaderCSS.toString()}
${assertDetailHeaderCSS.toString()}
${assertPaginationCSS.toString()}
${assertEmbedCSS.toString()}
${assertSearchTriggerCSS.toString()}
${assertSocialLinksCSS.toString()}
${assertMenuCSS.toString()}
assertMenuCSS(emitted);
${assertSectionShellConsumerCSS.toString()}
assertSectionShellConsumerCSS(emitted);
${assertTabsCSS.toString()}
${assertPullQuoteCSS.toString()}
${assertModuleCardCSS.toString()}
assertModuleCardCSS(emitted);
assert.match(emitted, /\\.bg-surface-2\\s*\\{[^}]*background-color:\\s*var\\(--color-surface-2/);
assert.match(emitted, /\\.py-3\\\\\\.5\\s*\\{[^}]*padding-block:\\s*calc\\(var\\(--(?:space-1|spacing)\\)\\s*\\*\\s*3\\.5\\)/);
assert.match(emitted, /--color-surface-2:\\s*[^;]+;/);
${assertProjectCardCSS.toString()}
assertProjectCardCSS(emitted);
assertIconButtonCSS(emitted);
${assertToggleCSS.toString()}
${assertChipCSS.toString()}
${assertSelectCSS.toString()}
assertSelectCSS(emitted);
${assertCheckboxCSS.toString()}
assertCheckboxCSS(emitted);
assertButtonCSS(emitted);
assertAvatarCSS(emitted);
${assertAppIconCSS.toString()}
assertAppIconCSS(emitted);
assertGaugeCSS(emitted);
${assertTopBarConsumerCSS.toString()}
assertTopBarConsumerCSS(emitted);
assertDividerCSS(emitted, uiModules);
assert.match(
  emitted,
  /\\.min-w-0\\s*\\{[^}]*min-width:\\s*(?:0|0px|var\\(--space-0\\))\\s*;/,
  'Native consumer build must emit the AspectRatio min-width guard without Tailwind'
);
assertSkeletonCSS(emitted);
assertIconCSS(emitted);
assertSpinnerCSS(emitted);
assertLogoCSS(emitted);
assertStatusDotCSS(emitted);
assertKbdCSS(emitted);
assertSliderCSS(emitted);
assertRadioGroupCSS(emitted);
assertSwitchCSS(emitted);
assertTooltipCSS(emitted);
assertProgressBarCSS(emitted);
assertTextareaCSS(emitted);
assertInputCSS(emitted);
assertDropzoneCSS(emitted);
assertAttachmentFieldCSS(emitted);
${assertShortcutRecorderCSS.toString()}
assertShortcutRecorderCSS(emitted);
${assertPhotoFrameCSS.toString()}
assertPhotoFrameCSS(emitted);
${assertPageHeaderCSS.toString()}
assertPageHeaderCSS(emitted);
${assertButtonGroupCSS.toString()}
assertButtonGroupCSS(emitted);
${assertCountdownCSS.toString()}
${assertFieldCSS.toString()}
assertFieldCSS(emitted);
assertCountdownCSS(emitted);
${assertCarouselCSS.toString()}
assertCarouselCSS(emitted);
${assertMeterRowCSS.toString()}
assertMeterRowCSS(emitted);
assertStatCSS(emitted);
assertSectionHeaderCSS(emitted);
assertDetailHeaderCSS(emitted);
assertPaginationCSS(emitted);
assertEmbedCSS(emitted);
${assertListItemCSS.toString()}
assertListItemCSS(emitted);
assertSearchTriggerCSS(emitted);
assertTimelineCSS(emitted);
assertSocialLinksCSS(emitted);
assertTabsCSS(emitted);
${assertNoticeCSS.toString()}
assertNoticeCSS(emitted);
${assertToastCSS.toString()}
assertToastCSS(emitted);
assertPullQuoteCSS(emitted);
assertToggleCSS(emitted);
assertChipCSS(emitted);
${assertLabelCSS.toString()}
assertLabelCSS(emitted);
${assertSurfaceCSS.toString()}
assertSurfaceCSS(emitted);
${assertColorSwatchGroupCSS.toString()}
assertColorSwatchGroupCSS(emitted);
${assertPopoverCSS.toString()}
assertPopoverCSS(emitted);
${assertLinkCSS.toString()}
assertLinkCSS(emitted);
${assertNavListCSS.toString()}
assertNavListCSS(emitted);
${assertLanguageSwitcherCSS.toString()}
assertLanguageSwitcherCSS(emitted);
${assertPanelConsumerCSS.toString()}
assertPanelConsumerCSS(emitted);
${assertConsumerRule.toString()}
${assertTerminalCardConsumerCSS.toString()}
assertTerminalCardConsumerCSS(emitted);
${assertCommunityPulsoCSS.toString()}
assertCommunityPulsoCSS(emitted);
${assertCollapsibleConsumerCSS.toString()}
assertCollapsibleConsumerCSS(emitted);
${assertDialogConsumerCSS.toString()}
assertDialogConsumerCSS(emitted);
${assertIndicatorConsumerCSS.toString()}
assertIndicatorConsumerCSS(emitted);
for (const selector of ['.eg-gauge-arc', '.eg-gauge-center']) assert.ok(emitted.includes(selector), 'Missing shipped selector ' + selector);
const shipped = readFileSync(new URL('./node_modules/@egdev/tokens/dist/tokens.css', import.meta.url), 'utf8');
const inventory = (css, selector) => [...new Set(extractTokenDeclarations(css)
  .filter((entry) => entry.selector === selector).map(({ name }) => name))].sort();
const names = inventory(shipped, null);
const scoped = inventory(shipped, PULSO_SELECTOR);

const typeOverrides = (css) => extractTokenDeclarations(css)
  .filter(({ name, selector }) => selector === PULSO_SELECTOR && (name === '--content-max' || name.startsWith('--text-')))
  .map(({ name, value, conditions }) => [name, value.replace(/\\s+/g, ''), conditions])
  .sort(([first], [second]) => first.localeCompare(second));
const scopedType = typeOverrides(shipped);
// The 33-row budget already includes the four scoped dock declarations and the two TopBar nav-link declarations (#698).
assert.equal(scopedType.length, 33);
assert.deepEqual(scopedType.filter(([name]) => name.startsWith('--text-pulso-nav-link')), [
  ['--text-pulso-nav-link', '15px', []],
  ['--text-pulso-nav-link--font-weight', '600', []]
]);
assert.deepEqual(scopedType.filter(([name]) => name.startsWith('--text-pulso-dock-')), [
  ['--text-pulso-dock-name', '19px', []],
  ['--text-pulso-dock-name--line-height', '22px', []],
  ['--text-pulso-dock-number', '18px', []],
  ['--text-pulso-dock-number--letter-spacing', '.06em', []]
]);
assert.deepEqual(scopedType.filter(([, , conditions]) => conditions.length !== 0), [
  ['--text-title-hero', 'clamp(52px,min(8.5vw,10.5svh),140px)', ['@media (min-width: 961px)']]
]);
assert.deepEqual(scopedType.find(([name]) => name === '--content-max'), ['--content-max', '1200px', []]);
assert.deepEqual(scopedType.find(([name]) => name === '--text-title-section'), ['--text-title-section', 'clamp(40px,5.6vw,64px)', []]);
assert.deepEqual(typeOverrides(emitted), scopedType, 'native consumption must retain approved scoped sizes');

const typography = ${JSON.stringify(typographyNames)};
const partialTypography = ${JSON.stringify(partialTypography)};
// #70 Stat adds --text-display-stat and --text-display-stat-sm with three companions each: 255 + 8 = 263.
// #82 Countdown adds 10 tokens: 263 + 10 = 273.
// #98 PullQuote adds 9 tokens: 273 + 9 = 282.
// #100 D7 adds 1 static breakpoint: 282 + 1 = 283.
// #219 B adds the owner-approved error-vs-focus tokens: 283 + 2 = 285. Unique names: Tailwind
// emits a color-mix() token on two lines (resolved fallback + @supports var-form override).
// #126 D17 adds the owner-approved --container-calendar-grid-stack: 285 + 1 = 286.
// #291 adds the owner-approved SectionShell show halo and three group-edge masks: 286 + 4 = 290.
// Approved ScrollReveal wipe duration adds one root token: 290 + 1 = 291.
// NavList v0.3 adds four static typography declarations: 292 + 4 = 296.
// S9 adds the navigation count size: 296 + 1 = 297.
// #425 adds 14 owner-confirmed semantic role aliases: 297 + 14 = 311.
// #465 adds the owner-approved --gradient-spectrum: 311 + 1 = 312.
// Tabs v0.4 adds the owner-approved --mask-scroll-fade-inline: 312 + 1 = 313.
// Prose v0.1 adds the owner-confirmed --container-prose reading measure (#569): 313 + 1 = 314.
// Field v0.5 adds six approved row typography declarations (#668): 314 + 6 = 320.
// #708 adds nine owner-approved stacking layer tokens: 320 + 9 = 329.
// #726 adds red-250 and #752 adds micro with its three companions: 329 + 1 + 4 = 334.
assert.equal(names.length, 334, 'Packed native artifact must expose 334 variables');
for (const token of names) assert.ok(emitted.includes(token + ':'), 'Missing shipped token definition ' + token);
for (const token of ['--color-surface-0', '--radius-full', '--shadow-well']) assert.ok(emitted.includes('var(' + token + ')'), 'UI must consume shipped token ' + token);
for (const name of typography) {
  for (const field of ['--line-height', '--font-weight', '--letter-spacing']) assert.ok(emitted.includes('--text-' + name + field + ':'), 'Native artifact must expose --text-' + name + field);
}
for (const [name, fields] of Object.entries(partialTypography)) {
  const prefix = '--text-' + name;
  const actual = Object.fromEntries(shipped.split(String.fromCharCode(10)).map((line) => line.trim())
    .filter((line) => line.startsWith(prefix + ':') || line.startsWith(prefix + '--'))
    .map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(prefix.length, colon), line.slice(colon + 1).trim().replace(/;$/, '')];
    }));
  assert.deepEqual(actual, fields, 'Packed native artifact must keep exactly the approved ' + name + ' fields');
  for (const [field, value] of Object.entries(fields)) {
    assert.ok(emitted.includes(prefix + field + ': ' + value + ';'), 'Native consumer must retain ' + prefix + field);
  }
}
assert.ok(emitted.includes('--effect-grid-size: 32px'), 'Native artifact must emit unused effect spacing');
assert.ok(emitted.includes('--spacing-16: var(--space-16)'), 'Native artifact must emit unused spacing aliases');
for (const [name, paths] of Object.entries(instances)) assert.equal(paths.size, 1, 'Consumer bundle must contain one physical ' + name);
const tailwind = await build({ configFile: false, logLevel: 'error', plugins: [tailwindcss({ optimize: false })], build: { cssMinify: false, emptyOutDir: true, outDir: 'dist-tw', rolldownOptions: { input: 'tailwind.css', output: { assetFileNames: 'tailwind.css' } } } });
const twAssets = [tailwind].flat().flatMap((bundle) => bundle.output).filter((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
const twCss = twAssets.map((asset) => String(asset.source)).join(' ');
assert.ok(twAssets.length > 0, 'Tailwind build must emit CSS');
${assertPulsoTopBarCSS.toString()}
assertPulsoTopBarCSS(emitted);
assertPulsoTopBarCSS(twCss);
assert.deepEqual(inventory(emitted, PULSO_SELECTOR), scoped, 'native consumption must retain scoped roles');
assert.deepEqual(inventory(twCss, PULSO_SELECTOR), scoped, 'Tailwind consumption must retain scoped roles');
assert.deepEqual(typeOverrides(twCss), scopedType, 'Tailwind consumption must retain approved scoped sizes');
const nowCardMarkup = renderToString(createElement(NowCardSamples));
const nowCardRoles = [
  ['bg-surface-1', 'background-color', '--color-surface-1'],
  ['bg-surface-0', 'background-color', '--color-surface-0'],
  ['text-heading-small', 'font-size', '--text-heading-small'],
  ['text-body-large', 'font-size', '--text-body-large']
];
const pulsoRoot = ':root[data-eg-register=pulso]';
const pulsoClass = '[' + pulsoRoot + '_&]:';
const nowCardHost = '[data-eg-pulso-glass=bounded]';
const nowCardBackdrop = '[' + pulsoRoot + '_&:is(' + nowCardHost + ',' + nowCardHost + '_*)]:';
const nowCardSupport = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:';
const nowCardCertified = nowCardSupport + nowCardBackdrop;
const nowCardFoot = '[' + pulsoRoot + '_.eg-now-card_&]:';
for (const [mode, css] of [['native', emitted], ['Tailwind', twCss]]) {
  for (const candidate of [
    pulsoClass + 'rotate-180',
    pulsoClass + 'text-[length:var(--text-pulso-dock-name)]',
    pulsoClass + 'text-[length:var(--text-pulso-dock-number)]',
    '[' + pulsoRoot + '_.eg-section-nav_&]:border-alpha-red-22'
  ]) {
    const selector = '.' + candidate.replace(/[^\\w-]/g, '\\\\$&');
    assert.ok(css.includes(selector), mode + ': missing SectionNav contextual selector ' + selector);
  }
  assertConsumerRule(css, pulsoClass + 'bg-primitive-neutral-950', pulsoRoot + ' &', /background-color:\\s*var\\(--color-primitive-neutral-950[,)]/);
  assertConsumerRule(css, nowCardCertified + 'bg-bg-glass', pulsoRoot + ' &:is(' + nowCardHost + ', ' + nowCardHost + ' *)', /background-color:\\s*var\\(--color-bg-glass[,)]/);
  assertConsumerRule(css, nowCardCertified + 'hover:shadow-[var(--shadow-glow-active)]', pulsoRoot + ' &:is(' + nowCardHost + ', ' + nowCardHost + ' *):hover', /--tw-shadow:\\s*var\\(--shadow-glow-active\\)/);
  // #698 S1: reduced transparency restores the opaque fill and forced colors the system paint on the same chain.
  assertConsumerRule(css, '[@media(prefers-reduced-transparency:reduce)]:' + nowCardCertified + 'bg-primitive-neutral-950', pulsoRoot + ' &:is(' + nowCardHost + ', ' + nowCardHost + ' *)', /background-color:\\s*var\\(--color-primitive-neutral-950[,)]/);
  assertConsumerRule(css, 'forced-colors:' + nowCardCertified + 'bg-[color:Canvas]', pulsoRoot + ' &:is(' + nowCardHost + ', ' + nowCardHost + ' *)', /background-color:\\s*Canvas/i);
  assertConsumerRule(css, nowCardFoot + 'bg-transparent', pulsoRoot + ' .eg-now-card &', /background-color:\\s*transparent/);
  assertConsumerRule(css, nowCardFoot + 'border-t-border-subtle', pulsoRoot + ' .eg-now-card &', /border-top-color:\\s*var\\(--color-border-subtle[,)]/);
  // Assert the tonal role bindings independently of the resolved Pulso glass paint.
  for (const [utility, property, name] of nowCardRoles) {
    assert.match(css, new RegExp('[.]' + utility + '\\\\s*[{][^}]*' + property + ':\\\\s*var[(]' + name + '[,)]'), mode + ': ' + utility);
  }
  for (const [root, nested] of [['', ''], ['unknown', ''], ['', 'pulso'], ['pulso', '']]) {
    const register = (value) => value ? ' data-eg-register="' + value + '"' : '';
    const dom = new JSDOM('<html' + register(root) + '><body><main' + register(nested) + '>' + nowCardMarkup + '</main></body></html>');
    try {
      const { document } = dom.window;
      const pulso = root === 'pulso';
      assert.equal(document.documentElement.matches(PULSO_SELECTOR), pulso);
      const tokens = toDeclarationMap(css, { selector: pulso ? PULSO_SELECTOR : null });
      const values = nowCardRoles.map(([, , name]) => {
        const value = tokens.get(name);
        return (value?.startsWith('var(') ? tokens.get(value.slice(4, -1)) : value)?.toLowerCase();
      });
      assert.deepEqual(values, pulso ? ['#200c12', '#13070a', '24px', '20px'] : ['#1b1c20', '#141518', '19.2px', '16px'],
        mode + ': root=' + root + ', nested=' + nested);
      for (const [id, titleStep] of [['now-card', 'text-heading-small'], ['now-card-sm', 'text-body-large']]) {
        const card = document.getElementById(id);
        assert.ok(card.classList.contains('bg-surface-1'));
        const foot = card.querySelector('.eg-now-card__foot');
        assert.ok(foot.classList.contains('bg-surface-0'));
        assert.ok(card.classList.contains(pulsoClass + 'bg-primitive-neutral-950'));
        assert.ok(card.classList.contains(nowCardCertified + 'hover:shadow-[var(--shadow-glow-active)]'));
        assert.ok(foot.classList.contains(nowCardFoot + 'bg-transparent'));
        assert.ok(foot.classList.contains(nowCardFoot + 'border-t-border-subtle'));
        assert.ok(document.getElementById(card.getAttribute('aria-labelledby')).classList.contains(titleStep));
      }
    } finally {
      dom.window.close();
    }
  }
  const references = (name) => [',', ')'].some((ending) => css.includes('var(' + name + ending));
  for (const recipe of ['body-default', 'title-section', 'quote-display', 'countdown-md']) {
    assert.ok(references('--text-' + recipe), mode + ': missing ' + recipe + ' variable reference');
    assert.ok(references('--text-' + recipe + '--line-height'), mode + ': missing ' + recipe + ' companion reference');
  }
}
assert.deepEqual(inventory(twCss, null).filter((name) => scoped.includes(name) && !names.includes(name)), []);
assertCheckboxCSS(twCss);
assertButtonCSS(twCss);
assertBadgeCSS(twCss);
assertAvatarCSS(twCss);
assertAppIconCSS(twCss);
assertGaugeCSS(twCss);
assertDividerCSS(twCss, uiModules);
assert.match(
  twCss,
  /\\.min-w-0\\s*\\{[^}]*min-width:\\s*(?:0|0px|var\\(--space-0\\))\\s*;/,
  'Tailwind consumer must retain the AspectRatio min-width guard'
);
assertSkeletonCSS(twCss);
assertIconCSS(twCss);
assertIconButtonCSS(twCss);
assert.ok(twCss.includes('.size-4\\\\.5'), 'Tailwind consumer must emit the supported container size override');
assert.match(twCss, /width:\\s*calc\\(var\\(--space-1\\)\\s*\\*\\s*4\\.5\\)/, 'Container size must use the spacing scale');
assert.ok(twCss.includes('.text-fg-brand-default'), 'Tailwind consumer must emit the supported inherited color');
assertSpinnerCSS(twCss);
assertLogoCSS(twCss);
assertStatusDotCSS(twCss);
assertKbdCSS(twCss);
assertSliderCSS(twCss);
assertRadioGroupCSS(twCss);
assertSwitchCSS(twCss);
assertTooltipCSS(twCss);
assertProgressBarCSS(twCss);
assertTextareaCSS(twCss);
assertInputCSS(twCss);
assertDropzoneCSS(twCss);
assertAttachmentFieldCSS(twCss);
assertShortcutRecorderCSS(twCss);
assertButtonGroupCSS(twCss);
assertPageHeaderCSS(twCss);
assertCountdownCSS(twCss);
assertFieldCSS(twCss);
assertMeterRowCSS(twCss);
assertStatCSS(twCss);
assertModuleCardCSS(twCss);
assertSectionHeaderCSS(twCss);
assertDetailHeaderCSS(twCss);
assertPaginationCSS(twCss);
assertEmbedCSS(twCss);
assertListItemCSS(twCss);
assertSearchTriggerCSS(twCss);
assertToastCSS(twCss);
assertTimelineCSS(twCss);
assertCarouselCSS(twCss);
assertSocialLinksCSS(twCss);
assertMenuCSS(twCss);
assertTabsCSS(twCss);
assertPullQuoteCSS(twCss);
assertToggleCSS(twCss);
assertChipCSS(twCss);
assertSelectCSS(twCss);
for (const utility of ['.flex-col', '.flex-nowrap', '.flex-row', '.flex-wrap', '.gap-0', '.gap-4', '.gap-6', '.gap-8', '.items-stretch', '.items-start', '.justify-between']) {
  assert.ok(twCss.includes(utility), 'Tailwind consumer must retain layout utility ' + utility);
}
assertSurfaceCSS(twCss);
assertPhotoFrameCSS(twCss);
assertColorSwatchGroupCSS(twCss);
assertPopoverCSS(twCss);
assertLinkCSS(twCss);
assertNavListCSS(twCss);
assertLanguageSwitcherCSS(twCss);
assertPanelConsumerCSS(twCss);
assertTerminalCardConsumerCSS(twCss);
assertCommunityPulsoCSS(twCss);
assertCollapsibleConsumerCSS(twCss);
assertIndicatorConsumerCSS(twCss);
assertLabelCSS(twCss);
for (const selector of ['.eg-gauge-arc', '.eg-gauge-center']) {
  assert.ok(twCss.includes(selector), 'Tailwind consumer must retain shipped UI selector ' + selector);
}
for (const selector of ['.text-fg-secondary', '.bg-bg-surface', '.rounded-xl', '.shadow-edge', '.font-display']) assert.ok(twCss.includes(selector), 'Missing generated utility ' + selector);
for (const name of typography) {
  assert.ok(twCss.includes('.text-' + name), 'Tailwind must emit the text-' + name + ' utility');
  assert.ok(twCss.includes('--tw-leading, var(--text-' + name + '--line-height)'), 'text-' + name + ' must carry line-height');
  assert.ok(twCss.includes('--tw-font-weight, var(--text-' + name + '--font-weight)'), 'text-' + name + ' must carry font-weight');
  assert.ok(twCss.includes('--tw-tracking, var(--text-' + name + '--letter-spacing)'), 'text-' + name + ' must carry letter-spacing');
}
for (const [name, fields] of Object.entries(partialTypography)) {
  const selector = '.text-' + name + ' {';
  const start = twCss.indexOf(selector);
  assert.ok(start >= 0, 'Tailwind must emit the ' + selector + ' utility');
  const end = twCss.indexOf('}', start);
  assert.ok(end > start, 'Tailwind must close the ' + selector + ' utility');
  const rule = twCss.slice(start, end + 1);
  assert.ok(rule.includes('font-size: var(--text-' + name + ')'), 'text-' + name + ' must carry its size');
  for (const [field, property, twProperty] of [
    ['--line-height', 'line-height', '--tw-leading'],
    ['--font-weight', 'font-weight', '--tw-font-weight'],
    ['--letter-spacing', 'letter-spacing', '--tw-tracking']
  ]) {
    const expected = Object.hasOwn(fields, field);
    assert.equal(rule.includes(property + ':'), expected, 'text-' + name + ' must only emit approved ' + property);
    assert.equal(rule.includes(twProperty + ', var(--text-' + name + field + ')'), expected, 'text-' + name + ' must bind approved ' + field);
  }
}
assert.ok(twCss.includes('padding: var(--space-4)'), 'Tailwind must bind p-4 to --space-4');
assert.ok(twCss.includes('padding: var(--space-16)'), 'Tailwind must bind p-16 to --space-16');
assert.ok(twCss.includes('calc(var(--space-1) * 0.5)'), 'Fractional spacing must derive from --space-1');
assert.ok(twCss.includes('calc(var(--space-1) * 9)'), 'Unlisted spacing steps must derive from the base --spacing token');
assert.ok(twCss.includes('--color-ambient-bg:'), 'Static theme must emit unused variables');
assert.ok(!twCss.includes('--color-red-500'), 'Color reset must remove the default palette');
assert.ok(twCss.includes('@layer'), 'Tailwind cascade layers must be present');
// Compile just the shipped styles with each token entry; consumer-generated utilities are checked separately.
for (const mode of ['native', 'tailwind']) {
  const bundle = await build({
    configFile: false,
    logLevel: 'error',
    plugins: mode === 'tailwind' ? [tailwindcss({ optimize: false })] : [],
    build: { write: false, cssMinify: false, rolldownOptions: { input: 'ui-' + mode + '.css' } }
  });
  const output = [bundle].flat().flatMap(({ output }) => output).find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
  assert.ok(output, 'Packaged UI CSS asset for ' + mode);
  assertTopBarConsumerCSS(String(output.source));
}
${measureHero.toString()}
${assertHeroBrowser.toString()}
for (const [mode, stylesheet] of [['native', emitted], ['Tailwind', twCss]]) {
  await assertHeroBrowser(stylesheet, mode);
  const scopedCss = stylesheet.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
  for (const [selector, declaration] of [
    [${JSON.stringify(heroCapSelector)}, /font-size:\\s*min\\(var\\(--text-title-show\\),\\s*var\\(--text-display-show\\)\\)/],
    [${JSON.stringify(heroStartSelector)}, /align-self:\\s*start/]
  ]) {
    const block = cssBlock(scopedCss, cssRuleOpening(selector));
    assert.match(block, declaration, mode + ': incorrect Hero declaration');
  }
}
writeFileSync('footer-native.css', emitted);
writeFileSync('footer-tailwind.css', twCss);
// #780: the shared overlay now has a Pulso canvas override; count it once across support branches.
assert.equal(scoped.length, 93, 'Packed native artifact must expose 93 Pulso roles');
assert.ok(scoped.includes('--color-surface-overlay'), 'Packed native artifact must expose the Pulso overlay override');
assert.deepEqual(scoped.filter((name) => !names.includes(name)), ${JSON.stringify(
  [
    '--color-surface-pulso-card',
    '--container-footer-motto',
    '--shadow-pulso-glow',
    ...Object.keys(pulsoParityTokens)
  ].sort()
)});
for (const sheet of [shipped, emitted, twCss]) {
  const measure = extractTokenDeclarations(sheet).filter(({ name }) => name === '--container-footer-motto');
  assert.deepEqual(measure.map(({ selector, value, conditions }) => [selector, value, conditions]), [[PULSO_SELECTOR, '18ch', []]]);
}
console.log(JSON.stringify({ vite: version, cssAssets: assets.length, cssBytes: emitted.length, nativeTokens: names.length, tailwindAssets: twAssets.length, bundleInstances: { react: 1, 'react-dom': 1 } }));
`;

// Use actual packed React output and both emitted CSS modes. The English fixture is not site copy.
const footerFixture = `
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Footer, FooterBrand, FooterMotto, FooterNavigation, Text } from '@egdev/ui';
const copy = 'We build tools that make room for better ideas.';
const footer = (wrap, label, content) => h(Footer, { wrap, register: wrap ? 'none' : 'grafito' },
  h(FooterMotto, null, h(Text, { variant: 'section' }, content)),
  h(FooterBrand, null, 'Independent project'),
  h(FooterNavigation, { label, items: [{ href: '#current', label: 'Current project', 'aria-current': 'page' }] }));
console.log(renderToStaticMarkup(h('div', { 'data-footer-fixture': '' },
  footer(true, 'Explore', copy),
  footer(false, 'Learn', 'Interdisciplinary tooling for multilingual communities and long-form maintenance.'),
  h(Text, { variant: 'section' }, copy),
  h(FooterMotto, null, h('div', null, h(Text, { variant: 'section' }, copy))))));
`;

function footerMetrics() {
  const root = document.documentElement;
  const rect = (element) => element.getBoundingClientRect();
  const css = (element) => getComputedStyle(element);
  return [...document.querySelectorAll('footer')].map((footer) => {
    const stage = footer.querySelector('.eg-footer__stage');
    const text = stage.firstElementChild;
    const range = document.createRange();
    range.selectNodeContents(text);
    const lines = [...range.getClientRects()];
    const meter = document.createElement('span');
    meter.style.cssText = 'position: absolute; inline-size: 18ch;';
    text.append(meter);
    const cap = rect(meter).width;
    meter.remove();
    return {
      stage: rect(stage).width,
      width: rect(text).width,
      cap,
      max: css(text).maxInlineSize,
      size: css(text).fontSize,
      weight: css(text).fontWeight,
      family: css(text).fontFamily,
      chars: text.textContent.length,
      lines: new Set(lines.map(({ top }) => top)).size,
      overflow: root.scrollWidth > root.clientWidth || lines.some(({ right }) => right > rect(stage).right + 1),
      fullWidth: Math.abs(rect(footer).width - root.clientWidth) < 1,
      wrapped: footer.firstElementChild.classList.contains('eg-footer__wrap'),
      tracks: css(footer.querySelector('.eg-footer__grid')).gridTemplateColumns.split(' ').length,
      hairlines: ['borderTopStyle', 'borderBottomStyle'].every((side) => css(footer)[side] === 'solid'),
      natural: css(footer).minHeight === '0px' && css(text).overflow === 'visible',
      paint: css(footer).backgroundColor
    };
  });
}

async function checkFooterBrowser(context, directory, fixture, html) {
  await withPilotBrowser(directory, async ({ page, evaluate, product }) => {
    const { frameTree } = await page('Page.getFrameTree');
    const resize = (width, height) =>
      page('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false
      });
    const measure = () => evaluate(`(${footerMetrics})()`);
    const setRegister = (value) => evaluate(`document.documentElement.dataset.egRegister = '${value}'`);
    await page('DOM.enable');
    await page('CSS.enable');
    for (const mode of ['native', 'tailwind']) {
      const sheet = readFileSync(join(fixture, `footer-${mode}.css`), 'utf8');
      await resize(1440, 900);
      await page('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: `<!doctype html><style>${sheet}</style><style>body{margin:0}</style>${html}`
      });
      const app = await measure();
      await context.test(`${mode} FT5-03: no cap without a root opt-in`, async () => {
        assert.equal(app[0].max, 'none');
        assert.equal(app[0].width, app[0].stage);
        assert.equal(app[0].size, '51.2px');
        const withoutUtility = await evaluate(`(() => {
          const stages = [...document.querySelectorAll('.eg-footer__stage')];
          const classes = stages.map((stage) => stage.className);
          for (const stage of stages) {
            for (const token of [...stage.classList]) {
              if (token.includes('--container-footer-motto')) stage.classList.remove(token);
            }
          }
          const result = (${footerMetrics})();
          stages.forEach((stage, index) => { stage.className = classes[index]; });
          return result;
        })()`);
        assert.deepEqual(withoutUtility, app, 'default geometry and paint are unchanged by the inert class');
        await setRegister('future');
        assert.deepEqual(await measure(), app);
        await evaluate(`delete document.documentElement.dataset.egRegister;
          document.body.dataset.egRegister = 'pulso';
          document.body.style.setProperty('--container-footer-motto', '18ch')`);
        assert.deepEqual(await measure(), app);
        await evaluate(`delete document.body.dataset.egRegister;
          document.body.style.removeProperty('--container-footer-motto')`);
        await setRegister('pulso');
        const [wide] = await measure();
        assert.ok(wide.width < wide.stage, 'only a root opt-in narrows the motto');
        assert.deepEqual(
          await evaluate(`[...document.querySelectorAll('[data-footer-fixture] > .eg-text, [data-footer-fixture] > .eg-footer__stage .eg-text')]
          .map((node) => getComputedStyle(node).maxInlineSize)`),
          ['none', 'none']
        );
      });
      await setRegister('pulso');
      await evaluate('document.fonts.ready.then(() => true)');
      await context.test(`${mode} FT5-01: 64px and three natural lines`, async () => {
        const [wide, unwrapped] = await measure();
        const { root } = await page('DOM.getDocument');
        const { nodeId } = await page('DOM.querySelector', { nodeId: root.nodeId, selector: 'footer .eg-text' });
        const { fonts } = await page('CSS.getPlatformFontsForNode', { nodeId });
        context.diagnostic(
          `${product} ${mode} 1440x900: ${wide.chars} chars, ${wide.family} / ${fonts.map((font) => font.familyName).join(', ')}, ${wide.size}/${wide.weight}, cap ${wide.cap}px, width ${wide.width}px, ${wide.lines} lines`
        );
        assert.equal(wide.size, '64px');
        assert.equal(wide.stage, 1200 - 2 * 40, 'The same capped wrapper subtracts two Pulso gutters');
        assert.ok(Math.abs(wide.width - wide.cap) < 1);
        assert.equal(wide.lines, 3);
        assert.ok(wide.natural && unwrapped.natural);
        assert.equal(wide.paint, 'rgba(0, 0, 0, 0)');
        assert.notEqual(unwrapped.paint, wide.paint);
      });
      await context.test(`${mode} FT5-02/04: narrow reflow, wrap, grid and targets`, async () => {
        for (const width of [320, 390, 860, 861]) {
          await resize(width, 844);
          const layout = await measure();
          assert.deepEqual(
            layout.map(({ wrapped }) => wrapped),
            [true, false]
          );
          for (const item of layout) {
            assert.notEqual(item.max, 'none', 'Pulso applies the available-width constraint');
            assert.ok(Math.abs(item.width - Math.min(item.cap, item.stage)) < 1);
            assert.equal(item.tracks, width <= 860 ? 2 : 3);
            assert.ok(!item.overflow && item.fullWidth && item.hairlines && item.natural);
          }
        }
        await resize(390, 844);
        await evaluate("document.documentElement.style.setProperty('--container-footer-motto', 'initial')");
        for (const item of await measure()) {
          assert.equal(item.width, item.stage);
        }
        await evaluate("document.documentElement.style.removeProperty('--container-footer-motto')");
        const key = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 };
        await page('Input.dispatchKeyEvent', { ...key, type: 'rawKeyDown' });
        await page('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
        assert.deepEqual(
          await evaluate(`(() => {
          const link = document.querySelector('nav a');
          const {x, y, width, height} = link.getBoundingClientRect();
          return [link.textContent, link.getAttribute('aria-current'), link.classList.contains('text-fg-default'),
            link.matches(':focus-visible'), width >= 44 && height >= 44,
            document.elementFromPoint(x + width / 2, y + height / 2)?.closest('a') === link];
        })()`),
          ['Current project', 'page', true, true, true, true]
        );
      });
    }
  });
}

// This separate document uses the packed CSS unchanged and hydrates the very same React markup.
const sectionNavFixture = `
import { createElement as h, useEffect, useState } from 'react';
import { SectionNav } from '@egdev/ui';

const items = [
  { id: 'one', label: 'Overview', href: '#one' },
  { id: 'two', label: 'Field notes', href: '#two' },
  { id: 'three', label: 'Resources for ongoing collaboration and documentation', href: '#three' }
];
export function Dock() {
  const [id, setId] = useState('three');
  const [single, setSingle] = useState(false);
  const [value, setValue] = useState(50);
  useEffect(() => {
    document.body.dataset.ready = 'true';
    window.dispatchEvent(new Event('section-nav-ready'));
  }, []);
  const rows = single ? items.slice(0, 1) : items;
  const index = rows.findIndex((item) => item.id === id);
  const current = rows[index];
  const next = index < 0 ? undefined : rows[(index + 1) % rows.length];
  const button = (text, action) => h('button', { type: 'button', onClick: action }, text);
  return h('main', null,
    button('First', () => { setSingle(false); setId('one'); }),
    button('Middle', () => setId('two')),
    button('Single', () => { setSingle(true); setId('one'); }),
    button('Unmatched', () => { setSingle(false); setId('missing'); }),
    button('Progress', () => setValue(75)),
    h('p', null, 'Page progress: ' + value + '%'),
    ...items.map((item) => h('p', { key: item.id, id: item.id }, item.label)),
    h(SectionNav, {
      label: 'Page sections',
      disclosureLabel: current
        ? String(index + 1).padStart(2, '0') + ' ' + current.label + ' — show section index'
        : 'Explore page sections',
      nextLabel: next ? 'Go to ' + next.label : 'Next section',
      items: rows, activeId: id, value
    })
  );
}
`;

const buildSectionNavFixture = `
import { copyFileSync, writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { build } from 'vite';
import { Dock } from './section-nav-fixture.mjs';

await build({
  configFile: false, envDir: false, logLevel: 'error',
  build: {
    outDir: 'section-nav-preview',
    rolldownOptions: { input: 'section-nav-client.mjs', output: { entryFileNames: 'client.js' } }
  }
});
for (const [source, target] of [
  ['@egdev/tokens/tokens.css', 'tokens.css'], ['@egdev/ui/styles.css', 'ui.css']
]) {
  copyFileSync(new URL(import.meta.resolve(source)), 'section-nav-preview/' + target);
}
const markup = renderToString(createElement(Dock));
for (const [file, attributes, bodyAttribute, hydrate] of [
  ['default', '', '', true],
  ['unknown', ' data-eg-register="other"', ' data-eg-register="pulso"', true],
  ['pulso', ' data-eg-register="pulso" dir="rtl"', '', true],
  ['bounded', ' data-eg-register="pulso" data-eg-pulso-glass="bounded" dir="rtl"', '', true],
  ['static', ' data-eg-register="pulso"', '', false]
]) {
  writeFileSync('section-nav-preview/' + file + '.html',
    '<!doctype html><html lang="en"' + attributes + '><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="ui.css">' +
    '<style>body { background: ' + (file === 'bounded' ? 'rgb(20,20,20)' : 'var(--color-primitive-white)') + '; }</style></head>' +
    '<body' + bodyAttribute + '><div id="sample">' + markup + '</div>' +
    (hydrate ? '<script type="module" src="client.js"></script>' : '') + '</body></html>');
}
`;

async function checkSectionNavBrowser({ page, evaluate, product }, origin, context) {
  const load = (file) =>
    evaluate(`new Promise(resolve => {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', resolve, { once: true });
      } else {
        resolve();
      }
    }).then(() => new Promise(resolve => {
      const probe = document.createElement('iframe');
      probe.id = 'probe';
      probe.width = '780';
      probe.height = '560';
      probe.onload = () => {
        if (${file === 'static'} || probe.contentDocument.body.dataset.ready) resolve(true);
        else probe.contentWindow.addEventListener('section-nav-ready', () => resolve(true), { once: true });
      };
      probe.src = ${JSON.stringify(`${origin}/${file}.html`)};
      document.getElementById('probe')?.remove();
      document.body.append(probe);
    }))`);
  await page('Page.navigate', { url: `${origin}/host.html` });
  const inFrame = (action, ...args) =>
    evaluate(`(${action})(document.getElementById('probe').contentWindow, ...${JSON.stringify(args)})`);
  const paint = (compact) =>
    inFrame((frame, compact) => {
      frame.frameElement.style.width = compact + 'px';
      const nav = frame.document.querySelector('nav[aria-label="Page sections"]');
      const trigger = nav.querySelector('button');
      const next = nav.querySelector('a');
      const label = [...trigger.querySelectorAll('span')].find((span) => span.textContent.length > 2);
      const style = (element) => frame.getComputedStyle(element);
      const box = (element) => element.getBoundingClientRect();
      return {
        label: label?.textContent,
        labelDisplay: label ? style(label).display : null,
        type: label ? style(label).fontSize : null,
        numberType: style(trigger.firstElementChild).fontSize,
        chevron: style(trigger.querySelector('svg')).display,
        arrow: next ? style(next.querySelector('svg')).rotate : null,
        href: next?.getAttribute('href') ?? null,
        minHeight: style(trigger.parentElement).minHeight,
        shellOverflow: style(trigger.parentElement).overflow,
        progressOverflow: style(trigger.parentElement.querySelector('.eg-progress').parentElement).overflow,
        targetsFit: [trigger, next].filter(Boolean).every((part) => box(part).width >= 44 && box(part).height >= 44),
        inViewport: box(nav).left >= 0 && box(nav).right <= frame.innerWidth,
        noOverflow: frame.document.documentElement.scrollWidth <= frame.innerWidth,
        compact: frame.matchMedia('(width <= 520px)').matches
      };
    }, compact);
  const frameTick = () => inFrame((frame) => new Promise((resolve) => frame.requestAnimationFrame(resolve)));
  const click = async (name) => {
    await inFrame((frame, name) => {
      [...frame.document.querySelectorAll('main > button')].find((el) => el.textContent === name).click();
    }, name);
    await frameTick();
  };
  const open = async () => {
    await inFrame((frame) => frame.document.querySelector('nav button').click());
    await frameTick();
    return inFrame((frame) => {
      const dialog = frame.document.querySelector('[role="dialog"]');
      const style = frame.getComputedStyle(dialog);
      const active = frame.getComputedStyle(dialog.querySelector('[aria-current="location"]'));
      return {
        portalled: !dialog.closest('nav'),
        fill: style.backgroundColor,
        rim: style.borderTopColor,
        blur: style.backdropFilter,
        shadow: style.boxShadow,
        radius: style.borderTopLeftRadius,
        padding: style.padding,
        active: active.backgroundColor,
        label: dialog.getAttribute('aria-label'),
        modal: dialog.getAttribute('aria-modal'),
        rows: [...dialog.querySelectorAll('ol li a')].map((link) => {
          const [pixel, position, label] = link.children;
          return [
            link.textContent,
            link.getAttribute('aria-current'),
            frame.getComputedStyle(pixel).display,
            frame.getComputedStyle(position).position,
            frame.getComputedStyle(label).textTransform,
            frame.getComputedStyle(link).textDecorationLine,
            frame.getComputedStyle(link).minHeight,
            link.getBoundingClientRect().height
          ];
        })
      };
    });
  };
  context.diagnostic(product);
  await context.test('SN4-01: the initial document opt-in styles the dock before hydration', async () => {
    await load('static');
    const beforeHydration = await paint(780);
    assert.deepEqual(
      [beforeHydration.chevron, beforeHydration.type, beforeHydration.numberType, beforeHydration.arrow],
      ['none', '19px', '18px', '180deg']
    );
  });
  await context.test('SN4-03/06: plain Pulso index, unchanged app index and dock', async () => {
    for (const register of ['default', 'unknown', 'pulso']) {
      await load(register);
      const pulso = register === 'pulso';
      const dock = await paint(780);
      const panel = await open();
      if (!pulso) {
        assert.deepEqual([dock.type, dock.arrow, dock.chevron], ['11.2px', 'none', 'block']);
      } else {
        const { frameTree } = await page('Page.getFrameTree');
        const { nodes } = await page('Accessibility.getFullAXTree', { frameId: frameTree.childFrames[0].frame.id });
        const linkNames = nodes.filter(({ role }) => role?.value === 'link').map(({ name }) => name?.value);
        assert.deepEqual(
          linkNames.filter((name) => /^\d{2} /.test(name)),
          panel.rows.map(([name]) => name)
        );
      }
      assert.equal(panel.portalled, true);
      assert.equal(panel.label, 'Page sections');
      assert.equal(panel.modal, null);
      assert.deepEqual(
        panel.rows.map(([name, current]) => [name, current]),
        [
          ['01 Overview', null],
          ['02 Field notes', null],
          ['03 Resources for ongoing collaboration and documentation', 'location']
        ]
      );
      for (const [index, [, , pixel, position, casing, decoration, minHeight, height]] of panel.rows.entries()) {
        // #698 S6: the Pulso row shows its Pixel and zone number as Grafito does.
        assert.equal(pixel, 'block');
        assert.equal(position, 'static');
        assert.equal(casing, pulso ? 'none' : 'uppercase');
        assert.equal(decoration, index === 2 ? 'underline' : 'none');
        // #698 S6, L4: without a fine pointer (headless Chrome reports none) the Pulso row keeps the 56px minimum,
        // and its insets sit inside it (border-box) with no reset in this document; Grafito rows are unchanged.
        assert.equal(minHeight, pulso ? '56px' : '44.8px');
        assert.ok(Math.abs(height - (pulso ? 56 : 44.8)) < 0.1, register + ' row ' + index + ' is ' + height + 'px');
      }
      const escapeKey = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
      await page('Input.dispatchKeyEvent', { type: 'keyDown', ...escapeKey });
      await page('Input.dispatchKeyEvent', { type: 'keyUp', ...escapeKey });
      await frameTick();
      assert.equal(
        await inFrame((frame) => {
          const doc = frame.document;
          return !doc.querySelector('[role="dialog"]') && doc.activeElement === doc.querySelector('nav button');
        }),
        true
      );
    }
  });
  await context.test('SN4-02: direction changes without changing native destinations', async () => {
    for (const file of ['default', 'pulso']) {
      await load(file);
      for (const [action, href, wrap] of [
        ['', '#one', true],
        ['First', '#two', false],
        ['Middle', '#three', false],
        ['Single', '#one', true]
      ]) {
        if (action) {
          await click(action);
        }
        const dock = await paint(780);
        assert.equal(dock.href, href);
        assert.equal(dock.arrow, file === 'pulso' && wrap ? '180deg' : 'none');
      }
      await click('Unmatched');
      const dock = await paint(780);
      assert.equal(dock.href, null);
      assert.equal(dock.label === 'Explore page sections' && dock.labelDisplay !== 'none', file === 'pulso');
    }
  });
  await context.test('SN4-04: inclusive type/geometry and long RTL reflow at tight widths', async () => {
    await load('pulso');
    await page('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    // 512/256 CSS px also exercise reflow equivalent to 200%/400% of a 1024px-wide window.
    for (const width of [519, 520, 521, 519.5, 520.5, 512, 320, 256]) {
      const dock = await paint(width);
      assert.deepEqual([dock.type, dock.numberType], dock.compact ? ['16px', '16px'] : ['19px', '18px'], String(width));
      assert.equal(dock.minHeight, dock.compact ? '46px' : '52px');
      assert.equal(dock.targetsFit && dock.inViewport && dock.noOverflow, true, String(width));
      assert.deepEqual([dock.shellOverflow, dock.progressOverflow], ['visible', 'hidden']);
      if (Number.isInteger(width)) {
        assert.equal(dock.compact, width <= 520);
      }
    }
    await page('Emulation.setTouchEmulationEnabled', { enabled: false });
  });
  await context.test('SN5: opaque dock fallback and bounded pill/list paint with reduced preferences', async () => {
    await load('pulso');
    const dockPaint = () =>
      inFrame((frame) => {
        const trigger = frame.document.querySelector('nav button');
        const pill = frame.getComputedStyle(trigger.parentElement);
        const name = frame.getComputedStyle(
          [...trigger.querySelectorAll('span')].find((part) => part.textContent.length > 2)
        );
        trigger.focus();
        const focus = frame.getComputedStyle(trigger);
        const canvas = frame.document.createElement('canvas').getContext('2d');
        const luminance = (color, base) => {
          canvas.clearRect(0, 0, 1, 1);
          canvas.fillStyle = base;
          canvas.fillRect(0, 0, 1, 1);
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
          const [red, green, blue] = Array.from(canvas.getImageData(0, 0, 1, 1).data, (byte) => {
            const value = byte / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          });
          return red * 0.2126 + green * 0.7152 + blue * 0.0722;
        };
        // Each fixture uses a uniform backdrop; composite the actual fill on that backdrop.
        const backdrop = frame.getComputedStyle(frame.document.body).backgroundColor;
        const background = luminance(pill.backgroundColor, backdrop);
        const contrast = (color) => {
          const foreground = luminance(color, backdrop);
          return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
        };
        return {
          rim: pill.borderTopColor,
          fill: pill.backgroundColor,
          blur: pill.backdropFilter,
          shadow: pill.boxShadow,
          motion: name.transitionProperty,
          focus: focus.boxShadow,
          focusOutline: focus.outlineStyle,
          textContrast: Math.min(
            contrast(name.color),
            contrast(frame.getComputedStyle(trigger.firstElementChild).color)
          ),
          controlContrast: contrast(frame.getComputedStyle(trigger.nextElementSibling).color),
          focusContrast: contrast(focus.getPropertyValue('--color-focus-ring'))
        };
      });
    const { rim, fill, blur, shadow, motion, focus, textContrast, controlContrast, focusContrast } = await dockPaint();
    assert.equal(rim, 'rgba(255, 0, 54, 0.22)');
    assert.equal(fill, 'rgb(10, 10, 10)');
    assert.equal(blur, 'none');
    const visibleShadows = (value) =>
      value
        .split(/,(?![^()]*\))/)
        .map((layer) => layer.trim())
        .filter((layer) => layer !== 'none' && !layer.startsWith('rgba(0, 0, 0, 0)'));
    const elevation = 'rgba(0, 0, 0, 0.55) 0px 12px 40px 0px';
    assert.deepEqual(visibleShadows(shadow), [elevation], 'Opaque pill keeps elevation, not glow');
    assert.match(motion, /opacity.*translate/);
    assert.deepEqual(
      focus
        .split(/,(?![^()]*\))/)
        .slice(-2)
        .map((layer) => layer.trim()),
      ['rgb(0, 0, 0) 0px 0px 0px 2px', 'rgb(255, 255, 255) 0px 0px 0px 4px']
    );
    assert.ok(textContrast >= 4.5, `small text: ${textContrast}:1`);
    assert.ok(controlContrast >= 3, `arrow: ${controlContrast}:1`);
    assert.ok(focusContrast >= 3, `focus: ${focusContrast}:1`);
    const opaqueList = await open();
    assert.deepEqual([opaqueList.fill, opaqueList.blur], ['rgb(10, 10, 10)', 'none']);
    await load('bounded');
    const bounded = await dockPaint();
    assert.deepEqual(
      [bounded.rim, bounded.fill, bounded.blur],
      ['rgba(255, 0, 54, 0.22)', 'rgba(10, 10, 10, 0.86)', 'blur(16px)']
    );
    assert.deepEqual(visibleShadows(bounded.shadow), [elevation, 'rgba(255, 0, 54, 0.15) 0px 4px 20px 0px']);
    assert.ok(bounded.textContrast >= 4.5 && bounded.controlContrast >= 3 && bounded.focusContrast >= 3);
    const list = await open();
    assert.deepEqual(
      [list.fill, list.rim, list.blur, list.radius, list.padding, list.active],
      ['rgba(10, 10, 10, 0.92)', 'rgba(255, 0, 54, 0.22)', 'blur(16px)', '20px', '8px', 'rgba(255, 0, 54, 0.12)']
    );
    assert.deepEqual(visibleShadows(list.shadow), ['rgba(0, 0, 0, 0.7) 0px 20px 50px 0px']);
    const opened = await dockPaint();
    assert.equal(opened.rim, 'rgba(255, 0, 54, 0.45)');
    assert.deepEqual(visibleShadows(opened.shadow), [elevation, 'rgba(255, 0, 54, 0.3) 0px 8px 30px 0px']);
    await load('pulso');
    const nameMotion = (wait = false) =>
      inFrame(async (frame, wait) => {
        const name = frame.document.querySelector('nav button span:last-of-type');
        const animations = name.getAnimations();
        if (wait) {
          await Promise.all(animations.map((animation) => animation.finished));
        }
        return animations.map((animation) => animation.transitionProperty).sort();
      }, wait);
    await nameMotion(true);
    await click('Progress');
    assert.deepEqual(await nameMotion(), []);
    await click('First');
    assert.deepEqual(await nameMotion(), ['opacity', 'translate']);
    await load('bounded');
    await page('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-reduced-motion', value: 'reduce' },
        { name: 'prefers-reduced-transparency', value: 'reduce' }
      ]
    });
    const reduced = await dockPaint();
    assert.equal(reduced.fill, 'rgb(10, 10, 10)');
    assert.equal(reduced.blur, 'none');
    assert.deepEqual(visibleShadows(reduced.shadow), [elevation]);
    assert.doesNotMatch(reduced.motion, /opacity|translate/);
    assert.equal((await paint(780)).arrow, '180deg');
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    assert.equal((await dockPaint()).focusOutline, 'solid');
    await page('Emulation.setEmulatedMedia', { features: [] });
  });
  await context.test('SN4-04: nonzero safe insets retain dock placement and width', async () => {
    await page('Emulation.setDeviceMetricsOverride', { width: 390, height: 700, deviceScaleFactor: 1, mobile: true });
    const insets = { left: 16, right: 24, bottom: 32 };
    await page('Emulation.setSafeAreaInsetsOverride', { insets });
    await page('Page.navigate', { url: `${origin}/static.html` });
    const result = await evaluate(`(async () => {
      if (document.readyState !== 'complete') {
        await new Promise(resolve => addEventListener('load', resolve, { once: true }));
      }
      const nav = document.querySelector('nav');
      const style = getComputedStyle(nav);
      const gutter = parseFloat(style.getPropertyValue('--space-6'));
      const box = nav.getBoundingClientRect();
      return { gutter, right: parseFloat(style.right), bottom: parseFloat(style.bottom), left: box.left };
    })()`);
    assert.equal(result.right, result.gutter + insets.right);
    assert.equal(result.bottom, result.gutter + insets.bottom);
    assert.ok(result.left >= result.gutter + insets.left - 0.1);
  });
}

async function openFieldPage({ page, evaluate }, url, selector, count = 1) {
  await page('Page.navigate', { url });
  await evaluate(`(async () => {
    const deadline = performance.now() + 8000;
    while (location.href !== ${JSON.stringify(url)} || document.querySelectorAll(${JSON.stringify(selector)}).length < ${count}) {
      if (performance.now() > deadline) throw new Error('Field fixture did not mount: ' + location.href);
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    await document.fonts.ready;
  })()`);
}

async function checkSizedSwitches(driver) {
  const sizes = await driver.evaluate(`(async () => {
    const [sm, lg] = document.querySelectorAll('#consumer-switch-sizes [role=switch]');
    const measure = (node) => [node.getBoundingClientRect().width, node.getBoundingClientRect().height].map(px => +px.toFixed(1));
    const label = lg.labels[0];
    const column = getComputedStyle(lg.closest('.eg-field')).gridTemplateColumns.split(' ').at(-1);
    const fits = label.getBoundingClientRect().right <= lg.getBoundingClientRect().left;
    const before = measure(lg);
    const state = lg.getAttribute('aria-checked');
    label.click();
    await new Promise(resolve => requestAnimationFrame(resolve));
    return [sm.getAttribute('aria-label'), measure(sm), label.textContent, fits, +parseFloat(column).toFixed(1),
      before, measure(lg), state, lg.getAttribute('aria-checked')];
  })()`);
  assert.deepEqual(sizes.slice(0, 5), ['Compact alerts', [22.4, 12.8], 'Publish release notifications', true, 35.2]);
  assert.deepEqual(sizes.slice(5), [[35.2, 19.2], [35.2, 19.2], 'false', 'true']);
}

async function checkScopedFieldRows(driver, origin, context) {
  await openFieldPage(driver, `${origin}/index.html`, '#consumer-field-row-scale .eg-switch', 8);
  const { switches: samples, sliders } = await driver.evaluate(`(async () => {
    document.documentElement.removeAttribute('data-eg-register'); // Keep the other probes in Pulso.
    await document.fonts.ready;
    // Checked thumbs transition their register-dependent travel. Read the settled Grafito geometry.
    const rows = document.getElementById('consumer-field-row-scale');
    await Promise.all(rows.getAnimations({ subtree: true }).map(animation => animation.finished));
    const type = 'fontSize lineHeight fontWeight fontFamily letterSpacing color';
    const control = type + ' width height insetInlineStart top translate backgroundColor backgroundImage border borderRadius boxShadow';
    const styles = (node, properties) => properties.split(' ').map(name => getComputedStyle(node)[name]);
    const read = row => {
      const [label, hint, track] = row.querySelectorAll('.eg-label, .eg-field-message, .eg-switch');
      return {
        semantics: [getComputedStyle(track).direction + '/' + track.getAttribute('aria-checked'),
          label.control === track && label.textContent,
          hint.id && track.getAttribute('aria-describedby') === hint.id && hint.textContent],
        text: [styles(label, type), styles(hint, type)],
        parts: [styles(track, control), styles(track.firstElementChild, control)]
      };
    };
    const readSlider = row => {
      const label = row.querySelector('.eg-label');
      const readout = row.querySelector('output.eg-field-readout');
      const hint = row.querySelector('.eg-field-message');
      const slider = row.querySelector('.eg-slider');
      const track = slider.firstElementChild;
      const thumb = slider.querySelector('[role="slider"]');
      return {
        text: [label, readout, hint].map(part => styles(part, type)),
        parts: [slider, track, track.firstElementChild, thumb].map(part => styles(part, control))
      };
    };
    return {
      switches: [...document.querySelectorAll('#consumer-field-row-scale > div')].map(pair => [...pair.children].map(read)),
      sliders: [...document.querySelectorAll('#consumer-field-slider-row-scale > .eg-field')].map(readSlider)
    };
  })()`);
  context.diagnostic(driver.product);
  const states = ['ltr/false', 'ltr/true', 'rtl/false', 'rtl/true'];
  const expectedType = [
    ['11.2px', 13.44, '500'],
    ['11.2px', 13.44, '400'],
    ['15px', 20.25, '500'],
    ['13px', 18.85, '400']
  ];
  const paint = (row) => row.text.map((part) => part.slice(3));
  assert.equal(samples.length, states.length);
  for (const [i, [plain, scoped]] of samples.entries()) {
    const state = states[i];
    const expected = [state, 'Updates', 'Receive release news'];
    assert.deepEqual([plain.semantics, scoped.semantics], [expected, expected]);
    const [track, thumb] = plain.parts;
    const geometry = [...track.slice(6, 8), ...thumb.slice(6, 11)].map((value) => +(parseFloat(value) || 0).toFixed(1));
    assert.deepEqual(geometry, [28.8, 16, 11.2, 11.2, 1.6, 1.6, [0, 12.8, 0, -12.8][i]], state);
    assert.deepEqual(scoped.parts, plain.parts, `${state}: unchanged track and thumb`);
    assert.deepEqual(paint(scoped), paint(plain), state);
    for (const [part, [size, leading, weight]] of expectedType.entries()) {
      const [actualSize, actualLeading, actualWeight] = [...plain.text, ...scoped.text][part];
      assert.deepEqual([actualSize, actualWeight], [size, weight], `${state}: row typography`);
      assert.ok(Math.abs(parseFloat(actualLeading) - leading) < 0.02, `${state}: leading ${actualLeading}`);
    }
  }
  assert.equal(sliders.length, 2);
  const [plainSlider, scopedSlider] = sliders;
  assert.deepEqual(
    scopedSlider.text.map(([size, , weight]) => [size, weight]),
    [
      ['15px', '500'], // label
      ['15px', '500'], // readout
      ['13px', '400'] // message
    ]
  );
  assert.deepEqual(paint(scopedSlider), paint(plainSlider), 'unchanged stacked text paint');
  assert.deepEqual(scopedSlider.parts, plainSlider.parts, 'unchanged Slider root, track, range and thumb');
  await context.test('Sized Switches fit a narrow Field row with native CSS', () => checkSizedSwitches(driver));
}

async function checkFieldStories(driver, origin, context) {
  const { page, evaluate, product } = driver;
  await page('Emulation.setDeviceMetricsOverride', { width: 600, height: 720, deviceScaleFactor: 1, mobile: false });
  const load = (name, selector, count) =>
    openFieldPage(driver, `${origin}/iframe.html?id=molecules-field--${name}&viewMode=story`, selector, count);
  for (const name of ['with-input', 'trailing-switch']) {
    await load(name, '#storybook-root .eg-label');
    const type = await evaluate(
      `((s) => [s.fontSize, s.fontWeight])(getComputedStyle(document.querySelector('.eg-label')))`
    );
    assert.deepEqual(type, ['11.2px', name === 'with-input' ? '600' : '500'], name);
  }
  await load('trailing-row-scale', '.settings-row.eg-field', 2);
  for (const dir of ['ltr', 'rtl']) {
    const selector = `[dir="${dir}"] .settings-row.eg-field`;
    const [fits, size, hintSize, x, y] = await evaluate(`(() => {
      const field = document.querySelector(${JSON.stringify(selector)});
      const [label, hint, track] = field.querySelectorAll('.eg-label, .eg-field-message, .eg-switch');
      const control = track.getBoundingClientRect(), bounds = field.getBoundingClientRect(), box = label.getBoundingClientRect();
      const direction = getComputedStyle(field).direction;
      const fits = bounds.width < 200 && direction === ${JSON.stringify(dir)} && [label, hint].every(part => {
        const range = document.createRange();
        range.selectNodeContents(part);
        return part.offsetHeight > parseFloat(getComputedStyle(part).lineHeight) &&
          [...range.getClientRects()].every(r => r.left >= bounds.left && r.right <= bounds.right &&
            (direction === 'rtl' ? r.left >= control.right : r.right <= control.left));
      });
      return [fits, getComputedStyle(label).fontSize, getComputedStyle(hint).fontSize, box.x + box.width / 2, box.y + box.height / 2];
    })()`);
    assert.deepEqual([fits, size, hintSize], [true, '15px', '13px'], `${dir}: scope, wrap and logical placement`);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await page('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
    const switchSelector = JSON.stringify(`${selector} .eg-switch[aria-checked="true"]`);
    assert.equal(await evaluate(`document.activeElement.matches(${switchSelector})`), true, dir);
  }
  await page('DOM.enable');
  await page('CSS.enable');
  const { root: dom } = await page('DOM.getDocument');
  const { nodeId } = await page('DOM.querySelector', { nodeId: dom.nodeId, selector: '.settings-row .eg-label' });
  const { fonts } = await page('CSS.getPlatformFontsForNode', { nodeId });
  const conditions = await evaluate(`[
    innerWidth, innerHeight, devicePixelRatio, document.documentElement.dataset.egRegister ?? 'grafito',
    ...['prefers-reduced-motion: reduce', 'prefers-reduced-transparency: reduce', 'forced-colors: active']
      .map(feature => matchMedia('(' + feature + ')').matches)]`);
  context.diagnostic(
    `Built Storybook iframe; ${product}; viewport/DPR/theme/reduced motion/transparency/forced colors: ${JSON.stringify(conditions)}; fonts: ${fonts.map(({ familyName }) => familyName).join(', ')}`
  );
}

const fieldStorybook = join(root, 'storybook-static');
const missingFieldStory = !existsSync(join(fieldStorybook, 'iframe.html')) && 'Run pnpm storybook-build first';
const skipFieldStory = (!existsSync(chromePath) && 'Chrome not installed') || missingFieldStory;
test('Field row-scale Storybook in LTR and RTL', { skip: skipFieldStory }, async (context) => {
  const temporary = mkdtempSync(join(tmpdir(), 'egdev-field-storybook-'));
  context.after(() => rmSync(temporary, { recursive: true, force: true }));
  await withBuiltDocs(fieldStorybook, (origin) =>
    withPilotBrowser(temporary, (driver) => checkFieldStories(driver, origin, context))
  );
});

for (const [react, [types, domTypes]] of Object.entries(versions)) {
  test(`packed UI consumer with React ${react}`, { timeout: 360_000 }, async (context) => {
    const temporary = mkdtempSync(join(tmpdir(), 'egdev-package-consumption-'));
    try {
      // One shared packing step, also used by `pnpm release:pack` (scripts/lib/pack-packages.mjs).
      const packed = packReleaseSet({ root, destination: temporary });
      const tarballs = {};
      for (const name of ['tokens', 'ui']) {
        const entry = packed.find((item) => item.name === `@egdev/${name}`);
        assert.ok(entry, `pnpm pack must produce the ${name} tarball`);
        tarballs[name] = `file:${entry.path}`;
      }
      const fixture = join(temporary, 'consumer');
      mkdirSync(fixture);
      const write = (name, content) => writeFileSync(join(fixture, name), content);
      const writeJSON = (name, content) => write(name, JSON.stringify(content));
      writeJSON('package.json', {
        private: true,
        type: 'module',
        packageManager: manifest.packageManager,
        dependencies: {
          '@egdev/ui': tarballs.ui,
          '@egdev/tokens': tarballs.tokens,
          '@tailwindcss/vite': manifest.devDependencies['@tailwindcss/vite'],
          tailwindcss: manifest.devDependencies.tailwindcss,
          react,
          'react-dom': react,
          '@types/react': types,
          '@types/react-dom': domTypes,
          typescript: manifest.devDependencies.typescript,
          vite: manifest.devDependencies.vite
        }
      });
      const offline = process.env.EGDEV_CONSUMER_OFFLINE === '1';
      const scratchConfig = offline
        ? ''
        : `storeDir: ${JSON.stringify(join(temporary, 'store'))}\ncacheDir: ${JSON.stringify(join(temporary, 'cache'))}\n`;
      write(
        'pnpm-workspace.yaml',
        `${scratchConfig}overrides:\n  '@egdev/tokens': ${JSON.stringify(tarballs.tokens)}\n  '@egdev/ui': ${JSON.stringify(tarballs.ui)}\n`
      );
      writeJSON('tsconfig.json', {
        compilerOptions: {
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          types: ['react', 'react-dom']
        },
        include: ['consumer.ts']
      });
      write('consumer.ts', consumer);
      write(
        'token-css.mjs',
        readFileSync(new URL('../packages/tokens/scripts/token-css.mjs', import.meta.url), 'utf8')
      );
      write('article-feature.ts', articleFeatureFixture);
      writeJSON('tsconfig.article-feature.json', {
        extends: './tsconfig.json',
        include: ['article-feature.ts']
      });
      for (const [name, source] of Object.entries({ 'ui-graph': uiGraph, entries, ssr, csr, css })) {
        write(`${name}.mjs`, source);
      }
      write(
        'index.html',
        `<!doctype html><html data-eg-register="pulso"><head><style>${fieldRowRule('label', 'label')}${fieldRowRule('field-readout', 'label')}${fieldRowRule('field-message', 'description')}</style></head><body><div id="app"></div><script type="module" src="/main.ts"></script></body></html>`
      );
      write('tailwind.classes.html', `<div class="${tailwindClasses}"></div>`);
      write(
        'tailwind.css',
        '@import "tailwindcss";\n@import "@egdev/tokens/theme.css";\n@import "@egdev/ui/styles.css";\n@source "./tailwind.classes.html";\n'
      );
      write('ui-native.css', '@import "@egdev/tokens/tokens.css";\n@import "@egdev/ui/styles.css";\n');
      write(
        'ui-tailwind.css',
        '@import "tailwindcss" source(none);\n@import "@egdev/tokens/theme.css";\n@import "@egdev/ui/styles.css";\n'
      );
      write(
        'main.ts',
        `import '@egdev/tokens/tokens.css';\nimport '@egdev/ui/styles.css';\nimport { createElement, Fragment } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport { App, FieldRowScaleSamples, LanguageSwitcherSamples, NavListActionSamples, SectionPanelSample, SwitchSizeSamples, TopBarMobileSamples } from './consumer';\ncreateRoot(document.getElementById('app')!).render(createElement(Fragment, null, createElement(App), createElement(LanguageSwitcherSamples), createElement(TopBarMobileSamples), createElement(NavListActionSamples, { current: true }), createElement(SectionPanelSample), createElement(FieldRowScaleSamples), createElement(SwitchSizeSamples)));\n`
      );
      // Keep temporary consumers on the repository's managed pnpm, not the global version/store.
      const expectedPnpmVersion = manifest.packageManager.match(/^pnpm@([^+]+)(?:\+.*)?$/)?.[1];
      assert.ok(expectedPnpmVersion, 'Root packageManager must pin pnpm');
      assert.equal(
        run(fixture, 'pnpm', ['--version'], 30_000),
        expectedPnpmVersion,
        'Fixture pnpm must match the root packageManager pin before installing dependencies'
      );
      // Both modes use one fixture-local store and one metadata cache.
      const install = [
        'install',
        '--ignore-scripts',
        '--no-frozen-lockfile',
        '--strict-peer-dependencies',
        '--store-dir',
        join(temporary, 'store'),
        '--cache-dir',
        join(temporary, 'cache'),
        `--config.state-dir=${join(temporary, 'state')}`
      ];
      if (process.env.EGDEV_CONSUMER_OFFLINE === '1') {
        install.push('--offline');
      }
      run(fixture, 'pnpm', install, 120_000);
      await context.test('command-palette typed consumer and type-level negatives', () => {
        run(fixture, 'pnpm', ['exec', 'tsc', '-p', 'tsconfig.json'], 30_000);
      });
      await context.test('ArticleFeature coverMark has separate strict public types', () => {
        run(fixture, 'pnpm', ['exec', 'tsc', '-p', 'tsconfig.article-feature.json'], 30_000);
      });
      await context.test('ArticleFeature marked layout and accessibility with native packed CSS', (browser) =>
        checkArticleFeatureBrowser(browser, fixture, temporary)
      );
      await context.test(
        'SectionNav in a real browser with installed native CSS',
        { skip: !existsSync(chromePath) && 'Chrome not installed' },
        async (browserContext) => {
          write('section-nav-fixture.mjs', sectionNavFixture);
          write('section-nav-build.mjs', buildSectionNavFixture);
          write(
            'section-nav-client.mjs',
            `
import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { Dock } from './section-nav-fixture.mjs';
hydrateRoot(document.getElementById('sample'), createElement(Dock), {
  onRecoverableError: (error) => { throw error; }
});
`
          );
          run(fixture, process.execPath, ['section-nav-build.mjs'], 30_000);
          write('section-nav-preview/host.html', '<!doctype html><title>SectionNav fixture</title><body>');
          await withBuiltDocs(join(fixture, 'section-nav-preview'), (origin) =>
            withPilotBrowser(temporary, (driver) => checkSectionNavBrowser(driver, origin, browserContext))
          );
        }
      );
      const timeouts = { entries: 20_000, types: 30_000, ssr: 20_000, csr: 60_000, css: 60_000 };
      for (const [name, timeout] of Object.entries(timeouts)) {
        await context.test(name, () => {
          const output =
            name === 'types'
              ? run(fixture, 'pnpm', ['exec', 'tsc', '-p', 'tsconfig.json'], timeout)
              : run(fixture, process.execPath, [`${name}.mjs`], timeout);
          context.diagnostic(output || 'Strict public types compiled, including negative prop checks');
        });
      }
      await context.test(
        'NavList action uses installed native CSS without consumer preflight',
        { skip: !existsSync(chromePath) && 'Chrome not installed' },
        () =>
          withBuiltDocs(join(fixture, 'dist'), (origin) =>
            withPilotBrowser(temporary, async ({ page, evaluate }) => {
              await page('Page.navigate', { url: `${origin}/index.html` });
              const paint = await evaluate(`new Promise((resolve, reject) => {
                const inspect = () => {
                  const button = document.querySelector('#consumer-nav button[aria-current="true"]');
                  if (!button) return null;
                  const style = getComputedStyle(button);
                  const marker = getComputedStyle(button.firstElementChild);
                  return [style.backgroundImage, style.borderTopWidth, style.fontFamily, marker.display,
                    marker.borderInlineStartWidth, button.type, button.getAttribute('href')];
                };
                const initial = inspect();
                if (initial) { resolve(initial); return; }
                const watch = new MutationObserver(() => {
                  const current = inspect();
                  if (current) { watch.disconnect(); clearTimeout(timeout); resolve(current); }
                });
                watch.observe(document, { childList: true, subtree: true });
                const timeout = setTimeout(() => { watch.disconnect(); reject(Error('Packed NavList did not mount')); }, 8000);
              })`);
              assert.match(paint[0], /^linear-gradient/);
              assert.equal(paint[1], '1px');
              assert.match(paint[2], /Barlow/);
              assert.deepEqual(paint.slice(3), ['block', '2px', 'button', null]);
            })
          )
      );
      await context.test(
        'Field row scale uses the installed native CSS without reaching Switch or Slider parts',
        { skip: !existsSync(chromePath) && 'Chrome not installed' },
        (browser) =>
          withBuiltDocs(join(fixture, 'dist'), (origin) =>
            withPilotBrowser(temporary, (driver) => checkScopedFieldRows(driver, origin, browser))
          )
      );
      await context.test('Countdown footer in Chrome with native packed CSS', async (browser) => {
        await checkCountdownBrowser(browser, fixture);
      });
      await context.test(
        'Footer composition in the native and Tailwind bundles',
        {
          skip: !existsSync(chromePath) && 'Chrome not installed'
        },
        async (browser) => {
          write('footer.mjs', footerFixture);
          await checkFooterBrowser(browser, temporary, fixture, run(fixture, process.execPath, ['footer.mjs'], 20_000));
        }
      );
    } finally {
      // Only remove the unique directory owned by this invocation, including on failure.
      rmSync(temporary, { recursive: true, force: true });
    }
  });
}
