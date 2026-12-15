export const SOURCES = Object.freeze({
  headache: {
    org: '臺北榮民總醫院',
    title: '頭痛之照護',
    url: 'https://ihealth.vghtpe.gov.tw/media/347',
  },
  cough: {
    org: '臺北榮民總醫院',
    title: '咳嗽之照護',
    url: 'https://ihealth.vghtpe.gov.tw/media/394',
  },
  throat: {
    org: '衛生福利部食品藥物管理署',
    title: '喉嚨不適的常見情境',
    url: 'https://www.fda.gov.tw/TC/includes/GetFile.ashx?id=f639264593903041182#page=2',
  },
  respiratory: {
    org: '臺北榮民總醫院臺東分院',
    title: '上呼吸道感染護理',
    url: 'https://org.vghtpe.gov.tw/vhtt/freePage/-1/47',
  },
  clinic: {
    org: '國立成功大學醫學院附設醫院',
    title: '看診科別導引',
    url: 'https://opd.hosp.ncku.edu.tw/var/file/26/1026/img/symptom_guide.html',
  },
  urgent: {
    org: '衛生福利部國民健康署',
    title: '中風徵兆與緊急就醫',
    url: 'https://www.hpa.gov.tw/Pages/Detail.aspx?nodeid=5020&pid=20433',
  },
  emergency: {
    org: '內政部消防署',
    title: '緊急救護與 119',
    url: 'https://www.nfa.gov.tw/cht/?code=list&ids=66',
  },
});
export const DEMO_ACCOUNTS = Object.freeze({
  a: '示範帳號 A',
  b: '示範帳號 B',
});

const SESSION_KEY = 'care-note:w13:account';
const recordKey = account => `care-note:w13:records:${account}`;

export function currentAccount() {
  try {
    const account = sessionStorage.getItem(SESSION_KEY);
    return Object.hasOwn(DEMO_ACCOUNTS, account) ? account : null;
  } catch {
    return null;
  }
}

export function signIn(account) {
  if (!Object.hasOwn(DEMO_ACCOUNTS, account)) throw new Error('無法使用此示範帳號。');
  sessionStorage.setItem(SESSION_KEY, account);
  return account;
}

export function signOut() {
  sessionStorage.removeItem(SESSION_KEY);
}

function requireAccount(account) {
  if (!account || currentAccount() !== account) throw new Error('請先使用示範帳號登入。');
}

export function listRecords(account) {
  requireAccount(account);
  const data = JSON.parse(localStorage.getItem(recordKey(account)) ?? '[]');
  return Array.isArray(data) ? data.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
}

export function saveRecord(account, record) {
  const records = listRecords(account);
  const existing = records.find(item => item.id === record.id);
  const next = { ...record, createdAt: existing?.createdAt ?? new Date().toISOString() };
  localStorage.setItem(recordKey(account), JSON.stringify([next, ...records.filter(item => item.id !== record.id)]));
}

export function deleteRecord(account, id) {
  const records = listRecords(account).filter(item => item.id !== id);
  localStorage.setItem(recordKey(account), JSON.stringify(records));
}
