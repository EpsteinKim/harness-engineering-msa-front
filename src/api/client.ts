import { ApiError, type ApiResponse } from './types';

const API_BASE = import.meta.env.VITE_API_BASE ?? '';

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
        promise.finally(() => {
            if (inflight.get(dedupKey) === promise) inflight.delete(dedupKey);
        });
    }

    return promise;
}

async function run<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: { 'Content-Type': 'application/json' },
        ...init,
    });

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
