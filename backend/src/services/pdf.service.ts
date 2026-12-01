import PDFDocument from 'pdfkit';
import { IClient } from '../models/Client';
import { IContentItem } from '../models/ContentItem';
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
  doc.rect(0, 0, doc.page.width, 86).fill('#0F172A');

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
  const bottom = doc.page.height - 34;
  doc
    .fontSize(8)
    .fillColor('#64748B')
    .text(
      'Confidential — Prepared by Userox Innovations via Userox flow',
      40,
      bottom,
      { align: 'center', width: doc.page.width - 80 }
    );
}

export async function generateCalendarPdf(params: {
  client: IClient;
  month: number;
  year: number;
  items: IContentItem[];
  specialDays: ISpecialDay[];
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

    doc
      .roundedRect(40, doc.y, doc.page.width - 80, 54, 6)
      .fillAndStroke('#F8FAFC', '#E2E8F0');

    const boxY = doc.y + 12;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10);
    doc.text(`Client: ${client.businessName} (${client.clientCode})`, 54, boxY);
    doc.font('Helvetica').fontSize(9).fillColor('#475569');
    doc.text(
      `Package: ${client.monthlyPackageName}   |   Target: ${target}   |   Planned: ${items.length}   |   Posted: ${postedCount}   |   Pending: ${pendingCount}`,
      54,
      boxY + 18
    );

    doc.y = boxY + 52;

    // Special days section
    if (specialDays.length > 0) {
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Special Days & Key Dates', 40);
      doc.moveDown(0.3);
      for (const sd of specialDays) {
        const dStr = new Date(sd.date).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#3B82F6')
          .text(`• ${dStr} — ${sd.title} (${sd.category})`, 48);
        if (sd.description) {
          doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(`  ${sd.description}`, 54);
        }
      }
      doc.moveDown(0.8);
    }

    // Content entries
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text('Scheduled Content Entries', 40);
    doc.moveDown(0.4);

    if (items.length === 0) {
      doc.font('Helvetica').fontSize(10).fillColor('#64748B').text('No content entries scheduled for this month.', 40);
    } else {
      const sorted = [...items].sort(
        (a, b) => new Date(a.publishingDate).getTime() - new Date(b.publishingDate).getTime()
      );

      for (const item of sorted) {
        if (doc.y > doc.page.height - 130) {
          drawFooter(doc);
          doc.addPage();
          drawHeader(doc, 'MONTHLY CONTENT CALENDAR', `${client.businessName} • ${monthLabel}`);
        }

        const startY = doc.y;
        const dateStr = new Date(item.publishingDate).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });

        doc
          .roundedRect(40, startY, doc.page.width - 80, 68, 5)
          .fillAndStroke('#FFFFFF', '#E2E8F0');

        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(`${dateStr}${item.publishingTime ? ` • ${item.publishingTime}` : ''}  —  ${item.title}`, 52, startY + 10, {
            width: doc.page.width - 190,
          });

        const statusColor = item.publishingStatus === 'POSTED' ? '#16A34A' : '#D97706';
        doc
          .fillColor(statusColor)
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text(`${item.contentType} | ${item.publishingStatus.replace('_', ' ')}`, doc.page.width - 170, startY + 11, {
            width: 118,
            align: 'right',
          });

        doc.fillColor('#475569').font('Helvetica').fontSize(8.5);
        if (item.description) {
          doc.text(`Brief: ${item.description.slice(0, 140)}`, 52, startY + 28, {
            width: doc.page.width - 104,
          });
        }
        if (item.caption) {
          doc.text(`Caption: ${item.caption.slice(0, 140)}`, 52, startY + 44, {
            width: doc.page.width - 104,
          });
        }

        doc.y = startY + 76;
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
      .fillColor('#3B82F6')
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
