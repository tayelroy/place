import React, { useState } from 'react';
import { TemplateOverlay } from '../types/canvas';
import { PRESET_TEMPLATES } from '../config/constants';
import { 
  Layers, 
  X, 
  Upload, 
  Eye, 
  EyeOff, 
  Move, 
  SlidersHorizontal,
  Check
} from 'lucide-react';

interface TemplateOverlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  overlay: TemplateOverlay;
  onUpdateOverlay: (updated: TemplateOverlay) => void;
}

export const TemplateOverlayModal: React.FC<TemplateOverlayModalProps> = ({
  isOpen,
  onClose,
  overlay,
  onUpdateOverlay,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onUpdateOverlay({
            ...overlay,
            id: `custom-${Date.now()}`,
            name: file.name,
            imageUrl: event.target.result as string,
            visible: true,
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectPreset = (preset: typeof PRESET_TEMPLATES[0]) => {
    setSelectedPresetId(preset.id);
    onUpdateOverlay({
      ...overlay,
      id: preset.id,
      name: preset.name,
      imageUrl: preset.imageUrl,
      x: preset.x,
      y: preset.y,
      width: preset.width,
      height: preset.height,
      opacity: preset.opacity,
      visible: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-200 relative space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-white">Community Template Overlay</h3>
              <p className="text-xs text-slate-400">Align image reference templates over canvas grid</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle Overlay Visibility */}
        <div className="flex items-center justify-between bg-slate-950 p-3 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-2">
            {overlay.visible ? (
              <Eye className="w-4 h-4 text-emerald-400" />
            ) : (
              <EyeOff className="w-4 h-4 text-slate-500" />
            )}
            <span className="text-xs font-bold text-white">
              Template Visibility: {overlay.visible ? 'ACTIVE' : 'HIDDEN'}
            </span>
          </div>
          <button
            onClick={() => onUpdateOverlay({ ...overlay, visible: !overlay.visible })}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              overlay.visible
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {overlay.visible ? 'Hide Overlay' : 'Show Overlay'}
          </button>
        </div>

        {/* Upload Custom Image or Select Preset */}
        <div className="space-y-3">
          <div className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">
            Select Template Image
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Custom Upload Box */}
            <label className="border-2 border-dashed border-slate-800 hover:border-violet-500/60 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-colors group bg-slate-950/50">
              <Upload className="w-6 h-6 text-slate-400 group-hover:text-violet-400 transition-colors mb-1" />
              <span className="text-xs font-bold text-white">Upload Custom PNG/JPEG</span>
              <span className="text-[10px] text-slate-500">Drag & drop or click</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>

            {/* Presets */}
            <div className="space-y-2">
              {PRESET_TEMPLATES.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handleSelectPreset(preset)}
                  className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between text-xs transition-all ${
                    selectedPresetId === preset.id
                      ? 'bg-violet-500/15 border-violet-500/50 text-white font-bold'
                      : 'bg-slate-950/50 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <img src={preset.imageUrl} alt={preset.name} className="w-5 h-5 rounded object-cover" />
                    <span className="truncate">{preset.name}</span>
                  </div>
                  {selectedPresetId === preset.id && <Check className="w-4 h-4 text-violet-400 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Overlay Placement & Scale Controls */}
        <div className="space-y-4 bg-slate-950 p-4 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-slate-400">
            <Move className="w-4 h-4 text-cyan-400" /> Positioning & Scale
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400 text-[11px]">Grid X Position:</label>
              <input
                type="number"
                min={0}
                max={999}
                value={overlay.x}
                onChange={(e) => onUpdateOverlay({ ...overlay, x: parseInt(e.target.value) || 0 })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-white mt-1 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[11px]">Grid Y Position:</label>
              <input
                type="number"
                min={0}
                max={999}
                value={overlay.y}
                onChange={(e) => onUpdateOverlay({ ...overlay, y: parseInt(e.target.value) || 0 })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-white mt-1 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[11px]">Width (px):</label>
              <input
                type="number"
                min={10}
                max={1000}
                value={overlay.width}
                onChange={(e) => onUpdateOverlay({ ...overlay, width: parseInt(e.target.value) || 100 })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-white mt-1 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[11px]">Height (px):</label>
              <input
                type="number"
                min={10}
                max={1000}
                value={overlay.height}
                onChange={(e) => onUpdateOverlay({ ...overlay, height: parseInt(e.target.value) || 100 })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-white mt-1 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Opacity Slider */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" /> Overlay Opacity:
              </span>
              <span className="font-mono text-white font-bold">{Math.round(overlay.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={overlay.opacity}
              onChange={(e) => onUpdateOverlay({ ...overlay, opacity: parseFloat(e.target.value) })}
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shadow-lg shadow-violet-600/20 transition-all"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
