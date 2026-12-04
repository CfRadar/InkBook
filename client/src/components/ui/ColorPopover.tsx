import { useEffect, useRef, useState } from 'react';
import { BLOCK_PALETTE } from '../../types';

interface ColorPopoverProps {
  value: string;
  onChange: (hex: string) => void;
  onClose: () => void;
}

export function ColorPopover({ value, onChange, onClose }: ColorPopoverProps) {
  const [customHex, setCustomHex] = useState(value);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="z-50 w-48 rounded-lg border border-[var(--border-soft)] bg-[#fffdf8] p-2.5 shadow-lg"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="grid grid-cols-5 gap-1.5 mb-2">
        {BLOCK_PALETTE.map((swatch) => (
          <button
            key={swatch.hex}
            type="button"
            title={swatch.name}
            aria-label={`Select ${swatch.name} colour`}
            onClick={() => {
              onChange(swatch.hex);
              onClose();
            }}
            className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
              value.toLowerCase() === swatch.hex.toLowerCase()
                ? 'border-ink-blue ring-2 ring-ink-blue/40'
                : 'border-black/15'
            }`}
            style={{ backgroundColor: swatch.hex }}
          />
        ))}
      </div>
      <div className="flex items-center gap-1.5 pt-1.5 border-t border-[var(--border-soft)]">
        <input
          type="color"
          aria-label="Custom colour"
          value={customHex}
          onChange={(e) => {
            setCustomHex(e.target.value);
            onChange(e.target.value);
          }}
          className="h-6 w-7 cursor-pointer rounded border border-black/15 bg-transparent p-0"
        />
        <span className="font-ui text-[11px] text-neutral-500 uppercase">{customHex}</span>
      </div>
    </div>
  );
}
