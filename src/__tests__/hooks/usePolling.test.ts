import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePolling } from '../../hooks/usePolling';

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('usePolling', () => {
    it('즉시 fetcher를 호출하고 data를 반환한다', async () => {
        const fetcher = vi.fn().mockResolvedValue({ value: 1 });

        const { result } = renderHook(() => usePolling(fetcher, 5000));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(result.current.data).toEqual({ value: 1 });
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBeNull();
        expect(fetcher).toHaveBeenCalledTimes(1);
    });

    it('interval마다 fetcher를 재호출한다', async () => {
        const fetcher = vi.fn().mockResolvedValue({ n: 0 });

        renderHook(() => usePolling(fetcher, 3000));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(fetcher).toHaveBeenCalledTimes(1);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(3000);
        });
        expect(fetcher).toHaveBeenCalledTimes(2);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(3000);
        });
        expect(fetcher).toHaveBeenCalledTimes(3);
    });

    it('enabled=false이면 폴링하지 않는다', async () => {
        const fetcher = vi.fn().mockResolvedValue(null);

        const { result } = renderHook(() =>
            usePolling(fetcher, 3000, { enabled: false }),
        );

        await act(async () => {
            await vi.advanceTimersByTimeAsync(10_000);
        });

        expect(fetcher).not.toHaveBeenCalled();
        expect(result.current.data).toBeNull();
    });

    it('fetcher 실패 시 error를 세팅한다', async () => {
        const fetcher = vi.fn().mockRejectedValue(new Error('네트워크 오류'));

        const { result } = renderHook(() => usePolling(fetcher, 5000));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(result.current.error).not.toBeNull();
        expect(result.current.error?.message).toBe('네트워크 오류');
        expect(result.current.data).toBeNull();
    });

    it('onSuccess 콜백이 호출된다', async () => {
        const onSuccess = vi.fn();
        const fetcher = vi.fn().mockResolvedValue({ ok: true });

        renderHook(() => usePolling(fetcher, 5000, { onSuccess }));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(onSuccess).toHaveBeenCalledWith({ ok: true });
    });
});
