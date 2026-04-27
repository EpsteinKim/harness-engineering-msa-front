import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { reservationsApi } from '../api/api';
import { ApiError, type MyReservationItem, type PaymentStatus } from '../api/types';
import { useUser } from '../components/useUser';
import { usePolling } from '../hooks/usePolling';

function formatDateTime(raw: string | null): string {
    if (!raw) return '-';
    return raw.replace('T', ' ').slice(0, 16);
}

const paymentStyle: Record<PaymentStatus, { label: string; cls: string }> = {
    SUCCEEDED: { label: '결제 완료', cls: 'bg-emerald-500' },
    PENDING: { label: '결제 대기', cls: 'bg-amber-500' },
    FAILED: { label: '결제 실패', cls: 'bg-red-500' },
};

const holdStyle = { label: '결제 대기(HOLD)', cls: 'bg-amber-500' };

const paymentMethods = [
    { value: 'CARD', label: '신용/체크카드' },
    { value: 'BANK_TRANSFER', label: '계좌이체' },
    { value: 'POINTS', label: '포인트' },
] as const;
type PaymentMethod = (typeof paymentMethods)[number]['value'];

export default function MyReservations() {
    const { userId } = useUser();

    if (userId == null) {
        return (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        상단에서 userId를 먼저 선택해 주세요.
            </div>
        );
    }

    return <MyReservationsList userId={userId} />;
}

function MyReservationsList({ userId }: { userId: number }) {
    const [items, setItems] = useState<MyReservationItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [payingSeatId, setPayingSeatId] = useState<number | null>(null);
    const [payMethod, setPayMethod] = useState<PaymentMethod>('CARD');
    const [payBusy, setPayBusy] = useState(false);
    const [payError, setPayError] = useState<string | null>(null);
    const [sagaId, setSagaId] = useState<number | null>(null);
    const payingRef = useRef(false);

    const refetch = useCallback(async () => {
        const data = await reservationsApi.my(userId);
        setItems(data);
    }, [userId]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await reservationsApi.my(userId);
                if (cancelled) return;
                setItems(data);
            } catch (e) {
                if (cancelled) return;
                setError(e instanceof ApiError ? e.message : '예매 내역을 불러오지 못했습니다');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [userId]);

    const handlePayOpen = (seatId: number) => {
        setPayingSeatId(seatId);
        setPayMethod('CARD');
        setPayError(null);
    };

    const handlePayCancel = () => {
        setPayingSeatId(null);
        setPayError(null);
    };

    const handlePayConfirm = async (eventId: number) => {
        if (payingRef.current) return;
        payingRef.current = true;
        setPayBusy(true);
        setPayError(null);
        try {
            const res = await reservationsApi.pay({ userId, eventId, method: payMethod });
            setSagaId(res.sagaId);
        } catch (e) {
            setPayError(e instanceof ApiError ? e.message : '결제에 실패했습니다');
            payingRef.current = false;
            setPayBusy(false);
        }
    };

    const sagaFetcher = useCallback(
        () => reservationsApi.sagaStatus(sagaId!),
        [sagaId],
    );

    usePolling(sagaFetcher, 3000, {
        enabled: sagaId != null,
        maxAttempts: 60,
        onMaxAttemptsReached: () => {
            setSagaId(null);
            payingRef.current = false;
            setPayBusy(false);
            setPayError('결제 처리 시간이 초과되었습니다. 새로고침 후 확인해 주세요.');
            refetch();
        },
        onSuccess: (saga) => {
            if (saga.step === 'COMPLETED') {
                setSagaId(null);
                setPayingSeatId(null);
                payingRef.current = false;
                setPayBusy(false);
                refetch();
            } else if (saga.step === 'COMPENSATED') {
                setSagaId(null);
                payingRef.current = false;
                setPayBusy(false);
                setPayError(
                    saga.status === 'EXPIRED'
                        ? '결제 시간이 만료되었습니다'
                        : '결제에 실패했습니다',
                );
                refetch();
            }
        },
    });

    if (loading) return <p className="text-slate-500">불러오는 중...</p>;
    if (error) {
        return (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {error}
            </div>
        );
    }

    return (
        <>
            <div className="mb-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-rose-500">My Tickets</p>
                <h2 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-50">내 예매 내역</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          userId = {userId}
                </p>
            </div>

            {items.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          예매 내역이 없습니다.
                </div>
            ) : (
                <div className="flex flex-col gap-4">
                    {items.map((it) => {
                        const status = it.paymentStatus ? paymentStyle[it.paymentStatus] : holdStyle;
                        const canPay = it.paymentStatus == null || it.paymentStatus === 'PENDING';
                        const isPaying = payingSeatId === it.seatId;
                        return (
                            <div
                                key={it.seatId}
                                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                            >
                                <div className="relative flex">
                                    <div className="flex w-28 flex-shrink-0 flex-col items-center justify-center bg-gradient-to-br from-rose-500 to-fuchsia-600 p-4 text-white">
                                        <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">Ticket</span>
                                        <span className="mt-1 font-mono text-xl font-black">
                                            {it.section}
                                        </span>
                                        <span className="mt-0.5 font-mono text-sm">{it.seatNumber}</span>
                                    </div>

                                    <div className="relative flex-shrink-0">
                                        <div className="h-full border-l-2 border-dashed border-slate-300 dark:border-slate-700" />
                                        <div className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-slate-50 dark:bg-slate-950" />
                                        <div className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full bg-slate-50 dark:bg-slate-950" />
                                    </div>

                                    <div className="flex flex-1 flex-col gap-2 p-4">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <Link
                                                to={`/events/${it.eventId}`}
                                                className="text-lg font-bold text-slate-900 no-underline hover:text-rose-500 dark:text-slate-100"
                                            >
                                                {it.eventName}
                                            </Link>
                                            <span className={['inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white', status.cls].join(' ')}>
                                                {status.label}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                            <span>🕐 공연 {formatDateTime(it.eventTime)}</span>
                                            <span>✅ 확정 {formatDateTime(it.reservedAt)}</span>
                                            {it.paymentId != null && <span>💳 결제 #{it.paymentId}</span>}
                                        </div>
                                    </div>

                                    <div className="flex flex-shrink-0 flex-col items-end justify-center gap-2 border-l border-dashed border-slate-200 p-5 dark:border-slate-700">
                                        <div className="flex flex-col items-end">
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Amount</span>
                                            <span className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100">
                                                {it.priceAmount.toLocaleString()}
                                                <span className="ml-0.5 text-sm font-medium text-slate-500">원</span>
                                            </span>
                                        </div>
                                        {canPay && !isPaying && (
                                            <button
                                                type="button"
                                                onClick={() => handlePayOpen(it.seatId)}
                                                className="rounded-md bg-rose-500 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-600"
                                            >
                        결제하기
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {isPaying && (
                                    <div className="border-t border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/60">
                                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">결제 수단</p>
                                        <div className="grid grid-cols-3 gap-2">
                                            {paymentMethods.map((m) => (
                                                <button
                                                    key={m.value}
                                                    type="button"
                                                    onClick={() => setPayMethod(m.value)}
                                                    disabled={payBusy}
                                                    className={[
                                                        'rounded-md border px-3 py-2 text-sm transition-colors disabled:opacity-60',
                                                        payMethod === m.value
                                                            ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
                                                    ].join(' ')}
                                                >
                                                    {m.label}
                                                </button>
                                            ))}
                                        </div>
                                        {payError && (
                                            <p className="mt-3 text-sm text-red-600">{payError}</p>
                                        )}
                                        <div className="mt-4 flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={handlePayCancel}
                                                disabled={payBusy}
                                                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                                            >
                        취소
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handlePayConfirm(it.eventId)}
                                                disabled={payBusy}
                                                className="rounded-md bg-rose-500 px-4 py-2 text-sm font-bold text-white transition-colors hover:enabled:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                                {payBusy ? '결제 처리 중...' : `${it.priceAmount.toLocaleString()}원 결제`}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
}
