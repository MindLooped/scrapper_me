export interface Course {
  creationDate: string;
  courseName: string;
  courseURL: string;
  universityName: string;
  intakeMonth: string;
  substreamSpecialisation: string;
  appFees: string;
  degreeLevel: string;
  studyLevel: string;
  durationMonths: string;
  studyOption: string;
  programType: string;
  partner: string;
  tuitionFeesPerYear: string;
  totalTuitionFees: string;
  ieltsOverallSubscores: string;
  ieltsReadingScore: string;
  ieltsWritingScore: string;
  ieltsListeningScore: string;
  ieltsSpeakingScore: string;
  toeflOverallSubscores: string;
  toeflReadingScore: string;
  toeflWritingScore: string;
  toeflListeningScore: string;
  toeflSpeakingScore: string;
  pteOverallSubscores: string;
  pteReadingScore: string;
  pteWritingScore: string;
  pteListeningScore: string;
  pteSpeakingScore: string;
  duolingoOverallSubscores: string;
  duolingoComprehensionScore: string;
  duolingoLiteracyScore: string;
  duolingoConversationScore: string;
  duolingoProductionScore: string;
  isWaiverProvided: string;
  waiverInfo: string;
  isMOIAccepted: string;
  shareListIfAny: string;
  greRequired: string;
  gmatRequired: string;
  greGmatScores: string;
  twelfthScores: string;
  minUGScore: string;
  fifteenYearsEducationAllowed: string;
  pgwp: string;
  backlogs: string;
  workExperienceRequired: string;
  mainEntryRequirements: string;
  status: string;
  intakeStatus: string;
  remarks: string;
  referenceLinks: string;
}

export const COURSE_HEADERS: string[] = [
  'Creation date',
  'Course Name',
  'Course URL',
  'University \nname',
  'Intake Month',
  'Substream/\nSpecialisation',
  'App fees',
  ' Degree Level',
  'Study Level',
  'Duration\n(in months)',
  'Study option ',
  'Program Type',
  'Partner',
  'Tution fees \n (per year)',
  'Total Tution \n Fees',
  'IELTS \n(Overall & Subscores)',
  'ielts_reading_score',
  'ielts_writing_score',
  'ielts_listening_score',
  'ielts_speaking_score',
  'TOEFL\n(Overall & Subscores)',
  'toefl_reading_score',
  'toefl_writing_score',
  'toefl_listening_score',
  'toefl_speaking_score',
  'PTE\n(Overall & Subscores)',
  'pte_reading_score',
  'pte_writing_score',
  'pte_listening_score',
  'pte_speaking_score',
  'Duolingo\n(Overall & Subscores)',
  'duolingo_Comprehension_score',
  'duolingo_Literacy_score',
  'duolingo_Conversation_score',
  'duolingo_Production_score',
  'Is Waiver \nProvided?',
  'Waiver Info',
  'Is MOI \naccepted?',
  'Share list, if any ',
  'GRE Required',
  'GMAT Required',
  'GRE/GMAT Scores',
  '12th scores',
  'Min UG score',
  '15 years of\nEducation Allowed?',
  'PGWP ',
  'Backlogs',
  'Work \nExperience \nRequired?',
  'Main Entry \n Requirements',
  'Status ',
  'Intake status(open/close)\n (eg: Fall (september)-Open\n Spring(January)- Closed)',
  'Remarks (if any)',
  'Reference Links (if any)',
];

export const COURSE_FIELD_ORDER: (keyof Course)[] = [
  'creationDate',
  'courseName',
  'courseURL',
  'universityName',
  'intakeMonth',
  'substreamSpecialisation',
  'appFees',
  'degreeLevel',
  'studyLevel',
  'durationMonths',
  'studyOption',
  'programType',
  'partner',
  'tuitionFeesPerYear',
  'totalTuitionFees',
  'ieltsOverallSubscores',
  'ieltsReadingScore',
  'ieltsWritingScore',
  'ieltsListeningScore',
  'ieltsSpeakingScore',
  'toeflOverallSubscores',
  'toeflReadingScore',
  'toeflWritingScore',
  'toeflListeningScore',
  'toeflSpeakingScore',
  'pteOverallSubscores',
  'pteReadingScore',
  'pteWritingScore',
  'pteListeningScore',
  'pteSpeakingScore',
  'duolingoOverallSubscores',
  'duolingoComprehensionScore',
  'duolingoLiteracyScore',
  'duolingoConversationScore',
  'duolingoProductionScore',
  'isWaiverProvided',
  'waiverInfo',
  'isMOIAccepted',
  'shareListIfAny',
  'greRequired',
  'gmatRequired',
  'greGmatScores',
  'twelfthScores',
  'minUGScore',
  'fifteenYearsEducationAllowed',
  'pgwp',
  'backlogs',
  'workExperienceRequired',
  'mainEntryRequirements',
  'status',
  'intakeStatus',
  'remarks',
  'referenceLinks',
];

export function createEmptyCourse(): Course {
  const na = 'NA';
  return {
    creationDate: na,
    courseName: na,
    courseURL: na,
    universityName: na,
    intakeMonth: na,
    substreamSpecialisation: na,
    appFees: na,
    degreeLevel: na,
    studyLevel: na,
    durationMonths: na,
    studyOption: na,
    programType: na,
    partner: na,
    tuitionFeesPerYear: na,
    totalTuitionFees: na,
    ieltsOverallSubscores: na,
    ieltsReadingScore: na,
    ieltsWritingScore: na,
    ieltsListeningScore: na,
    ieltsSpeakingScore: na,
    toeflOverallSubscores: na,
    toeflReadingScore: na,
    toeflWritingScore: na,
    toeflListeningScore: na,
    toeflSpeakingScore: na,
    pteOverallSubscores: na,
    pteReadingScore: na,
    pteWritingScore: na,
    pteListeningScore: na,
    pteSpeakingScore: na,
    duolingoOverallSubscores: na,
    duolingoComprehensionScore: na,
    duolingoLiteracyScore: na,
    duolingoConversationScore: na,
    duolingoProductionScore: na,
    isWaiverProvided: na,
    waiverInfo: na,
    isMOIAccepted: na,
    shareListIfAny: na,
    greRequired: na,
    gmatRequired: na,
    greGmatScores: na,
    twelfthScores: na,
    minUGScore: na,
    fifteenYearsEducationAllowed: na,
    pgwp: na,
    backlogs: na,
    workExperienceRequired: na,
    mainEntryRequirements: na,
    status: na,
    intakeStatus: na,
    remarks: na,
    referenceLinks: na,
  };
}
