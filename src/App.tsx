import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import { UserProvider } from './components/UserContext';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Reserve from './pages/Reserve';
import MyReservations from './pages/MyReservations';
import Profile from './pages/Profile';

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
                        <Route path="/my" element={<MyReservations />} />
                        <Route path="/users/:id" element={<Profile />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </UserProvider>
    );
}
