import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, downloadProtectedFile, uploadFile } from '../lib/api';
import { formatCurrency, formatDate, getMonthName, MONTHS } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select } from '../components/ui';
import { ClientRecord, InvoiceRecord } from '../types';

export function InvoicesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isClient = user?.role === 'CLIENT';
  const canEdit = user?.role === 'ADMIN' || user?.role === 'STAFF';
  const now = new Date();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    clientId: '',
    invoiceNumber: `INV-${now.getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`,
    billingMonth: now.getMonth() + 1,
    billingYear: now.getFullYear(),
    invoiceDate: now.toISOString().slice(0, 10),
    dueDate: new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10),
    amount: 25000,
    paymentStatus: 'PENDING' as 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID',
    pdfUrl: '',
    notes: '',
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    enabled: !isClient,
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  useEffect(() => {
    if (!isClient && !form.clientId && clients.length > 0) {
      setForm((prev) => ({ ...prev, clientId: clients[0]._id }));
    }
  }, [clients, isClient, form.clientId]);

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => (await api.get('/invoices')).data.invoices as InvoiceRecord[],
  });

  const createMutation = useMutation({
    mutationFn: () => api.post('/invoices', form),
    onSuccess: () => {
      toast.success('Invoice uploaded');
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      setModalOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to add invoice');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, paymentStatus }: { id: string; paymentStatus: string }) =>
      api.patch(`/invoices/${id}`, { paymentStatus }),
    onSuccess: () => {
      toast.success('Payment status updated');
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
    },
  });

  const handlePdfUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadFile(file, 'invoices');
      setForm((prev) => ({ ...prev, pdfUrl: url }));
      toast.success('Invoice PDF uploaded');
    } catch {
      toast.error('Failed to upload PDF');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-500">
            {isClient
              ? 'View your monthly billing records and download invoice PDFs.'
              : 'Manage client invoices, upload PDFs, and update payment statuses.'}
          </p>
        </div>
        {canEdit && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Invoice
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Invoice #</th>
                {!isClient && <th className="px-6 py-3">Client</th>}
                <th className="px-6 py-3">Billing Month</th>
                <th className="px-6 py-3">Invoice Date</th>
                <th className="px-6 py-3">Due Date</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-500">
                    No invoices recorded yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    {!isClient && (
                      <td className="px-6 py-4 text-slate-700">
                        {inv.clientId?.businessName}
                      </td>
                    )}
                    <td className="px-6 py-4 text-slate-600">
                      {getMonthName(inv.billingMonth)} {inv.billingYear}
                    </td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(inv.invoiceDate)}</td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(inv.dueDate)}</td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {formatCurrency(inv.amount)}
                    </td>
                    <td className="px-6 py-4">
                      {canEdit ? (
                        <Select
                          className="w-36 text-xs py-1"
                          value={inv.paymentStatus}
                          onChange={(e) =>
                            updateStatusMutation.mutate({
                              id: inv._id,
                              paymentStatus: e.target.value,
                            })
                          }
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="PAID">PAID</option>
                          <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                          <option value="OVERDUE">OVERDUE</option>
                        </Select>
                      ) : (
                        <Badge
                          variant={
                            inv.paymentStatus === 'PAID'
                              ? 'success'
                              : inv.paymentStatus === 'OVERDUE'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {inv.paymentStatus.replace(/_/g, ' ')}
                        </Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {inv.pdfUrl ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadProtectedFile(inv.pdfUrl!, `${inv.invoiceNumber}.pdf`)
                          }
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">No PDF</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Upload Invoice">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Client *</Label>
              <Select
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              >
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.businessName}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Invoice Number *</Label>
              <Input
                required
                value={form.invoiceNumber}
                onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
              />
            </div>
            <div>
              <Label>Billing Month *</Label>
              <Select
                value={form.billingMonth}
                onChange={(e) => setForm({ ...form, billingMonth: Number(e.target.value) })}
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Billing Year *</Label>
              <Select
                value={form.billingYear}
                onChange={(e) => setForm({ ...form, billingYear: Number(e.target.value) })}
              >
                {[2024, 2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Invoice Date *</Label>
              <Input
                type="date"
                required
                value={form.invoiceDate}
                onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
              />
            </div>
            <div>
              <Label>Due Date *</Label>
              <Input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
            <div>
              <Label>Amount (INR) *</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Payment Status</Label>
              <Select
                value={form.paymentStatus}
                onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as any })}
              >
                <option value="PENDING">PENDING</option>
                <option value="PAID">PAID</option>
                <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                <option value="OVERDUE">OVERDUE</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Upload Invoice PDF</Label>
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => handlePdfUpload(e.target.files?.[0])}
              className="text-xs text-slate-600"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Save Invoice'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
