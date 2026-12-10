import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Search, Plus, Bell, User, LayoutDashboard, PackageSearch, MapPin, Sparkles, ShieldCheck, Menu, X, LogOut, Upload, CheckCircle2, Clock3, ChevronRight, Bot, ScanLine, MessageSquareText, Navigation, Timer, Settings, Users, FileText, Activity, ArrowLeft } from 'lucide-react';

const API = 'http://localhost:5000/api';
const categories = ['Electronics', 'ID Cards', 'Wallets', 'Books', 'Bags', 'Accessories', 'Clothing', 'Other'];

function App() {
  let [page, setPage] = useState(location.hash.slice(1) || 'home');
  const [auth, setAuth] = useState(() => JSON.parse(localStorage.getItem('findit-auth') || 'null'));
  const [menu, setMenu] = useState(false);
  const navigate = p => { setPage(p); location.hash = p; setMenu(false); window.scrollTo(0, 0); };
  useEffect(() => {
    const h = () => setPage(location.hash.slice(1) || 'home');
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const logout = () => { localStorage.removeItem('findit-auth'); setAuth(null); navigate('home'); };

  if (!auth && ['dashboard', 'lost', 'found', 'browse-lost', 'browse-found', 'matches', 'recoveries', 'notifications', 'profile', 'agents', 'admin', 'admin-reports', 'admin-users'].includes(page)) page = 'login';
  if (auth?.user.role === 'student' && page.startsWith('admin')) page = 'dashboard';

  return (
    <div className="app">
      {['home', 'login', 'register'].includes(page) ? (
        page === 'home' ? <Landing navigate={navigate} /> : <AuthPage mode={page} auth={auth} setAuth={setAuth} navigate={navigate} />
      ) : (
        <AppShell page={page} navigate={navigate} auth={auth} logout={logout} menu={menu} setMenu={setMenu}>
          {page === 'dashboard' && <Dashboard navigate={navigate} />}
          {page === 'lost' && <ReportForm type="lost" navigate={navigate} />}
          {page === 'found' && <ReportForm type="found" navigate={navigate} />}
          {['browse-lost', 'browse-found'].includes(page) && <Browse type={page === 'browse-lost' ? 'lost' : 'found'} />}
          {page === 'matches' && <Matches navigate={navigate} />}
          {page === 'recoveries' && <Recoveries />}
          {page === 'notifications' && <Notifications />}
          {page === 'profile' && <Profile auth={auth} />}
          {page === 'agents' && <Agents />}
          {page === 'admin' && <AdminDashboard />}
          {page === 'admin-reports' && <AdminReports />}
          {page === 'admin-users' && <AdminUsers />}
        </AppShell>
      )}
    </div>
  );
}

function Landing({ navigate }) {
  return <div className="landing">
    <nav className="landing-nav"><div className="brand"><div className="brand-mark"><ScanLine /></div><span>FINDIT <b>NEXUS</b></span></div>
      <div className="nav-links"><a href="#home">Home</a><a href="#how">How it works</a><a href="#features">Features</a></div>
      <div className="nav-actions"><button className="btn ghost" onClick={() => navigate('login')}>Sign in</button><button className="btn primary" onClick={() => navigate('register')}>Get started</button></div>
    </nav>
    <main>
      <section className="hero">
        <div className="hero-grid" />
        <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> AI-POWERED LOST & FOUND</div>
          <h1>Lost Something?<br/><span>Let’s Find It.</span></h1>
          <p>Reunite with your belongings faster using intelligent matching, verified recovery workflows, and real-time campus-wide alerts.</p>
          <div className="hero-actions"><button className="btn primary large" onClick={() => navigate('lost')}>Report lost item <ChevronRight size={18}/></button><button className="btn glass large" onClick={() => navigate('found')}>I found something</button></div>
          <div className="trust"><div className="avatars"><i>A</i><i>N</i><i>M</i></div><span><b>2,400+</b> items reunited</span></div>
        </div>
        <div className="hero-visual">
          <div className="match-card"><div className="match-head"><div><span className="pulse" />AI Match Found</div><b>94%</b></div><div className="item-preview"><div className="laptop"><div /></div><div><span>Laptop detected</span><strong>Silver 14” MacBook</strong><small><MapPin size={12}/> Main Library • 2nd floor</small></div></div><div className="match-bar"><i /></div><div className="match-factors"><span><CheckCircle2/> Category</span><span><CheckCircle2/> Location</span><span><CheckCircle2/> Description</span></div></div>
        </div>
      </section>
      <section className="stats"><div><strong>12.8K</strong><span>Items reported</span></div><div><strong>2,400+</strong><span>Successful reunions</span></div><div><strong>94%</strong><span>Match accuracy</span></div><div><strong>18 min</strong><span>Avg. response time</span></div></section>
      <section className="section" id="how"><div className="section-label">HOW IT WORKS</div><h2>Three steps to reunion</h2><div className="steps"><Step n="01" icon={<Upload/>} title="Report an item" text="Add a description and photo of your lost or found item."/><Step n="02" icon={<Bot/>} title="AI finds matches" text="Our coordinated agents compare visual and text signals."/><Step n="03" icon={<ShieldCheck/>} title="Verify & recover" text="Complete secure verification and receive your item."/></div></section>
      <section className="section features" id="features"><div className="section-label">INTELLIGENT PLATFORM</div><h2>Built for faster recoveries</h2><div className="feature-grid"><Feature icon={<ScanLine/>} title="Visual matching" text="Smart image and characteristic comparison."/><Feature icon={<Navigation/>} title="Location intelligence" text="Proximity-aware campus matching."/><Feature icon={<ShieldCheck/>} title="Safe verification" text="Private ownership questions and admin review."/><Feature icon={<Bell/>} title="Instant alerts" text="Real-time notifications when matches appear."/></div></section>
    </main>
  </div>;
}
function Step({n, icon, title, text}) { return <div className="step"><span>{n}</span><div className="step-icon">{icon}</div><h3>{title}</h3><p>{text}</p></div>; }
function Feature({icon,title,text}) { return <div className="feature"><div>{icon}</div><h3>{title}</h3><p>{text}</p></div>; }

function AuthPage({ mode, setAuth, navigate }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async e => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const r = await fetch(`${API}/auth/${mode}`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(form) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message);
      localStorage.setItem('findit-auth', JSON.stringify(data));
      setAuth(data); navigate(data.user.role === 'admin' ? 'admin' : 'dashboard');
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };
  return <div className="auth-page"><div className="auth-aside"><button className="back" onClick={() => navigate('home')}><ArrowLeft/> FINDIT NEXUS</button><div><div className="brand-mark"><ScanLine/></div><h2>Every item has a way home.</h2><p>Secure, intelligent recovery for your campus community.</p></div></div>
    <div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}><h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1><p>{mode === 'login' ? 'Sign in to manage your reports' : 'Join your campus lost & found network'}</p>
      {mode === 'register' && <label>Full name<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Alex Morgan"/></label>}
      <label>Email address<input required type="email" value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="you@university.edu"/></label>
      <label>Password<input required type="password" value={form.password} onChange={e => setForm({...form,password:e.target.value})} placeholder="••••••••"/></label>
      {error && <div className="error">{error}</div>}
      <button className="btn primary wide" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <div className="auth-switch">{mode === 'login' ? 'New here?' : 'Already have an account?'} <button type="button" onClick={() => navigate(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></div>
      {mode === 'login' && <div className="demo-hint">Demo: <b>aisha@demo.com</b> / <b>demo123</b> · Admin: <b>admin@findit.com</b> / <b>admin123</b></div>}
    </form></div></div>;
}

function AppShell({ children, page, navigate, auth, logout, menu, setMenu }) {
  const admin = auth?.user.role === 'admin';
  const items = [
    { id:'dashboard', icon:<LayoutDashboard />, label:'Dashboard' },
    { id:'lost', icon:<PackageSearch />, label:'Report lost' },
    { id:'found', icon:<Plus />, label:'Report found' },
    { id:'browse-lost', icon:<Search />, label:'Browse lost' },
    { id:'browse-found', icon:<Search />, label:'Browse found' },
    { id:'matches', icon:<Sparkles />, label:'AI Matches' },
    { id:'recoveries', icon:<ShieldCheck />, label:'Recoveries' },
    { id:'notifications', icon:<Bell />, label:'Notifications' },
    { id:'agents', icon:<Bot />, label:'AI Activity' },
  ];
  const adminItems = [{id:'admin',icon:<Activity />,label:'Admin overview'},{id:'admin-reports',icon:<FileText />,label:'Manage reports'},{id:'admin-users',icon:<Users />,label:'Manage users'}];
  return <div className="shell"><aside className={menu ? 'sidebar open' : 'sidebar'}><div className="side-brand"><div className="brand-mark"><ScanLine/></div><span>FINDIT <b>NEXUS</b></span><button onClick={()=>setMenu(false)}><X/></button></div>
    <nav>{items.map(i => <button key={i.id} className={page===i.id?'active':''} onClick={()=>navigate(i.id)}>{i.icon}<span>{i.label}</span></button>)}</nav>
    {admin && <><div className="side-label">ADMINISTRATION</div><nav>{adminItems.map(i => <button key={i.id} className={page===i.id?'active':''} onClick={()=>navigate(i.id)}>{i.icon}<span>{i.label}</span></button>)}</nav></>}
    <div className="side-user"><div className="avatar">{auth?.user.name?.[0] || 'U'}</div><div><strong>{auth?.user.name}</strong><span>{admin?'Administrator':'Student'}</span></div><button onClick={logout} title="Logout"><LogOut/></button></div>
  </aside><div className="content"><header><button className="mobile-menu" onClick={()=>setMenu(true)}><Menu/></button><div className="top-search"><Search/><input placeholder="Search reports, items, locations…"/></div><button className="icon-button" onClick={()=>navigate('notifications')}><Bell/><i /></button><button className="profile-chip" onClick={()=>navigate('profile')}><div className="avatar">{auth?.user.name?.[0]}</div><span>{auth?.user.name}<small>{admin?'Administrator':'Student'}</small></span></button></header><main className="main">{children}</main></div></div>;
}

function useApi(path, deps=[]){
  const [data,setData]=useState(null); const [loading,setLoading]=useState(true);
  useEffect(()=>{ const auth=JSON.parse(localStorage.getItem('findit-auth')||'{}');
    fetch(API+path,{headers:{Authorization:'Bearer '+auth.token}}).then(r=>r.json()).then(d=>setData(d)).finally(()=>setLoading(false)); },deps);
  return [data,loading];
}
function PageHead({title,subtitle,action}){return <div className="page-head"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>}

function Dashboard({navigate}) {
  const [d]=useApi('/dashboard');
  const chart=[{name:'Lost',value:d?.lost||0},{name:'Found',value:d?.found||0},{name:'Matches',value:d?.matches||0},{name:'Pending',value:d?.pending||0}];
  return <><PageHead title="Good morning" subtitle="Here’s what’s happening with your reports." action={<><button className="btn outline" onClick={()=>navigate('found')}>Report found</button><button className="btn primary" onClick={()=>navigate('lost')}><Plus/> Report lost</button></>}/>
    <div className="metric-grid"><Metric icon={<PackageSearch/>} label="Lost reports" value={d?.lost||0} color="blue"/><Metric icon={<CheckCircle2/>} label="Found reports" value={d?.found||0} color="cyan"/><Metric icon={<Sparkles/>} label="Potential matches" value={d?.matches||0} color="violet"/><Metric icon={<Clock3/>} label="Pending verification" value={d?.pending||0} color="orange"/></div>
    <div className="dashboard-grid"><div className="panel"><div className="panel-head"><div><h3>Report activity</h3><p>Your recent item reports</p></div><button onClick={()=>navigate('browse-lost')}>View all</button></div><div className="chart"><ResponsiveContainer width="100%" height={230}><BarChart data={chart}><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="value" fill="#2563eb" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div></div>
    <div className="panel"><div className="panel-head"><div><h3>Recent reports</h3><p>Latest submissions</p></div></div><div className="recent">{(d?.recent || []).map(r => (
      <div className="recent-row" key={r._id}><div className="item-icon"><PackageSearch/></div><div><strong>{r.itemName}</strong><span>{r.location}</span></div><em>{r.status}</em></div>
    ))}{(!d?.recent?.length) && <Empty text="No reports yet"/>}</div></div></div>
  </>;
}
function Metric({icon,label,value,color}){return <div className="metric"><div className={'metric-icon '+color}>{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>}

function ReportForm({type,navigate}) {
  const [form,setForm]=useState({itemName:'',category:'Electronics',description:'',date:'',time:'',location:'',characteristics:'',contactPreference:'Email'});
  const [file,setFile]=useState(null); const [done,setDone]=useState(false); const [error,setError]=useState('');
  const submit=async e=>{e.preventDefault(); const auth=JSON.parse(localStorage.getItem('findit-auth')); const fd=new FormData();
    Object.entries({...form,type}).forEach(([k,v])=>fd.append(k,v)); if(file)fd.append('image',file);
    const r=await fetch(API+'/reports',{method:'POST',headers:{Authorization:'Bearer '+auth.token},body:fd}); const data=await r.json();
    if(!r.ok)setError(data.message||'Could not submit report'); else setDone(true);
  };
  if(done)return <div className="success-page"><div className="success-icon"><CheckCircle2/></div><h1>Report submitted</h1><p>Our AI matching agents are reviewing potential matches now.</p><div className="success-actions"><button className="btn primary" onClick={()=>navigate('matches')}>View matches</button><button className="btn outline" onClick={()=>navigate('dashboard')}>Go to dashboard</button></div></div>;
  return <><PageHead title={`Report ${type} item`} subtitle={`Provide details about the item you ${type==='lost'?'lost':'found'}.`}/>
  <form className="report-form" onSubmit={submit}><section className="form-section"><div className="form-section-head"><span>1</span><div><h3>Item details</h3><p>Tell us what the item looks like</p></div></div><div className="form-grid"><label>{type==='lost'?'Lost':'Found'} item name *<input required value={form.itemName} onChange={e=>setForm({...form,itemName:e.target.value})} placeholder="e.g. Silver 14-inch laptop"/></label><label>Category *<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="span">Description *<textarea required value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe color, brand, size, and visible details"/></label><label className="span">Unique identifying characteristics<input value={form.characteristics} onChange={e=>setForm({...form,characteristics:e.target.value})} placeholder="Stickers, scratches, engravings, contents…"/></label></div></section>
  <section className="form-section"><div className="form-section-head"><span>2</span><div><h3>When & where</h3><p>Add the best estimate you can</p></div></div><div className="form-grid"><label>Date *<input required type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label>Approximate time *<input required type="time" value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></label><label className="span">Location *<input required value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="Building, room, or landmark"/></label></div></section>
  <section className="form-section"><div className="form-section-head"><span>3</span><div><h3>Photo & contact</h3><p>Images improve estimated match confidence</p></div></div><div className="upload-row"><label className="dropzone"><Upload/><strong>{file?file.name:'Choose an image'}</strong><span>JPEG, PNG or WebP · 5 MB max</span><input type="file" accept="image/*" onChange={e=>setFile(e.target.files[0])}/></label><label>Contact preference<select value={form.contactPreference} onChange={e=>setForm({...form,contactPreference:e.target.value})}><option>Email</option><option>In-app notification</option><option>Phone call</option></select></label></div></section>
  {error&&<div className="error">{error}</div>}<div className="form-actions"><button type="button" className="btn outline" onClick={()=>navigate('dashboard')}>Cancel</button><button className="btn primary"><Sparkles/> Submit & find matches</button></div></form></>;
}

function Browse({type}) {
  const [q,setQ]=useState(''); const [cat,setCat]=useState(''); const [data,loading]=useApi(`/reports?type=${type}&search=${encodeURIComponent(q)}&category=${encodeURIComponent(cat)}`,[q,cat]);
  return <><PageHead title={`Browse ${type} items`} subtitle={`Explore items reported as ${type}.`}/><div className="filterbar"><div className="top-search"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search item name or description"/></div><select value={cat} onChange={e=>setCat(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></div>
  {loading ? <div className="loading"/> : <div className="item-grid">{(data || []).map(r => (
    <div className="item-card" key={r._id}><div className={'item-cover '+(r.image?'photo':'')}>{r.image ? <img src={'http://localhost:5000'+r.image}/> : <PackageSearch/>}<span>{r.category}</span></div><div className="item-body"><h3>{r.itemName}</h3><p>{r.description}</p><small><MapPin/> {r.location}</small><div><em>{r.status}</em><span>{r.date}</span></div></div></div>
  ))}</div>}
  </>;
}
function Matches({navigate}) {
  const [data,loading]=useApi('/matches');
  return <><PageHead title="AI Matches" subtitle="Potential matches ranked by confidence."/><div className="match-list">{loading ? <div className="loading"/> : ((data || []).length ? (data || []).map(m => (
    <div className="match-result" id={'match-'+m._id} key={m._id}><div className="score-ring" style={{'--score':`${m.score*3.6}deg`}}><div><strong>{m.score}%</strong><span>confidence</span></div></div><div className="match-info"><div className="status-line"><span className={m.status==='likely'?'likely':'possible'}>{m.status} match</span></div><h3>{m.lostReport?.itemName} ↔ {m.foundReport?.itemName}</h3><div className="reason-list">{(m.reasons || []).slice(0,3).map(r => <span key={r}><CheckCircle2/> {r}</span>)}</div></div><button className="btn outline" onClick={()=>document.querySelector('#match-'+m._id)?.scrollIntoView()}>View details</button></div>
  )) : <Empty text="No matches found yet"/>)}</div></>;
}

function Recoveries() {
  const [data,loading]=useApi('/recoveries'); const [selected,setSelected]=useState(null); const [answers,setAnswers]=useState(['','']);
  const submit=async()=>{const auth=JSON.parse(localStorage.getItem('findit-auth')); const r=await fetch(API+'/recoveries',{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({matchId:selected,answers})}); if(r.ok){setSelected(null);location.reload();}};
  return <><PageHead title="Recovery requests" subtitle="Submit verification evidence and track recovery status."/><div className="table-wrap">{loading?<div className="loading"/>:<table><thead><tr><th>Match</th><th>Claimant</th><th>Submitted</th><th>Status</th></tr></thead><tbody>{data?.map(r=><tr key={r._id}><td>{r.match?.lostReport?.itemName||r.match?.lostReport||'Laptop match'}</td><td>{r.claimant?.name||'You'}</td><td>{new Date(r.createdAt||Date.now()).toLocaleDate()}</td><td><span className={'badge '+r.status}>{r.status}</span></td></tr>)}</tbody></table>}{!data?.length&&<div className="table-empty">No recovery requests yet</div>}</div>
  <div className="panel verify-panel"><h3>Start verification</h3><p>Answer private questions for an available AI match.</p><button className="btn primary" onClick={()=>setSelected(prompt('Enter Match ID from AI Matches, or leave blank:'))}>New recovery request</button></div>
  {selected&&<div className="modal-back"><div className="modal"><h2>Ownership verification</h2><p>Do not share sensitive information unless you are comfortable with administrator review.</p><label>What unique characteristic was on the item?<textarea value={answers[0]} onChange={e=>setAnswers([e.target.value,answers[1]])}/></label><label>Where and when did you last see it?<textarea value={answers[1]} onChange={e=>setAnswers([answers[0],e.target.value])}/></label><div className="form-actions"><button className="btn outline" onClick={()=>setSelected(null)}>Cancel</button><button className="btn primary" onClick={submit}>Submit request</button></div></div></div>}</>;
}
function Notifications() {
  const [data,loading]=useApi('/notifications');
  const mark=async n=>{const auth=JSON.parse(localStorage.getItem('findit-auth')); await fetch(API+'/notifications/'+n._id+'/read',{method:'PATCH',headers:{Authorization:'Bearer '+auth.token}}); n.read=true};
  return <><PageHead title="Notifications" subtitle="Updates about matches and recovery requests."/><div className="notifications">{loading ? <div className="loading"/> : ((data || []).length ? (data || []).map(n => (
    <div className={n.read?'notification':'notification unread'} key={n._id} onClick={()=>mark(n)}><div className="notification-icon"><Bell/></div><div><h3>{n.title}</h3><p>{n.message}</p><span>{new Date(n.createdAt||Date.now()).toLocaleString()}</span></div>{!n.read&&<i/>}</div>
  )) : <Empty text="You’re all caught up"/>)}</div></>;
}
function Profile({auth}){return <><PageHead title="Profile" subtitle="Account and notification preferences."/><div className="profile-card"><div className="large-avatar">{auth.user.name[0]}</div><h2>{auth.user.name}</h2><p>{auth.user.email}</p><span className="badge likely">{auth.user.role}</span><div className="profile-settings"><label>Email notifications<input type="checkbox" defaultChecked/></label><label>Possible match alerts<input type="checkbox" defaultChecked/></label></div></div></>}
function Agents(){
  const [data,loading]=useApi('/agents');
  const agents=[['Image Agent',<ScanLine/>,'Estimated visual similarity'],['Description Agent',<MessageSquareText/>,'Keyword analysis'],['Location Agent',<Navigation/>,'Location proximity'],['Time Agent',<Timer/>,'Date and time comparison'],['Matching Orchestrator',<Sparkles/>,'Weighted final score'],['Verification Agent',<ShieldCheck/>,'Ownership questions']];
  return <><PageHead title="AI Activity Center" subtitle="Live status of the deterministic, locally coordinated matching workflow."/><div className="agent-grid">{agents.map(([name,icon,detail])=>{const item=data?.find(d=>d.agent===name);return <div className="agent-card" key={name}><div className="agent-icon">{icon}</div><div><h3>{name}</h3><p>{detail}</p></div><span className="agent-status"><i/> {item?'Completed':'Ready'}</span></div>})}</div><div className="panel activity-panel"><h3>Recent activity</h3>{loading?<div className="loading"/>:<div className="timeline">{data?.slice(0,12).map(a=><div key={a._id}><span/><p><strong>{a.agent}</strong> — {a.detail}</p><small>{new Date(a.createdAt||Date.now()).toLocaleTimeString()}</small></div>)}</div>}</div></>;
}
function Empty({text}){return <div className="empty"><div><PackageSearch/></div><p>{text}</p></div>}

function AdminDashboard(){
  const [s]=useApi('/admin/stats');
  const chart=[{name:'Lost',value:s?.lost||0},{name:'Found',value:s?.found||0},{name:'Matches',value:s?.matches||0},{name:'Recovered',value:s?.recovered||0}];
  return <><PageHead title="Admin overview" subtitle="Campus lost & found operations."/><div className="metric-grid admin-metrics"><Metric icon={<Users/>} label="Total users" value={s?.users||0} color="blue"/><Metric icon={<PackageSearch/>} label="Lost items" value={s?.lost||0} color="cyan"/><Metric icon={<CheckCircle2/>} label="Found items" value={s?.found||0} color="violet"/><Metric icon={<ShieldCheck/>} label="Pending reviews" value={s?.pending||0} color="orange"/></div><div className="dashboard-grid"><div className="panel"><div className="panel-head"><h3>Report analytics</h3></div><div className="chart"><ResponsiveContainer width="100%" height={280}><BarChart data={chart}><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#1d4ed8" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div></div><div className="panel"><div className="panel-head"><h3>System status</h3></div><div className="system-status"><Status label="Database" value="Operational"/><Status label="Matching engine" value="Running"/><Status label="Notifications" value="Active"/><Status label="Upload storage" value="Local"/></div></div></div></>;
}
function Status({label,value}){return <div><span>{label}</span><strong><i/> {value}</strong></div>}
function AdminReports(){
  const [data,loading]=useApi('/reports');
  const update=async(r,status)=>{const auth=JSON.parse(localStorage.getItem('findit-auth')); await fetch(API+'/reports/'+r._id+'/status',{method:'PATCH',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({status})}); location.reload()};
  return <><PageHead title="Reports management" subtitle="Review and moderate all item reports."/><div className="table-wrap">{loading?<div className="loading"/>:<table><thead><tr><th>Item</th><th>Type</th><th>Category</th><th>Location</th><th>Status</th><th>Action</th></tr></thead><tbody>{data?.map(r=><tr key={r._id}><td><strong>{r.itemName}</strong></td><td>{r.type}</td><td>{r.category}</td><td>{r.location}</td><td><span className={'badge '+r.status}>{r.status}</span></td><td><button className="text-btn" onClick={()=>update(r,r.status==='recovered'?'active':'recovered')}>{r.status==='recovered'?'Reopen':'Mark recovered'}</button></td></tr>)}</tbody></table>}</div></>;
}
function AdminUsers(){
  const [data,loading]=useApi('/admin/users');
  const change=async u=>{const auth=JSON.parse(localStorage.getItem('findit-auth')); await fetch(API+'/admin/users/'+u._id+'/role',{method:'PATCH',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({role:u.role==='admin'?'student':'admin'})}); location.reload()};
  return <><PageHead title="User management" subtitle="Manage accounts and role permissions."/><div className="table-wrap">{loading?<div className="loading"/>:<table><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Joined</th><th>Action</th></tr></thead><tbody>{data?.map(u=><tr key={u._id}><td><strong>{u.name}</strong></td><td>{u.email}</td><td><span className={'badge '+(u.role==='admin'?'likely':'possible')}>{u.role}</span></td><td>{new Date(u.createdAt||Date.now()).toLocaleDate()}</td><td><button className="text-btn" onClick={()=>change(u)}>Change role</button></td></tr>)}</tbody></table>}</div></>;
}

export default App;
