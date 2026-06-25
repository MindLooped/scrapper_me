export interface ELPMapping {
  ielts6: { toefl: string; pte: string; duolingo: string; cambridge: string };
  ielts65: { toefl: string; pte: string; duolingo: string; cambridge: string };
  ielts7: { toefl: string; pte: string; duolingo: string; cambridge: string };
}

export interface IntakeDate {
  season: string;
  month: string;
  deadline?: string;
  isOpen?: boolean;
}

export interface ProgramInfo {
  name: string;
  url: string;
}

export interface UniversityContext {
  country: string;
  stateRegion: string;
  universityType: string;
  currency: string;
  creditSystem: string;
  calendarSystem: string;
  feeStructure: string;
  internationalTuition: string;
  programmeSurcharges: string[];
  excludedFees: string[];
  applicationFee: string;
  applicationPortal: string;
  elpMapping: ELPMapping;
  intakeDates: IntakeDate[];
  programs: ProgramInfo[];
  feesPageUrl: string;
  elpPageUrl: string;
  calendarUrl: string;
  gradAdmissionsUrl: string;
  elpPageText: string;
  feesPageText: string;
}

export function createEmptyContext(): UniversityContext {
  return {
    country: '',
    stateRegion: '',
    universityType: '',
    currency: '',
    creditSystem: '',
    calendarSystem: '',
    feeStructure: '',
    internationalTuition: 'NA',
    programmeSurcharges: [],
    excludedFees: [],
    applicationFee: 'NA',
    applicationPortal: '',
    elpMapping: {
      ielts6: { toefl: '', pte: '', duolingo: '', cambridge: '' },
      ielts65: { toefl: '', pte: '', duolingo: '', cambridge: '' },
      ielts7: { toefl: '', pte: '', duolingo: '', cambridge: '' },
    },
    intakeDates: [],
    programs: [],
    feesPageUrl: '',
    elpPageUrl: '',
    calendarUrl: '',
    gradAdmissionsUrl: '',
    elpPageText: '',
    feesPageText: '',
  };
}
