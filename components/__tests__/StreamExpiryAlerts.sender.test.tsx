import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import StreamExpiryAlerts from '../StreamExpiryAlerts';
import type { StreamData } from '@/src/lib/sorostream';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const NOW = new Date('2026-01-01T00:00:00Z').getTime();
const ME = 'GSENDERAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAME01';
const OTHER = 'GRECIPIENTBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBOT99';
const THIRD = 'GTHIRDPARTYCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTP77';

function makeStream(overrides: Partial<StreamData>): StreamData {
  return {
    id: '1',
    sender: ME,
    recipient: OTHER,
    token: 'XLM',
    flowRate: 1,
    deposit: 50_000_000,
    startTime: new Date(NOW - 24 * 60 * 60 * 1000).toISOString(),
    endTime: new Date(NOW + 2 * 60 * 60 * 1000).toISOString(),
    lastWithdrawTime: new Date(NOW - 60 * 60 * 1000).toISOString(),
    status: 'Active',
    ...overrides,
  } as StreamData;
}

describe('StreamExpiryAlerts — sender alerts (#1053)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('warns the sender when their own outgoing stream is about to expire', () => {
    render(<StreamExpiryAlerts streams={[makeStream({ id: '42' })]} currentAddress={ME} />);

    expect(screen.getByText(/Stream #42 expires in/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Extend or Top Up/ })).toHaveAttribute(
      'href',
      '/stream/42',
    );
    expect(screen.queryByRole('link', { name: /Claim Now/ })).not.toBeInTheDocument();
  });

  it('labels the counterparty as the recipient for sent streams', () => {
    render(<StreamExpiryAlerts streams={[makeStream({ id: '7' })]} currentAddress={ME} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/To\s+GRECIP/);
    expect(alert).not.toHaveTextContent(/From\s+GSENDE/);
  });

  it('still shows the claim prompt to the recipient', () => {
    render(
      <StreamExpiryAlerts
        streams={[makeStream({ id: '8', sender: OTHER, recipient: ME })]}
        currentAddress={ME}
      />,
    );

    expect(screen.getByRole('link', { name: /Claim Now/ })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/From\s+GRECIP/);
  });

  it('ignores streams the current user neither sends nor receives', () => {
    render(
      <StreamExpiryAlerts
        streams={[makeStream({ id: '9', sender: OTHER, recipient: THIRD })]}
        currentAddress={ME}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not warn the sender about streams expiring more than 24h away', () => {
    render(
      <StreamExpiryAlerts
        streams={[
          makeStream({ id: '10', endTime: new Date(NOW + 48 * 60 * 60 * 1000).toISOString() }),
        ]}
        currentAddress={ME}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
