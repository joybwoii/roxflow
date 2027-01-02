import PDFDocument from 'pdfkit';
import { IClient } from '../models/Client';
import { IContentItem } from '../models/ContentItem';
import { IInvoice } from '../models/Invoice';
import { IPerformanceReport } from '../models/PerformanceReport';
import { ISpecialDay } from '../models/SpecialDay';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function drawHeader(doc: PDFKit.PDFDocument, title: string, subtitle: string): void {
  doc.rect(0, 0, doc.page.width, 86).fill('#111111');
  doc.rect(0, 82, doc.page.width, 4).fill('#E11D48');

  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(20)
    .text('USEROX flow', 40, 22);

  doc
    .fillColor('#94A3B8')
    .font('Helvetica')
    .fontSize(9)
    .text('BY USEROX INNOVATIONS  •  ORGANISE. TRACK. REPORT. GROW.', 40, 46);

  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(13)
    .text(title, 40, 22, { align: 'right', width: doc.page.width - 80 });

  doc
    .fillColor('#CBD5E1')
    .font('Helvetica')
    .fontSize(10)
    .text(subtitle, 40, 42, { align: 'right', width: doc.page.width - 80 });

  doc.fillColor('#0F172A');
  doc.y = 104;
}

function drawFooter(doc: PDFKit.PDFDocument): void {
  const savedBottomMargin = doc.page.margins.bottom;
  const savedY = doc.y;
  doc.page.margins.bottom = 0;
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#64748B')
    .text(
      'Confidential — Prepared by Userox Innovations via Userox flow',
      40,
      doc.page.height - 28,
      { align: 'center', width: doc.page.width - 80, lineBreak: false }
    );
  doc.page.margins.bottom = savedBottomMargin;
  doc.y = savedY;
}

function normalizePdfText(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export type CalendarSpecialDayInput = {
  title: string;
  date: Date | string;
  category: string;
  description?: string;
  region?: string;
};

export async function generateCalendarPdf(params: {
  client: IClient;
  month: number;
  year: number;
  items: IContentItem[];
  specialDays: Array<ISpecialDay | CalendarSpecialDayInput>;
  totalDeliverables?: number;
}): Promise<Buffer> {
  const { client, month, year, items, specialDays, totalDeliverables } = params;
  const monthLabel = `${MONTH_NAMES[month - 1] || month} ${year}`;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawHeader(doc, 'MONTHLY CONTENT CALENDAR', `${client.businessName} • ${monthLabel}`);

    // Client summary bar
    const postedCount = items.filter((i) => i.publishingStatus === 'POSTED').length;
    const target = totalDeliverables ?? client.monthlyDeliverableTarget;
    const pendingCount = Math.max(0, target - postedCount);

    const summaryTextWidth = doc.page.width - 108;
    const clientLine = `Client: ${client.businessName} (${client.clientCode})`;
    const packageLine = `Package: ${client.monthlyPackageName}   |   Target: ${target}   |   Planned: ${items.length}   |   Posted: ${postedCount}   |   Pending: ${pendingCount}`;
    doc.font('Helvetica-Bold').fontSize(10);
    const clientLineH = doc.heightOfString(clientLine, { width: summaryTextWidth });
    doc.font('Helvetica').fontSize(9);
    const packageLineH = doc.heightOfString(packageLine, { width: summaryTextWidth });
    const summaryBoxHeight = 12 + clientLineH + 6 + packageLineH + 12;

    const summaryStartY = doc.y;
    doc
      .roundedRect(40, summaryStartY, doc.page.width - 80, summaryBoxHeight, 6)
      .fillAndStroke('#F8FAFC', '#E2E8F0');

    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10);
    doc.text(clientLine, 54, summaryStartY + 12, { width: summaryTextWidth });
    doc.font('Helvetica').fontSize(9).fillColor('#475569');
    doc.text(packageLine, 54, summaryStartY + 12 + clientLineH + 6, { width: summaryTextWidth });

    doc.y = summaryStartY + summaryBoxHeight + 16;

    // Special days section
    if (specialDays.length > 0) {
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Special Days & Key Dates', 40);
      doc.moveDown(0.3);
      for (const sd of specialDays) {
        if (doc.y > doc.page.height - 90) {
          drawFooter(doc);
          doc.addPage();
          drawHeader(doc, 'MONTHLY CONTENT CALENDAR', `${client.businessName} • ${monthLabel}`);
        }
        const dStr = new Date(sd.date).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        const regionTag = 'region' in sd && sd.region ? `${String(sd.region).replace('_', ' ')} • ` : '';
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#E11D48')
          .text(`• ${dStr} — ${sd.title} (${regionTag}${sd.category})`, 48, undefined, { width: doc.page.width - 96 });
        if (sd.description) {
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor('#475569')
            .text(`  ${sd.description}`, 54, undefined, { width: doc.page.width - 102 });
        }
      }
      doc.moveDown(0.8);
    }

    // Content entries
    if (doc.y > doc.page.height - 120) {
      drawFooter(doc);
      doc.addPage();
      drawHeader(doc, 'MONTHLY CONTENT CALENDAR', `${client.businessName} • ${monthLabel}`);
    }
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Scheduled Content Entries', 40);
    doc.moveDown(0.4);

    if (items.length === 0) {
      doc.font('Helvetica').fontSize(10).fillColor('#64748B').text('No content entries scheduled for this month.', 40);
    } else {
      const sorted = [...items].sort(
        (a, b) => new Date(a.publishingDate).getTime() - new Date(b.publishingDate).getTime()
      );

      const cardWidth = doc.page.width - 80;
      const padX = 12;
      const padTop = 10;
      const padBottom = 10;
      const innerWidth = cardWidth - padX * 2;
      const badgeWidth = 130;
      const titleWidth = innerWidth - badgeWidth - 10;

      for (const item of sorted) {
        const dateStr = new Date(item.publishingDate).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });

        const titleText = `${dateStr}${item.publishingTime ? ` • ${item.publishingTime}` : ''}  —  ${item.title}`;
        const badgeText = `${item.contentType} | ${item.publishingStatus.replace('_', ' ')}`;
        const cleanedDescription = item.description ? normalizePdfText(item.description) : '';
        const cleanedCaption = item.caption ? normalizePdfText(item.caption) : '';
        const briefText = cleanedDescription ? `Brief: ${cleanedDescription}` : '';
        const captionText = cleanedCaption ? `Caption: ${cleanedCaption}` : '';

        doc.font('Helvetica-Bold').fontSize(10);
        const titleHeight = doc.heightOfString(titleText, { width: titleWidth });
        doc.font('Helvetica-Bold').fontSize(8.5);
        const badgeHeight = doc.heightOfString(badgeText, { width: badgeWidth });
        const headerRowHeight = Math.max(titleHeight, badgeHeight);

        doc.font('Helvetica').fontSize(8.5);
        const briefHeight = briefText ? doc.heightOfString(briefText, { width: innerWidth, lineGap: 2 }) : 0;
        const captionHeight = captionText ? doc.heightOfString(captionText, { width: innerWidth, lineGap: 2 }) : 0;

        let contentHeight = headerRowHeight;
        if (briefText) contentHeight += 6 + briefHeight;
        if (captionText) contentHeight += (briefText ? 4 : 6) + captionHeight;
        const cardHeight = Math.max(44, padTop + contentHeight + padBottom);

        if (doc.y > 110 && doc.y + cardHeight > doc.page.height - 48) {
          drawFooter(doc);
          doc.addPage();
          drawHeader(doc, 'MONTHLY CONTENT CALENDAR', `${client.businessName} • ${monthLabel}`);
        }

        const startY = doc.y;

        doc
          .roundedRect(40, startY, cardWidth, cardHeight, 5)
          .fillAndStroke('#FFFFFF', '#E2E8F0');

        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(titleText, 40 + padX, startY + padTop, {
            width: titleWidth,
          });

        const statusColor = item.publishingStatus === 'POSTED' ? '#16A34A' : '#D97706';
        doc
          .fillColor(statusColor)
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text(badgeText, doc.page.width - 40 - padX - badgeWidth, startY + padTop + 1, {
            width: badgeWidth,
            align: 'right',
          });

        let curY = startY + padTop + headerRowHeight;
        doc.fillColor('#475569').font('Helvetica').fontSize(8.5);
        if (briefText) {
          curY += 6;
          doc.text(briefText, 40 + padX, curY, {
            width: innerWidth,
            lineGap: 2,
          });
          curY += briefHeight;
        }
        if (captionText) {
          curY += briefText ? 4 : 6;
          doc.text(captionText, 40 + padX, curY, {
            width: innerWidth,
            lineGap: 2,
          });
        }

        doc.y = startY + cardHeight + 8;
      }
    }

    drawFooter(doc);
    doc.end();
  });
}

export async function generatePerformanceReportPdf(params: {
  client: IClient;
  report: IPerformanceReport;
}): Promise<Buffer> {
  const { client, report } = params;
  const monthLabel = `${MONTH_NAMES[report.month - 1] || report.month} ${report.year}`;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawHeader(doc, 'MONTHLY PERFORMANCE REPORT', `${client.businessName} • ${monthLabel}`);

    // Data source badge
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#E11D48')
      .text(
        `Client Code: ${client.clientCode}   |   Package: ${client.monthlyPackageName}   |   Data Source: ${
          report.dataSource === 'MANUAL' ? 'Manually Verified Agency Metrics' : 'Imported Analytics'
        }`,
        40,
        doc.y
      );
    doc.moveDown(0.8);

    // KPI Grid
    const ap = report.accountPerformance;
    const eng = report.engagement;
    const kpis = [
      { label: 'Total Views', value: ap.totalViews.toLocaleString() },
      { label: 'Total Reach', value: ap.totalReach.toLocaleString() },
      { label: 'Interactions', value: ap.totalInteractions.toLocaleString() },
      { label: 'Total Followers', value: ap.totalFollowers.toLocaleString() },
      { label: 'Followers Gained', value: `+${ap.followersGained.toLocaleString()}` },
      { label: 'Followers Lost', value: `-${ap.followersLost.toLocaleString()}` },
      { label: 'Profile Visits', value: ap.profileVisits.toLocaleString() },
      { label: 'Website Link Taps', value: ap.websiteLinkTaps.toLocaleString() },
    ];

    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Account Performance Overview', 40);
    doc.moveDown(0.4);

    const colWidth = (doc.page.width - 80 - 24) / 4;
    let gridY = doc.y;
    kpis.forEach((kpi, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const x = 40 + col * (colWidth + 8);
      const y = gridY + row * 56;

      doc.roundedRect(x, y, colWidth, 48, 5).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(kpi.label, x + 10, y + 9, { width: colWidth - 20 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(13).text(kpi.value, x + 10, y + 23, { width: colWidth - 20 });
    });

    doc.y = gridY + 124;

    // Engagement section
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Engagement Breakdown', 40);
    doc.moveDown(0.3);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#334155')
      .text(
        `Likes: ${eng.likes.toLocaleString()}   |   Comments: ${eng.comments.toLocaleString()}   |   Shares: ${eng.shares.toLocaleString()}   |   Saves: ${eng.saves.toLocaleString()}${
          eng.engagementRate !== undefined ? `   |   Engagement Rate: ${eng.engagementRate}%` : ''
        }`,
        40
      );
    doc.moveDown(0.8);

    // Content Performance
    const cp = report.contentPerformance;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Content Performance Summary', 40);
    doc.moveDown(0.3);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#334155')
      .text(
        `Reels: ${cp.totalReels}   |   Carousel Posts: ${cp.totalCarouselPosts}   |   Static Posts: ${cp.totalStaticPosts}`,
        40
      );
    if (cp.topPerformingContent) {
      doc.text(`Top Performing Content: ${cp.topPerformingContent}`, 40);
    }
    if (cp.bestPerformingReel) {
      doc.text(`Best Performing Reel: ${cp.bestPerformingReel}`, 40);
    }
    if (cp.bestPerformingPost) {
      doc.text(`Best Performing Post: ${cp.bestPerformingPost}`, 40);
    }
    doc.moveDown(0.8);

    // Observations & Recommendations
    const obs = report.observations;
    const obsSections = [
      { title: 'What Performed Well', text: obs.whatPerformedWell },
      { title: 'What Needs Improvement', text: obs.whatNeedsImprovement },
      { title: 'Audience Observations', text: obs.audienceObservations },
      { title: 'Content Insights', text: obs.contentInsights },
      { title: 'Recommendations for Next Month', text: obs.recommendations },
    ];

    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Insights & Strategic Recommendations', 40);
    doc.moveDown(0.4);

    for (const sec of obsSections) {
      if (!sec.text) continue;
      if (doc.y > doc.page.height - 90) {
        drawFooter(doc);
        doc.addPage();
        drawHeader(doc, 'MONTHLY PERFORMANCE REPORT', `${client.businessName} • ${monthLabel}`);
      }
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10).text(sec.title, 40);
      doc.fillColor('#334155').font('Helvetica').fontSize(9.5).text(sec.text, 40, undefined, {
        width: doc.page.width - 80,
      });
      doc.moveDown(0.5);
    }

    drawFooter(doc);
    doc.end();
  });
}

export async function generateInvoicePdf(params: {
  client: IClient;
  invoice: IInvoice;
}): Promise<Buffer> {
  const { client, invoice } = params;
  const monthLabel = `${MONTH_NAMES[invoice.billingMonth - 1] || invoice.billingMonth} ${invoice.billingYear}`;
  const fmt = (val: number) => `INR ${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawHeader(doc, 'TAX INVOICE & STATEMENT', `${invoice.invoiceNumber} • ${monthLabel}`);

    doc.fillColor('#111111').font('Helvetica-Bold').fontSize(11).text('Billed To:', 40);
    doc.font('Helvetica').fontSize(10).fillColor('#334155');
    doc.text(`${client.businessName} (${client.clientCode})`, 40);
    doc.text(`Attn: ${client.contactPerson}  |  ${client.email}`, 40);
    doc.moveDown(0.8);

    const invDate = new Date(invoice.invoiceDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const dueDate = new Date(invoice.dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    doc.roundedRect(40, doc.y, doc.page.width - 80, 56, 6).fillAndStroke('#F9F9FB', '#E4E4E7');
    const infoY = doc.y + 12;
    doc.fillColor('#111111').font('Helvetica-Bold').fontSize(9.5);
    doc.text(`Invoice Date: ${invDate}   |   Due Date: ${dueDate}   |   Status: ${invoice.paymentStatus.replace(/_/g, ' ')}`, 54, infoY);
    doc.font('Helvetica').fontSize(9).fillColor('#52525B');
    doc.text(`Billing Period: ${monthLabel}   |   Package: ${client.monthlyPackageName}`, 54, infoY + 18);
    doc.y = infoY + 54;

    // Financial Breakdown
    doc.fillColor('#111111').font('Helvetica-Bold').fontSize(11.5).text('Financial Summary', 40);
    doc.moveDown(0.4);

    const taxable = invoice.taxableAmount || invoice.amount;
    const gstRate = invoice.gstRate || 0;
    const gstAmt = invoice.gstAmount || 0;
    const total = invoice.amount || 0;
    const paid = invoice.paidAmount || 0;
    const outstanding = invoice.outstandingBalance ?? Math.max(0, total - paid);

    const rows = [
      { label: 'Taxable Value', value: fmt(taxable) },
      { label: `GST (${gstRate}%)`, value: fmt(gstAmt) },
      { label: 'Invoice Total', value: fmt(total), bold: true },
      { label: 'Payments Received', value: fmt(paid) },
      { label: 'Outstanding Balance', value: fmt(outstanding), bold: true, accent: outstanding > 0 },
    ];

    for (const r of rows) {
      const y = doc.y;
      doc.font(r.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(r.accent ? '#E11D48' : '#111111');
      doc.text(r.label, 48, y);
      doc.text(r.value, 40, y, { align: 'right', width: doc.page.width - 88 });
      doc.moveDown(0.5);
    }

    if (invoice.payments && invoice.payments.length > 0) {
      doc.moveDown(0.6);
      doc.fillColor('#111111').font('Helvetica-Bold').fontSize(11.5).text('Payment History', 40);
      doc.moveDown(0.3);
      for (const p of invoice.payments) {
        const pDate = new Date(p.paidAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        doc.font('Helvetica').fontSize(9).fillColor('#3F3F46');
        doc.text(
          `• ${pDate}  —  ${fmt(p.amount)} via ${p.method.replace(/_/g, ' ')}${p.reference ? ` (Ref: ${p.reference})` : ''}`,
          48
        );
      }
    }

    if (invoice.notes) {
      doc.moveDown(0.8);
      doc.fillColor('#111111').font('Helvetica-Bold').fontSize(10).text('Notes', 40);
      doc.font('Helvetica').fontSize(9).fillColor('#52525B').text(invoice.notes, 40, undefined, { width: doc.page.width - 80 });
    }

    drawFooter(doc);
    doc.end();
  });
}
