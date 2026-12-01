import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, Mail, MessageCircle } from 'lucide-react';
import { api, downloadProtectedFile } from '../lib/api';
import { Button } from './ui';

interface DocumentShareActionsProps {
  clientId: string;
  documentType: 'CONTENT_CALENDAR' | 'PERFORMANCE_REPORT';
  month: number;
  year: number;
  reportId?: string;
  downloadPath: string;
  downloadFilename: string;
  canShare: boolean;
  compact?: boolean;
}

export function DocumentShareActions({
  clientId,
  documentType,
  month,
  year,
  reportId,
  downloadPath,
  downloadFilename,
  canShare,
  compact = false,
}: DocumentShareActionsProps) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<'pdf' | 'wa' | 'email' | null>(null);

  const handleDownload = async () => {
    setBusy('pdf');
    try {
      await downloadProtectedFile(downloadPath, downloadFilename);
      toast.success('PDF downloaded');
    } catch {
      toast.error('Failed to download PDF');
    } finally {
      setBusy(null);
    }
  };

  const handleWhatsApp = async () => {
    setBusy('wa');
    try {
      const res = await api.post('/sharing/whatsapp', {
        clientId,
        documentType,
        month,
        year,
        reportId,
      });
      queryClient.invalidateQueries({ queryKey: ['sharing-history'] });

      if (res.data.method === 'WHATSAPP_CLOUD_API') {
        toast.success(res.data.message || 'Sent via WhatsApp Business Cloud API');
      } else if (res.data.waUrl) {
        window.open(res.data.waUrl, '_blank', 'noopener,noreferrer');
        toast.success('WhatsApp opened with prefilled message & secure PDF download link');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'WhatsApp sharing failed');
    } finally {
      setBusy(null);
    }
  };

  const handleEmail = async () => {
    setBusy('email');
    try {
      const res = await api.post('/sharing/email', {
        clientId,
        documentType,
        month,
        year,
        reportId,
      });
      queryClient.invalidateQueries({ queryKey: ['sharing-history'] });
      toast.success(res.data.message || 'PDF emailed to client');
    } catch (err: any) {
      queryClient.invalidateQueries({ queryKey: ['sharing-history'] });
      toast.error(err?.response?.data?.message || 'Failed to send email');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <Button
        size={compact ? 'sm' : 'md'}
        variant="outline"
        onClick={handleDownload}
        disabled={busy !== null || !clientId}
      >
        <Download className="h-3.5 w-3.5" />
        {busy === 'pdf' ? 'Downloading...' : 'DOWNLOAD PDF'}
      </Button>

      {canShare && (
        <>
          <Button
            size={compact ? 'sm' : 'md'}
            variant="outline"
            onClick={handleWhatsApp}
            disabled={busy !== null || !clientId}
            className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {busy === 'wa' ? 'Preparing...' : 'WHATSAPP'}
          </Button>

          <Button
            size={compact ? 'sm' : 'md'}
            variant="secondary"
            onClick={handleEmail}
            disabled={busy !== null || !clientId}
          >
            <Mail className="h-3.5 w-3.5" />
            {busy === 'email' ? 'Sending...' : 'EMAIL'}
          </Button>
        </>
      )}
    </div>
  );
}
