import { ApiError, type ApiResponse } from './types';

const API_BASE = import.meta.env.VITE_API_BASE ?? '';
const DEFAULT_TIMEOUT_MS = 10_000;

const inflight = new Map<string, Promise<unknown>>();

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
    const method = (init?.method ?? 'GET').toUpperCase();
    const dedupKey = method === 'GET' ? `GET ${path}` : null;

    if (dedupKey) {
        const existing = inflight.get(dedupKey);
        if (existing) return existing as Promise<T>;
    }

    const promise = run<T>(path, init);

    if (dedupKey) {
        inflight.set(dedupKey, promise);
        const evict = () => {
            if (inflight.get(dedupKey) === promise) inflight.delete(dedupKey);
        };
        promise.then(evict, evict);
    }

    return promise;
}

async function run<T>(path: string, init?: RequestInit): Promise<T> {
    const hasSignal = init?.signal != null;
    const controller = hasSignal ? null : new AbortController();
    const timeoutId = controller
        ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
        : undefined;

    let res: Response;
    try {
        res = await fetch(`${API_BASE}${path}`, {
            headers: { 'Content-Type': 'application/json' },
            ...init,
            ...(controller ? { signal: controller.signal } : {}),
        });
    } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') {
            throw new ApiError('요청 시간이 초과되었습니다');
        }
        throw e;
    } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
    }

    const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;

    if (!res.ok) {
        throw new ApiError(
            body?.message ?? `${res.status} ${res.statusText}`,
            body?.code,
            res.status,
        );
    }

    if (!body || body.status === 'error') {
        throw new ApiError(body?.message ?? 'Unknown API error', body?.code, res.status);
    }

    return body.data;
}
