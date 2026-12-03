export async function onRequestGet({request,env}) {
 const headers={"Content-Type":"application/json","Cache-Control":"no-store"};
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(!env.ODSAY_API_KEY)return reply({error:"not_configured"},503);
 const p=new URL(request.url).searchParams;
 const coords=["SX","SY","EX","EY"];
 if(coords.some(k=>!p.has(k)||!Number.isFinite(Number(p.get(k)))||Number(p.get(k))<(k.endsWith("X")?124:32)||Number(p.get(k))>(k.endsWith("X")?132:39)))return reply({error:"invalid_coordinates"},400);
 const q=new URLSearchParams(coords.map(k=>[k,p.get(k)]));q.set("apiKey",env.ODSAY_API_KEY);
 try{
 const res=await fetch("https://api.odsay.com/v1/api/searchPubTransPathT?"+q,{signal:AbortSignal.timeout(15000)});
 const data=await res.json();
 if(!res.ok||!Array.isArray(data.result?.path))return reply({error:"no_route"},502);
 return reply({paths:data.result.path.slice(0,3)});
 }catch{return reply({error:"provider_unavailable"},502);}
}