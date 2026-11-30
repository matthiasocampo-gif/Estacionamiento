'use client';
import {useEffect,useMemo,useState} from 'react';
import {BarChart3,Wallet,History,Settings,LogOut,ParkingSquare,PlusCircle,CalendarDays,CalendarRange,Banknote, CreditCard, TrendingUp, ArrowDownCircle} from 'lucide-react';
import {supabaseClient} from '@/lib/supabase';
import type {User} from '@supabase/supabase-js';

type Shift={id:string;shift_name:string;business_date:string;opening_cash:number;counted_cash:number|null;status:string;cashier_id:string;site_id:string;started_at:string};
type Move={id:string;shift_id:string;amount:number;kind:'income'|'expense'|'withdrawal';category:string;payment_method:string;created_at:string};
type Staff={site_id:string;role:string;full_name:string};
const cashfmt=(n:number)=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(n);
const labels:Record<string,string>={morning:'Mañana',afternoon:'Tarde',night:'Noche'};
const sum=(arr:Move[],kind:string)=>arr.filter(x=>x.kind===kind).reduce((a,x)=>a+Number(x.amount),0);
const expected=(s:Shift,m:Move[])=>Number(s.opening_cash)+m.filter(x=>x.shift_id===s.id&&x.kind==='income'&&x.payment_method==='cash').reduce((a,x)=>a+Number(x.amount),0)-m.filter(x=>x.shift_id===s.id&&x.kind!=='income').reduce((a,x)=>a+Number(x.amount),0);
function Field({title,value,change,type='number'}:{title:string;value:string;change:(s:string)=>void;type?:string}){return <label className="field">{title}<input type={type} min={type==='number'?0:undefined} step={type==='number'?'0.01':undefined} value={value} onChange={e=>change(e.target.value)}/></label>}
export default function Home(){
 const db=useMemo(()=>supabaseClient(),[]);
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[staff,setStaff]=useState<Staff|null>(null),[site,setSite]=useState('Estacionamiento'),[shifts,setShifts]=useState<Shift[]>([]),[moves,setMoves]=useState<Move[]>([]);
 const [page,setPage]=useState('Inicio'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [shiftName,setShiftName]=useState('morning'),[opening,setOpening]=useState('0'),[kind,setKind]=useState<'income'|'expense'|'withdrawal'>('income'),[category,setCategory]=useState('horarios'),[method,setMethod]=useState('cash'),[amount,setAmount]=useState(''),[description,setDescription]=useState(''),[counted,setCounted]=useState('');
 useEffect(()=>{if(!db){setLoading(false);return}db.auth.getUser().then(({data})=>{setUser(data.user);setLoading(false)});const {data:{subscription}}=db.auth.onAuthStateChange((_event,s)=>setUser(s?.user??null));return()=>subscription.unsubscribe()},[db]);
 async function load(){
  if(!db||!user)return;
  const p=await db.from('staff').select('site_id,role,full_name').eq('user_id',user.id).eq('enabled',true).maybeSingle();
  if(p.error){setMessage(p.error.message);return}
  setStaff(p.data);
  if(!p.data)return;
  const [loc,ss,mm]=await Promise.all([
   db.from('parking_sites').select('name').eq('id',p.data.site_id).single(),
   db.from('cash_shifts').select('*').eq('site_id',p.data.site_id).order('started_at',{ascending:false}).limit(300),
   db.from('cash_movements').select('*').eq('site_id',p.data.site_id).order('created_at',{ascending:false}).limit(3000)
  ]);
  if(loc.data)setSite(loc.data.name);
  if(ss.error||mm.error){setMessage(ss.error?.message||mm.error?.message||'No se pudieron obtener los movimientos');return}
  setShifts(ss.data||[]);setMoves(mm.data||[]);
 }
 useEffect(()=>{if(user)void load();else{setStaff(null);setShifts([]);setMoves([])}},[user]);
 async function signIn(e:React.FormEvent){e.preventDefault();if(!db)return;setBusy(true);setMessage('');const {error}=await db.auth.signInWithPassword({email,password});if(error)setMessage('No se pudo iniciar sesión. Revisá correo y contraseña.');setBusy(false)}
 async function act(p:PromiseLike<{error:{message:string}|null}>,ok:string){setBusy(true);setMessage('');try{const r=await p;if(r.error)throw new Error(r.error.message);setMessage(ok);setAmount('');setDescription('');setCounted('');await load()}catch(e){setMessage(e instanceof Error?e.message:'No se pudo guardar')}finally{setBusy(false)}}
 const myShifts=staff?.role==='owner'?shifts:shifts.filter(s=>s.cashier_id===user?.id);
 const myMoves=moves.filter(m=>myShifts.some(s=>s.id===m.shift_id));
 const open=myShifts.find(s=>s.status==='open'&&s.cashier_id===user?.id);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const day=myMoves.filter(m=>myShifts.some(s=>s.id===m.shift_id&&s.business_date===today));
 const month=myMoves.filter(m=>myShifts.some(s=>s.id===m.shift_id&&s.business_date.startsWith(today.slice(0,7))));
 const monday=new Date(today+'T12:00:00Z');
 monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
 const weekStart=monday.toISOString().slice(0,10);
 const week=myMoves.filter(m=>myShifts.some(s=>s.id===m.shift_id&&s.business_date>=weekStart&&s.business_date<=today));
 const income=sum(day,'income'),cashBalance=open?expected(open,moves):0;
 const shiftMoves=open?moves.filter(m=>m.shift_id===open.id):[];
 const menus=[{label:'Inicio',icon:BarChart3},{label:'Caja',icon:Wallet},{label:'Historial',icon:History},{label:'Ajustes',icon:Settings}];
 const menu=menus.map(({label,icon:Icon})=><button key={label} className={page===label?'active':''} onClick={()=>setPage(label)}><Icon size={19}/>{label}</button>);
 if(!db)return <div className="login"><div className="card stack"><div className="logo">NADIN <b>PARK FLOW</b></div><h2>Configuración de Supabase pendiente</h2><p>Falta configurar la URL y la clave publicable en el despliegue.</p></div></div>;
 if(loading)return <div className="login green">Cargando Nadin Park Flow…</div>;
 if(!user)return <div className="login"><form className="card stack" onSubmit={signIn}><div className="logo">NADIN <b>PARK FLOW</b></div><p>Control financiero de estacionamientos</p><Field title="Correo electrónico" type="email" value={email} change={setEmail}/><Field title="Contraseña" type="password" value={password} change={setPassword}/>{message&&<p className="error">{message}</p>}<button className="button" disabled={busy}>Ingresar</button><span className="small">Acceso privado. Solicitá una cuenta al administrador.</span></form></div>;
 if(!staff)return <div className="login"><div className="card stack"><div className="logo">NADIN <b>PARK FLOW</b></div><h2>Acceso pendiente</h2><p>Este usuario todavía no tiene asignado un estacionamiento. Un administrador debe registrarlo en staff.</p><button className="button secondary" onClick={()=>db.auth.signOut()}>Salir</button></div></div>;
 return <div className="layout">
 <aside className="sidebar"><div className="logo"><ParkingSquare size={25} style={{verticalAlign:'middle',marginRight:7,color:'#4ef0a6'}}/>NADIN <b>PARK FLOW</b></div><div className="small">{site}<br/>{staff.full_name} · {staff.role==='owner'?'Administrador':'Cajero'}</div><nav className="nav">{menu}</nav><button className="button secondary" style={{marginTop:'auto'}} onClick={()=>db.auth.signOut()}><LogOut size={15}/> Salir</button></aside>
 <main className="main"><div className="head"><div><h1>{page==='Inicio'?'Resumen financiero':page}</h1><div className="small">{site} · Pesos argentinos (ARS)</div></div><div className="pill">● Conectado</div></div>
 {message&&<div className="alert" style={{marginBottom:18}}>{message}</div>}
 {page==='Inicio'&&<><div className="cards">{[{title:'Recaudación del día',value:sum(day,'income')},{title:'Recaudación semanal',value:sum(week,'income')},{title:'Recaudación mensual',value:sum(month,'income')},{title:'Efectivo cobrado hoy',value:day.filter(m=>m.kind==='income'&&m.payment_method==='cash').reduce((a,m)=>a+Number(m.amount),0)},{title:'Transferencias y tarjetas',value:day.filter(m=>m.kind==='income'&&m.payment_method!=='cash').reduce((a,m)=>a+Number(m.amount),0)},{title:'Gastos registrados hoy',value:sum(day,'expense')}].map((c,i)=>{const MetricIcon=[TrendingUp,CalendarDays,CalendarRange,Banknote,CreditCard,ArrowDownCircle][i];return <div className="card" key={c.title}><div className="metric-icon"><MetricIcon size={22}/></div><p>{c.title}</p><strong className={i===0?'green':''}>{cashfmt(c.value)}</strong></div>})}</div>
 <div className="cols section"><div className="card"><h3>Ingresos por servicio · Hoy</h3>{['mensuales','estadias','horarios'].map(c=>{const val=day.filter(m=>m.kind==='income'&&m.category===c).reduce((a,m)=>a+Number(m.amount),0);return <div className="section" key={c}><div className="row"><span>{c==='estadias'?'Estadías':c[0].toUpperCase()+c.slice(1)}</span><b>{cashfmt(val)}</b></div><div className="bar" style={{marginTop:10}}><div style={{width:(income?100*val/income:0)+'%'}}/></div></div>})}</div>
 <div className="card"><h3>Últimos turnos</h3>{myShifts.slice(0,6).map(s=><div className="row section" key={s.id}><span>{labels[s.shift_name]}<br/><span className="small">{s.business_date}</span></span><span className={s.status==='closed'?'green':'muted'}>{s.status==='closed'?'Cerrado':'Abierto'}</span></div>)}{!myShifts.length&&<p className="muted">Todavía no hay turnos.</p>}<button className="button section" onClick={()=>setPage('Caja')}>Gestionar caja</button></div></div></>}
 {page==='Caja'&&<div className="cols"><div className="card stack"><h3>{open?'Registrar movimientos':'Abrir turno'}</h3>
 {!open?<><label className="field">Turno<select value={shiftName} onChange={e=>setShiftName(e.target.value)}><option value="morning">Mañana · 07:00–14:00</option><option value="afternoon">Tarde · 14:00–21:00</option><option value="night">Noche · 21:00–07:00</option></select></label><Field title="Efectivo de apertura" value={opening} change={setOpening}/><button className="button" disabled={busy||Number(opening)<0} onClick={()=>act(db.from('cash_shifts').insert({site_id:staff.site_id,cashier_id:user.id,shift_name:shiftName,business_date:today,opening_cash:Number(opening)}),'Turno abierto correctamente')}>Abrir turno</button><p className="small">Ingresá el saldo recibido y confirmalo con el cajero anterior.</p></>:
 <><span className="pill">{labels[open.shift_name]} · {open.business_date}</span><label className="field">Movimiento<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setMethod('cash')}}><option value="income">Ingreso</option><option value="expense">Gasto</option><option value="withdrawal">Retiro</option></select></label>
 {kind==='income'&&<label className="field">Concepto<select value={category} onChange={e=>setCategory(e.target.value)}><option value="horarios">Horarios</option><option value="estadias">Estadías</option><option value="mensuales">Mensuales</option></select></label>}
 <label className="field">Medio de pago<select value={kind==='income'?method:'cash'} onChange={e=>setMethod(e.target.value)} disabled={kind!=='income'}><option value="cash">Efectivo</option>{kind==='income'&&<><option value="transfer">Transferencia</option><option value="card">Tarjeta</option></>}</select></label>
 <Field title="Importe" value={amount} change={setAmount}/><Field title="Detalle (opcional)" value={description} change={setDescription} type="text"/><button className={"button action-"+kind} disabled={busy||!(Number(amount)>0)} onClick={()=>act(db.from('cash_movements').insert({shift_id:open.id,site_id:staff.site_id,created_by:user.id,kind,category:kind==='income'?category:kind,payment_method:kind==='income'?method:'cash',amount:Number(amount),description:description||null}),'Movimiento registrado')}><PlusCircle size={16} style={{verticalAlign:'middle'}}/> Registrar</button></>}
 </div><div className="card stack"><h3>Cierre de caja</h3>{open?<><div className="row"><span>Saldo inicial</span><b>{cashfmt(Number(open.opening_cash))}</b></div><div className="row"><span>Efectivo esperado</span><b className="green">{cashfmt(cashBalance)}</b></div><div className="line"/><div className="row"><span>Ingresos del turno</span><b>{cashfmt(sum(shiftMoves,'income'))}</b></div><div className="row"><span>Gastos</span><b>{cashfmt(sum(shiftMoves,'expense'))}</b></div><div className="row"><span>Retiros</span><b>{cashfmt(sum(shiftMoves,'withdrawal'))}</b></div><div className="row"><span>Transferencias y tarjetas</span><b>{cashfmt(shiftMoves.filter(m=>m.kind==='income'&&m.payment_method!=='cash').reduce((a,m)=>a+Number(m.amount),0))}</b></div><div className="line"/><Field title="Efectivo contado" value={counted} change={setCounted}/>{counted!==''&&<div className="row"><span>Diferencia</span><b className={Number(counted)===cashBalance?'green':'error'}>{cashfmt(Number(counted)-cashBalance)}</b></div>}<button className="button close-shift" disabled={busy||counted===''||Number(counted)<0} onClick={()=>{if(window.confirm('¿Confirmás el cierre de caja?'))void act(db.from('cash_shifts').update({status:'closed',closed_at:new Date().toISOString(),counted_cash:Number(counted)}).eq('id',open.id).eq('status','open'),'Turno cerrado')}}>Confirmar cierre</button></>:<p className="muted">Abrí un turno para cargar movimientos y hacer el arqueo.</p>}</div></div>}
 {page==='Historial'&&<div className="card"><h3>Historial financiero</h3><div style={{overflowX:'auto'}}><table className="table"><thead><tr><th>Fecha</th><th>Turno</th><th>Estado</th><th>Ingresos</th><th>Saldo esperado</th><th>Diferencia</th></tr></thead><tbody>{myShifts.map(s=><tr key={s.id}><td>{s.business_date}</td><td>{labels[s.shift_name]}</td><td>{s.status==='closed'?'Cerrado':'Abierto'}</td><td>{cashfmt(sum(myMoves.filter(m=>m.shift_id===s.id),'income'))}</td><td>{cashfmt(expected(s,myMoves))}</td><td>{s.counted_cash===null?'—':cashfmt(Number(s.counted_cash)-expected(s,myMoves))}</td></tr>)}</tbody></table>{!myShifts.length&&<p className="muted">Sin registros.</p>}</div></div>}
 {page==='Ajustes'&&<div className="card stack"><h3>Perfil y establecimiento</h3><p>{site}</p><p className="muted">{staff.full_name} · {staff.role==='owner'?'Administrador':'Cajero'}</p><p className="small">El alta de usuarios y su asignación de permisos se realizan desde Supabase. La versión siguiente agregará gestión de personal y reportes exportables.</p></div>}
 </main><div className="mobile-nav">{menu}</div></div>;
}
