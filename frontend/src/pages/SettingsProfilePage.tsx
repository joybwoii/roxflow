import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Badge, Button, Card, Input, Label, Select } from '../components/ui';

export function SettingsProfilePage() {
  const { user, refreshUser } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  // Admin Integration Settings
  const [emailProvider, setEmailProvider] = useState<'resend' | 'smtp'>('resend');
  const [resendApiKey, setResendApiKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderName, setSenderName] = useState('Userox Innovations');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [waEnabled, setWaEnabled] = useState(false);
  const [waPhoneNumberId, setWaPhoneNumberId] = useState('');
  const [waAccessToken, setWaAccessToken] = useState('');
  const [savingIntegrations, setSavingIntegrations] = useState(false);

  const { data: integrationData, refetch: refetchSettings } = useQuery({
    queryKey: ['integration-settings'],
    enabled: isAdmin,
    queryFn: async () => (await api.get('/sharing/settings')).data.settings,
  });

  useEffect(() => {
    if (integrationData) {
      setEmailProvider(integrationData.email?.provider || 'resend');
      setSenderEmail(integrationData.email?.senderEmail || '');
      setSenderName(integrationData.email?.senderName || 'Userox Innovations');
      setSmtpHost(integrationData.email?.smtpHost || '');
      setSmtpPort(integrationData.email?.smtpPort || 587);
      setSmtpUser(integrationData.email?.smtpUser || '');
      setWaEnabled(Boolean(integrationData.whatsapp?.enabled));
      setWaPhoneNumberId(integrationData.whatsapp?.phoneNumberId || '');
    }
  }, [integrationData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/profile', {
        name,
        phone,
        designation,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Profile updated');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveIntegrations = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIntegrations(true);
    try {
      await api.put('/sharing/settings', {
        email: {
          provider: emailProvider,
          resendApiKey: resendApiKey || undefined,
          senderEmail,
          senderName,
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPass: smtpPass || undefined,
        },
        whatsapp: {
          enabled: waEnabled,
          phoneNumberId: waPhoneNumberId,
          accessToken: waAccessToken || undefined,
        },
      });
      setResendApiKey('');
      setSmtpPass('');
      setWaAccessToken('');
      await refetchSettings();
      toast.success('Integration settings saved securely');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save integration settings');
    } finally {
      setSavingIntegrations(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Profile & Settings</h1>
        <p className="text-sm text-zinc-500">
          Manage your Userox flow account details{isAdmin ? ' and server-side sharing integrations.' : '.'}
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label>Full Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label>Email Address</Label>
            <Input value={user?.email || ''} disabled />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <Label>Designation</Label>
              <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100 space-y-3">
            <div className="text-xs font-semibold text-zinc-700">Change Password (Optional)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Current Password</Label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div>
                <Label>New Password</Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Card>

      {isAdmin && (
        <Card className="p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-zinc-900">
              Email & WhatsApp Sharing Configuration
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Credentials are stored securely on the server and never exposed to frontend code.
            </p>
          </div>

          <form onSubmit={handleSaveIntegrations} className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Email Provider
                </span>
                <Badge
                  variant={
                    integrationData?.email?.hasResendApiKey || integrationData?.email?.hasSmtpPass
                      ? 'success'
                      : 'warning'
                  }
                >
                  {integrationData?.email?.hasResendApiKey || integrationData?.email?.hasSmtpPass
                    ? 'Configured'
                    : 'Not Configured'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Provider</Label>
                  <Select
                    value={emailProvider}
                    onChange={(e) => setEmailProvider(e.target.value as 'resend' | 'smtp')}
                  >
                    <option value="resend">Resend API</option>
                    <option value="smtp">SMTP</option>
                  </Select>
                </div>
                <div>
                  <Label>Sender Display Name</Label>
                  <Input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Userox Innovations"
                  />
                </div>
                <div>
                  <Label>Sender Email</Label>
                  <Input
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="noreply@userox.com"
                  />
                </div>
              </div>

              {emailProvider === 'resend' ? (
                <div>
                  <Label>
                    Resend API Key{' '}
                    {integrationData?.email?.hasResendApiKey ? '(Saved — enter to replace)' : ''}
                  </Label>
                  <Input
                    type="password"
                    value={resendApiKey}
                    onChange={(e) => setResendApiKey(e.target.value)}
                    placeholder="re_••••••••••••••••"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <Label>SMTP Host</Label>
                    <Input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} />
                  </div>
                  <div>
                    <Label>SMTP Port</Label>
                    <Input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label>SMTP User</Label>
                    <Input value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} />
                  </div>
                  <div>
                    <Label>
                      SMTP Pass {integrationData?.email?.hasSmtpPass ? '(Saved)' : ''}
                    </Label>
                    <Input
                      type="password"
                      value={smtpPass}
                      onChange={(e) => setSmtpPass(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-100 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  WhatsApp Business Cloud API (Optional)
                </span>
                <Badge variant={waEnabled && integrationData?.whatsapp?.hasAccessToken ? 'success' : 'neutral'}>
                  {waEnabled && integrationData?.whatsapp?.hasAccessToken
                    ? 'Cloud API Active'
                    : 'Click-to-Chat Mode'}
                </Badge>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waEnabled}
                  onChange={(e) => setWaEnabled(e.target.checked)}
                />
                Enable direct PDF delivery via WhatsApp Business Cloud API (when disabled, uses WhatsApp Click-to-Chat with secure PDF link)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>WhatsApp Phone Number ID</Label>
                  <Input
                    value={waPhoneNumberId}
                    onChange={(e) => setWaPhoneNumberId(e.target.value)}
                    placeholder="e.g. 123456789012345"
                  />
                </div>
                <div>
                  <Label>
                    WhatsApp Access Token{' '}
                    {integrationData?.whatsapp?.hasAccessToken ? '(Saved — enter to replace)' : ''}
                  </Label>
                  <Input
                    type="password"
                    value={waAccessToken}
                    onChange={(e) => setWaAccessToken(e.target.value)}
                    placeholder="EAA••••••••••••••••"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="secondary" disabled={savingIntegrations}>
                {savingIntegrations ? 'Saving...' : 'Save Integration Settings'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
