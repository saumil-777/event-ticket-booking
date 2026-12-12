import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function ComingSoonSection({ title, description }: { title: string; description: string }) {
  return (
    <section className="max-w-3xl mx-auto mt-10 rounded-xl bg-white shadow-sm border border-slate-200 p-8">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
    </section>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
          <Navbar />
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pb-12">
            <Routes>
              <Route path="/" element={<Navigate to="/events" replace />} />
              <Route
                path="/events"
                element={
                  <ComingSoonSection
                    title="Upcoming Events"
                    description="Event discovery and booking will be added in the next phase."
                  />
                }
              />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/bookings"
                element={
                  <ProtectedRoute>
                    <ComingSoonSection
                      title="My Bookings"
                      description="Booking history and cancellation will be added in the next phase."
                    />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events"
                element={
                  <ProtectedRoute requiredRole="ADMIN">
                    <ComingSoonSection
                      title="Admin Event Management"
                      description="Admin event management will be added in the next phase."
                    />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/events" replace />} />
            </Routes>
          </main>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
