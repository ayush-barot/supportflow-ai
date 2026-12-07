import React, {useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

type User={email:string;admin:boolean;workspace:string;business_name:string};
type Message={id:number;question:string;answer:string;mode:string};
type Ticket={id:number;subject:string;status:string;reply:string};
type FAQ={id:number;question:string;answer:string;is_public:boolean};
type InstallEvent=Event & {prompt:()=>Promise<void>};
type Page='overview'|'chat'|'tickets'|'knowledge';
async function api<T>(path:string,token='',method='GET',body?:unknown):Promise<T>{
 const response=await fetch(path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const data=await response.json();if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:JSON.stringify(data.detail));return data as T;
}
type StreamEvent={type:string;text?:string;message?:string;ticket_id?:number;mode?:string};
async function streamChat(question:string,token:string,onEvent:(event:StreamEvent)=>void){
 const response=await fetch('/chat/stream',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({question})});
 if(!response.ok||!response.body)throw new Error('Unable to start chat ('+response.status+')');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',done=false;
 try{while(true){const part=await reader.read();if(part.done)break;buffer+=decoder.decode(part.value,{stream:true});let boundary:number;
 while((boundary=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);if(!frame.startsWith('data: '))continue;const event=JSON.parse(frame.slice(6)) as StreamEvent;onEvent(event);if(event.type==='error')throw new Error(event.message||'Chat failed');if(event.type==='done')done=true;}
 }if(!done)throw new Error('Connection interrupted. Refresh conversation history before retrying.');}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
function App(){
 const [token,setToken]=useState(''),[user,setUser]=useState<User|null>(null),[page,setPage]=useState<Page>('overview');
 const [workspace,setWorkspace]=useState(new URLSearchParams(location.search).get('workspace')||'demo'),[businessName,setBusinessName]=useState('');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[question,setQuestion]=useState(''),[faqQuestion,setFaqQuestion]=useState(''),[faqAnswer,setFaqAnswer]=useState('');
 const [messages,setMessages]=useState<Message[]>([]),[tickets,setTickets]=useState<Ticket[]>([]),[faqs,setFaqs]=useState<FAQ[]>([]),[metrics,setMetrics]=useState<Record<string,number>>({});
 const chatLog=useRef<HTMLDivElement>(null);
 const [syncStatus,setSyncStatus]=useState('');
 const [faqPublic,setFaqPublic]=useState(false);
 const [draft,setDraft]=useState<{question:string;answer:string}|null>(null);
 const [replies,setReplies]=useState<Record<number,string>>({}),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[install,setInstall]=useState<InstallEvent|null>(null);
 useEffect(()=>{const handler=(e:Event)=>{e.preventDefault();setInstall(e as InstallEvent)};const installed=()=>setInstall(null);window.addEventListener('beforeinstallprompt',handler);window.addEventListener('appinstalled',installed);if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(console.warn);return()=>{window.removeEventListener('beforeinstallprompt',handler);window.removeEventListener('appinstalled',installed)}},[]);
 async function run(fn:()=>Promise<void>){setBusy(true);setNotice('');try{await fn()}catch(e){setNotice(e instanceof Error?e.message:'Request failed')}finally{setBusy(false)}}
 async function refresh(t=token,u=user){if(!t||!u)return;const [m,k,f,a]=await Promise.all([api<Message[]>('/history',t),api<Ticket[]>('/tickets',t),api<FAQ[]>('/faqs',t),u.admin?api<Record<string,number>>('/analytics',t):Promise.resolve({})]);setMessages(m);setTickets(k);setFaqs(f);setMetrics(a)}
 useEffect(()=>{
 if(!token||!user||busy)return;
 let stopped=false,active=false;
 const controller=new AbortController();
 const account=user;
 async function poll(){
 if(stopped||active||document.visibilityState!=='visible')return;
 active=true;
 try{
 const load=async <T,>(path:string):Promise<T>=>{
 const r=await fetch(path,{headers:{Authorization:'Bearer '+token},signal:controller.signal});
 if(!r.ok)throw new Error('Sync unavailable');
 return r.json() as Promise<T>;
 };
 const [m,k,a]=await Promise.all([load<Message[]>('/history'),load<Ticket[]>('/tickets'),account.admin?load<Record<string,number>>('/analytics'):Promise.resolve({})]);
 if(!stopped){setMessages(m);setTickets(k);setMetrics(a);setSyncStatus('Updates connected')}
 }catch{if(!stopped)setSyncStatus('Updates paused · retrying')}finally{active=false}
 }
 const timer=window.setInterval(()=>void poll(),8000);
 document.addEventListener('visibilitychange',poll);
 return()=>{stopped=true;controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[token,user,busy]);
 useEffect(()=>{if(page==='chat'&&chatLog.current)chatLog.current.scrollTop=chatLog.current.scrollHeight},[page,messages,draft]);
 async function signIn(register=false,createBusiness=false){await run(async()=>{if(createBusiness)await api('/businesses','','POST',{email,password,workspace,name:businessName});else if(register)await api('/auth/register','','POST',{email,password,workspace});const auth=await api<{access_token:string}>('/auth/login','','POST',{email,password,workspace});const u=await api<User>('/me',auth.access_token);await refresh(auth.access_token,u);setToken(auth.access_token);setUser(u);setPassword('');setPage('overview')})}
 function logout(){setSyncStatus('');setDraft(null);setToken('');setUser(null);setMessages([]);setTickets([]);setFaqs([]);setMetrics({});setReplies({});setQuestion('');setFaqQuestion('');setFaqAnswer('');setNotice('');setEmail('');setPassword('')}
 async function send(escalate=false){if(!question.trim())return;await run(async()=>{
 const submitted=question.trim();
 if(escalate){const result=await api<{id:number}>('/tickets',token,'POST',{question:submitted});setQuestion('');await refresh();setNotice('Support ticket created #'+result.id);return}
 setDraft({question:submitted,answer:''});
 try{await streamChat(submitted,token,event=>{if(event.type==='delta')setDraft(d=>d?{...d,answer:d.answer+(event.text||'')}:d);if(event.type==='reset')setDraft(d=>d?{...d,answer:''}:d);if(event.type==='done'){setQuestion('');setNotice(event.ticket_id?'Support ticket created #'+event.ticket_id:'Response received · '+event.mode)}});await refresh()}finally{setDraft(null)}
 })}
 const counts=user?.admin?metrics:{conversations:messages.length,open_tickets:tickets.filter(t=>t.status==='open').length,resolved_tickets:tickets.filter(t=>t.status==='resolved').length};
 const nav: {id:Page;label:string}[]=[{id:'overview',label:'Overview'},{id:'chat',label:'Conversations'},{id:'tickets',label:'Support tickets'},{id:'knowledge',label:'Knowledge base'}];
 return <><header><a className="brand" href="/">SupportFlow <b>AI</b></a><span className="tag">Development preview</span>{install&&<button className="secondary" onClick={()=>{install.prompt().catch(console.warn);setInstall(null)}}>Install app</button>}{user&&<button disabled={busy} className="secondary" onClick={logout}>Sign out</button>}</header><div role="status" className="notice">{notice}</div>
 {!user?<main className="landing"><section className="hero"><span className="eyebrow">INTELLIGENT CUSTOMER SUPPORT</span><h1>Better answers.<br/>Less waiting.</h1><p>A single workspace for customer conversations, knowledge and human support.</p><div className="features">{['Knowledge-based answers','Human support escalation','Conversation history','Support analytics'].map(f=><div key={f}>✓ {f}</div>)}</div><small>Demo environment. Use fictional information only.</small></section><section className="panel login"><h2>Welcome to SupportFlow</h2><p>Sign in or create a customer account.</p><form onSubmit={e=>{e.preventDefault();void signIn()}}><label>Workspace slug<input required pattern="[a-z0-9][a-z0-9-]{1,63}" value={workspace} onChange={e=>setWorkspace(e.target.value)}/></label><label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input required type="password" minLength={8} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>Sign in</button><button type="button" className="secondary" disabled={busy||!email||password.length<8} onClick={()=>void signIn(true)}>Create account</button><label>New business name (optional)<input maxLength={120} value={businessName} onChange={e=>setBusinessName(e.target.value)}/></label><button type="button" className="secondary" disabled={busy||!email||password.length<12||workspace==='demo'||businessName.trim().length<2} onClick={()=>void signIn(false,true)}>Create business workspace</button></form></section></main>:
 <div className="shell"><aside><span className="eyebrow">{user.admin?'ADMINISTRATOR':'CUSTOMER'}</span><h3>{user.business_name}</h3><p className="identity">{user.email}</p><nav>{nav.map(n=><button key={n.id} className={page===n.id?'active':''} aria-current={page===n.id?'page':undefined} onClick={()=>setPage(n.id)}>{n.label}</button>)}</nav><a href="/docs">API documentation ↗</a></aside><main className="workspace"><div className="heading"><div><span className="eyebrow">SUPPORT WORKSPACE</span>{syncStatus&&<small className="sync-status" role="status">{syncStatus}</small>}<h1>{nav.find(n=>n.id===page)?.label}</h1></div><button disabled={busy} className="secondary" onClick={()=>void run(()=>refresh())}>Refresh</button></div>
 {page==='overview'&&<><div className="metrics">{Object.entries(counts).map(([k,v])=><div className="panel metric" key={k}><span>{k.replaceAll('_',' ')}</span><strong>{v}</strong></div>)}</div><section className="panel"><h2>Ticket resolution</h2>{(()=>{const open=counts.open_tickets||0,resolved=counts.resolved_tickets||0,total=open+resolved;return <><div className="bar" role="img" aria-label={resolved+' resolved and '+open+' open tickets'}><div style={{width:(total?resolved/total*100:0)+'%'}}/></div><p>{resolved} resolved · {open} open</p></>})()}<button onClick={()=>setPage('chat')}>Start a conversation</button></section></>}
 {page==='chat'&&<section className="panel"><div className="chat-log" ref={chatLog}>{!messages.length&&!draft&&<p>No conversations yet. Ask a question to get started.</p>}{[...messages].reverse().map(m=><article key={m.id}><div className="bubble question">{m.question}</div><div className="bubble answer">{m.answer}<small>{m.mode}</small></div></article>)}{draft&&<article><div className="bubble question">{draft.question}</div><div className="bubble answer" aria-live="polite">{draft.answer||'Preparing response…'}</div></article>}</div><form onSubmit={e=>{e.preventDefault();void send()}}><label>Ask support<textarea required disabled={busy} maxLength={2000} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="How can we help?"/></label><button disabled={busy||!question.trim()}>{busy?'Working…':'Send message'}</button><button className="secondary" type="button" disabled={busy||!question.trim()} onClick={()=>void send(true)}>Contact agent</button></form></section>}
 {page==='tickets'&&<section className="panel"><h2>Ticket queue</h2>{!tickets.length&&<p>No tickets yet.</p>}{tickets.map(t=><article className="entry" key={t.id}><span className={'pill '+t.status}>{t.status}</span><h3>#{t.id} · {t.subject}</h3><p>{t.reply||'Awaiting agent response'}</p>{user.admin&&<><label>Agent reply<textarea maxLength={4000} value={replies[t.id]??t.reply} onChange={e=>setReplies(r=>({...r,[t.id]:e.target.value}))}/></label><button disabled={busy} onClick={()=>void run(async()=>{await api('/tickets/'+t.id,token,'PATCH',{status:t.status==='open'?'resolved':'open',reply:replies[t.id]??t.reply});await refresh()})}>{t.status==='open'?'Resolve ticket':'Reopen ticket'}</button></>}</article>)}</section>}
 {page==='knowledge'&&<section className="panel"><h2>Frequently asked questions</h2>{user.admin&&<div className="entry"><h3>Website widget</h3><p>Copy this snippet into your website. Only published FAQs are accessible.</p><textarea readOnly aria-label="Widget installation snippet" value={'<script src="'+location.origin+'/static/widget.js" data-workspace="'+user.workspace+'" defer></script>'}/><a href={'/widget/'+user.workspace} target="_blank" rel="noreferrer">Preview widget ↗</a></div>}{user.admin&&<form onSubmit={e=>{e.preventDefault();void run(async()=>{await api('/faqs',token,'POST',{question:faqQuestion,answer:faqAnswer,is_public:faqPublic});setFaqQuestion('');setFaqAnswer('');setFaqPublic(false);await refresh()})}}><label>Question<input required minLength={3} maxLength={500} value={faqQuestion} onChange={e=>setFaqQuestion(e.target.value)}/></label><label>Answer<textarea required maxLength={4000} value={faqAnswer} onChange={e=>setFaqAnswer(e.target.value)}/></label><label><input type="checkbox" style={{width:'auto',display:'inline',marginRight:8}} checked={faqPublic} onChange={e=>setFaqPublic(e.target.checked)}/>Publish to website chatbot</label><button disabled={busy}>Add FAQ</button></form>}{faqs.map(f=><article className="entry" key={f.id}><h3>{f.question}</h3><p>{f.answer}</p>{user.admin&&<><small>{f.is_public?'Public website FAQ':'Workspace only'}</small><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/faqs/'+f.id+'/visibility',token,'PATCH',{is_public:!f.is_public});await refresh()})}>{f.is_public?'Make private':'Publish'}</button></>}</article>)}</section>}
 </main></div>}<footer>SupportFlow AI · <a href="/docs">API documentation</a></footer></>
}
createRoot(document.getElementById('root')!).render(<App/>);
