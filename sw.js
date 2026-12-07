
const CACHE_NAME="koreaveloa-offline-v65";

const BASE_FILES=[
 "./",
 "./index.html",
 "./manifest.json",
 "./icon-192.png?v=4",
 "./icon-512.png?v=4",
 "./koreaveloa-logo%20(1).png",
 "./apple-touch-icon.png?v=4"
];

self.addEventListener("install",event=>{
 event.waitUntil(
  caches.open(CACHE_NAME)
  .then(async cache=>{

   await Promise.allSettled(["./","./index.html","./manifest.json"].map(path=>cache.add(new Request(path,{cache:"reload"}))));

   await Promise.allSettled(
    BASE_FILES.slice(3).map(
     file=>cache.add(file)
    )
   );

   await self.skipWaiting();
  })
 );
});

self.addEventListener("activate",event=>{
 event.waitUntil(
  caches.keys().then(async keys=>{

   await Promise.all(
    keys.filter(key=>
     key.startsWith("koreaveloa-offline-")&&
     key!==CACHE_NAME
    ).map(key=>caches.delete(key))
   );

   await self.clients.claim();
  })
 );
});

self.addEventListener("fetch",event=>{

 const request=event.request;

 if(request.method!=="GET")return;

 const url=new URL(request.url);

 if(url.origin!==self.location.origin)return;

 if(request.mode==="navigate"){
  if(url.pathname!=="/" && url.pathname!=="/index.html")return;

  event.respondWith(
   (async()=>{

    const cache=await caches.open(CACHE_NAME);

    try{

     const response=await fetch(request,{cache:"no-store"});

     if(response.ok && (response.headers.get("content-type")||"").includes("text/html")){
      await cache.put(
       "./index.html",
       response.clone()
      );
     }

     return response;

    }catch(error){

     return await cache.match("./index.html")||
     await cache.match("./")||
     new Response("Offline",{
      status:503
     });
    }
   })()
  );

  return;
 }

 const allowed=[
  "image","style","script","font","manifest"
 ];

 if(!allowed.includes(request.destination))return;

 event.respondWith(
  (async()=>{

   const cache=await caches.open(CACHE_NAME);

   try{

    const cached=await cache.match(request);
    if(cached && ["image","font"].includes(request.destination))return cached;
    const response=await fetch(request,{cache:"no-cache"});

    if(response.ok){
     await cache.put(
      request,
      response.clone()
     );
    }

    return response;

   }catch(error){

    return await cache.match(request)||
    new Response("",{
     status:503
    });
   }
  })()
 );
});
