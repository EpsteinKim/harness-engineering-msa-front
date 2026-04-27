import { memo, useMemo } from 'react';
import type { SeatMapEntry, SeatCacheStatus, SeatSelectionType } from '../api/types';

interface Props {
    seats: SeatMapEntry[];
    selectedSeatId?: number | null;
    seatSelectionType?: SeatSelectionType;
    onSelect?: (seat: SeatMapEntry) => void;
}

const RESERVED_CLASS =
    'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-700 dark:text-slate-400 dark:border-slate-600';

const statusClass: Record<SeatCacheStatus, string> = {
    AVAILABLE:
        'bg-blue-100 text-blue-900 border-blue-200 hover:enabled:bg-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800 dark:hover:enabled:bg-blue-800',
    PAYMENT_PENDING:
        'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900 dark:text-amber-200 dark:border-amber-800',
    RESERVED: RESERVED_CLASS,
};

function cellClass(status: SeatCacheStatus, seatSelectionType: SeatSelectionType | undefined): string {
    if (status === 'PAYMENT_PENDING' && seatSelectionType !== 'SEAT_PICK') {
        return RESERVED_CLASS;
    }
    return statusClass[status];
}

function SeatMap({ seats, selectedSeatId, seatSelectionType, onSelect }: Props) {
    const grouped = useMemo(() => {
        const by: Record<string, SeatMapEntry[]> = {};
        for (const s of seats) {
            (by[s.section] ??= []).push(s);
        }
        const keys = Object.keys(by).sort();
        for (const k of keys) {
            by[k].sort((a, b) => a.seatNumber.localeCompare(b.seatNumber, undefined, { numeric: true }));
        }
        return { keys, by };
    }, [seats]);

    if (seats.length === 0) {
        return <p className="text-sm text-slate-500">표시할 좌석이 없습니다.</p>;
    }

    return (
        <div className="flex flex-col gap-5">
            {grouped.keys.map((section) => (
                <div
                    key={section}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800"
                >
                    <div className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">섹션 {section}</div>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1.5">
                        {grouped.by[section].map((seat) => (
                            <SeatCell
                                key={seat.seatId}
                                seat={seat}
                                selected={selectedSeatId === seat.seatId}
                                seatSelectionType={seatSelectionType}
                                onSelect={onSelect}
                            />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

interface SeatCellProps {
    seat: SeatMapEntry;
    selected: boolean;
    seatSelectionType: SeatSelectionType | undefined;
    onSelect?: (seat: SeatMapEntry) => void;
}

const SeatCell = memo(function SeatCell({ seat, selected, seatSelectionType, onSelect }: SeatCellProps) {
    const disabled = seat.status !== 'AVAILABLE' || !onSelect;
    return (
        <button
            type="button"
            disabled={disabled}
            title={`${seat.seatNumber} · ${seat.priceAmount.toLocaleString()}원 · ${seat.status}`}
            onClick={() => onSelect?.(seat)}
            className={[
                'rounded-md border px-1 py-2 text-xs font-semibold transition-colors',
                'disabled:cursor-not-allowed disabled:opacity-70',
                cellClass(seat.status, seatSelectionType),
                selected ? 'outline outline-2 outline-offset-1 outline-blue-600 ring-2 ring-blue-600/20' : '',
            ].filter(Boolean).join(' ')}
        >
            {seat.seatNumber}
        </button>
    );
});

export default memo(SeatMap);
