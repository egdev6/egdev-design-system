import type { Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '../link';
import { FieldMessage } from './FieldMessage';

/**
 * ## Description
 * One descriptive or semantic message, independent of form validation and announcements.
 *
 * ## Dependencies
 * Icon supplies decorative status glyphs. Field owns control relationships when composed.
 *
 * ## Usage guidelines
 * Connect the message id through aria-describedby. Use meaningful plain text with any tone,
 * or use rich content with the description tone only. Its links and buttons retain their
 * native focus behavior; they must never be the only route to an action.
 * Description is neutral and icon-free by default; semantic tones derive a decorative glyph.
 * Icons can be overridden. Tone never implies aria-invalid, a live role or focus movement.
 * Use native role/aria-live only when the application intentionally owns an announcement.
 * Empty text renders nothing. Root className supports outer margins, width and placement,
 * not appearance overrides. No ref or asChild API. No stylesheet.
 */
const meta: Meta<typeof FieldMessage> = {
  title: 'Atoms/FieldMessage',
  component: FieldMessage,
  tags: ['autodocs'],
  args: { children: 'Additional context for this value.' }
};
export default meta;
type Story = StoryObj<typeof FieldMessage>;

export const Default: Story = {};
export const Info: Story = { args: { tone: 'info', children: 'Use your primary email.' } };
export const Warning: Story = { args: { tone: 'warning', children: 'Double-check this value.' } };
export const Success: Story = { args: { tone: 'success', children: 'Looks good.' } };
export const ErrorMessage: Story = { args: { tone: 'error', children: 'This field is required.' } };
export const IconOverride: Story = { args: { icon: 'info', children: 'Additional context in neutral gray.' } };
export const Wrapping: Story = {
  args: {
    tone: 'warning',
    children: 'Double-check the destination before continuing. This message wraps without reducing the icon size.',
    className: 'max-w-64'
  }
};
/** Native announcement opt-in belongs to the application; it is never derived from tone. */
export const Announcement: Story = { args: { tone: 'success', role: 'status', children: 'Changes saved.' } };

/** A description can contain real code and navigation without changing the message treatment. */
export const RichDescription: Story = {
  args: {
    children: (
      <>
        Default configuration: <code>~/.config/quorb/settings.json</code>.{' '}
        <Link href='https://specifications.freedesktop.org/basedir-spec/latest/' arrow={false}>
          Configuration directory guide
        </Link>
      </>
    )
  }
};
