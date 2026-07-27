import React, { useRef, useEffect, useState, useCallback } from 'react';
import { PixelData, TemplateOverlay } from '../types/canvas';
import { CANVAS_SIZE } from '../config/constants';
import { ZoomIn, ZoomOut, Maximize2, Grid } from 'lucide-react';

interface CanvasProps {
  pixels: Map<string, PixelData>;
  selectedPixel: { x: number; y: number } | null;
  onSelectPixel: (x: number, y: number) => void;
  hoverColor?: string;
  templateOverlay?: TemplateOverlay;
  isEyedropperActive?: boolean;
  onPickColor?: (color: string) => void;
}

export const Canvas: React.FC<CanvasProps> = ({
  pixels,
  selectedPixel,
  onSelectPixel,
  templateOverlay,
  isEyedropperActive,
  onPickColor,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pan & Zoom Viewport state
  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [showGrid, setShowGrid] = useState<boolean>(true);

  // Loaded template image cache
  const templateImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartScreenRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Load template image when URL changes
  useEffect(() => {
    if (templateOverlay && templateOverlay.visible && templateOverlay.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = templateOverlay.imageUrl;
      img.onload = () => {
        templateImgRef.current = img;
        renderCanvas();
      };
    } else {
      templateImgRef.current = null;
    }
  }, [templateOverlay?.imageUrl, templateOverlay?.visible]);

  // Center canvas on first load
  useEffect(() => {
    if (containerRef.current) {
      const { clientWidth, clientHeight } = containerRef.current;
      const initialScale = Math.min(clientWidth / CANVAS_SIZE, clientHeight / CANVAS_SIZE) * 0.85;
      const initialX = (clientWidth - CANVAS_SIZE * initialScale) / 2;
      const initialY = (clientHeight - CANVAS_SIZE * initialScale) / 2;
      setScale(initialScale);
      setPan({ x: initialX, y: initialY });
    }
  }, []);

  // Initialize offscreen buffer for sub-millisecond full matrix rendering
  useEffect(() => {
    if (!offscreenCanvasRef.current) {
      const offscreen = document.createElement('canvas');
      offscreen.width = CANVAS_SIZE;
      offscreen.height = CANVAS_SIZE;
      const ctx = offscreen.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        // Dark background base matrix
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      }
      offscreenCanvasRef.current = offscreen;
    }
  }, []);

  // Sync pixel map data into offscreen canvas buffer
  useEffect(() => {
    const offscreen = offscreenCanvasRef.current;
    if (!offscreen) return;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    pixels.forEach((pixel) => {
      ctx.fillStyle = pixel.color || '#000000';
      ctx.fillRect(pixel.x, pixel.y, 1, 1);
    });

    renderCanvas();
  }, [pixels]);

  // Main rendering loop onto main view canvas with viewport culling
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const offscreen = offscreenCanvasRef.current;
    if (!canvas || !offscreen) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // Disable image smoothing for pixel-perfect crisp rendering
    ctx.imageSmoothingEnabled = false;

    // Apply viewport transform (pan & zoom)
    ctx.translate(pan.x, pan.y);
    ctx.scale(scale, scale);

    // Render offscreen canvas matrix
    ctx.drawImage(offscreen, 0, 0);

    // Render template overlay helper if enabled
    if (templateOverlay && templateOverlay.visible && templateImgRef.current) {
      ctx.save();
      ctx.globalAlpha = templateOverlay.opacity;
      ctx.drawImage(
        templateImgRef.current,
        templateOverlay.x,
        templateOverlay.y,
        templateOverlay.width,
        templateOverlay.height
      );
      ctx.restore();
    }

    // Render Grid Lines if enabled and scale is sufficiently zoomed in
    if (showGrid && scale >= 5) {
      ctx.lineWidth = 0.5 / scale;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.beginPath();

      const startX = Math.max(0, Math.floor(-pan.x / scale));
      const endX = Math.min(CANVAS_SIZE, Math.ceil((width - pan.x) / scale));
      const startY = Math.max(0, Math.floor(-pan.y / scale));
      const endY = Math.min(CANVAS_SIZE, Math.ceil((height - pan.y) / scale));

      for (let x = startX; x <= endX; x += 1) {
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
      }
      for (let y = startY; y <= endY; y += 1) {
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
      }
      ctx.stroke();
    }

    // Render Selected Pixel highlight border
    if (selectedPixel) {
      ctx.lineWidth = 2 / scale;
      ctx.strokeStyle = '#00F5A0';
      ctx.strokeRect(selectedPixel.x, selectedPixel.y, 1, 1);

      // Glowing crosshair box
      ctx.fillStyle = 'rgba(0, 245, 160, 0.25)';
      ctx.fillRect(selectedPixel.x, selectedPixel.y, 1, 1);
    }

    // Render Hover pixel coordinate highlight
    if (hoverCoord && (!selectedPixel || hoverCoord.x !== selectedPixel.x || hoverCoord.y !== selectedPixel.y)) {
      ctx.lineWidth = 1 / scale;
      ctx.strokeStyle = '#00D3DD';
      ctx.strokeRect(hoverCoord.x, hoverCoord.y, 1, 1);
    }

    ctx.restore();
  }, [pan, scale, pixels, selectedPixel, hoverCoord, showGrid, templateOverlay]);

  // Adjust canvas pixel buffer to match container size
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        canvasRef.current.width = containerRef.current.clientWidth;
        canvasRef.current.height = containerRef.current.clientHeight;
        renderCanvas();
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [renderCanvas]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Convert client mouse coordinates to canvas (X, Y) grid space
  const screenToCanvasCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const canvasX = (clientX - rect.left - pan.x) / scale;
    const canvasY = (clientY - rect.top - pan.y) / scale;

    const gridX = Math.floor(canvasX);
    const gridY = Math.floor(canvasY);

    if (gridX >= 0 && gridX < CANVAS_SIZE && gridY >= 0 && gridY < CANVAS_SIZE) {
      return { x: gridX, y: gridY };
    }
    return null;
  };

  // Mouse wheel zoom logic centered around cursor position
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
    const newScale = Math.min(Math.max(0.2, scale * zoomFactor), 60);

    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const newPanX = mouseX - (mouseX - pan.x) * (newScale / scale);
    const newPanY = mouseY - (mouseY - pan.y) * (newScale / scale);

    setScale(newScale);
    setPan({ x: newPanX, y: newPanY });
  };

  // Mouse Drag Pan handling
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 0 || e.button === 1) { // Left or Middle Click
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      dragStartScreenRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }

    const coord = screenToCanvasCoords(e.clientX, e.clientY);
    setHoverCoord(coord);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
    }

    // Suppress pixel selection if mouse drag distance >= 4px
    const dragDist = Math.hypot(
      e.clientX - dragStartScreenRef.current.x,
      e.clientY - dragStartScreenRef.current.y
    );
    if (dragDist >= 4) {
      return;
    }

    // Select pixel if mouse was not dragged
    const coord = screenToCanvasCoords(e.clientX, e.clientY);
    if (coord) {
      if (isEyedropperActive && onPickColor) {
        const key = `${coord.x},${coord.y}`;
        const existing = pixels.get(key);
        if (existing) {
          onPickColor(existing.color);
        } else {
          onPickColor('#000000');
        }
      } else {
        onSelectPixel(coord.x, coord.y);
      }
    }
  };

  const handleResetView = () => {
    if (containerRef.current) {
      const { clientWidth, clientHeight } = containerRef.current;
      const initialScale = Math.min(clientWidth / CANVAS_SIZE, clientHeight / CANVAS_SIZE) * 0.85;
      setScale(initialScale);
      setPan({
        x: (clientWidth - CANVAS_SIZE * initialScale) / 2,
        y: (clientHeight - CANVAS_SIZE * initialScale) / 2,
      });
    }
  };

  const handleZoom = (direction: 'in' | 'out') => {
    const factor = direction === 'in' ? 1.3 : 0.75;
    const newScale = Math.min(Math.max(0.2, scale * factor), 60);

    if (containerRef.current) {
      const centerX = containerRef.current.clientWidth / 2;
      const centerY = containerRef.current.clientHeight / 2;
      setPan({
        x: centerX - (centerX - pan.x) * (newScale / scale),
        y: centerY - (centerY - pan.y) * (newScale / scale),
      });
      setScale(newScale);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-slate-950 overflow-hidden select-none cursor-crosshair"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        setIsDragging(false);
        setHoverCoord(null);
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Floating Canvas Controls Overlay */}
      <div className="absolute bottom-24 right-4 z-30 flex flex-col gap-2 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-800 shadow-xl text-slate-300">
        <button
          onClick={() => handleZoom('in')}
          className="p-2 hover:bg-slate-800 hover:text-white rounded-xl transition-all"
          title="Zoom In (+)"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleZoom('out')}
          className="p-2 hover:bg-slate-800 hover:text-white rounded-xl transition-all"
          title="Zoom Out (-)"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={handleResetView}
          className="p-2 hover:bg-slate-800 hover:text-white rounded-xl transition-all"
          title="Reset View"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          onClick={() => setShowGrid(!showGrid)}
          className={`p-2 rounded-xl transition-all ${
            showGrid ? 'bg-emerald-500/20 text-emerald-300' : 'hover:bg-slate-800 hover:text-white'
          }`}
          title="Toggle Grid Lines"
        >
          <Grid className="w-4 h-4" />
        </button>
      </div>

      {/* Live Coordinate Badge */}
      <div className="absolute top-16 left-4 z-30 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 text-xs font-mono text-slate-300 flex items-center gap-3 shadow-lg">
        <div>
          <span className="text-slate-500 mr-1">POS:</span>
          {hoverCoord ? (
            <span className="text-emerald-400 font-bold">({hoverCoord.x}, {hoverCoord.y})</span>
          ) : (
            <span className="text-slate-500">(-, -)</span>
          )}
        </div>
        <div className="border-l border-slate-800 pl-3">
          <span className="text-slate-500 mr-1">ZOOM:</span>
          <span className="text-cyan-300 font-semibold">{Math.round(scale * 100)}%</span>
        </div>
      </div>
    </div>
  );
};
