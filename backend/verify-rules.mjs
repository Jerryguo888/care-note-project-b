import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const project = 'demo-care-note';
const auth = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const documents = `http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;
const password = randomUUID();
const json = { 'Content-Type': 'application/json' };

async function account(label) {
  const response = await fetch(`${auth}/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: json,
    body: JSON.stringify({ email: `${label}-${randomUUID()}@example.test`, password, returnSecureToken: true }),
  });
  assert.equal(response.status, 200, 'Could not create disposable emulator account');
  return response.json();
}

const stringValue = value => ({ stringValue: value });
const fields = {
  schemaVersion: { integerValue: '1' },
  fields: { mapValue: { fields: {
    symptom: stringValue('頭痛'), site: stringValue('左側頭部'), duration: stringValue('約 13 天'),
    associated: { arrayValue: { values: [{ mapValue: { fields: {
      label: stringValue('噁心'), status: stringValue('present'),
    } } }] } },
  } } },
  sourceIds: { arrayValue: { values: [stringValue('headache'), stringValue('clinic')] } },
};

function request(path, method, user, body) {
  const headers = user ? { ...json, Authorization: `Bearer ${user.idToken}` } : json;
  return fetch(`${documents}${path}`, { method, headers, body: body && JSON.stringify(body) });
}

const a = await account('a');
const b = await account('b');
const id = randomUUID();
const relativePath = `/users/${a.localId}/summaries/${id}`;
const name = `projects/${project}/databases/(default)/documents${relativePath}`;
const write = (user, data = fields, create = false) => request(':commit', 'POST', user, {
  writes: [{ update: { name, fields: data },
    ...(create ? { updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] } : {}) }],
});

try {
  assert.equal((await write(a, fields, true)).status, 200, 'Owner can create a valid summary');
  const original = await (await request(relativePath, 'GET', a)).json();
  const createdAt = original.fields.createdAt;
  assert.equal((await write(a, { ...fields, createdAt })).status, 200, 'Owner can update while keeping createdAt');
  assert.deepEqual((await (await request(relativePath, 'GET', a)).json()).fields.createdAt, createdAt);
  const withSite = site => ({ ...fields, createdAt, fields: { mapValue: {
    fields: { ...fields.fields.mapValue.fields, site: stringValue(site) },
  } } });
  const combinedSite = '左側頭部、右側頭部、整個頭部、後腦勺';
  assert.equal((await write(a, withSite(combinedSite))).status, 200, 'Owner can store multiple sites');
  const combined = await (await request(relativePath, 'GET', a)).json();
  assert.equal(combined.fields.fields.mapValue.fields.site.stringValue, combinedSite);
  for (const invalid of ['左側頭部、左側頭部', '左側頭部、不確定', '未知位置', '後腦勺、']) {
    assert.equal((await write(a, withSite(invalid))).status, 403, `Invalid site rejected: ${invalid}`);
  }
  assert.equal((await write(a, { ...fields, createdAt, notes: stringValue('Fictional text') })).status, 403);
  assert.equal((await write(a, { ...fields, createdAt: { timestampValue: '2026-01-01T00:00:00Z' } })).status, 403);
  assert.equal((await request(relativePath, 'GET')).status, 403, 'Anonymous read denied');
  assert.equal((await request(relativePath, 'GET', b)).status, 403, 'Cross-account read denied');
  assert.equal((await request(`/users/${a.localId}/summaries`, 'GET', b)).status, 403, 'Cross-account list denied');
  assert.equal((await write(b, { ...fields, createdAt })).status, 403, 'Cross-account write denied');
  assert.equal((await request(relativePath, 'DELETE', b)).status, 403, 'Cross-account delete denied');
  assert.equal((await request(relativePath, 'DELETE', a)).status, 200, 'Owner can delete');
  assert.equal((await request(relativePath, 'GET', a)).status, 404, 'Test summary was removed');
  console.log('PASS Firestore emulator: owner CRUD, timestamps, field constraints, anonymous/cross-account denial, cleanup');
} finally {
  await request(relativePath, 'DELETE', a);
  await Promise.all([a, b].map(user => fetch(`${auth}/accounts:delete?key=demo-key`, {
    method: 'POST', headers: json, body: JSON.stringify({ idToken: user.idToken }),
  })));
}
