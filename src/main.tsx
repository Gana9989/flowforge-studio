import React,{useState,useEffect,useCallback,useRef} from "react";
import {createRoot} from "react-dom/client";
import {ReactFlow,ReactFlowProvider,Background,Controls,MiniMap,Handle,Position,useNodesState,useEdgesState,addEdge,useReactFlow,MarkerType} from "@xyflow/react";
import {Workflow,Play,Plus,Search,ChevronDown,Check,Clock,Database,Filter,GitBranch,Terminal,Globe,Sparkles,Zap,BarChart3,Layers,Settings,History,Download,Upload,Trash2,Undo2,CheckCircle2,AlertCircle,X,Copy,Box,FileJson,PanelLeftClose,Menu,Sun,Moon} from "lucide-react";
import "@xyflow/react/dist/style.css";
import "./style.css";
import {nodeTypes as definitions,template,makeNode,executeWorkflow,validateWorkflow} from "../shared/engine.js";
const icons={map:Layers,merge:Workflow,classify:Sparkles,trigger:Zap,input:Database,filter:Filter,aggregate:BarChart3,condition:GitBranch,output:Terminal,api:Globe,ai:Sparkles};
// A muted categorical palette for legible icons on the light editor surface.
const nodePalette:Record<string,string>={trigger:"#9a621e",input:"#315b9c",map:"#236b57",merge:"#236b57",classify:"#795287",filter:"#236b57",aggregate:"#236b57",condition:"#9a621e",output:"#475b78",api:"#315b9c",ai:"#795287"};
const nodeColor=(kind:string)=>nodePalette[kind]||"#475569";
const nodeTone=(kind:string)=>"var(--kind-"+kind+", "+nodeColor(kind)+")";
type Theme="light"|"dark";
const themeKey="flowforge.theme.v1";
function readTheme():Theme{try{return localStorage.getItem(themeKey)==="dark"?"dark":"light"}catch{return "light"}}
const initialTheme=readTheme();
document.documentElement.dataset.theme=initialTheme;

const KEY="flowforge.workspace.v1";
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function load(){try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v?.workflow?.nodes&&v?.workflow?.edges)return v}catch{} return {workflow:template(),history:[]}}
const starting=load();
const draftsKey="flowforge.drafts.v2";
function readDrafts(){try{return JSON.parse(localStorage.getItem(draftsKey)||"[]")}catch{return []}}
function WorkflowNode({data,selected}:any){
  const def=definitions[data.kind],Icon=icons[data.kind]||Box;
  const stat=data.state;
  return <div className={`flow-node ${selected?"selected":""} ${stat||""}`} style={{"--node-color":nodeTone(data.kind)} as any}>
    {data.kind!=="trigger"&&<Handle type="target" position={Position.Left}/>}
    <div className="node-line"><div className="node-icon"><Icon size={19}/></div><div><strong>{data.label}</strong><small>{def.group}</small></div>{stat&&<span className="node-status">{stat==="success"?<Check size={13}/>:stat==="failed"?<AlertCircle size={13}/>:stat==="running"?<Clock size={13}/>:null}</span>}</div>
    <div className="node-description">{data.kind==="filter"?`${data.config.field} ${data.config.operator} ${data.config.value}`:data.kind==="aggregate"?`${data.config.operation} by ${data.config.groupBy||"all"}`:def.description}</div>
    {data.kind==="condition"?<><span className="port-label yes">T</span><span className="port-label no">F</span><Handle id="yes" type="source" position={Position.Right} style={{top:"30%"}}/><Handle id="no" type="source" position={Position.Right} style={{top:"72%"}}/></>:data.kind!=="output"&&<Handle type="source" position={Position.Right}/>}
  </div>
}
const types={workflow:WorkflowNode};
const templateOptions=[
  ["pipeline","Student score pipeline","Filter scores and calculate course averages."],
  ["branch","Score decision","Route a dataset using a true/false condition."],
  ["api","Sample API insights","Analyze a bundled sample dataset."],
  ["merge","Multi-stream merge","Combine two independent sources."],
  ["feedback","Feedback sentiment lab","Classify text and group by sentiment."],
  ["ai","AI feedback summary (server)","Summarize feedback using a configured server."]
];
function WorkspaceHome({current,drafts,serverDrafts,account,onResume,onNew,onImport,onOpen,onTemplate,error}:any){
  const [search,setSearch]=useState("");
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus()},[]);
  const matches=(entry:any)=>String(entry.name||"").toLowerCase().includes(search.trim().toLowerCase());
  const cards=(items:any[],server=false)=>items.filter(matches).map((entry:any)=>
    <button key={entry.id} className="workspace-card" aria-label={"Open "+entry.name} onClick={()=>onOpen(entry.workflow,server?entry.id:"")}>
      <span className="workspace-card-icon"><Workflow size={20}/></span>
      <span className="workspace-card-copy"><strong>{entry.name}</strong><small>{entry.workflow.nodes.length} nodes · {entry.workflow.edges.length} edges</small><small>{entry.updatedAt?new Date(entry.updatedAt).toLocaleString():server?"Server workflow":"Local snapshot"}</small></span>
      <span className="workspace-card-arrow" aria-hidden="true">→</span>
    </button>);
  return <main className="workspace-home" aria-label="Workflow workspace">
    <div className="workspace-home-inner">
      <div className="workspace-hero">
        <div><span className="eyebrow">WORKSPACE</span><h1 ref={heading} tabIndex={-1}>Your workspace</h1><p>Manage your workflows and pick up where you left off.</p></div>
        <div className="workspace-actions"><button className="button quiet" onClick={onImport}><Upload size={17}/> Import workflow</button><button className="button primary" onClick={onNew}><Plus size={17}/> New workflow</button></div>
      </div>
      {error&&<div role="alert" className="error">{error}</div>}
      <section className="workspace-current" aria-label="Current workflow">
        <div className="workspace-current-info"><span className="workspace-card-icon"><Layers size={23}/></span><div><span className="eyebrow">CURRENT DRAFT</span><h2>{current.name}</h2><p>{current.nodes.length} nodes · {current.edges.length} edges · Stored on this device</p></div></div>
        <button className="button primary" onClick={onResume}>Continue editing <span aria-hidden="true">→</span></button>
      </section>
      <section className="workspace-section">
        <div className="workspace-section-head"><div><span className="eyebrow">LIBRARY</span><h2>Saved workflows <span className="count">{drafts.length+serverDrafts.length}</span></h2></div><label className="search workspace-search"><Search size={16}/><input aria-label="Search workflows" placeholder="Search workflows…" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
        <p className="workspace-muted">Local snapshots are stored in this browser. Use Export workflow to keep a portable backup.</p>
        <div className="workspace-grid saved-workflow-grid">{cards(drafts)}</div>
        {!drafts.length?<div className="workspace-empty"><Box size={23}/><strong>No saved workflows yet</strong><span>Save a workflow in the editor to create a snapshot.</span></div>:!drafts.some(matches)&&<p className="workspace-muted">No local snapshots match your search.</p>}
        {account&&<><h3>Server workflows</h3><div className="workspace-grid saved-workflow-grid">{cards(serverDrafts,true)}</div>{!serverDrafts.some(matches)&&<p className="workspace-muted">No matching server workflows.</p>}</>}
      </section>
      <section className="workspace-section"><div className="workspace-section-head"><div><span className="eyebrow">START FROM A TEMPLATE</span><h2>Templates</h2></div></div>
        <div className="workspace-grid">{templateOptions.map(([key,label,desc])=><button className="workspace-card template-card" key={key} aria-label={"Use template "+label} onClick={()=>onTemplate(key)}><span className="workspace-card-icon"><FileJson size={20}/></span><span className="workspace-card-copy"><strong>{label}</strong><small>{desc}</small></span><span className="workspace-card-arrow" aria-hidden="true">→</span></button>)}</div>
      </section>
    </div>
  </main>
}
const edgeDefaults={type:"smoothstep",style:{stroke:"#8794a4",strokeWidth:1.7},markerEnd:{type:MarkerType.ArrowClosed,color:"#8794a4"}};
function App(){
  const [theme,setTheme]=useState<Theme>(initialTheme);
  useEffect(()=>{document.documentElement.dataset.theme=theme;document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme==="dark"?"#191919":"#ffffff");try{localStorage.setItem(themeKey,theme)}catch{}},[theme]);
  const [nodes,setNodes,onNodesChange]=useNodesState(starting.workflow.nodes as any);
  const [edges,setEdges,onEdgesChange]=useEdgesState(starting.workflow.edges as any);
  const [name,setName]=useState(starting.workflow.name);
  const [history,setHistory]=useState<any[]>(starting.history||[]);
  const [sel,setSel]=useState<string>("3");
  const [query,setQuery]=useState("");
  const [tab,setTab]=useState("output");
  const [result,setResult]=useState<any>(null);
  const [steps,setSteps]=useState<any[]>([]);
  const [running,setRunning]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [mode,setMode]=useState("browser");
  const [serverReady,setServerReady]=useState(false);
  const [v2Ready,setV2Ready]=useState(false);
  const [account,setAccount]=useState<any>(null);
  const [authOpen,setAuthOpen]=useState(false);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [drafts,setDrafts]=useState<any[]>(readDrafts);
  const [workspaceOpen,setWorkspaceOpen]=useState(false);
  const [serverDrafts,setServerDrafts]=useState<any[]>([]);
  const [currentSavedId,setCurrentSavedId]=useState("");
  const [jobInfo,setJobInfo]=useState<any>(null);
  const [jobs,setJobs]=useState<any[]>([]);
  const [authError,setAuthError]=useState("");
  const [historyOpen,setHistoryOpen]=useState(false);
  const [showLibrary,setShowLibrary]=useState(true);
  const [templateMenu,setTemplateMenu]=useState(false);
  const undo=useRef<any[]>([]);
  const importRef=useRef<HTMLInputElement>(null);
  const csvRef=useRef<HTMLInputElement>(null);
  const flow=useReactFlow();
  const selected=nodes.find(n=>n.id===sel) as any;
  const clean=()=>({name,nodes:nodes.map((n:any)=>({id:n.id,type:"workflow",position:n.position,data:{kind:n.data.kind,label:n.data.label,config:n.data.config}})),edges:edges.map((e:any)=>({id:e.id,source:e.source,target:e.target,sourceHandle:e.sourceHandle,type:"smoothstep"}))});
  useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify({workflow:clean(),history:history.slice(0,10)}))}catch{}},[nodes,edges,name,history]);
  useEffect(()=>{fetch("/api/health").then(r=>r.ok?r.json():null).then(v=>setServerReady(v?.service==="flowforge")).catch(()=>{});
    fetch("/api/v2/health").then(r=>r.ok?r.json():null).then(v=>setV2Ready(v?.service==="flowforge-v2")).catch(()=>{});
    fetch("/api/v2/auth/me").then(r=>r.ok?r.json():null).then(v=>{if(v?.email)setAccount(v)}).catch(()=>{});
  },[]);
  useEffect(()=>{try{localStorage.setItem(draftsKey,JSON.stringify(drafts.slice(0,20)))}catch{}},[drafts]);
  async function request(path:string,method="GET",body?:any){const res=await fetch("/api/v2"+path,{method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});const data=await res.json();if(!res.ok)throw new Error(data.error||"Server request failed");return data}
  async function auth(register:boolean){setAuthError("");try{const u=await request("/auth/"+(register?"register":"login"),"POST",{email,password});setAccount(u);setPassword("");setAuthOpen(false);setNotice("Server workspace unlocked");setServerDrafts(await request("/workflows"));setJobs(await request("/jobs"))}catch(e:any){setAuthError(e.message)}}
  async function logout(){try{await request("/auth/logout","POST");setAccount(null);setMode("browser");setServerDrafts([]);setJobs([]);setCurrentSavedId("");setNotice("Signed out")}catch(e:any){setError(e.message)}}
  useEffect(()=>{if(account){request("/workflows").then(setServerDrafts).catch(()=>{});request("/jobs").then(setJobs).catch(()=>{})}},[account]);
  useEffect(()=>{if(notice){const timer=setTimeout(()=>setNotice(""),2200);return()=>clearTimeout(timer)}},[notice]);
  const snapshot=()=>{undo.current=[...undo.current.slice(-20),clean()]};
  const replace=(w:any)=>{setName(w.name||"Untitled workflow");setNodes(w.nodes);setEdges(w.edges);setSel(w.nodes[0]?.id||"");setResult(null);setSteps([]);setError("");setTimeout(()=>flow.fitView({padding:.16,duration:300}),80)};
  const preserveCurrent=()=>{const w=clean(),data=JSON.stringify(w);
    if(drafts.some(d=>JSON.stringify(d.workflow)===data))return true;
    if(drafts.length>=20){setError("20 local snapshots reached. Save or export your current draft in the editor before switching.");return false}
    const next=[{id:uid(),name:w.name,workflow:w,updatedAt:new Date().toISOString()},...drafts];
    try{localStorage.setItem(draftsKey,JSON.stringify(next));setDrafts(next);return true}
    catch{setError("Browser storage is full or unavailable. Export your current workflow before switching.");return false}
  };
  const openWorkspace=()=>{if(running)return;setTemplateMenu(false);setWorkspaceOpen(true);setError("")};
  const switchWorkflow=(w:any,savedId="")=>{if(running||!preserveCurrent())return false;snapshot();setWorkspaceOpen(false);replace(w);setCurrentSavedId(savedId);setTemplateMenu(false);return true};
  const pick=(key:string)=>switchWorkflow(template(key));
  const createNew=()=>switchWorkflow({name:"Untitled workflow",nodes:[makeNode("trigger",uid(),40,140)],edges:[]});
  const add=(kind:string,pos?:any)=>{if(running)return;snapshot();const id=uid(),location=pos||flow.screenToFlowPosition({x:window.innerWidth*.49+Math.random()*80,y:window.innerHeight*.42+Math.random()*70});setNodes(ns=>[...ns,makeNode(kind,id,location.x,location.y) as any]);setSel(id);setNotice("Node added")};
  const connect=useCallback((c:any)=>{if(running)return;snapshot();setEdges(es=>addEdge({...c,...edgeDefaults,id:uid()},es))},[running,nodes,edges,name]);
  const update=(key:string,value:string)=>{setNodes(ns=>ns.map((n:any)=>n.id===sel?{...n,data:{...n.data,config:{...n.data.config,[key]:value}}}:n))};
  const rename=(label:string)=>setNodes(ns=>ns.map((n:any)=>n.id===sel?{...n,data:{...n.data,label}}:n));
  const remove=()=>{if(!selected||running)return;snapshot();setNodes(ns=>ns.filter(n=>n.id!==sel));setEdges(es=>es.filter(e=>e.source!==sel&&e.target!==sel));setSel("")};
  function status(s:any){setSteps(prev=>[...prev.filter(x=>x.nodeId!==s.nodeId),s]);setNodes(ns=>ns.map((n:any)=>n.id===s.nodeId?{...n,data:{...n.data,state:s.status}}:n))}
  async function run(){
    if(running)return;setError("");setResult(null);setSteps([]);setTab("output");
    const w=clean();
    try{validateWorkflow(w)}catch(e:any){setError(e.message);return}
    setRunning(true);setNodes(ns=>ns.map((n:any)=>({...n,data:{...n.data,state:undefined}})));
    try{
      let r:any;
      if(mode==="queue"){
        if(!account){setAuthOpen(true);throw Error("Sign in first");}
        let j=await request("/jobs","POST",w);setJobInfo(j);
        for(let attempt=0;attempt<120&&["queued","running"].includes(j.status);attempt++){
          await new Promise(resolve=>setTimeout(resolve,500));j=await request("/jobs/"+j.id);setJobInfo(j);
        }
        setJobs(await request("/jobs"));
        if(!j.result)throw Error(j.error||("Job "+j.status+"; check server history"));
        r=j.result;for(const s of r.steps)status(s);
      }else if(mode==="server"){
        const res=await fetch("/api/runs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(w)});
        const data=await res.json();if(!res.ok)throw new Error(data.error||"Backend run failed");r=data;for(const s of r.steps)status(s);
      }else r=await executeWorkflow(w,{},status);
      setResult(r);setHistory(h=>[{id:uid(),name:w.name,when:new Date().toISOString(),status:r.status,durationMs:r.durationMs,result:r},...h].slice(0,10));
    }catch(e:any){setError(e.message)}finally{setRunning(false)}
  }
  async function save(){
    try{const w=clean();localStorage.setItem(KEY,JSON.stringify({workflow:w,history:history.slice(0,10)}));
      const entry={id:uid(),name:w.name,workflow:w,updatedAt:new Date().toISOString()};
      setDrafts(prev=>[entry,...prev].slice(0,20));
      if(mode==="queue"){if(!account){setAuthOpen(true);throw Error("Sign in to save a server workflow")}const saved=await request("/workflows"+(currentSavedId?"/"+currentSavedId:""),currentSavedId?"PUT":"POST",w);setCurrentSavedId(saved.id);setServerDrafts(await request("/workflows"))}
      if(mode==="server"){const response=await fetch("/api/workflows/current",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(clean())});if(!response.ok)throw new Error("Server save failed")}setNotice("Workflow saved")}catch(e:any){setError(e.message)}
  }
  function download(){const blob=new Blob([JSON.stringify(clean(),null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="workflow.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  async function importFile(file?:File){if(!file)return;try{if(file.size>500000)throw new Error("Maximum file size is 500 KB");const w=JSON.parse(await file.text());validateWorkflow(w);if(switchWorkflow(w))setNotice("Workflow imported")}catch(e:any){setError(e.message)}finally{if(importRef.current)importRef.current.value=""}}
  async function importCSV(file?:File){if(!file)return;try{if(file.size>200000)throw new Error("Maximum CSV file size is 200 KB");const data=await file.text();setNodes(ns=>ns.map((n:any)=>n.id===sel?{...n,data:{...n.data,config:{format:"csv",data}}}:n));setNotice("CSV loaded")}catch(e:any){setError(e.message)}finally{if(csvRef.current)csvRef.current.value=""}}
  const display=result?.output||steps.filter(s=>s.status==="success"&&s.label==="Results").flatMap(s=>s.output);
  const columns=Array.from(new Set((display||[]).slice(0,100).flatMap((r:any)=>Object.keys(r)))) as string[];
  const groupNames=[...new Set(Object.values(definitions).map(d=>d.group))];
  const measureColumns=columns.filter(c=>display?.some((r:any)=>typeof r[c]==="number")&&!/(^id$|_id$|^id_|Id$)/i.test(c));
  const numericColumn=measureColumns.find(c=>c!=="count")||measureColumns[0];
  return <div className="app">
    <header className="topbar">
      <div className="brand"><span className="brand-icon"><Workflow size={21} strokeWidth={2}/></span><div>FlowForge<span className="brand-accent">.</span><small>Workflow Studio</small></div></div>
      <nav className="breadcrumbs" aria-label="Workspace navigation"><button className="workspace-link" disabled={running} onClick={openWorkspace} aria-current={workspaceOpen?"page":undefined}><Layers size={16}/> Workspace</button>{!workspaceOpen&&<><span>/</span><strong>{name}</strong></>}</nav>
      <div className="top-actions"><button className="button quiet theme-toggle" title={theme==="dark"?"Switch to light mode":"Switch to dark mode"} aria-label={theme==="dark"?"Switch to light mode":"Switch to dark mode"} aria-pressed={theme==="dark"} onClick={()=>setTheme(t=>t==="dark"?"light":"dark")}>{theme==="dark"?<Sun size={16}/>:<Moon size={16}/>}<span>{theme==="dark"?"Light":"Dark"}</span></button>{workspaceOpen?<button className="button quiet" onClick={()=>setWorkspaceOpen(false)}>Back to editor</button>:<><span className="status-pill"><i/> {mode==="queue"?"QUEUED SERVER":mode==="server"?"SERVER":"LOCAL SANDBOX"}</span><button onClick={save} className="button quiet"><Check size={16}/> Save</button><button className="button primary" disabled={running} onClick={run}><Play size={16} fill="currentColor"/>{running?"Running…":"Run workflow"}</button></>}</div>
    </header>
    <input type="file" ref={importRef} accept=".json" hidden onChange={e=>importFile(e.target.files?.[0])}/>
    {workspaceOpen?<WorkspaceHome current={clean()} drafts={drafts} serverDrafts={serverDrafts} account={account} onResume={()=>setWorkspaceOpen(false)} onNew={createNew} onImport={()=>importRef.current?.click()} onOpen={switchWorkflow} onTemplate={pick} error={error}/>:<>
    <div className="subbar"><div><button className="icon-btn" onClick={()=>setShowLibrary(!showLibrary)} title="Toggle node library"><PanelLeftClose size={18}/></button><input className="workflow-name" aria-label="Workflow name" value={name} onChange={e=>setName(e.target.value)}/><span className="tag">DRAFT</span></div><div className="toolbar"><button onClick={openWorkspace} disabled={running} title="Saved workflows" aria-label="Workflows"><Layers size={16}/> Workflows <ChevronDown size={13}/></button><button title="Undo" onClick={()=>{const w=undo.current.pop();if(w)replace(w);else setNotice("Nothing to undo")}}><Undo2 size={17}/></button><button title="Import workflow" disabled={running} onClick={()=>importRef.current?.click()}><Upload size={17}/></button><button title="Export workflow" onClick={download}><Download size={17}/></button><span className="divider"/><div className="template-anchor"><button onClick={()=>setTemplateMenu(!templateMenu)} disabled={running}><FileJson size={16}/> Templates <ChevronDown size={14}/></button>{templateMenu&&<div className="template-menu">{templateOptions.map(([key,label])=><button key={key} onClick={()=>pick(key)}>{label}</button>)}</div>}</div></div></div>
    <div className={`workspace ${showLibrary?"":"no-library"}`}>
      {showLibrary&&<aside className="library"><div className="panel-heading"><div><span className="eyebrow">BUILD</span><h2>Node library</h2></div><span className="count">{Object.keys(definitions).length}</span></div>
        <div className="search"><Search size={16}/><input placeholder="Search nodes…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
        {groupNames.map(group=>{const list=Object.entries(definitions).filter(([k,v])=>v.group===group&&`${v.label} ${v.description}`.toLowerCase().includes(query.toLowerCase()));return list.length>0&&<section key={group} className="node-group"><div className="group-title">{group}</div>{list.map(([kind,def])=>{const Icon=icons[kind];return <button className="library-node" key={kind} draggable onDragStart={e=>{e.dataTransfer.setData("application/flow-node",kind);e.dataTransfer.effectAllowed="move"}} onClick={()=>add(kind)}><span className="lib-icon" style={{"--node-color":nodeTone(kind)} as React.CSSProperties}><Icon size={17}/></span><span><b>{def.label}</b><small>{def.description}</small></span><Plus size={14} className="add-icon"/></button>})}</section>})}
        <div className="library-note"><Box size={16}/><span>Drag a node onto the canvas or click to add.</span></div>
      </aside>}
      <main className="center"><div className="canvas-top"><span><i className="signal"/> EDITOR <b>{nodes.length} nodes · {edges.length} edges</b></span><span className="canvas-tip">Drag to connect · Scroll to zoom</span></div>
        <div className="canvas" onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect="move"}} onDrop={e=>{e.preventDefault();const k=e.dataTransfer.getData("application/flow-node");if(Object.hasOwn(definitions,k))add(k,flow.screenToFlowPosition({x:e.clientX,y:e.clientY}))}}>
          <ReactFlow colorMode={theme} nodes={nodes} edges={edges} nodeTypes={types} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={connect} onNodeClick={(_,n)=>setSel(n.id)} onPaneClick={()=>setSel("")} onNodeDragStart={snapshot} defaultEdgeOptions={edgeDefaults} fitView fitViewOptions={{padding:.15}} minZoom={.3} maxZoom={1.8} nodesDraggable={!running} nodesConnectable={!running} deleteKeyCode={running?null:["Backspace","Delete"]} proOptions={{hideAttribution:true}}><Background color={theme==="dark"?"#3b3b3b":"#c9d0d9"} gap={22} size={1}/><Controls position="bottom-left"/><MiniMap pannable zoomable nodeColor={(node:any)=>nodeTone(node.data.kind)} position="bottom-right" maskColor={theme==="dark"?"#101010c9":"#eff2f5d9"} style={{width:140,height:88}}/></ReactFlow>
        </div>
        <section className="console"><div className="console-nav"><div>{[["output","Output",Terminal],["logs","Execution log",Clock],["history","Run history",History],["jobs","Server jobs",Clock]].map(([v,label,Icon]:any)=><button className={tab===v?"active":""} onClick={()=>setTab(v)} key={v}><Icon size={15}/>{label}</button>)}</div><div>{result&&<span className={result.status==="success"?"success-chip":"error-chip"}>{result.status==="success"?<CheckCircle2 size={14}/>:<AlertCircle size={14}/>} {result.status} · {result.durationMs}ms</span>}</div></div>
        {error&&<div className="error"><AlertCircle size={16}/>{error}<button onClick={()=>setError("")} aria-label="Dismiss error"><X size={16}/></button></div>}
        <div className="console-body">{tab==="output"?(display?.length?<><div className="result-summary"><b>{display.length} output records</b><span>Calculated by the graph engine</span></div><div className="table-scroll"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{display.slice(0,100).map((r:any,i:number)=><tr key={i}>{columns.map(c=><td key={c}>{typeof r[c]==="object"?JSON.stringify(r[c]):String(r[c]??"")}</td>)}</tr>)}</tbody></table></div>{numericColumn&&<div className="mini-chart" aria-label={"Chart: "+numericColumn}><p className="chart-label">{numericColumn.replace(/_/g," ")}</p>{display.slice(0,12).map((r:any,i:number)=><div key={i}><span>{r.group||r.name||i+1}</span><i style={{width:Math.max(0,Number(r[numericColumn])/Math.max(1,...display.map((d:any)=>Number(d[numericColumn])||0))*100)+"%"}}/><b>{r[numericColumn]}</b></div>)}</div>}</>:<div className="empty"><div className="empty-icon"><Terminal size={22}/></div><b>{running?"Executing workflow…":"Ready to run"}</b><span>Run the workflow to see actual output records and a chart.</span></div>):tab==="jobs"?(account?<><div className="result-summary"><b>Saved server jobs</b><button onClick={()=>request("/jobs").then(setJobs).catch(e=>setError(e.message))}>Refresh</button></div>{jobs.length?jobs.map(j=><div className="log-row" key={j.id}><span className={"log-dot "+j.status}/><b>{j.workflow.name}</b><span>{j.status}</span>{j.result&&<button onClick={()=>{setResult(j.result);setSteps(j.result.steps);setTab("output")}}>View</button>}{j.status==="queued"&&<button onClick={()=>request("/jobs/"+j.id+"/cancel","POST").then(()=>request("/jobs")).then(setJobs).catch(e=>setError(e.message))}>Cancel</button>}{["failed","cancelled"].includes(j.status)&&<button onClick={()=>request("/jobs/"+j.id+"/retry","POST").then(()=>request("/jobs")).then(setJobs).catch(e=>setError(e.message))}>Retry</button>}</div>):<div className="empty">No queued server jobs yet.</div>}</>:<div className="empty"><b>Server sign-in required</b><span>Server jobs require the self-hosted backend.</span></div>):tab==="logs"?(steps.length?steps.map(s=><div className="log-row" key={s.nodeId}><span className={"log-dot "+s.status}/><b>{s.label}</b><span>{s.status}{s.error?" — "+s.error:""}</span><small>{s.output?.length??0} rows · {s.durationMs??0}ms</small></div>):<div className="empty">No execution steps yet.</div>):history.length?history.map(h=><button className="history-row" key={h.id} onClick={()=>{setResult(h.result);setSteps(h.result.steps);setTab("output")}}><span className={"log-dot "+h.status}/><b>{h.name}</b><span>{new Date(h.when).toLocaleString()}</span><small>{h.durationMs}ms</small></button>):<div className="empty">No previous runs yet.</div>}</div></section>
      </main>
      <aside className="inspector"><div className="panel-heading"><div><span className="eyebrow">CONFIGURE</span><h2>Inspector</h2></div><Settings size={18}/></div>
      {selected?<><div className="inspector-title"><span className="lib-icon" style={{"--node-color":nodeTone(selected.data.kind)} as React.CSSProperties}>{React.createElement(icons[selected.data.kind],{size:20})}</span><div><b>{selected.data.label}</b><small>{definitions[selected.data.kind].description}</small></div></div><label className="field">Node name<input value={selected.data.label} onChange={e=>rename(e.target.value)} disabled={running}/></label><div className="field-separator">PARAMETERS</div>
      {Object.entries(selected.data.config).map(([key,value]:any)=><label className="field" key={key}>{key==="groupBy"?"Group by":key[0].toUpperCase()+key.slice(1)}
      {key==="data"||key==="prompt"?<textarea value={value} rows={key==="data"?8:4} onChange={e=>update(key,e.target.value)} disabled={running}/>:["format","operator","operation","endpoint","strategy"].includes(key)?<select value={value} onChange={e=>update(key,e.target.value)} disabled={running}>{(key==="format"?["json","csv"]:key==="operator"?[">",">=","<","<=","=","!=","contains"]:key==="operation"?["average","sum","count","min","max"]:key==="strategy"?["concat","unique"]:["sample-students","sample-feedback"]).map(v=><option key={v}>{v}</option>)}</select>:<input value={value} onChange={e=>update(key,e.target.value)} disabled={running}/>}</label>)}
      {selected.data.kind==="input"&&<><button className="button quiet wide" onClick={()=>csvRef.current?.click()}><Upload size={15}/> Import CSV</button><input ref={csvRef} type="file" accept=".csv" hidden onChange={e=>importCSV(e.target.files?.[0])}/></>}
      {!Object.keys(selected.data.config).length&&<p className="help">No settings required. Connect this node to the workflow.</p>}
      {selected.data.kind==="ai"&&<p className="help">Server mode requires a configured Gemini key and model. Only submit non-sensitive data.</p>}
      <button className="danger" onClick={remove} disabled={running}><Trash2 size={15}/> Remove node</button></>:<div className="empty inspector-empty"><Settings size={25}/><b>No node selected</b><span>Select a node to edit configuration.</span></div>}
      <div className="engine-mode"><span className="eyebrow">ENGINE MODE</span><select aria-label="Engine mode" value={mode} onChange={e=>{setMode(e.target.value);if(e.target.value==="queue"&&!account)setAuthOpen(true)}} disabled={running}><option value="browser">Browser sandbox</option><option value="queue" disabled={!v2Ready}>Authenticated server queue {v2Ready?"":"(offline)"}</option><option value="server" disabled={!serverReady}>Local API server {serverReady?"":"(offline)"}</option></select><p>Browser mode runs locally. AI and queued jobs require a configured backend.</p>
      {v2Ready&&<button className="button quiet wide" onClick={()=>account?logout():setAuthOpen(true)}>{account?"Sign out · "+account.email:"Sign in / Create account"}</button>}{jobInfo&&<p>Latest queued job: {jobInfo.status} {jobInfo.id.slice(0,8)}</p>}</div>
      </aside>
    </div>
    </>}
    <footer className="footer"><span><i className="signal"/> Engine ready <span>·</span> v2.0.0</span><span>Data stays local unless server mode is selected.</span><span>FlowForge Studio</span></footer>
    {authOpen&&<div className="modal-backdrop"><div className="auth-dialog" role="dialog" aria-modal="true" aria-label="Server workspace">
      <div className="auth-head"><div><span className="eyebrow">PRIVATE SERVER</span><h2>Unlock your workspace</h2></div><button onClick={()=>{setAuthOpen(false);setMode("browser")}} aria-label="Close sign-in"><X size={18}/></button></div>
      <p>Local accounts are stored in your own backend. Use a unique password of at least 10 characters.</p>
      <label className="field">Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label className="field">Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {authError&&<p className="auth-error">{authError}</p>}
      <div className="auth-actions"><button className="button primary" onClick={()=>auth(false)}>Sign in</button><button className="button quiet" onClick={()=>auth(true)}>Create account</button></div></div></div>}
    {notice&&<div className="toast"><CheckCircle2 size={16}/>{notice}</div>}
  </div>
}
createRoot(document.getElementById("root")!).render(<ReactFlowProvider><App/></ReactFlowProvider>);
