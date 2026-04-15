import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reservationsApi } from '../api/api';
import { ApiError, type MyReservationItem, type PaymentStatus } from '../api/types';
import { useUser } from '../components/useUser';

function formatDateTime(raw: string | null): string {
    if (!raw) return '-';
    return raw.replace('T', ' ').slice(0, 16);
}

const paymentStyle: Record<PaymentStatus, { label: string; cls: string }> = {
    SUCCEEDED: { label: '결제 완료', cls: 'bg-emerald-500' },
    PENDING: { label: '결제 대기', cls: 'bg-amber-500' },
    FAILED: { label: '결제 실패', cls: 'bg-red-500' },
};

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
                        const status = it.paymentStatus ? paymentStyle[it.paymentStatus] : null;
                        return (
                            <div
                                key={it.seatId}
                                className="relative flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                            >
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
                                        {status && (
                                            <span className={['inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white', status.cls].join(' ')}>
                                                {status.label}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                        <span>🕐 공연 {formatDateTime(it.eventTime)}</span>
                                        <span>✅ 확정 {formatDateTime(it.reservedAt)}</span>
                                        {it.paymentId != null && <span>💳 결제 #{it.paymentId}</span>}
                                    </div>
                                </div>

                                <div className="flex flex-shrink-0 flex-col items-end justify-center border-l border-dashed border-slate-200 p-5 dark:border-slate-700">
                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Amount</span>
                                    <span className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100">
                                        {it.priceAmount.toLocaleString()}
                                        <span className="ml-0.5 text-sm font-medium text-slate-500">원</span>
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
}
