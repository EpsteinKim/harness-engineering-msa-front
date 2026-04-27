import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import { UserProvider } from './components/UserContext';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Reserve from './pages/Reserve';
import MyReservations from './pages/MyReservations';
import Profile from './pages/Profile';
import WaitingRoom from './pages/WaitingRoom';
import PaymentPage from './pages/PaymentPage';
import NotFound from './pages/NotFound';

export default function App() {
    return (
        <UserProvider>
            <BrowserRouter>
                <Routes>
                    <Route element={<Layout />}>
                        <Route path="/" element={<Events />} />
                        <Route path="/events" element={<Events />} />
                        <Route path="/events/:eventId" element={<EventDetail />} />
                        <Route path="/events/:eventId/reserve" element={<Reserve />} />
                        <Route path="/events/:eventId/waiting" element={<WaitingRoom />} />
                        <Route path="/events/:eventId/pay" element={<PaymentPage />} />
                        <Route path="/my" element={<MyReservations />} />
                        <Route path="/users/:id" element={<Profile />} />
                        <Route path="*" element={<NotFound />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </UserProvider>
    );
}
