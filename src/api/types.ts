export interface ApiResponse<T> {
    status: 'success' | 'error';
    data: T;
    message: string;
    code?: string;
}

export type ErrorCode =
    | 'EVENT_NOT_OPEN'
    | 'NO_REMAINING_SEATS'
    | 'INVALID_REQUEST'
    | 'INVALID_SECTION'
    | 'SEAT_NOT_FOUND'
    | 'SEAT_ALREADY_RESERVED'
    | 'SEAT_UNAVAILABLE'
    | 'SECTION_FULL'
    | 'ALREADY_IN_QUEUE'
    | 'QUEUE_NOT_FOUND'
    | 'USER_NOT_FOUND'
    | 'PAYMENT_PENDING_NOT_FOUND'
    | 'PAYMENT_FAILED';

export class ApiError extends Error {
    readonly code?: string;
    readonly httpStatus?: number;

    constructor(message: string, code?: string, httpStatus?: number) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.httpStatus = httpStatus;
    }
}

export type EventStatus = 'OPEN' | 'CLOSED';
export type SeatSelectionType = 'SECTION_SELECT' | 'SEAT_PICK';
export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED';
export type SeatCacheStatus = 'AVAILABLE' | 'PAYMENT_PENDING' | 'RESERVED';

export interface EventSummaryResponse {
    id: number;
    name: string;
    eventTime: string;
    status: EventStatus;
    ticketOpenTime: string | null;
    ticketCloseTime: string | null;
    seatSelectionType: SeatSelectionType;
    remainingSeats: number;
}

export interface MyReservationItem {
    eventId: number;
    eventName: string;
    eventTime: string;
    seatId: number;
    seatNumber: string;
    section: string;
    priceAmount: number;
    paymentId: number | null;
    paymentStatus: PaymentStatus | null;
    reservedAt: string | null;
}

export interface SectionAvailabilityResponse {
    section: string;
    availableCount: number;
    totalCount: number;
    priceAmount: number;
}

export interface SeatMapEntry {
    seatId: number;
    section: string;
    seatNumber: string;
    status: SeatCacheStatus;
    priceAmount: number;
}

export interface ReservationRequest {
    userId: string;
    eventId: number;
    seatId?: number;
    section?: string;
}

export interface EnqueueResponse {
    userId: string;
    position: number | null;
}

export interface QueuePositionResponse {
    position: number | null;
    inQueue: boolean;
}

export interface PaymentRequest {
    userId: number;
    eventId: number;
    method: string;
}

export interface PayResult {
    seatId: number;
    sagaId: number;
}

export type SagaStep = 'SEAT_HELD' | 'PAYMENT_CREATED' | 'PAYMENT_PROCESSING' | 'COMPLETED' | 'COMPENSATED';
export type SagaStatus = 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'EXPIRED' | 'CANCELLED';

export interface SagaStatusResponse {
    sagaId: number;
    eventId: number;
    userId: number;
    seatId: number;
    paymentId: number | null;
    step: SagaStep;
    status: SagaStatus;
}

export interface UserResponse {
    id: number;
    email: string;
    name: string;
}

export interface UserUpdateRequest {
    email?: string;
    name?: string;
}
