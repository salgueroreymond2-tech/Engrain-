import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, beforeEach } from 'vitest';
import axe from 'axe-core';
import { AccessibilityProvider } from '../../context/AccessibilityContext';
import { AccessibilitySettings } from './AccessibilitySettings';

describe('AccessibilitySettings', () => {
  beforeEach(() => localStorage.clear());
  it('starts with the warm beige theme', () => {
    render(<AccessibilityProvider><AccessibilitySettings /></AccessibilityProvider>);
    expect(document.documentElement.dataset.theme).toBe('light');
  });
  it('allows keyboard users to change and persist preferences', async () => {
    const user = userEvent.setup();
    render(<AccessibilityProvider><AccessibilitySettings /></AccessibilityProvider>);
    await user.click(screen.getByRole('button', { name: /abrir opciones/i }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tema' }), 'dark');
    await user.click(screen.getByRole('checkbox', { name: /alto contraste/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement).toHaveAttribute('data-high-contrast');
    expect(JSON.parse(localStorage.getItem('engrain-accessibility') || '{}')).toMatchObject({ theme: 'dark', highContrast: true });
  });
  it('has no axe violations in the open panel', async () => {
    const user = userEvent.setup();
    const { container } = render(<AccessibilityProvider><AccessibilitySettings /></AccessibilityProvider>);
    await user.click(screen.getByRole('button', { name: /abrir opciones/i }));
    const result = await axe.run(container);
    expect(result.violations).toEqual([]);
  });
});
