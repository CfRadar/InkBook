import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface SearchResult {
  topicId: string;
  subjectId: string;
  unitId: string;
  name: string;
  type: string;
  snippet: string;
}

export function SearchModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSelectedIdx(0);
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      apiFetch<{ results: SearchResult[] }>(`/search?q=${encodeURIComponent(q)}`)
        .then((res) => {
          setResults(res.results);
          setSelectedIdx(0);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Search failed');
          setResults([]);
        })
        .finally(() => setLoading(false));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  const openResult = (r: SearchResult) => {
    navigate(`/s/${r.subjectId}/u/${r.unitId}/t/${r.topicId}`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-20 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-soft)] px-4 py-3">
          <Search className="h-4 w-4 text-neutral-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown' && results.length > 0) {
                e.preventDefault();
                setSelectedIdx((i) => (i + 1) % results.length);
              } else if (e.key === 'ArrowUp' && results.length > 0) {
                e.preventDefault();
                setSelectedIdx((i) => (i - 1 + results.length) % results.length);
              } else if (e.key === 'Enter' && results[selectedIdx]) {
                e.preventDefault();
                openResult(results[selectedIdx]);
              }
            }}
            placeholder="Search topics, notes, and Q&A..."
            className="flex-1 bg-transparent font-ui text-sm text-ink-black focus:outline-none"
          />
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {loading ? (
            <p className="p-4 text-center font-ui text-xs text-neutral-500">Searching...</p>
          ) : error ? (
            <p className="p-4 text-center font-ui text-xs text-red-700">{error}</p>
          ) : results.length === 0 ? (
            <p className="p-4 text-center font-ui text-xs text-neutral-400">
              {query.trim() ? 'No matching topics or notes.' : 'Type to search your notebook.'}
            </p>
          ) : (
            results.map((r, idx) => (
              <button
                key={r.topicId}
                type="button"
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => openResult(r)}
                className={`w-full text-left rounded-lg px-3 py-2 transition-colors ${
                  idx === selectedIdx ? 'bg-[#f4ede0]' : 'hover:bg-[#f4ede0]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-ui text-xs font-semibold text-ink-blue">{r.name}</span>
                  <span className="rounded bg-black/5 px-1.5 py-0.5 font-ui text-[10px] font-bold">
                    {r.type}
                  </span>
                </div>
                <p className="font-ui text-[11px] text-neutral-500 truncate mt-0.5">{r.snippet}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
