import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MockLoginSelector, DEFAULT_MOCK_ACCOUNTS } from '../MockLogin/index.js';

describe('MockLoginSelector Component', () => {
  it('renders all default mock accounts (participant, organizer, admin)', () => {
    const handleSelect = vi.fn();
    render(<MockLoginSelector onSelect={handleSelect} activeRole="participant" />);

    expect(screen.getByText('Jordan Taylor')).toBeInTheDocument();
    expect(screen.getByText('Sarah Jenkins')).toBeInTheDocument();
    expect(screen.getByText('Platform Admin')).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
  });

  it('triggers onSelect with autoSubmit=true when Log In is clicked', () => {
    const handleSelect = vi.fn();
    render(<MockLoginSelector onSelect={handleSelect} />);

    const loginButtons = screen.getAllByRole('button', { name: /^Log in immediately as/i });
    expect(loginButtons.length).toBe(3);

    fireEvent.click(loginButtons[0]);
    expect(handleSelect).toHaveBeenCalledWith(DEFAULT_MOCK_ACCOUNTS[0], true);
  });

  it('triggers onSelect with autoSubmit=false when Fill is clicked', () => {
    const handleSelect = vi.fn();
    render(<MockLoginSelector onSelect={handleSelect} />);

    const fillButtons = screen.getAllByRole('button', { name: /^Fill .* credentials/i });
    expect(fillButtons.length).toBe(3);

    fireEvent.click(fillButtons[1]);
    expect(handleSelect).toHaveBeenCalledWith(DEFAULT_MOCK_ACCOUNTS[1], false);
  });
});
