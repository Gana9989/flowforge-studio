/** Original finite workflow runtime. No dynamic code evaluation, no arbitrary network access. */
export const samples = [
  {name:"Anika",course:"Python",score:92},{name:"Ravi",course:"SQL",score:76},
  {name:"Mina",course:"Python",score:88},{name:"Dev",course:"SQL",score:93},
  {name:"Isha",course:"Statistics",score:84},{name:"Noah",course:"Statistics",score:70}
];
export const feedback=[{id:1,feedback:"Great lessons, very helpful"},{id:2,feedback:"Slow loading and broken images"},{id:3,feedback:"Good explanations"},{id:4,feedback:"The module has three chapters"},{id:5,feedback:"Excellent exercises, love this course"}];
export const nodeTypes = {
  trigger:{label:"Manual trigger",description:"Starts a run",group:"Triggers",color:"#f5b768",config:{}},
  input:{label:"Data input",description:"Read JSON or CSV rows",group:"Data",color:"#9e83ff",config:{format:"json",data:JSON.stringify(samples,null,2)}},
  map:{label:"Map fields",description:"Rename or select columns",group:"Transform",color:"#58c9ad",config:{fields:"name,course,score"}},
  merge:{label:"Merge records",description:"Combine multiple incoming streams",group:"Transform",color:"#58c9ad",config:{strategy:"concat",key:"name"}},
  classify:{label:"Text classifier",description:"Offline keyword sentiment baseline",group:"AI / Text",color:"#ff91ad",config:{field:"feedback",positive:"great,good,love,excellent,helpful",negative:"bad,slow,hate,poor,broken"}},
  filter:{label:"Filter rows",description:"Keep matching records",group:"Transform",color:"#58c9ad",config:{field:"score",operator:">",value:"80"}},
  aggregate:{label:"Aggregate",description:"Group and calculate",group:"Transform",color:"#58c9ad",config:{field:"score",groupBy:"course",operation:"average"}},
  condition:{label:"Condition",description:"Choose a branch",group:"Logic",color:"#f5b768",config:{field:"score",operator:">",value:"80"}},
  output:{label:"Results",description:"Inspect output data",group:"Output",color:"#8ba8ff",config:{}},
  api:{label:"HTTP connector",description:"Fetch approved sample data",group:"Integrations",color:"#ff91ad",config:{endpoint:"sample-students"}},
  ai:{label:"AI summary",description:"Summarize with configured model",group:"Integrations",color:"#ff91ad",config:{prompt:"Summarize the key findings in these records."}}
};
const fail = m => {throw new Error(m)};
const own=(obj,key)=>obj && typeof obj==="object" && Object.hasOwn(obj,key)?obj[key]:undefined;
const cfg = n => n.data?.config || {};
export function parseCSV(text) {
  if(typeof text !== "string" || text.length>200000) fail("CSV exceeds 200 KB");
  const records=[]; let row=[], cell="", quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){if(quoted && text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
    else if(!quoted && ch===','){row.push(cell);cell=""}
    else if(!quoted && (ch==='\n'||ch==='\r')){
      if(ch==='\r'&&text[i+1]==='\n')i++;
      row.push(cell);if(row.some(v=>v!==""))records.push(row);row=[];cell="";
    }else cell+=ch;
  }
  if(quoted)fail("Unclosed CSV quote");
  row.push(cell);if(row.some(v=>v!==""))records.push(row);
  if(!records.length)return [];
  const headers=records.shift().map((v,i)=> (i===0?v.replace(/^\uFEFF/,""):v).trim());
  if(headers.some(v=>!v)||new Set(headers).size!==headers.length)fail("CSV headers must be unique and nonempty");
  if(records.length>1000)fail("Maximum 1,000 rows");
  return records.map((r,i)=>{
    if(r.length!==headers.length)fail("CSV column mismatch on row "+(i+2));
    return Object.fromEntries(headers.map((h,j)=>[h,r[j].trim()!=="" && Number.isFinite(Number(r[j]))?Number(r[j]):r[j]]));
  });
}
function validateRows(rows){if(!Array.isArray(rows)||rows.length>1000||rows.some(r=>!r||typeof r!=="object"||Array.isArray(r)))fail("Expected up to 1,000 JSON records");return rows}
export function validateWorkflow(w){
  if(!w||!Array.isArray(w.nodes)||!Array.isArray(w.edges)||w.nodes.length<1||w.nodes.length>50||w.edges.length>100)fail("Workflow must have 1–50 nodes and ≤100 edges");
  const map=new Map(); for(const n of w.nodes){
    if(typeof n.id!=="string"||!n.id||map.has(n.id)||!Object.hasOwn(nodeTypes,n.data?.kind||""))fail("Invalid or duplicate node");
    map.set(n.id,n);
  }
  const triggers=w.nodes.filter(n=>n.data.kind==="trigger");
  if(triggers.length!==1)fail("Workflow must contain exactly one Manual trigger");
  const incoming=new Map(w.nodes.map(n=>[n.id,[]])),outgoing=new Map(w.nodes.map(n=>[n.id,[]])),pairs=new Set();
  for(const e of w.edges){
    if(!map.has(e.source)||!map.has(e.target)||e.source===e.target)fail("Invalid edge");
    const key=[e.source,e.target,e.sourceHandle||""].join("|");
    if(pairs.has(key))fail("Duplicate edge");pairs.add(key);
    const k=map.get(e.source).data.kind;
    if(k==="output")fail("Results nodes cannot have outgoing edges");
    if(k==="condition"&&!["yes","no"].includes(e.sourceHandle))fail("Condition edge must use true/false port");
    incoming.get(e.target).push(e);outgoing.get(e.source).push(e);
  }
  for(const n of w.nodes){
    const count=incoming.get(n.id).length;
    if(n.data.kind==="trigger" ? count!==0 : n.data.kind==="merge" ? count<2 : count!==1)fail(n.data.label+" must have "+(n.data.kind==="trigger"?"no input":n.data.kind==="merge"?"at least two incoming connections":"exactly one incoming connection"));
  }
  const indeg=new Map([...incoming].map(([id,es])=>[id,es.length]));
  const queue=w.nodes.filter(n=>indeg.get(n.id)===0).map(n=>n.id),order=[];
  while(queue.length){const id=queue.shift();order.push(id);for(const e of outgoing.get(id)){
    indeg.set(e.target,indeg.get(e.target)-1);if(indeg.get(e.target)===0)queue.push(e.target);
  }}
  if(order.length!==w.nodes.length)fail("Cycle detected; workflows must be acyclic");
  return {map,incoming,outgoing,order};
}
function compare(a,op,b){
  if(a===undefined)return false;
  if(op==="=")return String(a)===String(b);
  if(op==="!=")return String(a)!==String(b);
  if(op==="contains")return String(a).toLowerCase().includes(String(b).toLowerCase());
  const x=Number(a),y=Number(b);
  if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  return op===">"?x>y:op===">="?x>=y:op==="<"?x<y:op==="<="?x<=y:false;
}
async function process(n,rows,services,parents=[]){
  const c=cfg(n);
  switch(n.data.kind){
    case "trigger":return [];
    case "input":return validateRows(c.format==="csv"?parseCSV(c.data):JSON.parse(c.data||"[]"));
    case "map":{
      const keys=String(c.fields||"").split(",").map(k=>k.trim()).filter(Boolean);
      if(!keys.length)fail("Select at least one field");
      return validateRows(rows).map(r=>Object.fromEntries(keys.map(k=>{
        const [source,target]=k.split(":").map(x=>x.trim());return [target||source,own(r,source)??null];
      })));
    }
    case "merge":{
      const joined=parents.flatMap(p=>validateRows(p.output));
      if(c.strategy==="unique"){
        const seen=new Set();return validateRows(joined.filter(r=>{const k=JSON.stringify(own(r,c.key));if(seen.has(k))return false;seen.add(k);return true}));
      }
      return validateRows(joined);
    }
    case "classify":{
      const words=v=>String(v||"").toLowerCase().split(",").map(k=>k.trim()).filter(Boolean);
      const pos=words(c.positive),neg=words(c.negative);
      return validateRows(rows).map(r=>{
        const content=String(own(r,c.field)||"").toLowerCase();
        const score=pos.filter(k=>content.includes(k)).length-neg.filter(k=>content.includes(k)).length;
        return {...r,sentiment:score>0?"positive":score<0?"negative":"neutral",keywordScore:score};
      });
    }
    case "filter":
      return validateRows(rows).filter(r=>compare(own(r,c.field),c.operator,c.value));
    case "aggregate":{
      const groups=new Map();for(const r of validateRows(rows)){
        const key=c.groupBy?String(own(r,c.groupBy)??"(blank)"):"All records";
        if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
      }
      return [...groups].map(([k,rs])=>{
        const nums=rs.map(r=>Number(own(r,c.field))).filter(Number.isFinite);
        const val=c.operation==="count"?rs.length:!nums.length?null:c.operation==="sum"?nums.reduce((a,b)=>a+b,0):c.operation==="min"?Math.min(...nums):c.operation==="max"?Math.max(...nums):Math.round(nums.reduce((a,b)=>a+b,0)/nums.length*100)/100;
        return {group:k,[c.operation||"average"]:val,count:rs.length};
      });
    }
    case "condition":return {branch:validateRows(rows).some(r=>compare(own(r,c.field),c.operator,c.value))?"yes":"no",rows};
    case "output":return rows;
    case "api": {
      if(!["sample-students","sample-feedback"].includes(c.endpoint))fail("Endpoint is not allowlisted");
      return services.api ? validateRows(await services.api(c.endpoint)) : (c.endpoint==="sample-feedback"?feedback:samples).map(r=>({...r}));
    }
    case "ai":{
      if(!services.ai)fail("AI requires a configured server and API key");
      const text=await services.ai(String(c.prompt||"Summarize these rows").slice(0,2000),validateRows(rows));
      return [{summary:String(text).slice(0,10000)}];
    }
    default:fail("Unknown node");
  }
}
/** @param {any} w @param {any} services @param {(step:any)=>void} onStep */
export async function executeWorkflow(w,services={},onStep=()=>{}){
  const {map,incoming,order}=validateWorkflow(w);
  const state=new Map(),steps=[]; const started=Date.now();
  for(const id of order){
    const n=map.get(id),links=incoming.get(id),parents=links.map(edge=>({edge,step:state.get(edge.source)}));
    const valid=parents.filter(({edge,step})=>step.status==="success"&&(!step.branch||step.branch===edge.sourceHandle)).map(p=>p.step);
    const excluded=parents.length>0&&valid.length===0;
    const parent=valid[0];
    let step;const begin=Date.now();
    if(excluded) step={nodeId:id,label:n.data.label,status:"skipped",output:[],durationMs:0};
    else{
      onStep({nodeId:id,label:n.data.label,status:"running"});
      try{
        const result=await process(n,parent?.output??[],services,valid);
        step={nodeId:id,label:n.data.label,status:"success",output:Array.isArray(result)?result:result.rows,branch:Array.isArray(result)?undefined:result.branch,durationMs:Date.now()-begin};
      }catch(error){step={nodeId:id,label:n.data.label,status:"failed",output:[],error:String(error?.message||error).slice(0,500),durationMs:Date.now()-begin}}
    }
    steps.push(step);state.set(id,step);onStep(step);
  }
  return {status:steps.some(s=>s.status==="failed")?"failed":"success",durationMs:Date.now()-started,steps,output:steps.filter(s=>map.get(s.nodeId).data.kind==="output"&&s.status==="success").flatMap(s=>s.output)};
}
export function makeNode(kind,id,x,y){
  const type=nodeTypes[kind];return {id,type:"workflow",position:{x,y},data:{kind,label:type.label,config:structuredClone(type.config)}};
}
export function template(name="pipeline"){
  if(name==="feedback"){
    const nodes=[makeNode("trigger","1",25,135),makeNode("input","2",245,135),makeNode("classify","3",465,135),makeNode("aggregate","4",685,135),makeNode("output","5",905,135)];
    nodes[1].data.config.data=JSON.stringify(feedback,null,2);nodes[3].data.config={field:"keywordScore",groupBy:"sentiment",operation:"count"};
    return {name:"Feedback sentiment lab",nodes,edges:[["1","2"],["2","3"],["3","4"],["4","5"]].map(([source,target],i)=>({id:"e"+i,source,target,type:"smoothstep"}))};
  }
  if(name==="merge"){
    const nodes=[makeNode("trigger","1",10,150),makeNode("input","2",240,35),makeNode("input","3",240,270),makeNode("merge","4",515,150),makeNode("aggregate","5",740,150),makeNode("output","6",965,150)];
    nodes[2].data.label="Second dataset";nodes[2].data.config.data=JSON.stringify([{name:"Sana",course:"SQL",score:85}],null,2);
    return {name:"Multi-stream data merge",nodes,edges:[["1","2"],["1","3"],["2","4"],["3","4"],["4","5"],["5","6"]].map(([source,target],i)=>({id:"e"+i,source,target,type:"smoothstep"}))};
  }
  if(name==="ai"){
    const nodes=[makeNode("trigger","1",20,135),makeNode("input","2",260,135),makeNode("ai","3",500,135),makeNode("output","4",740,135)];
    nodes[1].data.config.data=JSON.stringify(feedback,null,2);
    return {name:"AI feedback summary (server)",nodes,edges:[["1","2"],["2","3"],["3","4"]].map(([source,target],i)=>({id:"e"+i,source,target,type:"smoothstep"}))};
  }
  const nodes=name==="branch"?
    [makeNode("trigger","1",40,155),makeNode("input","2",280,155),makeNode("condition","3",520,155),makeNode("output","4",780,50),makeNode("output","5",780,270)]:
    [makeNode("trigger","1",20,135),makeNode(name==="api"?"api":"input","2",238,135),makeNode("filter","3",456,135),makeNode("aggregate","4",674,135),makeNode("output","5",892,135)];
  const pairs=name==="branch"?[["1","2"],["2","3"],["3","4","yes"],["3","5","no"]]:[["1","2"],["2","3"],["3","4"],["4","5"]];
  return {name:name==="branch"?"Score decision":name==="api"?"Sample API insights":"Student score pipeline",nodes,edges:pairs.map(([source,target,sourceHandle],i)=>({id:"e"+i,source,target,sourceHandle,type:"smoothstep"}))};
}
