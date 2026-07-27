import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LeaderboardDrawer } from '../components/LeaderboardDrawer';
import { LeaderboardItem } from '../types/canvas';

const mockItems: LeaderboardItem[] = [
  {
    tokenCA: '0x1111111111111111111111111111111111111111',
    symbol: '$PLACE',
    name: 'Place Governance',
    color: '#00F5A0',
    pixelCount: 150000,
    percentage: 15.0,
    dexUrl: 'https://dexscreener.com',
    explorerUrl: 'https://explorer.robinhood.com',
  },
  {
    tokenCA: '0x2222222222222222222222222222222222222222',
    symbol: '$HOOD',
    name: 'Robinhood Token',
    color: '#00D3DD',
    pixelCount: 80000,
    percentage: 8.0,
    dexUrl: 'https://dexscreener.com',
    explorerUrl: 'https://explorer.robinhood.com',
  },
  {
    tokenCA: '0x3333333333333333333333333333333333333333',
    symbol: '$PEPE',
    name: 'Pepe Token',
    color: '#00D3DD',
    pixelCount: 30000,
    percentage: 3.0,
    dexUrl: 'https://dexscreener.com',
    explorerUrl: 'https://explorer.robinhood.com',
  },
];

describe('LeaderboardDrawer Component', () => {
  it('renders leaderboard items accurately when open', () => {
    render(
      <LeaderboardDrawer
        isOpen={true}
        onClose={vi.fn()}
        items={mockItems}
      />
    );

    expect(screen.getAllByText('$PLACE').length).toBeGreaterThan(0);
    expect(screen.getByText('$HOOD')).toBeInTheDocument();
    expect(screen.getByText('$PEPE')).toBeInTheDocument();
  });

  it('filters items correctly when searching by token symbol', () => {
    render(
      <LeaderboardDrawer
        isOpen={true}
        onClose={vi.fn()}
        items={mockItems}
      />
    );

    const searchInput = screen.getByPlaceholderText(/search token symbol/i);
    fireEvent.change(searchInput, { target: { value: '$PEPE' } });

    expect(screen.getByText('$PEPE')).toBeInTheDocument();
    expect(screen.queryByText('$HOOD')).not.toBeInTheDocument();
  });
});
