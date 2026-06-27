// OMBOR backend — Express + SQLite + bcrypt
// Ishga tushirish: npm install && npm start
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'ombor.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS kv (
    k TEXT PRIMARY KEY,
    v TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

// Default admin yaratish (faqat birinchi marta)
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (userCount === 0) {
  const defaultUser = 'admin';
  const defaultPass = 'ombor2026';
  const hash = bcrypt.hashSync(defaultPass, 10);
  db.prepare('INSERT INTO users (username, phone, password_hash, created_at) VALUES (?,?,?,?)')
    .run(defaultUser, '', hash, Date.now());
  console.log('====================================================');
  console.log('  DASTLABKI ADMIN YARATILDI:');
  console.log('    Login:  ' + defaultUser);
  console.log('    Parol:  ' + defaultPass);
  console.log('  (Kirgandan keyin sozlamalarda o\'zgartiring)');
  console.log('====================================================');
}

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

function makeToken() {
  return crypto.randomBytes(32).toString('hex');
}
function authMiddleware(req, res, next) {
  const token = req.cookies.token || (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  const row = db.prepare('SELECT s.user_id, u.username, u.phone FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token);
  if (!row) return res.status(401).json({ error: 'unauthorized' });
  req.user = row;
  req.token = token;
  next();
}

// AUTH
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'login va parol majburiy' });
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username).trim());
  if (!u) return res.status(401).json({ error: 'login yoki parol noto\'g\'ri' });
  if (!bcrypt.compareSync(password, u.password_hash)) {
    return res.status(401).json({ error: 'login yoki parol noto\'g\'ri' });
  }
  const token = makeToken();
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)').run(token, u.id, Date.now());
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 3600 * 1000 });
  res.json({ ok: true, username: u.username, phone: u.phone });
});

app.post('/api/logout', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
  res.clearCookie('token');
  res.json({ ok: true });
});

app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ username: req.user.username, phone: req.user.phone });
});

app.post('/api/change-credentials', authMiddleware, (req, res) => {
  const { currentPassword, newUsername, newPhone, newPassword } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.user_id);
  if (!u || !bcrypt.compareSync(currentPassword || '', u.password_hash)) {
    return res.status(400).json({ error: 'joriy parol noto\'g\'ri' });
  }
  const finalUser = (newUsername || u.username).trim();
  const finalPhone = newPhone !== undefined ? String(newPhone).trim() : u.phone;
  let finalHash = u.password_hash;
  if (newPassword) {
    if (String(newPassword).length < 4) return res.status(400).json({ error: 'yangi parol kamida 4 belgi' });
    finalHash = bcrypt.hashSync(newPassword, 10);
  }
  if (finalUser !== u.username) {
    const dupe = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(finalUser, u.id);
    if (dupe) return res.status(400).json({ error: 'bu login band' });
  }
  db.prepare('UPDATE users SET username = ?, phone = ?, password_hash = ? WHERE id = ?')
    .run(finalUser, finalPhone, finalHash, u.id);
  res.json({ ok: true });
});

// KV — barcha foydalanuvchilar uchun umumiy ombor ma'lumotlari
app.get('/api/kv/:key', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT v FROM kv WHERE k = ?').get(req.params.key);
  res.json({ value: row ? row.v : null });
});
app.post('/api/kv/:key', authMiddleware, (req, res) => {
  const v = typeof req.body?.value === 'string' ? req.body.value : JSON.stringify(req.body?.value ?? null);
  db.prepare('INSERT INTO kv (k, v, updated_at) VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at')
    .run(req.params.key, v, Date.now());
  res.json({ ok: true });
});

// Static
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`OMBOR serveri ishlamoqda: http://localhost:${PORT}`);
});
