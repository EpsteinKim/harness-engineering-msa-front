import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { eventsApi, seatsApi } from '../api/api';
import {
    ApiError,
    type SeatMapEntry,
    type SeatSelectionType,
    type SectionAvailabilityResponse,
} from '../api/types';
import SectionList from '../components/SectionList';
import SeatMap from '../components/SeatMap';
import { usePolling } from '../hooks/usePolling';

export default function EventDetail() {
    const { eventId } = useParams<{ eventId: string }>();
    const [sections, setSections] = useState<SectionAvailabilityResponse[]>([]);
    const [seats, setSeats] = useState<SeatMapEntry[]>([]);
    const [seatSelectionType, setSeatSelectionType] = useState<SeatSelectionType | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedSection, setSelectedSection] = useState<string | null>(null);
    const [selectedSeatId, setSelectedSeatId] = useState<number | null>(null);

    useEffect(() => {
        if (!eventId) return;
        let cancelled = false;
        (async () => {
            setLoading(true);
            setError(null);
            try {
                const [sec, sm, ev] = await Promise.all([
                    seatsApi.sections(eventId),
                    seatsApi.map(eventId),
                    eventsApi.get(eventId),
                ]);
                if (cancelled) return;
                setSections(sec);
                setSeats(sm);
                setSeatSelectionType(ev.seatSelectionType);
            } catch (e) {
                if (cancelled) return;
                setError(e instanceof ApiError ? e.message : '좌석 정보를 불러오지 못했습니다');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [eventId]);

    /* 좌석 맵 10초 폴링 — 다른 사용자의 선점/예약 실시간 반영 */
    const seatFetcher = useCallback(() => seatsApi.map(eventId!), [eventId]);
    usePolling(seatFetcher, 10_000, {
        enabled: !loading && !!eventId,
        onSuccess: (fresh) => setSeats(fresh),
    });

    const filteredSeats = useMemo(
        () => (selectedSection ? seats.filter((s) => s.section === selectedSection) : seats),
        [seats, selectedSection],
    );
    const selectedSeat = useMemo(
        () => (selectedSeatId != null ? seats.find((s) => s.seatId === selectedSeatId) ?? null : null),
        [seats, selectedSeatId],
    );
    const selectedSectionPrice = useMemo(
        () => (selectedSection ? sections.find((s) => s.section === selectedSection)?.priceAmount : undefined),
        [sections, selectedSection],
    );
    const canProceed = selectedSeat != null || selectedSection != null;

    const handleSectionSelect = useCallback((section: string) => {
        setSelectedSection((prev) => (prev === section ? null : section));
        setSelectedSeatId(null);
    }, []);

    const handleSeatSelect = useCallback((seat: SeatMapEntry) => {
        setSelectedSeatId(seat.seatId);
    }, []);

    const handleSectionReset = useCallback(() => {
        setSelectedSection(null);
        setSelectedSeatId(null);
    }, []);

    if (loading) return <p className="text-slate-500">불러오는 중...</p>;
    if (error) return <p className="text-sm text-red-600">{error}</p>;

    return (
        <>
            <div className="mb-6 flex items-center gap-2 text-xs text-slate-500">
                <Link to="/" className="text-slate-500 no-underline hover:text-rose-500">
          Events
                </Link>
                <span>›</span>
                <span className="text-slate-700 dark:text-slate-300">이벤트 #{eventId}</span>
            </div>

            <div className="mb-8">
                <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-50">좌석 선택</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          섹션을 먼저 선택한 뒤 원하는 좌석을 고르세요.
                </p>
            </div>

            <section className="mb-10">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">섹션별 잔여석</h3>
                    {selectedSection && (
                        <button
                            type="button"
                            onClick={handleSectionReset}
                            className="text-xs text-slate-500 hover:text-rose-500"
                        >
                            섹션 해제
                        </button>
                    )}
                </div>
                <SectionList
                    sections={sections}
                    selectedSection={selectedSection}
                    onSelect={handleSectionSelect}
                />
            </section>

            <section className="mb-28">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            좌석 맵 {selectedSection ? <span className="text-rose-500">· 섹션 {selectedSection}</span> : null}
                    </h3>
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <LegendDot className="bg-blue-400" label="선택 가능" />
                        {seatSelectionType === 'SEAT_PICK' && (
                            <LegendDot className="bg-amber-400" label="선점됨" />
                        )}
                        <LegendDot className="bg-slate-400" label="예약 완료" />
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="relative mb-6 flex h-10 items-center justify-center rounded-md bg-gradient-to-b from-slate-700 to-slate-900 text-xs font-bold uppercase tracking-[0.4em] text-slate-300 shadow-inner">
            STAGE · 무대
                    </div>
                    <SeatMap
                        seats={filteredSeats}
                        selectedSeatId={selectedSeatId}
                        seatSelectionType={seatSelectionType ?? undefined}
                        onSelect={handleSeatSelect}
                    />
                </div>
            </section>

            <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-6 py-4 shadow-[0_-10px_25px_-10px_rgba(0,0,0,0.1)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
                    <div className="flex min-w-0 flex-col">
                        <span className="text-xs uppercase tracking-wider text-slate-400">선택한 좌석</span>
                        {selectedSeat ? (
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                섹션 {selectedSeat.section} · {selectedSeat.seatNumber} ·{' '}
                                <span className="text-rose-500">{selectedSeat.priceAmount.toLocaleString()}원</span>
                            </span>
                        ) : selectedSection ? (
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                섹션 {selectedSection} · 좌석 자동 배정
                                {selectedSectionPrice != null && (
                                    <>
                                        {' '}· <span className="text-rose-500">{selectedSectionPrice.toLocaleString()}원</span>
                                    </>
                                )}
                            </span>
                        ) : (
                            <span className="text-sm text-slate-500">아직 선택되지 않았습니다</span>
                        )}
                    </div>
                    <Link
                        to={`/events/${eventId}/reserve${buildReserveQuery(selectedSeatId, selectedSection)}`}
                        aria-disabled={!canProceed}
                        onClick={(e) => {
                            if (!canProceed) e.preventDefault();
                        }}
                        className={[
                            'flex-shrink-0 rounded-md px-6 py-2.5 text-sm font-bold text-white no-underline transition-colors',
                            canProceed
                                ? 'bg-rose-500 hover:bg-rose-600'
                                : 'pointer-events-none cursor-not-allowed bg-slate-300 dark:bg-slate-700',
                        ].join(' ')}
                    >
            예매 진행 →
                    </Link>
                </div>
            </div>
        </>
    );
}

function LegendDot({ className, label }: { className: string; label: string }) {
    return (
        <span className="inline-flex items-center gap-1.5">
            <span className={['inline-block h-3 w-3 rounded-sm', className].join(' ')} />
            {label}
        </span>
    );
}

function buildReserveQuery(seatId: number | null, section: string | null): string {
    const params = new URLSearchParams();
    if (seatId != null) params.set('seatId', String(seatId));
    else if (section) params.set('section', section);
    const q = params.toString();
    return q ? `?${q}` : '';
}
