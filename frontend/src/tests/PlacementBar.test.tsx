import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PlacementBar } from '../components/PlacementBar';
import { WalletState } from '../types/canvas';

const mockWallet: WalletState = {
  isConnected: true,
  address: '0x7120000000000000000000000000000000001004',
  stakedBalance: '5,000',
  cooldownSeconds: 0,
  lastPlacedTimestamp: null,
  isGuest: true,
};

describe('PlacementBar Component', () => {
  it('renders target coordinate and zero-gas paint button', () => {
    render(
      <PlacementBar
        selectedPixel={{ x: 350, y: 420 }}
        selectedColor="#00F5A0"
        wallet={mockWallet}
        onOpenWallet={vi.fn()}
        onPixelPlaced={vi.fn()}
      />
    );

    expect(screen.getByText('(350, 420)')).toBeInTheDocument();
    expect(screen.getByText(/Paint Pixel \(Zero-Gas EIP-712\)/i)).toBeInTheDocument();
  });

  it('triggers pixel placement flow when button is clicked', async () => {
    const handlePixelPlaced = vi.fn();

    render(
      <PlacementBar
        selectedPixel={{ x: 100, y: 200 }}
        selectedColor="#00F5A0"
        wallet={mockWallet}
        onOpenWallet={vi.fn()}
        onPixelPlaced={handlePixelPlaced}
      />
    );

    const button = screen.getByRole('button', { name: /Paint Pixel/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(handlePixelPlaced).toHaveBeenCalledWith(
        expect.objectContaining({
          x: 100,
          y: 200,
          color: '#00F5A0',
        })
      );
    }, { timeout: 3000 });
  });
});
