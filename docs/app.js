import {
  EXAMPLES, FIELD_LABELS, NOT_SURE, OTHER_SYMPTOM, QUESTIONS, SITES, STEPS, SYMPTOMS,
  applyAnswer, extractSymptoms, fieldValue, formatSummary, hasUrgentField, nextQuestion, summaryFields,
} from './domain.js';
import { EDUCATION_MODES, EDUCATION_TOPICS, retrieveEducation } from './education.js';
import { geminiOwnerUid, geminiSiteKey } from './firebase-settings.js';
import * as service from './services.js';

const icons = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  link: '<path d="M13 5h6v6m0-6-8 8m7 0v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  tag: '<path d="M4 4h7l8 8a2 2 0 0 1 0 3l-4 4a2 2 0 0 1-3 0l-8-8V4Z"/><path d="M8 8h.01"/>',
  pulse: '<path d="M3 12h4l3-6 4 12 3-6h4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  book: '<path d="M12 6c-3-2-7-2-9-1v14c2-1 6-1 9 1 3-2 7-2 9-1V5c-2-1-6-1-9 1Zm0 0v14"/>',
  alert: '<path d="m12 4-9 16h18L12 4Zm0 6v4m0 3h.01"/>',
};

const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
const esc = text => String(text ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const view = document.querySelector('#view');
const dialog = document.querySelector('#dialog');
const dialogBody = document.querySelector('#dialog-body');
let geminiAuth;
const state = {
  step: 'input',
  raw: '',
  previousRaw: null,
  fields: {},
  question: null,
  notes: '',
  issue: '',
  feedback: '',
  urgentReturn: 'input',
  account: service.currentAccount(),
  education: null,
  educationTopic: '',
  educationVersion: 0,
  viewingRecords: false,
  selectedRecord: null,
  recordId: null,
};

function button(label, action, variant = '', extra = '') {
  return `<button type="button" class="button ${variant}" data-action="${action}" ${extra}>${label}</button>`;
}

function announce(text) {
  document.querySelector('#announcement').textContent = text;
}

function head(step, heading, description) {
  const progress = step ? `<div class="progress-row">
    <span>${step} / 4　${STEPS[step - 1]}</span>
    <span class="progress-segments" aria-hidden="true">${STEPS.map((_, index) => `<i class="${index < step ? 'on' : ''}"></i>`).join('')}</span>
  </div>` : '';
  return `<header class="screen-head">${progress}<h2 id="screen-title" tabindex="-1">${heading}</h2>${description ? `<p>${description}</p>` : ''}</header>`;
}

function sourceCard(id, detail = '') {
  const item = service.SOURCES[id];
  return `<a class="source-row" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">
    <span class="source-icon">${icon(id === 'urgent' ? 'alert' : 'book')}</span>
    <span><strong>${esc(item.title)}</strong><small>${esc(item.org)}</small>${detail ? `<p>${esc(detail)}</p>` : ''}</span>
    ${icon('link')}
  </a>`;
}

function inputScreen() {
  return `<form id="describe-form" class="screen" novalidate>
    ${head(1, '用一句話描述症狀')}
    <div class="form-stack">
      <div><label class="inline-label" for="symptom">你的症狀描述</label>
      <textarea id="symptom" name="symptom" aria-describedby="input-help${state.issue ? ' input-issue' : ''}" ${state.issue ? 'aria-invalid="true"' : ''} maxlength="240" placeholder="例如：這兩天頭很痛，而且有點想吐。">${esc(state.raw)}</textarea></div>
      <div class="text-meta"><span id="input-help">請使用虛構案例。</span><span id="char-count">${state.raw.length} / 240</span></div>
      ${state.issue ? `<p id="input-issue" class="field-error">${esc(state.issue)}</p>` : ''}
    </div>
    <div class="samples">
      ${button(`${icon('plus')} 帶入頭痛案例`, 'sample', 'button-outline', 'data-case="regular"')}
      ${button('帶入警訊案例', 'sample', '', 'data-case="urgent"')}
    </div>
    <div class="actions"><button class="button button-primary" type="submit">整理症狀</button></div>
  </form>`;
}

const fieldIcons = { symptom: 'tag', associated: 'pulse', duration: 'clock', site: 'pin' };

function checkScreen() {
  return `<div class="screen">
    ${head(2, '確認整理出的資訊')}
    <div class="fields">${summaryFields(state.fields).map(key => `<div class="field-row">
      <i class="field-icon">${icon(fieldIcons[key])}</i>
      <div><span>${FIELD_LABELS[key]}</span><strong>${esc(fieldValue(state.fields, key))}</strong></div>
      ${button('修改', 'edit-field', '', `data-key="${key}" aria-label="修改${FIELD_LABELS[key]}"`)}
    </div>`).join('')}</div>
    <div class="actions">${button('返回描述', 'input', 'button-outline')}${button('確認並繼續', 'continue', 'button-primary')}</div>
  </div>`;
}

function siteOptions(selected = '') {
  const sites = selected.split('、');
  return `<fieldset class="options" data-site-options>
    <legend>疼痛位置（可複選）</legend>
    ${SITES.map(site => `<label class="option">
      <input type="checkbox" name="site" value="${esc(site)}" ${sites.includes(site) ? 'checked' : ''}>
      <span>${esc(site)}</span>
    </label>`).join('')}
  </fieldset>`;
}

function questionScreen() {
  const question = state.question;
  const known = summaryFields(state.fields).filter(key => state.fields[key]);
  const choices = question.key === 'site' ? `${siteOptions()}
    <p id="site-issue" class="field-error" role="alert" hidden>請選擇至少一個位置或「不確定」。</p>` : `<fieldset class="options">
      <legend class="visually-hidden">${question.label}</legend>
      ${question.options.map((option, idx) => `<label class="option">
        <input type="radio" name="answer" value="${esc(option)}" ${idx === 0 ? 'required' : ''}>
        <span>${esc(option)}</span>
      </label>`).join('')}
    </fieldset>`;
  return `<form id="question-form" class="screen">
    ${head(3, question.prompt)}
    <div class="known"><strong>已確認的資訊</strong><div class="chips">${known.map(key => `<span class="chip">${esc(fieldValue(state.fields, key))}</span>`).join('')}</div></div>
    ${choices}
    <div class="actions">${button('返回核對', 'check', 'button-outline')}<button class="button button-primary" type="submit">確認這個答案</button></div>
  </form>`;
}

function summaryCard(fields, notes, editable = false) {
  const rows = summaryFields(fields).map(key => `<dt>${FIELD_LABELS[key]}</dt><dd>${esc(fieldValue(fields, key))}</dd>`).join('');
  return `<section class="summary-card">
    <div class="summary-head"><h3>就醫摘要</h3>${editable ? button('編輯', 'edit-summary') : ''}</div>
    <dl class="summary-list">${rows}${notes ? `<dt>補充</dt><dd>${esc(notes)}</dd>` : ''}</dl>
  </section>`;
}

function educationState() {
  const retrieved = retrieveEducation(state.educationTopic);
  const evidence = state.education?.passages ?? retrieved;
  const status = state.education?.status;
  const sourceIds = new Set(evidence.map(passage => passage.sourceId));
  const cards = [...sourceIds].map(id => sourceCard(id, evidence.filter(passage => passage.sourceId === id)
    .map(passage => passage.text).join(''))).join('');
  const message = {
    loading: '正在整理公開衛教資料。',
    ready: `Gemini · ${EDUCATION_MODES[state.education?.mode]}`,
    unavailable: 'Gemini 暫時無法整理。下方可查閱原始來源。',
  }[status];
  const aiButton = geminiSiteKey && geminiOwnerUid && retrieved.length >= 2
    ? button('用 Gemini 整理來源', 'gemini-education', 'button-outline', status === 'loading' ? 'disabled' : '') : '';
  return `${message ? `<p class="field-help" role="status">${message}</p>` : ''}
    ${aiButton ? `<div class="samples">${aiButton}${status === 'ready' ? button('查看全部來源', 'restore-sources') : ''}</div>` : ''}
    ${retrieved.length ? cards : '<p class="field-help">目前沒有相符的衛教資料，仍可複製摘要或查看院所導引。</p>'}
    ${sourceIds.has('clinic') ? '' : sourceCard('clinic')}`;
}

function resultScreen() {
  return `<div class="screen">
    ${head(4, '看診前可以準備這些')}
    ${summaryCard(state.fields, state.notes, true)}
    <section class="sources">
      <div class="education-head"><h3>衛教檢索</h3>
        <label for="education-topic">主題</label>
        <select id="education-topic">
          <option value="">院所導引</option>
          ${EDUCATION_TOPICS.map(topic => `<option ${state.educationTopic === topic ? 'selected' : ''}>${topic}</option>`).join('')}
        </select>
      </div>
      <div id="education" class="sources">${educationState()}</div>
    </section>
    ${state.feedback ? `<p class="notice" role="status">${esc(state.feedback)}</p>` : ''}
    <div class="actions">
      ${button('重新開始', 'restart')}
      ${button('複製摘要', 'copy', 'button-outline')}
      ${state.fields.symptom === '頭痛' ? button('存到雲端', 'cloud-save', 'button-outline') : ''}
      ${button('儲存紀錄', 'save', 'button-primary')}
    </div>
  </div>`;
}

function urgentContent() {
  return `<div class="urgent-banner">
    ${icon('alert')}
    <h2 id="screen-title" tabindex="-1">請優先查看緊急就醫資訊</h2>
    <p>若出現呼吸困難、意識不清、持續胸痛、突發說話不清、單側肢體無力或前所未有的劇烈頭痛，請立即求助。</p>
  </div>
  <a class="button button-danger" href="tel:119">撥打 119</a>
  ${sourceCard('emergency')}${sourceCard('urgent')}`;
}

function urgentScreen() {
  return `<div class="screen">${urgentContent()}
  <div class="actions">${button('返回修改', 'urgent-back', 'button-outline')}${button('重新開始', 'restart')}</div></div>`;
}

const dateLabel = value => new Intl.DateTimeFormat('zh-TW', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Taipei' }).format(new Date(value));

function recordsScreen() {
  if (!state.account) {
    return `<div class="screen">${head(null, '我的紀錄', '專案擁有者可使用 Google 雲端紀錄。想體驗儲存，可選擇本機示範帳號。')}
      <div class="actions">${button('返回導引', 'close-records')}${button('本機示範帳號', 'login', 'button-outline')}${button('Google 雲端紀錄', 'cloud-records', 'button-primary')}</div>
    </div>`;
  }
  if (state.selectedRecord) {
    const record = state.selectedRecord;
    return `<div class="screen">${head(null, '已儲存的紀錄', `儲存時間 ${esc(dateLabel(record.createdAt))}`)}
      ${summaryCard(record.fields, record.notes)}
      ${state.feedback ? `<p class="notice" role="status">${esc(state.feedback)}</p>` : ''}
      <div class="actions">${button('返回紀錄', 'close-record-detail', 'button-outline')}${button('複製摘要', 'copy', 'button-primary')}</div>
    </div>`;
  }
  let records = [];
  let failure = '';
  try { records = service.listRecords(state.account); } catch { failure = '這個瀏覽器暫時無法讀取紀錄。'; }
  return `<div class="screen">
    ${head(null, '我的紀錄', `目前身分為${service.DEMO_ACCOUNTS[state.account]}。紀錄儲存在這個瀏覽器。`)}
    ${failure ? `<p class="notice notice-warning">${failure}</p>` : ''}
    <div class="record-list">${records.map(record => `<article class="record-row">
      <div><strong>${esc(fieldValue(record.fields, 'symptom'))}摘要</strong><small>${esc(dateLabel(record.createdAt))}</small></div>
      <div class="samples">${button('查看', 'open-record', 'button-outline', `data-id="${esc(record.id)}"`)}
      ${button('刪除', 'remove-record', '', `data-id="${esc(record.id)}"`)}</div>
    </article>`).join('') || (failure ? '' : '<p class="notice">這組示範帳號目前沒有紀錄。</p>')}</div>
    ${state.feedback ? `<p class="notice" role="status">${esc(state.feedback)}</p>` : ''}
    <div class="actions">${button('登出示範帳號', 'logout', 'button-outline')}${button('Google 雲端紀錄', 'cloud-records', 'button-outline')}${button('返回導引', 'close-records', 'button-primary')}</div>
  </div>`;
}

const screens = { input: inputScreen, check: checkScreen, question: questionScreen, result: resultScreen, urgent: urgentScreen };

function render(focus = false) {
  const retainHeading = document.activeElement?.id === 'screen-title';
  const step = ['input', 'check', 'question', 'result'].indexOf(state.step);
  document.querySelector('#side-steps').innerHTML = STEPS.map((label, idx) =>
    `<li ${idx === step && !state.viewingRecords ? 'aria-current="step"' : ''}><span class="step-no">${idx + 1}</span>${label}</li>`).join('');
  document.querySelector('#session-label').textContent = service.DEMO_ACCOUNTS[state.account] ?? '';
  view.innerHTML = state.viewingRecords ? recordsScreen() : screens[state.step]();
  if (focus || retainHeading) view.querySelector('#screen-title')?.focus({ preventScroll: true });
  if (focus && window.innerWidth < 832) view.scrollIntoView({ block: 'nearest' });
}

function go(step, focus = true) {
  state.step = step;
  state.feedback = '';
  render(focus);
}

function renderEducation() {
  const target = view.querySelector('#education');
  if (target) target.innerHTML = educationState();
}

function resetEducation() {
  ++state.educationVersion;
  state.education = null;
}

async function generateEducation(mode) {
  const topic = state.educationTopic;
  if (!geminiOwnerUid || geminiAuth?.currentUser()?.uid !== geminiOwnerUid || !EDUCATION_TOPICS.includes(topic)
      || !Object.hasOwn(EDUCATION_MODES, mode) || state.education?.status === 'loading') return;
  const version = ++state.educationVersion;
  state.education = { status: 'loading' };
  renderEducation();
  let result;
  let timer;
  try {
    const request = import('./gemini.js?v=20261216').then(module => module.summarizeEducation(topic, mode));
    const deadline = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Timed out')), 15000); });
    result = { status: 'ready', mode, passages: await Promise.race([request, deadline]) };
  } catch {
    result = { status: 'unavailable' };
  } finally {
    clearTimeout(timer);
  }
  if (version !== state.educationVersion || state.step !== 'result') return;
  state.education = result;
  renderEducation();
}

function urgentFrom(returnStep) {
  ++state.educationVersion;
  state.urgentReturn = returnStep;
  go('urgent');
}

function continueFlow() {
  if (hasUrgentField(state.fields)) return urgentFrom('check');
  state.question = nextQuestion(state.fields);
  if (state.question) return go('question');
  resetEducation();
  const symptom = state.fields.symptom;
  state.educationTopic = EDUCATION_TOPICS.includes(symptom) ? symptom : '';
  go('result');
}

function report(text) {
  state.feedback = text;
  announce(text);
  render();
}

function openDialog(contents) {
  if (dialog.open) dialog.close();
  dialogBody.innerHTML = contents;
  dialog.showModal();
}

function confirmation(title, message, confirmText, action, extra = '', variant = 'button-primary') {
  openDialog(`<h2 id="dialog-title">${title}</h2><p class="muted">${message}</p><div class="dialog-actions">
    ${button('取消', 'cancel-dialog', 'button-outline')}${button(confirmText, action, variant, extra)}</div>`);
}

function renderGeminiDialog(message = '') {
  const owner = geminiAuth?.currentUser()?.uid === geminiOwnerUid;
  const controls = owner ? Object.entries(EDUCATION_MODES).map(([mode, label]) =>
    button(label, 'confirm-gemini', 'button-outline', `data-mode="${mode}"`)).join('')
    : button('使用 Google 登入', 'gemini-login', 'button-primary', geminiAuth ? '' : 'disabled');
  dialogBody.innerHTML = `<h2 id="dialog-title">Gemini 整理公開衛教</h2>
    <p class="muted">${owner ? '選擇整理方向。Gemini 只會收到公開衛教片段。' : '此功能限專案擁有者使用。'}</p>
    ${message ? `<p class="field-help" role="status">${esc(message)}</p>` : ''}
    <div class="dialog-actions">${button('關閉', 'cancel-dialog')}${controls}</div>`;
}

async function openGeminiDialog() {
  openDialog(`<h2 id="dialog-title">Gemini 整理公開衛教</h2>
    <p role="status">正在檢查登入狀態。</p>
    <div class="dialog-actions">${button('關閉', 'cancel-dialog')}</div>`);
  const heading = dialogBody.querySelector('h2');
  try {
    geminiAuth = await import('./cloud.js?v=20261216');
    await geminiAuth.ready;
    if (dialog.open && heading.isConnected) renderGeminiDialog();
  } catch {
    geminiAuth = null;
    if (dialog.open && heading.isConnected) renderGeminiDialog('目前無法連線至 Google 登入。');
  }
}

function loginDialog(afterSave = false) {
  openDialog(`<h2 id="dialog-title">本機示範帳號</h2>
    <p class="muted">請選示範身分。紀錄只儲存在目前的瀏覽器。</p>
    <div class="account-options">
      ${Object.entries(service.DEMO_ACCOUNTS).map(([id, label]) => button(label, 'choose-account', 'button-outline', `data-account="${id}" data-save="${afterSave}"`)).join('')}
    </div><div class="dialog-actions">${button('取消', 'cancel-dialog')}</div>`);
}

function saveDialog() {
  if (!state.account) return loginDialog(true);
  confirmation('儲存這筆示範紀錄', `摘要將存到目前瀏覽器的${service.DEMO_ACCOUNTS[state.account]}。`, '確認儲存', 'confirm-save');
}

function summaryId() {
  state.recordId ??= globalThis.crypto.randomUUID?.() ?? `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return state.recordId;
}

async function showCloud(draft) {
  try {
    const { openCloudRecords } = await import('./cloud-ui.js?v=20261216-2');
    openCloudRecords(draft);
  } catch {
    confirmation('雲端服務暫時無法開啟', '請稍後重試，或使用瀏覽器內的示範紀錄。', '關閉', 'cancel-dialog');
  }
}

function editField(key) {
  const options = key === 'symptom' ? SYMPTOMS : QUESTIONS.find(item => item.key === key).options;
  const current = fieldValue(state.fields, key);
  const choices = key === 'site' ? siteOptions(state.fields.site ?? '') : `<div><label for="field-option" class="inline-label">${FIELD_LABELS[key]}</label>
      <select id="field-option" name="field">
        <option value="keep">保留目前值（${esc(current)}）</option>
        <option value="">清除欄位</option>
        ${options.map(option => `<option value="${esc(option)}">${esc(option)}</option>`).join('')}
      </select></div>`;
  openDialog(`<h2 id="dialog-title">修改${FIELD_LABELS[key]}</h2>
    <form id="edit-field-form" class="form-stack" data-key="${key}">
      ${choices}
      <div class="dialog-actions">${button('取消', 'cancel-dialog', 'button-outline')}<button class="button button-primary" type="submit">儲存修改</button></div>
    </form>`);
}

async function copySummary() {
  const item = state.selectedRecord ?? state;
  try {
    await navigator.clipboard.writeText(formatSummary(item.fields, item.notes));
    report('已複製就醫摘要。');
  } catch {
    openDialog(`<h2 id="dialog-title">複製就醫摘要</h2>
    <p class="muted">請選取並複製下方文字。</p><textarea aria-label="可複製的摘要" readonly>${esc(formatSummary(item.fields, item.notes))}</textarea>
    <div class="dialog-actions">${button('關閉', 'cancel-dialog', 'button-outline')}</div>`);
    const textarea = dialogBody.querySelector('textarea');
    textarea.focus();
    textarea.select();
  }
}

document.addEventListener('submit', event => {
  const form = event.target;
  event.preventDefault();
  const data = new FormData(form);
  if (form.id === 'describe-form') {
    if (!state.raw.trim()) {
      state.issue = '請輸入症狀描述，或帶入一個虛構案例。';
      render();
      document.querySelector('#symptom').focus();
      return;
    }
    state.issue = '';
    const analysis = extractSymptoms(state.raw);
    if (analysis.urgent) return urgentFrom('input');
    if (state.raw !== state.previousRaw) {
      state.fields = { ...analysis.fields, symptom: analysis.fields.symptom ?? OTHER_SYMPTOM };
      state.previousRaw = state.raw;
      state.recordId = null;
      state.notes = analysis.fields.symptom === '頭痛' ? '' : state.raw.trim();
    }
    go('check');
  }
  if (form.id === 'question-form') {
    const key = state.question.key;
    const value = key === 'site' ? data.getAll('site') : data.get('answer');
    if (key === 'site' && !value.length) {
      const first = form.querySelector('input[name="site"]');
      form.querySelector('#site-issue').hidden = false;
      first.setAttribute('aria-describedby', 'site-issue');
      first.focus();
      return;
    }
    state.fields = applyAnswer(state.fields, key, value);
    continueFlow();
  }
  if (form.id === 'edit-field-form') {
    const key = form.dataset.key;
    const value = key === 'site' ? data.getAll('site') : data.get('field');
    if (value !== 'keep') state.fields = applyAnswer(state.fields, key, value);
    dialog.close();
    if (hasUrgentField(state.fields)) urgentFrom('check');
    else go('check');
  }
  if (form.id === 'notes-form') {
    const notes = String(data.get('notes') ?? '').trim();
    dialog.close();
    if (extractSymptoms(notes).urgent) return urgentFrom('result');
    state.notes = notes;
    report('已更新摘要。');
  }
});

document.addEventListener('change', event => {
  const input = event.target;
  if (input.id === 'education-topic') {
    state.educationTopic = EDUCATION_TOPICS.includes(input.value) ? input.value : '';
    resetEducation();
    renderEducation();
    return;
  }
  const group = input.closest('[data-site-options]');
  if (!group || input.name !== 'site' || !input.checked) return;
  const choices = group.querySelectorAll('input[name="site"]');
  for (const choice of choices) {
    if (choice !== input && (input.value === NOT_SURE || choice.value === NOT_SURE)) choice.checked = false;
  }
  const issue = input.form.querySelector('#site-issue');
  if (issue) {
    issue.hidden = true;
    choices[0].removeAttribute('aria-describedby');
  }
});

document.addEventListener('input', event => {
  if (event.target.id !== 'symptom') return;
  state.raw = event.target.value;
  if (state.issue) {
    state.issue = '';
    document.querySelector('#input-issue')?.remove();
    event.target.setAttribute('aria-describedby', 'input-help');
    event.target.removeAttribute('aria-invalid');
  }
  document.querySelector('#char-count').textContent = `${state.raw.length} / 240`;
});

const actions = {
  sample(control) {
    state.raw = EXAMPLES[control.dataset.case];
    state.issue = '';
    go('input', false);
    document.querySelector('#symptom').focus();
  },
  input: () => go('input'),
  check: () => go('check'),
  continue: continueFlow,
  'gemini-education': openGeminiDialog,
  async 'gemini-login'(control) {
    control.disabled = true;
    try {
      await geminiAuth.login();
      if (dialog.open && control.isConnected) renderGeminiDialog(geminiAuth.currentUser()?.uid === geminiOwnerUid
        ? '' : '這個 Google 帳號沒有 Gemini 使用權限。');
    } catch (error) {
      if (dialog.open && control.isConnected) renderGeminiDialog(geminiAuth.googleLoginMessage(error));
    }
  },
  'restore-sources'() { resetEducation(); renderEducation(); },
  'confirm-gemini'(control) {
    dialog.close();
    void generateEducation(control.dataset.mode);
  },
  'edit-field': control => editField(control.dataset.key),
  'edit-summary'() {
    openDialog(`<h2 id="dialog-title">編輯就醫摘要</h2>
      <form id="notes-form" class="form-stack">
        <div><label class="inline-label" for="notes">補充重點</label><textarea id="notes" name="notes" maxlength="240">${esc(state.notes)}</textarea></div>
        <div class="dialog-actions">${button('返回核對欄位', 'edit-result-fields', 'button-outline')}<button class="button button-primary" type="submit">儲存摘要修改</button></div>
      </form>`);
  },
  'edit-result-fields'() { dialog.close(); go('check'); },
  'emergency-info'() {
    openDialog(`<h2 id="dialog-title">緊急就醫資訊</h2>${urgentContent().replace('id="screen-title"', '')}
      <div class="dialog-actions">${button('關閉', 'cancel-dialog', 'button-outline')}</div>`);
  },
  'urgent-back': () => go(state.urgentReturn),
  restart() {
    ++state.educationVersion;
    Object.assign(state, { raw: '', previousRaw: null, fields: {}, notes: '', issue: '', recordId: null });
    go('input');
  },
  records() {
    Object.assign(state, { viewingRecords: true, selectedRecord: null, feedback: '' });
    render(true);
  },
  'close-records'() {
    Object.assign(state, { viewingRecords: false, selectedRecord: null, feedback: '' });
    render(true);
  },
  'close-record-detail'() { state.selectedRecord = null; state.feedback = ''; render(true); },
  login: () => loginDialog(),
  'cancel-dialog': () => dialog.close(),
  'choose-account'(control) {
    dialog.close();
    try { state.account = service.signIn(control.dataset.account); }
    catch { return report('此瀏覽器無法建立模擬登入狀態。'); }
    state.feedback = '';
    render(true);
    if (control.dataset.save === 'true') saveDialog();
  },
  logout() {
    confirmation('登出示範帳號？', '這個瀏覽器的示範紀錄會保留。', '確認登出示範帳號', 'confirm-logout');
  },
  'confirm-logout'() {
    dialog.close();
    try { service.signOut(); }
    catch { return report('此瀏覽器無法清除模擬登入狀態。'); }
    Object.assign(state, { account: null, selectedRecord: null, feedback: '' });
    render(true);
  },
  copy: copySummary,
  save: saveDialog,
  'cloud-records': () => { void showCloud(); },
  'cloud-save': () => { void showCloud({ id: summaryId(), fields: state.fields }); },
  'confirm-save'() {
    dialog.close();
    if (state.step !== 'result' || state.viewingRecords) return;
    try {
      service.saveRecord(state.account, {
        id: summaryId(), schemaVersion: 1, fields: state.fields, notes: state.notes,
        sourceIds: [...new Set(['clinic', ...retrieveEducation(state.fields.symptom).map(passage => passage.sourceId)])],
      });
      report('已儲存。你可以在「我的紀錄」查看。');
    } catch { report('無法儲存於此瀏覽器。仍可複製摘要。'); }
  },
  'open-record'(control) {
    try { state.selectedRecord = service.listRecords(state.account).find(item => item.id === control.dataset.id) ?? null; }
    catch { return report('目前無法開啟此紀錄。'); }
    state.feedback = '';
    render(true);
  },
  'remove-record'(control) {
    confirmation('刪除這筆紀錄', '這筆示範摘要會從目前瀏覽器的帳號紀錄移除。', '確認刪除', 'confirm-remove',
      `data-id="${esc(control.dataset.id)}"`, 'button-danger');
  },
  'confirm-remove'(control) {
    const id = control.dataset.id;
    dialog.close();
    try { service.deleteRecord(state.account, id); report('已刪除這筆紀錄。'); }
    catch { report('目前無法刪除這筆紀錄。'); }
  },
};

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (control) actions[control.dataset.action]?.(control);
});

render();
