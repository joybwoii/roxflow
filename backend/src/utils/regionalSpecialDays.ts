export type SpecialDayRegion = 'KERALA' | 'KARNATAKA' | 'TAMIL_NADU' | 'INDIA';

export interface RegionalSpecialDayItem {
  _id: string;
  title: string;
  date: string; // YYYY-MM-DD
  month: number;
  year: number;
  category: 'FESTIVAL' | 'HOLIDAY' | 'ANNIVERSARY' | 'CAMPAIGN' | 'BRAND_EVENT' | 'BUSINESS_DATE';
  region: SpecialDayRegion;
  description?: string;
  isPreset: true;
}

interface FixedSpecialDayDef {
  month: number;
  day: number;
  title: string;
  category: 'FESTIVAL' | 'HOLIDAY';
  region: SpecialDayRegion;
  description: string;
}

interface DatedSpecialDayDef {
  date: string; // YYYY-MM-DD
  title: string;
  category: 'FESTIVAL' | 'HOLIDAY';
  region: SpecialDayRegion;
  description: string;
}

// Fixed annual dates across Kerala, Karnataka, Tamil Nadu & National (India)
const FIXED_ANNUAL_SPECIAL_DAYS: FixedSpecialDayDef[] = [
  // National / Pan-India
  {
    month: 1,
    day: 1,
    title: "New Year's Day",
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'New Year celebration — great for brand wishes & fresh-start campaigns.',
  },
  {
    month: 1,
    day: 26,
    title: 'Republic Day',
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'National Holiday — Republic Day of India.',
  },
  {
    month: 3,
    day: 8,
    title: "International Women's Day",
    category: 'FESTIVAL',
    region: 'INDIA',
    description: 'Key social media campaign day celebrating women.',
  },
  {
    month: 4,
    day: 14,
    title: 'Dr. B.R. Ambedkar Jayanti',
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'National observance.',
  },
  {
    month: 5,
    day: 1,
    title: 'May Day / Labour Day',
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'International Workers’ Day (Public Holiday in KL, KA, TN).',
  },
  {
    month: 6,
    day: 5,
    title: 'World Environment Day',
    category: 'FESTIVAL',
    region: 'INDIA',
    description: 'Sustainability & eco-friendly brand campaign day.',
  },
  {
    month: 6,
    day: 21,
    title: 'International Yoga Day',
    category: 'FESTIVAL',
    region: 'INDIA',
    description: 'Health, wellness & lifestyle content opportunity.',
  },
  {
    month: 8,
    day: 15,
    title: 'Independence Day',
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'National Holiday — Independence Day of India.',
  },
  {
    month: 9,
    day: 5,
    title: "Teachers' Day",
    category: 'FESTIVAL',
    region: 'INDIA',
    description: 'National observance & gratitude campaign.',
  },
  {
    month: 10,
    day: 2,
    title: 'Gandhi Jayanti',
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'National Holiday.',
  },
  {
    month: 11,
    day: 14,
    title: "Children's Day",
    category: 'FESTIVAL',
    region: 'INDIA',
    description: 'National observance.',
  },
  {
    month: 12,
    day: 25,
    title: 'Christmas Day',
    category: 'HOLIDAY',
    region: 'INDIA',
    description: 'Public Holiday & year-end festive campaign.',
  },

  // Kerala Fixed Dates
  {
    month: 1,
    day: 2,
    title: 'Mannam Jayanthi',
    category: 'HOLIDAY',
    region: 'KERALA',
    description: 'Kerala State Holiday — Birth anniversary of Mannathu Padmanabhan.',
  },
  {
    month: 4,
    day: 15,
    title: 'Vishu',
    category: 'FESTIVAL',
    region: 'KERALA',
    description: 'Malayalam New Year & harvest festival (Kerala Public Holiday).',
  },
  {
    month: 8,
    day: 17,
    title: 'Chingam 1 (Malayalam New Year)',
    category: 'FESTIVAL',
    region: 'KERALA',
    description: 'First day of Chingam month in the Kollam Era (Malayalam calendar).',
  },
  {
    month: 8,
    day: 28,
    title: 'Ayyankali Jayanthi',
    category: 'HOLIDAY',
    region: 'KERALA',
    description: 'Kerala State Holiday — Birth anniversary of Mahatma Ayyankali.',
  },
  {
    month: 11,
    day: 1,
    title: 'Kerala Piravi (Kerala Formation Day)',
    category: 'FESTIVAL',
    region: 'KERALA',
    description: 'Celebrates the formation of Kerala state in 1956.',
  },
  {
    month: 12,
    day: 27,
    title: 'Sabarimala Mandala Pooja',
    category: 'FESTIVAL',
    region: 'KERALA',
    description: 'Major annual pilgrimage observance in Kerala.',
  },

  // Karnataka Fixed Dates
  {
    month: 1,
    day: 15,
    title: 'Makara Sankranti (Suggi)',
    category: 'FESTIVAL',
    region: 'KARNATAKA',
    description: 'Karnataka harvest festival (Public Holiday).',
  },
  {
    month: 11,
    day: 1,
    title: 'Karnataka Rajyotsava',
    category: 'HOLIDAY',
    region: 'KARNATAKA',
    description: 'Karnataka Formation Day (State Public Holiday).',
  },

  // Tamil Nadu Fixed Dates
  {
    month: 1,
    day: 15,
    title: 'Thai Pongal',
    category: 'FESTIVAL',
    region: 'TAMIL_NADU',
    description: 'Tamil Nadu harvest festival — Day 1 (Public Holiday).',
  },
  {
    month: 1,
    day: 16,
    title: 'Thiruvalluvar Day / Mattu Pongal',
    category: 'HOLIDAY',
    region: 'TAMIL_NADU',
    description: 'Tamil Nadu Public Holiday.',
  },
  {
    month: 1,
    day: 17,
    title: 'Uzhavar Thirunal / Kaanum Pongal',
    category: 'HOLIDAY',
    region: 'TAMIL_NADU',
    description: 'Farmers’ Day & Pongal celebration (Tamil Nadu Public Holiday).',
  },
  {
    month: 4,
    day: 14,
    title: 'Puthandu (Tamil New Year)',
    category: 'FESTIVAL',
    region: 'TAMIL_NADU',
    description: 'First day of Tamil month Chithirai (Tamil Nadu Public Holiday).',
  },
  {
    month: 8,
    day: 3,
    title: 'Aadi Perukku (Pathinettam Perukku)',
    category: 'FESTIVAL',
    region: 'TAMIL_NADU',
    description: 'Traditional Tamil festival celebrating water & monsoon abundance.',
  },
];

// Lunar / variable-date festivals for 2025, 2026, 2027, 2028
const DATED_SPECIAL_DAYS: DatedSpecialDayDef[] = [
  // ================= 2025 =================
  { date: '2025-01-14', title: 'Thai Pongal / Makara Sankranti', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Harvest festival across Tamil Nadu & Karnataka.' },
  { date: '2025-02-11', title: 'Thaipusam', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Major Murugan festival in Tamil Nadu.' },
  { date: '2025-02-26', title: 'Maha Shivaratri', category: 'FESTIVAL', region: 'INDIA', description: 'Major festival observed across Kerala, Karnataka & Tamil Nadu.' },
  { date: '2025-03-13', title: 'Attukal Pongala', category: 'FESTIVAL', region: 'KERALA', description: 'World-renowned festival at Attukal Temple, Thiruvananthapuram.' },
  { date: '2025-03-14', title: 'Holi', category: 'FESTIVAL', region: 'INDIA', description: 'Festival of colours.' },
  { date: '2025-03-30', title: 'Ugadi (Kannada New Year)', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Kannada & Telugu New Year (Karnataka Public Holiday).' },
  { date: '2025-03-31', title: 'Eid-ul-Fitr (Ramzan)', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday.' },
  { date: '2025-04-18', title: 'Good Friday', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday.' },
  { date: '2025-04-30', title: 'Basava Jayanthi', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Karnataka State Holiday.' },
  { date: '2025-05-06', title: 'Thrissur Pooram', category: 'FESTIVAL', region: 'KERALA', description: 'Iconic temple festival of Kerala.' },
  { date: '2025-06-07', title: 'Bakrid (Eid-ul-Adha)', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday.' },
  { date: '2025-08-08', title: 'Varamahalakshmi Vrata', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Major festival in Karnataka.' },
  { date: '2025-08-27', title: 'Ganesh / Vinayagar Chaturthi', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Major festival in Karnataka & Tamil Nadu.' },
  { date: '2025-09-04', title: 'First Onam', category: 'FESTIVAL', region: 'KERALA', description: 'Uthradam — Onam eve celebrations in Kerala.' },
  { date: '2025-09-05', title: 'Thiruvonam (Onam)', category: 'FESTIVAL', region: 'KERALA', description: 'Main Onam harvest festival day (Kerala Public Holiday).' },
  { date: '2025-10-01', title: 'Ayudha Pooja / Mahanavami', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Dasara / Navaratri celebration.' },
  { date: '2025-10-02', title: 'Vijayadashami (Dasara)', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Mysuru Dasara & Vidyarambham.' },
  { date: '2025-10-20', title: 'Deepavali (Diwali)', category: 'FESTIVAL', region: 'INDIA', description: 'Festival of Lights.' },
  { date: '2025-11-08', title: 'Kanakadasa Jayanthi', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Karnataka State Holiday.' },
  { date: '2025-12-04', title: 'Karthigai Deepam', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Ancient Tamil festival of lights.' },

  // ================= 2026 =================
  { date: '2026-02-01', title: 'Thaipusam', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Major Murugan festival (Tamil Nadu Public Holiday).' },
  { date: '2026-02-15', title: 'Maha Shivaratri', category: 'FESTIVAL', region: 'INDIA', description: 'Major festival observed across Kerala, Karnataka & Tamil Nadu.' },
  { date: '2026-03-03', title: 'Attukal Pongala', category: 'FESTIVAL', region: 'KERALA', description: 'World-renowned festival at Attukal Bhagavathy Temple, Thiruvananthapuram.' },
  { date: '2026-03-04', title: 'Holi', category: 'FESTIVAL', region: 'INDIA', description: 'Festival of colours.' },
  { date: '2026-03-19', title: 'Ugadi (Kannada New Year)', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Kannada New Year (Karnataka Public Holiday).' },
  { date: '2026-03-21', title: 'Eid-ul-Fitr (Ramzan)', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday (subject to moon sighting).' },
  { date: '2026-04-03', title: 'Good Friday', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday.' },
  { date: '2026-04-20', title: 'Basava Jayanthi', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Karnataka State Holiday.' },
  { date: '2026-04-27', title: 'Thrissur Pooram', category: 'FESTIVAL', region: 'KERALA', description: 'Iconic temple festival at Vadakkunnathan Temple, Thrissur.' },
  { date: '2026-05-28', title: 'Bakrid (Eid-ul-Adha)', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday.' },
  { date: '2026-08-21', title: 'Varamahalakshmi Vrata', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Major festival in Karnataka.' },
  { date: '2026-08-25', title: 'First Onam (Uthradam)', category: 'FESTIVAL', region: 'KERALA', description: 'Onam celebrations begin in Kerala.' },
  { date: '2026-08-26', title: 'Thiruvonam (Onam)', category: 'FESTIVAL', region: 'KERALA', description: 'Main Onam harvest festival day (Kerala Public Holiday).' },
  { date: '2026-08-27', title: 'Third Onam (Avittam)', category: 'FESTIVAL', region: 'KERALA', description: 'Onam festivities in Kerala.' },
  { date: '2026-08-28', title: 'Sree Narayana Guru Jayanthi', category: 'HOLIDAY', region: 'KERALA', description: 'Fourth Onam & Sree Narayana Guru Jayanthi (Kerala Public Holiday).' },
  { date: '2026-09-14', title: 'Gowri & Ganesh Chaturthi', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Major festival in Karnataka & Tamil Nadu (Vinayagar Chaturthi).' },
  { date: '2026-10-20', title: 'Mahanavami / Ayudha Pooja', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Observed across Karnataka, Kerala & Tamil Nadu.' },
  { date: '2026-10-21', title: 'Vijayadashami (Dasara)', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Mysuru Dasara & Vidyarambham across South India.' },
  { date: '2026-11-08', title: 'Deepavali (Diwali)', category: 'FESTIVAL', region: 'INDIA', description: 'Festival of Lights.' },
  { date: '2026-11-24', title: 'Karthigai Deepam', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Traditional Tamil festival of lights.' },
  { date: '2026-11-27', title: 'Kanakadasa Jayanthi', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Karnataka State Holiday.' },

  // ================= 2027 =================
  { date: '2027-01-22', title: 'Thaipusam', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Major Murugan festival (Tamil Nadu Public Holiday).' },
  { date: '2027-02-22', title: 'Attukal Pongala', category: 'FESTIVAL', region: 'KERALA', description: 'World-renowned festival at Attukal Bhagavathy Temple, Thiruvananthapuram.' },
  { date: '2027-03-06', title: 'Maha Shivaratri', category: 'FESTIVAL', region: 'INDIA', description: 'Major festival observed across Kerala, Karnataka & Tamil Nadu.' },
  { date: '2027-03-10', title: 'Eid-ul-Fitr (Ramzan)', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday (subject to moon sighting).' },
  { date: '2027-03-22', title: 'Holi', category: 'FESTIVAL', region: 'INDIA', description: 'Festival of colours.' },
  { date: '2027-03-26', title: 'Good Friday', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday.' },
  { date: '2027-04-07', title: 'Ugadi (Kannada New Year)', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Kannada New Year (Karnataka Public Holiday).' },
  { date: '2027-04-17', title: 'Thrissur Pooram', category: 'FESTIVAL', region: 'KERALA', description: 'Iconic temple festival at Vadakkunnathan Temple, Thrissur.' },
  { date: '2027-05-09', title: 'Basava Jayanthi', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Karnataka State Holiday.' },
  { date: '2027-05-17', title: 'Bakrid (Eid-ul-Adha)', category: 'HOLIDAY', region: 'INDIA', description: 'Public Holiday (subject to moon sighting).' },
  { date: '2027-08-13', title: 'Varamahalakshmi Vrata', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Major festival in Karnataka.' },
  { date: '2027-09-03', title: 'Swarna Gowri Vrata', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Traditional Gowri festival in Karnataka.' },
  { date: '2027-09-04', title: 'Ganesh / Vinayagar Chaturthi', category: 'FESTIVAL', region: 'KARNATAKA', description: 'Major festival in Karnataka & Tamil Nadu (Public Holiday).' },
  { date: '2027-09-11', title: 'First Onam (Uthradam)', category: 'FESTIVAL', region: 'KERALA', description: 'Onam celebrations begin in Kerala.' },
  { date: '2027-09-12', title: 'Thiruvonam (Onam)', category: 'FESTIVAL', region: 'KERALA', description: 'Main Onam harvest festival day in Kerala.' },
  { date: '2027-09-13', title: 'Third Onam (Avittam)', category: 'FESTIVAL', region: 'KERALA', description: 'Onam festivities (Kerala Public Holiday).' },
  { date: '2027-09-14', title: 'Fourth Onam (Chathayam)', category: 'FESTIVAL', region: 'KERALA', description: 'Onam festivities (Kerala Public Holiday).' },
  { date: '2027-10-09', title: 'Mahanavami / Ayudha Pooja', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Observed across Karnataka, Kerala & Tamil Nadu.' },
  { date: '2027-10-10', title: 'Vijayadashami (Dasara)', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Mysuru Dasara & Vidyarambham across South India.' },
  { date: '2027-10-29', title: 'Deepavali (Diwali)', category: 'FESTIVAL', region: 'INDIA', description: 'Festival of Lights.' },
  { date: '2027-11-16', title: 'Kanakadasa Jayanthi', category: 'HOLIDAY', region: 'KARNATAKA', description: 'Karnataka State Holiday.' },
  { date: '2027-12-11', title: 'Karthigai Deepam', category: 'FESTIVAL', region: 'TAMIL_NADU', description: 'Traditional Tamil festival of lights.' },
];

export function getRegionalSpecialDaysForMonth(
  year: number,
  month: number,
  regions?: SpecialDayRegion[]
): RegionalSpecialDayItem[] {
  const allowedRegions =
    regions && regions.length > 0
      ? new Set<SpecialDayRegion>(regions)
      : new Set<SpecialDayRegion>(['KERALA', 'KARNATAKA', 'TAMIL_NADU', 'INDIA']);

  const pad = (n: number) => String(n).padStart(2, '0');
  const results: RegionalSpecialDayItem[] = [];

  for (const def of FIXED_ANNUAL_SPECIAL_DAYS) {
    if (def.month !== month || !allowedRegions.has(def.region)) continue;
    const dateStr = `${year}-${pad(month)}-${pad(def.day)}`;
    results.push({
      _id: `preset-${def.region.toLowerCase()}-${dateStr}-${def.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: def.title,
      date: `${dateStr}T00:00:00.000Z`,
      month,
      year,
      category: def.category,
      region: def.region,
      description: def.description,
      isPreset: true,
    });
  }

  const monthPrefix = `${year}-${pad(month)}-`;
  for (const def of DATED_SPECIAL_DAYS) {
    if (!def.date.startsWith(monthPrefix) || !allowedRegions.has(def.region)) continue;
    results.push({
      _id: `preset-${def.region.toLowerCase()}-${def.date}-${def.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: def.title,
      date: `${def.date}T00:00:00.000Z`,
      month,
      year,
      category: def.category,
      region: def.region,
      description: def.description,
      isPreset: true,
    });
  }

  return results.sort((a, b) => a.date.localeCompare(b.date));
}
