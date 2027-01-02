function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface DocumentShareEmailParams {
  contactPerson: string;
  businessName: string;
  clientCode: string;
  documentType: 'CONTENT_CALENDAR' | 'PERFORMANCE_REPORT';
  monthName: string;
  year: number;
  invoiceNumber?: string;
  customNote?: string;
}

export function buildDocumentShareEmailHtml(params: DocumentShareEmailParams): string {
  const isCalendar = params.documentType === 'CONTENT_CALENDAR';
  const docLabel = isCalendar ? 'Monthly Content Calendar' : 'Monthly Performance Report';
  const greetingName = escapeHtml(params.contactPerson || params.businessName || 'Valued Client');
  const businessName = escapeHtml(params.businessName);
  const periodLabel = `${escapeHtml(params.monthName)} ${params.year}`;
  const invoiceLine = params.invoiceNumber
    ? `<tr>
         <td style="padding: 6px 0; color: #64748b; font-size: 13px; width: 140px;">Invoice Number:</td>
         <td style="padding: 6px 0; color: #0f172a; font-size: 13px; font-weight: 700;">${escapeHtml(params.invoiceNumber)}</td>
       </tr>`
    : '';

  const customNoteHtml = params.customNote?.trim()
    ? `<div style="margin: 16px 0; padding: 12px 14px; background: #fffbeb; border-left: 3px solid #f59e0b; border-radius: 6px; font-size: 13px; color: #78350f;">
         ${escapeHtml(params.customNote.trim()).replace(/\n/g, '<br/>')}
       </div>`
    : '';

  return `
    <div style="font-family: Inter, Arial, sans-serif; color: #111827; max-width: 620px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; color: #ffffff; padding: 22px 26px; border-bottom: 4px solid #e11d48;">
        <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.02em;">USEROX flow</div>
        <div style="font-size: 11px; color: #94a3b8; letter-spacing: 0.08em; margin-top: 2px;">USEROX INNOVATIONS</div>
      </div>

      <div style="padding: 26px; line-height: 1.6; font-size: 14px; color: #1f2937;">
        <p style="margin: 0 0 14px 0;">Dear <strong>${greetingName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Warm greetings from <strong>Userox Innovations</strong>! We hope you are doing well.</p>

        <p style="margin: 0 0 16px 0;">
          Please find attached your <strong>${periodLabel} ${docLabel}</strong> for <strong>${businessName}</strong>.
        </p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; margin: 18px 0;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 13px; width: 140px;">Client:</td>
              <td style="padding: 6px 0; color: #0f172a; font-size: 13px; font-weight: 600;">${businessName} (${escapeHtml(params.clientCode)})</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-size: 13px;">Document:</td>
              <td style="padding: 6px 0; color: #0f172a; font-size: 13px; font-weight: 600;">${docLabel} — ${periodLabel}</td>
            </tr>
            ${invoiceLine}
          </table>
        </div>

        ${customNoteHtml}

        <p style="margin: 0 0 14px 0;">
          <strong>Kindly go through this email and the attached ${docLabel.toLowerCase()}</strong> at your convenience${
            isCalendar
              ? ' to review the scheduled content, captions, and special days for the month.'
              : ' to review your monthly performance metrics, insights, and recommendations.'
          }
        </p>

        <p style="margin: 0 0 18px 0;">
          If you have any questions, need any modifications, or require any support from our team, please reply directly to this email or reach out through your Userox flow portal. We are always happy to assist you!
        </p>

        <p style="margin: 22px 0 0 0; color: #0f172a;">
          Warm regards,<br/>
          <strong>Team Userox Innovations</strong><br/>
          <span style="font-size: 12px; color: #64748b;">Userox flow • Organise. Track. Report. Grow.</span>
        </p>
      </div>
    </div>
  `;
}

export function buildDocumentShareEmailText(params: DocumentShareEmailParams & { downloadUrl?: string }): string {
  const isCalendar = params.documentType === 'CONTENT_CALENDAR';
  const docLabel = isCalendar ? 'Monthly Content Calendar' : 'Monthly Performance Report';
  const greetingName = params.contactPerson || params.businessName || 'Valued Client';
  const lines = [
    `Dear ${greetingName},`,
    '',
    'Warm greetings from Userox Innovations! We hope you are doing well.',
    '',
    `Please find your ${params.monthName} ${params.year} ${docLabel} for ${params.businessName}.`,
  ];

  if (params.invoiceNumber) {
    lines.push(`Invoice Number: ${params.invoiceNumber}`);
  }
  if (params.downloadUrl) {
    lines.push(`Secure PDF Download Link: ${params.downloadUrl}`);
  }
  if (params.customNote?.trim()) {
    lines.push('', params.customNote.trim());
  }

  lines.push(
    '',
    `Kindly go through this email and the attached ${docLabel.toLowerCase()}.`,
    'If you have any questions, need any changes, or require any support from our team, please reply to this email or reach out via your Userox flow portal.',
    '',
    'Warm regards,',
    'Team Userox Innovations'
  );
  return lines.join('\n');
}

export interface BroadcastEmailParams {
  contactPerson: string;
  businessName: string;
  subject: string;
  message: string;
}

export function buildBroadcastEmailHtml(params: BroadcastEmailParams): string {
  const greetingName = escapeHtml(params.contactPerson || params.businessName || 'Valued Client');
  const businessName = escapeHtml(params.businessName);
  const formattedMessage = escapeHtml(params.message.trim()).replace(/\n/g, '<br/>');

  return `
    <div style="font-family: Inter, Arial, sans-serif; color: #111827; max-width: 620px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; color: #ffffff; padding: 22px 26px; border-bottom: 4px solid #e11d48;">
        <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.02em;">USEROX flow</div>
        <div style="font-size: 11px; color: #94a3b8; letter-spacing: 0.08em; margin-top: 2px;">CLIENT UPDATE • USEROX INNOVATIONS</div>
      </div>

      <div style="padding: 26px; line-height: 1.65; font-size: 14px; color: #1f2937;">
        <p style="margin: 0 0 14px 0;">Dear <strong>${greetingName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Warm greetings from <strong>Userox Innovations</strong>! Here is an important update for <strong>${businessName}</strong>:</p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px 18px; margin: 16px 0; color: #0f172a;">
          ${formattedMessage}
        </div>

        <p style="margin: 0 0 16px 0;">
          Kindly go through this update and let us know if you have any questions or require any support from our team. Simply reply to this email or raise a ticket in your Userox flow portal.
        </p>

        <p style="margin: 22px 0 0 0; color: #0f172a;">
          Warm regards,<br/>
          <strong>Team Userox Innovations</strong><br/>
          <span style="font-size: 12px; color: #64748b;">Userox flow • Organise. Track. Report. Grow.</span>
        </p>
      </div>
    </div>
  `;
}
