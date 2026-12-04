import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import type { SubjectItem, TopicItem, TopicType, TreeData, UnitItem, UserSettings } from '../../types';

export const TREE_KEY = ['tree'] as const;
export const SETTINGS_KEY = ['settings'] as const;

export function useTree() {
  return useQuery({
    queryKey: TREE_KEY,
    queryFn: () => apiFetch<TreeData>('/tree'),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => {
      const data = await apiFetch<{ settings: UserSettings }>('/settings');
      return data.settings;
    },
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<UserSettings>) =>
      apiFetch<{ settings: UserSettings }>('/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: SETTINGS_KEY });
      const prev = qc.getQueryData<UserSettings>(SETTINGS_KEY);
      if (prev) {
        qc.setQueryData<UserSettings>(SETTINGS_KEY, { ...prev, ...patch });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(SETTINGS_KEY, ctx.prev);
    },
    onSuccess: (data) => {
      qc.setQueryData(SETTINGS_KEY, data.settings);
    },
  });
}

export function useCreateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; color?: string }) =>
      apiFetch<{ subject: SubjectItem }>('/subjects', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useUpdateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string; name?: string; color?: string }) =>
      apiFetch<{ subject: SubjectItem }>(`/subjects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useDeleteSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/subjects/${id}`, { method: 'DELETE' }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        qc.setQueryData<TreeData>(TREE_KEY, {
          subjects: prev.subjects.filter((s) => s.id !== id),
          units: prev.units.filter((u) => u.subjectId !== id),
          topics: prev.topics.filter((t) => t.subjectId !== id),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useReorderSubjects() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<void>('/subjects/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        const map = new Map(prev.subjects.map((s) => [s.id, s]));
        const reordered = ids
          .map((id, idx) => {
            const item = map.get(id);
            return item ? { ...item, order: idx } : null;
          })
          .filter((x): x is SubjectItem => x !== null);
        qc.setQueryData<TreeData>(TREE_KEY, { ...prev, subjects: reordered });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
  });
}

export function useCreateUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ subjectId, name, color }: { subjectId: string; name: string; color?: string }) =>
      apiFetch<{ unit: UnitItem }>(`/subjects/${subjectId}/units`, {
        method: 'POST',
        body: JSON.stringify({ name, color }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useUpdateUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string; name?: string; color?: string }) =>
      apiFetch<{ unit: UnitItem }>(`/units/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          units: prev.units.map((u) => (u.id === id ? { ...u, ...patch } : u)),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useDeleteUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/units/${id}`, { method: 'DELETE' }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          units: prev.units.filter((u) => u.id !== id),
          topics: prev.topics.filter((t) => t.unitId !== id),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useReorderUnits() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<void>('/units/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        const orderMap = new Map(ids.map((id, idx) => [id, idx]));
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          units: prev.units
            .map((u) => (orderMap.has(u.id) ? { ...u, order: orderMap.get(u.id)! } : u))
            .sort((a, b) => a.order - b.order),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
  });
}

export function useCreateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      unitId,
      name,
      type,
    }: {
      unitId: string;
      name: string;
      type: TopicType;
    }) =>
      apiFetch<{ topic: TopicItem }>(`/units/${unitId}/topics`, {
        method: 'POST',
        body: JSON.stringify({ name, type }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useUpdateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...patch
    }: {
      id: string;
      name?: string;
      color?: string;
      pinned?: boolean;
    }) =>
      apiFetch<{ topic: TopicItem }>(`/topics/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          topics: prev.topics.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useDeleteTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/topics/${id}`, { method: 'DELETE' }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          topics: prev.topics.filter((t) => t.id !== id),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useDuplicateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ topic: TopicItem }>(`/topics/${id}/duplicate`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  });
}

export function useReorderTopics() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<void>('/topics/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      if (prev) {
        const orderMap = new Map(ids.map((id, idx) => [id, idx]));
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          topics: prev.topics
            .map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t))
            .sort((a, b) => a.order - b.order),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
  });
}
