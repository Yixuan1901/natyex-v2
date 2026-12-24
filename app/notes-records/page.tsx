"use client";
import { useEffect, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Note = { id:string; category:string; title:string; body:string; date:string };
type Year = { year:number; entitlement:number; carry:number; extra:number };
type Leave = { id:string; date:string; days:number; status:"Taken"|"Upcoming"|"Cancelled"; remark:string };
type Data = { notes:Note[]; years:Year[]; leaves:Leave[] };
const empty:Data = { notes:[], years:[], leaves:[] };
const household = "f78251f9-0f56-4b91-8477-cab4ea0d2862";
const nowYear = () => new Date().getFullYear();
const uid = () => crypto.randomUUID();
const field = {width:"100%",boxSizing:"border-box" as const,padding:"11px 13px",border:"1px solid #e2e6df",borderRadius:10,background:"#fff",color:"#45534b",fontFamily:"inherit",fontSize:14};
const panel = {background:"#fff",border:"1px solid #e6e7df",borderRadius:16,padding:20,marginBottom:16};
const btn = {border:"none",borderRadius:10,padding:"10px 16px",background:"#7c8b65",color:"#fff",fontFamily:"inherit",fontWeight:600,cursor:"pointer"};
const secondaryBtn = {border:"1px solid #e2e6df",borderRadius:10,padding:"8px 12px",background:"#fff",color:"#526157",fontFamily:"inherit",fontWeight:600,cursor:"pointer"};
const dashboardLink = {display:"inline-flex",alignItems:"center",gap:8,padding:"9px 15px",borderRadius:10,border:"1px solid #dfe5d8",background:"#edf0e7",color:"#657451",fontSize:13,fontWeight:600,textDecoration:"none"};
const modalOverlay = {position:"fixed" as const,inset:0,zIndex:1000,background:"rgba(45,53,46,0.48)",display:"flex",alignItems:"center",justifyContent:"center",padding:16};
const yearNavButton = {width:34,height:34,display:"inline-flex",alignItems:"center",justifyContent:"center",border:"1px solid #e2e6df",borderRadius:10,background:"#fff",color:"#657451",fontSize:20,cursor:"pointer"};
const modalCard = {width:"100%",maxWidth:520,maxHeight:"90vh",overflowY:"auto" as const,background:"#fff",borderRadius:18,padding:24,boxShadow:"0 20px 60px rgba(0,0,0,0.2)",margin:0};
export default function NotesRecords() {
 const [data,setData]=useState<Data>(empty);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [stamp,setStamp]=useState<string|null>(null);
 const [tab,setTab]=useState<"Annual Leave"|"Notes">("Annual Leave");
 const [year,setYear]=useState(nowYear());
 const [editing,setEditing]=useState<string|null>(null);
 const [note,setNote]=useState<Note>({id:"",category:"General",title:"",body:"",date:""});
 const [leave,setLeave]=useState<Leave>({id:"",date:"",days:1,status:"Taken",remark:""});
 const [settings,setSettings]=useState<Year>({year:nowYear(),entitlement:0,carry:0,extra:0});
 const [mode,setMode]=useState<"note"|"leave"|"settings"|null>(null);
 const [filter,setFilter]=useState("All");
 async function load(){
  const db=createClient();
  const {data:row,error:e}=await db.from("notes_records_workspace").select("data,updated_at").eq("household_id",household).maybeSingle();
  if(e){setError(e.message);return;}
  if(row){
   const loaded={...empty,...row.data};
   const normalized:Leave[]=[];
   for(const item of loaded.leaves){
    const whole=Math.floor(item.days);
    const fraction=Number((item.days-whole).toFixed(2));
    if(item.days<=1){normalized.push(item);continue;}
    const start=new Date(item.date+"T12:00:00");
    for(let i=0;i<whole;i++){
     const date=new Date(start);date.setDate(start.getDate()+i);
     const dateText=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
     normalized.push({...item,id:i===0?item.id:uid(),date:dateText,days:1});
    }
    if(fraction){
     const date=new Date(start);date.setDate(start.getDate()+whole);
     const dateText=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
     normalized.push({...item,id:uid(),date:dateText,days:fraction});
    }
   }
   const next={...loaded,leaves:normalized};
   setData(next);setStamp(row.updated_at);
   if(normalized.length!==loaded.leaves.length||normalized.some((item,i)=>item.id!==loaded.leaves[i]?.id||item.date!==loaded.leaves[i]?.date||item.days!==loaded.leaves[i]?.days)){
    const updated_at=new Date().toISOString();
    const {data:saved,error:saveError}=await db.from("notes_records_workspace").update({data:next,updated_at}).eq("household_id",household).eq("updated_at",row.updated_at).select("updated_at").maybeSingle();
    if(saveError)setError(saveError.message);else if(saved)setStamp(saved.updated_at);
   }
  }
  setReady(true);
 }
 useEffect(()=>{void load();},[]);
 async function syncLeaveCalendar(leaves:Leave[]){
  const db=createClient();
  const {data:{user}}=await db.auth.getUser();
  const markerPrefix="NATYEX_LEAVE:";
  const {data:existing,error:readError}=await db.from("calendar_events")
   .select("id,notes")
   .eq("household_id",household)
   .eq("calendar_owner","fer")
   .like("notes","NATYEX_LEAVE:%");
  if(readError)throw readError;
  const existingByMarker=new Map((existing||[]).map((row:any)=>[String(row.notes||"").split("\n")[0],row]));
  const active=leaves.filter(item=>item.status!=="Cancelled");
  const wanted=new Set(active.map(item=>markerPrefix+item.id));
  for(const row of existing||[]){
   const marker=String(row.notes||"").split("\n")[0];
   if(!wanted.has(marker)){
    const {error}=await db.from("calendar_events").delete().eq("id",row.id);
    if(error)throw error;
   }
  }
  for(const item of active){
   const marker=markerPrefix+item.id;
   const row={
    household_id:household,
    title:"Fer · Annual Leave",
    description:item.remark||null,
    notes:marker,
    event_type:"Personal",
    start_date:item.date,
    end_date:null,
    start_time:null,
    end_time:null,
    is_all_day:true,
    calendar_owner:"fer",
    event_scope:"personal",
    belongs_to:"d012b3db-15c7-4719-a65e-7a349be031aa",
    recurrence_series_id:null,
    recurrence_frequency:null,
    recurrence_interval:1,
    recurrence_end_date:null,
    recurrence_instance_date:null,
    status:"active",
    created_by:user?.id||null,
   };
   const found=existingByMarker.get(marker) as any;
   const result=found
    ? await db.from("calendar_events").update(row).eq("id",found.id)
    : await db.from("calendar_events").insert(row);
   if(result.error)throw result.error;
  }
 }
 async function save(next:Data){
  if(busy||!ready)return false;
  setBusy(true);setError("");
  const db=createClient(); const updated_at=new Date().toISOString();
  let result;
  if(stamp){
   result=await db.from("notes_records_workspace").update({data:next,updated_at}).eq("household_id",household).eq("updated_at",stamp).select("updated_at").maybeSingle();
  }else{
   result=await db.from("notes_records_workspace").insert({household_id:household,data:next,updated_at}).select("updated_at").single();
  }
  setBusy(false);
  if(result.error||!result.data){setError(result.error?.message||"记录已在其他设备更新，请重新加载后再编辑。");return false;}
  setData(next);setStamp(result.data.updated_at);setMode(null);setEditing(null);
  try{await syncLeaveCalendar(next.leaves);}catch(calendarError:any){setError("Annual Leave saved, but Calendar sync failed: "+(calendarError?.message||"Unknown error"));}
  return true;
 }
 const current=data.years.find(x=>x.year===year)||{year,entitlement:0,carry:0,extra:0};
 const leaves=data.leaves.filter(x=>x.date.startsWith(String(year)+"-")).sort((a,b)=>a.date.localeCompare(b.date));
 const taken=leaves.filter(x=>x.status==="Taken").reduce((s,x)=>s+x.days,0);
 const upcoming=leaves.filter(x=>x.status==="Upcoming").reduce((s,x)=>s+x.days,0);
 const total=current.entitlement+current.carry+current.extra;
 function openSettings(){setSettings({...current});setMode("settings");}
 function openLeave(item?:Leave){setLeave(item||{id:"",date:year+"-01-01",days:1,status:"Taken",remark:""});setEditing(item?.id||null);setMode("leave");}
 function openNote(item?:Note){setNote(item||{id:"",category:"General",title:"",body:"",date:""});setEditing(item?.id||null);setMode("note");}
 async function saveLeave(){
  if(!leave.date||leave.days<=0)return;
  const wholeDays=Math.floor(leave.days);
  const fraction=Number((leave.days-wholeDays).toFixed(2));
  const entries:Leave[]=[];
  const start=new Date(leave.date+"T12:00:00");
  for(let i=0;i<wholeDays;i++){
   const date=new Date(start);
   date.setDate(start.getDate()+i);
   const dateText=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
   entries.push({ ...leave,id:editing&&wholeDays===1&&!fraction?editing:uid(),date:dateText,days:1 });
  }
  if(fraction){
   const date=new Date(start);
   date.setDate(start.getDate()+wholeDays);
   const dateText=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
   entries.push({ ...leave,id:editing&&!wholeDays?editing:uid(),date:dateText,days:fraction });
  }
  const replaced=editing?data.leaves.filter(x=>x.id!==editing):data.leaves;
  await save({...data,leaves:[...replaced,...entries]});
 }
 async function saveNote(){if(!note.title.trim()||!note.category.trim())return;const item={...note,title:note.title.trim(),category:note.category.trim(),id:editing||uid()};await save({...data,notes:[...data.notes.filter(x=>x.id!==item.id),item]});}
 const categories=Array.from(new Set(data.notes.map(n=>n.category))).sort();
 return <main style={{maxWidth:1100,margin:"auto",padding:20,color:"#34433b",fontFamily:"inherit"}}>
 <a href="/" style={dashboardLink}>← Back to Dashboard</a>
 <h1>Notes & Records</h1>
 <p>Personal notes and structured records</p>
 <div style={{display:"flex",gap:8,marginBottom:20}}>{(["Annual Leave","Notes"] as const).map(t=><button key={t} style={{...btn,background:tab===t?"#7c8b65":"#fff",color:tab===t?"white":"#526157"}} onClick={()=>{setTab(t);setMode(null);}}>{t}</button>)}</div>
 {error&&<p role="alert" style={{color:"#a33"}}>{error} <button style={btn} onClick={()=>{setMode(null);void load();}}>Reload</button></p>}
 {!ready?<p>Loading records…</p>:<>
 {tab==="Annual Leave"?<>
 <section className="settings-card" style={panel}>
 <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><h2 style={{margin:0}}>Fer · Annual Leave</h2><div style={{display:"flex",alignItems:"center",gap:8}}><div style={{display:"flex",alignItems:"center",gap:5,padding:4,border:"1px solid #e6e9e1",borderRadius:12,background:"#f8f9f6"}}><button type="button" aria-label="Previous year" style={yearNavButton} onClick={()=>setYear(year-1)}>‹</button><strong style={{minWidth:48,textAlign:"center",fontSize:15}}>{year}</strong><button type="button" aria-label="Next year" style={yearNavButton} onClick={()=>setYear(year+1)}>›</button></div><button type="button" style={secondaryBtn} onClick={openSettings}>Year Settings</button></div></div>
 <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:12,marginTop:16}}>
 {[["Total Leave",total],["Used",taken]].map(([label,value])=><div key={label} style={{background:"#edf0e7",padding:"18px 16px",borderRadius:12}}><small style={{color:"#657451",fontWeight:600}}>{label}</small><div style={{fontSize:30,fontWeight:700,color:"#657451",marginTop:4}}>{value}</div></div>)}
 </div></section>
 <section style={panel}><h2>Leave Records</h2><button style={btn} onClick={()=>openLeave()}>+ Add Leave</button>
 {leaves.length===0&&<p>No leave records for this year.</p>}
 {leaves.length>0&&<div style={{overflowX:"auto",marginTop:14}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:14,minWidth:560}}><thead><tr style={{textAlign:"left",color:"#657451",background:"#f3f5ef"}}>{["Date","Day","Note","Status",""].map(h=><th key={h} style={{padding:"11px 10px",fontWeight:700,borderBottom:"1px solid #e2e6df"}}>{h}</th>)}</tr></thead><tbody>{leaves.map(x=><tr key={x.id} style={{borderBottom:"1px solid #e8eae4"}}><td style={{padding:"12px 10px",whiteSpace:"nowrap"}}>{new Date(x.date+"T12:00:00").toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"})}</td><td style={{padding:"12px 10px",whiteSpace:"nowrap"}}>{new Date(x.date+"T12:00:00").toLocaleDateString("en-MY",{weekday:"short"})}</td><td style={{padding:"12px 10px"}}>{x.remark||"—"}</td><td style={{padding:"12px 10px",whiteSpace:"nowrap"}}><span style={{display:"inline-block",padding:"4px 9px",borderRadius:20,background:x.status==="Taken"?"#edf0e7":x.status==="Upcoming"?"#f8f0df":"#f1eeee",color:x.status==="Taken"?"#657451":x.status==="Upcoming"?"#92733e":"#888",fontSize:12,fontWeight:600}}>{x.status}</span><small style={{display:"block",color:"#8a928b",marginTop:3}}>{x.days} day</small></td><td style={{padding:"12px 10px",whiteSpace:"nowrap"}}><button style={secondaryBtn} onClick={()=>openLeave(x)}>Edit</button> <button style={{...secondaryBtn,color:"#a34f43"}} onClick={()=>{if(confirm("Delete this leave record?"))void save({...data,leaves:data.leaves.filter(y=>y.id!==x.id)});}}>Delete</button></td></tr>)}</tbody></table></div>}
 </section></>:<>
 <section style={panel}><h2>Notes</h2><button style={btn} onClick={()=>openNote()}>+ Add Note</button> <select style={{...field,width:"auto"}} value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
 {data.notes.filter(n=>filter==="All"||n.category===filter).map(n=><article key={n.id} style={{borderBottom:"1px solid #ddd",padding:"12px 0"}}><small>{n.category} {n.date&&" · "+n.date}</small><h3>{n.title}</h3><p style={{whiteSpace:"pre-wrap"}}>{n.body}</p><button style={btn} onClick={()=>openNote(n)}>Edit</button> <button style={btn} onClick={()=>{if(confirm("Delete this note?"))void save({...data,notes:data.notes.filter(x=>x.id!==n.id)});}}>Delete</button></article>)}
 {!data.notes.length&&<p>No notes yet.</p>}</section></>}
 {mode&&<div style={mode==="settings"||mode==="leave"?modalOverlay:{}}><section style={{...panel,...(mode==="settings"||mode==="leave"?modalCard:{})}}><h2>{mode==="settings"?"Year Settings":mode==="leave"?"Leave Record":"Note"}</h2>
 <form onSubmit={e=>{e.preventDefault();if(mode==="leave")void saveLeave();else if(mode==="note")void saveNote();else void save({...data,years:[...data.years.filter(y=>y.year!==year),settings]});}} style={{display:"grid",gap:12}}>
 {mode==="settings"?<><strong>{year}</strong>{(["entitlement","carry","extra"] as const).map(k=><label key={k}>{k}<input style={field} type="number" step="0.5" min={k==="extra"?undefined:0} required value={settings[k]} onChange={e=>setSettings({...settings,[k]:Number(e.target.value)})}/></label>)}</>:mode==="leave"?<>
 <label>Date<input style={field} type="date" required value={leave.date} onChange={e=>setLeave({...leave,date:e.target.value})}/></label>
 <label>Days<input style={field} type="number" min="0.5" step="0.5" required value={leave.days} onChange={e=>setLeave({...leave,days:Number(e.target.value)})}/></label>
 <label>Status<select style={field} value={leave.status} onChange={e=>setLeave({...leave,status:e.target.value as Leave["status"]})}><option>Taken</option><option>Upcoming</option><option>Cancelled</option></select></label>
 <label>Remark<input style={field} value={leave.remark} onChange={e=>setLeave({...leave,remark:e.target.value})}/></label>
 </>:<>
 <label>Category<input style={field} required list="note-categories" value={note.category} onChange={e=>setNote({...note,category:e.target.value})}/><datalist id="note-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist></label>
 <label>Title<input style={field} required value={note.title} onChange={e=>setNote({...note,title:e.target.value})}/></label>
 <label>Date (optional)<input style={field} type="date" value={note.date} onChange={e=>setNote({...note,date:e.target.value})}/></label>
 <label>Record<textarea style={field} rows={5} value={note.body} onChange={e=>setNote({...note,body:e.target.value})}/></label></>}
 <div><button style={btn} disabled={busy} type="submit">Save</button> <button style={secondaryBtn} type="button" onClick={()=>setMode(null)}>Cancel</button></div>
 </form></section></div>}
 </>}
 </main>;
}