import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { reservationsApi } from '../api/api';
import { useUser } from '../components/useUser';
import { usePolling } from '../hooks/usePolling';

export default function WaitingRoom() {
    const { eventId: eventIdParam } = useParams<{ eventId: string }>();
    const navigate = useNavigate();
    const { userId } = useUser();
    const eventId = Number(eventIdParam);
    const [cancelling, setCancelling] = useState(false);

    const userIdStr = userId != null ? String(userId) : '';

    const fetcher = useCallback(
        () => reservationsApi.queuePosition(eventId, userIdStr),
        [eventId, userIdStr],
    );

    const { data, error } = usePolling(fetcher, 3000, {
        enabled: userId != null && !cancelling,
        onSuccess: (result) => {
            if (!result.inQueue) {
                navigate(`/events/${eventId}/pay`, { replace: true });
            }
        },
    });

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

    const handleCancel = async () => {
        setCancelling(true);
        try {
            await reservationsApi.cancel(eventId, String(userId));
            navigate(`/events/${eventId}`, { replace: true });
        } catch {
            setCancelling(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="relative mb-8">
                <div className="absolute inset-0 animate-ping rounded-full bg-rose-400/30" />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/40">
                    <span className="text-4xl">🎫</span>
                </div>
            </div>

            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                좌석을 배정하고 있습니다
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                잠시만 기다려 주세요. 순번이 되면 자동으로 결제 페이지로 이동합니다.
            </p>

            {data?.position != null && (
                <div className="mt-6 flex flex-col items-center gap-1">
                    <span className="text-xs uppercase tracking-wider text-slate-400">현재 순번</span>
                    <span className="text-4xl font-bold text-rose-500">{data.position + 1}</span>
                </div>
            )}

            {error && (
                <p className="mt-4 text-xs text-slate-400">연결 상태를 확인하는 중입니다...</p>
            )}

            <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="mt-8 rounded-md border border-slate-300 px-5 py-2 text-sm text-slate-600 transition-colors hover:enabled:border-slate-400 hover:enabled:text-slate-900 disabled:opacity-50 dark:border-slate-600 dark:text-slate-400 dark:hover:enabled:border-slate-500 dark:hover:enabled:text-slate-200"
            >
                {cancelling ? '취소 중...' : '대기 취소'}
            </button>
        </div>
    );
}
