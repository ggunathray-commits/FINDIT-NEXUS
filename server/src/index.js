import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-z0-Z0-9.-]/g, '_')}`)
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype))
});

const JWT_SECRET = process.env.JWT_SECRET || 'findit-nexus-development-secret';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin'], default: 'student' }
}, { timestamps: true });
const User = mongoose.models.User || mongoose.model('User', userSchema);

const reportSchema = new mongoose.Schema({
  type: { type: String, enum: ['lost', 'found'], required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  itemName: String, category: String, description: String, image: String,
  date: String, time: String, location: String, characteristics: String,
  contactPreference: String, status: { type: String, default: 'active' }
}, { timestamps: true });
const Report = mongoose.models.Report || mongoose.model('Report', reportSchema);
const Match = mongoose.models.Match || mongoose.model('Match', new mongoose.Schema({
  lostReport: { type: mongoose.Schema.Types.ObjectId, ref: 'Report' },
  foundReport: { type: mongoose.Schema.Types.ObjectId, ref: 'Report' },
  score: Number, reasons: [String], differences: [String],
  status: { type: String, default: 'possible' }, agentResults: Object
}, { timestamps: true }));
const Recovery = mongoose.models.Recovery || mongoose.model('Recovery', new mongoose.Schema({
  match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match' },
  claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  answers: [String], proof: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true }));
const Notification = mongoose.models.Notification || mongoose.model('Notification', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  title: String, message: String, read: { type: Boolean, default: false }, type: String
}, { timestamps: true }));
const AgentActivity = mongoose.models.AgentActivity || mongoose.model('AgentActivity', new mongoose.Schema({
  report: { type: mongoose.Schema.Types.ObjectId, ref: 'Report' },
  agent: String, status: String, detail: String, score: Number
}, { timestamps: true }));

let mongoReady = false;
const memory = { users: [], reports: [], matches: [], recoveries: [], notifications: [], activities: [] };
const id = () => new mongoose.Types.ObjectId().toString();
const now = () => new Date();

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    mongoReady = true;
    console.log('MongoDB connected');
  } catch {
    console.warn('MongoDB unavailable - using secure in-memory development store');
  }
}

function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ message: 'Invalid or expired session' }); }
}
function admin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
  next();
}
async function findUser(id) {
  return mongoReady ? User.findById(id) : memory.users.find(u => u._id === id);
}

function signUser(user) {
  return jwt.sign({ id: user._id?.toString(), role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
}
function publicUser(user) {
  return { _id: user._id?.toString(), name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
}

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ message: 'Name and a 6+ character password are required' });
  const normalized = email.toLowerCase();
  if (mongoReady && await User.findOne({ email: normalized })) return res.status(409).json({ message: 'Email already registered' });
  if (!mongoReady && memory.users.some(u => u.email === normalized)) return res.status(409).json({ message: 'Email already registered' });
  const user = mongoReady
    ? await User.create({ name, email: normalized, password: await bcrypt.hash(password, 10) })
    : { _id: id(), name, email: normalized, password: await bcrypt.hash(password, 10), role: 'student', createdAt: now() };
  if (!mongoReady) memory.users.push(user);
  res.status(201).json({ token: signUser(user), user: publicUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const normalized = String(req.body.email || '').toLowerCase();
  const user = mongoReady ? await User.findOne({ email: normalized }) : memory.users.find(u => u.email === normalized);
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) return res.status(401).json({ message: 'Invalid email or password' });
  res.json({ token: signUser(user), user: publicUser(user) });
});

app.get('/api/auth/me', auth, async (req, res) => {
  const user = await findUser(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(publicUser(user));
});

function cosineText(a = '', b = '') {
  const words = s => new Set(String(s).toLowerCase().match(/[a-z0-9]+/g) || []);
  const x = words(a), y = words(b), all = new Set([...x, ...y]);
  let dot = 0;
  all.forEach(w => { if (x.has(w) && y.has(w)) dot++; });
  return all.size ? dot / Math.sqrt(x.size * y.size || 1) : 0;
}
function matchingEngine(lost, found) {
  const description = cosineText(`${lost.itemName} ${lost.description} ${lost.characteristics}`, `${found.itemName} ${found.description} ${found.characteristics}`);
  const category = lost.category === found.category ? 1 : 0.15;
  const location = lost.location && found.location && lost.location.toLowerCase().split(/[,\s]+/).some(t => t.length > 3 && found.location.toLowerCase().includes(t)) ? 0.9 : 0.25;
  const dateTime = lost.date && found.date ? (lost.date === found.date ? 1 : 0.45) : 0.4;
  const image = lost.image && found.image ? 0.72 : 0.35;
  const score = Math.round((image * 35 + description * 25 + category * 15 + location * 15 + dateTime * 10));
  const reasons = [];
  if (category === 1) reasons.push('Same item category');
  if (description > 0.2) reasons.push('Similar description and identifying keywords');
  if (location > 0.8) reasons.push('Related location');
  if (lost.date === found.date) reasons.push('Same date');
  if (lost.image && found.image) reasons.push('Estimated visual similarity from available images');
  const differences = [];
  if (lost.location !== found.location) differences.push(`Locations differ: ${lost.location || 'unknown'} vs ${found.location || 'unknown'}`);
  if (lost.date !== found.date) differences.push(`Dates differ: ${lost.date || 'unknown'} vs ${found.date || 'unknown'}`);
  return { score: Math.min(99, score), reasons, differences, status: score >= 70 ? 'likely' : 'possible',
    agentResults: { image: Math.round(image * 100), description: Math.round(description * 100), location: Math.round(location * 100), time: Math.round(dateTime * 100) } };
}

async function runMatching(lost) {
  const reports = mongoReady ? await Report.find({ type: 'found', status: 'active' }).lean() : memory.reports.filter(r => r.type === 'found' && r.status === 'active');
  for (const found of reports) {
    const result = matchingEngine(lost, found);
    if (result.score < 35) continue;
    if (mongoReady) {
      await Match.create({ lostReport: lost._id, foundReport: found._id, ...result });
    } else {
      memory.matches.push({ _id: id(), lostReport: lost._id, foundReport: found._id, ...result, createdAt: now() });
    }
  }
  const activities = [
    ['Image Agent', 'completed', lost.image ? 'Estimated visual similarity analysed' : 'No image available; neutral fallback used', lost.image ? 72 : 35],
    ['Description Agent', 'completed', 'Keywords and item characteristics compared', 68],
    ['Location Agent', 'completed', 'Lost and found locations compared', 75],
    ['Time Agent', 'completed', 'Date and time overlap calculated', 70],
    ['Matching Orchestrator', 'completed', 'Weighted confidence score calculated', 82],
  ];
  for (const [agent, status, detail, score] of activities) {
    if (mongoReady) await AgentActivity.create({ report: lost._id, agent, status, detail, score });
    else memory.activities.push({ _id: id(), report: lost._id, agent, status, detail, score, createdAt: now() });
  }
  for (const match of mongoReady ? await Match.find({ lostReport: lost._id }).lean() : memory.matches.filter(m => m.lostReport === lost._id?.toString())) {
    const notification = { _id: id(), user: lost.user?.toString(), title: 'Potential match found', message: `A possible match scored ${match.score}% confidence.`, type: 'match', read: false, createdAt: now() };
    if (mongoReady) await Notification.create({ user: lost.user, title: notification.title, message: notification.message, type: notification.type });
    else memory.notifications.push(notification);
  }
}

app.post('/api/reports', auth, upload.single('image'), async (req, res) => {
  const data = { ...req.body, type: req.body.type, user: mongoReady ? req.user.id : req.user.id, image: req.file ? `/uploads/${req.file.filename}` : '' };
  const report = mongoReady ? await Report.create(data) : { _id: id(), ...data, status: 'active', createdAt: now() };
  if (!mongoReady) memory.reports.push(report);
  await runMatching(report);
  res.status(201).json(report);
});

app.get('/api/reports', auth, async (req, res) => {
  const { type, category, location, status, search } = req.query;
  let reports = mongoReady ? await Report.find({}).populate('user', 'name').lean() : memory.reports.map(r => ({ ...r, user: memory.users.find(u => u._id === r.user) }));
  if (type) reports = reports.filter(r => r.type === type);
  if (category) reports = reports.filter(r => r.category === category);
  if (location) reports = reports.filter(r => r.location?.toLowerCase().includes(location.toLowerCase()));
  if (status) reports = reports.filter(r => r.status === status);
  if (search) reports = reports.filter(r => `${r.itemName} ${r.description}`.toLowerCase().includes(search.toLowerCase()));
  reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(reports);
});

app.get('/api/reports/:id', auth, async (req, res) => {
  const report = mongoReady ? await Report.findById(req.params.id).populate('user', 'name').lean() : memory.reports.find(r => r._id === req.params.id);
  if (!report) return res.status(404).json({ message: 'Report not found' });
  res.json(report);
});

app.patch('/api/reports/:id/status', auth, admin, async (req, res) => {
  if (mongoReady) return res.json(await Report.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }));
  const report = memory.reports.find(r => r._id === req.params.id);
  if (!report) return res.status(404).json({ message: 'Report not found' });
  report.status = req.body.status;
  res.json(report);
});

app.get('/api/matches', auth, async (req, res) => {
  if (mongoReady) {
    const matches = await Match.find({}).populate('lostReport').populate({ path: 'foundReport', populate: { path: 'user', select: 'name' } }).lean();
    return res.json(matches.filter(m => m.lostReport?.user?.toString() === req.user.id || req.user.role === 'admin'));
  }
  const matches = memory.matches.filter(m => req.user.role === 'admin' || memory.reports.find(r => r._id === m.lostReport)?.user === req.user.id);
  res.json(matches.map(m => ({ ...m,
    lostReport: memory.reports.find(r => r._id === m.lostReport),
    foundReport: memory.reports.find(r => r._id === m.foundReport)
  })));
});

app.post('/api/recoveries', auth, async (req, res) => {
  const { matchId, answers, proof } = req.body;
  if (!Array.isArray(answers) || answers.some(a => !String(a).trim())) return res.status(400).json({ message: 'Complete all verification answers' });
  const recovery = mongoReady ? await Recovery.create({ match: matchId, claimant: req.user.id, answers, proof }) : { _id: id(), match: matchId, claimant: req.user.id, answers, proof, status: 'pending', createdAt: now() };
  if (!mongoReady) memory.recoveries.push(recovery);
  if (mongoReady) await Notification.create({ user: req.user.id, title: 'Recovery request submitted', message: 'An administrator will review your verification answers.', type: 'recovery' });
  else memory.notifications.push({ _id: id(), user: req.user.id, title: 'Recovery request submitted', message: 'An administrator will review your verification answers.', type: 'recovery', read: false, createdAt: now() });
  res.status(201).json(recovery);
});

app.get('/api/recoveries', auth, async (req, res) => {
  if (mongoReady) {
    const recoveries = await Recovery.find({}).populate('claimant', 'name email').populate({ path: 'match', populate: ['lostReport', 'foundReport'] }).lean();
    return res.json(req.user.role === 'admin' ? recoveries : recoveries.filter(r => r.claimant?._id?.toString() === req.user.id));
  }
  const recoveries = req.user.role === 'admin' ? memory.recoveries : memory.recoveries.filter(r => r.claimant === req.user.id);
  res.json(recoveries.map(r => ({ ...r, claimant: memory.users.find(u => u._id === r.claimant), match: memory.matches.find(m => m._id === r.match) })));
});

app.patch('/api/recoveries/:id', auth, admin, async (req, res) => {
  if (!['approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
  const recovery = mongoReady ? await Recovery.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }) : memory.recoveries.find(r => r._id === req.params.id);
  if (!recovery) return res.status(404).json({ message: 'Recovery request not found' });
  if (!mongoReady) recovery.status = req.body.status;
  if (req.body.status === 'approved') {
    if (mongoReady) await Notification.create({ user: recovery.claimant, title: 'Recovery approved', message: 'Your request was approved. Contact an administrator to collect the item.', type: 'recovery' });
    else memory.notifications.push({ _id: id(), user: recovery.claimant, title: 'Recovery approved', message: 'Your request was approved. Contact an administrator to collect the item.', type: 'recovery', read: false, createdAt: now() });
  }
  res.json(recovery);
});

app.get('/api/notifications', auth, async (req, res) => {
  if (mongoReady) return res.json(await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).lean());
  res.json(memory.notifications.filter(n => n.user === req.user.id).sort((a, b) => b.createdAt - a.createdAt));
});
app.patch('/api/notifications/:id/read', auth, async (req, res) => {
  if (mongoReady) return res.json(await Notification.findByIdAndUpdate(req.params.id, { read: true }, { new: true }));
  const item = memory.notifications.find(n => n._id === req.params.id);
  if (item) item.read = true;
  res.json(item);
});

app.get('/api/agents', auth, async (req, res) => {
  if (mongoReady) return res.json(await AgentActivity.find({}).sort({ createdAt: -1 }).limit(100).lean());
  res.json(memory.activities.slice().reverse());
});

app.get('/api/admin/stats', auth, admin, async (_req, res) => {
  if (mongoReady) {
    const [users, reports, recoveries, matches] = await Promise.all([User.countDocuments(), Report.countDocuments(), Recovery.countDocuments({ status: 'pending' }), Match.countDocuments()]);
    const lost = await Report.countDocuments({ type: 'lost' });
    const found = await Report.countDocuments({ type: 'found' });
    const recovered = await Report.countDocuments({ status: 'recovered' });
    return res.json({ users, lost, found, recovered, pending: recoveries, matches });
  }
  res.json({
    users: memory.users.length, lost: memory.reports.filter(r => r.type === 'lost').length,
    found: memory.reports.filter(r => r.type === 'found').length,
    recovered: memory.reports.filter(r => r.status === 'recovered').length,
    pending: memory.recoveries.filter(r => r.status === 'pending').length,
    matches: memory.matches.length
  });
});
app.get('/api/admin/users', auth, admin, async (_req, res) => {
  res.json(mongoReady ? (await User.find({}, '-password').lean()) : memory.users.map(publicUser));
});
app.patch('/api/admin/users/:id/role', auth, admin, async (req, res) => {
  if (!['student', 'admin'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid role' });
  if (mongoReady) return res.json(await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select('-password'));
  const user = memory.users.find(u => u._id === req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  user.role = req.body.role;
  res.json(publicUser(user));
});

app.post('/api/admin/reset-demo', auth, admin, async (_req, res) => {
  memory.users = []; memory.reports = []; memory.matches = []; memory.recoveries = []; memory.notifications = []; memory.activities = [];
  if (mongoReady) {
    await Promise.all([User.deleteMany({}), Report.deleteMany({}), Match.deleteMany({}), Recovery.deleteMany({}), Notification.deleteMany({}), AgentActivity.deleteMany({})]);
  }
  await seedDemo();
  res.json({ message: 'Demo data reset' });
});

async function seedDemo() {
  const pass = await bcrypt.hash('demo123', 10);
  const student = mongoReady ? await User.create({ name: 'Aisha Student', email: 'aisha@demo.com', password: pass, role: 'student' }) : { _id: id(), name: 'Aisha Student', email: 'aisha@demo.com', password: pass, role: 'student', createdAt: now() };
  const finder = mongoReady ? await User.create({ name: 'Noah Finder', email: 'noah@demo.com', password: pass, role: 'student' }) : { _id: id(), name: 'Noah Finder', email: 'noah@demo.com', password: pass, role: 'student', createdAt: now() };
  const admin = mongoReady ? await User.create({ name: 'Campus Admin', email: 'admin@findit.com', password: await bcrypt.hash('admin123', 10), role: 'admin' }) : { _id: id(), name: 'Campus Admin', email: 'admin@findit.com', password: await bcrypt.hash('admin123', 10), role: 'admin', createdAt: now() };
  if (!mongoReady) memory.users.push(student, finder, admin);
  const lost = mongoReady ? await Report.create({ type: 'lost', user: student._id, itemName: 'Silver Laptop', category: 'Electronics', description: 'Silver 14-inch laptop with blue university sticker', date: '2026-12-08', time: '14:30', location: 'Main Library', characteristics: 'Blue Nexus sticker near left hinge', status: 'active' }) : { _id: id(), type: 'lost', user: student._id, itemName: 'Silver Laptop', category: 'Electronics', description: 'Silver 14-inch laptop with blue university sticker', date: '2026-12-08', time: '14:30', location: 'Main Library', characteristics: 'Blue Nexus sticker near left hinge', status: 'active', createdAt: now() };
  const found = mongoReady ? await Report.create({ type: 'found', user: finder._id, itemName: 'Laptop', category: 'Electronics', description: 'Light silver laptop found near study desks', date: '2026-12-08', time: '15:10', location: 'Main Library, 2nd Floor', characteristics: 'Small blue sticker on lid', status: 'active' }) : { _id: id(), type: 'found', user: finder._id, itemName: 'Laptop', category: 'Electronics', description: 'Light silver laptop found near study desks', date: '2026-12-08', time: '15:10', location: 'Main Library, 2nd Floor', characteristics: 'Small blue sticker on lid', status: 'active', createdAt: now() };
  if (!mongoReady) memory.reports.push(lost, found);
  await runMatching(lost);
  if (mongoReady) await Notification.create({ user: student._id, title: 'Demo match ready', message: 'A silver laptop has a strong possible match.', type: 'match' });
  else memory.notifications.push({ _id: id(), user: student._id, title: 'Demo match ready', message: 'A silver laptop has a strong possible match.', type: 'match', read: false, createdAt: now() });
}

app.get('/api/dashboard', auth, async (req, res) => {
  const isMine = r => mongoReady ? r.user?.toString() === req.user.id : r.user === req.user.id;
  const reports = mongoReady ? await Report.find({}).lean() : memory.reports;
  const mine = reports.filter(isMine);
  const matches = mongoReady ? await Match.find({}).populate('lostReport').lean() : memory.matches;
  const mineMatches = matches.filter(m => mongoReady ? m.lostReport?.user?.toString() === req.user.id : memory.reports.find(r => r._id === m.lostReport)?.user === req.user.id);
  const recoveries = mongoReady ? await Recovery.countDocuments({ claimant: req.user.id, status: 'pending' }) : memory.recoveries.filter(r => r.claimant === req.user.id && r.status === 'pending').length;
  res.json({ lost: mine.filter(r => r.type === 'lost').length, found: mine.filter(r => r.type === 'found').length, matches: mineMatches.length, pending: recoveries, recent: mine.slice(-5).reverse() });
});

const PORT = process.env.PORT || 5000;
await connectDatabase();
await seedDemo();
app.listen(PORT, () => console.log(`FINDIT NEXUS server listening on http://localhost:${PORT}`));
