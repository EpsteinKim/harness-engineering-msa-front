import { useEffect, useRef, useState } from 'react';

const MAX_BACKOFF_MS = 30_000;

interface UsePollingOptions<T> {
    enabled?: boolean;
    onSuccess?: (data: T) => void;
    maxAttempts?: number;
    onMaxAttemptsReached?: () => void;
}

interface UsePollingResult<T> {
    data: T | null;
    loading: boolean;
    error: Error | null;
    exhausted: boolean;
}

export function usePolling<T>(
    fetcher: () => Promise<T>,
    intervalMs: number,
    options?: UsePollingOptions<T>,
): UsePollingResult<T> {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const [exhausted, setExhausted] = useState(false);
    const enabled = options?.enabled ?? true;
    const maxAttempts = options?.maxAttempts;
    const fetcherRef = useRef(fetcher);
    fetcherRef.current = fetcher;
    const onSuccessRef = useRef(options?.onSuccess);
    onSuccessRef.current = options?.onSuccess;
    const onMaxAttemptsReachedRef = useRef(options?.onMaxAttemptsReached);
    onMaxAttemptsReachedRef.current = options?.onMaxAttemptsReached;

    useEffect(() => {
        if (!enabled) return;
        let stopped = false;
        let initialized = false;
        let currentInterval = intervalMs;
        let attemptCount = 0;
        let timerId: ReturnType<typeof setTimeout>;

        setLoading(true);
        setExhausted(false);

        const tick = async () => {
            if (stopped) return;
            try {
                const result = await fetcherRef.current();
                if (stopped) return;
                setData(result);
                setError(null);
                currentInterval = intervalMs;
                onSuccessRef.current?.(result);
            } catch (e) {
                if (stopped) return;
                setError(e instanceof Error ? e : new Error(String(e)));
                currentInterval = Math.min(currentInterval * 2, MAX_BACKOFF_MS);
            } finally {
                if (!stopped && !initialized) {
                    initialized = true;
                    setLoading(false);
                }
            }

            attemptCount += 1;

            if (!stopped) {
                if (maxAttempts != null && attemptCount >= maxAttempts) {
                    setExhausted(true);
                    onMaxAttemptsReachedRef.current?.();
                } else {
                    const jitter = currentInterval * (0.8 + Math.random() * 0.4);
                    timerId = setTimeout(tick, jitter);
                }
            }
        };

        tick();
        return () => {
            stopped = true;
            clearTimeout(timerId);
        };
    }, [intervalMs, enabled, maxAttempts]);

    return { data, loading, error, exhausted };
}
