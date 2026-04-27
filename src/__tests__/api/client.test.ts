import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiFetch } from '../../api/client';
import { ApiError } from '../../api/types';

const ok = (data: unknown) =>
    new Response(JSON.stringify({ status: 'success', data, message: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });

const err = (status: number, message: string, code?: string) =>
    new Response(JSON.stringify({ status: 'error', data: null, message, code }), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });

beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
    vi.restoreAllMocks();
});

describe('apiFetch', () => {
    it('성공 시 data를 반환한다', async () => {
        vi.mocked(fetch).mockResolvedValueOnce(ok({ id: 1, name: 'test' }));

        const result = await apiFetch<{ id: number; name: string }>('/api/v1/test');

        expect(result).toEqual({ id: 1, name: 'test' });
        expect(fetch).toHaveBeenCalledWith('/api/v1/test', expect.objectContaining({
            headers: { 'Content-Type': 'application/json' },
        }));
    });

    it('HTTP 에러 시 ApiError를 throw한다', async () => {
        vi.mocked(fetch).mockResolvedValueOnce(err(404, '찾을 수 없습니다', 'SEAT_NOT_FOUND'));

        await expect(apiFetch('/api/v1/err-http')).rejects.toThrow('찾을 수 없습니다');
    });

    it('응답 status가 error이면 ApiError를 throw한다', async () => {
        vi.mocked(fetch).mockResolvedValueOnce(
            new Response(
                JSON.stringify({ status: 'error', data: null, message: '잘못된 요청', code: 'INVALID_REQUEST' }),
                { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
        );

        await expect(apiFetch('/api/v1/err-status')).rejects.toThrow('잘못된 요청');
    });

    it('ApiError에 code와 httpStatus가 포함된다', async () => {
        vi.mocked(fetch).mockResolvedValueOnce(err(409, '이미 예약됨', 'SEAT_ALREADY_RESERVED'));

        try {
            await apiFetch('/api/v1/err-detail');
            expect.fail('should throw');
        } catch (e) {
            expect(e).toBeInstanceOf(ApiError);
            const apiErr = e as ApiError;
            expect(apiErr.message).toBe('이미 예약됨');
            expect(apiErr.code).toBe('SEAT_ALREADY_RESERVED');
            expect(apiErr.httpStatus).toBe(409);
        }
    });

    it('동일 path GET은 dedup되어 하나의 fetch만 발생한다', async () => {
        let resolvePromise: (r: Response) => void;
        const pending = new Promise<Response>((resolve) => {
            resolvePromise = resolve;
        });
        vi.mocked(fetch).mockReturnValueOnce(pending);

        const p1 = apiFetch('/api/v1/dedup-test');
        const p2 = apiFetch('/api/v1/dedup-test');

        resolvePromise!(ok({ value: 42 }));

        const [r1, r2] = await Promise.all([p1, p2]);
        expect(r1).toEqual({ value: 42 });
        expect(r2).toEqual({ value: 42 });
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('POST 요청은 dedup하지 않는다', async () => {
        vi.mocked(fetch)
            .mockResolvedValueOnce(ok({ id: 1 }))
            .mockResolvedValueOnce(ok({ id: 2 }));

        const init = { method: 'POST', body: '{}' };
        const [r1, r2] = await Promise.all([
            apiFetch('/api/v1/create', init),
            apiFetch('/api/v1/create', init),
        ]);

        expect(r1).toEqual({ id: 1 });
        expect(r2).toEqual({ id: 2 });
        expect(fetch).toHaveBeenCalledTimes(2);
    });
});
