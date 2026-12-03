export async function onRequestGet({request,env}) {
 const headers={"Content-Type":"application/json","Cache-Control":"no-store"};
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(!env.ADMIN_PASSWORD||request.headers.get("Authorization")!==`Bearer ${env.ADMIN_PASSWORD}`)return reply({error:"관리자 인증 실패"},401);
 if(!env.CF_API_TOKEN||!env.CF_ACCOUNT_ID)return reply({error:"Cloudflare 통계 환경변수 미설정"},503);
 const now=Date.now(),day=86400000,kst=9*3600000,today=Math.floor((now+kst)/day)*day-kst;
 const query=`query($accountTag: string,$since: Time!,$until: Time!){viewer{accounts(filter:{accountTag:$accountTag}){rumPageloadEventsAdaptiveGroups(limit:1,filter:{datetime_geq:$since,datetime_lt:$until}){count}}}}`;
 async function count(start,end){const res=await fetch("https://api.cloudflare.com/client/v4/graphql",{method:"POST",headers:{Authorization:`Bearer ${env.CF_API_TOKEN}`,"Content-Type":"application/json"},body:JSON.stringify({query,variables:{accountTag:env.CF_ACCOUNT_ID,since:new Date(start).toISOString(),until:new Date(end).toISOString()}})});const data=await res.json();const rows=data.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups;if(!res.ok||data.errors?.length||!Array.isArray(rows))throw Error("Cloudflare 통계 조회 실패");return rows.reduce((sum,r)=>sum+Number(r.count||0),0);}
 const ranges=[[today,now],[today-day,today],[today-29*day,now]];
 const results=await Promise.allSettled(ranges.map(([a,b])=>count(a,b)));
 const values=results.map(r=>r.status==="fulfilled"?r.value:null);
 if(values.every(v=>v===null))return reply({error:"Cloudflare 통계 조회 실패: API 권한 및 수집 설정 확인 필요"},502);
 return reply({today:values[0],yesterday:values[1],monthly:values[2],metric:"page_loads",updatedAt:new Date(now).toISOString()});
}