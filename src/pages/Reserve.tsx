import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { reservationsApi } from '../api/api';
import { ApiError, type ReservationRequest } from '../api/types';
import { useUser } from '../components/useUser';

export default function Reserve() {
    const { eventId: eventIdParam } = useParams<{ eventId: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { userId } = useUser();

    const eventId = Number(eventIdParam);
    const seatIdRaw = searchParams.get('seatId');
    const seatId = seatIdRaw ? Number(seatIdRaw) : null;
    const section = searchParams.get('section');

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

    if (seatId == null && !section) {
        return (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                좌석 또는 섹션이 선택되지 않았습니다.
            </div>
        );
    }

    const handleEnqueue = async () => {
        setBusy(true);
        setError(null);
        try {
            const body: ReservationRequest = {
                userId: String(userId),
                eventId,
                seatId: seatId ?? undefined,
                section: section ?? undefined,
            };
            await reservationsApi.enqueue(body);
            navigate(`/events/${eventId}/waiting`, { replace: true });
        } catch (e) {
            setError(e instanceof ApiError ? e.message : '대기열 등록에 실패했습니다');
            setBusy(false);
        }
    };

    return (
        <>
            <div className="mb-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-rose-500">Checkout</p>
                <h2 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-50">예매 확인</h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <div className="order-2 lg:order-1">
                    {error && (
                        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">예매 대기열 등록</h3>
                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                            좌석을 선점하기 위해 대기열에 등록합니다. 순번이 되면 자동으로 결제 단계로 진행합니다.
                        </p>
                        <button
                            type="button"
                            onClick={handleEnqueue}
                            disabled={busy}
                            className="mt-5 rounded-md bg-rose-500 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:enabled:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {busy ? '등록 중...' : '대기열 등록'}
                        </button>
                    </div>
                </div>

                <aside className="order-1 lg:order-2">
                    <TicketStub eventId={eventId} seatId={seatId} section={section} userId={userId} />
                </aside>
            </div>
        </>
    );
}

function TicketStub({
    eventId,
    seatId,
    section,
    userId,
}: {
    eventId: number;
    seatId: number | null;
    section: string | null;
    userId: number;
}) {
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
                    <Row label="이벤트" value={`#${eventId}`} />
                    <Row label="선택" value={seatId != null ? `좌석 #${seatId}` : `섹션 ${section}`} />
                    <Row label="사용자" value={`userId = ${userId}`} />
                </dl>
                <div className="mt-5 border-t border-dashed border-slate-300 pt-4 text-center text-[11px] uppercase tracking-[0.3em] text-slate-400 dark:border-slate-700">
                    Admit One
                </div>
            </div>
        </div>
    );
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">{label}</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">{value}</dd>
        </div>
    );
}
