import { useState, type FormEvent } from 'react';
import { Share2, Trash2, X } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { useTree } from '../hierarchy/hierarchy-api';
import {
  useCreateShare,
  useOutgoingShares,
  useRevokeShare,
  type ShareScopeType,
} from './sharing-api';

interface ShareModalProps {
  currentSubjectId?: string;
  currentUnitId?: string;
  currentTopicId?: string;
  onClose: () => void;
}

export function ShareModal({
  currentSubjectId,
  currentUnitId,
  currentTopicId,
  onClose,
}: ShareModalProps) {
  const { data: tree } = useTree();
  const { data: shares = [] } = useOutgoingShares();
  const createShare = useCreateShare();
  const revokeShare = useRevokeShare();

  const [username, setUsername] = useState('');
  const [scopeType, setScopeType] = useState<ShareScopeType>(
    currentTopicId ? 'TOPIC' : currentUnitId ? 'UNIT' : currentSubjectId ? 'SUBJECT' : 'ALL',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const scopeId =
    scopeType === 'TOPIC'
      ? currentTopicId
      : scopeType === 'UNIT'
        ? currentUnitId
        : scopeType === 'SUBJECT'
          ? currentSubjectId
          : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await createShare.mutateAsync({ username, scopeType, scopeId });
      setSuccessMsg(`Shared view-only access with ${username}`);
      setUsername('');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to create share');
    }
  };

  const describeScope = (type: ShareScopeType, id: string | null) => {
    if (type === 'ALL') return 'Entire Notebook';
    if (type === 'SUBJECT') {
      return `Subject: ${tree?.subjects.find((s) => s.id === id)?.name ?? id}`;
    }
    if (type === 'UNIT') {
      return `Unit: ${tree?.units.find((u) => u.id === id)?.name ?? id}`;
    }
    return `Topic: ${tree?.topics.find((t) => t.id === id)?.name ?? id}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-ink-blue" />
            <h2 className="font-ui text-sm font-bold text-ink-black">
              Share Notes (View-Only)
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block font-ui text-xs font-medium text-neutral-600 mb-1">
              Recipient Username
            </label>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username..."
              className="w-full rounded-md border border-[var(--border-soft)] bg-white px-3 py-1.5 font-ui text-xs focus:outline-none focus:ring-2 focus:ring-ink-blue/30"
            />
          </div>

          <div>
            <label className="block font-ui text-xs font-medium text-neutral-600 mb-1">
              Scope
            </label>
            <select
              value={scopeType}
              onChange={(e) => setScopeType(e.target.value as ShareScopeType)}
              className="w-full rounded-md border border-[var(--border-soft)] bg-white px-3 py-1.5 font-ui text-xs"
            >
              {currentTopicId && <option value="TOPIC">Current Topic</option>}
              {currentUnitId && <option value="UNIT">Current Unit</option>}
              {currentSubjectId && <option value="SUBJECT">Current Subject</option>}
              <option value="ALL">Entire Notebook</option>
            </select>
          </div>

          {errorMsg && (
            <p className="rounded bg-[#f9d6d5] px-2.5 py-1.5 font-ui text-xs text-red-900">
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p className="rounded bg-[#d4efd2] px-2.5 py-1.5 font-ui text-xs text-emerald-900">
              {successMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={createShare.isPending}
            className="w-full rounded-md bg-[var(--cover-bg)] py-2 font-ui text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            {createShare.isPending ? 'Sharing...' : 'Share View-Only'}
          </button>
        </form>

        <div className="border-t border-[var(--border-soft)] pt-3">
          <h3 className="font-ui text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
            Active Shares ({shares.length})
          </h3>
          {shares.length === 0 ? (
            <p className="font-ui text-xs text-neutral-400">Not shared with anyone yet.</p>
          ) : (
            <div className="max-h-44 overflow-y-auto space-y-1.5">
              {shares.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="font-ui text-xs font-semibold text-ink-black truncate">
                      @{s.username}
                    </p>
                    <p className="font-ui text-[11px] text-neutral-500 truncate">
                      {describeScope(s.scopeType, s.scopeId)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => revokeShare.mutate(s.id)}
                    title="Revoke share"
                    className="rounded p-1 text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
