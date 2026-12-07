import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { TREE_KEY } from '../hierarchy/hierarchy-api';

interface TrashItem {
  kind: 'subject' | 'unit' | 'topic';
  id: string;
  name: string;
  deletedAt: string;
}

export function TrashModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['trash'],
    queryFn: async () => {
      const res = await apiFetch<{ items: TrashItem[] }>('/trash');
      return res.items;
    },
  });

  const restore = useMutation({
    mutationFn: (body: { kind: string; id: string }) =>
      apiFetch<void>('/trash/restore', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['trash'] });
      void qc.invalidateQueries({ queryKey: TREE_KEY });
    },
  });

  const hardDelete = useMutation({
    mutationFn: ({ kind, id }: { kind: string; id: string }) =>
      apiFetch<void>(`/trash/${kind}/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trash'] }),
  });

  const emptyTrash = useMutation({
    mutationFn: async () => {
      await Promise.all(
        items.map((item) => apiFetch<void>(`/trash/${item.kind}/${item.id}`, { method: 'DELETE' })),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trash'] }),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-ui text-sm font-bold text-ink-black">Trash</h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                disabled={emptyTrash.isPending}
                onClick={() => {
                  if (window.confirm(`Permanently delete all ${items.length} item(s) in Trash?`)) {
                    emptyTrash.mutate();
                  }
                }}
                className="rounded px-2 py-1 font-ui text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                {emptyTrash.isPending ? 'Emptying...' : 'Empty Trash'}
              </button>
            )}
            <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <p className="font-ui text-xs text-neutral-500">Loading...</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center font-ui text-xs text-neutral-400">Trash is empty.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-1.5">
            {items.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="flex items-center justify-between rounded-md border border-[var(--border-soft)] bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="font-ui text-[10px] uppercase font-bold text-neutral-400 mr-1.5">
                    {item.kind}
                  </span>
                  <span className="font-ui text-xs font-medium text-ink-black truncate">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => restore.mutate({ kind: item.kind, id: item.id })}
                    title="Restore"
                    className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Permanently delete "${item.name}"? This cannot be undone.`)) {
                        hardDelete.mutate({ kind: item.kind, id: item.id });
                      }
                    }}
                    title="Delete permanently"
                    className="rounded p-1 text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
