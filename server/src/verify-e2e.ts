import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from './index.js';

// Minimal 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function req(
  baseUrl: string,
  path: string,
  opts: RequestInit & { cookie?: string } = {},
) {
  const { cookie, ...init } = opts;
  const headers: Record<string, string> = {
    ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const setCookie = res.headers.get('set-cookie');
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, setCookie, json };
}

async function run() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = createApp();
  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Auth
    const regAlice = await req(baseUrl, '/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username: 'alice_1', password: 'password123' }),
    });
    assert.equal(regAlice.status, 201);
    const aliceCookie = regAlice.setCookie!.split(';')[0]!;

    const regBob = await req(baseUrl, '/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username: 'bob_2', password: 'password123' }),
    });
    assert.equal(regBob.status, 201);
    const bobCookie = regBob.setCookie!.split(';')[0]!;

    const badLogin = await req(baseUrl, '/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'alice_1', password: 'wrongpassword' }),
    });
    assert.equal(badLogin.status, 401);

    const meAlice = await req(baseUrl, '/auth/me', { cookie: aliceCookie });
    assert.equal(meAlice.status, 200);

    // 2. Hierarchy
    const subRes = await req(baseUrl, '/subjects', {
      method: 'POST',
      cookie: aliceCookie,
      body: JSON.stringify({ name: 'Physics' }),
    });
    assert.equal(subRes.status, 201);
    const subjectId = (subRes.json as { subject: { id: string } }).subject.id;

    const unitRes = await req(baseUrl, `/subjects/${subjectId}/units`, {
      method: 'POST',
      cookie: aliceCookie,
      body: JSON.stringify({ name: 'Quantum Mechanics' }),
    });
    assert.equal(unitRes.status, 201);
    const unitId = (unitRes.json as { unit: { id: string } }).unit.id;

    const topicRes = await req(baseUrl, `/units/${unitId}/topics`, {
      method: 'POST',
      cookie: aliceCookie,
      body: JSON.stringify({ name: 'Wave Function', type: 'NOTES' }),
    });
    assert.equal(topicRes.status, 201);
    const topicId = (topicRes.json as { topic: { id: string } }).topic.id;

    const pyqRes = await req(baseUrl, `/units/${unitId}/topics`, {
      method: 'POST',
      cookie: aliceCookie,
      body: JSON.stringify({ name: '2024 PYQ', type: 'PYQ' }),
    });
    assert.equal(pyqRes.status, 201);
    const pyqTopicId = (pyqRes.json as { topic: { id: string } }).topic.id;

    // 3. Page & Optimistic Concurrency (409)
    const getPage = await req(baseUrl, `/topics/${topicId}/page`, { cookie: aliceCookie });
    assert.equal(getPage.status, 200);

    const putPage = await req(baseUrl, `/topics/${topicId}/page`, {
      method: 'PUT',
      cookie: aliceCookie,
      body: JSON.stringify({
        baseVersion: 1,
        content: {
          version: 1,
          ink: 'blue',
          paper: 'ruled',
          floating: [],
          blocks: [
            {
              id: 'b1',
              color: '#fff3b0',
              content: {
                type: 'doc',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Schrodinger equation' }] }],
              },
            },
          ],
        },
      }),
    });
    assert.equal(putPage.status, 200);
    assert.equal((putPage.json as { page: { version: number } }).page.version, 2);

    const conflictPage = await req(baseUrl, `/topics/${topicId}/page`, {
      method: 'PUT',
      cookie: aliceCookie,
      body: JSON.stringify({
        baseVersion: 1,
        content: { version: 1, blocks: [], floating: [], ink: 'black', paper: 'ruled' },
      }),
    });
    assert.equal(conflictPage.status, 409);

    // 4. Q&A & PYQ
    const getQa = await req(baseUrl, `/topics/${pyqTopicId}/qa`, { cookie: aliceCookie });
    assert.equal(getQa.status, 200);
    const putQa = await req(baseUrl, `/topics/${pyqTopicId}/qa`, {
      method: 'PUT',
      cookie: aliceCookie,
      body: JSON.stringify({
        baseVersion: 1,
        content: {
          version: 1,
          floating: [],
          items: [
            {
              id: 'q1',
              tag: 'PYQ 2024',
              question: {
                color: '#f9d6d5',
                content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'State uncertainty principle' }] }] },
              },
              answer: {
                color: '#d4efd2',
                content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'dx * dp >= hbar/2' }] }] },
              },
            },
          ],
        },
      }),
    });
    assert.equal(putQa.status, 200);

    // 5. Upload
    const form = new FormData();
    form.append('file', new Blob([TINY_PNG], { type: 'image/png' }), 'test.png');
    const upRes = await req(baseUrl, '/uploads', {
      method: 'POST',
      cookie: aliceCookie,
      body: form,
    });
    assert.equal(upRes.status, 201);
    const uploadId = (upRes.json as { id: string }).id;

    const getUp = await req(baseUrl, `/uploads/${uploadId}`, { cookie: aliceCookie });
    assert.equal(getUp.status, 200);
    assert.equal(getUp.headers.get('x-content-type-options'), 'nosniff');

    // 6. Sharing & Security (403 on viewer mutation, revoke works)
    const shareRes = await req(baseUrl, '/shares', {
      method: 'POST',
      cookie: aliceCookie,
      body: JSON.stringify({ username: 'bob_2', scopeType: 'TOPIC', scopeId: topicId }),
    });
    assert.equal(shareRes.status, 201);
    const shareId = (shareRes.json as { share: { id: string } }).share.id;

    const bobTree = await req(baseUrl, '/shared/tree', { cookie: bobCookie });
    assert.equal(bobTree.status, 200);
    assert.equal((bobTree.json as { groups: unknown[] }).groups.length, 1);

    const bobReadPage = await req(baseUrl, `/shared/topics/${topicId}/page`, { cookie: bobCookie });
    assert.equal(bobReadPage.status, 200);
    assert.equal((bobReadPage.json as { page: { readOnly: boolean } }).page.readOnly, true);

    const bobReadUpload = await req(baseUrl, `/uploads/${uploadId}`, { cookie: bobCookie });
    assert.equal(bobReadUpload.status, 200);

    // Viewer MUST be blocked from mutating
    const bobWritePage = await req(baseUrl, `/topics/${topicId}/page`, {
      method: 'PUT',
      cookie: bobCookie,
      body: JSON.stringify({ baseVersion: 2, content: {} }),
    });
    assert.equal(bobWritePage.status, 403);

    const bobPatchTopic = await req(baseUrl, `/topics/${topicId}`, {
      method: 'PATCH',
      cookie: bobCookie,
      body: JSON.stringify({ name: 'Hacked' }),
    });
    assert.equal(bobPatchTopic.status, 404); // Not owned by bob

    // Revoke share
    const revokeRes = await req(baseUrl, `/shares/${shareId}`, {
      method: 'DELETE',
      cookie: aliceCookie,
    });
    assert.equal(revokeRes.status, 204);

    const bobAfterRevoke = await req(baseUrl, `/shared/topics/${topicId}/page`, { cookie: bobCookie });
    assert.equal(bobAfterRevoke.status, 403);

    // 7. Search
    const searchRes = await req(baseUrl, '/search?q=Schrodinger', { cookie: aliceCookie });
    assert.equal(searchRes.status, 200);
    assert.equal((searchRes.json as { results: unknown[] }).results.length, 1);

    // 8. Trash + Cascading Delete
    const delSub = await req(baseUrl, `/subjects/${subjectId}`, {
      method: 'DELETE',
      cookie: aliceCookie,
    });
    assert.equal(delSub.status, 204);

    const trashList = await req(baseUrl, '/trash', { cookie: aliceCookie });
    assert.equal(trashList.status, 200);
    assert.ok((trashList.json as { items: unknown[] }).items.length >= 3);

    const permDel = await req(baseUrl, `/trash/subject/${subjectId}`, {
      method: 'DELETE',
      cookie: aliceCookie,
    });
    assert.equal(permDel.status, 204);

    console.log('ALL E2E CHECKS PASSED SUCCESSFULLY!');
  } finally {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
  }
}

run().catch((err) => {
  console.error('E2E verification failed:', err);
  process.exit(1);
});
