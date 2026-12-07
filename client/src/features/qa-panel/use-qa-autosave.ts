import { useCallback, useEffect, useRef } from 'react';
import { ApiError, apiFetch } from '../../lib/api';
import type { QAResponse } from '../../types';
import { getCachedQA, isQACacheFresh, setCachedQA, useQAStore } from './qa-store';

const inflightQAPrefetch = new Set<string>();

export async function prefetchTopicQA(topicId: string, isSharedRoute = false) {
  if (!topicId || getCachedQA(topicId) || inflightQAPrefetch.has(topicId)) return;
  inflightQAPrefetch.add(topicId);
  try {
    const endpoint = isSharedRoute ? `/shared/topics/${topicId}/qa` : `/topics/${topicId}/qa`;
    const res = await apiFetch<QAResponse>(endpoint);
    setCachedQA(topicId, res.qa.content, res.qa.version, res.qa.readOnly);
  } catch {
    // Ignore hover prefetch errors
  } finally {
    inflightQAPrefetch.delete(topicId);
  }
}

export function useQAAutosave(topicId: string | undefined, isSharedRoute = false) {
  const doc = useQAStore((s) => s.doc);
  const version = useQAStore((s) => s.version);
  const readOnly = useQAStore((s) => s.readOnly);
  const saveStatus = useQAStore((s) => s.saveStatus);
  const storeTopicId = useQAStore((s) => s.topicId);
  const loadQA = useQAStore((s) => s.loadQA);
  const hydrateFromCache = useQAStore((s) => s.hydrateFromCache);
  const setSaveStatus = useQAStore((s) => s.setSaveStatus);
  const markSaved = useQAStore((s) => s.markSaved);

  const timerRef = useRef<number | null>(null);
  const savingRef = useRef(false);

  const fetchAndLoad = useCallback(async () => {
    if (!topicId) return;
    const prevState = useQAStore.getState();
    if (
      prevState.topicId &&
      prevState.topicId !== topicId &&
      prevState.doc &&
      !prevState.readOnly &&
      prevState.saveStatus === 'dirty'
    ) {
      setCachedQA(prevState.topicId, prevState.doc, prevState.version, prevState.readOnly);
      void apiFetch<QAResponse>(`/topics/${prevState.topicId}/qa`, {
        method: 'PUT',
        keepalive: true,
        body: JSON.stringify({
          content: prevState.doc,
          baseVersion: prevState.version,
        }),
      }).catch(() => {});
    }

    const hadCache = hydrateFromCache(topicId);
    if (hadCache && isQACacheFresh(topicId)) {
      return;
    }

    const cachedVersion = hadCache ? getCachedQA(topicId)?.version : undefined;
    const endpoint = isSharedRoute ? `/shared/topics/${topicId}/qa` : `/topics/${topicId}/qa`;
    const res = await apiFetch<QAResponse>(endpoint);
    const current = useQAStore.getState();
    if (hadCache && cachedVersion === res.qa.version && current.topicId === topicId) {
      setCachedQA(topicId, res.qa.content, res.qa.version, res.qa.readOnly);
      return;
    }
    if (current.topicId === topicId && current.saveStatus === 'dirty') {
      return;
    }
    loadQA(topicId, res.qa.content, res.qa.version, res.qa.readOnly);
  }, [topicId, isSharedRoute, hydrateFromCache, loadQA]);

  useEffect(() => {
    void fetchAndLoad();
  }, [fetchAndLoad]);

  const flushSave = useCallback(
    async (keepalive = false) => {
      const state = useQAStore.getState();
      if (
        !state.topicId ||
        !state.doc ||
        state.readOnly ||
        state.saveStatus !== 'dirty' ||
        savingRef.current
      ) {
        return;
      }

      savingRef.current = true;
      setSaveStatus('saving');

      try {
        const res = await apiFetch<QAResponse>(`/topics/${state.topicId}/qa`, {
          method: 'PUT',
          keepalive,
          body: JSON.stringify({
            content: state.doc,
            baseVersion: state.version,
          }),
        });
        markSaved(res.qa.version);
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setSaveStatus('conflict');
        } else {
          setSaveStatus('error');
        }
      } finally {
        savingRef.current = false;
      }
    },
    [markSaved, setSaveStatus],
  );

  useEffect(() => {
    if (!topicId || storeTopicId !== topicId || readOnly || saveStatus !== 'dirty') return;

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void flushSave(false);
    }, 800);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [topicId, storeTopicId, doc, version, readOnly, saveStatus, flushSave]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flushSave(true);
    };
    const onUnload = () => void flushSave(true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [flushSave]);

  const forceOverwrite = useCallback(async () => {
    const state = useQAStore.getState();
    if (!state.topicId || !state.doc || state.readOnly) return;
    const fresh = await apiFetch<QAResponse>(`/topics/${state.topicId}/qa`);
    const res = await apiFetch<QAResponse>(`/topics/${state.topicId}/qa`, {
      method: 'PUT',
      body: JSON.stringify({ content: state.doc, baseVersion: fresh.qa.version }),
    });
    markSaved(res.qa.version);
  }, [markSaved]);

  return { reloadFromServer: fetchAndLoad, forceOverwrite };
}
