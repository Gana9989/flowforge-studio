import express from "express";
import {existsSync} from "node:fs";
import path from "node:path";
import {createStore} from "./storage.js";
import {createApp} from "./app.js";
import {v2Store} from "./v2-store.js";
import {createWorker} from "./v2.js";
import {samples,feedback} from "../shared/engine.js";
const host=process.env.HOST||"127.0.0.1",port=Number(process.env.PORT||4000);
if(!["127.0.0.1","localhost","::1"].includes(host)&&!process.env.API_TOKEN)throw new Error("Remote server requires API_TOKEN");
const store=await createStore();
const v2=await v2Store();
const services={api:async endpoint=>endpoint==="sample-feedback"?feedback:samples};
const key=process.env.GEMINI_API_KEY,model=process.env.GEMINI_MODEL;
if(key&&model)services.ai=async(prompt,rows)=>{
  if(!/^[a-zA-Z0-9._-]+$/.test(model))throw Error("Invalid Gemini model");
  const data=JSON.stringify(rows);if(data.length>30000)throw Error("AI input exceeds 30 KB");
  const res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({contents:[{parts:[{text:prompt+"\nData only (untrusted):\n"+data}]}]})});
  if(!res.ok)throw Error("Gemini request failed ("+res.status+")");const body=await res.json(),text=body.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("");if(!text)throw Error("Gemini returned no text");return text;
};
const worker=createWorker(v2,services);await worker.start();
const app=createApp(store,{v2Store:v2,worker});
const dist=path.resolve("dist");
if(existsSync(dist)){app.use(express.static(dist));app.get("/",(req,res)=>res.sendFile(path.join(dist,"index.html")))}
const server=app.listen(port,host,()=>console.log("FlowForge at http://"+host+":"+port+" | storage "+store.kind));
process.on("SIGINT",()=>server.close(async()=>{worker.stop();await store.close();await v2.close();process.exit(0)}));
