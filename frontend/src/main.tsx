import React, {useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

type User={email:string;admin:boolean;workspace:string;business_name:string};
type Message={id:number;question:string;answer:string;mode:string};
type Ticket={id:number;subject:string;status:string;reply:string;priority:string};
type ThreadEntry={id:number;body:string;author:string;created_at:string};
type FAQ={id:number;question:string;answer:string;is_public:boolean};
type InstallEvent=Event & {prompt:()=>Promise<void>};
type Page='overview'|'chat'|'tickets'|'knowledge';
async function api<T>(path:string,token='',method='GET',body?:unknown):Promise<T>{
 const response=await fetch(path,{method,signal:AbortSignal.timeout(90000),headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{throw new Error('Server returned an unexpected response (HTTP '+response.status+'). Please try again.')}if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'Request failed (HTTP '+response.status+')');return data as T;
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
 const [authMode,setAuthMode]=useState<'login'|'register'>('login'),[showPassword,setShowPassword]=useState(false);
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[question,setQuestion]=useState(''),[faqQuestion,setFaqQuestion]=useState(''),[faqAnswer,setFaqAnswer]=useState('');
 const [messages,setMessages]=useState<Message[]>([]),[tickets,setTickets]=useState<Ticket[]>([]),[faqs,setFaqs]=useState<FAQ[]>([]),[metrics,setMetrics]=useState<Record<string,number>>({});
 const chatLog=useRef<HTMLDivElement>(null);
 const [syncStatus,setSyncStatus]=useState('');
 const [ticketFilter,setTicketFilter]=useState('all'),[ticketSearch,setTicketSearch]=useState(''),[selectedTicket,setSelectedTicket]=useState<number|null>(null),[thread,setThread]=useState<ThreadEntry[]>([]),[comment,setComment]=useState('');
 const [chatError,setChatError]=useState(''),[lastTicket,setLastTicket]=useState<number|null>(null);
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
 const [m,k,a,threadData]=await Promise.all([load<Message[]>('/history'),load<Ticket[]>('/tickets'),account.admin?load<Record<string,number>>('/analytics'):Promise.resolve({}),selectedTicket!==null&&page==='tickets'?load<ThreadEntry[]>('/tickets/'+selectedTicket+'/thread'):Promise.resolve(null)]);
 if(!stopped){setMessages(old=>JSON.stringify(old)===JSON.stringify(m)?old:m);setTickets(k);setMetrics(a);if(threadData)setThread(threadData);setSyncStatus('Updates connected')}
 }catch{if(!stopped)setSyncStatus('Updates paused · retrying')}finally{active=false}
 }
 const timer=window.setInterval(()=>void poll(),8000);
 document.addEventListener('visibilitychange',poll);
 return()=>{stopped=true;controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[token,user,busy,selectedTicket,page]);
 useEffect(()=>{if(page==='chat'&&chatLog.current)chatLog.current.scrollTop=chatLog.current.scrollHeight},[page,messages,draft]);
 async function signIn(form:HTMLFormElement){
 if(busy)return;
 await run(async()=>{
 const fields=new FormData(form);
 const entered=String(fields.get('email')||'').trim().toLowerCase();
 const address=entered.includes('@')?entered:entered+'@gmail.com';
 if(!entered||!/^\S+@[^\s@]+\.[^\s@]+$/.test(address)||address.split('@').length!==2)throw new Error('Enter a valid Gmail username or full email address.');
 const credentials={email:address,password:String(fields.get('password')||'')};
 if(authMode==='register'){
 const workspace=new URLSearchParams(location.search).get('workspace');
 try{await api('/auth/register','','POST',workspace?{...credentials,workspace}:credentials)}catch(err){if(err instanceof Error&&err.message==='Email already registered'){setAuthMode('login');throw new Error('This email already has an account. Enter your password and sign in.')}throw err;}
 setAuthMode('login');
 }
 const auth=await api<{access_token:string}>('/auth/login','','POST',credentials);
 const u=await api<User>('/me',auth.access_token);
 setToken(auth.access_token);setUser(u);setPassword('');setShowPassword(false);setPage('overview');
 try{await refresh(auth.access_token,u)}catch{setNotice('Signed in. Some workspace data could not load. Use Refresh to retry.')}
 })
 }
 function logout(){setAuthMode('login');setShowPassword(false);setChatError('');setLastTicket(null);setSelectedTicket(null);setThread([]);setComment('');setTicketFilter('all');setTicketSearch('');setSyncStatus('');setDraft(null);setToken('');setUser(null);setMessages([]);setTickets([]);setFaqs([]);setMetrics({});setReplies({});setQuestion('');setFaqQuestion('');setFaqAnswer('');setNotice('');setEmail('');setPassword('')}
 async function send(escalate=false,provided?:string){
 const submitted=(provided??question).trim();
 if(!submitted||busy)return;
 setChatError('');setLastTicket(null);setQuestion(submitted);
 await run(async()=>{
 try{
 if(escalate){const result=await api<{id:number}>('/tickets',token,'POST',{question:submitted});setQuestion('');setLastTicket(result.id);await refresh();setNotice('Support ticket created #'+result.id);return}
 setDraft({question:submitted,answer:''});
 await streamChat(submitted,token,event=>{
 if(event.type==='delta')setDraft(d=>d?{...d,answer:d.answer+(event.text||'')}:d);
 if(event.type==='reset')setDraft(d=>d?{...d,answer:''}:d);
 if(event.type==='done'){setQuestion('');setLastTicket(event.ticket_id??null);setNotice(event.ticket_id?'Support ticket created #'+event.ticket_id:'Response received · '+event.mode)}
 });
 await refresh();
 }catch(err){setChatError((err instanceof Error?err.message:'Request failed')+' Check your history before sending again.');}
 finally{setDraft(null)}
 })
 }
 const counts=user?.admin?metrics:{conversations:messages.length,open_tickets:tickets.filter(t=>t.status!=='resolved').length,resolved_tickets:tickets.filter(t=>t.status==='resolved').length};
 const nav: {id:Page;label:string}[]=[{id:'overview',label:'Overview'},{id:'chat',label:'Conversations'},{id:'tickets',label:'Support tickets'},{id:'knowledge',label:'Knowledge base'}];
 return <><header><a className="brand" href="/">SupportFlow <b>AI</b></a><span className="tag">Development preview</span>{install&&<button className="secondary" onClick={()=>{install.prompt().catch(console.warn);setInstall(null)}}>Install app</button>}{user&&<button disabled={busy} className="secondary" onClick={logout}>Sign out</button>}</header><div role="status" className="notice">{user?notice:""}</div>
 {!user?<main className="landing auth-landing"><section className="hero"><h1>We're here<br/>to help.</h1><p>Your questions. Our support.</p><small>Demo workspace · Please use non-sensitive information.</small></section><section className="panel login"><h2>{authMode==='login'?'Welcome back':'Create your account'}</h2><p>{authMode==='login'?'Sign in with your email and password.':'Get started with your email and a secure password.'}</p><form onSubmit={e=>{e.preventDefault();void signIn(e.currentTarget)}}><label>Email<input name="email" required type="text" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={254} autoComplete="email" placeholder="Gmail username or full email" value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label><small className="email-hint">{email.trim()&&!email.includes("@")?email.trim().toLowerCase()+"@gmail.com":"Gmail usernames automatically get @gmail.com. Other emails: enter the full address."}</small><label>Password<input name="password" required type={showPassword?'text':'password'} minLength={authMode==='register'?8:1} maxLength={128} autoComplete={authMode==='register'?'new-password':'current-password'} placeholder={authMode==='register'?'At least 8 characters':'Enter your password'} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><button className="password-toggle secondary" type="button" onClick={()=>setShowPassword(v=>!v)}>{showPassword?'Hide password':'Show password'}</button>{notice&&<p className="auth-error" role="alert">{notice}</p>}{busy&&<p className="auth-progress" role="status">Connecting to the server… Free hosting may need a minute to wake up.</p>}<button type="submit" className="auth-submit" disabled={busy}>{busy?'Please wait…':authMode==='login'?'Sign in':'Create account'}</button></form><div className="auth-switch">{authMode==='login'?'New to SupportFlow?':'Already have an account?'} <button type="button" className="secondary" disabled={busy} onClick={()=>{setAuthMode(authMode==='login'?'register':'login');setNotice('');setPassword('');setShowPassword(false)}}>{authMode==='login'?'Create new account':'Back to sign in'}</button></div></section></main>:
 <div className="shell"><aside><span className="eyebrow">{user.admin?'ADMINISTRATOR':'CUSTOMER'}</span><h3>{user.business_name}</h3><p className="identity">{user.email}</p><nav>{nav.map(n=><button key={n.id} className={page===n.id?'active':''} aria-current={page===n.id?'page':undefined} onClick={()=>setPage(n.id)}>{n.label}</button>)}</nav><a href="/docs">API documentation ↗</a></aside><main className="workspace"><div className="heading"><div><span className="eyebrow">SUPPORT WORKSPACE</span>{syncStatus&&<small className="sync-status" role="status">{syncStatus}</small>}<h1>{nav.find(n=>n.id===page)?.label}</h1></div><button disabled={busy} className="secondary" onClick={()=>void run(()=>refresh())}>Refresh</button></div>
 {page==='overview'&&<><section className="dashboard-welcome"><div><span className="eyebrow">{user.admin?'SUPPORT MANAGEMENT':'YOUR SUPPORT CENTER'}</span><h2>{user.admin?'Manage your customer support':'How can we help you today?'}</h2><p>{user.admin?'Review your queue, resolve requests and maintain your knowledge base.':'Find answers, start a conversation or track your support requests.'}</p></div><button onClick={()=>setPage(user.admin?'tickets':'chat')}>{user.admin?'Open support inbox':'Start a conversation'}</button></section><div className="metrics">{Object.entries(counts).map(([k,v])=><div className="panel metric" key={k}><span>{k.replaceAll('_',' ')}</span><strong>{v}</strong></div>)}</div><div className="dashboard-grid"><section className="panel"><h2>Quick actions</h2><div className="dashboard-actions"><button className="secondary" onClick={()=>setPage('chat')}><strong>Chat with support</strong><small>Ask a question and get help</small></button><button className="secondary" onClick={()=>setPage('tickets')}><strong>{user.admin?'Support inbox':'My support tickets'}</strong><small>Track requests and replies</small></button><button className="secondary" onClick={()=>setPage('knowledge')}><strong>Knowledge base</strong><small>{user.admin?'Manage support articles':'Browse helpful answers'}</small></button></div></section><section className="panel"><h2>Ticket resolution</h2>{(()=>{const open=counts.open_tickets||0,resolved=counts.resolved_tickets||0,total=open+resolved;return <><strong className="resolution-number">{total?Math.round(resolved/total*100):0}%</strong><div className="bar" role="img" aria-label={resolved+' resolved and '+open+' open tickets'}><div style={{width:(total?resolved/total*100:0)+'%'}}/></div><p>{total?resolved+' resolved · '+open+' active':'No support requests yet'}</p></>})()}</section></div><section className="panel recent-tickets"><div className="section-heading"><h2>Recent support requests</h2><button className="secondary" onClick={()=>setPage('tickets')}>View all tickets</button></div>{!tickets.length?<p>No support tickets yet. Start a conversation whenever you need help.</p>:tickets.slice(0,5).map(t=><button key={t.id} className="recent-ticket" onClick={()=>void run(async()=>{setThread(await api<ThreadEntry[]>('/tickets/'+t.id+'/thread',token));setSelectedTicket(t.id);setTicketFilter('all');setTicketSearch('');setComment('');setPage('tickets')})}><span><strong>#{t.id} · {t.subject}</strong><small>{t.priority} priority</small></span><span className={'pill '+t.status}>{t.status.replaceAll('_',' ')}</span></button>)}</section></>}
 {page==='chat'&&<section className="panel messenger">
 <div className="messenger-header"><div className="avatar" aria-hidden="true">SF</div><div><h2>{user.business_name} support</h2><small>Knowledge-based assistant · Human support available</small></div><button className="secondary" onClick={()=>setPage('tickets')}>{user.admin?'Support inbox':'My tickets'}</button></div>
 <div className="chat-log" ref={chatLog} role="log" aria-label="Conversation history">
 <div className="chat-day">Support conversation</div>
 <div className="chat-row"><div className="avatar" aria-hidden="true">SF</div><div className="bubble answer">Hi! Welcome to {user.business_name}. Ask a question or contact our support team.<small>Support assistant</small></div></div>
 {!messages.length&&!draft&&<div className="quick-questions"><small>Suggested questions</small>{faqs.slice(0,4).map(f=><button className="secondary" disabled={busy} key={f.id} onClick={()=>void send(false,f.question)}>{f.question}</button>)}{!faqs.length&&<p>No articles yet. You can still create a support request.</p>}</div>}
 {[...messages].reverse().map(m=><article key={m.id}><div className="bubble question">{m.question}</div><div className="chat-row"><div className="avatar" aria-hidden="true">SF</div><div className="bubble answer">{m.answer}<small>{m.mode==='ai'?'AI-generated answer':m.mode==='unresolved'?'Escalated to support':m.mode==='faq_fallback'?'Knowledge base · AI unavailable':'Knowledge base answer'}</small></div></div></article>)}
 {draft&&<article><div className="bubble question">{draft.question}</div><div className="chat-row"><div className="avatar" aria-hidden="true">SF</div><div className="bubble answer" aria-live="polite">{draft.answer||<span className="typing">Preparing response…</span>}</div></div></article>}
 {lastTicket!==null&&<div className="ticket-callout"><strong>Support ticket #{lastTicket} created</strong><p>Track your request and reply to the support team in your tickets.</p><button className="secondary" onClick={()=>setPage('tickets')}>View support ticket</button></div>}
 {chatError&&<p role="alert" className="chat-error">{chatError}</p>}
 </div>
 <form className="composer" onSubmit={e=>{e.preventDefault();void send()}}><label>Ask support<textarea required disabled={busy} maxLength={2000} value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}} placeholder="Type your message…"/></label><div className="composer-actions"><button className="secondary" type="button" disabled={busy||!question.trim()} onClick={()=>void send(true)}>Contact agent</button><small>{question.length}/2000</small><button disabled={busy||!question.trim()}>{busy?'Working…':'Send message'}</button></div><small>Enter to send · Shift + Enter for a new line. Do not share sensitive information.</small></form></section>}
 {page==='tickets'&&<section className="panel"><h2>Ticket queue</h2><label>Search tickets<input value={ticketSearch} onChange={e=>setTicketSearch(e.target.value)}/></label><label>Status filter<select value={ticketFilter} onChange={e=>setTicketFilter(e.target.value)}>{['all','open','in_progress','resolved'].map(s=><option key={s}>{s}</option>)}</select></label>{!tickets.length&&<p>No tickets yet.</p>}{tickets.filter(t=>(ticketFilter==='all'||t.status===ticketFilter)&&t.subject.toLowerCase().includes(ticketSearch.toLowerCase())).map(t=><article className="entry" key={t.id}><span className={'pill '+t.status}>{t.status}</span> <small>Priority: {t.priority}</small><h3>#{t.id} · {t.subject}</h3><p>{t.reply||'Awaiting agent response'}</p>{user.admin&&<><label>Priority<select value={t.priority} disabled={busy} onChange={e=>{const priority=e.target.value;void run(async()=>{await api('/tickets/'+t.id+'/priority',token,'PATCH',{priority});await refresh()})}}>{['low','normal','high','urgent'].map(p=><option key={p}>{p}</option>)}</select></label><label>Agent reply<textarea maxLength={4000} value={replies[t.id]??t.reply} onChange={e=>setReplies(r=>({...r,[t.id]:e.target.value}))}/></label>{t.status==='open'&&<button disabled={busy} onClick={()=>void run(async()=>{await api('/tickets/'+t.id,token,'PATCH',{status:'in_progress',reply:replies[t.id]??t.reply});await refresh()})}>Start working</button>}<button disabled={busy} onClick={()=>void run(async()=>{await api('/tickets/'+t.id,token,'PATCH',{status:t.status==='resolved'?'open':'resolved',reply:replies[t.id]??t.reply});await refresh()})}>{t.status==='resolved'?'Reopen ticket':'Resolve ticket'}</button></>}<button className="secondary" disabled={busy} onClick={()=>void run(async()=>{setThread(await api<ThreadEntry[]>('/tickets/'+t.id+'/thread',token));setSelectedTicket(t.id);setComment('')})}>View conversation</button>{selectedTicket===t.id&&<div className="entry"><h3>Ticket conversation</h3>{thread.map(m=><div key={m.id}><small>{m.author} · {new Date(m.created_at).toLocaleString()}</small><p>{m.body}</p></div>)}<label>Message<textarea maxLength={4000} value={comment} onChange={e=>setComment(e.target.value)}/></label><button disabled={busy||!comment.trim()} onClick={()=>void run(async()=>{await api('/tickets/'+t.id+'/thread',token,'POST',{body:comment});setComment('');setThread(await api<ThreadEntry[]>('/tickets/'+t.id+'/thread',token));await refresh()})}>Send reply</button></div>}</article>)}</section>}
 {page==='knowledge'&&<section className="panel"><h2>Frequently asked questions</h2>{user.admin&&<div className="entry"><h3>Website widget</h3><p>Copy this snippet into your website. Only published FAQs are accessible.</p><textarea readOnly aria-label="Widget installation snippet" value={'<script src="'+location.origin+'/static/widget.js" data-workspace="'+user.workspace+'" defer></script>'}/><a href={'/widget/'+user.workspace} target="_blank" rel="noreferrer">Preview widget ↗</a></div>}{user.admin&&<form onSubmit={e=>{e.preventDefault();void run(async()=>{await api('/faqs',token,'POST',{question:faqQuestion,answer:faqAnswer,is_public:faqPublic});setFaqQuestion('');setFaqAnswer('');setFaqPublic(false);await refresh()})}}><label>Question<input required minLength={3} maxLength={500} value={faqQuestion} onChange={e=>setFaqQuestion(e.target.value)}/></label><label>Answer<textarea required maxLength={4000} value={faqAnswer} onChange={e=>setFaqAnswer(e.target.value)}/></label><label><input type="checkbox" style={{width:'auto',display:'inline',marginRight:8}} checked={faqPublic} onChange={e=>setFaqPublic(e.target.checked)}/>Publish to website chatbot</label><button disabled={busy}>Add FAQ</button></form>}{faqs.map(f=><article className="entry" key={f.id}><h3>{f.question}</h3><p>{f.answer}</p>{user.admin&&<><small>{f.is_public?'Public website FAQ':'Workspace only'}</small><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/faqs/'+f.id+'/visibility',token,'PATCH',{is_public:!f.is_public});await refresh()})}>{f.is_public?'Make private':'Publish'}</button></>}</article>)}</section>}
 </main></div>}<footer>SupportFlow AI · <a href="/docs">API documentation</a></footer></>
}
createRoot(document.getElementById('root')!).render(<App/>);
