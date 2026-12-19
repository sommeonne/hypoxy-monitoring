import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './input';

describe('Input', () => {
  it('names the input with its label and links the error text to it', () => {
    render(<Input label="Card number" error="Use the HX-0000 format" />);
    const input = screen.getByRole('textbox', { name: 'Card number' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Use the HX-0000 format');
  });

  it('describes the input with the hint when there is no error', () => {
    render(<Input label="Email" supportingText="Used for sign-in" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).toHaveAccessibleDescription('Used for sign-in');
  });

  it('clears with the button or Escape, and keeps the focus in the field', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn<() => void>();
    render(
      <Input aria-label="Search" value="melnyk" onChange={() => undefined} onClear={onClear} />,
    );
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClear).toHaveBeenCalledTimes(2);
  });

  it('shows no clear button for an empty field', () => {
    render(
      <Input aria-label="Search" value="" onChange={() => undefined} onClear={() => undefined} />,
    );
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });
});
