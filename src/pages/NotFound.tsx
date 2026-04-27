import { Link } from 'react-router-dom';

export default function NotFound() {
    return (
        <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/40">
                <span className="text-4xl">🎟️</span>
            </div>
            <h2 className="mt-6 text-3xl font-bold text-slate-900 dark:text-slate-50">
                페이지를 찾을 수 없습니다
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                요청하신 경로가 존재하지 않습니다. 주소를 확인해 주세요.
            </p>
            <Link
                to="/"
                className="mt-6 rounded-md bg-rose-500 px-5 py-2.5 text-sm font-bold text-white no-underline transition-colors hover:bg-rose-600"
            >
                공연 목록으로 돌아가기
            </Link>
        </div>
    );
}
