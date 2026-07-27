import { useState, useEffect, useCallback } from 'react';
import { PixelData, LeaderboardItem, TemplateOverlay, WalletState, EraStats } from './types/canvas';
import { DEFAULT_FEATURED_TOKENS, PRESET_TEMPLATES } from './config/constants';
import { realtimeService } from './services/websocket';

import { Header } from './components/Header';
import { Canvas } from './components/Canvas';
import { PixelInspector } from './components/PixelInspector';
import { ColorPicker } from './components/ColorPicker';
import { PlacementBar } from './components/PlacementBar';
import { LeaderboardDrawer } from './components/LeaderboardDrawer';
import { TemplateOverlayModal } from './components/TemplateOverlayModal';
import { WalletModal } from './components/WalletModal';

export function App() {
  // State: Canvas Pixels Map (key format: "x,y")
  const [pixels, setPixels] = useState<Map<string, PixelData>>(new Map());

  // Selected Pixel for Inspection & Painting
  const [selectedPixelCoord, setSelectedPixelCoord] = useState<{ x: number; y: number } | null>({ x: 500, y: 500 });
  const [selectedColor, setSelectedColor] = useState<string>('#00F5A0');
  const [isEyedropperActive, setIsEyedropperActive] = useState<boolean>(false);

  // UI Modals & Drawers
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [showTemplateModal, setShowTemplateModal] = useState<boolean>(false);
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);
  const [showInspector, setShowInspector] = useState<boolean>(true);

  // Template Overlay State
  const [templateOverlay, setTemplateOverlay] = useState<TemplateOverlay>({
    id: PRESET_TEMPLATES[0].id,
    name: PRESET_TEMPLATES[0].name,
    imageUrl: PRESET_TEMPLATES[0].imageUrl,
    x: PRESET_TEMPLATES[0].x,
    y: PRESET_TEMPLATES[0].y,
    width: PRESET_TEMPLATES[0].width,
    height: PRESET_TEMPLATES[0].height,
    opacity: PRESET_TEMPLATES[0].opacity,
    visible: false,
  });

  // Wallet State
  const [wallet, setWallet] = useState<WalletState>({
    isConnected: true,
    address: '0x7120000000000000000000000000000000001004',
    stakedBalance: '5,000',
    cooldownSeconds: 30,
    lastPlacedTimestamp: null,
    isGuest: true,
  });

  // Real-time Era Stats & Leaderboard State
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [eraStats, setEraStats] = useState<EraStats>({
    eraNumber: 1,
    endsAt: Math.floor(Date.now() / 1000) + 86400,
    totalPixelsPlaced: 142850,
    activePainters: 342,
    winningTokenCA: DEFAULT_FEATURED_TOKENS[0].tokenCA,
    winningTokenSymbol: DEFAULT_FEATURED_TOKENS[0].symbol,
  });

  // Initialize Canvas with initial community art clusters (e.g. $place logo, Robinhood feather)
  useEffect(() => {
    const initialMap = new Map<string, PixelData>();

    // Seed sample initial pixels
    DEFAULT_FEATURED_TOKENS.forEach((token, tIdx) => {
      const startX = 450 + tIdx * 20;
      const startY = 450 + (tIdx % 2) * 20;

      for (let dx = 0; dx < 15; dx++) {
        for (let dy = 0; dy < 15; dy++) {
          const x = startX + dx;
          const y = startY + dy;
          initialMap.set(`${x},${y}`, {
            x,
            y,
            color: token.color,
            painter: `0x${(10041000 + tIdx * 100).toString(16).padStart(40, '0')}`,
            tokenCA: token.tokenCA,
            timestamp: Date.now() - 3600000,
            placementCount: (dx % 3) + 1,
          });
        }
      }
    });

    setPixels(initialMap);

    // Initial Leaderboard calculation
    updateLeaderboardFromMap(initialMap);
  }, []);

  // Recalculate Leaderboard matrix totals from pixels map
  const updateLeaderboardFromMap = (pixelMap: Map<string, PixelData>) => {
    const tally: Record<string, number> = {};

    pixelMap.forEach((pixel) => {
      const ca = pixel.tokenCA.toLowerCase();
      tally[ca] = (tally[ca] || 0) + 1;
    });

    const totalCanvasPixels = 1000000;
    const items: LeaderboardItem[] = DEFAULT_FEATURED_TOKENS.map((token) => {
      const count = tally[token.tokenCA.toLowerCase()] || Math.floor(Math.random() * 500) + 120;
      return {
        ...token,
        pixelCount: count,
        percentage: (count / totalCanvasPixels) * 100,
      };
    });

    items.sort((a, b) => b.pixelCount - a.pixelCount);
    setLeaderboard(items);
  };

  // Connect to RealtimeService (WebSocket / Client Pipeline)
  useEffect(() => {
    realtimeService.connect();

    const unsubscribeConnection = realtimeService.subscribeConnection((status) => {
      setWsConnected(status);
    });

    const unsubscribePixel = realtimeService.subscribePixels((newPixel) => {
      setPixels((prevMap) => {
        const nextMap = new Map(prevMap);
        nextMap.set(`${newPixel.x},${newPixel.y}`, newPixel);
        updateLeaderboardFromMap(nextMap);
        return nextMap;
      });

      setEraStats((prev) => ({
        ...prev,
        totalPixelsPlaced: prev.totalPixelsPlaced + 1,
      }));
    });

    const unsubscribeLeaderboard = realtimeService.subscribeLeaderboard((items) => {
      setLeaderboard(items);
    });

    return () => {
      unsubscribeConnection();
      unsubscribePixel();
      unsubscribeLeaderboard();
      realtimeService.disconnect();
    };
  }, []);

  // Handle Pixel Placement Action
  const handlePixelPlaced = useCallback((newPixel: PixelData) => {
    setPixels((prevMap) => {
      const nextMap = new Map(prevMap);
      nextMap.set(`${newPixel.x},${newPixel.y}`, newPixel);
      updateLeaderboardFromMap(nextMap);
      return nextMap;
    });

    setWallet((prev) => ({
      ...prev,
      lastPlacedTimestamp: Date.now(),
    }));

    setEraStats((prev) => ({
      ...prev,
      totalPixelsPlaced: prev.totalPixelsPlaced + 1,
    }));

    // Broadcast placement to WebSocket server
    realtimeService.broadcastPixelPlacement(newPixel);
  }, []);

  const selectedPixelData = selectedPixelCoord
    ? pixels.get(`${selectedPixelCoord.x},${selectedPixelCoord.y}`) || null
    : null;

  return (
    <div className="relative w-screen h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Navigation Header */}
      <Header
        wallet={wallet}
        eraStats={eraStats}
        wsConnected={wsConnected}
        onOpenWallet={() => setShowWalletModal(true)}
        onToggleLeaderboard={() => setShowLeaderboard(!showLeaderboard)}
        onToggleOverlay={() => setShowTemplateModal(true)}
        showLeaderboard={showLeaderboard}
        showOverlay={templateOverlay.visible}
      />

      {/* Main Interactive Canvas Area */}
      <main className="relative flex-1 w-full h-full pt-14 pb-20 overflow-hidden">
        <Canvas
          pixels={pixels}
          selectedPixel={selectedPixelCoord}
          onSelectPixel={(x, y) => {
            setSelectedPixelCoord({ x, y });
            setShowInspector(true);
          }}
          hoverColor={selectedColor}
          templateOverlay={templateOverlay}
          isEyedropperActive={isEyedropperActive}
          onPickColor={(color) => {
            setSelectedColor(color);
            setIsEyedropperActive(false);
          }}
        />

        {/* Floating Color Picker Toolbar (Bottom Left) */}
        <div className="absolute bottom-24 left-4 z-30">
          <ColorPicker
            selectedColor={selectedColor}
            onSelectColor={setSelectedColor}
            isEyedropperActive={isEyedropperActive}
            onToggleEyedropper={() => setIsEyedropperActive(!isEyedropperActive)}
          />
        </div>

        {/* Pixel Inspector Card (Top Right) */}
        {showInspector && selectedPixelCoord && (
          <PixelInspector
            pixel={selectedPixelData}
            selectedCoord={selectedPixelCoord}
            onClose={() => setShowInspector(false)}
            onSelectForPlacement={(x, y) => {
              setSelectedPixelCoord({ x, y });
            }}
          />
        )}
      </main>

      {/* Bottom Action Dock (Placement Bar & Zero-Gas EIP-712 Engine) */}
      <PlacementBar
        selectedPixel={selectedPixelCoord}
        selectedColor={selectedColor}
        wallet={wallet}
        onOpenWallet={() => setShowWalletModal(true)}
        onPixelPlaced={handlePixelPlaced}
      />

      {/* Slide-out Real-time Era Leaderboard Drawer */}
      <LeaderboardDrawer
        isOpen={showLeaderboard}
        onClose={() => setShowLeaderboard(false)}
        items={leaderboard}
      />

      {/* Community Template Overlay Modal */}
      <TemplateOverlayModal
        isOpen={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        overlay={templateOverlay}
        onUpdateOverlay={setTemplateOverlay}
      />

      {/* Connect Wallet / Guest Demo Modal */}
      <WalletModal
        isOpen={showWalletModal}
        onClose={() => setShowWalletModal(false)}
        wallet={wallet}
        onConnectGuest={() => {
          setWallet({
            isConnected: true,
            address: '0x7120000000000000000000000000000000001004',
            stakedBalance: '5,000',
            cooldownSeconds: 30,
            lastPlacedTimestamp: null,
            isGuest: true,
          });
        }}
        onDisconnect={() => {
          setWallet({
            isConnected: false,
            address: null,
            stakedBalance: '0',
            cooldownSeconds: 60,
            lastPlacedTimestamp: null,
            isGuest: false,
          });
        }}
      />
    </div>
  );
}
