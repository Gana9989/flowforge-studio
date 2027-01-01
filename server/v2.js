import express from "express";
import {randomUUID,randomBytes,scryptSync,timingSafeEqual,createHash} from "node:crypto";
import {z} from "zod";
import {executeWorkflow,samples,feedback} from "../shared/engine.js";
const hash=t=>createHash("sha256").update(t).digest("hex");
const sessionCookie="ff_session";
const credentials=z.object({email:z.string().email().max(190).transform(v=>v.toLowerCase()),password:z.string().min(10).max(128)});
const uuid=z.string().uuid();
const encodePassword=(p,salt=randomBytes(16).toString("hex"))=>salt+":"+scryptSync(p,salt,64).toString("hex");
function verifyPassword(p,stored){const [salt,digest]=stored.split(":");const a=Buffer.from(encodePassword(p,salt).split(":")[1],"hex"),b=Buffer.from(digest,"hex");return a.length===b.length&&timingSafeEqual(a,b)}
const cookies=req=>Object.fromEntries((req.headers.cookie||"").split(";").map(v=>v.trim().split("=")).filter(v=>v.length===2));
function publicJob(j){if(!j)return null;const {ownerId,...safe}=j;return safe}
export function createWorker(store,services={},opts={}){
  let active=0,stopped=false,timer;
  const concurrency=opts.concurrency??2;
  async function drain(){if(stopped||active>=concurrency)return;active++;
    try {const job=await store.claim();if(!job)return;
      try{const result=await executeWorkflow(job.workflow,services);await store.finish(job.id,result,null)}
      catch(e){await store.finish(job.id,null,String(e.message||e).slice(0,500))}
    }finally{active--}
  }
  return {async start(){await store.recover();timer=setInterval(()=>{for(let i=active;i<concurrency;i++)void drain().catch(()=>{})},200);timer.unref?.()},stop(){stopped=true;clearInterval(timer)},drain};
}
export function v2Router(store,parseWorkflow,{secureCookie=false,worker}={}){
  const router=express.Router(),attempts=new Map();
  function rate(req,res,next){const key=req.ip+":"+req.path,now=Date.now();const a=attempts.get(key)||{count:0,start:now};if(now-a.start>60000){a.count=0;a.start=now}a.count++;attempts.set(key,a);if(a.count>8)return res.status(429).json({error:"Too many attempts. Try again in one minute."});next()}
  async function auth(req,res,next){const token=cookies(req)[sessionCookie];const user=token&&await store.session(hash(token));if(!user)return res.status(401).json({error:"Sign in to use the server workspace"});req.user=user;next()}
  async function login(res,user){const token=randomBytes(32).toString("hex");await store.addSession(hash(token),user.id,Date.now()+86400000);res.cookie(sessionCookie,token,{httpOnly:true,secure:secureCookie,sameSite:"strict",maxAge:86400000,path:"/api/v2"}).json({id:user.id,email:user.email})}
  router.get("/health",(req,res)=>res.json({service:"flowforge-v2",storage:store.kind,worker:"persistent-queue"}));
  router.post("/auth/register",rate,async(req,res)=>{const {email,password}=credentials.parse(req.body);const u={id:randomUUID(),email,passwordHash:encodePassword(password)};await store.addUser(u);await login(res,u)});
  router.post("/auth/login",rate,async(req,res)=>{const {email,password}=credentials.parse(req.body);const u=await store.findUser(email);if(!u||!verifyPassword(password,u.passwordHash))return res.status(401).json({error:"Invalid credentials"});await login(res,u)});
  router.post("/auth/logout",async(req,res)=>{const token=cookies(req)[sessionCookie];if(token)await store.removeSession(hash(token));res.clearCookie(sessionCookie,{httpOnly:true,secure:secureCookie,sameSite:"strict",path:"/api/v2"}).json({ok:true})});
  router.get("/auth/me",auth,(req,res)=>res.json(req.user));
  router.get("/workflows",auth,async(req,res)=>res.json(await store.listWorkflows(req.user.id)));
  router.post("/workflows",auth,async(req,res)=>res.json(await store.save(req.user.id,randomUUID(),parseWorkflow(req.body))));
  router.put("/workflows/:id",auth,async(req,res)=>res.json(await store.save(req.user.id,uuid.parse(req.params.id),parseWorkflow(req.body))));
  router.get("/jobs",auth,async(req,res)=>res.json((await store.listJobs(req.user.id)).map(publicJob)));
  router.post("/jobs",auth,async(req,res)=>{const active=(await store.listJobs(req.user.id)).filter(x=>["queued","running"].includes(x.status));if(active.length>=5)return res.status(429).json({error:"At most five queued/running jobs per workspace"});const j=await store.submit(req.user.id,parseWorkflow(req.body));res.status(202).json(publicJob(j))});
  router.get("/jobs/:id",auth,async(req,res)=>{const j=await store.getJob(req.user.id,uuid.parse(req.params.id));if(!j)return res.status(404).json({error:"Job not found"});res.json(publicJob(j))});
  router.post("/jobs/:id/cancel",auth,async(req,res)=>{const yes=await store.cancel(req.user.id,uuid.parse(req.params.id));if(!yes)return res.status(409).json({error:"Only queued jobs can be cancelled"});res.json({cancelled:true})});
  router.post("/jobs/:id/retry",auth,async(req,res)=>{const j=await store.getJob(req.user.id,uuid.parse(req.params.id));if(!j||!["failed","cancelled"].includes(j.status))return res.status(409).json({error:"Only failed or cancelled jobs can be retried"});const next=await store.submit(req.user.id,j.workflow);res.status(202).json(publicJob(next))});
  return router;
}
