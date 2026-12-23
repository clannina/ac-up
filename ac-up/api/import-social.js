import { PROPRIETARIO_ID } from "../src/lib/ownership.js";

const hosts = new Set(["facebook.com","www.facebook.com","m.facebook.com","fb.watch","instagram.com","www.instagram.com"]);
function allowed(url) {
  return url.protocol==="https:" && hosts.has(url.hostname) && !url.port && !url.username && !url.password;
}
function decode(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(_,k)=>{
    if(k[0]!=="#")return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "})[k.toLowerCase()];
    const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):Number(k.slice(1));
    return n<=1114111?String.fromCodePoint(n):"";
  }).trim();
}
function metadata(html) {
  const values=new Map();
  for(const [tag] of html.matchAll(/<meta\b[^>]{1,40000}>/gi)){
    const attrs=new Map();
    for(const a of tag.matchAll(/\s(property|name|content)\s*=\s*(["'])(.*?)\2/gis))attrs.set(a[1].toLowerCase(),a[3]);
    const key=attrs.get("property")||attrs.get("name");
    if(key&&attrs.has("content"))values.set(key.toLowerCase(),decode(attrs.get("content")));
  }
  return {title:(values.get("og:title")||"").slice(0,200),caption:(values.get("og:description")||values.get("description")||"").slice(0,8000)};
}
async function readPost(url,signal){
  for(let i=0;i<5;i++){
    if(!allowed(url))throw Error();
    const res=await fetch(url,{redirect:"manual",signal,headers:{Accept:"text/html","Accept-Language":"it-IT,it;q=0.9"}});
    if(res.status>=300&&res.status<400&&res.headers.has("location")){
      await res.body?.cancel();
      url=new URL(res.headers.get("location"),url);
      continue;
    }
    if(!res.ok||!res.headers.get("content-type")?.includes("text/html"))throw Error();
    const reader=res.body.getReader(), decoder=new TextDecoder();
    let html="";
    try {
      while(html.length<600000){
        const {done,value}=await reader.read();
        if(done)break;
        html+=decoder.decode(value,{stream:true});
        if(/<\/head>/i.test(html))break;
      }
    } finally {await reader.cancel();}
    return metadata(html);
  }
  throw Error();
}
export default async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  if(req.method!=="POST")return res.status(405).end();
  const token=req.headers.authorization;
  if(!/^Bearer [^\s]+$/.test(token||""))return res.status(401).end();
  const {VITE_SUPABASE_URL:base,VITE_SUPABASE_ANON_KEY:key}=process.env;
  if(!base||!key)return res.status(503).end();
  try {
    const auth=await fetch(new URL("/auth/v1/user",base),{headers:{authorization:token,apikey:key},redirect:"error",signal:AbortSignal.timeout(4000)});
    if(!auth.ok||(await auth.json()).id!==PROPRIETARIO_ID)return res.status(403).end();
    const raw=req.body?.url;
    if(typeof raw!=="string"||raw.length>2000||!allowed(new URL(raw)))return res.status(400).end();
    const data=await readPost(new URL(raw),AbortSignal.timeout(8000));
    if(!data.caption)return res.status(422).end();
    return res.status(200).json(data);
  } catch {return res.status(422).end();}
}
