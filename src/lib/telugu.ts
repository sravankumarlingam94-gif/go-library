import { ORG_TE } from './meta'
// Builds the Telugu WhatsApp message for an order or letter without any external service:
// known official phrases and words are rendered from a glossary; anything not in the glossary
// (names, numbers, place names, rare words) is kept as written.

const G: [string, string][] = [
  // whole phrases first (longest wins)
  ['orders - issued', 'ఉత్తర్వులు జారీ'], ['orders issued', 'ఉత్తర్వులు జారీ'], ['orders – issued', 'ఉత్తర్వులు జారీ'],
  ['certain instructions - issued', 'కొన్ని సూచనలు జారీ'], ['instructions - issued', 'సూచనలు జారీ'], ['instructions issued', 'సూచనలు జారీ'],
  ['guidelines - issued', 'మార్గదర్శకాలు జారీ'], ['clarification - issued', 'వివరణ జారీ'], ['amendment - issued', 'సవరణ జారీ'],
  ['notification - issued', 'నోటిఫికేషన్ జారీ'], ['sanction accorded', 'మంజూరు ఇవ్వబడింది'], ['permission accorded', 'అనుమతి ఇవ్వబడింది'],
  ['requested reg', 'కోరుతూ'], ['submission reg', 'సమర్పణ గురించి'], ['requested', 'కోరడమైనది'], ['reg', 'గురించి'], ['regarding', 'గురించి'], ['- reg', 'గురించి'],
  ['paid holidays', 'వేతనంతో కూడిన సెలవులు'], ['optional holidays', 'ఐచ్ఛిక సెలవులు'], ['general holidays', 'సాధారణ సెలవులు'],
  ['public holidays', 'ప్రభుత్వ సెలవులు'], ['casual leave', 'క్యాజువల్ లీవ్ (సాధారణ సెలవు)'], ['earned leave', 'ఆర్జిత సెలవు'],
  ['half pay leave', 'అర్ధ వేతన సెలవు'], ['medical leave', 'వైద్య సెలవు'], ['maternity leave', 'ప్రసూతి సెలవు'], ['paternity leave', 'పితృత్వ సెలవు'],
  ['special casual leave', 'ప్రత్యేక క్యాజువల్ లీవ్'], ['compensatory holiday', 'పరిహార సెలవు'], ['compensatory holidays', 'పరిహార సెలవులు'],
  ['calendar year', 'క్యాలెండర్ సంవత్సరం'], ['financial year', 'ఆర్థిక సంవత్సరం'], ['academic year', 'విద్యా సంవత్సరం'],
  ['dearness allowance', 'కరువు భత్యం (DA)'], ['dearness relief', 'కరువు ఉపశమనం (DR)'], ['house rent allowance', 'ఇంటి అద్దె భత్యం (HRA)'],
  ['travelling allowance', 'ప్రయాణ భత్యం (TA)'], ['daily allowance', 'దినసరి భత్యం'], ['city compensatory allowance', 'నగర పరిహార భత్యం'],
  ['pay revision', 'వేతన సవరణ'], ['revision of pay scales', 'వేతన స్కేళ్ల సవరణ'], ['pay scales', 'వేతన స్కేళ్లు'], ['pay fixation', 'వేతన నిర్ధారణ'],
  ['annual increment', 'వార్షిక ఇంక్రిమెంట్'], ['automatic advancement scheme', 'ఆటోమేటిక్ అడ్వాన్స్‌మెంట్ స్కీమ్ (AAS)'],
  ['medical reimbursement', 'వైద్య ఖర్చుల రీయింబర్స్‌మెంట్'], ['general provident fund', 'జనరల్ ప్రావిడెంట్ ఫండ్ (GPF)'],
  ['contributory provident fund', 'కంట్రిబ్యూటరీ ప్రావిడెంట్ ఫండ్ (CPF)'], ['provident fund', 'ప్రావిడెంట్ ఫండ్'],
  ['group insurance', 'గ్రూప్ ఇన్సూరెన్స్'], ['income tax', 'ఆదాయపు పన్ను'], ['service register', 'సర్వీస్ రిజిస్టర్'], ['service registers', 'సర్వీస్ రిజిస్టర్లు'],
  ['service regulations', 'సర్వీస్ రెగ్యులేషన్స్'], ['conduct regulations', 'ప్రవర్తనా నియమావళి'], ['seniority list', 'సీనియారిటీ జాబితా'],
  ['provisional seniority list', 'తాత్కాలిక సీనియారిటీ జాబితా'], ['final seniority list', 'తుది సీనియారిటీ జాబితా'],
  ['transfers and postings', 'బదిలీలు మరియు పోస్టింగ్‌లు'], ['transfer and posting', 'బదిలీ మరియు పోస్టింగ్'], ['in-charge arrangements', 'ఇన్‌ఛార్జ్ ఏర్పాట్లు'],
  ['full additional charge', 'పూర్తి అదనపు బాధ్యత (FAC)'], ['additional charge', 'అదనపు బాధ్యత'], ['voluntary retirement', 'స్వచ్ఛంద పదవీ విరమణ'],
  ['retirement benefits', 'పదవీ విరమణ ప్రయోజనాలు'], ['terminal benefits', 'పదవీ విరమణ ప్రయోజనాలు'], ['family pension', 'కుటుంబ పింఛను'],
  ['compassionate appointment', 'కారుణ్య నియామకం'], ['direct recruitment', 'నేరుగా నియామకం'], ['departmental tests', 'శాఖాపరమైన పరీక్షలు'],
  ['departmental test', 'శాఖాపరమైన పరీక్ష'], ['disciplinary action', 'క్రమశిక్షణ చర్య'], ['disciplinary proceedings', 'క్రమశిక్షణ చర్యలు'],
  ['charge memo', 'చార్జ్ మెమో'], ['show cause notice', 'షోకాజ్ నోటీసు'], ['industrial relations', 'పారిశ్రామిక సంబంధాలు'],
  ['operation and maintenance', 'నిర్వహణ మరియు మెయింటెనెన్స్ (O&M)'], ['o&m cadre', 'O&M క్యాడర్'], ['o&m cadre employees', 'O&M క్యాడర్ ఉద్యోగులు'],
  ['generating stations', 'విద్యుత్ ఉత్పత్తి కేంద్రాలు'], ['generating station', 'విద్యుత్ ఉత్పత్తి కేంద్రం'], ['power stations', 'విద్యుత్ కేంద్రాలు'],
  ['thermal power station', 'థర్మల్ విద్యుత్ కేంద్రం'], ['hydro electric', 'జల విద్యుత్'], ['head quarters', 'ప్రధాన కార్యాలయం'], ['headquarters', 'ప్రధాన కార్యాలయం'],
  ['the following', 'ఈ క్రింది'], ['with effect from', 'నుండి అమలులోకి'], ['w.e.f', 'నుండి అమలులోకి'], ['on or before', 'లోపు'],
  ['for necessary action', 'తగిన చర్య కోసం'], ['for information', 'సమాచారం కోసం'], ['for compliance', 'పాటించడం కోసం'],
  ['energy department', 'ఇంధన శాఖ'], ['finance department', 'ఆర్థిక శాఖ'], ['general administration', 'సాధారణ పరిపాలన'], ['general administration department', 'సాధారణ పరిపాలన శాఖ'],
  ['government of andhra pradesh', 'ఆంధ్రప్రదేశ్ ప్రభుత్వం'], ['andhra pradesh power generation corporation limited', 'ఆంధ్రప్రదేశ్ విద్యుత్ ఉత్పాదక సంస్థ (APGENCO)'],
  ['transmission corporation of andhra pradesh limited', 'ఆంధ్రప్రదేశ్ ట్రాన్స్‌మిషన్ కార్పొరేషన్ (APTRANSCO)'],
  ['junior assistants', 'జూనియర్ అసిస్టెంట్లు'], ['junior assistant', 'జూనియర్ అసిస్టెంట్'], ['senior assistants', 'సీనియర్ అసిస్టెంట్లు'], ['senior assistant', 'సీనియర్ అసిస్టెంట్'],
  ['plant attendants', 'ప్లాంట్ అటెండెంట్లు'], ['plant attendant', 'ప్లాంట్ అటెండెంట్'], ['assistant engineers', 'అసిస్టెంట్ ఇంజనీర్లు'], ['assistant engineer', 'అసిస్టెంట్ ఇంజనీర్'],
  ['assistant executive engineer', 'అసిస్టెంట్ ఎగ్జిక్యూటివ్ ఇంజనీర్'], ['deputy executive engineer', 'డిప్యూటీ ఎగ్జిక్యూటివ్ ఇంజనీర్'],
  ['executive engineer', 'ఎగ్జిక్యూటివ్ ఇంజనీర్'], ['superintending engineer', 'సూపరింటెండింగ్ ఇంజనీర్'], ['chief engineer', 'చీఫ్ ఇంజనీర్'],
  ['chief general manager', 'చీఫ్ జనరల్ మేనేజర్'], ['general manager', 'జనరల్ మేనేజర్'], ['joint managing director', 'జాయింట్ మేనేజింగ్ డైరెక్టర్'],
  ['managing director', 'మేనేజింగ్ డైరెక్టర్'], ['joint secretary', 'జాయింట్ సెక్రటరీ'], ['deputy secretary', 'డిప్యూటీ సెక్రటరీ'], ['assistant secretary', 'అసిస్టెంట్ సెక్రటరీ'],
  ['personnel officer', 'పర్సనల్ ఆఫీసర్'], ['accounts officer', 'అకౌంట్స్ ఆఫీసర్'], ['senior accounts officer', 'సీనియర్ అకౌంట్స్ ఆఫీసర్'],
  ['financial adviser', 'ఫైనాన్షియల్ అడ్వైజర్'], ['chief controller of accounts', 'చీఫ్ కంట్రోలర్ ఆఫ్ అకౌంట్స్'], ['station head', 'కేంద్ర అధిపతి'],
  ['all employees', 'ఉద్యోగులందరూ'], ['the employees', 'ఉద్యోగులు'], ['in respect of', 'కి సంబంధించి'], ['in connection with', 'కి సంబంధించి'],
  ['on account of', 'సందర్భంగా'], ['as per', 'ప్రకారం'], ['in addition to', 'అదనంగా'],
  // single words
  ['holidays', 'సెలవులు'], ['holiday', 'సెలవు'], ['leave', 'సెలవు'], ['declaration', 'ప్రకటన'], ['declared', 'ప్రకటించబడింది'],
  ['applicable', 'వర్తించే'], ['employees', 'ఉద్యోగులు'], ['employee', 'ఉద్యోగి'], ['officers', 'అధికారులు'], ['officer', 'అధికారి'],
  ['staff', 'సిబ్బంది'], ['workmen', 'కార్మికులు'], ['pensioners', 'పింఛనుదారులు'], ['pension', 'పింఛను'], ['salary', 'జీతం'], ['salaries', 'జీతాలు'],
  ['pay', 'వేతనం'], ['wages', 'వేతనాలు'], ['arrears', 'బకాయిలు'], ['allowance', 'భత్యం'], ['allowances', 'భత్యాలు'], ['bonus', 'బోనస్'],
  ['advance', 'అడ్వాన్స్'], ['loan', 'రుణం'], ['loans', 'రుణాలు'], ['recovery', 'రికవరీ'], ['payment', 'చెల్లింపు'], ['bills', 'బిల్లులు'], ['bill', 'బిల్లు'],
  ['transfer', 'బదిలీ'], ['transfers', 'బదిలీలు'], ['posting', 'పోస్టింగ్'], ['postings', 'పోస్టింగ్‌లు'], ['promotion', 'పదోన్నతి'], ['promotions', 'పదోన్నతులు'],
  ['promoted', 'పదోన్నతి పొందిన'], ['appointed', 'నియమించబడిన'], ['transferred', 'బదిలీ అయిన'], ['retired', 'పదవీ విరమణ పొందిన'], ['posted', 'నియమించబడిన'], ['deputed', 'డిప్యుటేషన్‌పై వెళ్లిన'], ['selected', 'ఎంపికైన'], ['engaged', 'నియమించుకున్న'], ['employed', 'ఉద్యోగంలో ఉన్న'], ['appointment', 'నియామకం'], ['appointments', 'నియామకాలు'], ['recruitment', 'నియామకాలు'], ['retirement', 'పదవీ విరమణ'],
  ['deputation', 'డిప్యుటేషన్'], ['suspension', 'సస్పెన్షన్'], ['seniority', 'సీనియారిటీ'], ['regularisation', 'క్రమబద్ధీకరణ'], ['regularization', 'క్రమబద్ధీకరణ'],
  ['sanction', 'మంజూరు'], ['sanctioned', 'మంజూరైన'], ['permission', 'అనుమతి'], ['approval', 'ఆమోదం'], ['approved', 'ఆమోదించబడింది'],
  ['orders', 'ఉత్తర్వులు'], ['order', 'ఉత్తర్వు'], ['instructions', 'సూచనలు'], ['guidelines', 'మార్గదర్శకాలు'], ['clarification', 'వివరణ'],
  ['amendment', 'సవరణ'], ['amendments', 'సవరణలు'], ['revision', 'సవరణ'], ['revised', 'సవరించిన'], ['enhancement', 'పెంపు'], ['enhanced', 'పెంచిన'],
  ['extension', 'పొడిగింపు'], ['extended', 'పొడిగించబడింది'], ['cancellation', 'రద్దు'], ['cancelled', 'రద్దు చేయబడింది'], ['withdrawal', 'ఉపసంహరణ'],
  ['submission', 'సమర్పణ'], ['submit', 'సమర్పించాలి'], ['furnish', 'అందజేయాలి'], ['furnishing', 'అందజేయడం'], ['details', 'వివరాలు'], ['information', 'సమాచారం'],
  ['proposals', 'ప్రతిపాదనలు'], ['proposal', 'ప్రతిపాదన'], ['statement', 'నివేదిక'], ['report', 'నివేదిక'], ['reports', 'నివేదికలు'], ['returns', 'రిటర్న్‌లు'],
  ['monthly', 'నెలవారీ'], ['annual', 'వార్షిక'], ['quarterly', 'త్రైమాసిక'], ['weekly', 'వారపు'], ['daily', 'రోజువారీ'],
  ['training', 'శిక్షణ'], ['programme', 'కార్యక్రమం'], ['program', 'కార్యక్రమం'], ['meeting', 'సమావేశం'], ['conference', 'సమావేశం'], ['review', 'సమీక్ష'],
  ['election', 'ఎన్నికలు'], ['elections', 'ఎన్నికలు'], ['duty', 'విధి'], ['duties', 'విధులు'], ['attendance', 'హాజరు'], ['biometric', 'బయోమెట్రిక్'],
  ['safety', 'భద్రత'], ['security', 'భద్రత'], ['vigilance', 'విజిలెన్స్'], ['welfare', 'సంక్షేమం'], ['medical', 'వైద్య'], ['hospital', 'ఆసుపత్రి'],
  ['coal', 'బొగ్గు'], ['supply', 'సరఫరా'], ['ash', 'బూడిద'], ['water', 'నీరు'], ['power', 'విద్యుత్'], ['electricity', 'విద్యుత్'], ['generation', 'ఉత్పత్తి'], ['plant', 'ప్లాంట్'],
  ['stores', 'స్టోర్స్'], ['material', 'సామగ్రి'], ['materials', 'సామగ్రి'], ['purchase', 'కొనుగోలు'], ['tender', 'టెండర్'], ['tenders', 'టెండర్లు'], ['works', 'పనులు'],
  ['construction', 'నిర్మాణం'], ['maintenance', 'మెయింటెనెన్స్'], ['operation', 'నిర్వహణ'], ['repairs', 'మరమ్మతులు'], ['vehicle', 'వాహనం'], ['vehicles', 'వాహనాలు'],
  ['quarters', 'క్వార్టర్స్'], ['accommodation', 'వసతి'], ['rent', 'అద్దె'], ['tax', 'పన్ను'], ['audit', 'ఆడిట్'], ['budget', 'బడ్జెట్'], ['accounts', 'ఖాతాలు'],
  ['year', 'సంవత్సరం'], ['month', 'నెల'], ['during', 'సమయంలో'], ['from', 'నుండి'], ['upto', 'వరకు'], ['up to', 'వరకు'], ['and', 'మరియు'], ['or', 'లేదా'],
  ['of', ''], ['the', ''], ['to', ''], ['for', 'కోసం'], ['in', 'లో'], ['on', 'పై'], ['with', 'తో'], ['by', 'ద్వారా'], ['under', 'కింద'], ['who are working', 'పనిచేస్తున్న'],
  ['working', 'పనిచేస్తున్న'], ['issued', 'జారీ'], ['issue', 'జారీ'], ['certain', 'కొన్ని'], ['new', 'కొత్త'], ['existing', 'ప్రస్తుత'], ['all', 'అన్ని'],
  ['respectively', 'వరుసగా'], ['cadre', 'క్యాడర్'], ['cadres', 'క్యాడర్లు'], ['estt.', 'ఎస్టాబ్లిష్‌మెంట్'], ['estt', 'ఎస్టాబ్లిష్‌మెంట్'], ['establishment', 'ఎస్టాబ్లిష్‌మెంట్'],
  ['adoption', 'అనుసరణ'], ['adopted', 'అనుసరించబడింది'], ['implementation', 'అమలు'], ['implemented', 'అమలు'], ['scheme', 'పథకం'], ['schemes', 'పథకాలు'],
  ['policy', 'విధానం'], ['rules', 'నియమాలు'], ['regulations', 'నిబంధనలు'], ['regulation', 'నిబంధన'], ['committee', 'కమిటీ'], ['constitution', 'ఏర్పాటు'],
  ['nomination', 'నామినేషన్'], ['examination', 'పరీక్ష'], ['exam', 'పరీక్ష'], ['results', 'ఫలితాలు'], ['list', 'జాబితా'], ['panel', 'ప్యానెల్'],
  ['celebration', 'వేడుక'], ['celebrations', 'వేడుకలు'], ['day', 'దినోత్సవం'], ['national', 'జాతీయ'], ['festival', 'పండుగ'], ['festivals', 'పండుగలు'],
]
const DICT = new Map<string, string>(G.map(([k, v]) => [k.toLowerCase(), v]))
const MAXN = Math.max(...G.map(([k]) => k.split(/\s+/).length))

function translateSegment(seg: string): string {
  const toks = seg.split(/\s+/).filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < toks.length;) {
    let hit = ''
    let used = 0
    for (let n = Math.min(MAXN, toks.length - i); n >= 1; n--) {
      const key = toks.slice(i, i + n).join(' ').toLowerCase().replace(/[,;:]+$/, '')
      if (DICT.has(key)) { hit = DICT.get(key)!; used = n; break }
    }
    if (used) { if (hit) out.push(hit + (/[,;]$/.test(toks[i + used - 1]) ? ',' : '')); i += used }
    else { out.push(toks[i]); i++ }
  }
  return out.join(' ').replace(/\s+,/g, ',').trim()
}

// English official phrasing is head-first ("Declaration of Holidays applicable to employees");
// Telugu is head-last ("ఉద్యోగులకు వర్తించే సెలవుల ప్రకటన"). Split at the first connective and swap.
const CONN: [string, string][] = [
  ['with effect from', 'నుండి అమలులోకి వచ్చే'], ['w.e.f.', 'నుండి అమలులోకి వచ్చే'], ['w.e.f', 'నుండి అమలులోకి వచ్చే'],
  ['applicable to', 'కు వర్తించే'], ['who are working in', 'లో పనిచేస్తున్న'], ['working in', 'లో పనిచేస్తున్న'],
  ['in respect of', 'కు సంబంధించి'], ['in connection with', 'కు సంబంధించి'], ['on the occasion of', 'సందర్భంగా'], ['on account of', 'సందర్భంగా'],
  ['of', ''], ['to', 'కు'], ['for', 'కోసం'], ['in', 'లో'], ['during', 'లో'], ['under', 'కింద'], ['from', 'నుండి'], ['by', 'ద్వారా'], ['on', 'పై'], ['with', 'తో'], ['at', 'వద్ద'],
]
function attach(t: string, suf: string): string {
  t = t.trim()
  if (!t) return suf
  const isTe = /[ఀ-౿]$/.test(t.replace(/\)$/, ''))
  if (suf === '') return isTe ? t.replace(/లు$/, 'ల').replace(/ులు$/, 'ుల') : t
  if (!isTe || /\)$/.test(t)) return t + ' ' + suf
  if (/లు$/.test(t)) return t.replace(/లు$/, 'ల') + (suf.startsWith('కు') ? suf.replace(/^కు/, 'కు') : suf.startsWith(' ') ? suf : suf)
  if (/ం$/.test(t) && suf.startsWith('కు')) return t.replace(/ం$/, 'ానికి') + suf.slice(2)
  return t + suf
}
function tr(seg: string, depth = 0): string {
  const toks = seg.split(/\s+/).filter(Boolean)
  if (depth < 8) {
    const low = toks.map(w => w.toLowerCase())
    for (let i = 1; i < toks.length - 1 || i === toks.length - 1 && /^w\.e\.f/i.test(toks[i]); i++) {
      for (const [c, suf] of CONN) {
        const cw = c.split(' ')
        if (cw.every((w, k) => low[i + k] === w) && i + cw.length < toks.length) {
          let A = toks.slice(0, i).join(' ')
          // "employees promoted under X" -> "X కింద పదోన్నతి పొందిన ఉద్యోగులు": participle moves before its noun
          const pm = A.match(/^(.*\S)\s+(promoted|appointed|transferred|retired|working|posted|deputed|sanctioned|selected|engaged|employed)$/i)
          if (pm) { const tb0 = tr(toks.slice(i + cw.length).join(' ').replace(/^the\s+/i, ''), depth + 1); return (attach(tb0, suf) + ' ' + translateSegment(pm[2]) + ' ' + tr(pm[1], depth + 1)).replace(/\s+/g, ' ').trim() }
          const B = toks.slice(i + cw.length).join(' ').replace(/^the\s+/i, '')
          const tb = tr(B, depth + 1), ta = tr(A, depth + 1)
          return (attach(tb, suf) + ' ' + ta).replace(/\s+/g, ' ').trim()
        }
      }
    }
  }
  return translateSegment(seg)
}

export function toTelugu(text: string | null | undefined): string {
  if (!text) return ''
  const t = text.replace(/\s+/g, ' ').trim().replace(/[.]+$/, '')
    .replace(/\borders?\s*[-–—~]\s*issued\b/gi, 'Orders issued').replace(/\binstructions\s*[-–—~]\s*issued\b/gi, 'Instructions issued')
    .replace(/\s*[-–—~]\s*reg(arding)?\.?$/i, ' Reg').replace(/\s*[-–—~]\s*requested\b/gi, ' Requested')
  // Official subjects are chained with " - "; keep that structure.
  const reg = /\sReg$/.test(t)
  const out = t.replace(/\sReg$/, '').split(/\s+[-–—~]\s+/).map(s => tr(s)).filter(Boolean).join(' – ')
  return reg ? out + ' గురించి' : out
}

export const KIND_TE: Record<string, string> = { GO: 'ప్రభుత్వ ఉత్తర్వు (G.O.)', Memo: 'మెమో', Circular: 'సర్క్యులర్', Proceedings: 'ప్రొసీడింగ్స్', Letter: 'లేఖ', Notification: 'నోటిఫికేషన్', Other: 'పత్రం' }
export const KIND_EN: Record<string, string> = { GO: 'Government Order (G.O.)', Memo: 'Memo', Circular: 'Circular', Proceedings: 'Proceedings', Letter: 'Letter', Notification: 'Notification', Other: 'Document' }

export const fmtD = (d: string | null | undefined) => { if (!d) return ''; const [y, m, dd] = d.slice(0, 10).split('-'); return `${dd}.${m}.${y}` }

export type Doc = { subject_te?: string | null; body_te?: string | null; extracted_text?: string | null; id: string; kind: string; doc_no: string | null; doc_date: string | null; issued_by: string | null; organisation: string | null; subject: string; reference_nos: string | null; category: string | null; file_path: string | null; mime_type: string | null; uploader_name: string | null; created_at: string; uploaded_by: string | null; deleted_at?: string | null; pages?: number | null }

export function messageTe(d: Doc, link: string): string {
  const org = d.organisation ? (ORG_TE[d.organisation] ?? toTelugu(d.organisation)) + ' ' : ''
  const L = [`📢 *${org}${KIND_TE[d.kind] || 'పత్రం'}*`]
  if (d.doc_no || d.doc_date) L.push(`📄 *${d.doc_no || ''}*${d.doc_date ? `  |  📅 తేదీ: ${fmtD(d.doc_date)}` : ''}`)
  if (d.issued_by) L.push(`✍️ జారీ చేసినవారు: ${toTelugu(d.issued_by)}`)
  L.push('', `📝 *విషయం:* ${toTelugu(d.subject)}`)
  L.push(`🔤 _${d.subject.replace(/\s+/g, ' ').trim()}_`)
  if (d.reference_nos) L.push('', `📎 సూచనలు: ${d.reference_nos}`)
  L.push('', `🔗 పూర్తి ప్రతి చూడండి: ${link}`)
  return L.join('\n')
}
export function messageEn(d: Doc, link: string): string {
  const L = [`📢 *${d.organisation ? d.organisation + ' – ' : ''}${KIND_EN[d.kind] || 'Document'}*`]
  if (d.doc_no || d.doc_date) L.push(`📄 *${d.doc_no || ''}*${d.doc_date ? `  |  📅 Date: ${fmtD(d.doc_date)}` : ''}`)
  if (d.issued_by) L.push(`✍️ Issued by: ${d.issued_by}`)
  L.push('', `📝 *Subject:* ${d.subject.replace(/\s+/g, ' ').trim()}`)
  if (d.reference_nos) L.push('', `📎 References: ${d.reference_nos}`)
  L.push('', `🔗 Full copy: ${link}`)
  return L.join('\n')
}

/** Full Telugu message: header, translated subject and the translated text of the order. */
export function messageTeFull(d: Doc, subjectTe: string, bodyTe: string, link: string): string {
  const org = d.organisation ? (ORG_TE[d.organisation] ?? toTelugu(d.organisation)) + ' ' : ''
  const L = [`📢 *${org}${KIND_TE[d.kind] || 'పత్రం'}*`]
  if (d.doc_no || d.doc_date) L.push(`📄 *${d.doc_no || ''}*${d.doc_date ? `  |  📅 తేదీ: ${fmtD(d.doc_date)}` : ''}`)
  if (d.issued_by) L.push(`✍️ జారీ చేసినవారు: ${toTelugu(d.issued_by)}`)
  L.push('', `📝 *విషయం:* ${subjectTe || toTelugu(d.subject)}`)
  if (d.reference_nos) L.push('', `📎 సూచనలు: ${d.reference_nos}`)
  if (bodyTe) L.push('', '━━━━━━━━━━━━━━', '*పూర్తి వివరాలు (తెలుగులో):*', '', bodyTe.trim(), '━━━━━━━━━━━━━━')
  L.push('', `🔗 అసలు ప్రతి (English): ${link}`)
  return L.join('\n')
}
