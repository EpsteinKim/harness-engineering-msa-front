import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { reservationsApi } from '../api/api';
import { ApiError, type MyReservationItem, type PaymentRequest, type SagaStatusResponse } from '../api/types';
import { useUser } from '../components/useUser';
import { usePolling } from '../hooks/usePolling';

const paymentMethods = [
    { value: 'CARD', label: '신용/체크카드' },
    { value: 'BANK_TRANSFER', label: '계좌이체' },
    { value: 'POINTS', label: '포인트' },
] as const;

const HOLD_SECONDS = 600;

type Step = 'loading' | 'idle' | 'processing' | 'succeeded' | 'failed';

function formatCountdown(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export default function PaymentPage() {
    const { eventId: eventIdParam } = useParams<{ eventId: string }>();
    const navigate = useNavigate();
    const { userId } = useUser();
    const eventId = Number(eventIdParam);

    const [step, setStep] = useState<Step>('loading');
    const [reservation, setReservation] = useState<MyReservationItem | null>(null);
    const [method, setMethod] = useState<(typeof paymentMethods)[number]['value']>('CARD');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [remaining, setRemaining] = useState(HOLD_SECONDS);
    const [sagaId, setSagaId] = useState<number | null>(null);
    const payingRef = useRef(false);

    /* ── 1. 예약 정�� 로드 (재시도 루프 — F3 race condition 대응) ── */
    useEffect(() => {
        if (userId == null) return;
        let cancelled = false;
        const MAX_RETRIES = 10;
        const BASE_RETRY_MS = 500;
        const MAX_RETRY_MS = 5000;

        const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

        (async () => {
            for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
                if (cancelled) return;
                try {
                    const items = await reservationsApi.my(userId);
                    if (cancelled) return;
                    const found = items.find((r) => r.eventId === eventId && r.paymentStatus === 'PENDING');
                    if (found) {
                        setReservation(found);
                        if (found.reservedAt) {
                            const elapsed = Math.floor((Date.now() - new Date(found.reservedAt).getTime()) / 1000);
                            const left = Math.max(0, HOLD_SECONDS - elapsed);
                            setRemaining(left);
                            if (left <= 0) {
                                navigate(`/events/${eventId}`, { replace: true });
                                return;
                            }
                        }
                        setStep('idle');
                        return;
                    }
                    if (attempt < MAX_RETRIES) {
                        const delay = Math.min(BASE_RETRY_MS * 2 ** attempt, MAX_RETRY_MS);
                        await sleep(delay);
                        continue;
                    }
                    setError('결제 대기 중인 ��약을 찾을 수 없습니다');
                    setStep('failed');
                } catch (e) {
                    if (cancelled) return;
                    setError(e instanceof ApiError ? e.message : '예약 정보를 불러오지 못했습니다');
                    setStep('failed');
                    return;
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, eventId, navigate]);

    /* ── 2. HOLD 카운트다운 ── */
    useEffect(() => {
        if (step !== 'idle') return;
        const id = setInterval(() => {
            setRemaining((prev) => prev - 1);
        }, 1000);
        return () => clearInterval(id);
    }, [step]);

    useEffect(() => {
        if (remaining <= 0 && step === 'idle') {
            navigate(`/events/${eventId}`, { replace: true });
        }
    }, [remaining, step, eventId, navigate]);

    /* ── 3. 결제 결과 폴링 (sagaId 기반) ── */
    const sagaFetcher = useCallback(
        () => reservationsApi.sagaStatus(sagaId!),
        [sagaId],
    );

    usePolling<SagaStatusResponse>(sagaFetcher, 3000, {
        enabled: step === 'processing' && sagaId != null,
        maxAttempts: 60,
        onMaxAttemptsReached: () => {
            setStep('failed');
            setError('결제 처리 시간이 초과되었습니다. 잠시 후 내 티켓에서 확인해 주세요.');
        },
        onSuccess: (saga) => {
            if (saga.step === 'COMPLETED') {
                setReservation((prev) =>
                    prev ? { ...prev, paymentId: saga.paymentId, paymentStatus: 'SUCCEEDED' } : prev,
                );
                setStep('succeeded');
            } else if (saga.step === 'COMPENSATED') {
                setStep('failed');
                setError(
                    saga.status === 'EXPIRED'
                        ? '결제 시간이 만료되었습니다'
                        : saga.status === 'CANCELLED'
                            ? '결제가 취소되었습니다'
                            : '결제에 실패했습니다. 다시 시도해 주세요.',
                );
            }
        },
    });

    /* ── guards ── */
    if (!eventIdParam || !Number.isFinite(eventId)) {
        return <p className="text-sm text-red-600">잘못된 이벤트 ID입니다.</p>;
    }
    if (userId == null) {
        return (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                상단에서 userId를 먼저 선택해 주세요.
            </div>
        );
    }
    if (step === 'loading') {
        return <p className="text-slate-500">예약 정보를 불러오는 중...</p>;
    }

    const handlePay = async () => {
        if (payingRef.current) return;
        payingRef.current = true;
        setBusy(true);
        setError(null);
        try {
            const body: PaymentRequest = { userId, eventId, method };
            const res = await reservationsApi.pay(body);
            setSagaId(res.sagaId);
            setStep('processing');
        } catch (e) {
            setError(e instanceof ApiError ? e.message : '결제 요청에 실패했습니다');
            payingRef.current = false;
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <div className="mb-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-rose-500">Payment</p>
                <h2 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-50">결제</h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <div className="order-2 lg:order-1">
                    {error && step !== 'succeeded' && (
                        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    {step === 'idle' && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-5 flex items-center justify-between">
                                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">결제 수단 선택</h3>
                                <span
                                    className={[
                                        'rounded-full px-3 py-1 text-xs font-bold tabular-nums',
                                        remaining <= 60
                                            ? 'bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                                    ].join(' ')}
                                >
                                    {formatCountdown(remaining)}
                                </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                {paymentMethods.map((m) => (
                                    <button
                                        key={m.value}
                                        type="button"
                                        onClick={() => setMethod(m.value)}
                                        className={[
                                            'rounded-md border px-3 py-2.5 text-sm transition-colors',
                                            method === m.value
                                                ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                                        ].join(' ')}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={handlePay}
                                disabled={busy}
                                className="mt-6 w-full rounded-md bg-rose-500 px-6 py-3 text-sm font-bold text-white transition-colors hover:enabled:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {busy ? '결제 요청 중...' : '결제하기'}
                            </button>
                        </div>
                    )}

                    {step === 'processing' && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                            <div className="flex flex-col items-center py-8">
                                <div className="relative mb-6">
                                    <div className="absolute inset-0 animate-ping rounded-full bg-rose-400/30" />
                                    <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/40">
                                        <span className="text-xl">💳</span>
                                    </div>
                                </div>
                                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                                    결제를 처리하고 있습니다
                                </h3>
                                <p className="mt-2 text-sm text-slate-500">잠시만 기다려 주세요...</p>
                            </div>
                        </div>
                    )}

                    {step === 'succeeded' && reservation && (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-800 dark:bg-emerald-950/40">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white">
                                    ✓
                                </span>
                                <h3 className="text-lg font-bold text-emerald-900 dark:text-emerald-200">결제 완료</h3>
                            </div>
                            <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-300">
                                결제 번호 <strong>#{reservation.paymentId ?? '-'}</strong>
                            </p>
                            <div className="mt-5 flex gap-3">
                                <Link
                                    to="/my"
                                    className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-emerald-700"
                                >
                                    내 티켓 보기
                                </Link>
                                <Link
                                    to="/"
                                    className="rounded-md border border-slate-300 px-4 py-2 text-sm no-underline dark:border-slate-600"
                                >
                                    다른 공연 보기
                                </Link>
                            </div>
                        </div>
                    )}

                    {step === 'failed' && (
                        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 dark:border-red-800 dark:bg-red-950/40">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white">
                                    !
                                </span>
                                <h3 className="text-lg font-bold text-red-900 dark:text-red-200">결제 실패</h3>
                            </div>
                            <p className="mt-2 text-sm text-red-800 dark:text-red-300">
                                {error ?? '결제에 실패했습니다. 좌석이 해제되었을 수 있습니다.'}
                            </p>
                            <Link
                                to={`/events/${eventId}`}
                                className="mt-5 inline-block rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-red-700"
                            >
                                다시 시도
                            </Link>
                        </div>
                    )}
                </div>

                {reservation && (
                    <aside className="order-1 lg:order-2">
                        <TicketStub reservation={reservation} userId={userId} />
                    </aside>
                )}
            </div>
        </>
    );
}

function TicketStub({ reservation, userId }: { reservation: MyReservationItem; userId: number }) {
    return (
        <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-rose-400 bg-white shadow-sm dark:bg-slate-900">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
                <div className="h-5 w-5 rounded-full bg-slate-50 dark:bg-slate-950" />
            </div>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2">
                <div className="h-5 w-5 rounded-full bg-slate-50 dark:bg-slate-950" />
            </div>
            <div className="bg-gradient-to-br from-rose-500 to-fuchsia-600 p-5 text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-80">E-Ticket</p>
                <p className="mt-1 text-2xl font-black tracking-wide">TICKETLAB</p>
            </div>
            <div className="p-5">
                <dl className="space-y-3 text-sm">
                    <InfoRow label="공연" value={reservation.eventName} />
                    <InfoRow label="좌석" value={`${reservation.section} · ${reservation.seatNumber}`} />
                    <InfoRow label="금액" value={`${reservation.priceAmount.toLocaleString()}원`} />
                    <InfoRow label="사용자" value={`userId = ${userId}`} />
                </dl>
                <div className="mt-5 border-t border-dashed border-slate-300 pt-4 text-center text-[11px] uppercase tracking-[0.3em] text-slate-400 dark:border-slate-700">
                    Admit One
                </div>
            </div>
        </div>
    );
}

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">{label}</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">{value}</dd>
        </div>
    );
}
