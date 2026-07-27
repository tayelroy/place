import React, { useState } from 'react';
import { COLOR_PALETTE } from '../config/constants';
import { Pipette, Check } from 'lucide-react';

interface ColorPickerProps {
  selectedColor: string;
  onSelectColor: (color: string) => void;
  isEyedropperActive: boolean;
  onToggleEyedropper: () => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
  selectedColor,
  onSelectColor,
  isEyedropperActive,
  onToggleEyedropper,
}) => {
  const [customHex, setCustomHex] = useState<string>(selectedColor);

  const handleCustomHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomHex(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      onSelectColor(val.toUpperCase());
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 bg-slate-950/90 backdrop-blur-xl border border-slate-800 p-2.5 rounded-2xl shadow-xl">
      {/* Palette Colors */}
      <div className="flex items-center gap-1.5 flex-wrap max-w-xs sm:max-w-md">
        {COLOR_PALETTE.map((color) => {
          const isSelected = selectedColor.toUpperCase() === color.toUpperCase();
          return (
            <button
              key={color}
              onClick={() => {
                onSelectColor(color);
                setCustomHex(color);
              }}
              style={{ backgroundColor: color }}
              className={`w-7 h-7 rounded-lg border transition-all duration-150 flex items-center justify-center ${
                isSelected
                  ? 'border-white ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-950 scale-110 shadow-lg'
                  : 'border-white/10 hover:scale-105 hover:border-white/40'
              }`}
              title={`Select ${color}`}
            >
              {isSelected && <Check className={`w-3.5 h-3.5 ${color === '#FFFFFF' || color === '#E4E4E4' ? 'text-black' : 'text-white'}`} />}
            </button>
          );
        })}
      </div>

      {/* Divider */}
      <div className="h-6 w-[1px] bg-slate-800 hidden sm:block" />

      {/* Custom Color Input */}
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={selectedColor}
          onChange={(e) => {
            onSelectColor(e.target.value.toUpperCase());
            setCustomHex(e.target.value.toUpperCase());
          }}
          className="w-8 h-8 rounded-lg bg-transparent border border-slate-700 cursor-pointer p-0.5"
          title="Pick Custom Color"
        />
        <input
          type="text"
          value={customHex}
          onChange={handleCustomHexChange}
          placeholder="#RRGGBB"
          maxLength={7}
          className="w-20 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-emerald-500 uppercase"
        />
      </div>

      {/* Eye Dropper Tool */}
      <button
        onClick={onToggleEyedropper}
        className={`p-2 rounded-xl transition-all duration-200 border ${
          isEyedropperActive
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60 shadow-lg shadow-emerald-500/20'
            : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
        }`}
        title="Sample Color from Canvas (Eye Dropper)"
      >
        <Pipette className="w-4 h-4" />
      </button>
    </div>
  );
};
