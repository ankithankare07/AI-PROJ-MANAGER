const express = require('express');
const cors    = require('cors');
const { v4: uuidv4 } = require('uuid');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── JSON Database ──────────────────────────────────────────
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE  = path.join(DATA_DIR, 'database.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    groups: [], members: [], tasks: [], meetings: [], decisions: []
  }, null, 2));
}

function readDB() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (e) { return { groups:[], members:[], tasks:[], meetings:[], decisions:[] }; }
}
function writeDB(data) { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }
function ok(res, data, status=200) { res.status(status).json({ success:true, data }); }
function fail(res, msg, status=400) { res.status(status).json({ success:false, error:msg }); }

const COLORS = [
  { bg:'rgba(169,154,249,0.2)', color:'#a99af9' },
  { bg:'rgba(93,212,163,0.2)',  color:'#3dd68c' },
  { bg:'rgba(232,115,26,0.2)',  color:'#f59a3a' },
  { bg:'rgba(242,108,108,0.2)', color:'#f26c6c' },
  { bg:'rgba(91,156,246,0.2)',  color:'#5b9cf6' },
  { bg:'rgba(245,166,35,0.2)',  color:'#f5a623' },
];

const ROLES = ['Project Lead','Developer','Designer','Researcher','Writer','Tester','Analyst'];

// ── HELPER: build stats for a group ───────────────────────
function groupStats(db, gid) {
  const members   = db.members.filter(m => m.group_id === gid);
  const tasks     = db.tasks.filter(t => t.group_id === gid);
  const meetings  = db.meetings.filter(m => m.group_id === gid);
  const decisions = db.decisions.filter(d => d.group_id === gid);
  const done      = tasks.filter(t => t.done).length;
  const overdue   = tasks.filter(t => !t.done && t.deadline && new Date(t.deadline) < new Date()).length;
  return { member_count:members.length, task_count:tasks.length, done_count:done,
           overdue_count:overdue, meeting_count:meetings.length, decision_count:decisions.length,
           progress: tasks.length ? Math.round(done/tasks.length*100) : 0 };
}

// ── AI ENGINE ──────────────────────────────────────────────
function generateTaskRecommendations(db, gid) {
  const members  = db.members.filter(m => m.group_id === gid);
  const tasks    = db.tasks.filter(t => t.group_id === gid);
  const recs = [];

  if (!members.length) return [{ type:'info', msg:'Add team members first to get AI recommendations.' }];

  // Workload balance
  members.forEach(m => {
    const load = tasks.filter(t => t.assign_id === m.id && !t.done).length;
    if (load === 0) recs.push({ type:'warn', msg:`${m.name} has no active tasks. Consider assigning them work.` });
    if (load > 4)   recs.push({ type:'alert', msg:`${m.name} is overloaded with ${load} tasks. Redistribute some tasks.` });
  });

  // Overdue tasks
  const overdue = tasks.filter(t => !t.done && t.deadline && new Date(t.deadline) < new Date());
  if (overdue.length) recs.push({ type:'alert', msg:`${overdue.length} overdue task(s) detected. Review deadlines immediately.` });

  // No high priority tasks done
  const highPending = tasks.filter(t => t.priority === 'high' && !t.done);
  if (highPending.length > 2) recs.push({ type:'warn', msg:`${highPending.length} high-priority tasks still pending. Focus the team here first.` });

  // Progress check
  const pct = tasks.length ? Math.round(tasks.filter(t=>t.done).length / tasks.length * 100) : 0;
  if (pct < 30 && tasks.length > 3) recs.push({ type:'warn', msg:`Only ${pct}% complete. Consider a team sync meeting to unblock progress.` });
  if (pct > 80) recs.push({ type:'success', msg:`Great work! ${pct}% complete. Keep the momentum going to finish strong.` });

  // Role-based suggestions
  const lead = members.find(m => m.role === 'Project Lead');
  if (!lead) recs.push({ type:'info', msg:'No Project Lead assigned. Designate one member as lead for better coordination.' });

  if (!recs.length) recs.push({ type:'success', msg:'Everything looks well-balanced! Team is on track.' });
  return recs;
}

function generateMeetingSummary(meeting, tasks, decisions) {
  const lines = [];
  lines.push(`📋 Meeting: ${meeting.title}`);
  lines.push(`📅 Date: ${meeting.date}`);
  if (meeting.attendees && meeting.attendees.length)
    lines.push(`👥 Attendees: ${meeting.attendees.join(', ')}`);
  lines.push('');
  lines.push('📝 Key Points Discussed:');
  if (meeting.notes) {
    meeting.notes.split('\n').filter(Boolean).forEach(n => lines.push(`  • ${n}`));
  }
  const relDecisions = decisions.filter(d => d.meeting_id === meeting.id);
  if (relDecisions.length) {
    lines.push('');
    lines.push('✅ Decisions Made:');
    relDecisions.forEach(d => lines.push(`  • ${d.text} (by ${d.made_by})`));
  }
  const relTasks = tasks.filter(t => t.meeting_id === meeting.id);
  if (relTasks.length) {
    lines.push('');
    lines.push('📌 Tasks Assigned This Meeting:');
    relTasks.forEach(t => lines.push(`  • ${t.title} → ${t.assign_name} (${t.priority} priority)`));
  }
  lines.push('');
  lines.push(`⏱ Summary generated at ${new Date().toLocaleString()}`);
  return lines.join('\n');
}

function getDeadlineReminders(db, gid) {
  const tasks = db.tasks.filter(t => t.group_id === gid && !t.done && t.deadline);
  const now   = new Date();
  const reminders = [];
  tasks.forEach(t => {
    const dl   = new Date(t.deadline); dl.setHours(23,59,59);
    const diff = Math.ceil((dl - now) / (1000*60*60*24));
    if (diff < 0)  reminders.push({ ...t, status:'overdue',  days: Math.abs(diff), label:`Overdue by ${Math.abs(diff)} day(s)` });
    else if (diff <= 1) reminders.push({ ...t, status:'today',   days:diff, label:'Due today!' });
    else if (diff <= 3) reminders.push({ ...t, status:'soon',    days:diff, label:`Due in ${diff} days` });
    else if (diff <= 7) reminders.push({ ...t, status:'upcoming',days:diff, label:`Due in ${diff} days` });
  });
  return reminders.sort((a,b) => a.days - b.days);
}

// ── GROUP ROUTES ───────────────────────────────────────────
app.get('/api/groups', (req,res) => {
  const db = readDB();
  ok(res, db.groups.map(g => ({ ...g, ...groupStats(db, g.id) })));
});

app.get('/api/groups/:id', (req,res) => {
  const db = readDB();
  const g  = db.groups.find(g => g.id === req.params.id);
  if (!g) return fail(res, 'Group not found', 404);
  ok(res, { ...g, ...groupStats(db, g.id) });
});

app.post('/api/groups', (req,res) => {
  const { name, subject, description='' } = req.body;
  if (!name || !name.trim()) return fail(res, 'Group name is required');
  const db = readDB();
  const id = (req.body.id || uuidv4().slice(0,8)).toUpperCase();
  if (db.groups.find(g => g.id === id)) return fail(res, 'Group ID already exists');
  const group = { id, name:name.trim(), subject:subject||'', description:description.trim(), created_at:new Date().toISOString() };
  db.groups.push(group);
  writeDB(db);
  ok(res, group, 201);
});

app.delete('/api/groups/:id', (req,res) => {
  const db = readDB();
  if (!db.groups.find(g => g.id === req.params.id)) return fail(res,'Group not found',404);
  db.groups    = db.groups.filter(g => g.id !== req.params.id);
  db.members   = db.members.filter(m => m.group_id !== req.params.id);
  db.tasks     = db.tasks.filter(t => t.group_id !== req.params.id);
  db.meetings  = db.meetings.filter(m => m.group_id !== req.params.id);
  db.decisions = db.decisions.filter(d => d.group_id !== req.params.id);
  writeDB(db);
  ok(res, { deleted:req.params.id });
});

// ── MEMBER ROUTES ──────────────────────────────────────────
app.get('/api/groups/:id/members', (req,res) => {
  const db = readDB();
  ok(res, db.members.filter(m => m.group_id === req.params.id));
});

app.post('/api/groups/:id/members', (req,res) => {
  const { name, role='Member', email='' } = req.body;
  if (!name || !name.trim()) return fail(res,'Name is required');
  const db = readDB();
  if (!db.groups.find(g => g.id === req.params.id)) return fail(res,'Group not found',404);
  const existing = db.members.filter(m => m.group_id === req.params.id);
  const color    = COLORS[existing.length % COLORS.length];
  const member   = { id:uuidv4(), group_id:req.params.id, name:name.trim(), role, email:email.trim(),
                     color_bg:color.bg, color_text:color.color, joined_at:new Date().toISOString() };
  db.members.push(member);
  writeDB(db);
  ok(res, member, 201);
});

app.put('/api/groups/:gid/members/:mid', (req,res) => {
  const db  = readDB();
  const idx = db.members.findIndex(m => m.id === req.params.mid);
  if (idx===-1) return fail(res,'Member not found',404);
  db.members[idx] = { ...db.members[idx], ...req.body, id:req.params.mid };
  writeDB(db);
  ok(res, db.members[idx]);
});

app.delete('/api/groups/:gid/members/:mid', (req,res) => {
  const db = readDB();
  if (!db.members.find(m => m.id === req.params.mid)) return fail(res,'Member not found',404);
  db.members = db.members.filter(m => m.id !== req.params.mid);
  db.tasks   = db.tasks.map(t => t.assign_id===req.params.mid ? {...t,assign_id:null,assign_name:'Unassigned'} : t);
  writeDB(db);
  ok(res, { deleted:req.params.mid });
});

// ── TASK ROUTES ────────────────────────────────────────────
app.get('/api/groups/:id/tasks', (req,res) => {
  const db = readDB();
  ok(res, db.tasks.filter(t => t.group_id === req.params.id));
});

app.post('/api/groups/:id/tasks', (req,res) => {
  const { title, assign_id, priority='med', deadline, meeting_id=null } = req.body;
  if (!title || !title.trim()) return fail(res,'Task title is required');
  const db = readDB();
  if (!db.groups.find(g => g.id === req.params.id)) return fail(res,'Group not found',404);
  const member = assign_id ? db.members.find(m => m.id === assign_id) : null;
  const task   = { id:uuidv4(), group_id:req.params.id, title:title.trim(),
                   assign_id:assign_id||null, assign_name:member?member.name:'Unassigned',
                   priority, deadline:deadline||null, done:false, meeting_id,
                   created_at:new Date().toISOString() };
  db.tasks.push(task);
  writeDB(db);
  ok(res, task, 201);
});

app.patch('/api/groups/:gid/tasks/:tid/toggle', (req,res) => {
  const db  = readDB();
  const idx = db.tasks.findIndex(t => t.id === req.params.tid);
  if (idx===-1) return fail(res,'Task not found',404);
  db.tasks[idx].done       = !db.tasks[idx].done;
  db.tasks[idx].updated_at = new Date().toISOString();
  writeDB(db);
  ok(res, db.tasks[idx]);
});

app.delete('/api/groups/:gid/tasks/:tid', (req,res) => {
  const db = readDB();
  if (!db.tasks.find(t => t.id === req.params.tid)) return fail(res,'Task not found',404);
  db.tasks = db.tasks.filter(t => t.id !== req.params.tid);
  writeDB(db);
  ok(res, { deleted:req.params.tid });
});

// ── MEETING ROUTES ─────────────────────────────────────────
app.get('/api/groups/:id/meetings', (req,res) => {
  const db = readDB();
  ok(res, db.meetings.filter(m => m.group_id === req.params.id).sort((a,b)=>new Date(b.date)-new Date(a.date)));
});

app.post('/api/groups/:id/meetings', (req,res) => {
  const { title, date, notes='', attendees=[] } = req.body;
  if (!title || !title.trim()) return fail(res,'Meeting title is required');
  const db = readDB();
  if (!db.groups.find(g => g.id === req.params.id)) return fail(res,'Group not found',404);
  const meeting = { id:uuidv4(), group_id:req.params.id, title:title.trim(),
                    date:date||new Date().toISOString().split('T')[0],
                    notes, attendees, created_at:new Date().toISOString() };
  db.meetings.push(meeting);
  writeDB(db);
  ok(res, meeting, 201);
});

app.delete('/api/groups/:gid/meetings/:mid', (req,res) => {
  const db = readDB();
  if (!db.meetings.find(m => m.id === req.params.mid)) return fail(res,'Meeting not found',404);
  db.meetings  = db.meetings.filter(m => m.id !== req.params.mid);
  db.decisions = db.decisions.filter(d => d.meeting_id !== req.params.mid);
  writeDB(db);
  ok(res, { deleted:req.params.mid });
});

// ── DECISION ROUTES ────────────────────────────────────────
app.get('/api/groups/:id/decisions', (req,res) => {
  const db = readDB();
  ok(res, db.decisions.filter(d => d.group_id === req.params.id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)));
});

app.post('/api/groups/:id/decisions', (req,res) => {
  const { text, made_by, meeting_id=null } = req.body;
  if (!text || !text.trim()) return fail(res,'Decision text is required');
  const db = readDB();
  const decision = { id:uuidv4(), group_id:req.params.id, text:text.trim(),
                     made_by:made_by||'Team', meeting_id,
                     created_at:new Date().toISOString() };
  db.decisions.push(decision);
  writeDB(db);
  ok(res, decision, 201);
});

app.delete('/api/groups/:gid/decisions/:did', (req,res) => {
  const db = readDB();
  db.decisions = db.decisions.filter(d => d.id !== req.params.did);
  writeDB(db);
  ok(res, { deleted:req.params.did });
});

// ── AI ROUTES ──────────────────────────────────────────────
app.get('/api/groups/:id/ai/recommendations', (req,res) => {
  const db   = readDB();
  if (!db.groups.find(g => g.id === req.params.id)) return fail(res,'Group not found',404);
  ok(res, generateTaskRecommendations(db, req.params.id));
});

app.get('/api/groups/:id/ai/reminders', (req,res) => {
  const db = readDB();
  ok(res, getDeadlineReminders(db, req.params.id));
});

app.get('/api/groups/:gid/meetings/:mid/summary', (req,res) => {
  const db      = readDB();
  const meeting = db.meetings.find(m => m.id === req.params.mid);
  if (!meeting) return fail(res,'Meeting not found',404);
  const tasks     = db.tasks.filter(t => t.group_id === req.params.gid);
  const decisions = db.decisions.filter(d => d.group_id === req.params.gid);
  ok(res, { summary: generateMeetingSummary(meeting, tasks, decisions) });
});

// ── CATCH-ALL ──────────────────────────────────────────────
app.get('*', (req,res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('');
  console.log('  🤖  AI Group Project Manager');
  console.log('  ─────────────────────────────────────');
  console.log(`  🚀  App        http://localhost:${PORT}`);
  console.log(`  🌐  Landing    http://localhost:${PORT}/landing.html`);
  console.log(`  💾  Database   ./data/database.json`);
  console.log('  ─────────────────────────────────────');
  console.log('  Ctrl+C to stop\n');
});
