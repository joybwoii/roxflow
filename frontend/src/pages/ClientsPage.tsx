import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Building2,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Label,
  Modal,
  Textarea,
} from '../components/ui';
import { ClientRecord, StaffMember } from '../types';

export function ClientsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<ClientRecord | null>(null);
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);

  const [form, setForm] = useState({
    businessName: '',
    contactPerson: '',
    email: '',
    phone: '',
    whatsappNumber: '',
    businessCategory: '',
    description: '',
    instagramUrl: '',
    websiteUrl: '',
    monthlyPackageName: 'Growth Retainer',
    monthlyDeliverableTarget: 12,
    monthlyServiceAmount: 25000,
    invoiceDate: 5,
    serviceCycleStartDate: new Date().toISOString().slice(0, 10),
    serviceCycleEndDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
      .toISOString()
      .slice(0, 10),
    assignedStaff: [] as string[],
    portalPassword: '',
  });

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/users/staff')).data.staff as StaffMember[],
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { ...form };
      if (!payload.portalPassword) {
        delete (payload as Partial<typeof form>).portalPassword;
      }
      if (editingClient) {
        return api.patch(`/clients/${editingClient._id}`, payload);
      }
      return api.post('/clients', payload);
    },
    onSuccess: (res) => {
      toast.success(editingClient ? 'Client updated' : 'Client created with portal access');
      if (!editingClient && res.data?.invitationUrl) {
        setCreatedInviteUrl(res.data.invitationUrl);
      }
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['clients-dropdown'] });
      queryClient.invalidateQueries({ queryKey: ['client-detail'] });
      queryClient.invalidateQueries({ queryKey: ['client-detail-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['tracker'] });
      setModalOpen(false);
      setEditingClient(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save client');
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/clients/${id}`, { accountStatus: 'INACTIVE' }),
    onSuccess: () => {
      toast.success('Client deactivated');
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['clients-dropdown'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      setDeactivateTarget(null);
    },
  });

  const openCreate = () => {
    setEditingClient(null);
    setForm({
      businessName: '',
      contactPerson: '',
      email: '',
      phone: '',
      whatsappNumber: '',
      businessCategory: '',
      description: '',
      instagramUrl: '',
      websiteUrl: '',
      monthlyPackageName: 'Growth Retainer',
      monthlyDeliverableTarget: 12,
      monthlyServiceAmount: 25000,
      invoiceDate: 5,
      serviceCycleStartDate: new Date().toISOString().slice(0, 10),
      serviceCycleEndDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
        .toISOString()
        .slice(0, 10),
      assignedStaff: user?.role === 'STAFF' ? [user.id] : [],
      portalPassword: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: ClientRecord) => {
    setEditingClient(c);
    setForm({
      businessName: c.businessName,
      contactPerson: c.contactPerson,
      email: c.email,
      phone: c.phone,
      whatsappNumber: c.whatsappNumber || '',
      businessCategory: c.businessCategory,
      description: c.description || '',
      instagramUrl: c.instagramUrl || '',
      websiteUrl: c.websiteUrl || '',
      monthlyPackageName: c.monthlyPackageName,
      monthlyDeliverableTarget: c.monthlyDeliverableTarget,
      monthlyServiceAmount: c.monthlyServiceAmount,
      invoiceDate: c.invoiceDate,
      serviceCycleStartDate: c.serviceCycleStartDate.slice(0, 10),
      serviceCycleEndDate: c.serviceCycleEndDate.slice(0, 10),
      assignedStaff: c.assignedStaff.map((s) => s._id),
      portalPassword: '',
    });
    setModalOpen(true);
  };

  const toggleStaffSelection = (id: string) => {
    setForm((prev) => ({
      ...prev,
      assignedStaff: prev.assignedStaff.includes(id)
        ? prev.assignedStaff.filter((x) => x !== id)
        : [...prev.assignedStaff, id],
    }));
  };

  const filtered = clients.filter(
    (c) =>
      c.businessName.toLowerCase().includes(search.toLowerCase()) ||
      c.clientCode.toLowerCase().includes(search.toLowerCase()) ||
      c.contactPerson.toLowerCase().includes(search.toLowerCase())
  );

  const basePath = user?.role === 'ADMIN' ? '/admin/clients' : '/staff/clients';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Client Management</h1>
          <p className="text-sm text-slate-500">
            Manage client workspaces, monthly deliverable targets, service cycles, and assigned staff.
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Client
          </Button>
        )}
      </div>

      {createdInviteUrl && (
        <Card className="p-4 border-emerald-200 bg-emerald-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-emerald-900">
            <strong>Client Invitation Link Ready:</strong>{' '}
            <span className="break-all">{createdInviteUrl}</span>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(createdInviteUrl);
                toast.success('Invitation link copied');
              }}
            >
              Copy Link
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCreatedInviteUrl(null)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      <Card className="p-4 flex items-center gap-3">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          className="w-full text-sm focus:outline-none"
          placeholder="Search by business name, client ID, or contact person..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Client</th>
                <th className="px-6 py-3">Category</th>
                <th className="px-6 py-3">
                  {user?.role === 'ADMIN' ? 'Package & Target' : 'Deliverable Target'}
                </th>
                <th className="px-6 py-3">Assigned Staff</th>
                <th className="px-6 py-3">Status</th>
                {user?.role === 'ADMIN' && <th className="px-6 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Loading clients...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No clients found.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <Link
                        to={`${basePath}/${c._id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                      >
                        {c.businessName}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {c.clientCode}
                        {user?.role === 'ADMIN' && c.contactPerson
                          ? ` • ${c.contactPerson} (${c.email})`
                          : ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{c.businessCategory}</td>
                    <td className="px-6 py-4">
                      {user?.role === 'ADMIN' ? (
                        <>
                          <div className="font-medium text-slate-900">{c.monthlyPackageName}</div>
                          <div className="text-xs text-slate-500">
                            {c.monthlyDeliverableTarget} deliverables •{' '}
                            {formatCurrency(c.monthlyServiceAmount)}
                          </div>
                        </>
                      ) : (
                        <div className="font-medium text-slate-900">
                          {c.monthlyDeliverableTarget} deliverables / month
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {c.assignedStaff.map((s) => s.name).join(', ') || 'Unassigned'}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={c.accountStatus === 'ACTIVE' ? 'success' : 'neutral'}>
                        {c.accountStatus}
                      </Badge>
                    </td>
                    {user?.role === 'ADMIN' && (
                      <td className="px-6 py-4 text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        {c.accountStatus === 'ACTIVE' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeactivateTarget(c)}
                            title="Deactivate client"
                          >
                            <UserX className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Client Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClient ? `Edit ${editingClient.businessName}` : 'Add New Client'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Business Name *</Label>
              <Input
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              />
            </div>
            <div>
              <Label>Contact Person *</Label>
              <Input
                required
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                type="email"
                required
                disabled={Boolean(editingClient)}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone Number *</Label>
              <Input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>WhatsApp Number</Label>
              <Input
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              />
            </div>
            <div>
              <Label>Business Category *</Label>
              <Input
                required
                value={form.businessCategory}
                onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                placeholder="e.g. Skincare & Wellness"
              />
            </div>
            <div>
              <Label>Instagram Profile URL</Label>
              <Input
                value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                placeholder="https://instagram.com/..."
              />
            </div>
            <div>
              <Label>Website URL</Label>
              <Input
                value={form.websiteUrl}
                onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <div>
              <Label>Monthly Package Name *</Label>
              <Input
                required
                value={form.monthlyPackageName}
                onChange={(e) => setForm({ ...form, monthlyPackageName: e.target.value })}
              />
            </div>
            <div>
              <Label>Monthly Deliverable Target *</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.monthlyDeliverableTarget}
                onChange={(e) =>
                  setForm({ ...form, monthlyDeliverableTarget: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label>Monthly Service Amount (INR) *</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.monthlyServiceAmount}
                onChange={(e) =>
                  setForm({ ...form, monthlyServiceAmount: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label>Monthly Invoice Day (1–31) *</Label>
              <Input
                type="number"
                min={1}
                max={31}
                required
                value={form.invoiceDate}
                onChange={(e) => setForm({ ...form, invoiceDate: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Service Cycle Start Date *</Label>
              <Input
                type="date"
                required
                value={form.serviceCycleStartDate}
                onChange={(e) => setForm({ ...form, serviceCycleStartDate: e.target.value })}
              />
            </div>
            <div>
              <Label>Service Cycle End Date *</Label>
              <Input
                type="date"
                required
                value={form.serviceCycleEndDate}
                onChange={(e) => setForm({ ...form, serviceCycleEndDate: e.target.value })}
              />
            </div>
          </div>

          {(user?.role === 'ADMIN' || !editingClient) && (
            <div>
              <Label>
                {editingClient
                  ? 'Reset Client Portal Password (optional)'
                  : 'Client Portal Password *'}
              </Label>
              <Input
                type="text"
                required={!editingClient}
                minLength={6}
                value={form.portalPassword}
                onChange={(e) => setForm({ ...form, portalPassword: e.target.value })}
                placeholder={
                  editingClient
                    ? 'Leave blank to keep current password'
                    : 'Set login password for this client (min 6 chars)'
                }
              />
            </div>
          )}

          <div>
            <Label>Client Description</Label>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div>
            <Label>Assigned Staff</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {staffList.map((s) => {
                const selected = form.assignedStaff.includes(s._id);
                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => toggleStaffSelection(s._id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editingClient ? 'Save Changes' : 'Create Client'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => deactivateTarget && deactivateMutation.mutate(deactivateTarget._id)}
        title="Deactivate Client"
        description={`Are you sure you want to deactivate ${deactivateTarget?.businessName}? Historical records will be preserved.`}
        confirmLabel="Deactivate"
        loading={deactivateMutation.isPending}
      />
    </div>
  );
}

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const { data: clientData } = useQuery({
    queryKey: ['client-detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/clients/${id}`)).data.client as ClientRecord,
  });

  const { data: metrics } = useQuery({
    queryKey: ['client-detail-metrics', id, month, year],
    enabled: Boolean(id),
    queryFn: async () =>
      (await api.get(`/clients/${id}/metrics`, { params: { month, year } })).data.metrics,
  });

  if (!clientData) {
    return <div className="p-8 text-center text-slate-500">Loading client workspace...</div>;
  }

  const prefix = user?.role === 'ADMIN' ? '/admin' : '/staff';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-900 p-3 text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{clientData.businessName}</h1>
              <Badge variant={clientData.accountStatus === 'ACTIVE' ? 'success' : 'neutral'}>
                {clientData.accountStatus}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {clientData.clientCode} • {clientData.businessCategory}
              {user?.role === 'ADMIN' && clientData.monthlyPackageName
                ? ` • ${clientData.monthlyPackageName}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to={`${prefix}/calendar?clientId=${clientData._id}`}>
            <Button variant="outline" size="sm">
              Content Calendar
            </Button>
          </Link>
          <Link to={`${prefix}/feed-planner?clientId=${clientData._id}`}>
            <Button variant="outline" size="sm">
              Feed Planner
            </Button>
          </Link>
          <Link to={`${prefix}/reports?clientId=${clientData._id}`}>
            <Button variant="outline" size="sm">
              Reports
            </Button>
          </Link>
          <Link to={`${prefix}/growth-records?clientId=${clientData._id}`}>
            <Button variant="secondary" size="sm">
              Growth Records
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="text-xs text-slate-500">Monthly Target</div>
          <div className="text-2xl font-bold mt-1">{metrics?.totalDeliverables ?? clientData.monthlyDeliverableTarget}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-500">Posted This Month</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{metrics?.postedCount ?? 0}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-500">Pending This Month</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{metrics?.pendingCount ?? 0}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-500">Completion</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{metrics?.completionPercentage ?? 0}%</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            {user?.role === 'ADMIN' ? 'Account & Contact Details' : 'Brand & Operational Details'}
          </h2>
          <div className="text-sm space-y-2 text-slate-600">
            {user?.role === 'ADMIN' && (
              <>
                <div><strong className="text-slate-900">Contact Person:</strong> {clientData.contactPerson}</div>
                <div><strong className="text-slate-900">Email:</strong> {clientData.email}</div>
                <div><strong className="text-slate-900">Phone:</strong> {clientData.phone}</div>
                <div><strong className="text-slate-900">WhatsApp:</strong> {clientData.whatsappNumber || '—'}</div>
              </>
            )}
            {clientData.instagramUrl && (
              <div className="flex items-center gap-1">
                <strong className="text-slate-900">Instagram:</strong>
                <a href={clientData.instagramUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                  Open Profile <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
            {clientData.websiteUrl && (
              <div className="flex items-center gap-1">
                <strong className="text-slate-900">Website:</strong>
                <a href={clientData.websiteUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                  Visit Site <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
            {clientData.description && (
              <div className="pt-2 border-t border-slate-100">{clientData.description}</div>
            )}
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            {user?.role === 'ADMIN' ? 'Service Cycle & Billing' : 'Team & Delivery Scope'}
          </h2>
          <div className="text-sm space-y-2 text-slate-600">
            {user?.role === 'ADMIN' && (
              <>
                <div><strong className="text-slate-900">Package:</strong> {clientData.monthlyPackageName}</div>
                <div><strong className="text-slate-900">Monthly Service Amount:</strong> {formatCurrency(clientData.monthlyServiceAmount)}</div>
                <div><strong className="text-slate-900">Monthly Invoice Day:</strong> Day {clientData.invoiceDate}</div>
                <div>
                  <strong className="text-slate-900">Service Cycle:</strong>{' '}
                  {formatDate(clientData.serviceCycleStartDate)} to {formatDate(clientData.serviceCycleEndDate)}
                </div>
              </>
            )}
            <div>
              <strong className="text-slate-900">Monthly Deliverable Commitment:</strong>{' '}
              {clientData.monthlyDeliverableTarget} items
            </div>
            <div>
              <strong className="text-slate-900">Assigned Staff:</strong>{' '}
              {clientData.assignedStaff.map((s) => s.name).join(', ') || 'None'}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
