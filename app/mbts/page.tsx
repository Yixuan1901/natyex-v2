"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "../../lib/supabase/client";

type Course = { id: string; course_name: string; course_code: string | null; start_date: string | null; end_date: string | null; total_fee: number; status: string; remark: string | null };
type Payment = { id: string; course_id: string | null; item_name: string | null; payment_date: string; amount: number; account: string; paid_by: string; remark: string | null };
type Session = { id: string; course_id: string; class_title: string; class_date: string; start_time: string | null; end_time: string | null; location: string | null; remark: string | null; calendar_event_id: string | null };
type Assignment = { id: string; course_id: string; title: string; description: string | null; deadline: string; deadline_time: string | null; status: string; calendar_event_id: string | null };

type ModalKind = "course" | "payment" | "class" | "assignment" | null;
const FER_MEMBER_ID = "d012b3db-15c7-4719-a65e-7a349be031aa";
const ACCOUNTS = ["PBB (Fer)", "CIMB (Fer)", "PBB (YX)", "HLB (YX)", "Maybank (YX)", "RHB (YX)", "HLB (Dad)", "TNG Wallet (Fer)", "TNG Wallet (YX)", "BigPay", "Versa", "Cash"];
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-"); };
const money = (n: number) => Number(n || 0).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function MBTSPage() {
  const supabase = useMemo(() => createClient(), []);
  const [householdId, setHouseholdId] = useState("");
  const [userId, setUserId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [classes, setClasses] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tab, setTab] = useState("Courses");
  const [modal, setModal] = useState<ModalKind>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [courseStatusFilter, setCourseStatusFilter] = useState("All");
  const [courseSort, setCourseSort] = useState("name-asc");

  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [totalFee, setTotalFee] = useState("");
  const [courseStatus, setCourseStatus] = useState("In Progress");
  const [courseRemark, setCourseRemark] = useState("");

  const [courseId, setCourseId] = useState("");
  const [paymentDate, setPaymentDate] = useState(today());
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentAccount, setPaymentAccount] = useState("");
  const [paidBy, setPaidBy] = useState("Fer");
  const [paymentRemark, setPaymentRemark] = useState("");

  const [classTitle, setClassTitle] = useState("Class");
  const [classDate, setClassDate] = useState(today());
  const [classStart, setClassStart] = useState("");
  const [classEnd, setClassEnd] = useState("");
  const [classLocation, setClassLocation] = useState("");
  const [classRemark, setClassRemark] = useState("");

  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentDescription, setAssignmentDescription] = useState("");
  const [deadline, setDeadline] = useState(today());
  const [deadlineTime, setDeadlineTime] = useState("");
  const [assignmentStatus, setAssignmentStatus] = useState("Pending");

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { window.location.href = "/login"; return; }
    const { data: member, error: memberError } = await supabase.from("household_members").select("household_id").eq("user_id", auth.user.id).eq("status", "active").limit(1).maybeSingle();
    if (memberError || !member?.household_id) { setError(memberError?.message || "No active household found."); setLoading(false); return; }
    const hid = member.household_id as string;
    setHouseholdId(hid); setUserId(auth.user.id);
    const results = await Promise.all([
      supabase.from("mbts_courses").select("*").eq("household_id", hid).order("created_at", { ascending: false }),
      supabase.from("mbts_payments").select("*").eq("household_id", hid).order("payment_date", { ascending: false }),
      supabase.from("mbts_class_sessions").select("*").eq("household_id", hid).order("class_date", { ascending: true }),
      supabase.from("mbts_assignments").select("*").eq("household_id", hid).order("deadline", { ascending: true }),
    ]);
    const failed = results.find((r) => r.error);
    if (failed?.error) setError(failed.error.message);
    setCourses((results[0].data || []) as Course[]);
    setPayments((results[1].data || []) as Payment[]);
    setClasses((results[2].data || []) as Session[]);
    setAssignments((results[3].data || []) as Assignment[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  function resetForm() {
    setEditingId(null); setCourseName(""); setCourseCode(""); setStartDate(""); setEndDate(""); setTotalFee(""); setCourseStatus("In Progress"); setCourseRemark("");
    setCourseId(courses[0]?.id || ""); setPaymentDate(today()); setPaymentAmount(""); setPaymentAccount(""); setPaidBy("Fer"); setPaymentRemark("");
    setClassTitle("Class"); setClassDate(today()); setClassStart(""); setClassEnd(""); setClassLocation(""); setClassRemark("");
    setAssignmentTitle(""); setAssignmentDescription(""); setDeadline(today()); setDeadlineTime(""); setAssignmentStatus("Pending");
  }

  function openNew(kind: ModalKind) { resetForm(); setModal(kind); }
  function openEdit(kind: ModalKind, item: Course | Payment | Session | Assignment) {
    resetForm(); setEditingId(item.id); setModal(kind);
    if (kind === "course") { const x = item as Course; setCourseName(x.course_name); setCourseCode(x.course_code || ""); setStartDate(x.start_date || ""); setEndDate(x.end_date || ""); setTotalFee(String(x.total_fee || "")); setCourseStatus(x.status); setCourseRemark(x.remark || ""); }
    if (kind === "payment") { const x = item as Payment; setCourseId(x.course_id || ""); setPaymentDate(x.payment_date); setPaymentAmount(String(x.amount)); setPaymentAccount(x.account); setPaidBy(x.paid_by); setPaymentRemark(x.remark || ""); }
    if (kind === "class") { const x = item as Session; setCourseId(x.course_id); setClassTitle(x.class_title); setClassDate(x.class_date); setClassStart(x.start_time || ""); setClassEnd(x.end_time || ""); setClassLocation(x.location || ""); setClassRemark(x.remark || ""); }
    if (kind === "assignment") { const x = item as Assignment; setCourseId(x.course_id); setAssignmentTitle(x.title); setAssignmentDescription(x.description || ""); setDeadline(x.deadline); setDeadlineTime(x.deadline_time || ""); setAssignmentStatus(x.status); }
  }

  async function syncCalendarEvent(title: string, description: string, date: string, time: string, endTime: string, existingId?: string | null) {
    const row = {
      household_id: householdId, title, description: description || null,
      event_type: "Personal", start_date: date, end_date: null, start_time: time || null, end_time: endTime || null,
      is_all_day: !time, calendar_owner: "fer", event_scope: "personal", belongs_to: FER_MEMBER_ID,
      recurrence_series_id: null, recurrence_frequency: null, recurrence_interval: 1,
      recurrence_end_date: null, recurrence_instance_date: null, status: "active", created_by: userId,
    };
    if (existingId) {
      const { error: updateError } = await supabase.from("calendar_events").update(row).eq("id", existingId).eq("household_id", householdId);
      if (updateError) throw updateError;
      return existingId;
    }
    const { data, error: insertError } = await supabase.from("calendar_events").insert(row).select("id").single();
    if (insertError) throw insertError;
    return data.id as string;
  }

  async function cancelCalendarEvent(id: string | null) {
    if (!id) return;
    const { error: e } = await supabase.from("calendar_events").update({ status: "cancelled" }).eq("id", id).eq("household_id", householdId);
    if (e) throw e;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!modal || !householdId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      if (modal === "course") {
        const payload = { household_id: householdId, course_name: courseName.trim(), course_code: courseCode.trim() || null, start_date: startDate || null, end_date: endDate || null, total_fee: Number(totalFee || 0), status: courseStatus, remark: courseRemark.trim() || null, created_by: userId };
        const result = editingId ? await supabase.from("mbts_courses").update(payload).eq("id", editingId).eq("household_id", householdId) : await supabase.from("mbts_courses").insert(payload);
        if (result.error) throw result.error;
      }
      if (modal === "payment") {
        const payload = { household_id: householdId, course_id: courseId, payment_date: paymentDate, amount: Number(paymentAmount), account: paymentAccount, paid_by: paidBy, remark: paymentRemark.trim() || null, created_by: userId };
        const result = editingId ? await supabase.from("mbts_payments").update(payload).eq("id", editingId).eq("household_id", householdId) : await supabase.from("mbts_payments").insert(payload);
        if (result.error) throw result.error;
      }
      if (modal === "class") {
        const old = editingId ? classes.find((x) => x.id === editingId) : undefined;
        const calendarId = await syncCalendarEvent(classTitle.trim(), [courses.find((x) => x.id === courseId)?.course_name, classLocation, classRemark].filter(Boolean).join(" · "), classDate, classStart, classEnd, old?.calendar_event_id);
        const payload = { household_id: householdId, course_id: courseId, class_title: classTitle.trim(), class_date: classDate, start_time: classStart || null, end_time: classEnd || null, location: classLocation.trim() || null, remark: classRemark.trim() || null, calendar_event_id: calendarId, created_by: userId };
        const result = editingId ? await supabase.from("mbts_class_sessions").update(payload).eq("id", editingId).eq("household_id", householdId) : await supabase.from("mbts_class_sessions").insert(payload);
        if (result.error) throw result.error;
      }
      if (modal === "assignment") {
        const old = editingId ? assignments.find((x) => x.id === editingId) : undefined;
        const calendarId = assignmentStatus === "Completed" ? (await cancelCalendarEvent(old?.calendar_event_id), null) : await syncCalendarEvent("Assignment: " + assignmentTitle.trim(), [courses.find((x) => x.id === courseId)?.course_name, assignmentDescription].filter(Boolean).join(" · "), deadline, deadlineTime, "", old?.calendar_event_id);
        const payload = { household_id: householdId, course_id: courseId, title: assignmentTitle.trim(), description: assignmentDescription.trim() || null, deadline, deadline_time: deadlineTime || null, status: assignmentStatus, calendar_event_id: calendarId, created_by: userId };
        const result = editingId ? await supabase.from("mbts_assignments").update(payload).eq("id", editingId).eq("household_id", householdId) : await supabase.from("mbts_assignments").insert(payload);
        if (result.error) throw result.error;
      }
      setModal(null); await loadData(); setNotice("Saved successfully.");
    } catch (e: any) { setError(e?.message || "Unable to save this record."); }
    finally { setSaving(false); }
  }

  async function remove(kind: ModalKind, id: string) {
    if (!confirm("Delete this record?")) return;
    setError(""); setNotice("");
    try {
      if (kind === "course") { const linkedClasses = classes.filter((x) => x.course_id === id); const linkedAssignments = assignments.filter((x) => x.course_id === id); for (const item of linkedClasses) await cancelCalendarEvent(item.calendar_event_id); for (const item of linkedAssignments) await cancelCalendarEvent(item.calendar_event_id); const { error: e } = await supabase.from("mbts_courses").delete().eq("id", id).eq("household_id", householdId); if (e) throw e; }
      if (kind === "payment") { const { error: e } = await supabase.from("mbts_payments").delete().eq("id", id).eq("household_id", householdId); if (e) throw e; }
      if (kind === "class") { const x = classes.find((v) => v.id === id); await cancelCalendarEvent(x?.calendar_event_id || null); const { error: e } = await supabase.from("mbts_class_sessions").delete().eq("id", id).eq("household_id", householdId); if (e) throw e; }
      if (kind === "assignment") { const x = assignments.find((v) => v.id === id); await cancelCalendarEvent(x?.calendar_event_id || null); const { error: e } = await supabase.from("mbts_assignments").delete().eq("id", id).eq("household_id", householdId); if (e) throw e; }
      await loadData(); setNotice("Record deleted.");
    } catch (e: any) { setError(e?.message || "Unable to delete this record."); }
  }

  const courseNameFor = (id: string) => courses.find((x) => x.id === id)?.course_name || "Course";
  const statusOrder: Record<string, number> = { Upcoming: 0, "In Progress": 1, "On Hold": 2, Completed: 3 };
  const visibleCourses = courses
    .filter((x) => courseStatusFilter === "All" || x.status === courseStatusFilter)
    .sort((a, b) => {
      if (courseSort === "name-asc") return a.course_name.localeCompare(b.course_name, undefined, { sensitivity: "base" });
      if (courseSort === "name-desc") return b.course_name.localeCompare(a.course_name, undefined, { sensitivity: "base" });
      if (courseSort === "status-desc") return (statusOrder[b.status] ?? 99) - (statusOrder[a.status] ?? 99) || a.course_name.localeCompare(b.course_name, undefined, { sensitivity: "base" });
      return (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99) || a.course_name.localeCompare(b.course_name, undefined, { sensitivity: "base" });
    });
  const totalPaid = payments.reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalFees = courses.reduce((s, x) => s + Number(x.total_fee || 0), 0);
  const outstanding = Math.max(0, totalFees - totalPaid);
  const upcoming = [...classes.map((x) => ({ id: x.id, title: x.class_title, date: x.class_date, time: x.start_time, label: "Class", course: courseNameFor(x.course_id) })), ...assignments.filter((x) => x.status !== "Completed").map((x) => ({ id: x.id, title: x.title, date: x.deadline, time: x.deadline_time, label: "Assignment", course: courseNameFor(x.course_id) }))].filter((x) => x.date >= today()).sort((a,b) => a.date.localeCompare(b.date)).slice(0,5);

  const buttonStyle: React.CSSProperties = { border: "1px solid #ded8cf", borderRadius: 9, padding: "8px 12px", background: "#fff", color: "#66594d", fontWeight: 650, cursor: "pointer", fontSize: 12 };
  const primaryStyle: React.CSSProperties = { ...buttonStyle, background: "#897b6b", borderColor: "#897b6b", color: "#fff" };
  const panel: React.CSSProperties = { background: "#fff", border: "1px solid #e8e2da", borderRadius: 15, padding: 16 };
  const muted: React.CSSProperties = { color: "#8a8178", fontSize: 12 };
  const field: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 5, fontSize: 12, color: "#71675e" };
  const input: React.CSSProperties = { width: "100%", minWidth: 0, padding: "10px 11px", border: "1px solid #ddd6cc", borderRadius: 9, background: "#fff", color: "#443c35", font: "inherit", boxSizing: "border-box" };
  const action = (kind: ModalKind, item: Course | Payment | Session | Assignment) => <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button style={buttonStyle} onClick={() => openEdit(kind,item)}>Edit</button><button style={{ ...buttonStyle, color: "#a36d61" }} onClick={() => void remove(kind,item.id)}>Delete</button></div>;
  const table = (headers: string[], rows: ReactNode, minWidth = 700) => <div style={{ overflowX: "auto", marginTop: 12 }}><table style={{ width: "100%", minWidth, borderCollapse: "collapse", fontSize: 13 }}><thead><tr>{headers.map(h => <th key={h} style={{ textAlign: "left", padding: "10px 9px", color: "#8a8178", borderBottom: "1px solid #eee9e2", fontSize: 11 }}>{h}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>;
  const cell: React.CSSProperties = { padding: "12px 9px", borderBottom: "1px solid #f0ece6", color: "#51483f", verticalAlign: "middle" };

  function renderModal() {
    if (!modal) return null;
    const title = editingId ? "Edit " : "Add ";
    const commonCourse = <label style={field}>Course<select required style={input} value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Select course</option>{courses.map(x=><option key={x.id} value={x.id}>{x.course_name}</option>)}</select></label>;
    let fields: ReactNode = null;
    if (modal === "course") fields = <><label style={field}>Course Name<input required style={input} value={courseName} onChange={e=>setCourseName(e.target.value)} placeholder="Course name"/></label><label style={field}>Course Code (optional)<input style={input} value={courseCode} onChange={e=>setCourseCode(e.target.value)}/></label><label style={field}>Start Date<input type="date" style={input} value={startDate} onChange={e=>setStartDate(e.target.value)}/></label><label style={field}>End Date<input type="date" style={input} value={endDate} onChange={e=>setEndDate(e.target.value)}/></label><label style={field}>Total Course Fee (RM)<input type="number" min="0" step="0.01" style={input} value={totalFee} onChange={e=>setTotalFee(e.target.value)}/></label><label style={field}>Status<select style={input} value={courseStatus} onChange={e=>setCourseStatus(e.target.value)}>{["Upcoming","In Progress","Completed","On Hold"].map(x=><option key={x}>{x}</option>)}</select></label><label style={{...field,gridColumn:"1 / -1"}}>Remark<input style={input} value={courseRemark} onChange={e=>setCourseRemark(e.target.value)}/></label></>;
    if (modal === "payment") fields = <>{commonCourse}<label style={field}>Payment Date<input required type="date" style={input} value={paymentDate} onChange={e=>setPaymentDate(e.target.value)}/></label><label style={field}>Amount (RM)<input required type="number" min="0.01" step="0.01" style={input} value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/></label><label style={field}>Paid From Account<select required style={input} value={paymentAccount} onChange={e=>setPaymentAccount(e.target.value)}><option value="">Select account</option>{ACCOUNTS.map(x=><option key={x}>{x}</option>)}</select></label><label style={field}>Paid By<select style={input} value={paidBy} onChange={e=>setPaidBy(e.target.value)}><option>Fer</option><option>Yi Xuan</option><option>NATYEX</option></select></label><label style={{...field,gridColumn:"1 / -1"}}>Remark<input style={input} value={paymentRemark} onChange={e=>setPaymentRemark(e.target.value)}/></label></>;
    if (modal === "class") fields = <>{commonCourse}<label style={field}>Class Name<input required style={input} value={classTitle} onChange={e=>setClassTitle(e.target.value)}/></label><label style={field}>Class Date<input required type="date" style={input} value={classDate} onChange={e=>setClassDate(e.target.value)}/></label><label style={field}>Start Time<input type="time" style={input} value={classStart} onChange={e=>setClassStart(e.target.value)}/></label><label style={field}>End Time<input type="time" style={input} value={classEnd} onChange={e=>setClassEnd(e.target.value)}/></label><label style={field}>Location<input style={input} value={classLocation} onChange={e=>setClassLocation(e.target.value)}/></label><label style={{...field,gridColumn:"1 / -1"}}>Remark<input style={input} value={classRemark} onChange={e=>setClassRemark(e.target.value)}/></label></>;
    if (modal === "assignment") fields = <>{commonCourse}<label style={field}>Assignment Title<input required style={input} value={assignmentTitle} onChange={e=>setAssignmentTitle(e.target.value)}/></label><label style={field}>Deadline<input required type="date" style={input} value={deadline} onChange={e=>setDeadline(e.target.value)}/></label><label style={field}>Deadline Time<input type="time" style={input} value={deadlineTime} onChange={e=>setDeadlineTime(e.target.value)}/></label><label style={field}>Status<select style={input} value={assignmentStatus} onChange={e=>setAssignmentStatus(e.target.value)}><option>Pending</option><option>In Progress</option><option>Completed</option></select></label><label style={{...field,gridColumn:"1 / -1"}}>Description<textarea style={{...input,minHeight:80,resize:"vertical"}} value={assignmentDescription} onChange={e=>setAssignmentDescription(e.target.value)}/></label></>;
    return <div onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null);}} style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(35,30,25,.48)",display:"flex",alignItems:"center",justifyContent:"center",padding:14}}><form onSubmit={save} style={{width:"min(620px,100%)",maxHeight:"90dvh",overflowY:"auto",background:"#faf8f4",borderRadius:17,padding:20,boxShadow:"0 20px 60px #30271f33"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}><strong style={{fontSize:18,color:"#51463b"}}>{title}{modal === "class" ? "Class" : modal === "assignment" ? "Assignment" : modal === "course" ? "Course" : "Payment"}</strong><button type="button" onClick={()=>setModal(null)} style={buttonStyle}>✕</button></div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}}>{fields}</div><div style={{display:"flex",gap:9,justifyContent:"flex-end",marginTop:20}}><button type="button" style={buttonStyle} onClick={()=>setModal(null)}>Cancel</button><button disabled={saving} type="submit" style={{...primaryStyle,opacity:saving ? 0.6 : 1}}>{saving?"Saving…":"Save"}</button></div></form></div>;
  }

  return <main style={{minHeight:"100vh",background:"#f5f2ec",padding:"22px clamp(14px,3vw,34px) 48px",color:"#51463b",fontFamily:"inherit"}}>
    <div style={{maxWidth:1180,margin:"0 auto"}}>
      <a href="/" style={{display:"inline-block",color:"#8b7c6b",fontSize:12,textDecoration:"none",marginBottom:16}}>← Back to Dashboard</a>
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:14,flexWrap:"wrap",marginBottom:20}}>
        <div><div style={{fontSize:11,letterSpacing:2,color:"#9a8d7f",fontWeight:700}}>LEARNING & DEVELOPMENT</div><h1 style={{fontSize:28,margin:"5px 0",fontWeight:750}}>MBTS</h1><p style={{...muted,margin:0}}>Courses, payments, class schedule and assignments</p></div>
        <button style={primaryStyle} onClick={()=>openNew(tab==="Courses"?"course":tab==="Payments"?"payment":tab==="Classes"?"class":"assignment")}>＋ Add {tab==="Courses"?"Course":tab==="Payments"?"Payment":tab==="Classes"?"Class":"Assignment"}</button>
      </header>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))",gap:11,marginBottom:16}}>
        {[["Courses",String(courses.length)],["Course Fees","RM "+money(totalFees)],["Total Spent","RM "+money(totalPaid)],["Outstanding","RM "+money(outstanding)]].map(([label,value])=><section key={label} style={panel}><div style={{...muted,fontWeight:650}}>{label}</div><div style={{fontSize:21,fontWeight:750,marginTop:6,color:"#66584b"}}>{value}</div></section>)}
      </div>
      {error&&<div style={{...panel,borderColor:"#e4b9ad",color:"#9d554b",marginBottom:12}}>{error}</div>}
      {notice&&<div style={{...panel,color:"#647d69",marginBottom:12}}>{notice}</div>}
      <nav style={{display:"flex",gap:7,overflowX:"auto",paddingBottom:10,marginBottom:5}}>{["Courses","Payments","Classes","Assignments"].map(x=><button key={x} onClick={()=>setTab(x)} style={{...buttonStyle,whiteSpace:"nowrap",background:tab===x?"#897b6b":"#fff",color:tab===x?"#fff":"#776b60",borderColor:tab===x?"#897b6b":"#ded8cf"}}>{x}</button>)}</nav>
      <section style={panel}>
        {loading?<p style={muted}>Loading MBTS records…</p>:<>
          {tab==="Courses"&&<><div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"end",marginTop:10}}>
            <label style={{...field,minWidth:170}}>Filter by status<select style={input} value={courseStatusFilter} onChange={e=>setCourseStatusFilter(e.target.value)}><option value="All">All statuses</option>{["Upcoming","In Progress","On Hold","Completed"].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
            <label style={{...field,minWidth:190}}>Sort courses by<select style={input} value={courseSort} onChange={e=>setCourseSort(e.target.value)}><option value="name-asc">Name (A–Z)</option><option value="name-desc">Name (Z–A)</option><option value="status-asc">Status (Upcoming first)</option><option value="status-desc">Status (Completed first)</option></select></label>
            <span style={{...muted,paddingBottom:10}}>{visibleCourses.length} of {courses.length} courses</span>
          </div>{table(["Course","Dates","Total Fee","Paid","Balance","Status","Actions"],visibleCourses.length?visibleCourses.map(x=><tr key={x.id}><td style={cell}><strong>{x.course_name}</strong>{x.course_code&&<div style={muted}>{x.course_code}</div>}</td><td style={cell}>{x.start_date||"—"}{x.end_date?" → "+x.end_date:""}</td><td style={cell}>RM {money(Number(x.total_fee))}</td><td style={cell}>RM {money(payments.filter(p=>p.course_id===x.id).reduce((s,p)=>s+Number(p.amount),0))}</td><td style={cell}>RM {money(Math.max(0,Number(x.total_fee)-payments.filter(p=>p.course_id===x.id).reduce((s,p)=>s+Number(p.amount),0)))}</td><td style={cell}>{x.status}</td><td style={cell}>{action("course",x)}</td></tr>):<tr><td colSpan={7} style={{...cell,textAlign:"center",padding:35}}>{courses.length ? "No courses match this status filter." : "No courses yet. Add your first course to get started."}</td></tr>)}</> }
          {tab==="Payments"&&table(["Course / Fee","Date","Amount","Account","Paid By","Remark","Actions"],payments.length?payments.map(x=><tr key={x.id}><td style={cell}>{x.item_name || (x.course_id ? courseNameFor(x.course_id) : "Other fee")}</td><td style={cell}>{x.payment_date}</td><td style={cell}>RM {money(Number(x.amount))}</td><td style={cell}>{x.account}</td><td style={cell}>{x.paid_by}</td><td style={cell}>{x.remark||"—"}</td><td style={cell}>{action("payment",x)}</td></tr>):<tr><td colSpan={7} style={{...cell,textAlign:"center",padding:35}}>No payments recorded yet.</td></tr>)}
          {tab==="Classes"&&table(["Class","Course","Date","Time","Location","Actions"],classes.length?classes.map(x=><tr key={x.id}><td style={cell}>{x.class_title}</td><td style={cell}>{courseNameFor(x.course_id)}</td><td style={cell}>{x.class_date}</td><td style={cell}>{x.start_time||"—"}{x.end_time?" – "+x.end_time:""}</td><td style={cell}>{x.location||"—"}</td><td style={cell}>{action("class",x)}</td></tr>):<tr><td colSpan={6} style={{...cell,textAlign:"center",padding:35}}>No classes scheduled yet.</td></tr>)}
          {tab==="Assignments"&&table(["Assignment","Course","Deadline","Status","Actions"],assignments.length?assignments.map(x=><tr key={x.id}><td style={cell}><strong>{x.title}</strong>{x.description&&<div style={muted}>{x.description}</div>}</td><td style={cell}>{courseNameFor(x.course_id)}</td><td style={cell}>{x.deadline}{x.deadline_time?" · "+x.deadline_time:""}</td><td style={cell}>{x.status}</td><td style={cell}>{action("assignment",x)}</td></tr>):<tr><td colSpan={5} style={{...cell,textAlign:"center",padding:35}}>No assignments yet.</td></tr>)}
        </>}
      </section>
      <section style={{...panel,marginTop:14}}>
        <h2 style={{fontSize:15,margin:"0 0 12px"}}>Upcoming</h2>
        {upcoming.length===0?<p style={{...muted,margin:0}}>No upcoming classes or assignment deadlines.</p>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:9}}>{upcoming.map(x=><div key={x.id} style={{background:"#f7f4ef",borderRadius:10,padding:12}}><div style={{fontSize:10,color:"#9a8d7f",fontWeight:700}}>{x.label.toUpperCase()} · {x.date}</div><strong style={{display:"block",fontSize:13,marginTop:5}}>{x.title}</strong><div style={muted}>{x.course}{x.time?" · "+x.time:""}</div></div>)}</div>}
      </section>
      <p style={{...muted,marginTop:14}}>Shared access: Yi Xuan and Fer can both view, add, edit and delete MBTS records. Class dates and assignment deadlines are linked to Fer’s Calendar.</p>
    </div>
    {renderModal()}
  </main>;
}
