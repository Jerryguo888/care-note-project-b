import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js';
import { firebaseConfig, geminiSiteKey } from './firebase-settings.js';
import { pickEducation } from './education.js';

const app = initializeApp(firebaseConfig);
initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(geminiSiteKey) });
const ai = getAI(app, { backend: new GoogleAIBackend() });

export async function summarizeEducation(passages) {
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
  // Only public, prewritten passages are passed to this function.
  const evidence = passages.map(({ id, text }) => ({ id, text }));
  const { response } = await model.generateContent([
    '這是成人課堂展示。從公開衛教片段選兩個不同 ID，組成閱讀順序。優先選可協助整理看診資訊的內容。只回傳兩個 ID，不新增診斷、治療或個人建議。',
    JSON.stringify(evidence),
  ].join('\n'));
  const result = pickEducation(passages, JSON.parse(response.text()).ids);
  if (!result) throw new Error('Unexpected Gemini passage IDs');
  return result;
}
