import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { loadReview, streamReview, type Progress, type Review } from '../api';
import { prefersReducedMotion, withViewTransition } from '../lib/viewTransition';

/**
 * One read per org+year: the aggregate arrives first (`partial`), the pull
 * requests finish it. Kept apart from the shell so App only renders.
 */
export function useReview(org: string | null, year: number) {
  const [data, setData] = useState<Review | null>(null);
  const [partial, setPartial] = useState<Review | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const reqId = useRef(0);
  const inflight = useRef<AbortController | null>(null);

  const load = useCallback(async (target: string, y: number, refresh: boolean) => {
    const my = ++reqId.current;
    inflight.current?.abort();
    const ac = new AbortController();
    inflight.current = ac;
    setError(null);
    setStartedAt(Date.now());
    setPartial(null);
    const onProgress = (p: Progress) => { if (my === reqId.current) setProgress(p); };
    const onPartial = (rv: Review) => {
      if (my !== reqId.current) return;
      // Loader to dashboard: the one change worth morphing into.
      withViewTransition(document, prefersReducedMotion(), () => setPartial(rv));
    };
    try {
      let j: Review;
      try {
        j = await streamReview(target, y, refresh, onProgress, onPartial, ac.signal);
      } catch {
        // A stream can die before its first frame (a buffering proxy, an older
        // server): the same job is still running, so polling finishes the read.
        if (my !== reqId.current) return;
        j = await loadReview(target, y, refresh, onProgress);
      }
      if (my !== reqId.current) return;
      setData(j);
      setPartial(null);
      setProgress(null);
    } catch (e) {
      if (my === reqId.current) setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!org) return;
    if (!data || data.org !== org || data.year !== year) void load(org, year, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org, year, data?.org, data?.year]);

  const refresh = useCallback(async () => {
    if (!org) return;
    setRefreshing(true);
    await load(org, year, true);
    setRefreshing(false);
  }, [org, year, load]);

  const retry = useCallback(() => { if (org) void load(org, year, false); }, [org, year, load]);

  // A new account: nothing on screen belongs to it any more.
  const reset = useCallback(() => {
    setData(null); setPartial(null); setProgress(null); setError(null);
  }, []);

  return { data, partial, progress, error, startedAt, refreshing, refresh, retry, reset };
}
