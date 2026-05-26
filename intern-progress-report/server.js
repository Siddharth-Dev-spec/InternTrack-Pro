const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const chokidar = require('chokidar');
const XLSX = require('xlsx');
const multer = require('multer');
const https = require('https');
const crypto = require('crypto');

const APP_ROOT = path.resolve(__dirname);
const DATA_FILE = path.join(APP_ROOT, 'data.xlsx');
const USERS_FILE = path.join(APP_ROOT, 'users.json');

// ensure uploads folder
const UPLOADS_DIR = path.join(APP_ROOT, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const upload = multer({ dest: UPLOADS_DIR });

function loadUsers() {
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8') || '[]');
  } catch (err) {
    return [];
  }
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

function hashPassword(password, salt = null) {
  const finalSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, finalSalt, 120000, 64, 'sha512').toString('hex');
  return { salt: finalSalt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  const { hash } = hashPassword(password, salt);
  return hash === expectedHash;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(cors());
app.use(express.json());

let tasks = []; // in-memory dataset
let feedbacks = []; // mentor feedback persisted in Feedback sheet
let attendance = []; // attendance rows persisted in Attendance sheet

function readExcelToJSON(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const wb = XLSX.readFile(filePath);
  // Tasks sheet
  const tasksSheet = wb.Sheets['Tasks'] || wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(tasksSheet, { defval: '' });
  // normalize headers and map to expected keys
  const mapped = raw.map((row, idx) => {
    const out = {};
    for (const key of Object.keys(row)){
      const norm = key.toString().trim().toLowerCase();
      // mapping rules
      if (/^week/.test(norm)) out['Week'] = row[key];
      else if (/date/.test(norm)) out['Date'] = row[key];
      else if (/task/.test(norm)) out['Task Assigned'] = row[key];
      else if (/description/.test(norm)) out['Description'] = row[key];
      else if (/status/.test(norm)) out['Status'] = row[key];
      else if (/progress/.test(norm)) out['Progress %'] = row[key];
      else if (/skill/.test(norm)) out['Skills Used'] = row[key];
      else if (/mentor/.test(norm) || /feedback/.test(norm)) out['Mentor Feedback'] = row[key];
      else if (/priority/.test(norm)) out['Priority'] = row[key];
      else if (/category/.test(norm)) out['Category'] = row[key];
      else if (/hour/.test(norm)) out['Hours Worked'] = row[key];
      else if (/deadline/.test(norm)) out['Deadline'] = row[key];
      else if (/remark/.test(norm)) out['Remarks'] = row[key];
      else out[key] = row[key];
    }
    out.id = out.id || (row.id || idx + 1);
    return out;
  });
  // Feedback sheet
  if (wb.SheetNames.includes('Feedback')){
    const fbSheet = wb.Sheets['Feedback'];
    const fbRaw = XLSX.utils.sheet_to_json(fbSheet, { defval: '' });
    feedbacks = fbRaw.map((f, i) => ({ id: f.id || i+1, rating: f.rating||f.Rating||0, text: f.text||f.Text||f['Mentor Feedback']||'', date: f.date||f.Date||'' }));
  } else {
    feedbacks = [];
  }
  // Attendance sheet
  if (wb.SheetNames.includes('Attendance')){
    const attSheet = wb.Sheets['Attendance'];
    const attRaw = XLSX.utils.sheet_to_json(attSheet, { defval: '' });
    attendance = attRaw.map((r,i)=> ({ Date: r.Date || r.date || '', Login: r.Login || r.login || r['Login Time'] || '', Logout: r.Logout || r.logout || r['Logout Time'] || '', Hours: r.Hours || r.hours || r['Hours Worked'] || 0, Status: r.Status || r.status || '' }));
  } else {
    attendance = [];
  }
  return mapped;
}

function writeJSONToExcel(data, filePath) {
  const wb = XLSX.utils.book_new();
  // Ensure columns order for Tasks
  const headers = ['Week','Date','Task Assigned','Description','Status','Progress %','Skills Used','Mentor Feedback','Priority','Category','Hours Worked','Deadline','Remarks','id'];
  const rows = data.map(r => {
    const out = {};
    for(const h of headers){ out[h] = r[h] !== undefined ? r[h] : ''; }
    return out;
  });
  const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
  XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
  // write feedbacks sheet
  if (Array.isArray(feedbacks)){
    const fbHeaders = ['id','rating','text','date'];
    const fbRows = feedbacks.map(f=> ({ id: f.id, rating: f.rating, text: f.text, date: f.date }));
    const fws = XLSX.utils.json_to_sheet(fbRows, { header: fbHeaders });
    XLSX.utils.book_append_sheet(wb, fws, 'Feedback');
  }
  // write attendance sheet
  if (Array.isArray(attendance)){
    const aHeaders = ['Date','Login','Logout','Hours','Status'];
    const aRows = attendance.map(a => ({ Date: a.Date, Login: a.Login, Logout: a.Logout, Hours: a.Hours, Status: a.Status }));
    const aws = XLSX.utils.json_to_sheet(aRows, { header: aHeaders });
    XLSX.utils.book_append_sheet(wb, aws, 'Attendance');
  }
  XLSX.writeFile(wb, filePath);
}

function ensureSampleData() {
  if (!fs.existsSync(DATA_FILE)) {
    const sample = [
      { id: 1, Week: '1', Date: '2026-05-01', 'Task Assigned': 'Setup dev env', Description: 'Install tools', Status: 'Completed', 'Progress %': 100, 'Skills Used': 'Git,Node', 'Mentor Feedback': 'Good start', Priority: 'High', Category: 'Setup', 'Hours Worked': 4, Deadline: '2026-05-03', Remarks: '' },
      { id: 2, Week: '1', Date: '2026-05-02', 'Task Assigned': 'API design', Description: 'Design endpoints', Status: 'In Progress', 'Progress %': 60, 'Skills Used': 'API,Express', 'Mentor Feedback': '', Priority: 'High', Category: 'Backend', 'Hours Worked': 6, Deadline: '2026-05-07', Remarks: '' },
      { id: 3, Week: '2', Date: '2026-05-08', 'Task Assigned': 'Frontend scaffolding', Description: 'Create UI', Status: 'Pending', 'Progress %': 10, 'Skills Used': 'HTML,CSS,JS', 'Mentor Feedback': '', Priority: 'Medium', Category: 'Frontend', 'Hours Worked': 2, Deadline: '2026-05-12', Remarks: '' }
    ];
    writeJSONToExcel(sample, DATA_FILE);
    return sample;
  }
  return null;
}

// initialize
const sample = ensureSampleData();
tasks = sample || (readExcelToJSON(DATA_FILE) || []);

// ensure feedbacks loaded if sample created
if (sample && !feedbacks.length) feedbacks = [];

// Watch file changes
const watcher = chokidar.watch(DATA_FILE, { ignoreInitial: true });
watcher.on('change', () => {
  console.log('Detected change in Excel file, reloading...');
  const updated = readExcelToJSON(DATA_FILE);
  if (updated) {
    tasks = updated;
    io.emit('tasksUpdated', tasks);
  }
});

// Fallback polling in case chokidar misses something
setInterval(() => {
  const updated = readExcelToJSON(DATA_FILE);
  if (updated && JSON.stringify(updated) !== JSON.stringify(tasks)) {
    tasks = updated;
    io.emit('tasksUpdated', tasks);
  }
}, 5000);

// Socket.io connection
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.emit('tasksUpdated', tasks);
  socket.emit('feedbackUpdated', feedbacks);
  socket.emit('attendanceUpdated', attendance);
});

// REST API
app.get('/api/tasks', (req, res) => {
  res.json({ ok: true, data: tasks });
});

app.get('/api/feedback', (req, res) => { res.json({ ok:true, data: feedbacks }); });

app.get('/api/attendance', (req, res) => { res.json({ ok:true, data: attendance }); });

app.post('/api/attendance', requireAuth, express.json(), (req, res) => {
  const arr = req.body;
  if (!Array.isArray(arr)) return res.status(400).json({ ok:false, error: 'Invalid payload, expected array' });
  // basic validation
  attendance = arr.map((r)=> ({ Date: r.Date||r.date||'', Login: r.Login||r.login||'', Logout: r.Logout||r.logout||'', Hours: r.Hours||r.hours||0, Status: r.Status||r.status||'' }));
  try{ writeJSONToExcel(tasks, DATA_FILE); }catch(e){ console.error(e); }
  io.emit('attendanceUpdated', attendance);
  return res.json({ ok:true, data: attendance });
});

function getUserByToken(token) {
  if (!token) return null;
  const users = loadUsers();
  return users.find((user) => user.token === token) || null;
}

function getTokenFromCookies(req) {
  const raw = req.headers.cookie || '';
  const cookies = raw.split(';').map(c => c.trim()).filter(Boolean);
  for (const cookie of cookies) {
    const [name, ...valueParts] = cookie.split('=');
    if (name === 'interntrack_token') {
      return valueParts.join('=');
    }
  }
  return null;
}

function sendAuthFailure(req, res, status, message) {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(status).json({ ok: false, error: message });
  }
  if (req.accepts('html')) {
    return res.redirect('/login.html');
  }
  return res.status(status).send(message);
}

// Basic/Bearer auth middleware for modifying routes
function requireAuth(req, res, next){
  const auth = req.headers.authorization;
  const adminUser = process.env.ADMIN_USER || 'admin';
  const adminPass = process.env.ADMIN_PASS || 'password';
  let token = null;

  if (auth && auth.startsWith('Bearer ')) {
    token = auth.slice(7).trim();
  } else {
    token = getTokenFromCookies(req);
  }

  if (token) {
    const user = getUserByToken(token);
    if (!user) return res.status(403).send('Forbidden');
    req.user = user;
    return next();
  }

  if (auth && auth.startsWith('Basic ')) {
    const creds = Buffer.from(auth.split(' ')[1], 'base64').toString();
    const [u,p] = creds.split(':');
    if (u !== adminUser || p !== adminPass) return res.status(403).send('Forbidden');
    return next();
  }
  return sendAuthFailure(req, res, 401, 'Auth required');
}

// download remote file helper
function downloadToFile(url, dest){
  return new Promise((resolve, reject)=>{
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, (res) => {
      if (res.statusCode >= 400) return reject(new Error('Failed to download')); 
      const fileStream = fs.createWriteStream(dest);
      res.pipe(fileStream);
      fileStream.on('finish', ()=> fileStream.close(()=> resolve(dest)));
      fileStream.on('error', (err)=> reject(err));
    });
    req.on('error', reject);
  });
}

// upload an Excel file and replace current data.xlsx
app.post('/api/upload', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, error: 'No file uploaded' });
  const tmpPath = req.file.path;
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!['.xlsx', '.xls', '.xlsm'].includes(ext)) {
    fs.unlinkSync(tmpPath);
    return res.status(400).json({ ok: false, error: 'Invalid file type' });
  }
  try {
    // move/replace the DATA_FILE
    fs.copyFileSync(tmpPath, DATA_FILE);
    fs.unlinkSync(tmpPath);
    const updated = readExcelToJSON(DATA_FILE);
    if (updated) {
      tasks = updated;
      io.emit('tasksUpdated', tasks);
    }
    return res.json({ ok: true, data: tasks });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, error: 'Failed to process file' });
  }
});

// preview uploaded file headers and sample rows (temporary)
app.post('/api/preview-upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ ok:false, error:'No file' });
  const tmpPath = req.file.path;
  try{
    const wb = XLSX.readFile(tmpPath);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const arr = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    const headers = arr.length ? Object.keys(arr[0]) : (XLSX.utils.sheet_to_json(sheet, { header:1 })[0] || []);
    const sample = arr.slice(0,5);
    return res.json({ ok:true, headers, sample, temp: path.basename(tmpPath) });
  }catch(e){ console.error(e); return res.status(500).json({ ok:false, error:'parse error' }); }
});

// preview remote URL - download to temp and return headers/sample
app.post('/api/preview-url', requireAuth, express.json(), async (req, res) => {
  const { url } = req.body; if(!url) return res.status(400).json({ ok:false, error:'missing url' });
  try{
    const tmpName = path.join(UPLOADS_DIR, `remote_preview_${Date.now()}${path.extname(url.split('?')[0]) || '.xlsx'}`);
    await downloadToFile(url, tmpName);
    const wb = XLSX.readFile(tmpName);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const arr = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    const headers = arr.length ? Object.keys(arr[0]) : (XLSX.utils.sheet_to_json(sheet, { header:1 })[0] || []);
    const sample = arr.slice(0,5);
    return res.json({ ok:true, headers, sample, temp: path.basename(tmpName) });
  }catch(e){ console.error(e); return res.status(500).json({ ok:false, error:'fetch error' }); }
});

// apply mapping from temporary file and replace data.xlsx
app.post('/api/apply-mapping', requireAuth, express.json(), (req, res) => {
  const { temp, mapping } = req.body || {};
  if (!temp || !mapping) return res.status(400).json({ ok:false, error:'missing parameters' });
  const tmpPath = path.join(UPLOADS_DIR, temp);
  if (!fs.existsSync(tmpPath)) return res.status(400).json({ ok:false, error:'temp file not found' });
  try{
    const wb = XLSX.readFile(tmpPath);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const arr = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    // mapping: { 'Week': 'Week Col Name', ... }
    const mapped = arr.map((row, idx) => {
      const out = {};
      for(const appField of Object.keys(mapping)){
        const headerName = mapping[appField];
        out[appField] = row[headerName] !== undefined ? row[headerName] : '';
      }
      out.id = out.id || (row.id || idx+1);
      return out;
    });
    tasks = mapped;
    // remove temp
    try{ fs.unlinkSync(tmpPath); }catch(e){}
    writeJSONToExcel(tasks, DATA_FILE);
    io.emit('tasksUpdated', tasks);
    return res.json({ ok:true, data: tasks });
  }catch(e){ console.error(e); return res.status(500).json({ ok:false, error:'apply failed' }); }
});

// fetch an Excel from a remote URL and replace data.xlsx
app.post('/api/fetch-url', requireAuth, express.json(), async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ ok:false, error: 'Missing url' });
  try{
    const tmpName = path.join(UPLOADS_DIR, `remote_${Date.now()}${path.extname(url.split('?')[0]) || '.xlsx'}`);
    await downloadToFile(url, tmpName);
    fs.copyFileSync(tmpName, DATA_FILE);
    fs.unlinkSync(tmpName);
    const updated = readExcelToJSON(DATA_FILE);
    if (updated) { tasks = updated; io.emit('tasksUpdated', tasks); }
    return res.json({ ok:true, data: tasks });
  }catch(e){ console.error(e); return res.status(500).json({ ok:false, error: 'Failed to fetch file' }); }
});

// download current excel file
app.get('/api/download', (req, res) => {
  if (!fs.existsSync(DATA_FILE)) return res.status(404).send('No data file');
  res.download(DATA_FILE, 'data.xlsx');
});

app.get('/api/source', (req, res) => {
  res.json({ ok: true, path: '/api/download' });
});

app.post('/api/signup', express.json(), (req, res) => {
  const payload = req.body || {};
  const required = ['fullName', 'signupEmail', 'phoneNumber', 'signupPassword', 'confirmPassword', 'collegeName', 'degreeName', 'departmentName', 'yearOfStudy', 'companyName', 'roleName', 'duration', 'mentorName'];
  for (const key of required) {
    if (!payload[key] || !String(payload[key]).trim()) {
      return res.status(400).json({ ok: false, error: `${key} is required` });
    }
  }
  if (!payload.signupEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.signupEmail)) {
    return res.status(400).json({ ok: false, error: 'Invalid email address' });
  }
  if (payload.signupPassword !== payload.confirmPassword) {
    return res.status(400).json({ ok: false, error: 'Passwords do not match' });
  }
  const users = loadUsers();
  const existing = users.find((user) => user.email.toLowerCase() === payload.signupEmail.toLowerCase());
  if (existing) {
    return res.status(409).json({ ok: false, error: 'Email already registered' });
  }
  const credentials = hashPassword(payload.signupPassword);
  const id = users.length ? Math.max(...users.map((u) => Number(u.id) || 0)) + 1 : 1;
  const user = {
    id,
    fullName: payload.fullName.trim(),
    email: payload.signupEmail.trim().toLowerCase(),
    phone: payload.phoneNumber.trim(),
    college: payload.collegeName.trim(),
    degree: payload.degreeName.trim(),
    department: payload.departmentName.trim(),
    year: payload.yearOfStudy,
    company: payload.companyName.trim(),
    role: payload.roleName.trim(),
    duration: payload.duration.trim(),
    mentor: payload.mentorName.trim(),
    skills: Array.isArray(payload.skills) ? payload.skills : [],
    notifyEmail: Boolean(payload.notifyEmail),
    notifySms: Boolean(payload.notifySms),
    createdAt: new Date().toISOString(),
    salt: credentials.salt,
    passwordHash: credentials.hash,
  };
  const token = crypto.randomBytes(24).toString('hex');
  user.token = token;
  users.push(user);
  saveUsers(users);
  res.json({ ok: true, data: { id: user.id, fullName: user.fullName, email: user.email }, token });
});

app.post('/api/login', express.json(), (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ ok: false, error: 'Email and password are required' });
  }
  const users = loadUsers();
  const user = users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
  if (!user) {
    return res.status(401).json({ ok: false, error: 'Invalid credentials' });
  }
  if (!verifyPassword(password, user.salt, user.passwordHash)) {
    return res.status(401).json({ ok: false, error: 'Invalid credentials' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  user.token = token;
  saveUsers(users);
  res.json({ ok: true, data: { id: user.id, fullName: user.fullName, email: user.email }, token });
});

app.get(['/', '/index.html'], requireAuth, (req, res) => {
  res.sendFile(path.join(APP_ROOT, 'public', 'index.html'));
});

app.post('/api/tasks', requireAuth, (req, res) => {
  const item = req.body;
  if (!item || !item['Task Assigned']) return res.status(400).json({ ok: false, error: 'Invalid payload' });
  const id = tasks.length ? Math.max(...tasks.map(t => Number(t.id || 0))) + 1 : 1;
  const newItem = { id, ...item };
  tasks.push(newItem);
  try { writeJSONToExcel(tasks, DATA_FILE); } catch (e) { console.error(e); }
  io.emit('tasksUpdated', tasks);
  res.json({ ok: true, data: newItem });
});

app.put('/api/tasks/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const idx = tasks.findIndex(t => Number(t.id) === id);
  if (idx === -1) return res.status(404).json({ ok: false, error: 'Not found' });
  tasks[idx] = { ...tasks[idx], ...req.body };
  try { writeJSONToExcel(tasks, DATA_FILE); } catch (e) { console.error(e); }
  io.emit('tasksUpdated', tasks);
  res.json({ ok: true, data: tasks[idx] });
});

app.delete('/api/tasks/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const idx = tasks.findIndex(t => Number(t.id) === id);
  if (idx === -1) return res.status(404).json({ ok: false, error: 'Not found' });
  const removed = tasks.splice(idx, 1)[0];
  try { writeJSONToExcel(tasks, DATA_FILE); } catch (e) { console.error(e); }
  io.emit('tasksUpdated', tasks);
  res.json({ ok: true, data: removed });
});

// mentor feedback endpoints
app.post('/api/feedback', requireAuth, (req, res) => {
  const { rating, text } = req.body || {};
  if ((!rating && rating !== 0) && !text) return res.status(400).json({ ok:false, error:'Invalid payload' });
  const id = feedbacks.length ? Math.max(...feedbacks.map(f=>Number(f.id||0))) + 1 : 1;
  const item = { id, rating: Number(rating||0), text: text||'', date: new Date().toLocaleString() };
  feedbacks.unshift(item);
  try{ writeJSONToExcel(tasks, DATA_FILE); } catch(e){ console.error(e); }
  io.emit('feedbackUpdated', feedbacks);
  res.json({ ok:true, data: item });
});

app.use(express.static(path.join(APP_ROOT, 'public')));

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
function startServer(port, attempt = 0) {
  server.once('listening', () => {
    console.log(`Intern Progress Report server running on http://localhost:${port}`);
  });
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempt < 5) {
      const nextPort = port + 1;
      console.warn(`Port ${port} already in use. Trying ${nextPort}...`);
      server.removeAllListeners('listening');
      server.removeAllListeners('error');
      startServer(nextPort, attempt + 1);
    } else {
      console.error('Server failed to start:', err);
      process.exit(1);
    }
  });
  server.listen(port);
}
startServer(PORT);
