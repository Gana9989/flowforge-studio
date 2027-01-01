import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {v2Store} from "../server/v2-store.js";
import {createStore} from "../server/storage.js";
import {createApp} from "../server/app.js";
import {createWorker} from "../server/v2.js";
import {template} from "../shared/engine.js";
test("authenticated queue, persistence, account isolation, cancel/retry, invalid credentials",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"flow-v2-"));
  const legacy=await createStore({dir,url:null}),store=await v2Store({dir,url:null});
  const worker=createWorker(store);const app=createApp(legacy,{token:null,v2Store:store,worker});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
  const base="http://127.0.0.1:"+server.address().port+"/api/v2";
  const post=(p,body,cookie)=>fetch(base+p,{method:"POST",headers:{"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
  const get=(p,cookie)=>fetch(base+p,{headers:cookie?{Cookie:cookie}:{}});
  try{
    let a=await get("/jobs");assert.equal(a.status,401);
    a=await post("/auth/register",{email:"student@example.test",password:"unique-test-pass123"});assert.equal(a.status,200);assert.match(a.headers.get("set-cookie"),/HttpOnly/i);const ac=a.headers.get("set-cookie").split(";")[0];
    const alice=await a.json();assert.equal(alice.email,"student@example.test");assert.equal(alice.passwordHash,undefined);
    a=await post("/auth/register",{email:"second@example.test",password:"different-pass123"});assert.equal(a.status,200);const bc=a.headers.get("set-cookie").split(";")[0];
    a=await post("/auth/login",{email:"student@example.test",password:"wrong-password123"});assert.equal(a.status,401);
    a=await post("/workflows",template("merge"),ac);assert.equal(a.status,200);const saved=await a.json();
    assert.equal((await(await get("/workflows",ac)).json()).length,1);assert.deepEqual(await(await get("/workflows",bc)).json(),[]);
    a=await fetch(base+"/workflows/"+saved.id,{method:"PUT",headers:{"Content-Type":"application/json",Cookie:bc},body:JSON.stringify(template())});assert.notEqual(a.status,200);
    a=await post("/jobs",template("merge"),ac);assert.equal(a.status,202);const j=await a.json();assert.equal(j.status,"queued");
    a=await get("/jobs/"+j.id,bc);assert.equal(a.status,404);
    await worker.drain();a=await get("/jobs/"+j.id,ac);const completed=await a.json();assert.equal(completed.status,"success");assert.equal(completed.result.output.find(x=>x.group==="SQL").average,84.67);
    a=await post("/jobs",template(),ac);const q=await a.json();a=await post("/jobs/"+q.id+"/cancel",{},ac);assert.equal(a.status,200);
    a=await post("/jobs/"+q.id+"/retry",{},ac);assert.equal(a.status,202);const retry=await a.json();await worker.drain();
    assert.equal((await(await get("/jobs/"+retry.id,ac)).json()).status,"success");
    const reopened=await v2Store({dir,url:null});assert.equal((await reopened.getJob(alice.id,j.id)).status,"success");await reopened.close();
    a=await post("/auth/logout",{},ac);assert.equal(a.status,200);assert.equal((await get("/jobs",ac)).status,401);
  }finally{worker.stop();await new Promise(r=>server.close(r));await legacy.close();await store.close();await rm(dir,{recursive:true,force:true})}
});
test("queue recovery marks running job interrupted and preserves queued job",async()=>{
const dir=await mkdtemp(path.join(os.tmpdir(),"flow-queue-"));try{let s=await v2Store({dir,url:null});const owner=randomUUID();await s.addUser({id:owner,email:"local@example.test",passwordHash:"test"});const running=await s.submit(owner,template());const queued=await s.submit(owner,template());await s.claim();await s.close();s=await v2Store({dir,url:null});await s.recover();assert.equal((await s.getJob(owner,running.id)).status,"failed");assert.equal((await s.getJob(owner,queued.id)).status,"queued");await s.close()}finally{await rm(dir,{recursive:true,force:true})}
});
