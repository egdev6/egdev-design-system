import { Heading, Link, SectionShell, Text } from '@egdev/ui';

export const readingZones = [
  { id: 'opening' },
  { id: 'reading', profile: 'read' as const },
  { id: 'next', profile: 'live' as const }
];

/** Neutral host content; the sections and their anchors belong to the consumer. */
export function ReadingSections({ accent = true }: { accent?: boolean }) {
  return (
    <main>
      <SectionShell register='pro' data-zone='opening' aria-labelledby='opening-title'>
        <Heading id='opening-title' level={1}>
          A page to explore
        </Heading>
        <Link href='#reading'>Continue to reading</Link>
      </SectionShell>
      <SectionShell id='reading' register='pro' data-zone='reading' aria-labelledby='reading-title'>
        {accent && (
          <svg
            aria-hidden='true'
            focusable='false'
            viewBox='0 0 160 100'
            preserveAspectRatio='xMaxYMid slice'
            className='pointer-events-none absolute inset-0 -z-10 hidden size-full overflow-hidden fill-none [@media(forced-colors:none)_and_(prefers-reduced-transparency:no-preference)]:[:root[data-eg-register=pulso]_&]:block'
          >
            <path
              d='M109 107 164 52 M132 107 164 75'
              className='[stroke:var(--color-alpha-red-22,none)] [stroke-width:var(--border-width,0)] [vector-effect:non-scaling-stroke]'
            />
          </svg>
        )}
        <Heading id='reading-title' level={2}>
          A moment to read
        </Heading>
        <Text>The page stays quiet while the background carries the atmosphere.</Text>
        <Link href='#next'>Continue exploring</Link>
      </SectionShell>
      <SectionShell id='next' register='pro' data-zone='next' aria-labelledby='next-title'>
        <Heading id='next-title' level={2}>
          The next section
        </Heading>
        <Link href='#reading'>Return to reading</Link>
      </SectionShell>
    </main>
  );
}
