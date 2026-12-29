import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CreditCard, Download, History, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, downloadProtectedFile, uploadFile } from '../lib/api';
import { calculateInvoiceTotals } from '../lib/calculations';
import { formatCurrency, formatDate, getMonthName, MONTHS } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select, Skeleton } from '../components/ui';
import { ClientRecord, InvoiceRecord } from '../types';

export function InvoicesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isClient = user?.role === 'CLIENT';
  const isAdmin = user?.role === 'ADMIN';
  const now = new Date();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<InvoiceRecord | null>(null);
  const [historyInvoice, setHistoryInvoice] = useState<InvoiceRecord | null>(null);

  const [form, setForm] = useState({
    clientId: '',
    invoiceNumber: `INV-${now.getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`,
    billingMonth: now.getMonth() + 1,
    billingYear: now.getFullYear(),
    invoiceDate: now.toISOString().slice(0, 10),
    dueDate: new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10),
    taxableAmount: 25000,
    gstRate: 18,
    paymentStatus: 'PENDING' as 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIALLY_PAID',
    pdfUrl: '',
    notes: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    paidAt: now.toISOString().slice(0, 10),
    method: 'BANK_TRANSFER' as 'BANK_TRANSFER' | 'UPI' | 'CARD' | 'CASH' | 'OTHER',
    reference: '',
    notes: '',
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    enabled: isAdmin,
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  useEffect(() => {
    if (isAdmin && !form.clientId && clients.length > 0) {
      setForm((prev) => ({ ...prev, clientId: clients[0]._id }));
    }
  }, [clients, isAdmin, form.clientId]);

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => (await api.get('/invoices')).data.invoices as InvoiceRecord[],
  });

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter && inv.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (inv.clientId?.businessName || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const totalsSummary = useMemo(() => {
    return filteredInvoices.reduce(
      (acc, inv) => {
        const total = inv.amount || 0;
        const paid = inv.paidAmount ?? (inv.paymentStatus === 'PAID' ? total : 0);
        const outstanding = inv.outstandingBalance ?? Math.max(0, total - paid);
        acc.total += total;
        acc.paid += paid;
        acc.outstanding += outstanding;
        return acc;
      },
      { total: 0, paid: 0, outstanding: 0 }
    );
  }, [filteredInvoices]);

  const previewTotals = useMemo(
    () =>
      calculateInvoiceTotals({
        taxableAmount: Number(form.taxableAmount || 0),
        gstRate: Number(form.gstRate || 0),
      }),
    [form.taxableAmount, form.gstRate]
  );

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/invoices', {
        ...form,
        amount: previewTotals.totalAmount,
      }),
    onSuccess: () => {
      toast.success('Invoice created');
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
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update status');
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: () =>
      api.post(`/invoices/${paymentModalInvoice!._id}/payments`, paymentForm),
    onSuccess: () => {
      toast.success('Payment recorded and balance updated');
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      setPaymentModalInvoice(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to record payment');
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
          <h1 className="text-2xl font-bold text-zinc-900">Invoices</h1>
          <p className="text-sm text-zinc-500">
            {isClient
              ? 'View your monthly billing records, balances, and download invoice PDFs.'
              : 'Manage client invoices, GST breakdowns, partial payments, and PDFs.'}
          </p>
        </div>
        {isAdmin && (
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Invoice
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs font-medium text-zinc-500">Total Billed</div>
          <div className="mt-1 text-xl font-bold text-zinc-900 tabular-nums">
            {formatCurrency(totalsSummary.total)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-zinc-500">Payments Received</div>
          <div className="mt-1 text-xl font-bold text-emerald-600 tabular-nums">
            {formatCurrency(totalsSummary.paid)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-zinc-500">Outstanding Balance</div>
          <div className="mt-1 text-xl font-bold text-rose-600 tabular-nums">
            {formatCurrency(totalsSummary.outstanding)}
          </div>
        </Card>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            className="pl-9"
            placeholder="Search by invoice number or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          className="w-full sm:w-48"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
          <option value="PAID">Paid</option>
          <option value="OVERDUE">Overdue</option>
        </Select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
              <tr>
                <th className="px-5 py-3">Invoice #</th>
                {!isClient && <th className="px-5 py-3">Client</th>}
                <th className="px-5 py-3">Period</th>
                <th className="px-5 py-3">Due Date</th>
                <th className="px-5 py-3">Total (incl. GST)</th>
                <th className="px-5 py-3">Paid</th>
                <th className="px-5 py-3">Outstanding</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8">
                    <div className="space-y-2">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-zinc-500">
                    No invoices match your filters.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const total = inv.amount || 0;
                  const paid = inv.paidAmount ?? (inv.paymentStatus === 'PAID' ? total : 0);
                  const outstanding = inv.outstandingBalance ?? Math.max(0, total - paid);

                  return (
                    <tr key={inv._id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="px-5 py-4 font-semibold text-zinc-900">
                        {inv.invoiceNumber}
                        <div className="text-[11px] font-normal text-zinc-400">
                          {formatDate(inv.invoiceDate)}
                        </div>
                      </td>
                      {!isClient && (
                        <td className="px-5 py-4 text-zinc-700">
                          {inv.clientId?.businessName}
                        </td>
                      )}
                      <td className="px-5 py-4 text-zinc-600">
                        {getMonthName(inv.billingMonth)} {inv.billingYear}
                      </td>
                      <td className="px-5 py-4 text-zinc-600">{formatDate(inv.dueDate)}</td>
                      <td className="px-5 py-4 font-semibold text-zinc-900 tabular-nums">
                        {formatCurrency(total)}
                        {inv.gstRate ? (
                          <div className="text-[11px] font-normal text-zinc-400">
                            incl. {inv.gstRate}% GST
                          </div>
                        ) : null}
                      </td>
                      <td className="px-5 py-4 font-medium text-emerald-700 tabular-nums">
                        {formatCurrency(paid)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-rose-600 tabular-nums">
                        {formatCurrency(outstanding)}
                      </td>
                      <td className="px-5 py-4">
                        {isAdmin ? (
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
                            <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                            <option value="PAID">PAID</option>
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
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isAdmin && outstanding > 0 && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setPaymentModalInvoice(inv);
                                setPaymentForm({
                                  amount: outstanding,
                                  paidAt: new Date().toISOString().slice(0, 10),
                                  method: 'BANK_TRANSFER',
                                  reference: '',
                                  notes: '',
                                });
                              }}
                            >
                              <CreditCard className="h-3.5 w-3.5" /> Pay
                            </Button>
                          )}
                          {(inv.payments?.length || 0) > 0 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setHistoryInvoice(inv)}
                              title="Payment history"
                            >
                              <History className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              downloadProtectedFile(
                                inv.pdfUrl || `/invoices/${inv._id}/pdf`,
                                `${inv.invoiceNumber}.pdf`
                              )
                            }
                          >
                            <Download className="h-3.5 w-3.5" /> PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Invoice Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Invoice">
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
              <Label>Taxable Amount (INR) *</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                required
                value={form.taxableAmount}
                onChange={(e) => setForm({ ...form, taxableAmount: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>GST Rate (%)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3.5 text-xs space-y-1">
            <div className="flex justify-between text-zinc-600">
              <span>Taxable Value</span>
              <span className="tabular-nums font-medium">{formatCurrency(previewTotals.taxableAmount)}</span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>GST ({previewTotals.gstRate}%)</span>
              <span className="tabular-nums font-medium">{formatCurrency(previewTotals.gstAmount)}</span>
            </div>
            <div className="flex justify-between text-zinc-900 font-bold pt-1 border-t border-zinc-200">
              <span>Invoice Total</span>
              <span className="tabular-nums">{formatCurrency(previewTotals.totalAmount)}</span>
            </div>
          </div>

          <div>
            <Label>Upload External Invoice PDF (Optional)</Label>
            <Input
              type="file"
              accept="application/pdf"
              onChange={(e) => handlePdfUpload(e.target.files?.[0])}
            />
            {form.pdfUrl && (
              <div className="mt-1 text-xs text-emerald-600 font-medium">PDF attached</div>
            )}
          </div>

          <div>
            <Label>Notes</Label>
            <Input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional payment instructions"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Save Invoice'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentModalInvoice)}
        onClose={() => setPaymentModalInvoice(null)}
        title={`Record Payment — ${paymentModalInvoice?.invoiceNumber || ''}`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            recordPaymentMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3 text-xs flex justify-between">
            <span className="text-zinc-600">Outstanding Balance</span>
            <span className="font-bold text-rose-600 tabular-nums">
              {formatCurrency(paymentModalInvoice?.outstandingBalance ?? paymentModalInvoice?.amount ?? 0)}
            </span>
          </div>
          <div>
            <Label>Payment Amount (INR) *</Label>
            <Input
              type="number"
              step="0.01"
              min={0.01}
              required
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Payment Date *</Label>
              <Input
                type="date"
                required
                value={paymentForm.paidAt}
                onChange={(e) => setPaymentForm({ ...paymentForm, paidAt: e.target.value })}
              />
            </div>
            <div>
              <Label>Method *</Label>
              <Select
                value={paymentForm.method}
                onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value as any })}
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="CASH">Cash</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Transaction Reference</Label>
            <Input
              value={paymentForm.reference}
              onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
              placeholder="UTR / Txn ID (prevents duplicate entry)"
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Input
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPaymentModalInvoice(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={recordPaymentMutation.isPending}>
              {recordPaymentMutation.isPending ? 'Recording...' : 'Record Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Payment History Modal */}
      <Modal
        open={Boolean(historyInvoice)}
        onClose={() => setHistoryInvoice(null)}
        title={`Payment History — ${historyInvoice?.invoiceNumber || ''}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          {(historyInvoice?.payments || []).map((p) => (
            <div
              key={p.paymentId}
              className="rounded-xl border border-zinc-200 p-3 flex items-center justify-between text-xs"
            >
              <div>
                <div className="font-semibold text-zinc-900">{p.method.replace(/_/g, ' ')}</div>
                <div className="text-zinc-500">
                  {formatDate(p.paidAt)}
                  {p.reference ? ` • Ref: ${p.reference}` : ''}
                </div>
                {p.notes && <div className="text-zinc-400 mt-0.5">{p.notes}</div>}
              </div>
              <div className="font-bold text-emerald-600 tabular-nums">
                {formatCurrency(p.amount)}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
