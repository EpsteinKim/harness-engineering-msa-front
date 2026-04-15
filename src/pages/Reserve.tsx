import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { reservationsApi } from '../api/api';
import {
    ApiError,
    type PaymentOrchestrationResult,
    type ReservationRequest,
    type PaymentRequest,
} from '../api/types';
import { useUser } from '../components/useUser';

type Step = 'idle' | 'enqueued' | 'paid' | 'failed';

const paymentMethods = [
    { value: 'CARD', label: '신용/체크카드' },
    { value: 'BANK_TRANSFER', label: '계좌이체' },
    { value: 'POINTS', label: '포인트' },
] as const;

const stepOrder: Step[] = ['idle', 'enqueued', 'paid'];
const stepLabels: Record<Step, string> = {
    idle: '예매 신청',
    enqueued: '결제',
    paid: '완료',
    failed: '결제 실패',
};

export default function Reserve() {
    const { eventId: eventIdParam } = useParams<{ eventId: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { userId } = useUser();

    const eventId = Number(eventIdParam);
    const seatIdRaw = searchParams.get('seatId');
    const seatId = seatIdRaw ? Number(seatIdRaw) : null;
    const section = searchParams.get('section');

    const [step, setStep] = useState<Step>('idle');
    const [position, setPosition] = useState<number | null>(null);
    const [method, setMethod] = useState<(typeof paymentMethods)[number]['value']>('CARD');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [paymentResult, setPaymentResult] = useState<PaymentOrchestrationResult | null>(null);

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
            const res = await reservationsApi.enqueue(body);
            setPosition(res.position);
            setStep('enqueued');
        } catch (e) {
            setError(e instanceof ApiError ? e.message : '대기열 등록에 실패했습니다');
        } finally {
            setBusy(false);
        }
    };

    const handlePay = async () => {
        setBusy(true);
        setError(null);
        try {
            const body: PaymentRequest = { userId, eventId, method };
            const res = await reservationsApi.pay(body);
            setPaymentResult(res);
            setStep(res.success ? 'paid' : 'failed');
        } catch (e) {
            setError(e instanceof ApiError ? e.message : '결제에 실패했습니다');
            setStep('failed');
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <div className="mb-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-rose-500">Checkout</p>
                <h2 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-50">예매 진행</h2>
            </div>

            <Stepper currentStep={step} />

            <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
                <div className="order-2 lg:order-1">
                    {error && (
                        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    {step === 'idle' && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">1. 예매 대기열 등록</h3>
                            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                좌석을 선점하기 위해 먼저 대기열에 등록합니다. 순번이 확정되면 결제 단계로 진행합니다.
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
                    )}

                    {step === 'enqueued' && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">2. 결제</h3>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                대기 순번: <strong className="text-slate-900 dark:text-slate-100">{position ?? '확인 중'}</strong>
                            </p>
                            <div className="mt-5">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">결제 수단</p>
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
                            </div>
                            <button
                                type="button"
                                onClick={handlePay}
                                disabled={busy}
                                className="mt-6 w-full rounded-md bg-rose-500 px-6 py-3 text-sm font-bold text-white transition-colors hover:enabled:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {busy ? '결제 처리 중...' : '결제하기'}
                            </button>
                        </div>
                    )}

                    {step === 'paid' && paymentResult && (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-800 dark:bg-emerald-950/40">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white">✓</span>
                                <h3 className="text-lg font-bold text-emerald-900 dark:text-emerald-200">예매 완료</h3>
                            </div>
                            <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-300">
                결제 번호 <strong>#{paymentResult.paymentId ?? '-'}</strong>
                            </p>
                            <div className="mt-5 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => navigate('/my')}
                                    className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                                >
                  내 티켓 보기
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate('/')}
                                    className="rounded-md border border-slate-300 px-4 py-2 text-sm dark:border-slate-600"
                                >
                  다른 공연 보기
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 'failed' && (
                        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 dark:border-red-800 dark:bg-red-950/40">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white">!</span>
                                <h3 className="text-lg font-bold text-red-900 dark:text-red-200">결제 실패</h3>
                            </div>
                            <p className="mt-2 text-sm text-red-800 dark:text-red-300">
                                {paymentResult?.message ?? '결제가 실패했습니다. 좌석이 해제되었을 수 있습니다.'}
                            </p>
                            <button
                                type="button"
                                onClick={() => navigate(`/events/${eventId}`)}
                                className="mt-5 rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                            >
                다시 시도
                            </button>
                        </div>
                    )}
                </div>

                <aside className="order-1 lg:order-2">
                    <TicketStub eventId={eventId} seatId={seatId} section={section} userId={userId} />
                </aside>
            </div>
        </>
    );
}

function Stepper({ currentStep }: { currentStep: Step }) {
    const displayStep = currentStep === 'failed' ? 'enqueued' : currentStep;
    const activeIdx = stepOrder.indexOf(displayStep);
    return (
        <ol className="flex items-center gap-3">
            {stepOrder.map((s, idx) => {
                const active = idx <= activeIdx;
                const failed = currentStep === 'failed' && idx === activeIdx;
                return (
                    <li key={s} className="flex items-center gap-3">
                        <div
                            className={[
                                'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold',
                                failed
                                    ? 'bg-red-500 text-white'
                                    : active
                                        ? 'bg-rose-500 text-white'
                                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700',
                            ].join(' ')}
                        >
                            {idx + 1}
                        </div>
                        <span
                            className={[
                                'text-sm',
                                active ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-500',
                            ].join(' ')}
                        >
                            {stepLabels[s]}
                        </span>
                        {idx < stepOrder.length - 1 && <span className="h-px w-8 bg-slate-300 dark:bg-slate-700" />}
                    </li>
                );
            })}
        </ol>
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
