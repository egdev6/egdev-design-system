import type { Meta, StoryObj } from '@storybook/react-vite';
import { Icon } from '../../atoms/icon';
import { TopBar, TopBarBrand, TopBarEnd } from '../../organisms/top-bar';
import { LanguageSwitcher } from './LanguageSwitcher';
import type { LanguageSwitcherProps } from './types';

const textLinks = [
  { href: '#guide-en', label: 'English', lang: 'en', 'aria-current': 'true' },
  { href: '#guide-es', label: 'Español', lang: 'es' }
] as const satisfies LanguageSwitcherProps['items'];

const illustratedLinks = [
  { ...textLinks[0], icon: <Icon name='compass' /> },
  { ...textLinks[1], icon: <Icon name='compass' /> }
] as const satisfies LanguageSwitcherProps['items'];

/**
 * ## Description
 * A named pair of native language destinations with a host-owned current marker.
 *
 * ## Dependencies
 * Surface supplies the Material well, Cluster wraps the list, and Chip renders the anchors.
 *
 * ## Usage guidelines
 * Supply two real localized URLs and full language names. Use lang for the visible label and
 * hrefLang only when the linked resource differs. Decorative artwork is optional.
 * Mark at most one current locale. The component does not change the page language or own routing.
 * className supports outer placement only. In a compact TopBar sheet, use the End slot, not Account.
 */
const meta: Meta<typeof LanguageSwitcher> = {
  title: 'Molecules/LanguageSwitcher',
  component: LanguageSwitcher,
  tags: ['autodocs']
};
export default meta;
type Story = StoryObj<typeof LanguageSwitcher>;

/** Two named destinations, with illustrative artwork and one host-designated current locale. */
export const Bilingual: Story = { args: { label: 'Language', items: illustratedLinks } };

/** “French” is pronounced in English; its destination is French. */
export const DistinctLabelAndTargetLanguage: Story = {
  args: {
    label: 'Guide language',
    items: [textLinks[0], { href: '#guide-fr', label: 'French', lang: 'en', hrefLang: 'fr-FR' }]
  }
};

/** The full language names and current check stand on their own without artwork. */
export const TextOnly: Story = { args: { label: 'Language', items: textLinks } };

/** Wide End is inline; at 900px or less, open the site menu to find End after the destinations. */
export const InTopBar: Story = {
  args: { label: 'Language', items: illustratedLinks },
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <TopBar
      label='Main'
      items={[{ id: 'guide', label: 'Guide', href: '#guide' }]}
      mobileNavigation={{
        label: 'Open site menu',
        title: 'Site menu',
        dismissLabel: 'Close site menu',
        endPlacement: 'sheet'
      }}
    >
      <TopBarBrand>
        <a href='#home'>Documentation</a>
      </TopBarBrand>
      <TopBarEnd>
        <LanguageSwitcher {...args} />
      </TopBarEnd>
    </TopBar>
  )
};
