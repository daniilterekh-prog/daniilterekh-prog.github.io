/* Coastal panoramas. This level of detail uses a local, rotated metric frame.
   The site anchors never move horizontally. Shore and context are artistic. */
(()=>{
'use strict';
// The same builder runs off the main thread or inline for file previews
// and browsers that block workers. Only typed geometry crosses back.
if(typeof document==='undefined'){
 importScripts('models.js?v=fast-coast-1');
 self.onmessage=({data})=>{
   const mesh=build(data);
   const buffers=[mesh.lanes,...Object.values(mesh.groups)];
   self.postMessage(mesh,buffers.map(a=>a.buffer));
 };
 return;
}
function buildAsync(input){
 if(!self.Worker||location.protocol==='file:')return build(input);
 return new Promise((resolve,reject)=>{
  const worker=new Worker('atlas/vista.js?v=fast-coast-2');
  const end=()=>{clearTimeout(timer);worker.terminate();};
  const timer=setTimeout(()=>{end();reject(Error('Panorama timeout'));},6500);
  worker.onmessage=e=>{end();resolve(e.data);};
  worker.onmessageerror=worker.onerror=e=>{e.preventDefault();end();reject(Error('Panorama worker'));};
  // Keep the source arrays available in case worker creation or execution fails.
  try{worker.postMessage(input);}catch(e){end();reject(e);}
 }).catch(()=>build(input));
}
// Stream the tiles together but build one city at a time. This bounds
// temporary allocations and frees other cores for the arrival animation.
let queue=Promise.resolve();
function enqueue(input){
 const job=queue.then(()=>buildAsync(input));
 queue=job.catch(()=>{});
 return job;
}
const waiting=new Map();
window.BarnCoast=data=>waiting.get(data.key)?.resolve(data);
function coastalData(key){
 if(waiting.has(key))return waiting.get(key).task;
 const el=document.createElement('script');
 const entry={};
 entry.task=new Promise((resolve,reject)=>{
  entry.resolve=resolve;
  el.onerror=el.onload=()=>reject(Error('Missing coast: '+key));
  entry.timer=setTimeout(el.onerror,24000);
 }).finally(()=>{
  clearTimeout(entry.timer);el.remove();waiting.delete(key);
 });
 waiting.set(key,entry);
 el.src='atlas/vista-'+key+'.js?v=coast-2';
 document.head.append(el);
 return entry.task;
}
let swatches;
function loadArt(bytes){
 if(!swatches)swatches=new Promise((resolve,reject)=>{
  const el=document.createElement('script');
  el.src='atlas/landscape.js';
  el.onload=()=>{
   const list=window.BarnLandscape;delete window.BarnLandscape;el.remove();
   resolve(Promise.all(list.map(str=>createImageBitmap(new Blob([bytes(str)],{type:'image/webp'})))));
  };
  el.onerror=()=>{el.remove();reject(Error('Landscape maps'));};
  document.head.append(el);
 }).catch(err=>{swatches=null;throw err;});
 return swatches;
}
window.BarnVista=async function(s,unpack,bytes){
 const art=loadArt(bytes);
 const data=coastalData(s.key);
 const geometry=data.then(async d=>{
  const [h,stone,salt,coast]=await Promise.all([unpack(d.relief),unpack(d.rock,Uint8Array),unpack(d.lakes,Uint8Array),unpack(d.coast)]);
  const {nx,ny}=d;
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++)h[j*nx+i]+=h[j*nx+i-1];
  const info={...d,relief:null,coast:null,lakes:null,rock:null};
  const mesh=await enqueue({d:info,h,stone,salt,coast});
  const terrain=terrainFor(info,h,coast,stone,salt);
  const look={...info,...mesh,...terrain,...surface(info,h,coast)};
  animate(look);
  return look;
 });
 const [vista,images]=await Promise.all([geometry,art]);
 vista.images=images;
 s.vista=vista;
};
function surface(d,h,coast){
 const {nx,ny,x0,y0,step,unit,cx,cy}=d;
 const angle=d.yaw*(Math.PI/180),cs=Math.cos(angle),sn=Math.sin(angle);
 const clip=(x,l,r)=>Math.max(l,Math.min(x,r));
 const mix=(a,b,t)=>a+(b-a)*t;
 function local(x,y){return [((x-cx)*cs+(y-cy)*sn)/unit,((y-cy)*cs-(x-cx)*sn)/unit];}
 function value(grid,x,y){
  const u=clip((x-x0)/step,0,nx-1.00001),v=clip((y-y0)/step,0,ny-1.00001);
  const a=u|0,b=v|0,i=a+b*nx;
  return mix(mix(grid[i],grid[i+1],u-a),mix(grid[i+nx],grid[i+nx+1],u-a),v-b);
 }
 const z=(x,y)=>value(h,x,y)*.1;
 const shore=x=>{const u=clip((x-x0)/step,0,nx-1.0001);return .1*mix(coast[u|0],coast[(u|0)+1],u%1);};
 const at=(x,y)=>z(...local(x,y));
 // Project waterfront icons onto the illustrated shoreline at their local
 // east-west coordinate. Site coordinates and measured distances use WGS84.
 const beachOffsets={'lazurny-beach':9,'yalta-beach':7,'alchak-beach':6,
   'yalta-promenade':26,'gorkogo':26};
 function landmark(id,point){
   const offset=beachOffsets[id];
   if(offset===undefined)return point;
   const [u]=local(...point),v=shore(u)+offset;
   return [cx+unit*(u*cs-v*sn),cy+unit*(u*sn+v*cs)];
 }
 return {at,z,local,landmark,shore,value};
}
function animate(look){
 const {sin,cos,abs}=Math;
 const fleet=look.fleet,poses=new Float32Array(8);
 look.tracks=new Float32Array(8);
 look.wakeTurn=new Float32Array(2);
 look.sailing=seconds=>{
   fleet.forEach(({x,y,r,rx,ry,speed},i)=>{
    const t=seconds*speed/abs(rx);
    const dx=rx*sin(t),dy=ry*(cos(t)-1);
    const vx=rx*cos(t),vy=-ry*sin(t);
    const length=Math.hypot(vx,vy);
    const ca=vx/length,sa=vy/length;
    poses.set([dx,dy,ca,sa],4*i);
    look.tracks.set([x+dx,y+dy,r*ca,r*sa],4*i);
    look.wakeTurn[i]=-r*rx*ry/(length*length*length);
   });
   return poses;
 };
}
// All four tiles use the same planar grid. Keep just the original height
// and classification samples for each city. Expand them into one staging
// buffer at activation. WebGL copies this synchronously in bufferData.
let grid;
function terrainFor({nx,ny,x0,y0,step},h,coast,stone,salt){
 const key=[nx,ny,x0,y0,step].join('/');
 if(!grid||grid.key!==key){
  const vertices=new Float32Array((nx+2)*(ny+2)*6);
  const indices=new Uint32Array((nx+1)*(ny+1)*6);
  let k=0,t=0;
  for(let j=-1;j<=ny;j++)for(let i=-1;i<=nx;i++){
   const f=k/6;
   vertices[k]=i<0?-15000:i===nx?15000:x0+i*step;
   vertices[k+1]=j<0?-15000:j===ny?15000:y0+j*step;
   k+=6;
   if(i<nx&&j<ny){
    const b=f+nx+2;
    indices[t++]=f;indices[t++]=f+1;indices[t++]=b;
    indices[t++]=b;indices[t++]=f+1;indices[t++]=b+1;
   }
  }
  grid={key,vertices,indices};
 }
 const {vertices,indices}=grid;
 function terrainVertices(){
  let k=0;
  for(let j=-1;j<=ny;j++){
   const row=Math.min(ny-1,Math.max(0,j))*nx;
   for(let i=-1;i<=nx;i++,k+=6){
    const ix=Math.min(nx-1,Math.max(0,i)),p=row+ix;
    vertices[k+2]=h[p]*.1;
    vertices[k+3]=vertices[k+1]-coast[ix]*.1;
    vertices[k+4]=salt[p]-122;
    vertices[k+5]=stone[p]/15;
   }
  }
  return vertices;
 }
 return {indices,terrainVertices};
}
function build({d,h,stone,salt,coast}){
 const {marks,pads,key}=d;
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs,deg=pi/180;
 const clip=(x,l,r)=>Math.max(l,Math.min(x,r));
 const mix=(a,b,t)=>a+(b-a)*t;
 const {value,z,shore}=surface(d,h,coast);
 const lake=(x,y)=>value(salt,x,y)-122;
 const groups={},fleet=[],look={groups,fleet};
 let seed=7181;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=arr=>arr[Math.floor(rnd()*arr.length)];
 const ivory=0xfff0d7,trav=0xeed6ae,stucco=0xf9dfba,teak=0xa57350,metal=0x5b483a,roof=0xb65a38,blue=0x284363;
 let motion=[0,0,0];
 function add(shape,x,y,z,w,d,h,c,a=0,kind=0){
  (groups[shape]??=[]).push(x,y,z+h*.5,w,d,h,(c>>16)/255,(c>>8&255)/255,(c&255)/255,kind,cos(a),sin(a),...motion);
 }
 const box=(...a)=>add('box',...a),post=(x,y,z,r,h,c,k=0)=>add('pole',x,y,z,r,r,h,c,0,k);
 function part(x,y,z,a=0){
  const ca=cos(a),sa=sin(a);
  return (shape,u,v,b,w,d,h,c,r=0,kind=0)=>add(shape,x+u*ca-v*sa,y+u*sa+v*ca,z+b,w,d,h,c,a+r,kind);
 }
 const taken=[];
 for(let i=0;i<pads.length;i++){
  const [x,y]=marks[i],[base,w,d,a]=pads[i];
  taken.push([x,y,w*.89,d*.9,a*deg]);
 }
 function occupied(x,y,margin=0){
  for(const [u,v,w,d,a] of taken){
   const dx=x-u,dy=y-v;
   if(abs(dx)>w+d+margin||abs(dy)>w+d+margin)continue;
   if(abs(dx*cos(a)+dy*sin(a))<w+margin&&abs(dy*cos(a)-dx*sin(a))<d+margin)return true;
  }
  return false;
 }
 const warm=[0xc0ae67,0x95ac66,0x9dac61,0xb9ac63,0x7d9958,0x8bad77,0x99a55d,0x929857];
 function tree(x,y,b,h,species=11,near=false){
   const angle=rnd()*pi*2,cy=species===12,palm=species===13,pine=species===10;
   const leaf=palm?0xd4c380:cy?pick([0x46673f,0x607347,0x5d7141]):species===19?0xff83a6:pick(warm);
   const radius=h*(palm?.89:cy?.199:pine?1.19:.985)*(.82+rnd()*.31);
   const tall=palm?.732:cy?.02:pine?.38:.197;
   if(near||palm)add('box',x,y,b-h*.14,h*.049,h*.049,h*(tall+.39),0x6a5036,angle,15);
   const n=palm?6:near?5:3;
   for(let j=0;j<n;j++){
    const a=angle+j*pi*2/n;
    const r=radius*(palm?.12:near?.132:.06);
    add(palm?'frond':near?'bough':'spray',x-r*sin(a),y+r*cos(a),b+h*(tall-.096+rnd()*.085),radius*(near&&!cy?.801:1.04),radius*(palm?.74:.93),h*(1.053-tall)*(.9+.15*rnd()),leaf,a,species===19?11:species);
   }
 }
 function palm(x,y,b,h){tree(x,y,b,h,13,true);}
 function lantern(x,y,b,h=6){
   post(x,y,b,.41,h,metal,14);post(x,y,b,.94,.97,metal);
   add('dome',x,y,b+h,1.42,1.42,1.36,0xffdb94,0,20);
   add('cone',x,y,b+h+1.23,1.84,1.84,.91,metal,0,14);
 }
 function gazebo(x,y,b,r=19){
   post(x,y,b-4,r*2.39,4.87,trav);post(x,y,b+.87,r*2.19,1,ivory);
   for(let i=0;i<12;i++){
    const a=i*pi/6,u=x+cos(a)*r*.87,v=y+sin(a)*r*.87;
    post(u,v,b+1.83,r*.107,r*1.04,ivory);
    post(u,v,b+1.83+r*.95,r*.162,r*.129,stucco);
   }
   post(x,y,b+r*1.05+1.86,r*2.19,r*.17,ivory);
   add('dome',x,y,b+r*1.22+1.84,r*1.99,r*1.99,r*.344,trav);
 }
 function pier(x,y,a,len,w,moored=true){
   const B=part(x,y,3,a);
   B('box',0,-len/2,-1.7,w,len,1.67,0x916f4c,0,7);
   for(const side of [-1,1]){
    B('box',side*w*.47,-len/2,-.53,.61,len,.78,ivory);
    for(let i=0;i<len;i+=8){
     B('pole',side*w*.464,-i,-4.76,.87,.87,i%4===0?5.95:5.25,metal,0,15);
     if(i%24===0){
      B('pole',side*w*.464,-i,0,.32,.32,4.5,metal);
      B('pole',side*w*.464,-i,4.5,.91,.91,1.28,ivory,0,20);
     }
    }
   }
   if(moored)for(let i=0;i<3;i++){
    const v=-len*.28-i*len*.263;
    B('hull',14.2,v,-3.69,23,6,3.8,ivory,-.27);
    B('hull',14.2,v,-.15,21,5.75,.65,0x383c42,-.27);
    B('box',14.4,v,.36,13,4.54,1.3,ivory,-.27);
    B('box',14.4,v,1.56,9,3.81,1.45,0x365568,-.27);
    B('box',14.4,v,3,9.3,3.99,.45,ivory,-.27);
   }
 }
 // Hull, fittings and sails turn as one. The water shader receives the
 // same position and tangent, plus signed curvature for the foam.
 function yacht(x,y,r,rx,ry,speed){
   const motor=fleet.length===1;
   motion=[x,y,fleet.push({x,y,r,rx,ry,speed})];
   const B=part(x,y,0);
   function draw(shape,u,v,h,w,d,l,c,k=23){
    B(shape,u*r,v*r,h*r,w*r,d*r,l*r,c,0,k);
   }
   const pearl=0xfffaf0,glass=0x203f50,navy=0x142f41;
   draw('hull',0,0,-.045,1,.265,.123,navy);
   draw('hull',0,0,.062,1.008,.268,.044,pearl);
   draw('hull',0,0,.105,.982,.254,.015,0xcd9d6c);
   draw('box',-.494,0,.041,.092,.183,.022,teak,7);
   for(const side of [-1,1]){
    draw('box',-.156,.118*side,.125,.64,.008,.008,pearl);
    for(let i=0;i<5;i++)draw('pole',.154-i*.148,.118*side,.107,.006,.006,.023,pearl);
    draw('box',-.169,.133*side,.078,.395,.009,.019,glass);
   }
   if(motor){
    draw('hull',-.056,0,.117,.658,.218,.088,pearl);
    draw('hull',-.052,0,.192,.61,.215,.062,glass);
    draw('hull',-.096,0,.254,.603,.221,.028,pearl);
    draw('hull',-.073,0,.282,.302,.172,.051,glass);
    draw('hull',-.119,0,.333,.341,.181,.026,pearl);
    draw('box',.337,0,.128,.148,.154,.034,0xe7d5ba);
    draw('pole',-.162,0,.35,.018,.018,.105,pearl);
    draw('oval',-.162,0,.411,.086,.055,.048,pearl);
   }else{
    draw('hull',-.064,0,.12,.513,.199,.037,pearl);
    draw('hull',-.07,0,.155,.454,.19,.05,glass);
    draw('hull',-.077,0,.202,.448,.188,.021,pearl);
    draw('box',-.362,0,.123,.131,.148,.032,0x956a46,7);
    draw('pole',.048,0,.124,.012,.012,1.129,pearl);
    draw('box',-.187,0,.241,.494,.014,.017,navy);
    draw('sail',-.193,0,.262,.46,.172,.964,0xfffcf4,22);
    draw('jib',.278,0,.171,.414,.134,.984,0xf9eed7,22);
    draw('box',-.008,0,1.216,.108,.007,.034,0x964739);
   }
   motion=[0,0,0];
 }
 function breakwater(x,y,angle,n,r){
   for(let j=0;j<n;j++){
     const d=angle+.53*(rnd()-.5),u=x+(rnd()-.5)*r*1.28+cos(angle)*j*r*.256,v=y+sin(angle)*j*r*.256+(rnd()-.5)*r*1.72;
     const w=r*(.33+.94*rnd());
     add('crag',u,v,-w*.31,w,w*(.76+rnd()*.53),w*(.51+.91*rnd()),0xe4c49b,d,18);
   }
 }
 // Sweeping parallel terraces along the waterfront. All lamps, piers, trees
 // and balustrades cast shadows in the same pass as the apartments.
 const south=key==='yalta',fort=key==='sudak',spa=key==='saki',west=key==='evpatoria';
 const left=fort?-383:south?-849:-1152,right=fort?411:south?790:1160;
 for(let x=left,i=0;x<right;x+=9,i++){
   const sy=shore(x);
   const a=Math.atan((shore(x+5)-shore(x-5))*.1);
   const L=9.18/cos(a),b=south?9.8:7.33;
   const B=part(x,sy+31,b,a);
   B('box',0,0,-12,L,21,12,0xe1c49b,0,16);
   B('box',0,0,0,L,21,.44,0xf2d9b4,0,6);
   B('box',0,17,-2.14,L,13.7,2.38,0x766c60);
   B('box',0,10.76,.18,L,.94,.33,ivory);
   B('box',0,23.5,.21,L,.88,.29,ivory);
   if(i%2===0)B('box',0,17,.248,4.1,.37,.09,ivory);
   if(south){
    B('box',0,-14.2,-11,L,9.3,11.44,trav,0,16);
    B('box',0,-18.68,.46,L,1.14,.42,ivory);
    B('box',0,-18.68,2.04,L,.45,.28,ivory);
    for(let n=-3;n<=3;n+=1.5)B('pole',n,-18.64,.77,.44,.44,1.34,ivory);
   }else{
    for(let j=0;j<4;j++)B('box',0,-11.1-j*.97,-4,L,1.28,4-j*.51,ivory);
    if(i%4!==0){
     for(let q of [-1,1])B('box',q*2.07,-21,-3.99,1.84,4.1,.52,ivory,a);
     B('pole',0,-20,-4,.187,.187,6.17,teak);
     B('cone',0,-20,1.96,5.63,5.63,1.27,i%5?ivory:0xd9a475);
    }
   }
   if(i%2===1){
    palm(x-5*sin(a),sy+31+5*cos(a),b+.38,16+rnd()*9);
    B('box',0,5,.47,6.47,4.6,.47,0x706b3b);
    B('box',0,1.85,.49,3.8,1.07,.72,teak,0,7);
   }
   if(i%2===0)lantern(x+6*sin(a),sy+31-6*cos(a),b+.4,7.53);
   if(i%5===1){
    B('box',0,-1.34,.46,7,5.42,3.33,teak,0,7);
    B('box',0,-4.06,1.47,6,.35,1.96,0x59493b);
    B('hip',0,-1.34,3.76,9.64,7.89,2.34,ivory);
   }
   if((i*37)%11<4){
    const facing=i%2?a:a+Math.PI;
    const walkers=i%4?2:1;
    for(let n=0;n<walkers;n++){
     const u=n*2.35-1,v=-8.44+(i%3)*.52+.78*n;
     self.BarnPedestrian(add,x+u*cos(a)-v*sin(a),sy+31+u*sin(a)+v*cos(a),b+.45,
       facing+(n?.47:0),d.scale*(.94+.07*sin(i*3+n)),i+n*7);
    }
   }
   if(i%3===0)tree(x,sy+59,z(x,sy+59)-.2,6+rnd()*6,11,true);
   if(i%9===1)tree(x,sy+58,z(x,sy+58),19,19,true);
 }
 if(south){
   pier(-428,shore(-428)+12,.26,116,12);
   pier(-318,shore(-318)+15,.12,71,8,false);
   pier(-74,shore(-74)+18,-.17,66,8,false);
   pier(552,shore(552)+18,.33,77,8);
   breakwater(166,-148,-.26,23,23);breakwater(284,-170,.32,17,14);
   breakwater(563,-102,-.11,21,21);breakwater(-616,-293,.41,18,11);
   gazebo(-159,shore(-159)+23,10,17);
   yacht(318,-298,53,-148,93,8.2);yacht(-126,-305,39,132,88,9.8);
 }else if(fort){
   pier(-239,shore(-239)+24,-.26,75,9,false);
   pier(49,shore(49)+25,.09,68,7,false);
   pier(316,shore(316)+28,.29,71,7,false);
   breakwater(-548,-289,.37,31,23);breakwater(391,-221,-.48,28,21);
   breakwater(548,-271,.26,17,23);breakwater(472,-329,.04,9,10);
   yacht(167,-305,53,-137,91,7.8);yacht(-262,-329,39,94,77,9.1);
 }else if(west){
   pier(-376,shore(-376)+18,-.21,88,10);pier(-296,shore(-296)+23,-.33,122,10);pier(277,shore(277)+19,.27,81,8,false);
   pier(-196,shore(-196)+19,-.216,139,17,false);
   pier(-219,-357,-1.422,201,13,false);
   breakwater(-431,-390,.114,76,11);
   gazebo(-231,-370,4.82,14);
   post(-199,-365,-2,19,7,trav);post(-199,-365,5,11,15,ivory);
   post(-199,-365,20,13,2,metal);post(-199,-365,22,8,7,roof);add('cone',-199,-365,29,12,12,4,0xa74128);
   yacht(172,-315,54,-125,91,8.3);yacht(419,-227,40,103,71,9.2);
 }else{
   pier(155,shore(155)+16,-.21,79,9,false);
   yacht(-289,-370,53,112,85,7.7);yacht(-22,-400,38,-80,74,8.7);
 }
 if(fort){
   // Weathered spurs below the citadel and the cape.
   for(let j=0;j<175;j++){
    const x=(j%2?-1:1)*(438+rnd()*203),y=shore(x)+rnd()*129+3;
    const r=7+rnd()*21,b=z(x,y);
    const h=r*(.71+rnd()*.48),turn=-1.24+rnd()*3.92;
    if(j%4===0||y<shore(x)+33)add('crag',x,y,b-h*.77,r*1.25,r*.96,h,0xc7b392,turn,18);
   }
 }
 // Waterfront special buildings and landmarks.
 function tower(x,y,b,w,d,r,angle){
   const B=part(x,y,b,angle);
   B('box',0,0,-94,w,d,r+94,0xe7bd88,0,16);
   B('box',0,0,r-4,w+1.9,d+1.9,4.11,0xf0cd9d,0,16);
   for(const dir of [-1,1]){
    for(let i=0;i<5;i++){
     B('box',dir*(w*.5-1.6),d*(i-2)*.207,r,3.6,d*.121,3.8,0xf2ce96);
     B('box',w*(i-2)*.201,dir*(d*.5-1.64),r,w*.107,3.5,3.8,0xe7c490);
    }
    for(let j=-1;j<=1;j++){
     B('box',j*w*.223,dir*(d*.5+.14),r*.62,1.17,.54,4.93,0x302924);
     B('box',dir*(w*.5+.14),j*d*.221,r*.62,.54,1.16,4.93,0x312720);
    }
   }
 }
 if(fort){
   const chain=[[-596,66],[-541,44],[-505,-9],[-463,-78],[-380,-77],[-333,-28],[-385,58]];
   let prev;
   for(const [x,y] of chain){
    const b=z(x,y);
    tower(x,y,b,33,34,x===-505?65:39,.176);
    if(prev){
     const [u,v]=prev,a=Math.atan2(y-v,x-u),n=Math.ceil(Math.hypot(x-u,y-v)/5.5);
     for(let j=0;j<n;j++){
      const X=mix(u,x,j/n),Y=mix(v,y,j/n);
      box(X,Y,z(X,Y)-52,6.68,9.24,j%2?74:77,0xeaca9a,a,16);
     }
    }
    prev=[x,y];taken.push([x,y,56,52,0]);
   }
   post(-504,-9,z(-505,-9)+61,1.29,30,metal);
   box(-496,-9,z(-505,-9)+79,19,.91,12,0xa5442c);
 }
 if(west){
   const [x,y]=marks[2],b=z(x,y);
   taken.push([x,y,74,57,.09]);
   box(x,y,b-9,131,101,10,0xdbc69e,0,6);
   box(x,y,b,77,62,38,stucco,0,16);
   box(x,y,b+35,81,66,3,ivory);
   post(x,y,b+38,54,9,0xddc796);
   add('dome',x,y,b+47,55,55,25,0x66757c,0,17);
   post(x,y,b+71,.83,7,metal);
   for(const sign of [-1,1]){
     const u=x+sign*44,v=y+9;
     post(u,v,b,11.2,11,trav);post(u,v,b+11,8.35,57,stucco);post(u,v,b+64,12.88,4,ivory);
     post(u,v,b+68,7,18,trav);add('cone',u,v,b+85,8.46,8.46,23,0x526372);
   }
   for(let j=-2;j<=2;j++){
    const u=x+j*14.89,v=y-40;
    add('dome',u,v,b+23,16.9,17,10.4,0x65727d,0,17);
    add('arch',u,v,b+12,14.9,14,12,trav);
    post(u-7.35,v-5,b,2.56,13,ivory);
   }
 }
 if(spa||south){
   const [x,y]=marks[spa?2:3],b=z(x,y)+(south?31:1),r=spa?27:24;
   taken.push([x,y,62,53,0]);
   post(x,y,b-51,r*3.67,52.3,0xe8cda1);
   post(x,y,b+1.29,r*3.22,.47,0x758139,9);
   gazebo(x,y,b+2,r);
   for(let i=0;i<23;i++){
    const a=pi*.05+i*.13,u=x+r*1.65*cos(a),v=y+r*1.65*sin(a);
    tree(u,v,b+1,19+rnd()*14,i%4===0?19:i%2?12:11,true);
   }
 }
 const streets=[];
 // Landscape roads hug the contours. Each segment has a bevelled stone kerb.
 const lanes=[];
 function triangle(a,b,c,color){
   for(const p of [a,b,c])lanes.push(...p,(color>>16)/255,(color>>8&255)/255,(color&255)/255);
 }
 function ribbon(a,b,c,d,color){triangle(a,b,c,color);triangle(a,c,d,color);}
 function route(fn,start,end,width){
  let old=null;
  for(let t=start;t<end;t+=3.83){
   const [x,y]=fn(t),alt=z(x,y);
   if(y<shore(x)+54||lake(x,y)<7||occupied(x,y,3)||alt>139||value(stone,x,y)>6||fort&&abs(x)>347&&y<155){old=null;continue;}
   const [x1,y1]=fn(t-.2),[x2,y2]=fn(t+.2);
   const length=Math.hypot(x1-x2,y1-y2),nx=(y1-y2)/length,ny=(x2-x1)/length;
   const lane=width*.5,edge=lane+1.53;
   const height=(z(x+edge*nx,y+edge*ny)+z(x-edge*nx,y-edge*ny)+3*alt)*.20+1.2;
   if(old&&Math.abs(old.height-height)>3.1){old=null;continue;}
   const pt=(d,h=0)=>[x+nx*d,y+ny*d,height+h];
   if(old){
     const q=old.pt;
     ribbon(q(-lane),q(lane),pt(lane),pt(-lane),0x554f49);
     if(streets.length%2)ribbon(q(-.17,.085),q(.17,.085),pt(.17,.085),pt(-.17,.085),ivory);
     for(const side of [-1,1]){
       let a=side*lane,b=side*edge;
       ribbon(q(a),q(b,.17),pt(b,.17),pt(a),0xdbc69e);
       ribbon(q(b,.17),q(b,-8),pt(b,-8),pt(b,.17),0xb49269);
     }
   }
   streets.push([x,y,width*.5+1.8]);
   old={pt,height};
  }
 }
 route(x=>[x,shore(x)+137+35*sin(x*.01)],-846,860,11.31);
 if(!spa)route(x=>[x,shore(x)+277+43*sin(x*.012+.28)],-825,909,10.3);
 for(let i=-3;i<=3;i++)route(y=>[i*241+sin(y*.013+i)*81+i*24,y],-280,620,9.3);
 if(spa)route(t=>[348+122*cos(t*.027),419+112*sin(t*.027)],0,233,6.34);
 look.lanes=new Float32Array(lanes);
 const roadsByCell=new Map();
 for(const p of streets){
   const cell=(Math.floor(p[0]/40)+Math.floor(p[1]/40)*128);
   if(!roadsByCell.has(cell)) roadsByCell.set(cell,[]);
   roadsByCell.get(cell).push(p);
 }
 function onRoad(x,y,r){
   const cell=Math.floor(x/40)+Math.floor(y/40)*128;
   for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
    const set=roadsByCell.get(cell+i+128*j);
    if(set)for(const [a,b,w] of set)if(abs(a-x)<w+r&&abs(b-y)<w+r)return true;
   }
   return false;
 }
 function villa(x,y,w,d,h,a,type){
  const b=z(x,y),B=part(x,y,b,a),levels=Math.max(2,Math.round(h/3.45));
  const color=pick([0xfceed7,0xfff6df,0xf9ddb3,0xf4debc,0xfdf4e6,0xf9f0e2]);
  const tiles=pick([0xbf5831,0xc26239,0xb85331,0xc87346,0xca8157,0x915445]);
  const n=type===2?4:levels,H=n*3.45;
  B('box',0,0,-13,w,d,H+13,color,0,1);
  B('box',0,0,H-.42,w+1.43,d+1.33,.68,ivory);
  B('box',0,0,H-.81,w+.73,d+.8,.37,0x997552);
  if(type===0||type===2){
    B(w/d>1.3?'hip':'roof',0,0,H+.23,w+1.31,d+1.29,d*.253,tiles,0,4);
    B('box',w*.21,d*.18,H+.7,1.53,1.07,d*.26,color);
    if(type===0&&rnd()<.63){
     const sign=rnd()<.5?-1:1;
     B('box',sign*w*.23,-d*.442,-5,w*.399,d*.468,H+5.33,ivory,0,1);
     B('hip',sign*w*.23,-d*.442,H+.33,w*.43,d*.48,d*.132,tiles,pi*.5,4);
    }
  }else{
    B('box',0,0,H+.24,w-.26,d-.26,.18,0xc4b59f,0,6);
    B('box',0,d*.08,H+.35,w*.52,d*.47,2.77,color,0,1);
    B('box',0,d*.08,H+3.12,w*.55,d*.54,.39,ivory);
    B('box',0,-d*.49,H+.28,w,.44,.74,ivory);
    for(let i=1;i<=n;i++){
     B('box',0,-d*.52,i*3.45-.29,w+1.34,d*.27,.49,ivory);
     if(i!==n)B('box',0,-d*.65,i*3.45+.13,w+.97,.165,.92,0x505751,0,8);
    }
  }
  if(type===2){
   const count=Math.ceil(w/5.32);
   B('box',0,-d*.52,-4,w,3.98,12.8,0x47372b);
   B('box',0,-d*.63,8.52,w+1.52,5.51,.59,ivory);
   for(let j=0;j<count;j++){
    const u=w*((j+.5)/count-.5);
    B('arch',u,-d*.7,5.17,w/count+.08,1.93,3.35,color);
    B('box',u-w/count*.5,-d*.7,-4,.79,1.88,9.27,ivory);
   }
   B('box',w/2,-d*.7,-4,.8,1.87,9.3,ivory);
  }
  if(y<291){
   for(const side of [-1,1]){
    B('box',side*(w*.5-.24),-d*.5,-3,.96,.91,H+3,ivory);
    if(type!==2)B('box',side*w*.264,-d*.5,H-3.52,w*.256,2.14,.36,ivory);
   }
  }
 }
 // A colonnaded sea front, with raised porticoes and a lookout.
 function portico(x,y,angle,n,belfry){
   const b=z(x,y),B=part(x,y,b,angle);
   const length=n*9;
   B('box',0,0,-13,length,22,28.3,ivory,0,1);
   B('hip',0,0,15.78,length+2.7,23.71,7.23,0x927966,0,4);
   B('box',0,0,14.55,length+2.86,23.32,1.43,ivory);
   B('box',0,-15,10.46,length+1.6,10.42,1.41,trav);
   B('box',0,-14,11.86,length+2.5,12,.64,ivory);
   B('box',0,-11,-7,length,.8,17.4,0x4e3b30);
   for(let j=0;j<n;j++){
     const x=9*(j+.5-n*.5);
     B('arch',x,-17.94,5.49,9.12,3,5.17,ivory);
     const u=x-4.5;
     B('box',u,-17.91,-8.22,1.58,2.88,14,ivory);
     B('box',u,-17.91,5,2.55,3.32,1.23,trav);
     B('box',x,-11.71,14.88,1.17,1.17,2.25,ivory);
     if(j===n-1)B('box',x+4.5,-17.91,-8.22,1.58,2.88,14,ivory);
   }
   const pos=n*2.35;
   if(belfry){
     B('box',pos,0,14,13,13,20,trav,0,16);
     for(const z of [22,30,34,41])B('box',pos,0,z,14.85,14.85,1.03,ivory);
     B('box',pos,0,34,10,10,7,0x6a4e39);
     for(let i=0;i<4;i++)for(let j of [-1,1]){
       B('pole',pos+5.59*j,3.63*(i-1.5),34,1.13,1.13,7.93,ivory);
       B('pole',pos+3.63*(i-1.5),5.59*j,34,1.13,1.13,7.93,ivory);
     }
     B('dome',pos,0,42,13.2,13.2,7.81,0xcfac69);
     B('pole',pos,0,49,.97,.97,4.8,0xa87534);
   }
   taken.push([x,y,length*.51,20,angle]);
 }
 if(south){
   for(const [x,n,w] of [[-386,9,false],[-249,10,true],[-124,7,false],[43,8,false]]){
     const y=shore(x)+75;
     portico(x,y,Math.atan((shore(x+8)-shore(x-8))/16),n,w);
   }
   // Retaining arcade across the eastern terrace.
   const ax=427,ay=-68,level=74;
   for(let i=-6;i<=6;i++){
     const x=ax+i*18,y=ay+i*1.55;
     box(x,y,level-73,18.55,17,73,0x806447,.086,16);
     box(x-8,y-10,level-69,3.47,6.1,58,trav,.086,16);
     add('arch',x,y-10,level-14.4,18.24,6.1,14.5,trav,.086,16);
     box(x,y-10,level,18.36,8,1.37,ivory,.086,16);
     if(i%2===0)tree(x,y,level,15,12,true);
   }
   for(let j=0;j<79;j++){
    const x=246+4.85*j,y=shore(x)+72+17*sin(j*.26);
    if(j%4===0)tree(x,y,z(x,y),20+rnd()*17,12,true);
    else tree(x,y,z(x,y)-2,10+rnd()*11,j%8===2?19:10,true);
   }
 }
 if(fort)portico(-258,shore(-258)+79,.193,8,true);
 if(west)portico(-86,shore(-86)+75,.141,10,true);
 if(spa)portico(113,shore(113)+77,-.365,9,true);
 // Keep open garden approaches to the sea in front of the coastal sites.
 const beachFront=(x,y)=>!south&&marks.slice(0,pads.length).some(([u,v],i)=>
     y<v&&Math.abs(x-u)<pads[i][1]*.83);
 // Promenade hotels and arcades.
 for(let x=left+27;x<right-16;){
  const w=32+rnd()*26,d=21+rnd()*8;
  const y=shore(x)+(south?72:79);
  if(!beachFront(x,y)&&!occupied(x,y,w*.46)&&lake(x,y)>d&&z(x,y)<48){
    const a=Math.atan((shore(x+10)-shore(x-10))*.05);
    villa(x,y,w,d,20.7,a,rnd()>.38?2:1);
    taken.push([x,y,w*.51,d*.66,a]);
  }
  x+=w+6+rnd()*14;
 }
 // Villas and apartments, with setbacks for public spaces and the mapped residences.
 const lots=[];
 const density=west?1230:spa?741:832;
 for(let i=0;i<density*6;i++){
  const x=(rnd()-.5)*2080,y=-204+rnd()*1051;
  const b=z(x,y);
  if(y-shore(x)<72||lake(x,y)<27||b>174||b<4||value(stone,x,y)>5||fort&&y<173&&abs(x)>347)continue;
  const w=23+rnd()*26,depth=w*(.47+rnd()*.28);
  if(Math.abs(z(x-w*.5,y)-z(x+w*.5,y))>9||Math.abs(z(x,y-depth*.5)-z(x,y+depth*.5))>8)continue;
  if(beachFront(x,y)||occupied(x,y,w*.59)||onRoad(x,y,w*.41))continue;
  const corners=[z(x-w*.52,y-depth*.56),z(x+w*.52,y-depth*.56),z(x+w*.52,y+depth*.56),z(x-w*.52,y+depth*.56)];
  if(Math.max(...corners)>b+6||Math.min(...corners)<b-8)continue;
  if(spa&&x<50&&y>95&&rnd()<.69)continue;
  const a=.31*sin(x*.009+y*.006)+.51*(rnd()-.5);
  const type=rnd()< (spa?.49:west?.27:.386)?1:0;
  const height=Math.round(2.67+rnd()*(type?5.56:2.44))*3.45;
  taken.push([x,y,w*.56,depth*.64,a]);lots.push([x,y,w,depth,height,a,type]);
  if(lots.length>=density)break;
 }
 for(const v of lots) villa(...v);
 for(const [x,y,w,d,h,a] of lots){
  for(let i=0;i<4;i++){
   const t=a+pi*.5*i+.42,u=x+cos(t)*(w*.64+2.3),v=y+sin(t)*(d*.74+4);
   if(lake(u,v)>9&&v>shore(u)+51&&!onRoad(u,v,1.1))
    tree(u,v,z(u,v)-1,10+rnd()*14,i===0?12:rnd()>.941?19:rnd()>.68?10:11,v<115);
  }
 }
 // A belt of evergreen crowns and a more open fringe on the rocks.
 for(let i=0;i<(fort||south?26400:21100);i++){
  const x=(rnd()-.5)*2380,y=rnd()*1400-309;
  const b=z(x,y),ds=y-shore(x);
  if(ds<52||lake(x,y)<3||b<4||b>277||value(stone,x,y)>8||occupied(x,y,2.1)||onRoad(x,y,.8))continue;
  if(y>540&&rnd()<.33)continue;
  if(spa&&y>736&&rnd()<.63)continue;
  const kind=rnd(),h=y>603?7+rnd()*10:8+rnd()*15;
  tree(x,y,b-1.42,h*(kind<.24?1.87:.92),kind<.24?12:kind<.261?19:kind<.52?10:11,y<196&&abs(x)<771);
 }
 if(south||fort){
  for(let i=0;i<563;i++){
   const x=(rnd()-.5)*2090,y=rnd()*1190-310,b=z(x,y);
   if(y<shore(x)+6||value(stone,x,y)<9||b<70||occupied(x,y,26))continue;
   const r=12+rnd()*24;
   add('crag',x,y,b-r*.64,r,r*(.66+rnd()*.37),r*(.73+rnd()*.71),0xe2c29c,rnd()*1.23-.67,18);
  }
 }
 if(spa||west){
  for(let i=0;i<810;i++){
   const x=(rnd()-.5)*1750,y=120+rnd()*621;
   if(abs(lake(x,y)-5)>17)continue;
   tree(x,y,z(x,y),4+rnd()*7,11);
  }
 }
 for(const [k,v] of Object.entries(groups))groups[k]=new Float32Array(v);
 return look;
}
})();