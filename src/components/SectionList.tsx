import { memo } from 'react';
import type { SectionAvailabilityResponse } from '../api/types';

interface Props {
    sections: SectionAvailabilityResponse[];
    selectedSection?: string | null;
    onSelect?: (section: string) => void;
}

function SectionList({ sections, selectedSection, onSelect }: Props) {
    if (sections.length === 0) {
        return <p className="text-sm text-slate-500">섹션 정보가 없습니다.</p>;
    }

    return (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(13.75rem,1fr))] gap-3">
            {sections.map((s) => (
                <SectionItem
                    key={s.section}
                    item={s}
                    selected={selectedSection === s.section}
                    onSelect={onSelect}
                />
            ))}
        </div>
    );
}

interface ItemProps {
    item: SectionAvailabilityResponse;
    selected: boolean;
    onSelect?: (section: string) => void;
}

const SectionItem = memo(function SectionItem({ item, selected, onSelect }: ItemProps) {
    const ratio = item.totalCount === 0 ? 0 : (item.availableCount / item.totalCount) * 100;
    const soldOut = item.availableCount === 0;
    const disabled = soldOut || !onSelect;

    return (
        <button
            type="button"
            disabled={disabled}
            onClick={() => onSelect?.(item.section)}
            className={[
                'flex flex-col gap-2 rounded-lg border bg-slate-50 px-4 py-3.5 text-left transition-colors',
                'dark:bg-slate-800',
                selected
                    ? 'border-blue-600 ring-2 ring-blue-600/20 dark:border-blue-500'
                    : 'border-slate-200 dark:border-slate-700',
                disabled ? 'cursor-not-allowed opacity-65' : 'hover:border-blue-400',
            ].join(' ')}
        >
            <div className="flex items-baseline justify-between">
                <span className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">섹션 {item.section}</span>
                <span className="text-xs text-slate-600 dark:text-slate-400">{item.priceAmount.toLocaleString()}원</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                    className="h-full bg-gradient-to-r from-blue-400 to-blue-600 transition-all duration-200"
                    style={{ width: `${ratio}%` }}
                />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
                {soldOut ? '매진' : `${item.availableCount} / ${item.totalCount} 석 가능`}
            </div>
        </button>
    );
});

export default memo(SectionList);
