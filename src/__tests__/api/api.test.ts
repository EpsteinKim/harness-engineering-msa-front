import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { eventsApi, seatsApi, reservationsApi, usersApi } from '../../api/api';

/* apiFetch를 모듈 단위로 mock */
vi.mock('../../api/client', () => ({
    apiFetch: vi.fn(),
}));

import { apiFetch } from '../../api/client';
const mockFetch = vi.mocked(apiFetch);

beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockResolvedValue(undefined);
});
afterEach(() => {
    vi.restoreAllMocks();
});

describe('eventsApi', () => {
    it('list — GET /api/v1/events?status=OPEN', async () => {
        await eventsApi.list('OPEN');
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/events?status=OPEN');
    });

    it('get — GET /api/v1/events/{id}', async () => {
        await eventsApi.get(5);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/events/5');
    });
});

describe('seatsApi', () => {
    it('sections — GET /api/v1/reservations/seats/{id}/sections', async () => {
        await seatsApi.sections(1);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/seats/1/sections');
    });

    it('map — 섹션 없이 호출', async () => {
        await seatsApi.map(1);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/seats/1');
    });

    it('map — 섹션 필터 포함', async () => {
        await seatsApi.map(1, 'A');
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/seats/1?section=A');
    });
});

describe('reservationsApi', () => {
    it('enqueue — POST /api/v1/reservations', async () => {
        const body = { userId: '42', eventId: 1, seatId: 10 };
        await reservationsApi.enqueue(body);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations', {
            method: 'POST',
            body: JSON.stringify(body),
        });
    });

    it('cancel — DELETE /queue/{eventId}/{userId}', async () => {
        await reservationsApi.cancel(1, '42');
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/queue/1/42', {
            method: 'DELETE',
        });
    });

    it('queuePosition — GET /queue/{eventId}/{userId}', async () => {
        await reservationsApi.queuePosition(1, '42');
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/queue/1/42');
    });

    it('pay — POST /api/v1/reservations/pay', async () => {
        const body = { userId: 42, eventId: 1, method: 'CARD' };
        await reservationsApi.pay(body);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/pay', {
            method: 'POST',
            body: JSON.stringify(body),
        });
    });

    it('sagaStatus — GET /api/v1/reservations/saga/{sagaId}', async () => {
        await reservationsApi.sagaStatus(77);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/saga/77');
    });

    it('my — GET /api/v1/reservations/my?userId=42', async () => {
        await reservationsApi.my(42);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/reservations/my?userId=42');
    });
});

describe('usersApi', () => {
    it('get — GET /api/v1/users/{id}', async () => {
        await usersApi.get(10);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/users/10');
    });

    it('update — PATCH /api/v1/users/{id}', async () => {
        const body = { name: '김영희' };
        await usersApi.update(10, body);
        expect(mockFetch).toHaveBeenCalledWith('/api/v1/users/10', {
            method: 'PATCH',
            body: JSON.stringify(body),
        });
    });
});
