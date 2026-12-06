// Uses Node's built-in test runner (node --test) - no extra dependencies.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');

process.env.DATA_FILE = path.join(os.tmpdir(), `notes-${Date.now()}.json`);
const app = require('./app');

let server, base;
test.before(async () => {
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const post = (body) => fetch(`${base}/api/notes`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('GET /health returns ok', async () => {
  const res = await fetch(`${base}/health`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).status, 'ok');
});

test('POST /api/notes creates a note and normalises tags', async () => {
  const res = await post({ title: 'Deploy plan', content: 'ECR then ECS', tags: 'AWS, devops, aws', color: 'blue' });
  assert.strictEqual(res.status, 201);
  const n = await res.json();
  assert.deepStrictEqual(n.tags, ['aws', 'devops']);
  assert.strictEqual(n.color, 'blue');
});

test('POST /api/notes rejects empty note', async () => {
  assert.strictEqual((await post({ title: ' ', content: '' })).status, 400);
});

test('page renders and escapes HTML', async () => {
  await post({ title: '<script>alert(1)</script>', content: 'x' });
  const html = await (await fetch(base)).text();
  assert.match(html, /NoteNest/);
  assert.match(html, /Deploy plan/);
  assert.ok(!html.includes('<script>alert(1)</script>'));
});
