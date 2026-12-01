import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { RegisterPreview } from '../../../../.storybook/register-preview';

it('switches the preview document root, remounts readers, and restores the previous attribute', async () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const preview = frame.contentDocument;
  if (!preview) {
    throw new Error('Expected a preview document');
  }
  const root = preview.documentElement;
  root.setAttribute('data-eg-register', 'previous');
  const observed = vi.fn();
  function MountReader() {
    useEffect(() => {
      observed(root.getAttribute('data-eg-register'));
    }, []);
    return null;
  }
  const managerValue = document.documentElement.getAttribute('data-eg-register');
  const view = render(<RegisterPreview>{() => <MountReader />}</RegisterPreview>, { container: preview.body });
  try {
    const select = view.getByRole('combobox', { name: 'Document register' });
    expect(select).toHaveValue('grafito');
    expect(root).not.toHaveAttribute('data-eg-register');
    const user = userEvent.setup({ document: preview });
    await user.selectOptions(select, 'pulso');
    expect(root).toHaveAttribute('data-eg-register', 'pulso');
    await user.selectOptions(select, 'grafito');
    expect(root).not.toHaveAttribute('data-eg-register');
    expect(document.documentElement.getAttribute('data-eg-register')).toBe(managerValue);
    expect(observed.mock.calls).toEqual([[null], ['pulso'], [null]]);
  } finally {
    view.unmount();
    frame.remove();
  }
  expect(root).toHaveAttribute('data-eg-register', 'previous');
});
