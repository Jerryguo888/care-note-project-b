import { formatSummary } from './domain.js';

const dialog = document.querySelector('#cloud-dialog');
const dates = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Taipei' });

function button(text, handler, style = 'button-outline') {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = `button ${style}`;
  element.textContent = text;
  element.addEventListener('click', handler);
  return element;
}

export function openCloudRecords(draft) {
  if (dialog.open) return;
  const signInNote = '限專案擁有者使用。請選擇已授權的 Google 帳號。';
  dialog.innerHTML = `<h2 id="cloud-title">Google 雲端紀錄</h2>
    <p class="muted" id="cloud-description">${signInNote}</p>
    <div id="cloud-content" class="record-list"></div>
    <p id="cloud-status" class="field-help" role="status">正在連線。</p>
    <div id="cloud-actions" class="dialog-actions"></div>`;
  dialog.showModal();

  const description = dialog.querySelector('#cloud-description');
  const content = dialog.querySelector('#cloud-content');
  const status = dialog.querySelector('#cloud-status');
  const actions = dialog.querySelector('#cloud-actions');
  const close = () => dialog.close();
  const closeButton = button('關閉雲端紀錄', close);
  let pending = draft;
  let service;

  function controls(...buttons) {
    actions.replaceChildren(closeButton, ...buttons);
  }

  async function run(operation, fallback) {
    for (const element of dialog.querySelectorAll('button')) element.disabled = element !== closeButton;
    status.textContent = '正在處理。';
    try { await operation(); }
    catch (error) {
      status.textContent = typeof fallback === 'function' ? fallback(error) : fallback;
    } finally {
      for (const element of [...content.querySelectorAll('button'), ...actions.querySelectorAll('button')]) element.disabled = false;
    }
  }

  function recordRow(record, uid) {
    const row = document.createElement('article');
    row.className = 'record-row';
    const detail = document.createElement('details');
    const label = document.createElement('summary');
    label.textContent = `頭痛摘要 · ${dates.format(record.createdAt.toDate())}`;
    const summary = document.createElement('p');
    summary.textContent = formatSummary(record.fields);
    detail.append(label, summary);
    const confirm = button('確認刪除雲端紀錄', () => run(async () => {
      await service.removeSummary(uid, record.id);
      await render('已刪除雲端紀錄。');
    }, '無法刪除雲端紀錄，請重試。'), 'button-danger');
    const remove = button('刪除雲端紀錄', () => { remove.replaceWith(confirm); confirm.focus(); });
    row.append(detail, remove);
    return row;
  }

  async function render(message = '') {
    if (!dialog.open || !content.isConnected) return;
    const user = service.currentUser();
    content.replaceChildren();
    status.textContent = message;
    if (!user) {
      description.textContent = signInNote;
      controls(button('使用 Google 登入', () => run(async () => {
        await service.login();
        await render();
      }, service.googleLoginMessage), 'button-primary'));
      return;
    }

    description.textContent = '請使用虛構案例。雲端只儲存核對後的固定欄位，原始描述及補充文字留在目前瀏覽器。';
    const logout = button('登出 Google', () => {
      const previousStatus = status.textContent;
      status.textContent = '要登出 CARE NOTE 的 Google 帳號嗎？雲端紀錄會保留。';
      const cancel = button('取消登出', () => {
        status.textContent = previousStatus;
        controls(...buttons);
        logout.focus();
      });
      const confirm = button('確認登出 Google', () => run(async () => {
        await service.logout();
        await render('已登出 Google。');
      }, '無法登出 Google，請重試。'), 'button-primary');
      controls(cancel, confirm);
      cancel.focus();
    });
    const reload = button('重新讀取', () => run(render, '雲端紀錄暫時無法讀取。'));
    const buttons = [reload, logout];
    if (pending) buttons.push(button('確認存到雲端', () => run(async () => {
      await service.saveSummary(user.uid, pending);
      pending = null;
      await render('已儲存雲端紀錄。');
    }, '雲端儲存未完成，請重試。'), 'button-primary'));
    controls(...buttons);

    try {
      const records = await service.listSummaries(user.uid);
      if (service.currentUser()?.uid !== user.uid) return;
      content.replaceChildren(...records.map(record => recordRow(record, user.uid)));
      if (!records.length) content.textContent = '這個 Google 帳號目前沒有雲端紀錄。';
    } catch {
      status.textContent = `${message}雲端紀錄暫時無法讀取。`;
    }
  }

  controls();
  void import('./cloud.js?v=20261216').then(async module => {
    service = module;
    await module.ready;
    await render();
  }).catch(error => {
    status.textContent = service && error?.code
      ? service.googleLoginMessage(error) : '目前無法連線至 Firebase，請稍後重試。';
  });
}
