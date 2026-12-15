import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js';
import { firebaseConfig, geminiOwnerUid, geminiSiteKey } from './firebase-settings.js';
import { currentUser, ready } from './cloud.js?v=20261216';
import { pickEducation, retrieveEducation } from './education.js';

const app = initializeApp(firebaseConfig);
initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(geminiSiteKey) });
const ai = getAI(app, { backend: new GoogleAIBackend() });

const instructions = {
  overview: '優先挑選說明症狀與衛教原文重點的片段。',
  preparation: '優先挑選看診前可記錄與說明的細節。',
};

export async function summarizeEducation(topic, mode) {
  await ready;
  if (!geminiOwnerUid || currentUser()?.uid !== geminiOwnerUid || !Object.hasOwn(instructions, mode)) {
    throw new Error('Gemini owner access is required');
  }
  const passages = retrieveEducation(topic);
  if (passages.length < 2) throw new Error('No matching public passages');
  const model = getGenerativeModel(ai, {
    model: 'gemini-3.5-flash-lite',
    generationConfig: {
      maxOutputTokens: 512,
      responseMimeType: 'application/json',
      responseSchema: Schema.object({ properties: {
        ids: Schema.array({ items: Schema.enumString({ enum: passages.map(passage => passage.id) }) }),
      } }),
      temperature: 0,
    },
  }, { timeout: 12000 });
  // Look up the reviewed corpus locally so input text and notes never enter the request.
  const evidence = passages.map(({ id, text }) => ({ id, text }));
  const { response } = await model.generateContent([
    '這是成人課堂展示。從公開衛教片段選兩個不同 ID，組成閱讀順序。只回傳兩個 ID，不新增診斷、治療或個人建議。',
    instructions[mode],
    JSON.stringify(evidence),
  ].join('\n'));
  const result = pickEducation(passages, JSON.parse(response.text()).ids);
  if (!result) throw new Error('Unexpected Gemini passage IDs');
  return result;
}
