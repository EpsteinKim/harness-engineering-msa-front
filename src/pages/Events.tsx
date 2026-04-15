import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi } from '../api/api';
import { ApiError, type EventSummaryResponse } from '../api/types';

const posterGradients = [
    'from-rose-500 via-fuchsia-500 to-indigo-600',
    'from-amber-500 via-orange-500 to-rose-600',
    'from-sky-500 via-indigo-500 to-purple-600',
    'from-emerald-500 via-teal-500 to-cyan-600',
    'from-fuchsia-500 via-pink-500 to-rose-600',
];

function formatDateTime(raw: string | null): string {
    if (!raw) return '-';
    return raw.replace('T', ' ').slice(0, 16);
}

function formatDate(raw: string): { month: string; day: string; weekday: string } {
    const d = new Date(raw);
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    return {
        month: String(d.getMonth() + 1).padStart(2, '0'),
        day: String(d.getDate()).padStart(2, '0'),
        weekday: weekdays[d.getDay()],
    };
}

export default function Events() {
    const [events, setEvents] = useState<EventSummaryResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await eventsApi.list('OPEN');
                if (cancelled) return;
                setEvents(data);
            } catch (e) {
                if (cancelled) return;
                setError(e instanceof ApiError ? e.message : '이벤트 목록을 불러오지 못했습니다');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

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
                <p className="text-xs font-semibold uppercase tracking-widest text-rose-500">Now On Sale</p>
                <h2 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-50">진행 중인 공연</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          원하는 공연을 선택해 좌석을 예매하세요.
                </p>
            </div>

            {events.length === 0 ? (
                <p className="text-slate-500">예매 가능한 공연이 없습니다.</p>
            ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {events.map((ev, idx) => {
                        const { month, day, weekday } = formatDate(ev.eventTime);
                        const lowStock = ev.remainingSeats <= 10;
                        const gradient = posterGradients[idx % posterGradients.length];
                        return (
                            <Link
                                key={ev.id}
                                to={`/events/${ev.id}`}
                                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 no-underline shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                            >
                                <div className={`relative h-44 bg-gradient-to-br ${gradient}`}>
                                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_55%)]" />
                                    <div className="absolute left-4 top-4 flex items-center gap-2">
                                        <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur">
                                            {ev.seatSelectionType === 'SEAT_PICK' ? '좌석 지정' : '구역 선택'}
                                        </span>
                                        {lowStock && (
                                            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                        마감 임박
                                            </span>
                                        )}
                                    </div>
                                    <div className="absolute right-4 top-4 flex h-16 w-16 flex-col items-center justify-center rounded-xl bg-white/95 text-slate-900 shadow-md">
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-500">{weekday}</span>
                                        <span className="text-2xl font-bold leading-none">{day}</span>
                                        <span className="text-[10px] font-medium text-slate-500">{month}월</span>
                                    </div>
                                    <h3 className="absolute bottom-4 left-4 right-4 text-xl font-bold leading-tight text-white drop-shadow-lg">
                                        {ev.name}
                                    </h3>
                                </div>
                                <div className="flex flex-1 flex-col gap-3 p-5">
                                    <div className="flex flex-col gap-1 text-xs text-slate-500 dark:text-slate-400">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-slate-400">🕐</span>
                                            <span>{formatDateTime(ev.eventTime)}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-slate-400">🎫</span>
                                            <span>
                                                {formatDateTime(ev.ticketOpenTime)} ~ {formatDateTime(ev.ticketCloseTime)}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                                        <div className="text-sm">
                                            <span className="text-slate-500 dark:text-slate-400">잔여 </span>
                                            <strong className={lowStock ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'}>
                                                {ev.remainingSeats.toLocaleString()}
                                            </strong>
                                            <span className="text-slate-500 dark:text-slate-400">석</span>
                                        </div>
                                        <span className="rounded-md bg-rose-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white transition-colors group-hover:bg-rose-600">
                      예매 →
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            )}
        </>
    );
}
