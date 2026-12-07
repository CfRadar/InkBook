import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { getLocalJson, setLocalJson } from '../../lib/local-cache';
import type { SubjectItem, TopicItem, TopicType, TreeData, UnitItem, UserSettings } from '../../types';

export const TREE_KEY = ['tree'] as const;
export const SETTINGS_KEY = ['settings'] as const;

export function useTree() {
  return useQuery({
    queryKey: TREE_KEY,
    queryFn: async () => {
      const data = await apiFetch<TreeData>('/tree');
      setLocalJson('tree', data);
      return data;
    },
    initialData: () => getLocalJson<TreeData>('tree'),
    initialDataUpdatedAt: 0,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => {
      const data = await apiFetch<{ settings: UserSettings }>('/settings');
      setLocalJson('settings', data.settings);
      return data.settings;
    },
    initialData: () => getLocalJson<UserSettings>('settings'),
    initialDataUpdatedAt: 0,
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
      setLocalJson('settings', data.settings);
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
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      const tempId = `temp-subj-${Date.now()}`;
      if (prev) {
        const optimistic: SubjectItem = {
          id: tempId,
          name: body.name,
          color: body.color ?? '#f3ecdf',
          order: prev.subjects.length,
        };
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          subjects: [...prev.subjects, optimistic],
        });
      }
      return { prev, tempId };
    },
    onSuccess: (data, _vars, ctx) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) => {
        if (!curr) return curr;
        const hasTemp = ctx?.tempId && curr.subjects.some((s) => s.id === ctx.tempId);
        return {
          ...curr,
          subjects: hasTemp
            ? curr.subjects.map((s) => (s.id === ctx.tempId ? data.subject : s))
            : [...curr.subjects, data.subject],
        };
      });
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
    onSuccess: (data) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) =>
        curr
          ? {
              ...curr,
              subjects: curr.subjects.map((s) => (s.id === data.subject.id ? data.subject : s)),
            }
          : curr,
      );
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
        const next = { ...prev, subjects: reordered };
        qc.setQueryData<TreeData>(TREE_KEY, next);
        setLocalJson('tree', next);
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(TREE_KEY, ctx.prev);
        setLocalJson('tree', ctx.prev);
      }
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
    onMutate: async ({ subjectId, name, color }) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      const tempId = `temp-unit-${Date.now()}`;
      if (prev) {
        const optimistic: UnitItem = {
          id: tempId,
          subjectId,
          name,
          color: color ?? '#f3ecdf',
          order: prev.units.filter((u) => u.subjectId === subjectId).length,
        };
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          units: [...prev.units, optimistic],
        });
      }
      return { prev, tempId };
    },
    onSuccess: (data, _vars, ctx) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) => {
        if (!curr) return curr;
        const hasTemp = ctx?.tempId && curr.units.some((u) => u.id === ctx.tempId);
        return {
          ...curr,
          units: hasTemp
            ? curr.units.map((u) => (u.id === ctx.tempId ? data.unit : u))
            : [...curr.units, data.unit],
        };
      });
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
    onSuccess: (data) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) =>
        curr
          ? {
              ...curr,
              units: curr.units.map((u) => (u.id === data.unit.id ? data.unit : u)),
            }
          : curr,
      );
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
        const next = {
          ...prev,
          units: prev.units
            .map((u) => (orderMap.has(u.id) ? { ...u, order: orderMap.get(u.id)! } : u))
            .sort((a, b) => a.order - b.order),
        };
        qc.setQueryData<TreeData>(TREE_KEY, next);
        setLocalJson('tree', next);
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(TREE_KEY, ctx.prev);
        setLocalJson('tree', ctx.prev);
      }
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
    onMutate: async ({ unitId, name, type }) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      const tempId = `temp-topic-${Date.now()}`;
      if (prev) {
        const unit = prev.units.find((u) => u.id === unitId);
        const optimistic: TopicItem = {
          id: tempId,
          unitId,
          subjectId: unit?.subjectId ?? '',
          name,
          type,
          color: '#f3ecdf',
          order: prev.topics.filter((t) => t.unitId === unitId).length,
          pinned: false,
        };
        qc.setQueryData<TreeData>(TREE_KEY, {
          ...prev,
          topics: [...prev.topics, optimistic],
        });
      }
      return { prev, tempId };
    },
    onSuccess: (data, _vars, ctx) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) => {
        if (!curr) return curr;
        const hasTemp = ctx?.tempId && curr.topics.some((t) => t.id === ctx.tempId);
        return {
          ...curr,
          topics: hasTemp
            ? curr.topics.map((t) => (t.id === ctx.tempId ? data.topic : t))
            : [...curr.topics, data.topic],
        };
      });
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
    onSuccess: (data) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) =>
        curr
          ? {
              ...curr,
              topics: curr.topics.map((t) => (t.id === data.topic.id ? data.topic : t)),
            }
          : curr,
      );
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
  });
}

export function useDuplicateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ topic: TopicItem }>(`/topics/${id}/duplicate`, { method: 'POST' }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: TREE_KEY });
      const prev = qc.getQueryData<TreeData>(TREE_KEY);
      const tempId = `temp-dup-${Date.now()}`;
      if (prev) {
        const src = prev.topics.find((t) => t.id === id);
        if (src) {
          const optimistic: TopicItem = {
            ...src,
            id: tempId,
            name: `${src.name} (Copy)`,
            order: prev.topics.filter((t) => t.unitId === src.unitId).length,
          };
          qc.setQueryData<TreeData>(TREE_KEY, {
            ...prev,
            topics: [...prev.topics, optimistic],
          });
        }
      }
      return { prev, tempId };
    },
    onSuccess: (data, _vars, ctx) => {
      qc.setQueryData<TreeData>(TREE_KEY, (curr) => {
        if (!curr) return curr;
        const hasTemp = ctx?.tempId && curr.topics.some((t) => t.id === ctx.tempId);
        return {
          ...curr,
          topics: hasTemp
            ? curr.topics.map((t) => (t.id === ctx.tempId ? data.topic : t))
            : [...curr.topics, data.topic],
        };
      });
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(TREE_KEY, ctx.prev);
    },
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
        const next = {
          ...prev,
          topics: prev.topics
            .map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t))
            .sort((a, b) => a.order - b.order),
        };
        qc.setQueryData<TreeData>(TREE_KEY, next);
        setLocalJson('tree', next);
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(TREE_KEY, ctx.prev);
        setLocalJson('tree', ctx.prev);
      }
    },
  });
}

export function useMoveTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      targetUnitId,
      promoteToUnit,
    }: {
      id: string;
      targetUnitId?: string;
      promoteToUnit?: boolean;
    }) =>
      apiFetch<{ topic: TopicItem; createdUnit: UnitItem | null }>(`/topics/${id}/move`, {
        method: 'POST',
        body: JSON.stringify({ targetUnitId, promoteToUnit }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TREE_KEY });
    },
  });
}

export function useMoveUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      targetSubjectId,
      promoteToSubject,
    }: {
      id: string;
      targetSubjectId?: string;
      promoteToSubject?: boolean;
    }) =>
      apiFetch<{ unit: UnitItem; createdSubject: SubjectItem | null }>(`/units/${id}/move`, {
        method: 'POST',
        body: JSON.stringify({ targetSubjectId, promoteToSubject }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TREE_KEY });
    },
  });
}
