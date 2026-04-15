import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useUser } from './useUser';
import UserPicker from './UserPicker';

const navItems = [
    { to: '/', label: 'Events', end: true },
    { to: '/my', label: 'My Tickets', end: false },
];

export default function Layout() {
    const { userId } = useUser();
    const navigate = useNavigate();

    return (
        <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
            <header className="flex h-16 flex-shrink-0 items-center justify-between gap-6 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-rose-950 px-6 text-slate-50">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-lg">🎟</span>
                    <h1 className="m-0 text-lg font-bold tracking-wide">
            TICKET<span className="text-rose-400">LAB</span>
                    </h1>
                </div>
                <nav className="flex items-center gap-1 text-sm">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) =>
                                [
                                    'rounded-md px-3 py-1.5 font-medium transition-colors',
                                    isActive
                                        ? 'bg-white/10 text-white'
                                        : 'text-slate-300 hover:bg-white/5 hover:text-white',
                                ].join(' ')
                            }
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </nav>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        className="rounded-md border border-slate-700 bg-transparent px-3 py-1.5 text-sm text-slate-300 transition-colors hover:enabled:border-rose-400 hover:enabled:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={userId == null}
                        onClick={() => userId != null && navigate(`/users/${userId}`)}
                    >
            Profile
                    </button>
                    <UserPicker />
                </div>
            </header>
            <main className="flex-1 px-6 py-8 md:px-10">
                <div className="mx-auto max-w-6xl">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
