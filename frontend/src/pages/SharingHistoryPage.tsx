import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatDate, getMonthName } from '../lib/utils';
import { Badge, Card, Select } from '../components/ui';
import { ClientRecord } from '../types';

export function SharingHistoryPage() {
  const [clientId, setClientId] = useState('');
  const [documentType, setDocumentType] = useState('');
  const [sharingMethod, setSharingMethod] = useState('');

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['sharing-history', clientId, documentType, sharingMethod],
    queryFn: async () =>
      (
        await api.get('/sharing/history', {
          params: {
            clientId: clientId || undefined,
            documentType: documentType || undefined,
            sharingMethod: sharingMethod || undefined,
          },
        })
      ).data.logs,
  });

  const statusVariant = (status: string) => {
    if (status === 'DELIVERED' || status === 'READ' || status === 'SENT') return 'success';
    if (status === 'FAILED') return 'danger';
    return 'info';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Document Sharing History</h1>
          <p className="text-sm text-zinc-500">
            Audit log of Content Calendars and Performance Reports shared via WhatsApp and Email.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select className="w-full sm:w-44" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">All Clients</option>
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Select
            className="w-full sm:w-44"
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
          >
            <option value="">All Documents</option>
            <option value="CONTENT_CALENDAR">Content Calendar</option>
            <option value="PERFORMANCE_REPORT">Performance Report</option>
          </Select>
          <Select
            className="w-full sm:w-44"
            value={sharingMethod}
            onChange={(e) => setSharingMethod(e.target.value)}
          >
            <option value="">All Methods</option>
            <option value="EMAIL">Email</option>
            <option value="WHATSAPP_CLICK_TO_CHAT">WhatsApp Click-to-Chat</option>
            <option value="WHATSAPP_CLOUD_API">WhatsApp Cloud API</option>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-3">Client</th>
                <th className="px-6 py-3">Document</th>
                <th className="px-6 py-3">Month</th>
                <th className="px-6 py-3">Recipient</th>
                <th className="px-6 py-3">Method</th>
                <th className="px-6 py-3">Sent By</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-zinc-500">
                    Loading sharing history...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-zinc-500">
                    No document sharing records yet.
                  </td>
                </tr>
              ) : (
                logs.map((log: any) => (
                  <tr key={log._id} className="hover:bg-zinc-50">
                    <td className="px-6 py-4 font-semibold text-zinc-900">
                      {log.clientId?.businessName || 'Client'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-zinc-900">{log.documentName}</div>
                      <div className="text-[11px] text-zinc-400">
                        {log.documentType.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-zinc-600">
                      {getMonthName(log.reportingMonth)} {log.reportingYear}
                    </td>
                    <td className="px-6 py-4 text-xs text-zinc-600">{log.recipient}</td>
                    <td className="px-6 py-4 text-xs text-zinc-700">
                      {log.sharingMethod.replace(/_/g, ' ')}
                    </td>
                    <td className="px-6 py-4 text-xs text-zinc-600">{log.sentBy?.name || '—'}</td>
                    <td className="px-6 py-4 text-xs text-zinc-500">{formatDate(log.createdAt)}</td>
                    <td className="px-6 py-4">
                      <Badge variant={statusVariant(log.deliveryStatus)}>
                        {log.deliveryStatus}
                      </Badge>
                      {log.errorDetails && (
                        <div className="text-[11px] text-rose-600 mt-1 max-w-xs truncate" title={log.errorDetails}>
                          {log.errorDetails}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
