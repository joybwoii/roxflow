import { describe, expect, it } from 'vitest';
import { getRegionalSpecialDaysForMonth } from '../utils/regionalSpecialDays';
import {
  buildBroadcastEmailHtml,
  buildDocumentShareEmailHtml,
  buildDocumentShareEmailText,
} from '../utils/emailTemplates';

describe('Regional Special Days (Kerala, Karnataka, Tamil Nadu, India)', () => {
  it('returns Kerala, Karnataka, Tamil Nadu, and India special days for January 2027', () => {
    const days = getRegionalSpecialDaysForMonth(2027, 1);
    const titles = days.map((d) => d.title);
    expect(titles).toContain('Mannam Jayanthi');
    expect(titles).toContain('Makara Sankranti (Suggi)');
    expect(titles).toContain('Thai Pongal');
    expect(titles).toContain('Thaipusam');
    expect(titles).toContain('Republic Day');
  });

  it('filters special days by region', () => {
    const keralaAugust2026 = getRegionalSpecialDaysForMonth(2026, 8, ['KERALA']);
    expect(keralaAugust2026.every((d) => d.region === 'KERALA')).toBe(true);
    expect(keralaAugust2026.some((d) => d.title.includes('Thiruvonam'))).toBe(true);

    const karnatakaApril2027 = getRegionalSpecialDaysForMonth(2027, 4, ['KARNATAKA']);
    expect(karnatakaApril2027.every((d) => d.region === 'KARNATAKA')).toBe(true);
    expect(karnatakaApril2027.some((d) => d.title.includes('Ugadi'))).toBe(true);

    const tnApril2027 = getRegionalSpecialDaysForMonth(2027, 4, ['TAMIL_NADU']);
    expect(tnApril2027.every((d) => d.region === 'TAMIL_NADU')).toBe(true);
    expect(tnApril2027.some((d) => d.title.includes('Puthandu'))).toBe(true);
  });
});

describe('Email Templates (Document Share & Admin Broadcast)', () => {
  it('includes greeting, invoice number, review prompt, and support CTA in document share email', () => {
    const html = buildDocumentShareEmailHtml({
      contactPerson: 'Arjun Nair',
      businessName: 'Malabar Organics',
      clientCode: 'CL-101',
      documentType: 'CONTENT_CALENDAR',
      monthName: 'January',
      year: 2027,
      invoiceNumber: 'INV-2027-042',
    });

    expect(html).toContain('Dear <strong>Arjun Nair</strong>');
    expect(html).toContain('Warm greetings');
    expect(html).toContain('INV-2027-042');
    expect(html).toContain('Kindly go through this email');
    expect(html).toContain('require any support');

    const text = buildDocumentShareEmailText({
      contactPerson: 'Arjun Nair',
      businessName: 'Malabar Organics',
      clientCode: 'CL-101',
      documentType: 'CONTENT_CALENDAR',
      monthName: 'January',
      year: 2027,
      invoiceNumber: 'INV-2027-042',
    });
    expect(text).toContain('Invoice Number: INV-2027-042');
    expect(text).toContain('Kindly go through this email');
  });

  it('builds personalized broadcast email HTML', () => {
    const html = buildBroadcastEmailHtml({
      contactPerson: 'Priya Menon',
      businessName: 'Kochi Roasters',
      subject: 'Onam Schedule Update',
      message: 'Please share your Onam campaign offers by Friday.',
    });

    expect(html).toContain('Dear <strong>Priya Menon</strong>');
    expect(html).toContain('Kochi Roasters');
    expect(html).toContain('Please share your Onam campaign offers by Friday.');
    expect(html).toContain('require any support');
  });
});
