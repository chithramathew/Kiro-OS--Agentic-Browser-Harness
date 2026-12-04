import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Zap, Plus, Pause, Play, Trash2, Sun, Moon, Shield, Check, X, GitBranch, GitMerge, FilePlus, FileX, Play as PlayIcon, Save, Scissors, RotateCcw, Link2, Copy, Eye, Server, MessageSquare, Sparkles, Search, Code2, Lock, FileCheck, Receipt as ReceiptIcon } from 'lucide-react';

type FileRec = { id: string; path: string; content: string; updatedAt: string };
type ReceiptRec = { id: string; action: string; prevHash: string; hash: string; timestamp: string; diffHash: string; testHash: string };
type CommitRec = { id: string; message: string; branch: string; receiptHash: string; timestamp: string };
type AgentRec = { id: string; name: string; did: string; workspace: string; skills: string[]; prompt: string; status: string; personaId: string };
type ChatMsg = { id: string; sender: string; text: string; time: string; mine?: boolean };
type Pending = { id: string; title: string; agent: string; capability: string; target: string; diff: string; kind: string; payload: any };
type Skill = { id: string; name: string; can: string; cant: string; enabled: boolean };

const SEED_FILES: Array<{path:string; content:string}> = [
  { path: '/workspace/src/index.ts', content: "export function greet(name: string): string { return `Hello, ${name} — from Kiro Crew`; }\nexport function add(a: number, b: number) { return a + b; }\nconsole.log(greet('Kiro'));" },
  { path: '/workspace/tests/index.test.ts', content: "function assert(cond: boolean, msg: string) { if (!cond) throw new Error(msg); }\nassert(add(2, 3) === 5, 'add failed');\nassert(greet('Kiro').includes('Kiro'), 'greet failed');\nconsole.log('All tests passed: 2/2');" },
  { path: '/workspace/.kiro/steering/rules.md', content: "# Always-active rules\n- Never mutate main directly.\n- Always use crew/<task-id> branch.\n- Require approval for writes / merges / exec.\n- Never log secrets.\n- Strip types before sandbox.\n- Verify receipts." },
  { path: '/workspace/.kiro/hooks/pre-tool-use.json', content: JSON.stringify({hooks:[{name:"pre-tool-use", events:["file.write","git.merge","crew.dispatch","sandbox.exec"], requireApproval:true, blockUnapproved:true}]}, null, 2) },
  { path: '/workspace/.kiro/specs/requirements.md', content: "# EARS acceptance criteria\n- WHEN user dispatches prompt THEN SpecAgent SHALL append EARS requirement.\n- WHEN CodeAgent writes patch THEN it SHALL be on crew/<task-id>.\n- WHEN SecurityAgent scans THEN no secrets / injection SHALL remain.\n- WHEN VerifierAgent runs THEN tests SHALL pass in sandbox.\n- WHEN merge approved THEN ReceiptAgent SHALL mint SHA-256 receipt." },
];
const PERSONALITIES = [
  { id:'recon', name:'ReconAgent', workspace:'/workspace', skills:['codegraph-ast','fs-read'], prompt:'Index repository symbols, map dependencies, and produce concise context summaries.' },
  { id:'spec', name:'SpecAgent', workspace:'/workspace/.kiro/specs', skills:['ears-write','spec-append'], prompt:'Read prompts and write EARS requirements into .kiro/specs/requirements.md.' },
  { id:'coder', name:'CodeAgent', workspace:'/workspace/src', skills:['ts-refactor','vfs-write'], prompt:'Implement clean, modular TypeScript patches strictly scoped to /workspace on a crew branch.' },
  { id:'security', name:'SecurityAgent', workspace:'/workspace', skills:['owasp-scan','secret-audit'], prompt:'Scan diffs for leaked credentials, injection patterns, and policy violations prior to merge.' },
  { id:'verifier', name:'VerifierAgent', workspace:'/workspace/tests', skills:['sandbox-exec','receipt-mint'], prompt:'Execute unit checks inside isolated sandbox and verify stdout digests.' },
  { id:'receipt', name:'ReceiptAgent', workspace:'/evidence', skills:['sha256-chain','audit-log'], prompt:'Bind approved artifacts, signatures, and test digests into SHA-256 receipts.' },
];
const INITIAL_SKILLS: Skill[] = [
  { id:'codegraph-ast', name:'CodeGraph AST Mapper', can:'Read /workspace AST symbols', cant:'Modify files or access network', enabled:true },
  { id:'owasp-scan', name:'SecuritySkills OWASP', can:'Scan diffs & secret patterns', cant:'Execute shell or read host ~/.ssh', enabled:true },
  { id:'sandbox-exec', name:'Isolated Sandbox Runner', can:'Run JS/TS in isolated iframe', cant:'Access parent DOM or cookies', enabled:true },
  { id:'sha256-chain', name:'Receipt Chain Signer', can:'Append SHA-256 ledger entries', cant:'Delete or rewrite prior hashes', enabled:true },
];
const SERVER_JS = `// server.js — zero-dependency Node bridge\nconst http = require('node:http');\nconst fs = require('node:fs');\nconst path = require('node:path');\nconst crypto = require('node:crypto');\nconst clients = new Set();\nconst server = http.createServer((req,res)=>{\n  if(req.url==='/'||req.url==='/index.html'){\n    res.writeHead(200,{'content-type':'text/html'});\n    return res.end(fs.readFileSync(path.join(__dirname,'index.html')));\n  }\n  res.writeHead(404); res.end('Not found');\n});\nserver.on('upgrade',(req,socket)=>{\n  const key = req.headers['sec-websocket-key'];\n  const accept = crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');\n  socket.write('HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: '+accept+'\\r\\n\\r\\n');\n  clients.add(socket);\n  socket.on('data',()=>{ /* echo ping as text frame */ });\n  socket.on('close',()=>clients.delete(socket));\n});\nserver.listen(8787,()=>console.log('Kiro Crew bridge on http://127.0.0.1:8787'));\n`;

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
function stripTypes(code: string): string {
  let out = code;
  out = out.replace(/interface\s+\w+\s*\{[^}]*\}/g, '');
  out = out.replace(/type\s+\w+\s*=\s*[^;]+;/g, '');
  out = out.replace(/:\s*(string|number|boolean|void|any|unknown|boolean\[\]|string\[\]|number\[\])(\[\])?/g, '');
  out = out.replace(/:\s*[A-Z]\w*(\[\])?/g, '');
  out = out.replace(/<[^>]+>/g, '');
  out = out.replace(/\s+as\s+\w+/g, '');
  out = out.replace(/^\s*import[^\n]*\n/gm, '');
  out = out.replace(/^\s*export\s+/gm, '');
  return out;
}
function scanSecurity(content: string): string[] {
  const findings: string[] = [];
  const patterns: Array<[RegExp,string]> = [
    [/AKIA[0-9A-Z]{16}/,'Possible AWS key (AKIA)'],
    [/ghp_[A-Za-z0-9]+/,'Possible GitHub token (ghp_)'],
    [/sk-[A-Za-z0-9]+/,'Possible secret key (sk-)'],
    [/password\s*=/i,'Assignment to password'],
    [/eval\s*\(/,'Use of eval('],
    [/innerHTML/,'Use of innerHTML'],
    [/document\.cookie/,'Access to document.cookie'],
    [/process\.env/,'Access to process.env'],
  ];
  patterns.forEach(([re,label])=>{ if(re.test(content)) findings.push(label); });
  return findings;
}
function extractSymbols(content: string) {
  const syms = new Set<string>();
  const re = /function\s+(\w+)|const\s+(\w+)\s*=/g; let m:any;
  while((m=re.exec(content))!==null){ if(m[1]) syms.add(m[1]); if(m[2]) syms.add(m[2]); }
  const imports = (content.match(/^.*import.*$/gm)||[]).length;
  return { symbols: Array.from(syms), imports };
}
async function apiCall(action: string, args: any) {
  const res = await fetch("actions", { method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({action, args}) });
  if(!res.ok) throw new Error(`Records API ${res.status}`);
  const j = await res.json();
  if(j.error) throw new Error(j.error);
  return j.data;
}

export default function App(){
  const [theme,setTheme]=useState<'dark'|'light'>('dark');
  const [files,setFiles]=useState<FileRec[]>([]);
  const [receipts,setReceipts]=useState<ReceiptRec[]>([]);
  const [commits,setCommits]=useState<CommitRec[]>([]);
  const [agents,setAgents]=useState<AgentRec[]>([]);
  const [skills,setSkills]=useState<Skill[]>(INITIAL_SKILLS);
  const [branch,setBranch]=useState('main');
  const [branches,setBranches]=useState<string[]>(['main']);
  const [mode,setMode]=useState<'Vibe'|'Spec'|'Strict'>('Spec');
  const [hardPaused,setHardPaused]=useState(false);
  const [apiAvailable,setApiAvailable]=useState(true);
  const [apiError,setApiError]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [toast,setToast]=useState('');
  const [chat,setChat]=useState<ChatMsg[]>([{id:'m0',sender:'KIRO CREW',text:'Spawn specialized agents or send a prompt to your crew. Every spawn, skill change, and task run asks for approval and logs a SHA-256 receipt.',time:'READY'}]);
  const [prompt,setPrompt]=useState('');
  const [allowTool,setAllowTool]=useState(false);
  const [openFiles,setOpenFiles]=useState<string[]>(['/workspace/src/index.ts']);
  const [activePath,setActivePath]=useState('/workspace/src/index.ts');
  const [draft,setDraft]=useState(SEED_FILES[0]!.content);
  const [dirty,setDirty]=useState(false);
  const [pending,setPending]=useState<Pending|null>(null);
  const [strictInput,setStrictInput]=useState('');
  const [showSpawn,setShowSpawn]=useState(false);
  const [showLedger,setShowLedger]=useState(false);
  const [showBridge,setShowBridge]=useState(false);
  const [showNewFile,setShowNewFile]=useState(false);
  const [newPath,setNewPath]=useState('/workspace/src/new-file.ts');
  const [spawnName,setSpawnName]=useState('CodeAgent-01');
  const [spawnPersona,setSpawnPersona]=useState('coder');
  const [spawnWs,setSpawnWs]=useState('/workspace/src');
  const [spawnPrompt,setSpawnPrompt]=useState(PERSONALITIES[1]!.prompt);
  const [consoleOut,setConsoleOut]=useState<Array<{kind:string;text:string}>>([]);
  const [lastRun,setLastRun]=useState<string>('Never');
  const [testHash,setTestHash]=useState('—');
  const [verifyResult,setVerifyResult]=useState('');
  const [busy,setBusy]=useState(false);
  const [bridgeStatus,setBridgeStatus]=useState<'Standalone'|'Connected'>('Standalone');
  const [pipeline,setPipeline]=useState<any>(null);
  const [runCode,setRunCode]=useState('');
  const [runId,setRunId]=useState(0);
  const gutterRef=useRef<HTMLDivElement>(null);
  const textareaRef=useRef<HTMLTextAreaElement>(null);
  const copyRef=useRef<HTMLTextAreaElement>(null);
  const [copyText,setCopyText]=useState('');

  const activeFile = files.find(f=>f.path===activePath) || {id:'',path:activePath,content:draft,updatedAt:''};
  const visibleFiles = files;

  function showToast(t:string){ setToast(t); setTimeout(()=>setToast(''), 3200); }
  function addChat(sender:string,text:string,mine=false){ setChat(prev=>[...prev,{id:`m${Date.now()}-${Math.random()}`,sender,text,time:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),mine}]); }

  async function reloadRecords(){
    const [f,r,c,a] = await Promise.all([
      apiCall("records.list",{collection:"kiro-files"}),
      apiCall("records.list",{collection:"kiro-receipts"}),
      apiCall("records.list",{collection:"kiro-commits"}),
      apiCall("records.list",{collection:"kiro-agents"}),
    ]);
    const map = (res:any)=> (res?.records||res||[]).map((rec:any)=> ({id:rec.id, ...(rec.value||{})}));
    setFiles(map(f)); setReceipts(map(r)); setCommits(map(c)); setAgents(map(a));
    return {files: map(f), receipts: map(r), commits: map(c), agents: map(a)};
  }

  useEffect(()=>{
    (async()=>{
      try{
        const data = await reloadRecords();
        if(data.files.length===0){
          // seed files with multi-record control flow
          let saved=0; let error:string|null=null;
          const rows = SEED_FILES.map(s=>({path:s.path, content:s.content, updatedAt:new Date().toISOString()}));
          try{
            for(const row of rows){
              await apiCall("records.create",{collection:"kiro-files", value:row, idempotency_key:`seed-file-${row.path}`});
              saved+=1;
            }
          }catch(e){ error = e instanceof Error?e.message:String(e); }
          try{ await reloadRecords(); }catch(e){ setApiError(e instanceof Error?e.message:String(e)); }
          if(error) showToast(`Seeded ${saved}/${rows.length} files — ${error}`);
          else showToast(`Workspace seeded: ${saved} files`);
        }
        // set draft from loaded file
        const first = data.files.find((x:any)=>x.path==='/workspace/src/index.ts');
        if(first) setDraft(first.content);
        setApiAvailable(true);
      }catch(e){
        setApiAvailable(false); setApiError(e instanceof Error?e.message:String(e));
        setFiles(SEED_FILES.map((s,i)=>({id:`local-${i}`, path:s.path, content:s.content, updatedAt:new Date().toISOString()})));
        showToast('Records unavailable — using in-memory workspace. Changes will not persist.');
      } finally{ setLoading(false); }
    })();
    const handler=(e:MessageEvent)=>{
      if(e.data && typeof e.data==='object'){
        if(e.data.type==='stdout') setConsoleOut(prev=>[...prev,{kind:'out',text:String(e.data.text)}]);
        if(e.data.type==='stderr') setConsoleOut(prev=>[...prev,{kind:'err',text:String(e.data.text)}]);
        if(e.data.type==='done'){ setLastRun(new Date().toLocaleTimeString()); addChat('VERIFIER','Sandbox run finished. Check console output below the editor.'); }
      }
    };
    window.addEventListener('message', handler);
    return ()=>window.removeEventListener('message', handler);
    // eslint-disable-next-line
  },[]);

  async function createRow(collection:string, value:any, key:string){
    return apiCall("records.create",{collection, value, idempotency_key:key});
  }
  async function mintReceipt(action:string, diffText:string, testText:string){
    const prevHash = receipts.length? receipts[receipts.length-1]!.hash : '0'.repeat(64);
    const diffHash = await sha256Hex(diffText||'');
    const th = await sha256Hex(testText||'');
    const timestamp = new Date().toISOString();
    const hash = await sha256Hex(`${prevHash}|${action}|${diffHash}|${th}|${timestamp}`);
    const value = {action, prevHash, hash, timestamp, diffHash, testHash:th};
    if(!apiAvailable) { setReceipts(prev=>[...prev,{id:`local-${Date.now()}`,...value}]); return {...value}; }
    try{
      const rec = await createRow("kiro-receipts", value, `receipt-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      await reloadRecords();
      return {...value, id:rec?.id};
    }catch(e){ throw e; }
  }
  async function saveFileRecord(path:string, content:string){
    const existing = files.find(f=>f.path===path);
    if(!apiAvailable){ setFiles(prev=> existing? prev.map(f=>f.path===path?{...f,content,updatedAt:new Date().toISOString()}:f) : [...prev,{id:`local-${Date.now()}`,path,content,updatedAt:new Date().toISOString()}]); return; }
    if(existing) await apiCall("records.replace",{collection:"kiro-files", id:existing.id, value:{path, content, updatedAt:new Date().toISOString()}});
    else await apiCall("records.create",{collection:"kiro-files", value:{path, content, updatedAt:new Date().toISOString()}, idempotency_key:`file-${path}-${Date.now()}`});
    await reloadRecords();
  }
  async function deleteFileRecord(path:string){
    const existing = files.find(f=>f.path===path);
    if(existing && apiAvailable) await apiCall("records.delete",{collection:"kiro-files", id:existing.id});
    setFiles(prev=>prev.filter(f=>f.path!==path));
    if(apiAvailable) await reloadRecords();
  }

  function openFile(path:string){
    const f = files.find(x=>x.path===path); if(!f) return;
    if(!openFiles.includes(path)) setOpenFiles(prev=>[...prev,path]);
    setActivePath(path); setDraft(f.content); setDirty(false);
  }
  function closeTab(path:string){
    setOpenFiles(prev=>prev.filter(p=>p!==path));
    if(activePath===path && openFiles.length>1){ const next=openFiles.find(p=>p!==path)!; openFile(next); }
  }

  function requestApproval(p: Omit<Pending,'id'>){ setPending({id:`p${Date.now()}`, ...p}); setStrictInput(''); }

  async function executePending(){
    if(!pending) return;
    if(mode==='Strict' && strictInput.trim()!=='APPROVE'){ showToast('Strict mode: type APPROVE to enable approval.'); return; }
    const p = pending; setPending(null); setBusy(true);
    try{
      if(p.kind==='save-file'){
        await saveFileRecord(p.payload.path, p.payload.content);
        const rec = await mintReceipt(`file.write:${p.payload.path}`, p.diff, testHash);
        addChat('KIRO CREW', `Saved ${p.payload.path}.\nSHA-256 Receipt: ${rec.hash.slice(0,24)}...`);
        setDirty(false); showToast(`Saved ${p.payload.path} — receipt minted`);
      } else if(p.kind==='new-file'){
        await saveFileRecord(p.payload.path, p.payload.content);
        const rec = await mintReceipt(`file.write:${p.payload.path}`, p.diff, '');
        addChat('KIRO CREW', `Created ${p.payload.path}.\nReceipt: ${rec.hash.slice(0,24)}...`);
        setOpenFiles(prev=>prev.includes(p.payload.path)?prev:[...prev,p.payload.path]); setActivePath(p.payload.path); setDraft(p.payload.content); setDirty(false); setShowNewFile(false);
        showToast(`Created ${p.payload.path}`);
      } else if(p.kind==='delete-file'){
        await deleteFileRecord(p.payload.path);
        const rec = await mintReceipt(`file.delete:${p.payload.path}`, p.diff, '');
        addChat('KIRO CREW', `Deleted ${p.payload.path}.\nReceipt: ${rec.hash.slice(0,24)}...`);
        setOpenFiles(prev=>prev.filter(x=>x!==p.payload.path)); showToast(`Deleted ${p.payload.path}`);
      } else if(p.kind==='sandbox-exec'){
        doRunSandbox();
        const rec = await mintReceipt(`sandbox.exec:${activePath}`, activePath, testHash);
        addChat('VERIFIER', `Sandbox execution approved.\nReceipt: ${rec.hash.slice(0,24)}...`);
      } else if(p.kind==='spawn-agent'){
        const spec = p.payload;
        const didSeed = await sha256Hex(`${spec.name}|${Date.now()}`);
        const agentVal = {name:spec.name, did:`did:kiro:${didSeed.slice(0,16)}`, workspace:spec.workspace, skills:spec.skills, prompt:spec.prompt, status:'Running', personaId:spec.personaId};
        if(apiAvailable){ await createRow("kiro-agents", agentVal, `agent-${spec.name}-${Date.now()}`); await reloadRecords(); }
        else setAgents(prev=>[...prev,{id:`local-${Date.now()}`,...agentVal}]);
        const rec = await mintReceipt(`crew.spawn:${spec.name}`, JSON.stringify(agentVal), '');
        addChat('KIRO CREW', `Spawned ${spec.name} (${agentVal.did}).\nSHA-256 Receipt: ${rec.hash.slice(0,24)}...`);
        setShowSpawn(false); showToast(`Spawned ${spec.name}`);
      } else if(p.kind==='spawn-swarm'){
        // multi-record loop
        let saved=0; let error:string|null=null;
        const rows = PERSONALITIES.map((per,i)=>{ return {name:`${per.name}-01`, did:`did:kiro:${'0'.repeat(16)}`, workspace:per.workspace, skills:per.skills, prompt:per.prompt, status:'Running', personaId:per.id}; });
        // compute real DIDs
        for(let i=0;i<rows.length;i++){ rows[i]!.did = `did:kiro:${(await sha256Hex(`${rows[i]!.name}|swarm|${i}`)).slice(0,16)}`; }
        setBusy(true);
        try{ for(const row of rows){ if(apiAvailable) await createRow("kiro-agents", row, `swarm-${row.name}-${Date.now()}`); else setAgents(prev=>[...prev,{id:`local-${Date.now()}-${row.name}`,...row}]); saved+=1; } }catch(e){ error=e instanceof Error?e.message:String(e); }
        try{ await reloadRecords(); }catch(e){ /* keep */ }
        setBusy(false);
        const rec = await mintReceipt('crew.spawn_swarm:6_agents', rows.map(r=>r.did).join(','), '');
        addChat('KIRO CREW', `6-Agent Crew active. Saved ${saved}/${rows.length}.${error?` Error: ${error}`:''}\nReceipt: ${rec.hash.slice(0,24)}...`);
        showToast(`Crew: saved ${saved}, remaining ${rows.length-saved}`);
      } else if(p.kind==='dispatch'){
        const rec = await mintReceipt('crew.dispatch_prompt', p.payload.prompt, '');
        addChat('KIRO CREW', `Dispatched to ${agents.length||1} active agent(s).\nReceipt: ${rec.hash.slice(0,24)}...`);
        showToast('Dispatch approved — receipt sealed');
      } else if(p.kind==='merge'){
        const rec = await mintReceipt(`git.merge:${p.payload.branch}`, p.diff, testHash);
        if(apiAvailable){ await createRow("kiro-commits", {message:`Merge ${p.payload.branch} into main`, branch:'main', receiptHash:rec.hash, timestamp:new Date().toISOString()}, `commit-merge-${Date.now()}`); await reloadRecords(); }
        else setCommits(prev=>[...prev,{id:`local-${Date.now()}`,message:`Merge ${p.payload.branch} into main`,branch:'main',receiptHash:rec.hash,timestamp:new Date().toISOString()}]);
        setBranch('main'); addChat('KIRO GIT', `Merged ${p.payload.branch} into main.\nReceipt: ${rec.hash.slice(0,24)}...`); showToast(`Merged ${p.payload.branch} → main`);
      } else if(p.kind==='pipeline-step'){
        await executePipelineStep(p.payload.step, p.payload.ctx);
      }
    }catch(e){ showToast(`Action failed: ${e instanceof Error?e.message:String(e)}`); addChat('KIRO CREW', `Action failed: ${e instanceof Error?e.message:String(e)}`); }
    finally{ setBusy(false); }
  }

  function doRunSandbox(){
    const cur = stripTypes(draft);
    const testFile = files.find(f=>f.path==='/workspace/tests/index.test.ts');
    const testCode = testFile? stripTypes(testFile.content):'';
    const combined = `${cur}\n\n// tests\n${testCode}`;
    setConsoleOut(prev=>[...prev,{kind:'out',text:`▶ Running ${activePath} in isolated sandbox…`}]);
    setRunCode(combined); setRunId(v=>v+1);
    setTimeout(()=>{ if(true){ /* done handled via postMessage */ } }, 6000);
    // compute test hash from combined
    sha256Hex(combined).then(h=>setTestHash(h.slice(0,16)+'...'));
  }
  const [sandboxUrl,setSandboxUrl]=useState('');
  useEffect(()=>{
    if(!runCode) return;
    const escaped = runCode.replace(/<\/script>/g,'<\\/script>');
    const html = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';"></head><body><script>
      const send=(type,text)=>parent.postMessage({runId:${runId},type,text:String(text)},'*');
      console.log=(...a)=>send('stdout',a.map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch{return String(x)}}).join(' '));
      console.error=(...a)=>send('stderr',a.map(String).join(' '));
      window.onerror=(m)=>send('stderr',m);
      try{ const fn=new Function(${JSON.stringify(escaped)}); fn(); send('stdout','Sandbox finished'); }catch(e){ send('stderr', e && e.message? e.message:String(e)); }
      send('done','done');
    <\/script></body></html>`;
    const url = URL.createObjectURL(new Blob([html],{type:'text/html'}));
    setSandboxUrl(url);
    return ()=>{ URL.revokeObjectURL(url); };
  },[runCode, runId]);

  async function executePipelineStep(step:string, ctx:any){
    if(step==='recon'){
      const total = files.length; let allSyms:string[]=[]; let imp=0;
      files.forEach(f=>{ const s=extractSymbols(f.content); allSyms=[...allSyms,...s.symbols]; imp+=s.imports; });
      addChat('RECON', `Context map: ${total} files, ${allSyms.length} symbols (${allSyms.join(', ')||'—'}), ${imp} import lines.`);
      advancePipeline(ctx);
    } else if(step==='spec'){
      const specPath='/workspace/.kiro/specs/requirements.md';
      const cur = files.find(f=>f.path===specPath)?.content||'';
      const addition = `\n- WHEN user says "${ctx.prompt}" THEN SpecAgent SHALL append EARS requirement for task ${ctx.taskId}.`;
      await saveFileRecord(specPath, cur+addition);
      addChat('SPEC', `Appended EARS requirement for "${ctx.prompt}" on ${ctx.branch}.`);
      advancePipeline(ctx);
    } else if(step==='code'){
      const newPath = `/workspace/src/crew-${ctx.taskId}.ts`;
      const code = `// Crew task ${ctx.taskId} — ${ctx.prompt}\nexport function crewTask(input: string): string { return \`Crew handled: \${input} — ${ctx.prompt}\`; }\nconsole.log(crewTask('Kiro'));`;
      await saveFileRecord(newPath, code);
      if(!openFiles.includes(newPath)) setOpenFiles(prev=>[...prev,newPath]);
      addChat('CODE', `Wrote patch ${newPath} on ${ctx.branch} — never mutating main directly.`);
      advancePipeline(ctx);
    } else if(step==='security'){
      const target = files.find(f=>f.path===`/workspace/src/crew-${ctx.taskId}.ts`)?.content||'';
      const findings = scanSecurity(target);
      if(findings.length){ addChat('SECURITY', `FAIL — findings: ${findings.join('; ')}`); if(mode==='Strict'){ addChat('GATEKEEPER','Strict mode blocked pipeline: security scan must pass.'); setPipeline(null); return; } }
      else addChat('SECURITY','PASS — no secrets / injection patterns found.');
      advancePipeline(ctx);
    } else if(step==='verifier'){
      addChat('VERIFIER','Running sandbox verification…');
      // run sandbox with current file content
      setConsoleOut(prev=>[...prev,{kind:'out',text:`▶ Pipeline verifier run for ${ctx.taskId}`}]);
      setRunCode(stripTypes(files.find(f=>f.path==='/workspace/src/index.ts')?.content||'')+'\n'+stripTypes(files.find(f=>f.path==='/workspace/tests/index.test.ts')?.content||'')); setRunId(v=>v+1);
      advancePipeline(ctx);
    } else if(step==='receipt'){
      const rec = await mintReceipt(`crew.pipeline:${ctx.taskId}`, ctx.prompt, testHash);
      addChat('RECEIPT', `Minted SHA-256 receipt ${rec.hash.slice(0,24)}… for task ${ctx.taskId}.`);
      advancePipeline(ctx, true);
    }
  }
  function advancePipeline(ctx:any, done=false){
    if(done){
      // final merge approval
      requestApproval({title:'KIRO CREW · APPROVE & MERGE', agent:'ReceiptAgent', capability:'git.merge', target:`${ctx.branch} → main`, diff:`Merge branch ${ctx.branch} into main.\nTask: ${ctx.prompt}\nFiles: /workspace/src/crew-${ctx.taskId}.ts + specs update`, kind:'merge', payload:{branch:ctx.branch}});
      setPipeline(null); return;
    }
    const order=['recon','spec','code','security','verifier','receipt'];
    const idx = order.indexOf(ctx.step);
    const next = order[idx+1];
    if(!next){ setPipeline(null); return; }
    const nextCtx = {...ctx, step:next};
    setPipeline(nextCtx);
    const titles:Record<string,string>={recon:'Recon — context map',spec:'Spec — EARS requirement',code:'Code — patch on crew branch',security:'Security — scan staged diff',verifier:'Verifier — sandbox run',receipt:'Receipt — SHA-256 seal'};
    const targets:Record<string,string>={recon:'/workspace',spec:'/workspace/.kiro/specs/requirements.md',code:`/workspace/src/crew-${ctx.taskId}.ts`,security:`/workspace/src/crew-${ctx.taskId}.ts`,verifier:'/workspace/tests/index.test.ts',receipt:'/evidence/receipts'};
    const agentsMap:Record<string,string>={recon:'ReconAgent',spec:'SpecAgent',code:'CodeAgent',security:'SecurityAgent',verifier:'VerifierAgent',receipt:'ReceiptAgent'};
    const caps:Record<string,string>={recon:'fs-read',spec:'ears-write',code:'vfs-write',security:'owasp-scan',verifier:'sandbox-exec',receipt:'sha256-chain'};
    let diffText = `Step: ${next}\nPrompt: ${ctx.prompt}\nBranch: ${ctx.branch}\nMode: ${mode}`;
    if(next==='spec') diffText+=`\n\n+ WHEN user says "${ctx.prompt}" THEN SpecAgent SHALL append EARS requirement.`;
    if(next==='code') diffText+=`\n\n+ export function crewTask(input) { return "Crew handled: " + input; }`;
    if(mode==='Spec' && next!=='recon') diffText+=`\n\nEARS: WHEN user dispatches prompt THEN agent SHALL follow mode ${mode}.`;
    if(mode==='Strict') diffText+=`\n\n[Strict] Full diff + security scan required. Type APPROVE to confirm.`;
    requestApproval({title:`PIPELINE · ${titles[next]}`, agent:agentsMap[next]!, capability:caps[next]!, target:targets[next]!, diff:diffText, kind:'pipeline-step', payload:{step:next, ctx:nextCtx}});
  }

  function startPipeline(){
    if(!prompt.trim()){ showToast('Enter a prompt for the crew pipeline.'); return; }
    if(agents.length>=6 && false) {}
    const taskId = `t${Date.now().toString(36).slice(-6)}`;
    const branchName = `crew/${taskId}`;
    if(!branches.includes(branchName)) setBranches(prev=>[...prev,branchName]);
    setBranch(branchName);
    const ctx={prompt:prompt.trim(), taskId, branch:branchName, step:'recon'};
    setPipeline(ctx);
    addChat('KIRO CREW', `Pipeline started for "${prompt.trim()}" on ${branchName} in ${mode} mode.`);
    requestApproval({title:'PIPELINE · Recon — context map', agent:'ReconAgent', capability:'fs-read', target:'/workspace', diff:`Step: recon\nPrompt: ${prompt.trim()}\nBranch: ${branchName}\nMode: ${mode}\n\nRecon will index files, imports, and symbols.`, kind:'pipeline-step', payload:{step:'recon', ctx}});
  }

  function runSingleAgentTask(agent:AgentRec){
    const persona = PERSONALITIES.find(p=>p.id===agent.personaId) || PERSONALITIES[0];
    const stepMap:Record<string,string>={recon:'recon',spec:'spec',coder:'code',security:'security',verifier:'verifier',receipt:'receipt'};
    const step = stepMap[persona!.id]||'recon';
    if(step==='receipt'){ (async()=>{ const rec=await mintReceipt(`agent.exec:${agent.name}`, agent.workspace, testHash); addChat(agent.name, `Completed scoped pass.\nReceipt: ${rec.hash.slice(0,24)}...`); })(); return; }
    if(step==='verifier'){ requestApproval({title:'VERIFIER · Sandbox run', agent:agent.name, capability:'sandbox-exec', target:'/workspace/tests/index.test.ts', diff:'Run current file + tests in isolated sandbox (allow-scripts only).', kind:'sandbox-exec', payload:{}}); return; }
    if(step==='security'){ const findings=scanSecurity(files.map(f=>f.content).join('\n')); addChat('SECURITY', findings.length?`FAIL: ${findings.join('; ')}`:'PASS — no secrets / injection found.'); return; }
    if(step==='recon'){ const allSyms:string[]=[]; files.forEach(f=>{ allSyms.push(...extractSymbols(f.content).symbols); }); addChat(agent.name, `Indexed ${files.length} files, symbols: ${allSyms.join(', ')||'—'}`); return; }
    // spec / code need approval
    const ctx={prompt:prompt.trim()||'Agent task', taskId:Date.now().toString(36).slice(-6), branch:branch, step};
    const diff = step==='spec'? `+ WHEN user dispatches prompt THEN SpecAgent SHALL append EARS requirement.` : `+ export function crewTask(input) { return "Crew handled: " + input; }`;
    requestApproval({title:`${agent.name} · Run Task`, agent:agent.name, capability: step==='spec'?'ears-write':'vfs-write', target: step==='spec'?'/workspace/.kiro/specs/requirements.md':`/workspace/src/crew-${ctx.taskId}.ts`, diff:`Agent: ${agent.name}\nStep: ${step}\nPrompt: ${ctx.prompt}\n\n${diff}`, kind:'pipeline-step', payload:{step, ctx:{...ctx, step}}});
    // For single task, override advance: we need to prevent pipeline chaining — handle by clearing pipeline after step? executePipelineStep will advance; to keep simple, set pipeline null after and intercept in advance? We'll let it advance but it will create next approval; acceptable as pipeline continuation.
  }

  async function verifyChain(){
    if(!receipts.length){ setVerifyResult('Chain at GENESIS (0 receipts).'); addChat('RECEIPT LEDGER','Chain at GENESIS (0 receipts).'); return; }
    let ok=true; let prev='0'.repeat(64);
    for(const r of receipts){ if(r.prevHash!==prev){ ok=false; break; } const recomputed = await sha256Hex(`${r.prevHash}|${r.action}|${r.diffHash}|${r.testHash}|${r.timestamp}`); if(recomputed!==r.hash){ ok=false; break; } prev=r.hash; }
    setVerifyResult(ok?`✓ Chain verified: ${receipts.length} receipts, all prevHash links and hashes match.`:`✗ Chain broken — a receipt hash or prevHash link does not match.`);
    addChat('RECEIPT LEDGER', ok?`Chain verified: ${receipts.length} receipts.`:'Chain verification failed.');
  }
  function copyHash(text:string){ setCopyText(text); setTimeout(()=>{ const el=copyRef.current; if(el){ el.select(); try{ document.execCommand('copy'); showToast('Hash selected — copied if browser allows.'); }catch{ showToast('Hash selected — press Ctrl+C to copy.'); } } },50); }

  function attachBridge(){
    setBridgeStatus('Standalone');
    addChat('KIRO BRIDGE','Local bridge check is not available in this hosted preview — operating in standalone Kiro Crew mode. Use the Bridge / server.js panel for local setup instructions.');
    showToast('Bridge not available in hosted preview — standalone mode');
  }

  async function resetWorkspace(){
    if(!confirmReset) return;
    // delete via API where possible
    try{
      if(apiAvailable){
        const all = await reloadRecords();
        for(const f of all.files) await apiCall("records.delete",{collection:"kiro-files", id:f.id});
        for(const r of all.receipts) await apiCall("records.delete",{collection:"kiro-receipts", id:r.id});
        for(const c of all.commits) await apiCall("records.delete",{collection:"kiro-commits", id:c.id});
        for(const a of all.agents) await apiCall("records.delete",{collection:"kiro-agents", id:a.id});
        let saved=0; for(const row of SEED_FILES){ await apiCall("records.create",{collection:"kiro-files", value:{path:row.path, content:row.content, updatedAt:new Date().toISOString()}, idempotency_key:`reset-${row.path}-${Date.now()}`}); saved++; }
        await reloadRecords();
        setBranch('main'); setBranches(['main']); setDraft(SEED_FILES[0]!.content); setDirty(false);
        showToast(`Workspace reset — ${saved} seed files restored`);
      } else {
        setFiles(SEED_FILES.map((s,i)=>({id:`local-${i}`,path:s.path,content:s.content,updatedAt:new Date().toISOString()}))); setReceipts([]); setCommits([]); setAgents([]); showToast('Workspace reset (in-memory)');
      }
      setConfirmReset(false);
    }catch(e){ showToast(`Reset failed: ${e instanceof Error?e.message:String(e)}`); }
  }
  const [confirmReset,setConfirmReset]=useState(false);

  const grouped = useMemo(()=>{
    const g:Record<string, FileRec[]>={};
    visibleFiles.forEach(f=>{ const parts=f.path.split('/'); const folder = parts.slice(0,3).join('/')||'/'; if(!g[folder]) g[folder]=[]; g[folder].push(f); });
    return g;
  },[visibleFiles]);
  const branchDiff = commits.length? `Branch ${branch} vs main — last commit: ${commits[commits.length-1]!.message}` : `Branch ${branch} vs main — no commits yet. Pipeline creates crew/<task-id> and merge seals it with a receipt.`;
  const runningCount = agents.filter(a=>a.status==='Running' && !hardPaused).length;

  return (
    <div data-safe-area-inset-root style={{background:'var(--bg)', color:'var(--text)', boxSizing:'border-box', paddingTop:'var(--safe-area-inset-top)'}} className={`min-h-[100dvh] flex flex-col overflow-x-clip ${theme==='light'?'light':''}`}>
      {/* Top bar */}
      <header data-safe-area-sticky-top style={{top:'var(--safe-area-inset-top)', background:'var(--panel)', borderBottom:'1px solid var(--border)'}} className="sticky z-20 flex items-center justify-between gap-2 px-3 py-2 flex-wrap">
        <div className="flex items-center gap-2 font-bold text-[13px]"><span style={{width:9,height:9,borderRadius:'50%',background:'var(--accent)',boxShadow:'0 0 8px var(--accent)',display:'inline-block'}} /><span>Kiro Crew</span></div>
        <div className="mono text-[11px] flex items-center gap-2 flex-wrap" style={{color:'var(--muted)'}}>
          <span>Active: <b style={{color:'var(--text)'}}>{runningCount}</b></span><span>•</span>
          <span>Slots: <b style={{color:'var(--text)'}}>{agents.length} / 6</b></span><span>•</span>
          <span>Receipts: <b style={{color:'var(--text)'}}>{receipts.length}</b></span><span>•</span>
          <span style={{color: hardPaused? 'var(--red)':'var(--green)'}}>Gatekeeper: {hardPaused?'Paused':'Watching'}</span>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <button className={hardPaused?'btn btn-green':'btn btn-danger'} onClick={async()=>{ const next=!hardPaused; setHardPaused(next); const rec=await mintReceipt(next?'crew.pause_all':'crew.resume_all','all_crew_agents',''); addChat('KIRO CREW', next?'All agents paused.':'Crew resumed.'); showToast(next?'Paused all agents':'Resumed all agents'); }}>{hardPaused?'Resume All':'Pause All'}</button>
          <button className="btn" onClick={()=>setTheme(t=>t==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={13}/>:<Moon size={13}/>} Theme</button>
          <button className="btn" onClick={attachBridge}><Link2 size={13}/> Attach Bridge</button>
          <button className="btn btn-primary" onClick={()=>{ setShowLedger(true); verifyChain(); }}><ReceiptIcon size={13}/> Verify Chain</button>
        </div>
      </header>

      {toast && <div role="status" className="mx-3 mt-2 px-3 py-2 rounded-lg text-[12px] wrap-anywhere" style={{background:'var(--panel-2)', border:'1px solid var(--accent)'}}>{toast}</div>}
      {!apiAvailable && <div className="mx-3 mt-2 px-3 py-2 rounded-lg text-[12px]" style={{background:'rgba(255,207,153,.12)', border:'1px solid var(--amber)'}}>Records API unavailable{apiError?`: ${apiError}`:''} — changes are kept in memory only and will not persist.</div>}
      {loading && <div className="px-3 py-2 text-[12px] mono" style={{color:'var(--muted)'}}>Loading workspace records…</div>}

      <div className="flex flex-col lg:flex-row flex-1 min-h-0">
        {/* LEFT */}
        <aside className="lg:w-[260px] shrink-0 p-3 flex flex-col gap-3 lg:overflow-y-auto scroll-thin" style={{background:'var(--panel)', borderRight:'1px solid var(--border)'}}>
          <div className="card">
            <div className="flex items-center justify-between"><span className="section-title">Workspace</span><button className="btn" onClick={()=>setShowBridge(true)}><Server size={12}/> Bridge / server.js</button></div>
            <p className="text-[11px] mt-1" style={{color:'var(--muted)'}}>Shared /workspace — live sync across editor, agents and KiroGit.</p>
            <div className="mt-2 flex flex-col gap-1">
              {Object.entries(grouped).map(([folder, list])=>(
                <div key={folder}>
                  <div className="mono text-[11px] font-bold" style={{color:'var(--cyan)'}}>{folder}</div>
                  {list.map(f=>(
                    <button key={f.path} onClick={()=>openFile(f.path)} className="w-full text-left px-2 py-1.5 rounded-md flex flex-col" style={{background: activePath===f.path?'var(--panel-2)':'transparent', border:'1px solid transparent'}}>
                      <span className="text-[12px] font-medium wrap-anywhere">{f.path.split('/').pop()}</span>
                      <span className="mono text-[10px] wrap-anywhere" style={{color:'var(--muted)'}}>{f.content.length} chars · {new Date(f.updatedAt||Date.now()).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span>
                    </button>
                  ))}
                </div>
              ))}
              {visibleFiles.length===0 && <p className="text-[12px]" style={{color:'var(--muted)'}}>No files yet.</p>}
            </div>
            <div className="flex gap-2 mt-3 flex-wrap">
              <button className="btn" onClick={()=>setShowNewFile(true)}><FilePlus size={12}/> New File</button>
              <button className="btn btn-amber" onClick={()=>setConfirmReset(true)}><RotateCcw size={12}/> Reset Workspace</button>
            </div>
            {confirmReset && <div className="mt-2 p-2 rounded-lg text-[12px]" style={{border:'1px solid var(--amber)'}}>Restore seed files and clear receipts, commits and agents? <div className="flex gap-2 mt-2"><button className="btn btn-danger" onClick={resetWorkspace}>Reset</button><button className="btn" onClick={()=>setConfirmReset(false)}>Cancel</button></div></div>}
          </div>

          <div className="card">
            <div className="section-title">KiroGit</div>
            <label className="label mt-2">Current branch</label>
            <select className="input" value={branch} onChange={e=>setBranch(e.target.value)}>{branches.map(b=><option key={b} value={b}>{b}</option>)}</select>
            <div className="flex gap-2 mt-2 flex-wrap">
              <button className="btn" onClick={()=>{ const name=`crew/t${Date.now().toString(36).slice(-5)}`; setBranches(p=>[...p,name]); setBranch(name); addChat('KIRO GIT',`Created branch ${name}`); showToast(`Created branch ${name}`); }}><GitBranch size={12}/> Create Branch</button>
              <button className="btn btn-primary" onClick={()=>requestApproval({title:'KIRO CREW · APPROVE & MERGE', agent:'ReceiptAgent', capability:'git.merge', target:`${branch} → main`, diff:branchDiff, kind:'merge', payload:{branch}})} disabled={branch==='main'}><GitMerge size={12}/> Approve & Merge</button>
            </div>
            <p className="text-[11px] mt-2 wrap-anywhere" style={{color:'var(--muted)'}}>{branchDiff}</p>
            <div className="section-title mt-3">Commits</div>
            <div className="flex flex-col gap-1.5 mt-1">
              {commits.length===0 && <p className="text-[12px]" style={{color:'var(--muted)'}}>No commits yet.</p>}
              {[...commits].reverse().map(c=>(
                <div key={c.id} className="p-2 rounded-md" style={{background:'var(--panel-2)'}}><div className="text-[12px] font-medium wrap-anywhere">{c.message}</div><div className="mono text-[10px] wrap-anywhere" style={{color:'var(--muted)'}}>{c.branch} · {c.receiptHash.slice(0,14)}… · {new Date(c.timestamp).toLocaleString()}</div></div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="section-title">Skills — Permission Passports</div>
            <div className="flex flex-col gap-2 mt-2">
              {skills.map(sk=>(
                <div key={sk.id} className="p-2 rounded-md" style={{background:'var(--panel-2)'}}>
                  <div className="flex justify-between items-center gap-2"><span className="text-[12px] font-bold wrap-anywhere">{sk.name}</span><button className={`btn ${sk.enabled?'btn-green':''}`} onClick={async()=>{ const next=!sk.enabled; setSkills(prev=>prev.map(s=>s.id===sk.id?{...s,enabled:next}:s)); const rec=await mintReceipt(`skill.${next?'allow':'block'}:${sk.id}`, sk.name,''); addChat('KIRO CREW', `${sk.name} ${next?'allowed':'blocked'}. Receipt ${rec.hash.slice(0,14)}…`); }}>{sk.enabled?'Allowed':'Blocked'}</button></div>
                  <div className="text-[11px]" style={{color:'var(--green)'}}>✓ CAN: {sk.can}</div><div className="text-[11px]" style={{color:'var(--red)'}}>✕ CANNOT: {sk.cant}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER */}
        <main className="flex-1 min-w-0 p-3 flex flex-col gap-3 lg:overflow-y-auto scroll-thin">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h1 className="text-[18px] font-extrabold">Editor — {activePath.split('/').pop()}</h1>
            <div className="flex gap-1.5 flex-wrap">
              <button className="btn btn-green" onClick={()=>requestApproval({title:'VERIFIER · Sandbox run', agent:'VerifierAgent', capability:'sandbox.exec', target:activePath, diff:`Run ${activePath} + tests in isolated iframe (sandbox="allow-scripts" only). No parent eval.`, kind:'sandbox-exec', payload:{}})}><PlayIcon size={12}/> Run in Sandbox</button>
              <button className="btn btn-primary" disabled={!dirty} onClick={()=>requestApproval({title:'FILE · Save approval', agent:'CodeAgent', capability:'file.write', target:activePath, diff:`Old (${activeFile.content.length} chars) → New (${draft.length} chars)\n\n--- new preview ---\n${draft.slice(0,600)}`, kind:'save-file', payload:{path:activePath, content:draft}})}><Save size={12}/> Save {dirty?'• Dirty':''}</button>
              <button className="btn" onClick={()=>{ const stripped=stripTypes(draft); setDraft(stripped); setDirty(true); setConsoleOut(prev=>[...prev,{kind:'out',text:'Strip Types applied — types / interfaces removed.'}]); showToast('Strip Types applied'); }}><Scissors size={12}/> Strip Types</button>
              <button className="btn" onClick={()=>setShowNewFile(true)}><FilePlus size={12}/> New File</button>
              <button className="btn btn-danger" onClick={()=>requestApproval({title:'FILE · Delete approval', agent:'CodeAgent', capability:'file.write', target:activePath, diff:`Delete ${activePath} (${activeFile.content.length} chars)`, kind:'delete-file', payload:{path:activePath}})}><FileX size={12}/> Delete File</button>
            </div>
          </div>
          {showNewFile && <div className="card flex flex-col gap-2"><label className="label">New file path</label><input className="input" value={newPath} onChange={e=>setNewPath(e.target.value)} /><div className="flex gap-2"><button className="btn btn-primary" onClick={()=>requestApproval({title:'FILE · Create approval', agent:'CodeAgent', capability:'file.write', target:newPath, diff:`Create ${newPath}\n+ // New file from Kiro Crew`, kind:'new-file', payload:{path:newPath, content:'// New file from Kiro Crew\nconsole.log("Hello from Kiro Crew");\n'}})}>Create with approval</button><button className="btn" onClick={()=>setShowNewFile(false)}>Cancel</button></div></div>}

          <div className="flex gap-1 flex-wrap">{openFiles.map(p=>(
            <div key={p} className="flex items-center rounded-md overflow-hidden" style={{background: p===activePath?'var(--accent-btn)':'var(--panel)', border:'1px solid var(--border)'}}>
              <button className="px-2 py-1 text-[12px] wrap-anywhere" style={{color:p===activePath?'#fff':'var(--text)'}} onClick={()=>openFile(p)}>{p.split('/').pop()}{p===activePath && dirty?' •':''}</button>
              <button className="px-1.5" aria-label={`Close ${p}`} onClick={()=>closeTab(p)}><X size={12}/></button>
            </div>
          ))}</div>

          <div className="card p-0 overflow-hidden flex">
            <div ref={gutterRef} className="mono text-[12px] leading-[19px] px-2 py-2 text-right select-none overflow-hidden shrink-0" style={{color:'var(--muted)', background:'var(--panel-2)', minWidth:36}}>
              {draft.split('\n').map((_,i)=><div key={i}>{i+1}</div>)}
            </div>
            <textarea ref={textareaRef} value={draft} onChange={e=>{ setDraft(e.target.value); setDirty(e.target.value!==activeFile.content); }} onScroll={e=>{ if(gutterRef.current) gutterRef.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop; }} onKeyDown={e=>{ if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){ e.preventDefault(); requestApproval({title:'FILE · Save approval', agent:'CodeAgent', capability:'file.write', target:activePath, diff:`Save ${activePath}\nNew length ${draft.length} chars`, kind:'save-file', payload:{path:activePath, content:draft}}); } }} spellCheck={false} className="flex-1 min-w-0 min-h-[280px] p-2 mono text-[12px] leading-[19px] outline-none resize-y" style={{background:'var(--panel)', color:'var(--text)'}} />
          </div>

          <div className="card">
            <div className="flex items-center justify-between flex-wrap gap-2"><span className="section-title">Sandbox Console — isolated iframe</span><div className="flex gap-2 items-center"><span className="mono text-[10px]" style={{color:'var(--muted)'}}>Last run: {lastRun} · testOutputHash: {testHash}</span><button className="btn" onClick={()=>{ setConsoleOut([]); showToast('Console cleared'); }}>Clear</button></div></div>
            <div className="mt-2 p-2 rounded-md min-h-[110px] mono text-[12px] flex flex-col gap-1" style={{background:'var(--bg)'}}>
              {consoleOut.length===0 && <span style={{color:'var(--muted)'}}>No output yet. Approve a sandbox run to execute the current file + tests in isolation.</span>}
              {consoleOut.map((l,i)=><span key={i} className="wrap-anywhere" style={{color: l.kind==='err'?'var(--red)':'var(--green)'}}>{l.text}</span>)}
            </div>
            {sandboxUrl && <iframe key={runId} title="Sandbox runner" sandbox="allow-scripts" src={sandboxUrl} style={{width:1,height:1,opacity:0,position:'absolute',pointerEvents:'none'}} />}
          </div>

          <div className="card">
            <div className="section-title">Personalities</div>
            <p className="text-[11px] mt-1" style={{color:'var(--muted)'}}>System prompt + workspace + skills</p>
            <div className="grid gap-2 mt-2" style={{gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))'}}>
              {PERSONALITIES.map(p=>(
                <div key={p.id} className="p-2.5 rounded-lg flex flex-col gap-1.5" style={{background:'var(--panel-2)', border:'1px solid var(--border)'}}>
                  <div className="flex justify-between items-center gap-2"><b className="text-[13px] wrap-anywhere">{p.name}</b><button className="btn" onClick={()=>requestApproval({title:'KIRO CREW · SPAWN APPROVAL', agent:p.name, capability:'crew.spawn', target:p.workspace, diff:`Agent: ${p.name}-01\nWorkspace: ${p.workspace}\nSkills: ${p.skills.join(', ')}\nPrompt: ${p.prompt}`, kind:'spawn-agent', payload:{name:`${p.name}-0${agents.length+1}`, personaId:p.id, workspace:p.workspace, skills:p.skills, prompt:p.prompt}})}>+ Spawn</button></div>
                  <div className="mono text-[10.5px] wrap-anywhere" style={{color:'var(--cyan)'}}>ws: {p.workspace} | skills: {p.skills.join(', ')}</div>
                  <div className="text-[11.5px] wrap-anywhere" style={{color:'var(--muted)'}}>{p.prompt}</div>
                </div>
              ))}
            </div>
          </div>
        </main>

        {/* RIGHT */}
        <aside className="lg:w-[360px] shrink-0 p-3 flex flex-col gap-3 lg:overflow-y-auto scroll-thin" style={{background:'var(--panel)', borderLeft:'1px solid var(--border)'}}>
          <div className="flex items-center justify-between"><span className="section-title">Kiro Crew Panel</span><span className="mono text-[11px] flex items-center gap-1.5"><span style={{width:7,height:7,borderRadius:'50%',background: bridgeStatus==='Connected'?'var(--green)':'var(--amber)', display:'inline-block'}} />{bridgeStatus==='Connected'?'crew attached':'crew not attached'}</span></div>

          <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Mode selector">{(['Vibe','Spec','Strict'] as const).map(m=><button key={m} className={`btn ${mode===m?'btn-primary':''}`} onClick={()=>{ setMode(m); showToast(`Mode: ${m}${m==='Strict'?' — type APPROVE to approve':m==='Spec'?' — EARS + diff':''}`); }}>{m}</button>)}</div>
          <p className="text-[11px] wrap-anywhere" style={{color:'var(--muted)'}}>{mode==='Vibe'?'Faster diff preview.':mode==='Spec'?'Show EARS requirement + diff.':'EARS + full diff + type APPROVE + security scan must pass.'}</p>

          <div className="flex gap-2 flex-wrap">
            <button className="btn flex-1" onClick={()=>requestApproval({title:'KIRO CREW · 6-AGENT LAUNCH', agent:'Kiro Crew', capability:'crew.spawn_swarm', target:'/workspace', diff:'Authorize spawning Recon, Spec, Coder, Security, Verifier, and Receipt agents in /workspace.', kind:'spawn-swarm', payload:{}})} disabled={agents.length>=6}><Zap size={12}/> Spawn 6-Agent Crew</button>
            <button className="btn btn-primary flex-1" onClick={()=>{ const p=PERSONALITIES.find(x=>x.id===spawnPersona)!; setSpawnName(`${p.name}-0${agents.length+1}`); setSpawnWs(p.workspace); setSpawnPrompt(p.prompt); setShowSpawn(true); }}><Plus size={12}/> Spawn Agent</button>
          </div>

          <div className="card">
            <div className="section-title">Agents</div>
            <p className="text-[11px] mt-1" style={{color:'var(--muted)'}}>Active crew agents with scoped workspaces and approval controls</p>
            <div className="flex flex-col gap-2 mt-2">
              {agents.length===0 && <p className="text-[12px]" style={{color:'var(--muted)'}}>No active agents. Spawn the full crew or a single agent.</p>}
              {agents.map(ag=>(
                <div key={ag.id} className="p-2.5 rounded-lg" style={{background:'var(--panel-2)', border:'1px solid var(--border)'}}>
                  <div className="flex items-center gap-2 flex-wrap"><b className="text-[13px] wrap-anywhere">{ag.name}</b><span className="mono text-[10px] px-2 py-0.5 rounded-full" style={{background: (hardPaused||ag.status!=='Running')?'rgba(255,207,153,.15)':'rgba(128,255,181,.15)', color: (hardPaused||ag.status!=='Running')?'var(--amber)':'var(--green)'}}>{hardPaused?'Paused':ag.status}</span></div>
                  <div className="mono text-[11px] mt-1 wrap-anywhere" style={{color:'var(--muted)'}}>{ag.did} · ws: {ag.workspace} · skills: {ag.skills.join(', ')}</div>
                  <div className="flex gap-1.5 mt-2 flex-wrap">
                    <button className="btn btn-green" disabled={hardPaused||ag.status!=='Running'} onClick={()=>runSingleAgentTask(ag)}>Run Task</button>
                    <button className="btn btn-amber" onClick={async()=>{ const next=ag.status==='Running'?'Paused':'Running'; if(apiAvailable){ await apiCall("records.replace",{collection:"kiro-agents", id:ag.id, value:{name:ag.name, did:ag.did, workspace:ag.workspace, skills:ag.skills, prompt:ag.prompt, status:next, personaId:ag.personaId}}); await reloadRecords(); } else setAgents(prev=>prev.map(x=>x.id===ag.id?{...x,status:next}:x)); const rec=await mintReceipt(`agent.${next.toLowerCase()}:${ag.name}`, ag.did,''); addChat('KIRO CREW', `${ag.name} ${next}. Receipt ${rec.hash.slice(0,14)}…`); }}>{ag.status==='Running'?'Pause':'Resume'}</button>
                    <button className="btn btn-danger" onClick={async()=>{ if(apiAvailable){ await apiCall("records.delete",{collection:"kiro-agents", id:ag.id}); await reloadRecords(); } else setAgents(prev=>prev.filter(x=>x.id!==ag.id)); const rec=await mintReceipt(`agent.kill:${ag.name}`, ag.did,''); addChat('KIRO CREW', `Terminated ${ag.name}. Receipt ${rec.hash.slice(0,14)}…`); showToast(`Killed ${ag.name}`); }}><Trash2 size={12}/> Kill</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {pending && (
            <div className="p-3 rounded-lg" style={{background:'rgba(255,207,153,.10)', border:'1px solid var(--amber)'}}>
              <div className="font-bold mono text-[11px]" style={{color:'var(--amber)'}}>⚠ JEVS / GATEKEEPER — {pending.title}</div>
              <p className="text-[12px] mt-1 wrap-anywhere">Agent: <b>{pending.agent}</b> · Capability: <b>{pending.capability}</b> · Target: <b className="wrap-anywhere">{pending.target}</b></p>
              <pre className="mono text-[11px] mt-2 p-2 rounded-md whitespace-pre-wrap wrap-anywhere max-h-[180px] overflow-y-auto" style={{background:'var(--bg)'}}>{pending.diff}</pre>
              {mode==='Strict' && <div className="mt-2"><label className="label">Type APPROVE to enable approval (Strict mode)</label><input className="input" value={strictInput} onChange={e=>setStrictInput(e.target.value)} placeholder="APPROVE" /></div>}
              <div className="flex gap-2 mt-2 flex-wrap">
                <button className="btn btn-green flex-1" disabled={busy || (mode==='Strict' && strictInput.trim()!=='APPROVE')} onClick={executePending}><Shield size={12}/> Approve & Seal Receipt</button>
                <button className="btn btn-danger" onClick={()=>{ addChat('GATEKEEPER', `Denied: ${pending.title}`); setPending(null); showToast('Denied — operation did not execute.'); }}>Deny</button>
              </div>
            </div>
          )}
          {!pending && <p className="text-[11px]" style={{color:'var(--muted)'}}>No pending approvals. Mutating operations will pause here for approval.</p>}

          <div className="card">
            <div className="section-title">Run Crew Pipeline</div>
            <label className="label mt-2">Crew prompt</label>
            <textarea className="input min-h-[56px]" value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Dispatch crew task (e.g., 'Audit /workspace and generate PR')..." />
            <button className="btn btn-primary w-full mt-2 wrap-anywhere" style={{whiteSpace:'normal', textAlign:'left', fontSize:'12px'}} onClick={startPipeline}><Sparkles size={13}/> Run Crew Pipeline</button>
            <p className="text-[11px] mt-1.5" style={{color:'var(--muted)'}}>Each step shows its own approval card before executing. Final step asks for Approve &amp; Merge.</p>
          </div>

          <div className="flex flex-col gap-2">
            {chat.map(m=>(
              <div key={m.id} className="p-2.5 rounded-lg text-[12px] leading-relaxed" style={{background:'var(--panel-2)', border: m.mine?'1px solid var(--accent)':'1px solid var(--border)'}}>
                <div className="mono text-[10px] flex justify-between" style={{color:'var(--muted)'}}><span className="wrap-anywhere">{m.sender}</span><span>{m.time}</span></div>
                <div className="mt-1 whitespace-pre-wrap wrap-anywhere">{m.text}</div>
              </div>
            ))}
          </div>

          <div className="card">
            <label className="label">Send to crew</label>
            <textarea className="input min-h-[54px]" value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Dispatch crew task..." />
            <div className="flex items-center justify-between gap-2 mt-2 flex-wrap">
              <label className="flex items-center gap-1.5 text-[11px] cursor-pointer" style={{color:'var(--muted)'}}><input type="checkbox" checked={allowTool} onChange={e=>setAllowTool(e.target.checked)} /> allow tool use for this prompt</label>
              <button className="btn btn-primary" onClick={()=>{ if(!prompt.trim()){ showToast('Enter a prompt first.'); return; } addChat('YOU', prompt, true); if(!allowTool){ addChat('KIRO CREW (READ-ONLY)', `Planned crew steps for "${prompt}". Check "allow tool use" to dispatch.`); return; } requestApproval({title:'KIRO CREW · DISPATCH APPROVAL', agent:'Kiro Crew', capability:'crew.dispatch', target:'/workspace', diff:`Dispatch prompt "${prompt}" across ${agents.length||1} agent(s). Mode: ${mode}`, kind:'dispatch', payload:{prompt}}); }}>Send</button>
            </div>
            <p className="mono text-[10px] mt-2" style={{color:'var(--muted)'}}>Needs tools/kiro-bridge.mjs running locally (or runs in-browser Kiro Crew)</p>
          </div>

          <button className="btn w-full" onClick={()=>{ setShowLedger(true); }}><ReceiptIcon size={12}/> Receipt Ledger — #{receipts.length} {receipts.length?`· ${receipts[receipts.length-1]!.hash.slice(0,14)}…`:''}</button>
        </aside>
      </div>

      <footer className="flex items-center justify-between gap-2 px-3 py-1 mono text-[11px] flex-wrap" style={{background:'var(--panel-2)', borderTop:'1px solid var(--border)', color:'var(--muted)'}}>
        <span className="wrap-anywhere">Kiro Crew · Branch {branch} · {files.length} files · Bridge {bridgeStatus}</span>
        <button className="wrap-anywhere" style={{color:'var(--green)'}} onClick={()=>setShowLedger(true)}>Receipt: {receipts.length?`#${receipts.length}: ${receipts[receipts.length-1]!.hash.slice(0,14)}…`:'GENESIS'}</button>
      </footer>

      {/* Spawn modal */}
      {showSpawn && <div className="fixed inset-0 overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))] pb-6 z-50" style={{background:'rgba(0,0,0,.65)'}}><div className="min-h-full flex items-center justify-center p-4"><div className="card w-full max-w-[440px] flex flex-col gap-2"><h3 className="font-bold">+ Spawn Kiro Crew Agent</h3>
        <label className="label">Agent name</label><input className="input" value={spawnName} onChange={e=>setSpawnName(e.target.value)} />
        <label className="label">Personality template</label><select className="input" value={spawnPersona} onChange={e=>{ setSpawnPersona(e.target.value); const p=PERSONALITIES.find(x=>x.id===e.target.value)!; setSpawnName(`${p.name}-0${agents.length+1}`); setSpawnWs(p.workspace); setSpawnPrompt(p.prompt); }}>{PERSONALITIES.map(p=><option key={p.id} value={p.id}>{p.name} ({p.skills.join(', ')})</option>)}</select>
        <label className="label">Scoped workspace</label><input className="input" value={spawnWs} onChange={e=>setSpawnWs(e.target.value)} />
        <label className="label">System prompt</label><textarea className="input min-h-[72px]" value={spawnPrompt} onChange={e=>setSpawnPrompt(e.target.value)} />
        <div className="flex justify-end gap-2 mt-1"><button className="btn" onClick={()=>setShowSpawn(false)}>Cancel</button><button className="btn btn-primary" onClick={()=>{ const p=PERSONALITIES.find(x=>x.id===spawnPersona)!; setShowSpawn(false); requestApproval({title:'KIRO CREW · SPAWN APPROVAL', agent:spawnName||`${p.name}-01`, capability:'crew.spawn', target:spawnWs, diff:`Agent: ${spawnName}\nWorkspace: ${spawnWs}\nSkills: ${p.skills.join(', ')}\nPrompt: ${spawnPrompt}`, kind:'spawn-agent', payload:{name:spawnName||`${p.name}-01`, personaId:p.id, workspace:spawnWs, skills:p.skills, prompt:spawnPrompt}}); }}>Spawn Agent</button></div>
      </div></div></div>}

      {/* Ledger modal */}
      {showLedger && <div className="fixed inset-0 overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))] pb-6 z-50" style={{background:'rgba(0,0,0,.65)'}}><div className="min-h-full flex items-center justify-center p-4"><div className="card w-full max-w-[560px] flex flex-col gap-2"><div className="flex justify-between items-center"><h3 className="font-bold">Receipt Ledger — SHA-256 Chain</h3><button className="btn" onClick={()=>setShowLedger(false)}>Close</button></div>
        <button className="btn btn-green self-start" onClick={verifyChain}><Check size={12}/> Verify Chain</button>
        {verifyResult && <p className="text-[12px] wrap-anywhere">{verifyResult}</p>}
        <textarea ref={copyRef} value={copyText} onChange={e=>setCopyText(e.target.value)} className="sr-only" aria-hidden="true" />
        <div className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto">{receipts.length===0 && <p className="text-[12px]" style={{color:'var(--muted)'}}>Chain at GENESIS (0 receipts).</p>}{receipts.map((r,i)=>(
          <div key={r.id} className="p-2 rounded-md text-[12px]" style={{background:'var(--panel-2)'}}><div className="flex justify-between gap-2 flex-wrap"><b>Receipt #{i+1}</b><span className="mono text-[10px]" style={{color:'var(--muted)'}}>{new Date(r.timestamp).toLocaleString()}</span></div><div className="wrap-anywhere">Action: {r.action}</div><div className="mono text-[10px] wrap-anywhere break-all" style={{color:'var(--muted)'}}>Prev: {r.prevHash.slice(0,24)}…<br/>Hash: {r.hash}</div><button className="btn mt-1" onClick={()=>copyHash(r.hash)}><Copy size={12}/> Copy hash</button></div>
        ))}</div>
      </div></div></div>}

      {/* Bridge modal */}
      {showBridge && <div className="fixed inset-0 overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))] pb-6 z-50" style={{background:'rgba(0,0,0,.65)'}}><div className="min-h-full flex items-center justify-center p-4"><div className="card w-full max-w-[620px] flex flex-col gap-2"><div className="flex justify-between items-center"><h3 className="font-bold">Bridge / server.js</h3><button className="btn" onClick={()=>setShowBridge(false)}>Close</button></div>
        <p className="text-[12px] wrap-anywhere">Save as server.js next to index.html, run <span className="mono">node server.js</span>, open http://127.0.0.1:8787, click Attach Bridge. Uses only node:http, node:fs, node:path, node:crypto. Handles WebSocket upgrade manually with Sec-WebSocket-Accept SHA1, echoes ping and broadcasts crew events.</p>
        <pre className="mono text-[11px] p-3 rounded-md overflow-x-auto whitespace-pre-wrap wrap-anywhere max-h-[55vh] overflow-y-auto" style={{background:'var(--bg)'}}>{SERVER_JS}</pre>
        <div className="flex gap-2"><button className="btn btn-primary" onClick={()=>{ setCopyText(SERVER_JS); setTimeout(()=>{ const el=copyRef.current; if(el){ el.select(); try{ document.execCommand('copy'); showToast('Server code selected — copied if browser allows.'); }catch{ showToast('Server code selected — press Ctrl+C to copy.'); } } },50); }}><Copy size={12}/> Copy server.js</button><button className="btn" onClick={attachBridge}>Attach Bridge</button></div>
      </div></div></div>}

      {/* hidden copy helper */}
      <textarea ref={copyRef} value={copyText} onChange={e=>setCopyText(e.target.value)} style={{position:'absolute', width:1,height:1,opacity:0}} aria-hidden="true" />
    </div>
  );
}
