// Works out what kind of document it is, who issued it (organisation) and a topic, from its text.
export const KINDS = ['GO', 'Memo', 'Circular', 'Proceedings', 'Letter', 'Notification', 'Other'] as const
export const ORGS = ['APGENCO', 'APTRANSCO', 'APSPDCL', 'APEPDCL', 'APCPDCL', 'Energy Department', 'Government of A.P.', 'SCCL', 'Other'] as const
export const ORG_TE: Record<string, string> = {
  APGENCO: 'APGENCO', APTRANSCO: 'APTRANSCO', APSPDCL: 'APSPDCL', APEPDCL: 'APEPDCL', APCPDCL: 'APCPDCL',
  'Energy Department': 'ఇంధన శాఖ', 'Government of A.P.': 'ఆంధ్రప్రదేశ్ ప్రభుత్వం', SCCL: 'సింగరేణి (SCCL)', Other: '',
}
export const CATEGORIES = ['Holidays & Leave', 'Pay & Allowances', 'Transfers & Postings', 'Promotions & Seniority', 'Recruitment', 'Pension & Retirement', 'Service Rules', 'Discipline & Vigilance', 'Medical & Welfare', 'Training & Exams', 'Technical & O&M', 'Stores & Purchase', 'General'] as const
export const CAT_TE: Record<string, string> = {
  'Holidays & Leave': 'సెలవులు', 'Pay & Allowances': 'జీతాలు & భత్యాలు', 'Transfers & Postings': 'బదిలీలు', 'Promotions & Seniority': 'పదోన్నతులు & సీనియారిటీ',
  Recruitment: 'నియామకాలు', 'Pension & Retirement': 'పింఛను & పదవీ విరమణ', 'Service Rules': 'సర్వీస్ నియమాలు', 'Discipline & Vigilance': 'క్రమశిక్షణ & విజిలెన్స్',
  'Medical & Welfare': 'వైద్యం & సంక్షేమం', 'Training & Exams': 'శిక్షణ & పరీక్షలు', 'Technical & O&M': 'సాంకేతిక & O&M', 'Stores & Purchase': 'స్టోర్స్ & కొనుగోళ్లు', General: 'సాధారణం',
}

const KIND_RULES: [string, RegExp][] = [
  ['GO', /\bG\.?\s*O\.?\s*(?:O|Ms|Rt|P)?\.?\s*No|జి\.?\s*ఓ/i], ['Proceedings', /\bproc(eedings)?\b|\bRc\.?\s*No|ప్రొసీడింగ్స్/i],
  ['Circular', /\bcircular\b|సర్క్యులర్/i], ['Notification', /\bnotification\b|నోటిఫికేషన్/i], ['Memo', /\bmemo\b|మెమో/i],
  ['Letter', /\b(lr|letter)\.?\s*No|లేఖ/i],
]
export function detectKind(docNo: string | undefined, text: string): string {
  // The number itself is the surest sign ("G.O.Ms.No.", "Memo No.", "Lr.No."); then the heading of the document.
  for (const [k, re] of KIND_RULES) if (docNo && re.test(docNo)) return k
  const top = text.split('\n').slice(0, 12).join(' ')
  for (const [k, re] of KIND_RULES) if (re.test(top)) return k
  if (/\bsir\b|yours faithfully/i.test(text)) return 'Letter'
  return 'Other'
}

export function detectOrg(text: string): string {
  const t = text.slice(0, 2500)
  if (/power\s*generation\s*corporation|APGENCO|విద్యుత్\s*ఉత్పాదక/i.test(t)) return 'APGENCO'
  if (/transmission\s*corporation|APTRANSCO/i.test(t)) return 'APTRANSCO'
  if (/southern\s*power\s*distribution|APSPDCL/i.test(t)) return 'APSPDCL'
  if (/eastern\s*power\s*distribution|APEPDCL/i.test(t)) return 'APEPDCL'
  if (/central\s*power\s*distribution|APCPDCL/i.test(t)) return 'APCPDCL'
  if (/energy\s*(\(|department|dept)|ఇంధన\s*శాఖ/i.test(t)) return 'Energy Department'
  if (/singareni|SCCL/i.test(t)) return 'SCCL'
  if (/government\s*of\s*andhra\s*pradesh|ఆంధ్రప్రదేశ్\s*ప్రభుత్వ/i.test(t)) return 'Government of A.P.'
  return ''
}

const CAT_RULES: [string, RegExp][] = [
  ['Holidays & Leave', /\b(holidays?|leave|sankranti|dasara|festival|attendance)\b|సెలవు/i],
  ['Pay & Allowances', /\b(pay|salary|d\.?a\.?|dearness|allowance|arrears|increment|bonus|hra|wages|reimbursement)\b|జీతం|భత్యం/i],
  ['Transfers & Postings', /\b(transfers?|postings?|in-?charge|additional charge|relie(f|ve|ving))\b|బదిలీ/i],
  ['Promotions & Seniority', /\b(promotions?|promoted|seniority|panel|a\.?b\.?t\.?)\b|పదోన్నతి/i],
  ['Recruitment', /\b(recruitment|appointment|notification for|selection)\b|నియామక/i],
  ['Pension & Retirement', /\b(pension|retirement|gratuity|terminal benefits|superannuation)\b|పింఛను/i],
  ['Discipline & Vigilance', /\b(disciplinary|charge memo|suspension|vigilance|show cause|enquiry)\b/i],
  ['Medical & Welfare', /\b(medical|hospital|welfare|insurance|health)\b|వైద్య/i],
  ['Training & Exams', /\b(training|departmental test|examination|exam|course)\b|శిక్షణ|పరీక్ష/i],
  ['Service Rules', /\b(service regulations?|rules|conduct|amendment)\b/i],
  ['Stores & Purchase', /\b(stores|purchase|tender|procurement|material)\b/i],
  ['Technical & O&M', /\b(boiler|turbine|unit|outage|coal|ash|o&m|maintenance|generation)\b/i],
]
export function detectCategory(subject: string, body = ''): string {
  for (const [c, re] of CAT_RULES) if (re.test(subject)) return c
  for (const [c, re] of CAT_RULES) if (body && re.test(body)) return c
  return 'General'
}
