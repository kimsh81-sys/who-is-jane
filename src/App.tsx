import { Navigate, Route, Routes } from 'react-router-dom';
import AdminPage from './pages/AdminPage';
import BookingPage from './pages/BookingPage';
import CancelPage from './pages/CancelPage';
import IntroPage from './pages/IntroPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<IntroPage />} />
      <Route path="/booking" element={<BookingPage />} />
      <Route path="/cancel" element={<CancelPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/auth" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
