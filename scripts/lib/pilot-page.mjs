// This source is written into the isolated consumer, never compiled against workspace imports.
export const page = `import React from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { AmbientBackground } from '@egdev/effects';
import { createAccentTheme } from '@egdev/tokens/accent';
import { AppShell, Button, ChipGroup, CommunityCard, Countdown, Field, Footer, FooterBrand, Heading, Input, Link, ListItem, ListItemBody, ListItemContent, Notice, NowCard, NowCardBody, NowCardFooter, Popover, PopoverContent, PopoverTrigger, ProjectCard, ProjectCardFooter, PullQuote, SectionNav, SectionShell, Surface, Tabs, TerminalCard, TerminalCardBar, TerminalCardList, Text, TopBar, TopBarBrand, WebSection, WebTemplate } from '@egdev/ui';
import './mode.css';

export function App() {
  return <WebTemplate
    topBar={<header><strong>EGDEV Foundation</strong></header>}
    content={<>
      <section aria-labelledby="overview-title"><WebSection
        header={<h1 id="overview-title">Design system pilot</h1>}
        body={<Surface data-pilot-surface="true">
          <Tabs label="Pilot views" items={[
            { value: 'overview', label: 'Overview', content: 'Installed from local packages.' },
            { value: 'details', label: 'Details', content: 'The consumer uses public exports.' }
          ]} />
          <ChipGroup type="multiple" label="Topics" options={[
            { value: 'design', label: 'Design' }, { value: 'code', label: 'Code' }
          ]} defaultValue={['design']} />
          <Field label="Project name" hint="Choose a name."><Input defaultValue="Pilot" /></Field>
        </Surface>} /></section>
      <section aria-labelledby="status-title"><WebSection
        header={<h2 id="status-title">Status</h2>}
        body={<><Notice summary="Packages ready.">Installed from local tarballs.</Notice>
          <ListItem><ListItemBody><ListItemContent>Review the consumer page.</ListItemContent></ListItemBody></ListItem></>} /></section>
    </>}
    footer={<footer>EGDEV Foundation pilot</footer>} />;
}

function TypographySpecimen({ full }: { full: boolean }) {
  const items = [
    { id: 'type-heading', href: '#type-heading', label: 'Typography' },
    { id: 'type-quote', href: '#type-quote', label: 'Quotation' }
  ];
  return <div data-pilot-type>
    <TopBar label="Type pilot navigation" items={items} contentWidth={full ? 'full' : 'content'}>
      <TopBarBrand><a href="/">EGDEV Foundation</a></TopBarBrand>
    </TopBar>
    <AppShell>
      <div data-pilot-column>
        <Heading level={1} variant="hero" data-pilot-step="hero">The type register</Heading>
        <Heading id="type-heading" variant="section" data-pilot-step="section">A practical scale for editorial work</Heading>
        <Heading variant="show" lang="de" data-pilot-step="show">Gemeinsam gestalten wir verständliche Benutzeroberflächen</Heading>
        <Heading variant="display" data-pilot-step="display">Build for people</Heading>
        <SectionShell register="flood" aria-label="Flood title" data-pilot-flood>
          <Heading variant="inverse" data-pilot-step="inverse">Live from the studio</Heading>
        </SectionShell>
        <div data-eg-register="pulso">
          <Text variant="body" data-pilot-step="body">Ordinary copy for a design system that stays readable.</Text>
          <Text data-pilot-step="eyebrow">Build notes</Text>
        </div>
        <PullQuote id="type-quote" variant="display" text="Small choices shape the whole experience." source="Design notes" cite="https://example.org/notes" data-pilot-quote="displayQuote" />
        <PullQuote text="Make the simple things clear." data-pilot-quote="pull" />
        <Countdown deadline={Date.UTC(2099, 0, 1)} deadlineText="1 January 2099, UTC" data-pilot-timer="md" />
        <Countdown deadline={Date.UTC(2099, 0, 1)} deadlineText="1 January 2099, UTC" size="sm" data-pilot-timer="sm" />
        <Popover>
          <PopoverTrigger>Inspect app overlay</PopoverTrigger>
          <PopoverContent label="Pilot typography overlay">
            <Text variant="body" data-pilot-step="portal">Body copy in a real popover.</Text>
            <Input aria-label="Typography overlay entry" />
          </PopoverContent>
        </Popover>
      </div>
      <SectionShell register="pro" wrap aria-label="Wrapped section">A wrapped reading section</SectionShell>
      <SectionNav label="Type pilot index" disclosureLabel="Open type index" nextLabel="Go to quote" items={items} activeId="type-heading" value={25} />
    </AppShell>
    <Footer register="none" wrap><FooterBrand>EGDEV pilot</FooterBrand></Footer>
  </div>;
}

function RegisterSpecimen() {
  const options = new URLSearchParams(location.search);
  const [open, setOpen] = React.useState(false);
  const glow = options.get('glow');
  const short = options.has('short');
  return <>
    {options.has('ambient') && <AmbientBackground profile="read" />}
    <WebTemplate
      topBar={<TopBar label="Pilot navigation" items={[{ id: 'reading', href: '#reading', label: 'Reading', 'aria-current': 'page' }]}>
        <TopBarBrand><a href="/">EGDEV Foundation</a></TopBarBrand>
      </TopBar>}
      content={short ? <p>Short reading page</p> : <>
        <SectionShell register="pro" id="reading" aria-label="Reading" data-reading>
          <h1>Packed register specimen</h1>
          <Surface data-pilot-card data-eg-register="pulso">
            <Surface tone="surface-2" elevation={0} padding="sm" radius="none" data-pilot-band>Raised band</Surface>
            <p>Reading card with a controlled backdrop.</p>
            <Link href="#status" data-pilot-link>Details</Link>
            <Surface tone="well" padding="sm" data-pilot-well>Recessed well</Surface>
          </Surface>
          <Button data-pilot-open onClick={() => setOpen((shown) => !shown)}>Toggle overlay</Button>
        </SectionShell>
        <SectionShell register="pro" id="status" aria-label="Status" data-reading>
          <Surface tone="surface-3" data-pilot-high>High band</Surface>
          {glow === 'box' ? <Surface data-pilot-glow="box">Box shadow signature</Surface>
            : glow === 'filter' ? <span data-pilot-glow="filter">Silhouette signature</span>
            : <ProjectCard variant="featured" title="Featured project" data-pilot-featured>
                <ProjectCardFooter><Link href="#reading">Read project</Link></ProjectCardFooter>
              </ProjectCard>}
          <TerminalCard label="Build terminal">
            <TerminalCardBar>Workspace</TerminalCardBar>
            <TerminalCardList items={[{ term: 'Status', value: 'Ready' }]} />
          </TerminalCard>
          <CommunityCard title="Community"><p>Join the reading group.</p></CommunityCard>
          <NowCard title="Currently building">
            <NowCardBody><p>Publishing the register.</p></NowCardBody>
            <NowCardFooter>Ready to review</NowCardFooter>
          </NowCard>
          <ListItem variant="editorial-divided" data-pilot-row>
            <ListItemBody><ListItemContent>Editorial row</ListItemContent></ListItemBody>
          </ListItem>
        </SectionShell>
      </>}
      footer={<Footer register="none"><FooterBrand>EGDEV pilot</FooterBrand></Footer>}
    />
    {open && createPortal(<Surface tone="overlay" data-pilot-overlay>
      <Link href="#status" data-pilot-overlay-link>Overlay details</Link>
      <Input aria-label="Overlay entry" data-pilot-control />
    </Surface>, document.body)}
  </>;
}

if (typeof document !== 'undefined') {
  const options = new URLSearchParams(location.search);
  if (options.has('ambient')) {
    const readStyle = window.getComputedStyle.bind(window);
    window.getComputedStyle = (node, ...args) => {
      const style = readStyle(node, ...args);
      if (node.matches('.eg-ambient-background')) {
        window.__pilotAmbient ??= style.getPropertyValue('--color-ambient-bg').trim();
      }
      return style;
    };
    const { fillRect } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (this.canvas.closest('.eg-ambient-background') && typeof this.fillStyle === 'string') {
        window.__pilotAmbientFill ??= this.fillStyle;
      }
      return fillRect.apply(this, args);
    };
  }
  const specimen = location.pathname !== '/' || options.has('register');
  if (!document.documentElement.hasAttribute('data-eg-register') && new URLSearchParams(location.search).has('accent')) {
    for (const [name, value] of Object.entries(createAccentTheme('#00AAFF').variables)) {
      document.documentElement.style.setProperty(name, value);
    }
  }
  createRoot(document.getElementById('root')!).render(
    options.has('type') ? <TypographySpecimen full={options.has('full')} /> : specimen ? <RegisterSpecimen /> : <App />
  );
}
`;

export const css = `body {
  margin: 0;
  min-block-size: 100vh;
  background: var(--color-bg-canvas);
  color: var(--color-fg-default);
  font-family: var(--font-sans);
}
header, footer, main { padding: var(--space-6); }
main { display: grid; gap: var(--space-6); }
section, .eg-web-section, [data-pilot-surface] { min-width: 0; }
.eg-web-template { position: relative; }
[data-pilot-overlay] { position: fixed; inset-inline-end: var(--gutter); inset-block-end: var(--space-6); z-index: 20; }
[data-pilot-type] main, [data-pilot-type] header, [data-pilot-type] footer { padding: 0; }
[data-pilot-type] main { padding-block-start: var(--nav-height); }
[data-pilot-column] {
  inline-size: min(var(--content-max), calc(100% - var(--gutter) - var(--gutter)));
  margin-inline: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}
@supports (color: color-mix(in srgb, black, transparent)) {
  @media (prefers-reduced-transparency: no-preference) {
    :root[data-eg-register="pulso"] [data-pilot-card] { background-color: var(--color-surface-pulso-card, var(--color-surface-1)); }
  }
  @media (forced-colors: none) {
    :root[data-eg-register="pulso"] [data-pilot-glow="box"] { box-shadow: var(--shadow-edge), var(--shadow-elev-1), var(--shadow-pulso-glow, 0 0 transparent); }
    :root[data-eg-register="pulso"] [data-pilot-glow="filter"] { filter: drop-shadow(var(--shadow-pulso-glow, 0 0 transparent)); }
  }
}
`;
