export interface CountryDefaults {
  currency: string;
  creditSystem: string;
  calendarSystem: string;
  defaultDurationMasters: number;
  defaultDurationPhD: number;
  intakeNaming: string;
  visaType: string;
}

const COUNTRY_DEFAULTS: Record<string, CountryDefaults> = {
  'Canada': {
    currency: 'CAD ($)',
    creditSystem: 'Credit hours',
    calendarSystem: 'Semester',
    defaultDurationMasters: 24,
    defaultDurationPhD: 48,
    intakeNaming: 'Fall (September), Spring (January)',
    visaType: 'Study permit',
  },
  'United States': {
    currency: 'USD ($)',
    creditSystem: 'Credit hours',
    calendarSystem: 'Semester',
    defaultDurationMasters: 24,
    defaultDurationPhD: 48,
    intakeNaming: 'Fall (September), Spring (January)',
    visaType: 'F-1',
  },
  'Germany': {
    currency: 'EUR (€)',
    creditSystem: 'ECTS',
    calendarSystem: 'Semester',
    defaultDurationMasters: 24,
    defaultDurationPhD: 48,
    intakeNaming: 'Winter (October), Summer (April)',
    visaType: 'Student visa (Type D)',
  },
  'United Kingdom': {
    currency: 'GBP (£)',
    creditSystem: 'CATS',
    calendarSystem: 'Term',
    defaultDurationMasters: 12,
    defaultDurationPhD: 36,
    intakeNaming: 'Autumn (September), Spring (January)',
    visaType: 'Tier 4 (Student)',
  },
  'Australia': {
    currency: 'AUD ($)',
    creditSystem: 'Credit points',
    calendarSystem: 'Semester',
    defaultDurationMasters: 12,
    defaultDurationPhD: 48,
    intakeNaming: 'Semester 1 (February), Semester 2 (July)',
    visaType: 'Student visa (Subclass 500)',
  },
  'India': {
    currency: 'INR (₹)',
    creditSystem: 'Credit hours',
    calendarSystem: 'Semester',
    defaultDurationMasters: 24,
    defaultDurationPhD: 48,
    intakeNaming: 'July/August, December/January',
    visaType: 'Student visa',
  },
  'Ireland': {
    currency: 'EUR (€)',
    creditSystem: 'ECTS',
    calendarSystem: 'Semester',
    defaultDurationMasters: 12,
    defaultDurationPhD: 48,
    intakeNaming: 'Autumn (September), Spring (January)',
    visaType: 'Student visa',
  },
  'New Zealand': {
    currency: 'NZD ($)',
    creditSystem: 'Credit points',
    calendarSystem: 'Semester',
    defaultDurationMasters: 12,
    defaultDurationPhD: 48,
    intakeNaming: 'Semester 1 (February), Semester 2 (July)',
    visaType: 'Student visa',
  },
  'Singapore': {
    currency: 'SGD ($)',
    creditSystem: 'Credit hours',
    calendarSystem: 'Semester',
    defaultDurationMasters: 12,
    defaultDurationPhD: 48,
    intakeNaming: 'August, January',
    visaType: 'Student pass',
  },
};

export function getCountryDefaults(country: string): CountryDefaults {
  return COUNTRY_DEFAULTS[country] || {
    currency: '',
    creditSystem: '',
    calendarSystem: 'Semester',
    defaultDurationMasters: 24,
    defaultDurationPhD: 48,
    intakeNaming: '',
    visaType: 'Student visa',
  };
}
