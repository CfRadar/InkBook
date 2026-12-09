import { useCallback, useEffect, useRef } from 'react';
import { ApiError, apiFetch } from '../../lib/api';
import type { PageResponse } from '../../types';
import {
  getCachedPage,
  isPageCacheFresh,
  setCachedPage,
  usePageStore,
} from './page-store';

const inflightPrefetch = new Set<string>();

export async function prefetchTopicPage(topicId: string, isSharedRoute = false) {
  if (!topicId || getCachedPage(topicId) || inflightPrefetch.has(topicId)) return;
  inflightPrefetch.add(topicId);
  try {
    const endpoint = isSharedRoute ? `/shared/topics/${topicId}/page` : `/topics/${topicId}/page`;
    const res = await apiFetch<PageResponse>(endpoint);
    setCachedPage(topicId, res.page.content, res.page.version, res.page.readOnly);
  } catch {
    // Ignore hover prefetch errors
  } finally {
    inflightPrefetch.delete(topicId);
  }
}

export function usePageAutosave(topicId: string | undefined, isSharedRoute = false) {
  const doc = usePageStore((s) => s.doc);
  const version = usePageStore((s) => s.version);
  const readOnly = usePageStore((s) => s.readOnly);
  const saveStatus = usePageStore((s) => s.saveStatus);
  const storeTopicId = usePageStore((s) => s.topicId);
  const loadPage = usePageStore((s) => s.loadPage);
  const hydrateFromCache = usePageStore((s) => s.hydrateFromCache);
  const setSaveStatus = usePageStore((s) => s.setSaveStatus);
  const markSaved = usePageStore((s) => s.markSaved);

  const timerRef = useRef<number | null>(null);
  const savingRef = useRef(false);

  const fetchAndLoad = useCallback(
    async (force = false) => {
      if (!topicId) return;
      const prevState = usePageStore.getState();
      if (
        prevState.topicId &&
        prevState.topicId !== topicId &&
        prevState.doc &&
        !prevState.readOnly &&
        prevState.saveStatus === 'dirty'
      ) {
        const prevTopicId = prevState.topicId;
        const prevActiveBlockId = prevState.activeBlockId;
        setCachedPage(
          prevTopicId,
          prevState.doc,
          prevState.version,
          prevState.readOnly,
          prevActiveBlockId,
        );
        void apiFetch<PageResponse>(`/topics/${prevTopicId}/page`, {
          method: 'PUT',
          keepalive: true,
          body: JSON.stringify({
            content: prevState.doc,
            baseVersion: prevState.version,
          }),
        })
          .then((saved) => {
            setCachedPage(
              prevTopicId,
              saved.page.content,
              saved.page.version,
              saved.page.readOnly,
              prevActiveBlockId,
            );
          })
          .catch(() => {});
      }

      const hadCache = !force && hydrateFromCache(topicId);
      if (hadCache && !isSharedRoute && isPageCacheFresh(topicId)) {
        return;
      }

      const cachedVersion = hadCache ? getCachedPage(topicId)?.version : undefined;
      const endpoint = isSharedRoute ? `/shared/topics/${topicId}/page` : `/topics/${topicId}/page`;
      const res = await apiFetch<PageResponse>(endpoint);
      const current = usePageStore.getState();
      if (
        !force &&
        hadCache &&
        cachedVersion === res.page.version &&
        current.topicId === topicId
      ) {
        setCachedPage(
          topicId,
          res.page.content,
          res.page.version,
          res.page.readOnly,
          current.activeBlockId,
        );
        return;
      }
      if (!force && current.topicId === topicId && current.saveStatus === 'dirty') {
        return;
      }
      loadPage(topicId, res.page.content, res.page.version, res.page.readOnly);
    },
    [topicId, isSharedRoute, hydrateFromCache, loadPage],
  );

  useEffect(() => {
    void fetchAndLoad(false);
  }, [fetchAndLoad]);

  // Live sync for shared read-only viewers (polls lightweight sinceVersion every 2.5s)
  useEffect(() => {
    if (!isSharedRoute || !topicId) return;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      const state = usePageStore.getState();
      if (state.topicId !== topicId) return;
      try {
        const res = await apiFetch<
          PageResponse | { unchanged: true; version: number }
        >(`/shared/topics/${topicId}/page?sinceVersion=${state.version}`);
        if ('unchanged' in res && res.unchanged) return;
        if ('page' in res && res.page.version !== usePageStore.getState().version) {
          loadPage(topicId, res.page.content, res.page.version, res.page.readOnly);
        }
      } catch {
        // Ignore transient polling errors
      }
    };
    const id = window.setInterval(() => void poll(), 2500);
    return () => window.clearInterval(id);
  }, [isSharedRoute, topicId, loadPage]);

  const flushSave = useCallback(
    async (keepalive = false) => {
      const state = usePageStore.getState();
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
        const res = await apiFetch<PageResponse>(`/topics/${state.topicId}/page`, {
          method: 'PUT',
          keepalive,
          body: JSON.stringify({
            content: state.doc,
            baseVersion: state.version,
          }),
        });
        markSaved(res.page.version);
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

  // Debounced autosave (~800ms)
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

  // Flush on tab hide / unload
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        void flushSave(true);
      }
    };
    const onUnload = () => {
      void flushSave(true);
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [flushSave]);

  const forceOverwrite = useCallback(async () => {
    if (!topicId || !doc || readOnly) return;
    const latest = await apiFetch<PageResponse>(`/topics/${topicId}/page`);
    setSaveStatus('saving');
    const res = await apiFetch<PageResponse>(`/topics/${topicId}/page`, {
      method: 'PUT',
      body: JSON.stringify({
        content: doc,
        baseVersion: latest.page.version,
      }),
    });
    markSaved(res.page.version);
  }, [topicId, doc, readOnly, setSaveStatus, markSaved]);

  return {
    reloadFromServer: () => fetchAndLoad(true),
    forceOverwrite,
    flushSave,
  };
}
