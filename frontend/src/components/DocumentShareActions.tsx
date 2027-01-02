import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Copy, Download, ExternalLink, Mail, MessageCircle, Send } from 'lucide-react';
import { api, downloadProtectedFile } from '../lib/api';
import { getMonthName } from '../lib/utils';
import { Button, Input, Label, Modal, Textarea } from './ui';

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

interface ShareClientMeta {
  businessName: string;
  contactPerson: string;
  clientCode: string;
  email: string;
  phone: string;
  whatsappNumber: string;
  invoiceNumber: string;
  emailConfigured: boolean;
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

  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waRecipient, setWaRecipient] = useState('');
  const [waCustomNote, setWaCustomNote] = useState('');
  const [waResult, setWaResult] = useState<{
    waUrl?: string;
    messageText?: string;
    secureDownloadUrl?: string;
    method?: string;
  } | null>(null);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailRecipient, setEmailRecipient] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [emailCustomNote, setEmailCustomNote] = useState('');
  const [emailError, setEmailError] = useState('');

  const { data: clientMeta } = useQuery({
    queryKey: ['sharing-client-meta', clientId, year, month],
    enabled: canShare && Boolean(clientId) && (waModalOpen || emailModalOpen),
    queryFn: async () =>
      (await api.get(`/sharing/client-meta/${clientId}/${year}/${month}`)).data
        .meta as ShareClientMeta,
  });

  useEffect(() => {
    if (clientMeta) {
      if (!waRecipient) setWaRecipient(clientMeta.whatsappNumber || clientMeta.phone || '');
      if (!emailRecipient) setEmailRecipient(clientMeta.email || '');
      if (!invoiceNumber && clientMeta.invoiceNumber) setInvoiceNumber(clientMeta.invoiceNumber);
    }
  }, [clientMeta]);

  const resetModalFields = (nextMeta?: ShareClientMeta) => {
    setWaRecipient(nextMeta?.whatsappNumber || nextMeta?.phone || '');
    setEmailRecipient(nextMeta?.email || '');
    setInvoiceNumber(nextMeta?.invoiceNumber || '');
  };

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

  const handleOpenWhatsAppModal = () => {
    setWaResult(null);
    setWaCustomNote('');
    resetModalFields(clientMeta);
    setWaModalOpen(true);
  };

  const handleWhatsAppSend = async (force = false) => {
    setBusy('wa');
    try {
      const res = await api.post('/sharing/whatsapp', {
        clientId,
        documentType,
        month,
        year,
        reportId,
        force,
        recipientOverride: waRecipient.trim() || undefined,
        customNote: waCustomNote.trim() || undefined,
      });
      queryClient.invalidateQueries({ queryKey: ['sharing-history'] });

      if (res.data.method === 'WHATSAPP_CLOUD_API') {
        toast.success(res.data.message || 'Sent via WhatsApp Business Cloud API');
        setWaModalOpen(false);
      } else if (res.data.waUrl) {
        setWaResult({
          method: res.data.method,
          waUrl: res.data.waUrl,
          messageText: res.data.messageText,
          secureDownloadUrl: res.data.secureDownloadUrl,
        });
        const opened = window.open(res.data.waUrl, '_blank', 'noopener,noreferrer');
        if (opened) {
          toast.success('WhatsApp opened with prefilled message & PDF link');
        } else {
          toast.info('Click "Open WhatsApp Chat" below to launch WhatsApp');
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'WhatsApp sharing failed');
    } finally {
      setBusy(null);
    }
  };

  const handleOpenEmailModal = () => {
    setEmailError('');
    setEmailCustomNote('');
    resetModalFields(clientMeta);
    setEmailModalOpen(true);
  };

  const handleEmailSend = async (force = false) => {
    setBusy('email');
    setEmailError('');
    try {
      const res = await api.post(
        '/sharing/email',
        {
          clientId,
          documentType,
          month,
          year,
          reportId,
          force,
          recipientOverride: emailRecipient.trim() || undefined,
          invoiceNumber: invoiceNumber.trim() || undefined,
          customNote: emailCustomNote.trim() || undefined,
        },
        { timeout: 30000 }
      );
      queryClient.invalidateQueries({ queryKey: ['sharing-history'] });
      toast.success(res.data.message || 'PDF emailed to client');
      setEmailModalOpen(false);
    } catch (err: any) {
      queryClient.invalidateQueries({ queryKey: ['sharing-history'] });
      const msg = err?.response?.data?.message || 'Failed to send email';
      setEmailError(msg);
      toast.error(msg);
    } finally {
      setBusy(null);
    }
  };

  const docLabel =
    documentType === 'CONTENT_CALENDAR' ? 'Monthly Content Calendar' : 'Monthly Performance Report';
  const monthLabel = `${getMonthName(month)} ${year}`;
  const greetingName = clientMeta?.contactPerson || clientMeta?.businessName || 'Valued Client';
  const mailtoSubject = encodeURIComponent(
    `${monthLabel} ${docLabel}${clientMeta?.businessName ? ` – ${clientMeta.businessName}` : ''}${
      invoiceNumber ? ` | Invoice ${invoiceNumber}` : ''
    }`
  );
  const mailtoBody = encodeURIComponent(
    [
      `Dear ${greetingName},`,
      '',
      'Warm greetings from Userox Innovations! We hope you are doing well.',
      '',
      `Please find your ${monthLabel} ${docLabel}${
        clientMeta?.businessName ? ` for ${clientMeta.businessName}` : ''
      }.`,
      invoiceNumber ? `Invoice Number: ${invoiceNumber}` : '',
      emailCustomNote.trim() ? `\n${emailCustomNote.trim()}` : '',
      '',
      `Kindly go through this email and the attached ${docLabel.toLowerCase()}.`,
      'If you have any questions, need any changes, or require support from our team, please reply to this email or reach out via your Userox flow portal.',
      '',
      'Warm regards,',
      'Team Userox Innovations',
    ]
      .filter(Boolean)
      .join('\n')
  );

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <>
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
              onClick={handleOpenWhatsAppModal}
              disabled={busy !== null || !clientId}
              className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {busy === 'wa' ? 'Preparing...' : 'WHATSAPP'}
            </Button>

            <Button
              size={compact ? 'sm' : 'md'}
              variant="secondary"
              onClick={handleOpenEmailModal}
              disabled={busy !== null || !clientId}
            >
              <Mail className="h-3.5 w-3.5" />
              {busy === 'email' ? 'Sending...' : 'EMAIL'}
            </Button>
          </>
        )}
      </div>

      {/* WhatsApp Share Modal */}
      <Modal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={`Share ${docLabel} via WhatsApp`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <Label>Client WhatsApp Number *</Label>
            <Input
              value={waRecipient}
              onChange={(e) => setWaRecipient(e.target.value)}
              placeholder="e.g. +91 9876543210"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              10-digit Indian numbers are automatically prefixed with 91.
            </p>
          </div>

          <div>
            <Label>Additional Note (Optional)</Label>
            <Textarea
              rows={2}
              value={waCustomNote}
              onChange={(e) => setWaCustomNote(e.target.value)}
              placeholder="e.g. Kindly review and share your feedback by Friday."
            />
          </div>

          {waResult?.waUrl && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-3">
              <div className="text-xs font-semibold text-emerald-900">
                WhatsApp message & secure PDF link ready!
              </div>
              <pre className="whitespace-pre-wrap text-[11px] text-emerald-900/90 bg-white/80 rounded-lg p-2.5 border border-emerald-100 max-h-40 overflow-y-auto">
                {waResult.messageText}
              </pre>
              <div className="flex flex-wrap gap-2">
                <a
                  href={waResult.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open WhatsApp Chat
                </a>
                {waResult.messageText && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => copyText(waResult.messageText!, 'WhatsApp message')}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Message
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setWaModalOpen(false)}>
              Close
            </Button>
            <Button
              type="button"
              onClick={() => handleWhatsAppSend(false)}
              disabled={busy === 'wa' || !waRecipient.trim()}
            >
              <Send className="h-3.5 w-3.5" />
              {busy === 'wa' ? 'Preparing...' : waResult ? 'Regenerate Link' : 'Share on WhatsApp'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Email Share Modal */}
      <Modal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        title={`Share ${docLabel} via Email`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Client Email *</Label>
              <Input
                type="email"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                placeholder="client@company.com"
              />
            </div>
            <div>
              <Label>Invoice Number</Label>
              <Input
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. INV-2027-001"
              />
            </div>
          </div>

          <div>
            <Label>Additional Note (Optional)</Label>
            <Textarea
              rows={2}
              value={emailCustomNote}
              onChange={(e) => setEmailCustomNote(e.target.value)}
              placeholder="Any extra note for the client..."
            />
          </div>

          {/* Template Preview */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Email Template Preview (PDF Attached Automatically)
            </div>
            <div className="text-xs text-zinc-700 space-y-1.5 bg-white rounded-lg p-3 border border-zinc-200/80">
              <p>
                Dear <strong>{greetingName}</strong>,
              </p>
              <p>Warm greetings from Userox Innovations! We hope you are doing well.</p>
              <p>
                Please find attached your{' '}
                <strong>
                  {monthLabel} {docLabel}
                </strong>
                {clientMeta?.businessName ? ` for ${clientMeta.businessName}` : ''}.
                {invoiceNumber && (
                  <>
                    {' '}
                    <span className="inline-block rounded bg-zinc-100 px-1.5 py-0.5 font-semibold text-zinc-900">
                      Invoice: {invoiceNumber}
                    </span>
                  </>
                )}
              </p>
              {emailCustomNote.trim() && (
                <p className="text-amber-800 bg-amber-50 px-2 py-1 rounded">
                  {emailCustomNote.trim()}
                </p>
              )}
              <p>
                <strong>Kindly go through this email and the attached {docLabel.toLowerCase()}</strong>{' '}
                at your convenience. If you have any questions, need any modifications, or require
                support from our team, please reply directly to this email or reach out via your
                Userox flow portal.
              </p>
              <p className="text-zinc-500 pt-1">
                Warm regards,
                <br />
                <strong>Team Userox Innovations</strong>
              </p>
            </div>
          </div>

          {clientMeta && !clientMeta.emailConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Server-side email (Resend / SMTP) is not configured yet in Admin Settings. You can
              configure it in Settings or use <strong>Open in Mail App</strong> below.
            </div>
          )}

          {emailError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2">
              <span>{emailError}</span>
              {emailError.toLowerCase().includes('already emailed') && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleEmailSend(true)}
                  disabled={busy === 'email'}
                >
                  Send Again Anyway
                </Button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <a
              href={`mailto:${encodeURIComponent(emailRecipient)}?subject=${mailtoSubject}&body=${mailtoBody}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Mail App (mailto)
            </a>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setEmailModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleEmailSend(false)}
                disabled={busy === 'email' || !emailRecipient.trim()}
              >
                <Mail className="h-3.5 w-3.5" />
                {busy === 'email' ? 'Sending...' : 'Send Email (with PDF)'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
