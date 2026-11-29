import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth';
import AuthScreen, { PasswordRecoveryScreen } from '@/components/AuthScreen';
import Dashboard from '@/components/Dashboard';
import AdminDashboard from '@/components/AdminDashboard';

function Gate() {
  const { user, isAdmin, loading } = useAuth();
  const recoveryFlow = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
    || new URLSearchParams(window.location.search).has('code');

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950">
        <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
      </div>
    );
  }

  if (recoveryFlow) return <PasswordRecoveryScreen />;

  if (!user) return <AuthScreen />;

  if (isAdmin) {
    return <AdminDashboard />;
  }

  return <Dashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
