export interface PixelData {
  x: number;
  y: number;
  color: string; // e.g. '#FF0000'
  ca: string; // ERC-20 contract address (checksummed or lowercase)
  painter: string; // Painter EOA address
  timestamp: number;
}

export class CanvasStore {
  readonly width: number;
  readonly height: number;
  private matrix: Map<number, PixelData>;
  private defaultCA = '0x0000000000000000000000000000000000000000';
  private defaultPainter = '0x0000000000000000000000000000000000000000';

  constructor(width = 1000, height = 1000) {
    this.width = width;
    this.height = height;
    this.matrix = new Map<number, PixelData>();
  }

  private getIndex(x: number, y: number): number {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
      throw new Error(`Coordinates out of bounds: (${x}, ${y})`);
    }
    return y * this.width + x;
  }

  getTotalPixels(): number {
    return this.width * this.height;
  }

  getPixel(x: number, y: number): PixelData {
    const idx = this.getIndex(x, y);
    const existing = this.matrix.get(idx);
    if (existing) {
      return { ...existing };
    }
    return {
      x,
      y,
      color: '#FFFFFF',
      ca: this.defaultCA,
      painter: this.defaultPainter,
      timestamp: 0,
    };
  }

  setPixel(pixel: PixelData): PixelData {
    const idx = this.getIndex(pixel.x, pixel.y);
    const prev = this.getPixel(pixel.x, pixel.y);
    const normalizedPixel: PixelData = {
      ...pixel,
      ca: pixel.ca.toLowerCase(),
      painter: pixel.painter.toLowerCase(),
      color: pixel.color.toUpperCase().startsWith('#')
        ? pixel.color.toUpperCase()
        : `#${pixel.color.toUpperCase()}`,
    };
    this.matrix.set(idx, normalizedPixel);
    return prev;
  }

  getAllActivePixels(): PixelData[] {
    return Array.from(this.matrix.values());
  }

  getSnapshotBuffer(): Buffer {
    // Binary layout for fast WSS/HTTP delivery:
    // Header: width (uint16), height (uint16), count (uint32)
    // Each active pixel: x (uint16), y (uint16), color (uint24 / 3 bytes), ca (20 bytes)
    const activePixels = Array.from(this.matrix.values());
    const headerSize = 8;
    const itemSize = 27; // 2 + 2 + 3 + 20
    const buffer = Buffer.alloc(headerSize + activePixels.length * itemSize);

    buffer.writeUInt16BE(this.width, 0);
    buffer.writeUInt16BE(this.height, 2);
    buffer.writeUInt32BE(activePixels.length, 4);

    let offset = headerSize;
    for (const pixel of activePixels) {
      buffer.writeUInt16BE(pixel.x, offset);
      buffer.writeUInt16BE(pixel.y, offset + 2);
      
      const hexColor = pixel.color.replace('#', '');
      const colorNum = parseInt(hexColor, 16) || 0xffffff;
      buffer.writeUIntBE(colorNum, offset + 4, 3);

      const cleanCA = pixel.ca.replace('0x', '').padEnd(40, '0');
      const caBuf = Buffer.from(cleanCA, 'hex');
      caBuf.copy(buffer, offset + 7, 0, 20);

      offset += itemSize;
    }

    return buffer;
  }
}
