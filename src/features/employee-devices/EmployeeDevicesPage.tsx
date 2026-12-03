import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import type { AuthSession } from '../auth/auth';
import { authorizationHeader } from '../auth/auth';
import { ApiError, apiRequest } from '../../lib/api/client';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import type { Employee } from '../employees/employees';
import { devicesApi, type Device } from '../devices/devices';
import { employeeDevicesApi, type Assignment, type AssignInput, type Preview } from './employeeDevices';
import './employeeDevices.css';

type FormMode = 'all' | 'selected';
const dateToday = () => {const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
function uiError(err: unknown) {
  if (err instanceof ApiError) {
    if(err.status===403)return 'Access denied (403). Check Employee Devices and Employees permissions/location scope.';
    if(err.status===409)return 'Conflict (409). One or more employees already have an overlapping authorization for this device, or the device is inactive.';
    if(err.status===400)return 'Invalid selection or date range (400). Check all fields and the 500-employee limit.';
    return err.message;
  }
  return 'Unable to complete the employee device request.';
}
export function EmployeeDevicesPage({session,onUnauthorized}:{session:AuthSession;onUnauthorized:()=>void}){
  const [levels,setLevels]=useState<OrganizationLevel[]>([]);
  const [listDevices,setListDevices]=useState<Device[]>([]);
  const [deviceQuery,setDeviceQuery]=useState('');
  const [debouncedDeviceQuery,setDebouncedDeviceQuery]=useState('');
  const [deviceTotal,setDeviceTotal]=useState(0);
  const [devicePickerOpen,setDevicePickerOpen]=useState(false);
  const [deviceHighlight,setDeviceHighlight]=useState(0);
  const [deviceLoading,setDeviceLoading]=useState(false);
  const [reload,setReload]=useState(0);
  const [page,setPage]=useState(1);
  const [items,setItems]=useState<Assignment[]>([]);
  const [total,setTotal]=useState(0);
  const [filterLevel,setFilterLevel]=useState('');
  const [filterDevice,setFilterDevice]=useState('');
  const [filterEmp,setFilterEmp]=useState('');
  const [debouncedEmp,setDebouncedEmp]=useState('');
  const [activeOn,setActiveOn]=useState('');
  const [dialog,setDialog]=useState(false);
  const [formDevice,setFormDevice]=useState('');
  const [formLevel,setFormLevel]=useState('');
  const [mode,setMode]=useState<FormMode>('selected');
  const [from,setFrom]=useState(dateToday());
  const [to,setTo]=useState('');
  const [peopleQuery,setPeopleQuery]=useState('');
  const [debouncedPeople,setDebouncedPeople]=useState('');
  const [people,setPeople]=useState<Employee[]>([]);
  const [peoplePage,setPeoplePage]=useState(1);
  const [peopleTotal,setPeopleTotal]=useState(0);
  const [chosen,setChosen]=useState<number[]>([]);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const handleError=useCallback((err:unknown)=>{if(err instanceof ApiError&&err.status===401){onUnauthorized();return;}setError(uiError(err));},[onUnauthorized]);
  useEffect(()=>{const timer=window.setTimeout(()=>setDebouncedEmp(filterEmp.trim()),300);return ()=>window.clearTimeout(timer)},[filterEmp]);
  useEffect(()=>{const timer=window.setTimeout(()=>setDebouncedPeople(peopleQuery.trim()),350);return ()=>window.clearTimeout(timer)},[peopleQuery]);
  useEffect(()=>{const timer=window.setTimeout(()=>setDebouncedDeviceQuery(formDevice ? '' : deviceQuery.trim()),300);return ()=>window.clearTimeout(timer)},[deviceQuery,formDevice]);
  useEffect(()=>{const c=new AbortController();levelsApi.listAll(session,c.signal).then(setLevels).catch(e=>{if(!c.signal.aborted)handleError(e)});return()=>c.abort()},[session,handleError]);
  useEffect(()=>{const c=new AbortController();setDeviceLoading(true);devicesApi.list(session,1,{search:debouncedDeviceQuery,is_active:true},c.signal).then(v=>{if(!c.signal.aborted){setListDevices(v.data);setDeviceTotal(v.meta.total);setDeviceHighlight(0)}}).catch(e=>{if(!c.signal.aborted)handleError(e)}).finally(()=>{if(!c.signal.aborted)setDeviceLoading(false)});return()=>c.abort()},[session,debouncedDeviceQuery,handleError]);
  useEffect(()=>{const c=new AbortController();setLoading(true);employeeDevicesApi.list(session,page,{level_id:filterLevel?Number(filterLevel):undefined,device_id:filterDevice?Number(filterDevice):undefined,employee_code:debouncedEmp,active_on:activeOn},c.signal).then(v=>{if(!c.signal.aborted){setItems(v.data);setTotal(v.meta.total)}}).catch(e=>{if(!c.signal.aborted){handleError(e);setItems([]);setTotal(0)}}).finally(()=>{if(!c.signal.aborted)setLoading(false)});return()=>c.abort()},[session,page,filterLevel,filterDevice,debouncedEmp,activeOn,reload,handleError]);
  useEffect(()=>{
    if(!dialog||mode!=='selected'||!formLevel){setPeople([]);setPeopleTotal(0);return;}
    const c=new AbortController();const query=new URLSearchParams({page:String(peoplePage),limit:'20',level_id:formLevel,status:'active'});
    if(debouncedPeople)query.set('search',debouncedPeople);
    apiRequest<{data:Employee[];meta:{total:number}}>(
      '/api/v1/employees',{headers:authorizationHeader(session),query,signal:c.signal})
      .then(v=>{if(!c.signal.aborted){setPeople(v.data);setPeopleTotal(v.meta.total)}})
      .catch(e=>{if(!c.signal.aborted)handleError(e)});
    return()=>c.abort();
  },[session,dialog,mode,formLevel,peoplePage,debouncedPeople,handleError]);
  const payload=useMemo<AssignInput>(()=>({device_id:Number(formDevice),level_id:Number(formLevel),selection:mode,employee_ids:mode==='all'?[]:chosen,effective_from:from,effective_to:to||null}),[formDevice,formLevel,mode,chosen,from,to]);
  function resetPreview(){setPreview(null);setConfirm(false);setError('')}
  function open(){setDialog(true);setFormDevice('');setDeviceQuery('');setDevicePickerOpen(false);setDeviceHighlight(0);setFormLevel('');setMode('selected');setChosen([]);setFrom(dateToday());setTo('');setPeopleQuery('');setPeoplePage(1);resetPreview()}
  function chooseDevice(device:Device){setFormDevice(String(device.id));setDeviceQuery(`${device.code} — ${device.name}`);setDevicePickerOpen(false);setDeviceHighlight(0);resetPreview()}
  function close(){if(!busy){setDialog(false);resetPreview()}}
  async function requestPreview(){setBusy(true);resetPreview();try{const p=await employeeDevicesApi.preview(session,payload);setPreview(p)}catch(err){handleError(err)}finally{setBusy(false)}}
  async function apply(){if(!preview?.can_apply||busy||!confirm)return;setBusy(true);setError('');try{const result=await employeeDevicesApi.apply(session,payload);setNotice(`${result.assigned_count} employee device authorizations created.`);setDialog(false);setConfirm(false);setReload(v=>v+1);setPage(1)}catch(err){handleError(err);setConfirm(false);setPreview(null)}finally{setBusy(false)}}
  function toggle(id:number){resetPreview();setChosen(prev=>prev.includes(id)?prev.filter(v=>v!==id):[...prev,id])}
  return <div className="ta-empdev">
    <div className="title-row ta-empdev-header"><div><div className="page-kicker">DEVICES / EMPLOYEE AUTHORIZATION</div><h1>Employee Devices</h1><p>Assign authorized attendance terminals to employees. Multiple devices per employee are supported.</p></div><div className="ta-empdev-header-actions"><button type="button" onClick={()=>setReload(x=>x+1)}><RefreshCw size={15}/> Refresh</button><button type="button" className="is-primary" onClick={open}><Plus size={15}/> Assign employees</button></div></div>
    {notice&&<p className="ta-empdev-notice" role="status">{notice}</p>}
    {error&&!dialog&&<p className="ta-empdev-error" role="alert">{error}</p>}
    <section className="surface-card table-card">
      <div className="ta-empdev-filters">
        <div><label>Organization Level<select value={filterLevel} onChange={e=>{setFilterLevel(e.target.value);setPage(1)}}><option value="">All levels</option>{levels.map(l=><option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}</select></label></div>
        <div><label>Employee Code<input placeholder="Search employee code..." value={filterEmp} onChange={e=>{setFilterEmp(e.target.value);setPage(1)}}/></label></div>
        <div><label>Device<select value={filterDevice} onChange={e=>{setFilterDevice(e.target.value);setPage(1)}}><option value="">All devices</option>{listDevices.map(d=><option value={d.id} key={d.id}>{d.code} — {d.name}</option>)}</select></label></div>
        <div><label>Active on<input type="date" value={activeOn} onChange={e=>{setActiveOn(e.target.value);setPage(1)}}/></label></div>
      </div>
      <div className="ta-empdev-list-heading"><h3>Authorized device assignments</h3><p>{total} {total === 1 ? 'assignment' : 'assignments'} found</p></div>
      {loading?<p className="ta-empdev-padded">Loading...</p>:items.length===0?<p className="ta-empdev-padded">No assignments found.</p>:<div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>DEVICE</th><th>EFFECTIVE FROM</th><th>EFFECTIVE TO</th><th>STATUS</th></tr></thead><tbody>{items.map(item=><tr key={item.id}><td><strong>{item.employee_code}</strong><small className="ta-empdev-sub">{item.employee_name}</small></td><td><strong>{item.device_code}</strong><small className="ta-empdev-sub">{item.device_name}</small></td><td>{item.effective_from}</td><td>{item.effective_to??'Open ended'}</td><td>{item.is_active?'Active':'Inactive'}</td></tr>)}</tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1,Math.ceil(total/20))}</span><div className="ta-empdev-pager"><button type="button" disabled={page===1||loading} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/></button><button type="button" disabled={page*20>=total||loading} onClick={()=>setPage(p=>p+1)}><ChevronRight size={16}/></button></div></div>
    </section>
    {dialog&&<div className="ta-empdev-backdrop"><section className="ta-empdev-dialog" role="dialog" aria-modal="true" aria-labelledby="empdev-dialog-title">
      <h2 id="empdev-dialog-title">Assign attendance device</h2><p>Choose a device, organization level and employees. Preview must pass before Apply.</p>
      <div className="ta-empdev-grid">
        <div className="ta-empdev-device-field">
          <label htmlFor="p711b-device-combobox">Device *</label>
          <div className="ta-empdev-device-control" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setDevicePickerOpen(false)}}>
            <input id="p711b-device-combobox" type="text" role="combobox" aria-autocomplete="list" aria-controls="p711b-device-options" aria-expanded={devicePickerOpen} aria-activedescendant={devicePickerOpen&&listDevices[deviceHighlight]?`p711b-device-option-${listDevices[deviceHighlight].id}`:undefined} autoComplete="off" placeholder="Choose or type device code/name..." value={deviceQuery} onFocus={()=>setDevicePickerOpen(true)} onChange={event=>{setDeviceQuery(event.target.value);setFormDevice('');setDevicePickerOpen(true);setDeviceHighlight(0);resetPreview()}} onKeyDown={event=>{if(event.key==='Escape'){setDevicePickerOpen(false)}else if(event.key==='ArrowDown'){event.preventDefault();setDevicePickerOpen(true);setDeviceHighlight(i=>Math.min(i+1,Math.max(0,listDevices.length-1)))}else if(event.key==='ArrowUp'){event.preventDefault();setDevicePickerOpen(true);setDeviceHighlight(i=>Math.max(0,i-1))}else if(event.key==='Enter'&&devicePickerOpen&&listDevices[deviceHighlight]){event.preventDefault();chooseDevice(listDevices[deviceHighlight])}}}/>
            <button type="button" className="ta-empdev-device-toggle" aria-label="Show available devices" aria-expanded={devicePickerOpen} onClick={()=>setDevicePickerOpen(open=>!open)}><ChevronDown size={16}/></button>
            {devicePickerOpen&&<ul id="p711b-device-options" className="ta-empdev-device-results" role="listbox">
              {deviceLoading?<li className="ta-empdev-device-empty">Loading devices...</li>:listDevices.length===0?<li className="ta-empdev-device-empty">No matching active devices.</li>:listDevices.map((device,i)=><li key={device.id} role="option" id={`p711b-device-option-${device.id}`} aria-selected={formDevice===String(device.id)}><button type="button" className={`ta-empdev-device-option${i===deviceHighlight?' is-highlighted':''}`} onMouseDown={event=>event.preventDefault()} onClick={()=>chooseDevice(device)}>{device.code} — {device.name}</button></li>)}
              {!deviceLoading&&deviceTotal>20&&<li className="ta-empdev-device-empty">Showing 20 of {deviceTotal} active devices. Type to narrow the results.</li>}
            </ul>}
          </div>
          <small className="ta-empdev-device-hint">Employees may use more than one device.</small>
        </div>
        <label>Organization Level *<select value={formLevel} onChange={e=>{setFormLevel(e.target.value);setChosen([]);setPeoplePage(1);setPeopleQuery('');resetPreview()}}><option value="">Select level</option>{levels.map(l=><option value={l.id} key={l.id}>{l.code} — {l.name}</option>)}</select></label>
        <div className="ta-empdev-radios"><span>Employee Selection</span><label><input type="radio" name="ed-mode" checked={mode==='selected'} onChange={()=>{setMode('selected');resetPreview()}}/> Select employees</label><label><input type="radio" name="ed-mode" checked={mode==='all'} onChange={()=>{setMode('all');setChosen([]);resetPreview()}}/> All active employees in this level</label></div>
        <label>Effective From *<input type="date" value={from} onChange={e=>{setFrom(e.target.value);resetPreview()}}/></label>
        <label>Effective To (optional)<input type="date" value={to} min={from} onChange={e=>{setTo(e.target.value);resetPreview()}}/></label>
      </div>
      {mode==='selected'&&formLevel&&<div className="ta-empdev-picker"><div className="ta-empdev-picker-top"><label>Find employee<input placeholder="Search code or name..." value={peopleQuery} onChange={e=>{setPeopleQuery(e.target.value);setPeoplePage(1)}}/></label><strong>{chosen.length} selected</strong></div><div className="ta-empdev-people">{people.map(e=><label key={e.id}><input type="checkbox" checked={chosen.includes(e.id)} onChange={()=>toggle(e.id)}/><span><strong>{e.emp_code}</strong> — {e.name}</span></label>)}{people.length===0&&<span>No matching employees.</span>}</div><div className="ta-empdev-picker-bottom"><span>{peopleTotal} matching employees · Page {peoplePage}</span><div><button disabled={peoplePage===1} onClick={()=>setPeoplePage(p=>p-1)} type="button">Prev</button><button disabled={peoplePage*20>=peopleTotal} onClick={()=>setPeoplePage(p=>p+1)} type="button">Next</button></div></div></div>}
      {mode==='all'&&<p className="ta-empdev-help">The backend resolves all active employees in the selected level within your authorized location scope. Maximum 500 per operation.</p>}
      {preview&&<div className="ta-empdev-preview" role="status"><strong>Preview: {preview.selected_count} employees</strong><span>{preview.conflict_count===0?'No overlapping access for this device. Employees can also use other devices.':`${preview.conflict_count} employees already have overlapping access to this same device.`}</span>{preview.conflicts.map(c=><small key={c.employee_code}>{c.employee_code} — {c.employee_name}</small>)}{preview.conflict_count>preview.conflicts.length&&<small>Additional conflicts omitted.</small>}</div>}
      {error&&<p className="ta-empdev-error" role="alert"><AlertCircle size={14}/> {error}</p>}
      {confirm?<div className="ta-empdev-confirm"><strong>Confirm assignment of {preview?.selected_count} employees?</strong><p>All assignments are created in one transaction. Preview will be rechecked on Apply.</p><button type="button" onClick={()=>setConfirm(false)} disabled={busy}>Back</button><button type="button" className="is-primary" onClick={apply} disabled={busy}>{busy?'Applying...':'Confirm Apply'}</button></div>:<div className="ta-empdev-actions"><button type="button" onClick={close} disabled={busy}>Cancel</button><button type="button" onClick={requestPreview} disabled={busy||!formDevice||!formLevel||(mode==='selected'&&chosen.length===0)||!from}>{busy?'Checking...':'Preview'}</button><button type="button" className="is-primary" disabled={busy||!preview?.can_apply} onClick={()=>setConfirm(true)}>Apply</button></div>}
    </section></div>}
  </div>;
}
