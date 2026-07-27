import { describe, it, expect, beforeEach } from 'vitest';
import { CanvasStore, PixelData } from './CanvasStore.js';

describe('CanvasStore', () => {
  let store: CanvasStore;

  beforeEach(() => {
    store = new CanvasStore(1000, 1000);
  });

  it('should initialize empty canvas grid with 1000x1000 dimensions', () => {
    expect(store.width).toBe(1000);
    expect(store.height).toBe(1000);
    expect(store.getTotalPixels()).toBe(1000000);
  });

  it('should return default empty pixel for unset coordinate', () => {
    const pixel = store.getPixel(100, 200);
    expect(pixel).toEqual({
      x: 100,
      y: 200,
      color: '#FFFFFF',
      ca: '0x0000000000000000000000000000000000000000',
      painter: '0x0000000000000000000000000000000000000000',
      timestamp: 0,
    });
  });

  it('should update pixel and return previous pixel data', () => {
    const newPixel: PixelData = {
      x: 50,
      y: 50,
      color: '#FF0000',
      ca: '0x1111111111111111111111111111111111111111',
      painter: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      timestamp: 1600000000,
    };

    const prevPixel = store.setPixel(newPixel);
    expect(prevPixel.color).toBe('#FFFFFF');
    expect(prevPixel.ca).toBe('0x0000000000000000000000000000000000000000');

    const updated = store.getPixel(50, 50);
    expect(updated.color).toBe('#FF0000');
    expect(updated.ca).toBe('0x1111111111111111111111111111111111111111');
    expect(updated.painter).toBe('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  });

  it('should throw out of bounds error for invalid coordinates', () => {
    expect(() => store.getPixel(-1, 0)).toThrow();
    expect(() => store.getPixel(1000, 500)).toThrow();
    expect(() => store.getPixel(0, 1000)).toThrow();
  });

  it('should generate fast binary snapshot buffer', () => {
    store.setPixel({
      x: 0,
      y: 0,
      color: '#00FF00',
      ca: '0x2222222222222222222222222222222222222222',
      painter: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      timestamp: 1000,
    });

    const snapshot = store.getSnapshotBuffer();
    expect(snapshot).toBeInstanceOf(Buffer);
    expect(snapshot.length).toBeGreaterThan(0);
  });
});
