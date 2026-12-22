import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { AuthProvider } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { HomePage } from './pages/HomePage';
import { MyReservationsPage } from './pages/MyReservationsPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="relative min-h-screen bg-canvas text-ink antialiased">
            <Navbar />
            <main>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/my-reservations" element={<MyReservationsPage />} />
                <Route path="/staff" element={<StaffDashboardPage />} />
              </Routes>
            </main>
            <footer className="border-t border-black/[0.06] py-8">
              <p className="text-center text-[11px] uppercase tracking-[0.28em] text-ink-faint">
                Nile Vista Bistro · Corniche El Nil · Cairo
              </p>
            </footer>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}