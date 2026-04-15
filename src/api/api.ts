import { apiFetch } from './client';
import type {
    EnqueueResponse,
    EventStatus,
    EventSummaryResponse,
    MyReservationItem,
    PaymentOrchestrationResult,
    PaymentRequest,
    ReservationRequest,
    SeatMapEntry,
    SectionAvailabilityResponse,
    UserResponse,
    UserUpdateRequest,
} from './types';

export const eventsApi = {
    list: (status: EventStatus = 'OPEN') =>
        apiFetch<EventSummaryResponse[]>(`/api/v1/reservations/events?status=${status}`),

    get: (eventId: number | string) =>
        apiFetch<EventSummaryResponse>(`/api/v1/reservations/events/${eventId}`),
};

export const seatsApi = {
    sections: (eventId: number | string) =>
        apiFetch<SectionAvailabilityResponse[]>(`/api/v1/reservations/seats/${eventId}/sections`),

    map: (eventId: number | string, section?: string) => {
        const q = section ? `?section=${encodeURIComponent(section)}` : '';
        return apiFetch<SeatMapEntry[]>(`/api/v1/reservations/seats/${eventId}${q}`);
    },
};

export const reservationsApi = {
    enqueue: (body: ReservationRequest) =>
        apiFetch<EnqueueResponse>('/api/v1/reservations', {
            method: 'POST',
            body: JSON.stringify(body),
        }),

    cancel: (eventId: number | string, userId: string) =>
        apiFetch<string>(`/api/v1/reservations/queue/${eventId}/${userId}`, {
            method: 'DELETE',
        }),

    pay: (body: PaymentRequest) =>
        apiFetch<PaymentOrchestrationResult>('/api/v1/reservations/pay', {
            method: 'POST',
            body: JSON.stringify(body),
        }),

    my: (userId: number | string) =>
        apiFetch<MyReservationItem[]>(`/api/v1/reservations/my?userId=${userId}`),
};

export const usersApi = {
    get: (id: number | string) =>
        apiFetch<UserResponse>(`/api/v1/users/${id}`),

    update: (id: number | string, body: UserUpdateRequest) =>
        apiFetch<UserResponse>(`/api/v1/users/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
        }),
};
