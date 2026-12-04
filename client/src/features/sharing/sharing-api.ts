import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import type { SubjectItem, TopicItem, UnitItem } from '../../types';

export type ShareScopeType = 'ALL' | 'SUBJECT' | 'UNIT' | 'TOPIC';

export interface OutgoingShare {
  id: string;
  username: string;
  scopeType: ShareScopeType;
  scopeId: string | null;
}

export interface SharedGroup {
  owner: { id: string; username: string };
  subjects: SubjectItem[];
  units: UnitItem[];
  topics: TopicItem[];
}

export const OUTGOING_SHARES_KEY = ['shares', 'outgoing'] as const;
export const SHARED_TREE_KEY = ['shared', 'tree'] as const;

export function useOutgoingShares() {
  return useQuery({
    queryKey: OUTGOING_SHARES_KEY,
    queryFn: async () => {
      const res = await apiFetch<{ shares: OutgoingShare[] }>('/shares/outgoing');
      return res.shares;
    },
  });
}

export function useSharedTree() {
  return useQuery({
    queryKey: SHARED_TREE_KEY,
    queryFn: async () => {
      const res = await apiFetch<{ groups: SharedGroup[] }>('/shared/tree');
      return res.groups;
    },
  });
}

export function useCreateShare() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { username: string; scopeType: ShareScopeType; scopeId?: string | null }) =>
      apiFetch<{ share: OutgoingShare }>('/shares', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: OUTGOING_SHARES_KEY }),
  });
}

export function useRevokeShare() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/shares/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: OUTGOING_SHARES_KEY }),
  });
}
