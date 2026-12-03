import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import { locationsApi, type Location } from '../locations/locations';
import type { AuthSession } from '../auth/auth';
import { devicesApi, type Device, type DevicePayload, type DeviceType } from './devices';
import './devices.css';

const blank: DevicePayload = { code:'',name:'',device_type:'fingerprint',brand:null,ip_address:null,port:null,location_id:null,serial_no:null,is_active:true };
const types: DeviceType[] = ['fingerprint','face','card','handkey','other'];
function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Access denied (403). Check your Devices permission and authorized locations.';
    if (error.status === 409) return 'Conflict (409). Device code is duplicated or the device is referenced by attendance data.';
    if (error.status === 400) return 'Invalid device input (400). Check code, type, IP address and port.';
    if (error.status === 404) return 'Device not found or outside authorized location scope.';
    return error.message;
  }
  return 'Unable to complete the device request.';
}
export function DevicesPage({session,onUnauthorized}:{session:AuthSession;onUnauthorized:()=>void}) {
  const [page,setPage]=useState(1);
  const [revision,setRevision]=useState(0);
  const [records,setRecords]=useState<Device[]>([]);
  const [total,setTotal]=useState(0);
  const [loading,setLoading]=useState(false);
  const [locations,setLocations]=useState<Location[]>([]);
  const [locationsError,setLocationsError]=useState('');
  const [query,setQuery]=useState('');
  const [search,setSearch]=useState('');
  const [locationFilter,setLocationFilter]=useState('');
  const [activeFilter,setActiveFilter]=useState('');
  const [editor,setEditor]=useState<{id?:number}|null>(null);
  const [form,setForm]=useState<DevicePayload>(blank);
  const [confirmDelete,setConfirmDelete]=useState<Device|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const reload=useCallback(()=>setRevision(x=>x+1),[]);
  useEffect(()=>{const c=new AbortController();locationsApi.listAll(session,c.signal).then(setLocations).catch(e=>{
    if(c.signal.aborted)return;
    if(e instanceof ApiError&&e.status===401){onUnauthorized();return;}
    setLocationsError('Locations could not be loaded.');
  });return ()=>c.abort()},[session,onUnauthorized]);
  useEffect(()=>{const t=window.setTimeout(()=>setSearch(query.trim()),300);return ()=>window.clearTimeout(t)},[query]);
  useEffect(()=>{const c=new AbortController();setLoading(true);setError('');
    devicesApi.list(session,page,{search,location_id:locationFilter?Number(locationFilter):undefined,is_active:activeFilter?activeFilter==='true':undefined},c.signal)
      .then(result=>{if(c.signal.aborted)return;setRecords(result.data);setTotal(result.meta.total);})
      .catch(e=>{if(c.signal.aborted)return;if(e instanceof ApiError&&e.status===401){onUnauthorized();return;}setError(message(e));setRecords([]);setTotal(0);})
      .finally(()=>{if(!c.signal.aborted)setLoading(false)});
    return ()=>c.abort();
  },[session,page,search,locationFilter,activeFilter,revision,onUnauthorized]);
  function openCreate(){setForm({...blank});setEditor({});setError('');setNotice('')}
  function openEdit(device:Device){setForm({code:device.code,name:device.name,device_type:device.device_type,brand:device.brand,ip_address:device.ip_address,port:device.port,location_id:device.location_id,serial_no:device.serial_no,is_active:device.is_active});setEditor({id:device.id});setError('');setNotice('')}
  async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!editor||busy)return;
    setBusy(true);setError('');setNotice('');
    try{if(editor.id)await devicesApi.update(session,editor.id,form);else await devicesApi.create(session,form);setEditor(null);setNotice('Device saved successfully.');setPage(1);reload()}
    catch(err){if(err instanceof ApiError&&err.status===401){onUnauthorized();return;}setError(message(err))}
    finally{setBusy(false)}
  }
  async function remove(){if(!confirmDelete||busy)return;setBusy(true);setError('');
    try{await devicesApi.remove(session,confirmDelete.id);setConfirmDelete(null);setNotice('Device deleted.');reload()}
    catch(err){if(err instanceof ApiError&&err.status===401){onUnauthorized();return;}setError(message(err));setConfirmDelete(null)}
    finally{setBusy(false)}
  }
  return <div className="ta-devices">
    <div className="title-row"><div><div className="page-kicker">DEVICES / MASTER DATA</div><h1>Device Management</h1><p>Manage authorized attendance terminals. Employee authorization is configured separately.</p></div>
      <div className="title-actions"><Button variant="filter" disabled={loading} onClick={reload}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={openCreate}><Plus size={16}/> Add device</Button></div></div>
    {notice&&<div className="ta-devices-notice" role="status">{notice}</div>}
    {error&&!editor&&<div className="ta-devices-error" role="alert"><AlertCircle size={16}/>{error}</div>}
    <section className="surface-card table-card">
      <div className="ta-devices-filters">
        <div><label htmlFor="device-search">Search code or name</label><input id="device-search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="Search devices..."/></div>
        <div><label htmlFor="device-location">Device Location</label><select id="device-location" value={locationFilter} onChange={e=>{setLocationFilter(e.target.value);setPage(1)}}><option value="">All locations</option>{locations.map(l=><option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}</select></div>
        <div><label htmlFor="device-status">Status</label><select id="device-status" value={activeFilter} onChange={e=>{setActiveFilter(e.target.value);setPage(1)}}><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select></div>
      </div>
      {locationsError&&<p className="ta-devices-hint">{locationsError}</p>}
      <div className="card-header"><div><h3>Attendance devices</h3><p>Server pagination · {total} records</p></div></div>
      {loading?<div className="ta-devices-empty">Loading devices…</div>:records.length===0?<EmptyState title="No devices found" description="Adjust filters or add an attendance device."/>:
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>NAME</th><th>TYPE</th><th>LOCATION</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{records.map(d=><tr key={d.id}><td><strong>{d.code}</strong></td><td>{d.name}</td><td>{d.device_type}</td><td>{locations.find(l=>l.id===d.location_id)?.name??'Unassigned'}</td><td>{d.is_active?'Active':'Inactive'}</td><td className="ta-devices-actions"><button onClick={()=>openEdit(d)} type="button">Edit</button><button onClick={()=>setConfirmDelete(d)} type="button">Delete</button></td></tr>)}</tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1,Math.ceil(total/20))}</span><div className="ta-devices-actions"><button type="button" disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={page*20>=total||loading} onClick={()=>setPage(p=>p+1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {editor&&<div className="ta-devices-backdrop"><section className="ta-devices-dialog" role="dialog" aria-modal="true" aria-labelledby="device-editor-title"><h2 id="device-editor-title">{editor.id?'Edit device':'Add device'}</h2><p>Device code must match the code sent by the attendance terminal.</p>
      <form onSubmit={save}>
        <div className="ta-devices-grid"><div><label htmlFor="dev-code">Device Code *</label><input id="dev-code" required maxLength={30} disabled={busy} value={form.code} onChange={e=>setForm(x=>({...x,code:e.target.value}))}/></div>
        <div><label htmlFor="dev-name">Name *</label><input id="dev-name" required maxLength={80} disabled={busy} value={form.name} onChange={e=>setForm(x=>({...x,name:e.target.value}))}/></div>
        <div><label htmlFor="dev-type">Device Type *</label><select id="dev-type" value={form.device_type} onChange={e=>setForm(x=>({...x,device_type:e.target.value as DeviceType}))}>{types.map(t=><option value={t} key={t}>{t}</option>)}</select></div>
        <div><label htmlFor="dev-location">Device Location</label><select id="dev-location" value={form.location_id??''} onChange={e=>setForm(x=>({...x,location_id:e.target.value?Number(e.target.value):null}))}><option value="">Unassigned</option>{locations.map(l=><option value={l.id} key={l.id}>{l.code} — {l.name}</option>)}</select></div>
        <div><label htmlFor="dev-brand">Brand</label><input id="dev-brand" maxLength={40} value={form.brand??''} onChange={e=>setForm(x=>({...x,brand:e.target.value||null}))}/></div>
        <div><label htmlFor="dev-serial">Serial No.</label><input id="dev-serial" maxLength={60} value={form.serial_no??''} onChange={e=>setForm(x=>({...x,serial_no:e.target.value||null}))}/></div>
        <div><label htmlFor="dev-ip">IP Address</label><input id="dev-ip" maxLength={45} placeholder="192.168.1.100" value={form.ip_address??''} onChange={e=>setForm(x=>({...x,ip_address:e.target.value||null}))}/></div>
        <div><label htmlFor="dev-port">Port</label><input id="dev-port" type="number" min={1} max={65535} value={form.port??''} onChange={e=>setForm(x=>({...x,port:e.target.value?Number(e.target.value):null}))}/></div></div>
        <label className="ta-devices-checkbox"><input type="checkbox" checked={form.is_active} onChange={e=>setForm(x=>({...x,is_active:e.target.checked}))}/> Active</label>
        {error&&<div className="ta-devices-error" role="alert">{error}</div>}
        <div className="ta-devices-footer"><button type="button" disabled={busy} onClick={()=>{setEditor(null);setError('')}}>Cancel</button><button type="submit" disabled={busy}>{busy?'Saving…':'Save device'}</button></div>
      </form></section></div>}
    {confirmDelete&&<div className="ta-devices-backdrop"><section className="ta-devices-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dev-del-title"><h2 id="dev-del-title">Delete device?</h2><p>Delete <strong>{confirmDelete.code}</strong>? Devices referenced by attendance events or employee assignments cannot be deleted.</p><div className="ta-devices-footer"><button type="button" disabled={busy} onClick={()=>setConfirmDelete(null)}>Cancel</button><button type="button" disabled={busy} onClick={remove}>Delete device</button></div></section></div>}
  </div>;
}
