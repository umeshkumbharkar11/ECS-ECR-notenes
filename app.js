const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'notes.json');
const VERSION = process.env.APP_VERSION || 'dev';
const COLORS = ['default', 'yellow', 'green', 'blue', 'pink', 'purple'];

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// ---------- tiny JSON-file store ----------
let notes = [];
try { notes = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { notes = []; }
function save() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(notes, null, 2));
  } catch (e) { console.error('save failed:', e.message); }
}

function parseTags(raw) {
  return [...new Set(
    (raw || '').toString().split(',')
      .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-_ ]/g, '').slice(0, 20))
      .filter(Boolean)
  )].slice(0, 6);
}
function clean(body) {
  return {
    title: (body.title || '').toString().trim().slice(0, 100),
    content: (body.content || '').toString().slice(0, 5000),
    tags: parseTags(body.tags),
    color: COLORS.includes(body.color) ? body.color : 'default',
  };
}
const words = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

// ---------- routes ----------
app.get('/', (req, res) => {
  const q = (req.query.q || '').toString().trim().toLowerCase();
  const tag = (req.query.tag || '').toString().trim().toLowerCase();
  let list = notes.slice();
  if (q) list = list.filter((n) => (n.title + ' ' + n.content).toLowerCase().includes(q));
  if (tag) list = list.filter((n) => n.tags.includes(tag));
  list.sort((a, b) => b.pinned - a.pinned || b.updatedAt - a.updatedAt);
  const allTags = [...new Set(notes.flatMap((n) => n.tags))].sort();
  res.render('index', {
    notes: list,
    pinned: list.filter((n) => n.pinned),
    others: list.filter((n) => !n.pinned),
    q, tag, allTags, colors: COLORS,
    total: notes.length,
    totalWords: notes.reduce((s, n) => s + words(n.content), 0),
    version: VERSION,
  });
});

app.post('/notes', (req, res) => {
  const n = clean(req.body);
  if (!n.title && !n.content.trim()) return res.redirect('/');
  const now = Date.now();
  notes.push({ id: crypto.randomUUID(), ...n, pinned: false, createdAt: now, updatedAt: now });
  save();
  res.redirect('/');
});

app.get('/notes/:id/edit', (req, res) => {
  const note = notes.find((n) => n.id === req.params.id);
  if (!note) return res.redirect('/');
  res.render('edit', { note, colors: COLORS, version: VERSION });
});

app.post('/notes/:id', (req, res) => {
  const note = notes.find((n) => n.id === req.params.id);
  if (note) { Object.assign(note, clean(req.body), { updatedAt: Date.now() }); save(); }
  res.redirect('/');
});

app.post('/notes/:id/pin', (req, res) => {
  const note = notes.find((n) => n.id === req.params.id);
  if (note) { note.pinned = !note.pinned; save(); }
  res.redirect(req.get('referer') || '/');
});

app.post('/notes/:id/delete', (req, res) => {
  notes = notes.filter((n) => n.id !== req.params.id);
  save();
  res.redirect('/');
});

// JSON API
app.get('/api/notes', (req, res) => res.json({ notes, count: notes.length }));
app.post('/api/notes', (req, res) => {
  const n = clean(req.body);
  if (!n.title && !n.content.trim()) return res.status(400).json({ error: 'title or content is required' });
  const now = Date.now();
  const note = { id: crypto.randomUUID(), ...n, pinned: false, createdAt: now, updatedAt: now };
  notes.push(note);
  save();
  res.status(201).json(note);
});

// health check used by the ALB target group and Docker HEALTHCHECK
app.get('/health', (req, res) => res.json({ status: 'ok', version: VERSION, uptime: process.uptime() }));
app.use((req, res) => res.status(404).send('Not found'));

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => console.log(`NoteNest ${VERSION} listening on :${PORT}`));
}
module.exports = app;
