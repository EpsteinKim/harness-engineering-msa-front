import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { usersApi } from '../api/api';
import { ApiError, type UserResponse, type UserUpdateRequest } from '../api/types';

export default function Profile() {
    const { id } = useParams<{ id: string }>();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [emailDraft, setEmailDraft] = useState('');
    const [nameDraft, setNameDraft] = useState('');
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        (async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await usersApi.get(id);
                if (cancelled) return;
                setUser(res);
                setEmailDraft(res.email);
                setNameDraft(res.name);
            } catch (e) {
                if (cancelled) return;
                setError(e instanceof ApiError ? e.message : '사용자 정보를 불러오지 못했습니다');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [id]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!id || !user) return;
        setSaving(true);
        setError(null);
        setNotice(null);
        try {
            const body: UserUpdateRequest = {};
            if (emailDraft !== user.email) body.email = emailDraft;
            if (nameDraft !== user.name) body.name = nameDraft;
            if (Object.keys(body).length === 0) {
                setNotice('변경된 항목이 없습니다');
                return;
            }
            const res = await usersApi.update(id, body);
            setUser(res);
            setEmailDraft(res.email);
            setNameDraft(res.name);
            setNotice('저장되었습니다');
        } catch (e) {
            setError(e instanceof ApiError ? e.message : '저장에 실패했습니다');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <p>불러오는 중...</p>;
    if (error && !user) return <p className="text-sm text-red-600">{error}</p>;
    if (!user) return null;

    return (
        <>
            <h2 className="mb-6 text-2xl font-semibold text-slate-900 dark:text-slate-100">사용자 #{user.id}</h2>

            {error && (
                <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                    {error}
                </div>
            )}
            {notice && (
                <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300">
                    {notice}
                </div>
            )}

            <form onSubmit={handleSave} className="flex max-w-md flex-col gap-4">
                <label className="flex flex-col gap-1 text-sm">
                    <span className="text-slate-500">이메일</span>
                    <input
                        type="email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    <span className="text-slate-500">이름</span>
                    <input
                        type="text"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                </label>
                <button
                    type="submit"
                    disabled={saving}
                    className="w-max rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:enabled:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {saving ? '저장 중...' : '저장'}
                </button>
            </form>
        </>
    );
}
