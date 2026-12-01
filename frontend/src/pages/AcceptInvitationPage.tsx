import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { Button, Card, Input, Label } from '../components/ui';

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/accept-invitation', { token, password });
      toast.success('Account activated! Please sign in.');
      navigate('/login');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Invalid or expired invitation link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F9FB] p-4">
      <Card className="w-full max-w-md p-8 rounded-3xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Activate Your Userox flow Account</h1>
          <p className="text-xs text-zinc-500 mt-1">
            Set your personal password to complete your account setup.
          </p>
        </div>

        {!token ? (
          <div className="text-sm text-rose-600">
            Missing invitation token. Please use the link provided by your Admin.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>New Password (min 6 characters)</Label>
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <Label>Confirm Password</Label>
              <Input
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
              {loading ? 'Activating...' : 'Set Password & Activate'}
            </Button>
          </form>
        )}

        <div className="text-center text-xs">
          <Link to="/login" className="text-zinc-600 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}
