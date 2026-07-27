import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Canvas } from '../components/Canvas';

describe('Canvas Component', () => {
  it('renders canvas element and floating zoom controls', () => {
    const pixels = new Map();
    pixels.set('500,500', {
      x: 500,
      y: 500,
      color: '#00F5A0',
      painter: '0x1234567890123456789012345678901234567890',
      tokenCA: '0x1111111111111111111111111111111111111111',
      timestamp: Date.now(),
    });

    render(
      <Canvas
        pixels={pixels}
        selectedPixel={{ x: 500, y: 500 }}
        onSelectPixel={vi.fn()}
      />
    );

    expect(screen.getByTitle('Zoom In (+)')).toBeInTheDocument();
    expect(screen.getByTitle('Zoom Out (-)')).toBeInTheDocument();
    expect(screen.getByTitle('Reset View')).toBeInTheDocument();
  });
});
