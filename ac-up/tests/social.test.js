import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/import-social.js";
import {PROPRIETARIO_ID} from "../src/lib/ownership.js";
import {splitRecipeCaption} from "../src/lib/personalRecipes.js";
process.env.VITE_SUPABASE_URL="https://example.test";
process.env.VITE_SUPABASE_ANON_KEY="test";
async function run(url,mode){
 const hits=[];
 globalThis.fetch=async (target,options)=>{
   hits.push(target.hostname);
   if(target.hostname==="example.test")return Response.json({id:mode==="denied"?"other":PROPRIETARIO_ID});
   assert.equal(options.headers.authorization,undefined);
   if(mode==="redirect")return Response.redirect("https://example.org/");
   return new Response(mode==="missing"?"":'<meta property="og:description" content="Ingredienti:&#10;200 g pasta&#10;Procedimento:&#10;Cuoci &amp; servi">',{headers:{"Content-Type":"text/html"}});
 };
 const res={setHeader(){},status(code){this.code=code;return this},end(){},json(data){this.data=data}};
 await handler({method:"POST",headers:{authorization:"Bearer test"},body:{url}},res);
 return {...res,hits};
}
for(const host of ["www.facebook.com","www.instagram.com"])test(host,async()=>{
 const r=await run("https://"+host+"/reel/test");
 assert.equal(r.code,200);
 assert.deepEqual(splitRecipeCaption(r.data.caption),{ingredients:"200 g pasta",steps:"Cuoci & servi"});
});
for(const [mode,code,n] of [["denied",403,1],["redirect",422,2],["missing",422,2]])test(mode,async()=>{
 const r=await run("https://www.facebook.com/share/r/test",mode);
 assert.equal(r.code,code);assert.equal(r.hits.length,n);
});
test("host esterno",async()=>assert.equal((await run("https://instagram.com.example.org/")).code,400));
