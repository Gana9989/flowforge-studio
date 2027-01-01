import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import path from "node:path";
const done=["success","failed","cancelled"];
const json=v=>typeof v==="string"?JSON.parse(v):v;
export async function v2Store({dir=process.env.FLOW_DATA_DIR||".flow-data",url=process.env.DATABASE_URL}={}){
  if(url){
    const {createPool}=await import("mysql2/promise");
    const db=createPool(url);await db.query("SELECT 1 FROM ff_users LIMIT 1");
    const rows=async(sql,params=[])=>{const [r]=await db.execute(sql,params);return r};
    const job=r=>r?{id:r.id,ownerId:r.owner_id,status:r.status,workflow:json(r.workflow),result:r.result?json(r.result):null,error:r.error_message,createdAt:Number(r.created_at),updatedAt:Number(r.updated_at)}:null;
    return {kind:"mysql",findUser:async email=>{const r=(await rows("SELECT * FROM ff_users WHERE email=?",[email]))[0];return r?{id:r.id,email:r.email,passwordHash:r.password_hash}:null},
      async addUser(u){try{await rows("INSERT INTO ff_users(id,email,password_hash) VALUES (?,?,?)",[u.id,u.email,u.passwordHash])}catch(e){if(e.code==="ER_DUP_ENTRY")throw new Error("Account already exists");throw e}return u},
      addSession:(token,ownerId,expires)=>rows("INSERT INTO ff_sessions(token_hash,owner_id,expires_at) VALUES (?,?,?)",[token,ownerId,expires]),
      session:async token=>{const r=(await rows("SELECT u.id,u.email FROM ff_sessions s JOIN ff_users u ON s.owner_id=u.id WHERE s.token_hash=? AND s.expires_at>?",[token,Date.now()]))[0];return r||null},
      removeSession:token=>rows("DELETE FROM ff_sessions WHERE token_hash=?",[token]),
      listWorkflows:async owner=>(await rows("SELECT id,name,definition FROM ff_workflows WHERE owner_id=? ORDER BY updated_at DESC LIMIT 50",[owner])).map(r=>({id:r.id,name:r.name,workflow:json(r.definition)})),
      async save(owner,id,w){const existing=(await rows("SELECT owner_id FROM ff_workflows WHERE id=?",[id]))[0];if(existing&&existing.owner_id!==owner)throw new Error("Workflow not found");
        if(existing)await rows("UPDATE ff_workflows SET name=?,definition=? WHERE owner_id=? AND id=?",[w.name,JSON.stringify(w),owner,id]);else await rows("INSERT INTO ff_workflows(id,owner_id,name,definition) VALUES (?,?,?,?)",[id,owner,w.name,JSON.stringify(w)]);return {id,name:w.name,workflow:w}},
      async submit(owner,w){const id=randomUUID(),now=Date.now();await rows("INSERT INTO ff_jobs(id,owner_id,workflow,status,created_at,updated_at) VALUES (?,?,?,'queued',?,?)",[id,owner,JSON.stringify(w),now,now]);return {id,ownerId:owner,workflow:w,status:"queued",createdAt:now,updatedAt:now,result:null}},
      listJobs:async owner=>(await rows("SELECT * FROM ff_jobs WHERE owner_id=? ORDER BY created_at DESC LIMIT 50",[owner])).map(job),
      getJob:async(owner,id)=>job((await rows("SELECT * FROM ff_jobs WHERE id=? AND owner_id=?",[id,owner]))[0]),
      async claim(){const con=await db.getConnection();try{await con.beginTransaction();const [r]=await con.query("SELECT * FROM ff_jobs WHERE status='queued' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED");
        if(!r.length){await con.commit();return null}await con.execute("UPDATE ff_jobs SET status='running',updated_at=? WHERE id=? AND status='queued'",[Date.now(),r[0].id]);await con.commit();return {...job(r[0]),status:"running"};}catch(e){await con.rollback();throw e}finally{con.release()}},
      finish:(id,result,error)=>rows("UPDATE ff_jobs SET status=?,result=?,error_message=?,updated_at=? WHERE id=? AND status='running'",[error?"failed":result.status,result?JSON.stringify(result):null,error||null,Date.now(),id]),
      cancel:async(owner,id)=>{const r=await rows("UPDATE ff_jobs SET status='cancelled',updated_at=? WHERE id=? AND owner_id=? AND status='queued'",[Date.now(),id,owner]);return r.affectedRows===1},
      recover:()=>rows("UPDATE ff_jobs SET status='failed',error_message='Interrupted by server restart',updated_at=? WHERE status='running'",[Date.now()]),close:()=>db.end()
    };
  }
  await mkdir(dir,{recursive:true,mode:0o700});const file=path.join(dir,"v2.json");
  let state;try{state=JSON.parse(await readFile(file,"utf8"))}catch(e){if(e.code!=="ENOENT")throw e;state={users:[],sessions:[],workflows:[],jobs:[]}}
  let tail=Promise.resolve();
  function query(fn){return tail.then(()=>structuredClone(fn(state)))}
  function write(fn){const p=tail.then(async()=>{const copy=structuredClone(state),out=fn(copy),tmp=file+"."+randomUUID()+".tmp";await writeFile(tmp,JSON.stringify(copy),{mode:0o600});await rename(tmp,file);state=copy;return structuredClone(out)});tail=p.catch(()=>{});return p}
  return {kind:"local-file",findUser:email=>query(s=>s.users.find(u=>u.email===email)),
    addUser:u=>write(s=>{if(s.users.some(x=>x.email===u.email))throw new Error("Account already exists");s.users.push(u);return u}),
    addSession:(token,ownerId,expires)=>write(s=>{s.sessions=s.sessions.filter(x=>x.expires>Date.now());s.sessions.push({token,ownerId,expires})}),
    session:token=>query(s=>{const se=s.sessions.find(x=>x.token===token&&x.expires>Date.now());const u=se&&s.users.find(u=>u.id===se.ownerId);return u?{id:u.id,email:u.email}:null}),
    removeSession:token=>write(s=>{s.sessions=s.sessions.filter(x=>x.token!==token)}),
    listWorkflows:owner=>query(s=>s.workflows.filter(x=>x.ownerId===owner).slice(0,50).map(({ownerId,...w})=>w)),
    save:(owner,id,w)=>write(s=>{const current=s.workflows.find(x=>x.id===id);if(current&&current.ownerId!==owner)throw Error("Workflow not found");const next={id,ownerId:owner,name:w.name,workflow:w};s.workflows=[next,...s.workflows.filter(x=>x.id!==id)];return {id,name:w.name,workflow:w}}),
    submit:(owner,w)=>write(s=>{const now=Date.now();const j={id:randomUUID(),ownerId:owner,workflow:w,status:"queued",createdAt:now,updatedAt:now,result:null};s.jobs.push(j);return j}),
    listJobs:owner=>query(s=>s.jobs.filter(j=>j.ownerId===owner).slice(-50).reverse()),
    getJob:(owner,id)=>query(s=>s.jobs.find(j=>j.id===id&&j.ownerId===owner)||null),
    claim:()=>write(s=>{const j=s.jobs.find(j=>j.status==="queued");if(!j)return null;j.status="running";j.updatedAt=Date.now();return j}),
    finish:(id,result,error)=>write(s=>{const j=s.jobs.find(j=>j.id===id&&j.status==="running");if(j){j.status=error?"failed":result.status;j.result=result;j.error=error;j.updatedAt=Date.now()}}),
    cancel:(owner,id)=>write(s=>{const j=s.jobs.find(j=>j.id===id&&j.ownerId===owner&&j.status==="queued");if(!j)return false;j.status="cancelled";j.updatedAt=Date.now();return true}),
    recover:()=>write(s=>{for(const j of s.jobs)if(j.status==="running"){j.status="failed";j.error="Interrupted by server restart";j.updatedAt=Date.now()}}),close:async()=>{await tail}
  };
}
