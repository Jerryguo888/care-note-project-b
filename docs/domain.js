export const NOT_SURE = '不確定';
export const OTHER_SYMPTOM = '其他不適';
export const SYMPTOMS = Object.freeze(['頭痛', '咳嗽', '喉嚨痛', OTHER_SYMPTOM, NOT_SURE]);
export const EXAMPLES = Object.freeze({
  regular: '這兩天頭很痛，而且有點想吐。',
  urgent: '突然頭很痛，而且講話變得含糊不清。',
});

export const STEPS = ['症狀描述', '確認資訊', '補充資訊', '就醫資訊'];
export const SITES = Object.freeze(['左側頭部', '右側頭部', '整個頭部', '後腦勺', NOT_SURE]);
const symptomTerms = [
  ['噁心', /想吐|反胃|噁心|惡心/g],
  ['嘔吐', /嘔吐|吐了|吐過|吐出|有吐|在吐|吐過了/g],
  ['畏光', /怕光|畏光|光線刺眼/g],
  ['頭暈', /頭暈|暈眩|頭昏/g],
  ['說話不清或單側無力', /口齒不清|口齒變得不清|(?:說話|講話)(?:突然|變得|變|有點|開始)?(?:不清|含糊|不清楚)|(?:單側|一側|單邊|一邊)(?:手腳|手|腳|肢體)?(?:突然)?(?:沒力|無力|抬不起來)/g],
];
const headache = /頭(?:部)?(?:都|也)?(?:很|好|超|有點|在)?[痛疼]|偏頭痛|後腦(?:勺)?(?:很)?痛|太陽穴(?:很)?痛/g;
const urgentHeadache = /(?:突然|猛然|一下子)(?:來了|開始|出現|覺得|就)?(?:非常|很|極)?劇烈(?:的)?頭痛|頭痛(?:突然|一下子)(?:變得|變|就)?(?:非常|極)?劇烈|(?:雷擊般|像被重擊)(?:的)?頭痛/g;
const urgentGeneral = /呼吸困難|喘不過氣|無法呼吸|不能呼吸|呼吸不了|意識不清|突然昏倒|(?:突然|持續)(?:劇烈的?)?胸(?:口)?[痛疼]|胸(?:口)?[痛疼](?:持續|一直不退)/g;
const otherSymptoms = [
  ['咳嗽', /咳嗽|乾咳|濕咳|一直咳|咳不停|咳了/g],
  ['喉嚨痛', /喉嚨(?:很|有點|會|在|刺)?[痛疼]|[咽喉]部?[痛疼]|吞嚥(?:時)?[痛疼]/g],
];

export const QUESTIONS = Object.freeze([
  { key: 'site', label: '疼痛位置', prompt: '頭痛主要在哪裡？', options: SITES },
  { key: 'duration', label: '持續時間', prompt: '這次頭痛持續多久了？', options: ['今天開始', '約 1–3 天', '約 4–7 天', '超過一週', '反覆發作', NOT_SURE] },
  { key: 'associated', label: '伴隨症狀', prompt: '還有其他不舒服嗎？', options: ['噁心', '嘔吐', '畏光', '頭暈', '說話不清或單側無力', '沒有其他症狀', NOT_SURE] },
]);

export const FIELD_LABELS = {
  symptom: '主要症狀', associated: '伴隨症狀', duration: '持續時間', site: '疼痛位置',
};

function polarity(text, index, matchLength) {
  const clause = text.slice(0, index).split(/[，。,；;！？!?、]|但是|但|不過|然而|只是|而且|並且/).at(-1);
  const suffix = text.slice(index + matchLength).split(/[，。,；;！？!?、]|但是|但/)[0];
  if (/(?:不確定|不知道|不清楚|不曉得|不一定)(?:有沒有|有無|是不是|是否|有|會|是)?[^，。]{0,6}$/.test(clause)
      || /^(?:嗎|呢|不確定)/.test(suffix) || /(?:會不會|有沒有|有無|是否)[^，。]{0,4}$/.test(clause)) {
    return 'uncertain';
  }
  return /(?:並無|沒有|否認|從未|未曾|不曾|未出現|不會|不覺得|不是|沒|沒再|無)[^，。]{0,5}$/.test(clause) ? 'absent' : 'present';
}

function recognized(text, pattern) {
  return Array.from(text.matchAll(pattern), match => polarity(text, match.index, match[0].length));
}

function strongest(states) {
  return states.includes('present') ? 'present' : states.includes('absent') ? 'absent' : states[0];
}

const digits = { 一: '1', 兩: '2', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9', 十: '10' };

function durationCount(value) {
  if (/^[0-9]{1,3}$/.test(value)) return Number(value);
  if (Object.hasOwn(digits, value)) return Number(digits[value]);
  const tens = value.match(/^([二三四五六七八九])?十([一二三四五六七八九])?$/);
  if (!tens) return null;
  return 10 * Number(digits[tens[1]] ?? 1) + Number(digits[tens[2]] ?? 0);
}

export function extractSymptoms(input) {
  const text = input.normalize('NFKC').trim();
  const main = strongest(recognized(text, headache));
  const other = otherSymptoms.find(([, pattern]) => recognized(text, pattern).includes('present'))?.[0];
  const location = [
    ['左側頭部', /左(?:側|邊)(?:的)?(?:頭|太陽穴)|頭(?:部)?左(?:側|邊)/g],
    ['右側頭部', /右(?:側|邊)(?:的)?(?:頭|太陽穴)|頭(?:部)?右(?:側|邊)/g],
    ['整個頭部', /整(?:個|顆)?頭|全(?:頭|部頭痛)|兩側頭|雙側頭/g],
    ['後腦勺', /後腦勺?|(?<![\p{L}\p{N}])後頭/gu],
  ].filter(([, pattern]) => recognized(text, pattern).includes('present')).map(([label]) => label);
  const duration = text.match(/([0-9零〇一兩二三四五六七八九十百千萬]+)\s*(?:個)?\s*(天|週|星期|禮拜|小時)/);
  const count = duration ? durationCount(duration[1]) : null;
  const associated = symptomTerms
    .map(([label, pattern]) => ({ label, status: strongest(recognized(text, pattern)) }))
    .filter(entry => entry.status);
  if (!associated.length && /沒(?:有)?其他(?:症狀|不舒服)|沒有伴隨症狀/.test(text)) {
    associated.push({ label: '其他症狀', status: 'absent' });
  }
  const durationText = count > 0
    ? `約 ${count} ${({ 星期: '週', 禮拜: '週' })[duration[2]] ?? duration[2]}`
    : /今天|今早|今晨/.test(text) ? '今天開始' : /反覆|常常|時常/.test(text) ? '反覆發作' : null;
  return {
    fields: {
      symptom: main === 'present' ? '頭痛' : other ?? (main === 'uncertain' ? NOT_SURE : null),
      site: location.join('、') || null,
      duration: durationText,
      associated: associated.length ? associated : null,
    },
    urgent: recognized(text, urgentHeadache).includes('present') || recognized(text, urgentGeneral).includes('present') ||
      associated.some(x => x.label === '說話不清或單側無力' && x.status === 'present'),
  };
}

export function nextQuestion(fields) {
  if (fields.symptom === '咳嗽' || fields.symptom === '喉嚨痛') {
    return fields.duration ? null : { ...QUESTIONS[1], prompt: '這次症狀持續多久了？' };
  }
  if (fields.symptom !== '頭痛') return null;
  return QUESTIONS.find(question => fields[question.key] == null) ?? null;
}

export function summaryFields(fields) {
  return fields.symptom === '頭痛' ? Object.keys(FIELD_LABELS) : ['symptom', 'duration'];
}

export function fieldValue(fields, key) {
  const value = fields[key];
  if (!value) return '待補充';
  if (key !== 'associated') return value;
  return value.map(({ label, status }) => {
    if (label === NOT_SURE) return label;
    if (status === 'absent') return label === '其他症狀' ? '沒有其他症狀' : `沒有${label}`;
    if (status === 'uncertain') return `不確定是否有${label}`;
    return label;
  }).join('、');
}

export function applyAnswer(fields, key, value) {
  let normalized = value || null;
  if (key === 'site') {
    const selected = Array.isArray(value) ? value : (value ?? '').split('、');
    const places = SITES.filter(site => site !== NOT_SURE && selected.includes(site));
    normalized = places.join('、') || (selected.includes(NOT_SURE) ? NOT_SURE : null);
  }
  if (key === 'associated' && value) {
    const absent = value === '沒有其他症狀';
    normalized = [{
      label: absent ? '其他症狀' : value,
      status: absent ? 'absent' : value === NOT_SURE ? 'uncertain' : 'present',
    }];
  }
  return { ...fields, [key]: normalized };
}

export function hasUrgentField(fields) {
  return fields.associated?.some(x => x.label === '說話不清或單側無力' && x.status === 'present') ?? false;
}

export function formatSummary(fields, notes = '') {
  const lines = summaryFields(fields).map(key => `${FIELD_LABELS[key]}：${fieldValue(fields, key)}`);
  return ['CARE NOTE 示範就醫摘要', ...lines, ...(notes ? [`補充：${notes}`] : [])].join('\n');
}
