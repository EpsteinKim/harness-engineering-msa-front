import { useUser } from './useUser';

export default function UserPicker() {
    const { userId, setUserId } = useUser();

    const handleChange = (raw: string) => {
        const trimmed = raw.trim();
        if (!trimmed) {
            setUserId(null);
            return;
        }
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed) && parsed > 0) {
            setUserId(parsed);
        }
    };

    return (
        <div className="flex items-center gap-2 text-sm text-slate-200">
            <label htmlFor="user-picker-input" className="font-semibold uppercase tracking-wider text-slate-400">
        userId
            </label>
            <input
                id="user-picker-input"
                type="number"
                min={1}
                placeholder="사용자 ID"
                value={userId ?? ''}
                onChange={(e) => handleChange(e.target.value)}
                className="w-24 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 focus:border-blue-400 focus:outline-none"
            />
        </div>
    );
}
