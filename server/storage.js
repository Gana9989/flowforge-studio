import {mkdir,readFile,writeFile,rename} from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
export async function createStore({url=process.env.DATABASE_URL,dir=process.env.FLOW_DATA_DIR||".flow-data"}={}){
  if(url){
    const {createPool}=await import("mysql2/promise");
    const pool=createPool(url);
    await pool.query("SELECT 1 FROM workflows LIMIT 1");
    return {kind:"mysql",async save(w){
      const con=await pool.getConnection();
      try{await con.beginTransaction();
        await con.execute("INSERT INTO workflows (id,name,definition) VALUES ('current',?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),definition=VALUES(definition)",[w.name,JSON.stringify(w)]);
        await con.execute("INSERT INTO workflow_versions (id,workflow_id,definition) VALUES (?,'current',?)",[randomUUID(),JSON.stringify(w)]);await con.commit();
      }catch(e){await con.rollback();throw e}finally{con.release()}
    },async get(){const [rows]=await pool.execute("SELECT definition FROM workflows WHERE id='current'");return rows.length?(typeof rows[0].definition==="string"?JSON.parse(rows[0].definition):rows[0].definition):null},
    async run(w,r){const id=randomUUID(),con=await pool.getConnection();try{await con.beginTransaction();await con.execute("INSERT INTO executions (id,workflow_name,status,duration_ms,result) VALUES (?,?,?,?,?)",[id,w.name,r.status,r.durationMs,JSON.stringify(r)]);for(const [i,s] of r.steps.entries())await con.execute("INSERT INTO execution_steps (execution_id,step_number,node_id,status,duration_ms,output,error_message) VALUES (?,?,?,?,?,?,?)",[id,i,s.nodeId,s.status,s.durationMs,JSON.stringify(s.output),s.error||null]);await con.commit();return id}catch(e){await con.rollback();throw e}finally{con.release()}},
    async history(){const [rows]=await pool.execute("SELECT id,workflow_name AS name,status,duration_ms AS durationMs,created_at AS createdAt FROM executions ORDER BY created_at DESC LIMIT 20");return rows},async close(){await pool.end()}};
  }
  await mkdir(dir,{recursive:true,mode:0o700});
  let serial=Promise.resolve();
  async function read(file,fallback){try{return JSON.parse(await readFile(path.join(dir,file),"utf8"))}catch(e){if(e.code==="ENOENT")return fallback;throw e}}
  function update(file,value){const promise=serial.then(async()=>{const old=await read(file,null);const next=typeof value==="function"?value(old):value;const tmp=path.join(dir,file+"."+randomUUID()+".tmp");await writeFile(tmp,JSON.stringify(next),{mode:0o600});await rename(tmp,path.join(dir,file));return next});serial=promise.catch(()=>{});return promise}
  return {kind:"local-file",save:w=>update("workflow.json",w),get:()=>read("workflow.json",null),async run(w,r){const id=randomUUID();await update("runs.json",old=>[{id,name:w.name,status:r.status,durationMs:r.durationMs,createdAt:new Date().toISOString(),result:r},...(old||[])].slice(0,20));return id},async history(){return (await read("runs.json",[])).map(({result,...rest})=>rest)},async close(){}};
}
