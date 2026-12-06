import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react';

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // AudioContext blocked or unavailable
  }
}

export function StudyTimer() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [customMins, setCustomMins] = useState('30');
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; right: number }>({ top: 44, right: 16 });

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((prev) => {
        if (mode === 'stopwatch') return prev + 1;
        if (prev <= 1) {
          setRunning(false);
          playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  useEffect(() => {
    if (!open) return;
    const updatePos = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    };
    updatePos();
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inButton = containerRef.current?.contains(target);
      const inDropdown = dropdownRef.current?.contains(target);
      if (!inButton && !inDropdown) {
        setOpen(false);
      }
    };
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const setPreset = (minutes: number) => {
    setRunning(false);
    setMode('countdown');
    setSeconds(minutes * 60);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Study Timer"
        className={`inline-flex items-center gap-1.5 rounded-md border border-[var(--border-soft)] px-2 py-1 font-ui text-xs font-medium transition-colors ${
          running
            ? 'bg-[#d4efd2] text-emerald-900'
            : 'bg-white/70 text-neutral-700 hover:bg-white'
        }`}
      >
        <TimerIcon className="h-3.5 w-3.5" />
        <span className="font-mono">{running || seconds !== 25 * 60 ? formatted : 'Timer'}</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ top: coords.top, right: coords.right }}
            className="fixed z-[70] w-64 rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-3.5 shadow-xl space-y-3"
          >
          <div className="flex items-center justify-between">
            <span className="font-ui text-xs font-bold uppercase tracking-wider text-neutral-600">
              Study Timer
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode('countdown');
                  setSeconds(25 * 60);
                }}
                className={`rounded px-1.5 py-0.5 font-ui text-[10px] font-semibold ${
                  mode === 'countdown' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-500'
                }`}
              >
                Timer
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode('stopwatch');
                  setSeconds(0);
                }}
                className={`rounded px-1.5 py-0.5 font-ui text-[10px] font-semibold ${
                  mode === 'stopwatch' ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-500'
                }`}
              >
                Stopwatch
              </button>
            </div>
          </div>

          <div className="text-center font-mono text-3xl font-bold text-ink-black py-1">
            {formatted}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--cover-bg)] px-3.5 py-1.5 font-ui text-xs font-semibold text-white hover:opacity-95"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSeconds(mode === 'stopwatch' ? 0 : 25 * 60);
              }}
              className="rounded-md border border-[var(--border-soft)] bg-white p-1.5 text-neutral-700 hover:bg-neutral-50"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {mode === 'countdown' && (
            <>
              <div className="grid grid-cols-4 gap-1 pt-1 border-t border-[var(--border-soft)]">
                {[5, 15, 25, 50].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPreset(m)}
                    className="rounded border border-[var(--border-soft)] bg-white py-1 font-ui text-[11px] font-medium hover:bg-neutral-50"
                  >
                    {m}m
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={customMins}
                  onChange={(e) => setCustomMins(e.target.value)}
                  className="w-16 rounded border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const n = Number(customMins);
                    if (n > 0) setPreset(n);
                  }}
                  className="flex-1 rounded border border-[var(--border-soft)] bg-white py-1 font-ui text-xs font-medium hover:bg-neutral-50"
                >
                  Set mins
                </button>
              </div>
            </>
          )}
          </div>,
          document.body
        )}
    </div>
  );
}
