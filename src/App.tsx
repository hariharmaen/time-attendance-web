import './requests-navigation.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LiveDashboard } from './features/reporting/LiveDashboard';
import { LocationsPage } from './features/locations/LocationsPage';
import { DevicesPage } from './features/devices/DevicesPage';
import { EmployeeDevicesPage } from './features/employee-devices/EmployeeDevicesPage';
import { LevelsPage } from './features/levels/LevelsPage';
import { PositionsPage } from './features/positions/PositionsPage';
import { EmployeesPage } from './features/employees/EmployeesPage';
import { WorktimesPage } from './features/worktimes/WorktimesPage';
import { SchedulesPage } from './features/schedules/SchedulesPage';
import { EmployeeSchedulesPage } from './features/employee-schedules/EmployeeSchedulesPage';
import { AttendancePage } from './features/attendance/AttendancePage';
import { ExceptionsPage } from './features/exceptions/ExceptionsPage';
import { ManualCorrectionPage } from './features/attendance/ManualCorrectionPage';
import { ReasonsPage } from './features/reasons/ReasonsPage';
import { EmployeeReasonsPage } from './features/reasons/EmployeeReasonsPage';
import { Button, EmptyState, SearchField, StatusBadge } from './components/ui';
import { signIn, friendlyLoginError, sessionIsActive, authorizationHeader, type AuthSession } from './features/auth/auth';
import { apiRequest, ApiError } from './lib/api/client';
import { readStoredSession, saveStoredSession, clearStoredSession } from './features/auth/browserSession';
import { Activity, ArrowRight, Bell, CalendarDays, ChartNoAxesColumn, Check, ChevronDown, Clock3, Eye, EyeOff, Fingerprint, LayoutDashboard, LockKeyhole, Menu, Settings2, ShieldCheck, Users, X, CalendarCheck, ClipboardList, AlertCircle, FileBarChart, Building2, ArrowUpRight, Download, ChevronLeft, ChevronRight, LogOut, UserRound } from 'lucide-react';

type Screen = 'login' | 'dashboard';
const items = [
  {label:'Dashboard',icon:LayoutDashboard},
  {label:'Employees',icon:Users},
  {label:'Organization Levels',icon:Building2},
  {label:'Positions',icon:Users},
  {label:'Devices',icon:Fingerprint},
  {label:'Worktimes',icon:Clock3},
  {label:'Schedules',icon:CalendarDays},
  {label:'Employee Schedules',icon:CalendarDays},
  {label:'Scheduling',icon:CalendarDays},
  {label:'Attendance',icon:Clock3},
  {label:'Exceptions',icon:AlertCircle},
  {label:'Requests',icon:ClipboardList},
  {label:'Operations',icon:ClipboardList},
  {label:'Reports',icon:FileBarChart},
  {label:'Administration',icon:Settings2},
];
const attendance = [
 {code:'EMP-001',name:'Andi Pratama', location:'Head Office',shift:'08:00 – 17:00',first:'07:54',last:'17:04',state:'Present'},
 {code:'EMP-002',name:'Siti Rahmawati',location:'Head Office',shift:'08:00 – 17:00',first:'08:18',last:'17:05',state:'Late'},
 {code:'EMP-003',name:'Budi Santoso',location:'Branch Depok',shift:'22:00 – 06:00',first:'21:57',last:'06:07',state:'Present'},
 {code:'EMP-004',name:'Nadia Putri',location:'Head Office',shift:'08:00 – 17:00',first:'—',last:'—',state:'Incomplete'},
];
function Brand({light=false}: {light?:boolean}) { return <div className={'brand '+(light?'brand-light':'')}><div className="brand-mark"><Fingerprint size={23} strokeWidth={2.3}/></div><div><div className="brand-name">Time Attendance</div><div className="brand-sub">WORKFORCE MANAGEMENT</div></div></div> }
function Login({onPreview,onAuthenticated,sessionNotice}: {onPreview:()=>void;onAuthenticated:(session:AuthSession)=>void;sessionNotice:string}) {
 const [reveal,setReveal]=useState(false);
 const [username,setUsername]=useState('');
 const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function submit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy) return;
  setError('');
  const user = username.trim();
  if (!user || !password) { setError('Enter username and password.'); return; }
  setBusy(true);
  try { const session = await signIn(user,password); setPassword(''); onAuthenticated(session); }
  catch (reason) { setPassword(''); setError(friendlyLoginError(reason)); }
  finally { setBusy(false); }
 }
 return <div className="login-layout">
  <section className="login-art">
   <div className="login-art-top"><Brand light/></div>
   <div className="login-art-body"><div className="art-kicker"><span className="kicker-dot"/> WORKFORCE INTELLIGENCE PLATFORM</div><h1>Make every workday<br/><em>count.</em></h1><p>One clear view of attendance, schedules, and operational workflows — built for teams that keep moving.</p>
    <div className="art-glass"><div className="glass-head"><span><Activity size={16}/> Attendance overview</span><span className="glass-period">Illustrative preview</span></div><div className="glass-metrics"><div><span>On time</span><strong>92.4%</strong><small>Illustrative</small></div><div><span>Workforce</span><strong>120</strong><small>Sample employees</small></div></div><div className="glass-bars"><i style={{height:'44%'}}/><i style={{height:'69%'}}/><i style={{height:'57%'}}/><i style={{height:'83%'}}/><i style={{height:'74%'}}/><i style={{height:'91%'}}/><i style={{height:'68%'}}/><i style={{height:'100%'}}/><i style={{height:'81%'}}/><i style={{height:'92%'}}/><i style={{height:'77%'}}/><i style={{height:'96%'}}/></div></div>
   </div>
   <div className="art-bottom">Time Attendance <span>·</span> UI prototype P7-02</div>
  </section>
  <section className="login-main"><div className="login-mobile-brand"><Brand/></div><div className="login-panel"><span className="eyebrow">WELCOME BACK</span><h2>Sign in to your workspace</h2><p className="muted">Enter your account details to continue.</p>
    <div className="notice"><ShieldCheck size={17}/><span>Secure sign-in uses the Time Attendance API. Authenticated reports are live; design preview is illustrative.</span></div>
    {sessionNotice && <div className="session-expired-notice" role="status"><AlertCircle size={17}/><span>{sessionNotice}</span></div>}
    <form onSubmit={submit}><label htmlFor="identity">Username</label><div className="field"><Users size={17}/><input id="identity" autoComplete="username" placeholder="Enter your username" maxLength={64} value={username} onChange={e=>setUsername(e.target.value)} disabled={busy} required/></div><div className="password-row"><label htmlFor="password">Password</label><span className="support-note">Contact administrator for access</span></div><div className="field"><LockKeyhole size={17}/><input id="password" type={reveal?'text':'password'} autoComplete="current-password" placeholder="Enter password" maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy} required/><button type="button" className="field-action" onClick={()=>setReveal(v=>!v)} aria-label={reveal?'Hide password':'Show password'}>{reveal?<EyeOff size={18}/>:<Eye size={18}/>}</button></div><div role="alert" aria-live="polite" className="auth-error">{error}</div><Button variant="primary" disabled={busy} type="submit">{busy ? 'Signing in...' : 'Sign in'} <ArrowRight size={17}/></Button></form>
    <div className="preview-separator"><span>INTERFACE PREVIEW</span></div><Button onClick={onPreview}>View dashboard design <ArrowUpRight size={16}/></Button><p className="footnote">The design preview uses illustrative data; sign in to view live reports.</p>
   </div><div className="login-footer">© 2026 Time Attendance · Frontend blueprint</div></section>
 </div>
}
function Dashboard({onLogin,authenticated,onLogout,session,onUnauthorized}:{onLogin:()=>void;authenticated:boolean;onLogout:()=>void;session:AuthSession | null;onUnauthorized:()=>void}) {
 const [accountMenuOpen,setAccountMenuOpen]=useState(false);const accountMenuRef=useRef<HTMLDivElement>(null);const [nav,setNav]=useState('Dashboard');const [devicesExpanded,setDevicesExpanded]=useState(false);const [schedulingExpanded,setSchedulingExpanded]=useState(false);const [attendanceExpanded,setAttendanceExpanded]=useState(false);const [requestsExpanded,setRequestsExpanded]=useState(false);const [menu,setMenu]=useState(false);const [compact,setCompact]=useState(false);const [query,setQuery]=useState('');const [location,setLocation]=useState('All locations');
 useEffect(() => {
  if (!menu) return;
  const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false); };
  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
 }, [menu]);
 useEffect(() => {
  if (!accountMenuOpen) return;
  const onPointerDown = (event: PointerEvent) => {
   if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false);
  };
  const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setAccountMenuOpen(false); };
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('keydown', onEscape);
  return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onEscape); };
 }, [accountMenuOpen]);
 const accountLabel = session?.username || (authenticated ? 'Signed in' : 'Preview User');
 const accountInitial = session?.username ? session.username.trim().slice(0, 1).toUpperCase() : 'U';
 const filtered=attendance.filter(a => (location==='All locations'||a.location===location) && [a.code,a.name,a.state].some(t=>t.toLowerCase().includes(query.toLowerCase())));
 return <div className={'dashboard-layout '+(compact?'compact':'')}>
  {menu && <button className="mobile-overlay" aria-label="Close menu" onClick={()=>setMenu(false)}/>}
  <aside id="main-navigation" className={'sidebar '+(menu?'sidebar-open':'')}><div className="side-top"><Brand/><button className="small-icon mobile-close" aria-label="Close navigation" onClick={()=>setMenu(false)}><X size={19}/></button></div><div className="side-workspace"><span className="workspace-monogram">TA</span><div className="workspace-text"><b>Organization</b><small>{authenticated ? 'Live reporting workspace' : 'UI Demo Workspace'}</small></div><ChevronDown size={16}/></div><div className="nav-caption">WORKSPACE</div><nav aria-label="Main navigation">{items.map(({label,icon:Icon})=>label==='Devices' ? <div key="Devices" className="ta-devices-nav-group"><button type="button" className={'nav-link '+(['Device Management','Employee Devices','Device Locations'].includes(nav)?'nav-selected':'')} aria-expanded={devicesExpanded} onClick={()=>setDevicesExpanded(v=>!v)}><Icon size={18}/><span>Devices</span><ChevronDown size={15}/></button>{devicesExpanded && <div className="ta-devices-nav-sub">{[{label:'Device Management',title:'Device Management'},{label:'Employee Devices',title:'Employee Devices'},{label:'Device Locations',title:'Device Locations'}].map(child=><button key={child.label} type="button" className={'nav-link '+(nav===child.label?'nav-selected':'')} onClick={()=>{setNav(child.label);setMenu(false)}}><span>{child.title}</span></button>)}</div>}</div> : label==='Scheduling' ? <div key="Scheduling" className="ta-scheduling-group"><button type="button" className={'nav-link ta-scheduling-parent '+(['Worktimes','Schedules','Employee Schedules'].includes(nav)?'nav-selected':'')} aria-expanded={schedulingExpanded} aria-controls="ta-scheduling-subnav" onClick={()=>setSchedulingExpanded(v=>!v)}><Icon size={18}/><span>Scheduling</span><ChevronDown size={15} className={'ta-scheduling-chevron '+(schedulingExpanded?'ta-scheduling-chevron-open':'')}/></button>{schedulingExpanded && <div id="ta-scheduling-subnav" className="ta-scheduling-subnav">{['Worktimes','Schedules','Employee Schedules'].map(child=><button key={child} type="button" className={'nav-link ta-scheduling-child '+(nav===child?'nav-selected':'')} aria-current={nav===child?'page':undefined} onClick={()=>{setNav(child);setMenu(false)}}><span>{child}</span></button>)}</div>}</div> : label==='Attendance' ? <div key="Attendance" className="ta-attendance-group"><button type="button" className={'nav-link ta-attendance-parent '+(['Attendance','Manual Correction','Exceptions'].includes(nav)?'nav-selected':'')} aria-expanded={attendanceExpanded} aria-controls="ta-attendance-subnav" onClick={()=>setAttendanceExpanded(v=>!v)}><Icon size={18}/><span>Attendance</span><ChevronDown size={15} className={'ta-attendance-chevron '+(attendanceExpanded?'ta-attendance-chevron-open':'')}/></button>{attendanceExpanded && <div id="ta-attendance-subnav" className="ta-attendance-subnav">{[{label:'Attendance',title:'Records'},{label:'Manual Correction',title:'Manual Correction'},{label:'Exceptions',title:'Exceptions'}].map(child=><button key={child.label} type="button" className={'nav-link ta-attendance-child '+(nav===child.label?'nav-selected':'')} aria-current={nav===child.label?'page':undefined} onClick={()=>{setNav(child.label);setMenu(false)}}><span>{child.title}</span></button>)}</div>}</div> : label==='Requests' ? <div key="Requests" className="ta-requests-group"><button type="button" className={'nav-link ta-requests-parent '+(['Reasons','Employee Reasons'].includes(nav)?'nav-selected':'')} aria-expanded={requestsExpanded} aria-controls="ta-requests-subnav" onClick={()=>setRequestsExpanded(v=>!v)}><Icon size={18}/><span>Requests</span><ChevronDown size={15} className={'ta-requests-chevron '+(requestsExpanded?'ta-requests-chevron-open':'')}/></button>{requestsExpanded && <div id="ta-requests-subnav" className="ta-requests-subnav">{[{label:'Reasons',title:'Reasons'},{label:'Employee Reasons',title:'Employee Requests'}].map(child=><button key={child.label} type="button" className={'nav-link ta-requests-child '+(nav===child.label?'nav-selected':'')} aria-current={nav===child.label?'page':undefined} onClick={()=>{setNav(child.label);setMenu(false)}}><span>{child.title}</span></button>)}</div>}</div> : ['Worktimes','Schedules','Employee Schedules','Exceptions'].includes(label) ? null : <button key={label} className={'nav-link '+(nav===label?'nav-selected':'')} onClick={()=>{setNav(label);setMenu(false)}}><Icon size={18}/><span>{label}</span>{label==='Exceptions'&&!authenticated&&<em>3</em>}</button>)}</nav><div className="side-footer"><button className="collapse-link" onClick={()=>setCompact(v=>!v)}><ChevronLeft size={17}/><span>{compact?'Expand sidebar':'Collapse sidebar'}</span></button></div></aside>
  <div className="main-content"><header className="topbar"><div className="top-left"><button className="small-icon mobile-menu" aria-label="Open navigation" aria-controls="main-navigation" aria-expanded={menu} onClick={()=>setMenu(true)}><Menu size={21}/></button><span className="breadcrumb">Workspace <ChevronRight size={15}/> {nav}</span></div><div className="top-right">{!authenticated && <span className="demo-pill">DEMO DATA</span>}<button className="small-icon" aria-label="Notifications preview" title="Notifications not connected"><Bell size={19}/></button><div className="ta-account" ref={accountMenuRef}><button type="button" className="ta-account-trigger" aria-label={`Account menu: ${accountLabel}`} aria-haspopup="menu" aria-controls="ta-account-dropdown" aria-expanded={accountMenuOpen} onClick={()=>setAccountMenuOpen(v=>!v)}><span className="avatar avatar-small ta-account-avatar">{accountInitial}</span><span className="ta-account-label">{accountLabel}</span><ChevronDown size={15}/></button>{accountMenuOpen && <div id="ta-account-dropdown" className="ta-account-dropdown" role="menu"><div className="ta-account-summary"><UserRound size={16}/><span>{accountLabel}</span></div><button type="button" role="menuitem" className="ta-account-logout" onClick={()=>{setAccountMenuOpen(false);if(authenticated)onLogout();else onLogin();}}><LogOut size={16}/>{authenticated?'Sign out':'Back to sign in'}</button></div>}</div></div></header>
   <main id="main-content" className="page-content">{nav==='Employee Reasons' && authenticated && session ? <EmployeeReasonsPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Reasons' && authenticated && session ? <ReasonsPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Manual Correction' && authenticated && session ? <ManualCorrectionPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Exceptions' && authenticated && session ? <ExceptionsPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Attendance' && authenticated && session ? <AttendancePage session={session} onUnauthorized={onUnauthorized}/> : nav==='Employee Schedules' && authenticated && session ? <EmployeeSchedulesPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Schedules' && authenticated && session ? <SchedulesPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Worktimes' && authenticated && session ? <WorktimesPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Employees' && authenticated && session ? <EmployeesPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Organization Levels' && authenticated && session ? <LevelsPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Positions' && authenticated && session ? <PositionsPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Employee Devices' && authenticated && session ? <EmployeeDevicesPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Device Management' && authenticated && session ? <DevicesPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Device Locations' && authenticated && session ? <LocationsPage session={session} onUnauthorized={onUnauthorized}/> : nav==='Dashboard' && authenticated && session ? <LiveDashboard session={session} onUnauthorized={onUnauthorized}/> : nav==='Dashboard'?<><div className="title-row"><div><div className="page-kicker">OPERATIONS OVERVIEW</div><h1>Good morning <span className="wave">✳</span></h1><p>Here's a snapshot of your workforce today.</p></div><div className="title-actions"><Button variant="filter" onClick={onLogin}>View login design <ArrowUpRight size={16}/></Button><Button variant="filter" disabled title="Not connected to backend"><Download size={16}/> Export</Button></div></div>
    <div className="dash-filters"><div className="date-chip"><CalendarDays size={17}/> Sample day <b>Nov 30, 2026</b></div><label className="location-select"><Building2 size={17}/><select aria-label="Location filter" value={location} onChange={e=>setLocation(e.target.value)}><option>All locations</option><option>Head Office</option><option>Branch Depok</option></select><ChevronDown size={15}/></label></div>
    <div className="stats-grid"><Stat title="Scheduled employees" value="120" detail="Sample workforce" icon={Users} tone="blue"/><Stat title="Present" value="108" detail="90% of scheduled" icon={Check} tone="green"/><Stat title="Late arrivals" value="7" detail="Attention recommended" icon={Clock3} tone="amber"/><Stat title="Open exceptions" value="3" detail="Requires review" icon={AlertCircle} tone="red"/></div>
    <div className="insights-grid"><section className="surface-card chart-card"><div className="card-header"><div><h3>Attendance trend</h3><p>Illustrative attendance over the last 7 days</p></div><span className="minor-tag">Last 7 days</span></div><div className="bar-chart" role="img" aria-label="Sample attendance chart, seven bars"><div className="chart-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span></div><div className="chart-body">{[82,87,73,91,84,94,89].map((v,i)=><div key={i} className="bar-column"><div className="bar-track"><div className={'bar-fill '+(i===5?'bar-highlight':'')} style={{height:v+'%'}}/></div><span>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</span></div>)}</div></div></section><section className="surface-card quick-card"><div className="card-header"><div><h3>Needs attention</h3><p>Sample operational alerts</p></div><span className="quick-count">3 items</span></div><div className="attention-row"><span className="attention-icon red"><AlertCircle size={17}/></span><div><b>Missing clock-out</b><small>1 attendance record</small></div><ChevronRight size={17}/></div><div className="attention-row"><span className="attention-icon amber"><Clock3 size={17}/></span><div><b>Late attendance</b><small>1 review recommended</small></div><ChevronRight size={17}/></div><div className="attention-row"><span className="attention-icon blue"><CalendarCheck size={17}/></span><div><b>Pending shift request</b><small>1 approval pending</small></div><ChevronRight size={17}/></div><div className="quick-footer">Operational actions will be enabled after API integration.</div></section></div>
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Attendance records</h3><p>Example records for UI layout validation</p></div><SearchField label="Search sample records" placeholder="Search employee or status..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>LOCATION</th><th>WORKTIME</th><th>CLOCK IN</th><th>CLOCK OUT</th><th>STATUS</th></tr></thead><tbody>{filtered.map(a=><tr key={a.code}><td><div className="employee-cell"><span className="employee-avatar">{a.name.split(' ').slice(0,2).map(s=>s[0]).join('')}</span><span><b>{a.name}</b><small>{a.code}</small></span></div></td><td>{a.location}</td><td>{a.shift}</td><td>{a.first}</td><td>{a.last}</td><td><StatusBadge status={a.state as 'Present' | 'Late' | 'Incomplete'}/></td></tr>)}</tbody></table>{filtered.length===0&&<EmptyState title="No matching sample records" description="Try another name, code, status, or location."/>}</div><div className="table-foot"><span>Showing {filtered.length} of {attendance.length} sample records</span><span>Demo table · API pagination pending</span></div></section>
   </>:<section className="placeholder-page"><span className="placeholder-icon"><ChartNoAxesColumn size={32}/></span><h2>{nav}</h2><p>This module is part of the frontend roadmap. The page is intentionally not connected to backend APIs yet.</p><Button onClick={()=>setNav('Dashboard')}>Return to dashboard <ArrowRight size={16}/></Button></section>}</main>
  </div>
 </div>
}
function Stat({title,value,detail,icon:Icon,tone}:{title:string,value:string,detail:string,icon:typeof Users,tone:string}) {return <div className="stat-card"><div className="stat-top"><span>{title}</span><span className={'stat-icon '+tone}><Icon size={19}/></span></div><strong>{value}</strong><small>{detail}</small></div>}
export default function App(){
 const [startup] = useState(readStoredSession);
 const [screen,setScreen]=useState<Screen>(startup.session ? 'dashboard' : 'login');
 const [session,setSession]=useState<AuthSession | null>(startup.session);
 const [sessionNotice,setSessionNotice]=useState(startup.expired ? 'Your session has expired. Please sign in again.' : '');
 const [restoring,setRestoring]=useState(!!startup.session);
 const [restoreError,setRestoreError]=useState('');
 const [restoreAttempt,setRestoreAttempt]=useState(0);
 const endSession = useCallback((expired: boolean) => {
  clearStoredSession();
  setSession(null);
  setRestoring(false);
  setRestoreError('');
  setSessionNotice(expired ? 'Your session has expired. Please sign in again.' : '');
  setScreen('login');
 }, []);
 // No /auth/me endpoint exists. A protected read verifies the JWT without changing data.
 // HTTP 403 proves the token was authenticated but this account lacks locations.read.
 useEffect(() => {
  if (!restoring || !session) return;
  const controller = new AbortController();
  const validate = async () => {
   try {
    await apiRequest<unknown>('/api/v1/locations', {
     headers: authorizationHeader(session),
     signal: controller.signal,
    });
    if (!controller.signal.aborted) { setRestoreError(''); setRestoring(false); }
   } catch (error) {
    if (controller.signal.aborted) return;
    if (error instanceof ApiError && error.status === 403) {
     setRestoreError('');
     setRestoring(false);
    } else if (error instanceof ApiError && error.status === 401) {
     endSession(true);
    } else {
     // Do not discard a potentially valid session on a temporary network/API failure.
     setRestoreError('Unable to verify your session. Check the API and retry.');
    }
   }
  };
  void validate();
  return () => controller.abort();
 }, [session, restoring, restoreAttempt, endSession]);
 useEffect(() => {
  if (!session) return;
  const left = session.expiresAt - Date.now();
  if (left <= 0) { endSession(true); return; }
  const timer = window.setTimeout(() => endSession(true), Math.min(left, 2147483647));
  return () => window.clearTimeout(timer);
 }, [session, endSession]);
 const onUnauthorized = useCallback(() => endSession(true), [endSession]);
 const authenticated = sessionIsActive(session);
 if (restoring) {
  return <div className="login-layout"><section className="login-main" style={{minHeight:'100vh',width:'100%'}}>
   <div className="login-panel" role="status" aria-live="polite">
    <h2>Restoring your session</h2>
    <p className="muted">{restoreError || 'Verifying your saved session with the API...'}</p>
    {restoreError && <><Button onClick={()=>{setRestoreError('');setRestoreAttempt(n=>n+1);}}>Retry connection</Button>
     <Button onClick={()=>endSession(false)}>Sign in again</Button></>}
   </div></section></div>;
 }
 return screen==='login'
  ? <Login sessionNotice={sessionNotice} onPreview={()=>{setSessionNotice('');setScreen('dashboard');}} onAuthenticated={s=>{saveStoredSession(s);setSessionNotice('');setSession(s);setScreen('dashboard');}}/>
  : <Dashboard session={session} onUnauthorized={onUnauthorized} authenticated={authenticated} onLogin={()=>{setSessionNotice('');setScreen('login');}} onLogout={()=>endSession(false)}/>;
}
