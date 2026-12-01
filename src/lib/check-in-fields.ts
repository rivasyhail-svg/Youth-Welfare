type Field = {
  name: string;
  label: string;
  type?: 'number' | 'date' | 'tel' | 'textarea' | 'checks';
  options?: string[];
  required?: boolean;
};
export const sections: { title: string; fields: Field[] }[] = [
  { title: 'Personal information', fields: [
    { name: 'consent', label: 'Consent / Privacy', required: true, type: 'checks', options: ['I agree that LCF LifeGen – Central Youth Welfare may collect and use my answers for youth welfare and follow-up purposes.'] },
    { name: 'name', label: 'Complete Name', required: true },
    { name: 'messenger', label: 'Messenger / Facebook Name' },
    { name: 'age', label: 'Age', type: 'number', required: true },
    { name: 'birthday', label: 'Birthday', type: 'date', required: true },
    { name: 'sex', label: 'Sex', options: ['Male', 'Female'], required: true },
    { name: 'address', label: 'Complete Address', type: 'textarea', required: true },
    { name: 'phone', label: 'Contact Number', type: 'tel', required: true },
    { name: 'guardian', label: 'Parent/Guardian Name', required: true },
    { name: 'guardianPhone', label: 'Parent/Guardian Contact Number', type: 'tel', required: true },
    { name: 'leader', label: "Cell Leader's Name", required: true },
  ] },
  { title: 'Educational status', fields: [
    { name: 'schoolStatus', label: 'What is your current educational status?', required: true, options: ['Currently studying', 'Out-of-school youth/stopped schooling', 'Currently in ALS', 'Working Student', 'Graduated'] },
    { name: 'grade', label: 'If in school, what is your current grade or year level for A.Y. 2026–2027?', options: ['Elementary - Grade 6', ...[7, 8, 9, 10].map(grade => 'Junior High School - Grade ' + grade), 'Senior High School - Grade 11', 'Senior High School - Grade 12', 'First Year College', 'Second Year College', 'Third Year College', 'Fourth Year College', 'ALS - Junior High', 'ALS - Senior High', 'TESDA/Vocational'] },
    { name: 'stopped', label: 'If out of school, when did you stop attending school?', options: ['This school year (A.Y. 2026-2027)', 'Last school year', '2 years ago', '3 or more years ago', 'I’m not sure / I can’t remember'] },
    { name: 'reasons', label: 'If out of school, why did you stop attending school?', type: 'checks', options: ['Financial problem', 'Needed to work', 'Family problem', 'Personal reason', 'Academic struggle', 'Health problem', 'Missing school requirements/documents', 'Prefer not to say'] },
    { name: 'continueSchool', label: 'If out of school, do you still want to continue your studies?', options: ['Yes, definitely.', 'Yes, but I need help', 'Maybe', 'Not right now', "No, I don't want to"] },
  ] },
  { title: 'LCSOL progress', fields: [
    { name: 'churchInvite', label: 'Do you remember the date when you were invited to church? If yes, write it below.' },
    { name: 'lcsolEnrolled', label: 'Are you currently enrolled in LCSOL process?', required: true, options: ['Yes', 'No'] },
    { name: 'lcsolStatus', label: 'What is your current LCSOL level/status?', required: true, options: ['Not yet started', 'Currently in Consolidation', 'Done in Consolidation', 'Done in Pre-Encounter', 'Done Encounter', 'Done Post-Encounter', 'Currently in Undercover', 'Done in Undercover', 'SOL 1', 'SOL 2', 'SOL 3', 'Graduate / Completed'] },
  ] },
];
