import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Mail, Pencil, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select } from '../components/ui';
import { StaffMember } from '../types';

export function StaffManagementPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    designation: 'Social Media Strategist',
    department: 'Content & Social',
    role: 'STAFF' as 'STAFF' | 'ADMIN',
    isActive: true,
  });

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/users/staff')).data.staff as StaffMember[],
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        const payload: Record<string, unknown> = {
          name: form.name,
          phone: form.phone,
          designation: form.designation,
          department: form.department,
          isActive: form.isActive,
        };
        if (form.password) payload.password = form.password;
        return api.patch(`/users/staff/${editing._id}`, payload);
      }
      return api.post('/users/staff', form);
    },
    onSuccess: (res) => {
      toast.success(editing ? 'Staff account updated' : 'Staff account created');
      if (!editing && res.data?.invitationUrl) {
        setInviteUrl(res.data.invitationUrl);
      }
      queryClient.invalidateQueries({ queryKey: ['staff-list'] });
      setModalOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save staff member');
    },
  });

  const inviteMutation = useMutation({
    mutationFn: (id: string) => api.post(`/users/staff/${id}/invite`),
    onSuccess: (res) => {
      setInviteUrl(res.data.invitationUrl);
      toast.success('Invitation link generated');
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      password: '',
      phone: '',
      designation: 'Social Media Strategist',
      department: 'Content & Social',
      role: 'STAFF',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (s: StaffMember) => {
    setEditing(s);
    setForm({
      name: s.name,
      email: s.email,
      password: '',
      phone: s.phone || '',
      designation: s.designation || '',
      department: (s as any).department || 'Content & Social',
      role: s.role,
      isActive: s.isActive,
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Management</h1>
          <p className="text-sm text-slate-500">
            Create and manage Userox Innovations team accounts and permissions.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Staff Member
        </Button>
      </div>

      {inviteUrl && (
        <Card className="p-4 border-emerald-200 bg-emerald-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-emerald-900">
            <strong>Staff Invitation Link:</strong> <span className="break-all">{inviteUrl}</span>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(inviteUrl);
                toast.success('Invitation link copied');
              }}
            >
              Copy Link
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setInviteUrl(null)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Designation</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last Login</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Loading staff...
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={s.role === 'ADMIN' ? 'info' : 'neutral'}>{s.role}</Badge>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{s.designation || '—'}</td>
                    <td className="px-6 py-4">
                      <Badge variant={s.isActive ? 'success' : 'danger'}>
                        {s.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {formatDate(s.lastLoginAt)}
                    </td>
                    <td className="px-6 py-4 text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Issue Invitation Link"
                        onClick={() => inviteMutation.mutate(s._id)}
                      >
                        <Mail className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Staff Account' : 'Create Staff Account'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label>Full Name *</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <Label>Email *</Label>
            <Input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <Label>
              {editing ? 'New Password (optional)' : 'Initial Password (optional — or send invite link)'}
            </Label>
            <Input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={
                editing
                  ? 'Leave blank to keep current password'
                  : 'Leave blank to send an invitation setup link'
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>Designation</Label>
              <Input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
              />
            </div>
            <div>
              <Label>Department</Label>
              <Input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          {!editing ? (
            <div>
              <Label>Role</Label>
              <Select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as 'STAFF' | 'ADMIN' })}
              >
                <option value="STAFF">STAFF</option>
                <option value="ADMIN">ADMIN</option>
              </Select>
            </div>
          ) : (
            <div>
              <Label>Account Status</Label>
              <Select
                value={form.isActive ? 'true' : 'false'}
                onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Account'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
