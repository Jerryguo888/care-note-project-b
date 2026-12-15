// Short editorial notes tied to the canonical hospital or agency page in services.js.
const PASSAGES = Object.freeze([
  { id: 'h1', topics: ['頭痛'], sourceId: 'headache', text: '記下頭痛的開始時間、持續多久、疼痛位置及伴隨感受，供看診時說明。' },
  { id: 'h2', topics: ['頭痛'], sourceId: 'headache', text: '頭痛日記也可記錄發作前後的情況，以及哪些因素讓疼痛改變。' },
  { id: 'h3', topics: ['頭痛'], sourceId: 'headache', text: '原文說明原發性與次發性頭痛的區別，並介紹偏頭痛和緊縮型頭痛的常見表現。' },
  { id: 'c1', topics: ['咳嗽'], sourceId: 'cough', text: '咳嗽之照護介紹乾咳與有痰的咳嗽，這些差異可作為描述症狀時的參考。' },
  { id: 'c2', topics: ['咳嗽'], sourceId: 'cough', text: '可記下是否反覆咳嗽，以及咳嗽是否影響睡眠或日常活動。' },
  { id: 't1', topics: ['喉嚨痛'], sourceId: 'throat', text: '喉嚨不適可能出現在不同情境，原文介紹長時間用嗓與其他症狀伴隨出現的情況。' },
  { id: 'r1', topics: ['咳嗽', '喉嚨痛'], sourceId: 'respiratory', text: '可一併記下有沒有鼻塞、流鼻水或其他不舒服，方便向醫師說明。' },
  { id: 'g1', topics: ['頭痛', '咳嗽', '喉嚨痛'], sourceId: 'clinic', text: '院方的看診科別導引提供門診診療範圍及掛號入口。' },
]);

export const EDUCATION_TOPICS = Object.freeze(['頭痛', '咳嗽', '喉嚨痛']);
export const EDUCATION_MODES = Object.freeze({
  overview: '衛教重點',
  preparation: '看診準備',
});

export function retrieveEducation(symptom) {
  return PASSAGES.filter(passage => passage.topics.includes(symptom));
}

export function pickEducation(passages, ids) {
  if (!Array.isArray(ids) || ids.length !== 2 || new Set(ids).size !== 2) return null;
  const selected = ids.map(id => passages.find(passage => passage.id === id));
  return selected.every(Boolean) ? selected : null;
}
