// Figures are built in metres in each terrace's local frame. Promenades use
// the same proportions and wardrobe in the enlarged city model.
self.BarnPedestrian=function(put,x,y,z,a,k,i){
 const c=Math.cos(a),s=Math.sin(a);
 const skin=[0xc88456,0xefaf7d,0xbd7755,0xe3aa83][i%4];
 const hair=[0x473633,0x96623f,0x29221e,0x4c3730,0xb29065][i%5];
 const top=[0xf6e5cb,0x1e4352,0xc96a49,0xf5ebdf,0x558a91,0x995443,0xf9eedf,0x38435a][i%8];
 const pants=[0x485261,0xc8ad85,0xfbf0d7,0x325263,0x603e39][i%5];
 const skirt=i%3===0,step=i%2?.105:.042;
 function form(u,v,b,w,d,h,color){
  put('oval',x+k*(u*c-v*s),y+k*(u*s+v*c),z+k*b,k*w,k*d,k*h,color,a);
 }
 for(const side of [-1,1]){
  const off=step*side;
  form(.05+off,side*.104,0,.248,.111,.103,0x493932);
  form(off*.78,side*.104,.065,.132,.122,.493,skirt?skin:pants);
  form(off*.26,side*.10,.387,.18,.174,.566,skirt?top:pants);
  form(-off*.44,side*.22,1.027,.129,.125,.367,top);
  form(-off*.68,side*.229,.778,.091,.096,.337,skin);
 }
 if(skirt)form(0,0,.49,.344,.476,.58,top);
 form(0,0,.753,.311,.444,.683,top);
 form(.02,0,1.351,.145,.154,.162,skin);
 form(.022,0,1.426,.223,.201,.276,skin);
 form(-.017,0,1.532,.224,.219,.206,hair);
 if(i%5===2)form(.035,0,1.636,.429,.417,.047,0xeabf8e);
};
/* Hand-built parametric architectural impressions from the six catalogue renders.
   All model positions are derived from mapProjects, including both Yalta addresses. */
self.BarnAtlasModels = function(s) {
 'use strict';
 const {coord,altitude,key,trees,blocks}=s;
 const overview=key==='crimea',groups=s.groups={},pi=Math.PI;
 let seed=127;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=arr=>arr[Math.floor(rnd()*arr.length)];
 const limestone=0xffe6c1,ivory=0xfff2d6,plaster=0xeedbb9,rail=0x9c9b8b,
       bronze=0x95623c,glass=0x183744,blue=0x204763,green=0x4c6324;
 const crowns=[0x3c5723,0x596c2d,0x74813c,0x354a21,0x637437,0x82853a,0x33481f];
 let pivot=null,anchor=null,lod=0;
 function add(shape,x,y,z,w,d,h,color,angle=0,kind=0){
  // A close camera can skip the city beyond its haze and shadow range.
  let zone=0;
  if(!overview){
    zone=1;
    const pos=pivot||anchor;
    for(let i=0;i<projects.length;i++){
     const d=projects[i].pos;
     if(Math.abs((pos?pos[0]:x)-d[0])<1460&&Math.abs((pos?pos[1]:y)-d[1])<1460){
       zone=2+i;break;
     }
    }
  }
  const k=(pivot?2:1)+'/'+shape+'/'+lod+'/'+zone;
  (groups[k]??=[]).push(x,y,z+h*.5,w,d,h,(color>>16)/255,(color>>8&255)/255,(color&255)/255,kind,Math.cos(angle),Math.sin(angle),...(pivot||anchor||[0,0,0]));
 }
 const box=(...a)=>add('box',...a);
 const accents=[0xc9d2b5,0xa9b8a4,0xcac288,0xa9b687,0x939d75,0xc4ca97,0xe3d39c];
 function plant(draw,x,y,z,h,species,rich=true){
  if(!pivot)anchor=[x,y,z];
  if(!pivot&&roadway(x,y))return;
  const cypress=species===12,palm=species===13,pine=species===10;
  const w=h*(cypress?.24:palm?.68:pine?1.12:.9)*(.87+.25*rnd());
  const a=rnd()*pi*2,tall=palm?.76:cypress?.095:pine?.52:.32;
  const blossom=species===11&&rich&&((x*3.71+y*5.31)%19+19)%19<1.53;
  const color=blossom?0xff739b:palm?0xbdc78b:cypress?pick([0x959e83,0x747c6a,0x829685]):pick(accents);
  const girth=h*(palm?.041:cypress?.029:.037);
  if(rich)draw('pole',x,y,z-h*.12,girth,girth,h*(tall+.28),0x897157,a,15);
  else draw('box',x,y,z-h*.21,girth*1.35,girth*1.35,h*(tall+.5),0x6c5744,a,15);
  if(palm){
   for(let i=0;i<7;i++){
    const t=a+2*pi*i/7;
    draw('frond',x-Math.sin(t)*w*.15,y+Math.cos(t)*w*.15,z+h*(.68+.047*rnd()),w*.89,w*.79,h*(.29+rnd()*.14),color,t,13);
   }
   return;
  }
  if(!rich){
   for(let i=0;i<3;i++)draw('spray',x,y,z+h*(tall-.06),w,w*(cypress?.54:1.04),h*(1.12-tall),color,a+2.094*i,species);
   return;
  }
  if(cypress){
   for(let i=0;i<9;i++){
    const t=a+i*2.4,f=i/9;
    draw('bough',x+Math.cos(t)*w*.08,y+Math.sin(t)*w*.08,z+h*(.085+f*.654),w*(1.-f*.54),w*.58,h*(.38-f*.07),color,t,species);
   }
   return;
  }
  for(let i=0;i<8;i++){
   const t=a+2.4*i,r=w*(.286-i*.023),v=h*(tall+.106+i*.025+rnd()*.109);
   const dx=Math.cos(t)*r,dy=Math.sin(t)*r;
   if(i<5)draw('stem',x+dx*.5,y+dy*.5,z+h*tall*.72,r,h*.34,v-h*tall*.72,0x76604a,t,15);
   const bh=h*(pine?.383:.51)*(.78+.44*rnd());
   draw('bough',x+dx,y+dy,z+v-bh*.53,w*(.42+.2*rnd()),w*(.45+rnd()*.4),bh,color,t-pi*.5+(rnd()-.5)*1.62,species);
  }
  for(let i=0;i<3;i++)draw('bough',x,y,z+h*(pine?.69:.58),w*.53,w*.76,h*(pine?.39:.49),color,a+i*2.094,species);
 }
 function tree(x,y,z,r,pine=false){
  if(overview){
   const c=pick(crowns);
   add(pine?'pine':'leaf',x,y,z-.14*r,pine?r*.5:r,pine?r*.5:r,pine?r*2.18:r*1.08,c,rnd()*pi,3);
   return;
  }
  const near=projects.some(p=>Math.hypot(x-p.pos[0],y-p.pos[1])<430);
  const before=anchor;
  anchor=[x,y,z];
  plant(add,x,y,z,r*(pine?1.18:.93),pine?12:rnd()>.49?11:10,near);
  anchor=before;
 }
 function villa(x,y,w,d,h,a,z=altitude(x,y)){
  if(overview){
   box(x,y,z-h*.35,w,d,1.35*h,pick([ivory,plaster,limestone,0xefcd99,0xd4cca7]),a,1);
   add('roof',x,y,z+h,w*1.08,d*1.08,Math.min(w,d)*.29,pick([0x994a28,0xca6538,0xab5532,0xce8350,0x987758]),a,4);
   return;
  }
  if(d>w){[w,d]=[d,w];a+=pi*.5;}
  const tall=Math.max(2,Math.round(h/3.18))*3.18;
  const color=pick([0xe6ddce,0xd5c8ae,0xc9b699,0xebe4d9,0xcabda6,0xc5aea1]);
  const roof=pick([0x8c5847,0xb1694b,0x785247,0x81645a,0x544d4d,0x655b55,0xad6d53]);
  const slope=Math.min(d*.24,4.2);
  box(x,y,z-4,w,d,tall+4,color,a,1);
  box(x,y,z+tall-.3,w+.77,d+.77,.36,0xb6a997,a);
  add(w/d>1.3?'hip':'roof',x,y,z+tall,w+1,d+1,slope,roof,a,4);
  if(projects.some(p=>Math.hypot(x-p.pos[0],y-p.pos[1])<760)){
   const place=(u,v,...args)=>box(x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a),...args);
   const at=z+tall+slope;
   place(.21*w,.17*d,at-slope,1.03,.82,slope+.48,plaster,a);
   place(.21*w,.17*d,at+.45,1.25,1.03,.18,0x7d685f,a);
   for(let k=1;k<tall/3.18;k++)for(const side of [-1,1]){
    const v=side*(d/2+.63),u=-w*.15;
    place(u,v,z+k*3.18,w*.53,1.42,.23,color,a);
    place(u,v+.64*side,z+k*3.18+.21,w*.53,.09,.79,0x544e41,a,8);
    place(u,v+.64*side,z+k*3.18+.99,w*.53,.1,.091,0x443928,a);
   }
   for(let k=0;k<3;k++){
    const t=a+k*2.29,r=Math.max(w,d)*(.73+.35*rnd());
    const xx=x+r*Math.cos(t),yy=y+r*Math.sin(t);
    if(!inside(xx,yy))tree(xx,yy,altitude(xx,yy),6+rnd()*8,rnd()<.16);
   }
  }
 }
 function fortress(x,y,m){
  const line=[[-5,-.35],[-3.4,.15],[-1.85,1.12],[0,1.15],[1.42,.09],[3,-.17],[4.2,-1.4]];
  let prev;
  for(const [a,b] of line){
   const u=x+a*m,v=y+b*m,z=altitude(u,v);
   box(u,v,z-1.6*m,m,m,3.8*m,0xdfb57b,0,1);
   for(let i=-1;i<=1;i++)for(let j of [-1,1])box(u+i*m*.36,v+j*m*.4,z+2.2*m,m*.21,m*.21,.28*m,limestone);
   if(prev){
    const [px,py]=prev;
    for(let i=0;i<8;i++){
     const q=i/8,xx=u+(px-u)*q,yy=v+(py-v)*q;
     box(xx,yy,altitude(xx,yy)-1.4*m,m*.55,m*.42,(i%2?2.45:2.6)*m,0xe7be86,Math.atan2(v-py,u-px));
    }
   }
   prev=[u,v];
  }
 }
 function mosque(x,y,r){
  const z=altitude(x,y);
  box(x,y,z-.5*r,r*2,r*1.8,r*1.5,limestone,0,1);
  add('dome',x,y,z+r,r*1.65,r*1.65,r*.88,0x667474);
  for(const a of [-1,1]){
   add('pole',x+a*r,y,z-r*.4,.26*r,.26*r,r*3.1,plaster);
   add('cone',x+a*r,y,z+r*2.7,r*.32,r*.32,r*.72,0x39464d);
   add('pole',x+a*r,y,z+r*1.92,r*.38,r*.38,r*.13,ivory);
  }
 }
 function yacht(lon,lat,r){
  const [x,y]=coord(lon,lat);
  if(!overview){
    const t=-.28+(lon%1)*.52;
    const boat=(shape,X,Y,Z,w,d,h,c,a=0,kind=0)=>{
      add(shape,x+(X*Math.cos(t)-Y*Math.sin(t))*r,y+(X*Math.sin(t)+Y*Math.cos(t))*r,Z*r,w*r,d*r,h*r,c,t+a,kind);
    };
    boat('hull',0,0,-.045,1,.253,.139,0xe9e3d3);
    boat('hull',0,0,.088,1.008,.26,.026,0xf6f2e7);
    boat('hull',0,0,.114,.94,.228,.011,0xb08a62,0,7);
    boat('box',-.061,0,.12,.48,.167,.056,0x354853);
    boat('box',-.067,0,.178,.49,.193,.026,ivory);
    boat('pole',.069,0,.121,.011,.011,1.053,0xd7d5be);
    boat('box',-.174,0,.244,.49,.014,.011,0x5e4934);
    boat('sail',-.177,0,.257,.47,.121,.886,0xfff8ea);
    boat('jib',.239,0,.172,.31,.095,.85,0xf4eee2);
    return;
  }
  box(x,y,0,r,.26*r,.12*r,ivory,-.2);
  box(x,y,0,.026*r,.026*r,1.18*r,ivory);
  for(let i=0;i<16;i++){
   let f=1-i/16;box(x+.22*f*r,y-.04*f*r,(.22+i*.056)*r,r*.41*f,.037*r,.058*r,ivory,-.2);
   if(i<11)box(x-.18*r*f,y+.04*r*f,(.22+i*.05)*r,r*.33*(1-i/11),.037*r,.054*r,plaster,-.2);
  }
 }
 const projects=mapProjects.map((p,i)=>({...p,i,pos:coord(p.lon,p.lat)})).filter(p=>!overview&&Math.abs(p.pos[0])<s.sx*.42&&Math.abs(p.pos[1])<s.sy*.42);
 s.models=projects;
 // Exclude the paved surface from the planting plan. Each segment is indexed
 // into 25 metre cells so pruning does not depend on the total number of roads.
 const grid=new Map();
 for(const p of projects)for(const [width,...pts] of window.BarnStreets?.[p.slug]||[]){
   for(let j=2;j<pts.length;j+=2){
    const x=p.pos[0]+pts[j-2],y=p.pos[1]-pts[j-1],dx=pts[j]-pts[j-2],dy=pts[j-1]-pts[j+1];
    const radius=width*.5+1.18;
    const edge={x,y,dx,dy,radius,inv:1/Math.max(.01,dx*dx+dy*dy)};
    const west=Math.floor((Math.min(x,x+dx)-radius)/25),east=Math.floor((Math.max(x,x+dx)+radius)/25);
    const south=Math.floor((Math.min(y,y+dy)-radius)/25),north=Math.floor((Math.max(y,y+dy)+radius)/25);
    for(let i=west;i<=east;i++)for(let k=south;k<=north;k++){
      const id=i*10000+k;
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(edge);
    }
   }
 }
 function roadway(x,y){
   const lines=grid.get(Math.floor(x/25)*10000+Math.floor(y/25));
   if(!lines)return false;
   return lines.some(edge=>{
     const u=x-edge.x,v=y-edge.y;
     const t=Math.max(0,Math.min(1,(u*edge.dx+v*edge.dy)*edge.inv));
     return (u-t*edge.dx)**2+(v-t*edge.dy)**2<edge.radius**2;
   });
 }

 const inside=(x,y)=>projects.some(p=>Math.hypot(p.pos[0]-x,p.pos[1]-y)<[71,84,116,132,67,86][p.i]);
 // Panoramas draw their own scenery. Skip the hidden geographic trees and
 // buildings, preserving the original plant layout for each residence.
 if(!s.sites)populateDistrict();
 function populateDistrict(){
 for(let i=0;i<trees.length;i+=2){
  const x=trees[i]*(overview?10:1),y=trees[i+1]*(overview?10:1);
  if(!inside(x,y)){
    const z=altitude(x,y);
    tree(x,y,z,overview?410+rnd()*748:7+10*rnd(),rnd()<.22);
    if(!overview&&z>3&&i%4===0){
     const n=key==='yalta'?4:2;
     for(let j=0;j<n;j++){
      const u=x+(rnd()-.5)*53,v=y+(rnd()-.5)*53,h=altitude(u,v);
      if(h>1&&!inside(u,v))plant(add,u,v,h,5.9+rnd()*10.74,rnd()>.54?10:11,false);
     }
    }
   }
 }
 anchor=null;
 if(overview){
  for(const [lon,lat,style] of [[33.3676,45.1905,0],[33.5983,45.134,1],[34.973,44.85,2],[34.165,44.495,3]]){
   const [x,y]=coord(lon,lat);
   for(let j=0;j<12;j++){
    const u=x+(j-6)*1840;
    add('pole',u,y-2300,-2600,4450,4300,2950,0xc3a470);
   }
   for(let j=0;j<90;j++){
    const u=x+(rnd()-.5)*22200,v=y+(rnd()-.64)*6050;
    tree(u,v,altitude(u,v),950+rnd()*1360,rnd()<.65);
   }
   for(let i=0;i<7;i++){
    const u=x+(i-3)*3150,v=y-2680+Math.sin(i*2)*1390;
    villa(u,v,2220+rnd()*490,1980,2150+rnd()*2100,.32-.17*rnd());
   }
   if(style===0)mosque(x-8400,y,2190);
   if(style===2)fortress(x-10700,y+700,1590);
  }
  yacht(33.05,44.94,2800);yacht(35.1,44.68,2600);yacht(34.56,44.35,3000);
 } else {
  for(let i=0;i<blocks.length;i+=6){
   let [x,y,w,d,h,a]=blocks.subarray(i,i+6);
   if(inside(x,y)||projects.some(p=>Math.hypot(p.pos[0]-x,p.pos[1]-y)<125+Math.max(w,d)*.58))continue;
   h=Math.min(40,Math.max(6,h))*1.17;
   const z=altitude(x,y);
   anchor=[x,y,z];
   if(h<21&&Math.max(w,d)<42)villa(x,y,w,d,h,a*.001,z);
   else {
    box(x,y,z-8,w,d,h+8,pick([plaster,ivory,0xd5b899,0xe9ceb1]),a*.001,1);
    box(x,y,z+h,w+.94,d+.94,.57,0xe3dbcd,a*.001);
    box(x,y,z+h+.52,w*.48,d*.67,1.53,0xb4a794,a*.001,16);
   }
   anchor=null;
   {
    const u=x+w*.6,v=y-d*.48;
    if(!inside(u,v))tree(u,v,altitude(u,v),9+rnd()*10,rnd()<.48);
   }
  }
  if(key==='sudak'){
   fortress(...coord(34.956667,44.8425),38);
   yacht(34.978,44.832,74);yacht(34.967,44.834,46);
  }
  if(key==='evpatoria'){
   mosque(...coord(33.37722,45.19583),48);
   yacht(33.384,45.182,114);yacht(33.355,45.171,88);
  }
  if(key==='yalta'){
   yacht(34.194,44.494,92);yacht(34.219,44.5,48);
   const [gx,gy]=coord(34.2324,44.5111);
   for(let i=0;i<580;i++){
    const x=gx+(rnd()-.5)*535,y=gy+(rnd()-.5)*490;
    tree(x,y,altitude(x,y),8+rnd()*12,rnd()<.5);
   }
  }
  if(key==='saki'){
   const [px,py]=coord(33.59722,45.12556);
   for(let i=0;i<415;i++){
    const x=px+(rnd()-.5)*580,y=py+(rnd()-.5)*390;
    tree(x,y,altitude(x,y),12+rnd()*16,rnd()<.19);
   }
   yacht(33.526,45.103,96);
  }
 }
 }
 function residence(p){
  const site=s.sites?.[p.slug];
  if(site)seed=site[0];
  const [X,Y]=p.pos,Z=site?site[1]:altitude(X,Y)+1;
  pivot=[X,Y,Z];p.z=Z;
  const bearing=[.06,.12,-.98,-.25,.04,.21][p.i],cs=Math.cos(bearing),sn=Math.sin(bearing);
  function put(shape,x,y,z,w,d,h,c,a=0,kind=0){
   add(shape,X+cs*x-sn*y,Y+sn*x+cs*y,Z+z,w,d,h,c,bearing+a,kind);
  }
  const b=(...a)=>put('box',...a);
  const shade=0x5a4c40,oak=0xb49071,stone=0xe6d6c3,sand=0xf2e5d1,metal=0x69543e;
  const shrub=(x,y,z,r=1.7,tone=pick(accents))=>{
    const a=pi*rnd();
    for(let i=0;i<3;i++)put('bough',x,y,z,r,r*.94,r*(.58+rnd()*.23),tone,a+2.094*i,11);
  };
  const palm=(x,y,h=7,z=.2)=>plant(put,x,y,z,h,13);
  function cypress(x,y,r=3,z=.2){plant(put,x,y,z,r*(3.25+rnd()*.79),12);}
  function lawn(x,y,w,d,z=.2){
    b(x,y,z,w+.45,d+.45,.15,stone);
    b(x,y,z+.13,w,d,.065,pick([0x65733d,0x768049,0x78844e]),0,9);
  }
  function bed(x,y,length,depth=2,side=false,z=.22){
    const a=side?pi*.5:0;
    b(x,y,z,length+.22,depth+.22,.31,stone,a,16);
    b(x,y,z+.31,length,depth,.05,0x5a5c2e,a,9);
    for(let j=0;j<length/1.05;j++){
      const u=-length/2+j*1.05+.5,v=(rnd()-.5)*depth*.63;
      shrub(x+(side?v:u),y+(side?u:v),z+.29,.9+rnd()*.91,j%7===2?0xd4b484:pick(accents));
    }
  }
  function terrace(x,y,w,d,z=0){
   b(x,y,z-5,w,d,5,0xa18b73,0,16);
   b(x,y,z,w,d,.19,0xd7c8b3,0,6);
   b(x,y,z-.3,w+.6,d+.6,.4,limestone);
   // Stone coping, planting strips, intervals for entries and stepped garden edges.
   for(const sign of [-1,1]){
    for(const dir of [-1,1]){
     const u=x+dir*(w*.25+2.2),v=y+sign*(d*.5-2.45);
     bed(u,v,w*.5-6.1,3.98);
     for(let j=0;j<w/17-1;j++){
      const xx=x+dir*(6.9+8.45*j+rnd()*1.7);
      if(sign===1||j%3===0)plant(put,xx,v,.55,(sign===1?6.6:3.7)+rnd()*3,p.i===1?13:j%4===0?10:11);
      else if(j%2)palm(xx,v,4.2+rnd()*2.2);
     }
    }
    const u=x+sign*(w*.5-2.2);
    bed(u,y,d-10,3.3,true);
    for(let i=0;i<d/5-2;i++){
      const v=y-d*.5+6+i*5.15;
      if(i%3===0)cypress(u,v,2.1+rnd(),.5);else plant(put,u,v,.53,5+rnd()*4,10+i%2);
    }
    for(let k=0;k<8;k++){
     const v=y+sign*(d*.5+.245+k*.44);
     b(x,v,z+.03-.21*k-6,8.25,.48,6,stone,0,16);
    }
    for(const dir of [-1,1]){
     const u=x+dir*4.33;
     for(let k=0;k<6;k++)shrub(u,y+sign*(d*.5+.37+k*.65),z-.84-k*.22,1.94);
    }
    // Warm terrace lights in the planting beds.
    for(let j=0;j<w/8-1;j++){
     const xs=x-w*.5+5+j*8,ys=y+sign*(d*.5-4.9);
     put('pole',xs,ys,z,.11,.11,1.08,metal);
     put('pole',xs,ys,z+1.08,.14,.14,.19,0xffe6ba);
    }
   }
   for(let j=0;j<Math.ceil((w+d)*1.61);j++){
     const sign=rnd()<.5?-1:1,vertical=rnd()<.5;
     const r=2+rnd()**2*14;
     const u=x+(vertical?sign*(w/2+r):(rnd()-.5)*(w+8));
     const v=y+(!vertical?sign*(d/2+r):(rnd()-.5)*(d+8));
     if(Math.abs(u)<5||Math.abs(v)<3||roadway(X+cs*u-sn*v,Y+sn*u+cs*v))continue;
     // Keep the near side low so the pool still reads from a low camera.
     const front=v<-d*.45;
     const height=front?2.75+rnd()*4.7:4+rnd()*10.3;
     plant(put,u,v,-2.36,height,front?10:pick([10,11,10,12]),j%3!==0);
   }
  }
  function canopy(x,y,w=3.12,z=.2){
   put('pole',x,y,z,.075,.075,2.51,metal);
   put('cone',x,y,z+2.36,w,w,.51,0xf4ead8);
   put('cone',x,y,z+2.82,w*.32,w*.32,.16,sand);
   put('pole',x,y,z+2.95,.11,.11,.15,metal);
  }
  function chaise(x,y,sign=1,z=.22){
   b(x,y,z,.74,1.98,.19,shade,0,7);
   b(x,y,z+.18,.785,1.99,.138,sand);
   b(x,y+.74*sign,z+.31,.78,.52,.13,0xe3d3ba);
   b(x,y+.86*sign,z+.43,.75,.29,.12,sand);
  }
  function pool(x,y,w,d,z=.25){
   b(x,y,z,w+2.2,d+6.73,.062,oak,0,7);
   b(x,y,z+.06,w+1,d+1,.16,sand);
   b(x,y,z+.22,w,d,.063,p.i===0?0x42c7b1:0x26b7ce,0,5);
   lod=1;
   for(const j of [-1,1]){
    const count=Math.floor(w/3.5);
    for(let i=0;i<count;i++){
     const u=x-w/2+w/count*(i+.5),v=y+j*(d/2+1.87);
     chaise(u-.58,v,j,z+.08);chaise(u+.58,v,j,z+.08);
     if(i%2===0)canopy(u,v+j*.85,3.23,z+.09);
    }
   }
   lod=0;
  }
  function pergola(x,y,w,d,z=.2,height=2.94){
   for(const s of [-1,1])for(const t of [-1,1])b(x+s*(w/2-.2),y+t*(d/2-.19),z,.145,.145,height,shade,0,7);
   for(const t of [-1,1])b(x,y+t*(d/2-.19),z+height-.08,w,.157,.21,metal);
   for(let i=.06;i<=w;i+=.31)b(x-w/2+i,y,z+height+.12,.105,d+.23,.155,oak,0,7);
   b(x,y,z,w,d,.07,oak,0,7);
   b(x,y+.54,z+.08,w*.69,.87,.39,sand);
   b(x,y+.92,z+.44,w*.69,.14,.46,sand);
   b(x,y-.51,z+.09,w*.36,.64,.34,shade,0,7);
  }
  function wing(x,y,w,d,floors,a=0,theme='light',base=.2){
   const h=3.45*floors,dark=theme==='dark',band=theme==='band',arc=theme==='arc',
     cedar=theme==='cedar',atlas=p.i===3,palace=p.i===1;
   const wall=dark?0x736359:cedar?0xecd5ae:band?0xf3eeea:stone;
   const trim=dark?0x92745f:palace?0xe9d5bd:band?0xf8f6f1:sand;
   const part=(shape,u,v,z,sw,sd,sh,c,t=0)=>put(shape,x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a),base+z,sw,sd,sh,c,a,t);
   const place=(...args)=>part('box',...args);
   const bays=Math.max(2,Math.round(w/(arc?7.3:dark?5.4:atlas?5.6:cedar?5.25:4.7)));
   const bay=w/bays;
   const balcony=band?2.16:arc?1.69:1.55;
   place(0,0,0,w,d,h,glass,2);
   for(let k=0;k<=floors;k++){
    const z=k*3.45,top=k===floors;
    const over=balcony+(top?.37:atlas&&k%2?.13:0);
    place(0,0,z,w+over*2,d+over*2,top?.44:band?.28:.24,trim);
    place(0,0,z-.077,w+over*2-.18,d+over*2-.18,.077,dark?0x453731:0x9d8a74);
    if(top)break;
    for(const side of [-1,1]){
     const v=side*(d/2+balcony-.14);
     if(k>0){
      if(!cedar)place(0,v,z+.26,w+2*balcony-.38,.05,.83,dark?0x2d3536:band?0x655f57:0x566868,8);
      place(0,v,z+1.09,w+2*balcony-.28,.077,.064,metal,14);
      place(0,v,z+.28,w+2*balcony-.28,.093,.062,metal,14);
      place(side*(w/2+balcony-.17),0,z+1.09,.07,d+2*balcony-.24,.066,metal,14);
      place(side*(w/2+balcony-.17),0,z+.24,.054,d+2*balcony-.24,.85,0x576564,8);
     }
     lod=1;
     for(let j=0;j<bays;j++){
      const left=-w/2+j*bay,mid=left+bay*.5;
      if(k>0)for(let q=0;q<(cedar?16:3);q++)place(left+q*bay/(cedar?16:3),v,z+.26,cedar?.034:.058,.062,.85,metal,14);
      place(mid,side*(d/2+.055),z+.23,.115,.14,3.22,metal,14);
      if(band&&k>=3){
       place(left+.55,side*(d/2+.16),z+.23,1.52,.38,3.22,trim,16);
      }
      if(atlas&&((j+k)%4===0||j===0&&k%2===0)){
       place(mid,side*(d/2+.13),z+.24,bay*.71,.33,3.21,0x905e46,7);
       place(left+.1,v,z+1.09,bay+.1,.28,2.38,0x835743,7);
      }else if(dark&&j%3===0){
       for(let n=0;n<6;n++)place(left+.13+n*.16,side*(d/2+1.07),z+.26,.069,.29,3.18,0xa88057,7);
      }else if(k>0&&rnd()<.63){
       const face=side*(d/2+.72);
       part('pole',mid,face,z+.22,.56,.56,.57,metal);
       part('pole',mid,face,z+.77,.72,.72,.07,sand);
       for(const sign of [-1,1]){
        place(mid+sign*.82,face,z+.28,.5,.55,.31,oak,7);
        place(mid+sign*1.04,face,z+.59,.085,.59,.48,shade);
       }
       if((j+k*3)%5<2){
        part('pole',left+.52,face,z+.24,.52,.52,.59,0x9f7457);
        for(let l=0;l<3;l++)put('bough',x+(left+.52)*Math.cos(a)-face*Math.sin(a),y+(left+.52)*Math.sin(a)+face*Math.cos(a),base+z+.78,1.02,.98,.89,0xc0c895,a+l*2.094,11);
       }
      }
     }
     lod=0;
    }
   }
   for(let j=0;j<=bays;j++){
    const u=j*bay-w/2;
    for(const side of [-1,1]){
     const edge=j===0||j===bays;
     const thick=edge&&!band?1.11:band?.25:arc?.67:cedar?.56:dark?.38:.47;
     const depth=arc?2.11:band?.7:dark?1.83:1.47;
     place(u,side*(d/2+depth/2-.06),0,thick,depth,h+.12,wall,16);
     if(arc&&j<bays){
      part('arch',u+bay/2,side*(d/2+1.74),h-3.54,bay-.34,.89,3.89,stone,16);
      place(u,side*(d/2+1.73),0,.52,.89,h-3.5,stone,16);
      if(j===bays-1)place(w/2,side*(d/2+1.73),0,.52,.89,h-3.5,stone,16);
     }
     if(cedar||dark||palace){
      place(u,side*(d/2+1.57),0,thick*.48,.18,h+.53,trim,16);
      place(u,side*(d/2+1.59),h-.23,thick*1.56,.35,.41,trim);
     }
    }
   }
   for(const side of [-1,1]){
    const edge=side*(w/2+.24);
    if(!band)place(edge,0,0,.51,atlas?d*.49:d*.34,h,wall,16);
    for(const dir of [-1,1])place(edge,dir*(d/2-.9),0,.63,1.78,h,wall,16);
    if(atlas)for(let k=0;k<floors;k++){
     place(side*(w/2+1.46),-.07*d,3.45*k+.235,.22,d*.53,3.23,k%2?stone:0x835844,k%2?16:7);
    }
    place(0,side*(d/2+balcony-.41),h+.43,w+balcony*2-.62,.22,.52,trim);
    place(side*(w/2+balcony-.41),0,h+.43,.23,d+balcony*2-.61,.52,trim);
   }
   // Recessed upper gallery, screened roof volumes and planted terraces.
   place(0,0,h+.44,w+balcony*2-1.11,d+balcony*2-1.11,.07,0xc7bba8,6);
   const pent=arc?.18:band?.58:.43,rise=arc?1.03:dark?2.54:2.16;
   place(0,0,h+.51,w*pent,d*.52,rise,glass,2);
   place(0,0,h+.5+rise,w*pent+1.2,d*.52+1,.24,trim);
   for(let s of [-1,1]){
    place(s*w*pent*.46,0,h+.5,w*pent*.1,d*.52+.06,rise,wall,16);
    place(s*w*.36,.19*d,h+.52,w*.16,d*.246,.63,dark?shade:0xb8a894,16);
    for(let i=0;i<5;i++)place(s*w*.36,d*(.093+i*.047),h+1.15,w*.16,.23,.09,metal,14);
    // Each roof has a different silhouette and use.
    if(!arc && !palace && (w>24 || dark)){
      const cx=s*w*.382,ww=w*.173,cy=-d*.19;
      place(cx,cy,h+.53,ww,d*.299,.09,oak,7);
      if(cedar||dark||band){
       for(const left of [-1,1])for(const front of [-1,1]){
        place(cx+left*(ww*.49-.13),cy+front*d*.13,h+.55,.129,.129,2.13,dark?metal:trim);
       }
       for(let j=0;j<ww;j+=.325)place(cx-ww*.5+j,cy,h+2.68,.125,d*.334,.15,dark?metal:trim);
       for(const dir of [-1,1])place(cx,cy+dir*d*.13,h+2.55,ww,.165,.135,dark?metal:trim);
      }
      place(cx,cy+.6,h+.61,ww*.77,.92,.44,sand);
      place(cx,cy+1,h+1.04,ww*.77,.12,.43,sand);
      place(cx,cy-.7,h+.61,ww*.42,.61,.32,shade,7);
    }
    place(0,s*(d/2+.38),h+.52,w*.86,.74,.38,wall);
    for(let j=0;j<=w*.8;j+=1.36)part('bough',j-w*.4,s*(d/2+.38),h+.83,1.8,1.4,.74+rnd()*.55,pick(accents),11);
   }
   if(cedar){
    for(const side of [-1,1]){
     place(side*2.37,-d/2-1.69,.06,.36,.48,h+.86,trim);
     for(let k=0;k<floors;k++)part(side===1?'brace':'braceR',0,-d/2-1.68,k*3.45,4.52,.28,3.45,sand);
    }
   }
  }
  switch(p.slug){
   case 'odyssey-residence':
    terrace(0,0,73,71);wing(0,24,39,13,3,0,'arc');
    for(const a of [-1,1]){
     wing(26*a,-4,52,13,3,pi/2,'arc');
     bed(a*16,-3,44,1.34,true);
     for(let i=-2;i<3;i++)cypress(a*16,i*8-3,1.82,.5);
     pergola(a*10,-24,8,4);
     for(let i=0;i<6;i++){
      chaise(a*6.8,-9.6+3.5*i,1);
      if(i%2===1)canopy(a*8.15,-9.6+3.5*i,3.37);
     }
     bed(a*12.6,-2,21.5,1.58,true);
     for(const v of [-10,-2,6])plant(put,a*12.6,v,.57,4.1+rnd()*1.45,11);
     bed(a*9,13,11,1.76);
    }
    pool(0,0,10,20);pool(0,-19.8,9,6.6);
    p.top=14;break;
   case 'beriy-palace':
    terrace(0,0,119,51);
    wing(0,0,39,24,9);b(0,0,0,17,28,34,blue,0,2);
    for(const sign of [-1,1]){
     wing(sign*31,0,22,18,7);wing(sign*48,0,9,23,4);
     for(const [xx,h] of [[10,35],[19,32],[41,27],[51,19]]){
      const u=xx*sign;
      b(u,0,0,3.7,27,h,stone,0,16);b(u,0,h,4.4,27.7,.58,sand);
      for(const side of [-1,1]){
       b(u,side*13.53,1.7,1.93,.16,h-2.42,glass,0,2);
       for(let j=2;j<h;j+=3.45)b(u,side*13.68,j,2.18,.21,.23,metal,0,14);
       b(u,side*13.81,0,.13,.17,h,0xc49b70,0,14);
       b(u,side*11,h+.58,3.88,4.06,.53,metal);
       put('dome',u,side*11,h+1.11,3.8,3.8,2.25,0x507995,0,17);
       put('cone',u,side*11,h+3.2,.54,.54,1.84,metal);
      }
     }
     b(sign*8,-14.51,.1,.76,1,7.53,limestone);
     put(sign===1?'portalR':'portalL',sign*4,-14.69,7.36,8,.93,9.42,limestone);
     put(sign===1?'portalR':'portalL',sign*3.84,-14.83,7.36,7.68,.78,9.04,0xc49561,0,14);
     bed(33*sign,-18.3,42,2.82);
     for(let j=0;j<8;j++)palm((13+5.8*j)*sign,-18.35,6.9+rnd()*3.2,.5);
     b(sign*23,-14.18,.19,21,3.1,.19,0xa69177,0,6);
    }
    for(let i=-3;i<=3;i++)b(i*2.15,-14.12,2,.079,.12,31.9,0xc7b99e,0,14);
    for(let i=0;i<9;i++)b(0,-14.11,i*3.45+3,16,.21,.11,0xacb8bb,0,14);
    b(0,-15.86,3.82,14.4,4.3,.44,0xbe965e,0,14);
    b(0,-17.1,.24,16,6,.22,0x645346,0,6);
    put('pole',0,0,34,16.9,16.9,.52,metal);
    put('dome',0,0,34.5,16,16,8.5,0x487496,0,17);put('pole',0,0,42,.24,.24,4,bronze);
    for(let i=0;i<16;i++)put('rib',0,0,34.5,16.18,16.18,8.5,0xc5ac86,i*pi/8,14);
    p.top=46;break;
   case 'sansara-saki':
    terrace(0,0,166,83);
    for(let i=-2;i<=2;i++)wing(i*30,14-2*i*i,28,17,i===2?10:i===-2?8:7,-i*.145,'dark');
    pool(0,-15,37,12);
    for(const a of [-1,1]){
     for(let i=0;i<3;i++){
      lawn(a*(30+i*18),-19,15.2,17.3);
      for(let j=0;j<4;j++)plant(put,a*(24+i*18+j*3.61),-13-rnd()*7,.38,4+rnd()*4,j%2+10);
      bed(a*(30+i*18),-26.38,15.2);
      pergola(a*(30+i*18),-32.21,8.61,4.27);
     }
     for(let i=-7;i<=7;i++)cypress(i*10,34*a,2.14+rnd());
    }
    p.top=36;break;
   case 'atlas-sudak':
    terrace(0,0,144,122);
    for(const a of [-1,1]){
     wing(a*51,7,67,16,5,pi*.5);wing(a*28,44,32,14,5);
     wing(a*46,-43,27,12,3);
     for(const j of [-1,1]){
      pool(a*30,j*21,10,7);
      bed(a*30,j*29,13,1.8);
      lawn(a*19,j*37,16,16);
      for(let i=0;i<5;i++)plant(put,a*(13+rnd()*12),j*(34+rnd()*9),.43,4+rnd()*5,10+i%2);
     }
     bed(39*a,0,56,2.19,true);
     for(let i=-5;i<=5;i++)if(i%2)cypress(39*a,i*5.25,2.15,.42);else palm(39*a,i*5.25,8,.42);
     lawn(30*a,0,11.8,19.5);
     for(let j=-1;j<=1;j++)plant(put,a*30,-1+j*6,.42,6+rnd()*3,j===1?10:11);
     for(let j=0;j<5;j++)pergola(a*18,-19+j*9,4.9,4.27);
     for(let j=-3;j<=3;j++)plant(put,a*64,j*10,.25,7+rnd()*5,10+Math.abs(j)%2);
     for(let j=0;j<5;j++)palm(a*(4+j*5.2),-51,5.6+rnd()*2.9);
    }
    // Continuous mosaic floor, rounded pool edges and a teak surround.
    b(0,0,.196,28,52,.065,0xb18a6b,0,7);
    for(let i=-110;i<=110;i++){
     const y=i*.21,x=Math.sin(y*.116)*3.42;
     const w=(15.4+3.69*Math.cos(y*.28))*Math.sqrt(Math.min(1,(23.2-Math.abs(y))*.27));
     b(x,y,.27,w+1.21,.217,.132,sand);
     b(x,y,.397,w,.217,.087,0x229dbb,0,5);
    }
    for(let sign of [-1,1])for(let i=0;i<14;i++){
     const x=sign*12.98,y=-19.4+3*i;
     chaise(x,y,sign,.27);
     if(i%2===0)canopy(x,y+1.18,3.39,.27);
    }
    for(let sign of [-1,1]){
     bed(0,sign*27,18,2.6);
     for(let j=-1;j<=1;j++)palm(j*6,sign*27,6.56,.54);
     pergola(0,sign*35,12.4,5.25);
    }
    p.top=22;break;
   case 'romanov-yalta':
    terrace(0,-4,69,44);b(0,4,-10,62,20,10,0x746657,0,16);
    wing(0,5,57,15,8,0,'band');pool(1,-13,28,7);
    for(let i=0;i<17;i++)cypress(i*4-32,16,3+rnd());
    for(const side of [-1,1]){
     b(side*24.15,-9.6,.2,9.7,9.82,4.15,0x524e4b,0,16);
     b(side*24.15,-9.6,4.31,10.55,10.6,.34,sand);
     b(side*24.15,-14.56,.31,7.48,.21,3.52,glass,0,2);
     pergola(side*23,-18,8,4);
     palm(side*17,-16,5.76);
     bed(side*17.66,-9.42,7.78,1.6,true);
    }
    p.top=32;break;
   case 'kedrovy-nikita':
    terrace(0,0,101,82);b(0,0,-12,99,81,10,0xba9d76,0,16);
    wing(0,22,79,15,8,0,'cedar');wing(-36,-6,39,14,7,pi*.5,'cedar');
    pool(6,-11,33,15);put('pole',-19,-12,.2,7,7,.5,ivory);put('pole',-19,-12,.71,6,6,.15,0x49b8cb,0,5);
    for(let i=0;i<3;i++)put('pole',-19,-12,.82+i*.64,2.11-i*.72,2.11-i*.72,.68,stone);
    for(let i=-5;i<=5;i++)cypress(i*8,-34,2.87);
    for(let i=0;i<6;i++)pergola(-14+i*8.46,-27.13,5.38,4.67);
    bed(32,-10,28,5.44,true);
    for(let j=-2;j<=2;j++)palm(32,-10+j*5.4,6+rnd()*4,.53);
    for(const sign of [-1,1]){
     bed(sign*16,9,21,2.5);
     for(let i=0;i<4;i++)plant(put,sign*(7+i*5.5),9,.54,4.3+rnd()*2,11);
    }
    pergola(0,10.6,9,5.4,.21,3.42);
    p.top=31;break;
  }
  // Pairs at entrances and on the dry side of the pool coping.
  const guests=[
   [[-1,-12],[.1,-12.5],[5.7,6],[9.85,1],[9.6,2.1],[-6,-18.5],[-5.7,-19.5],[-3,14]],
   [[-4,-18.4],[2,-19.5],[2.5,-18.5],[8.95,-20],[16,-16.2],[17,-16.2],[-29,-21],[-30.4,-20.8],[36,-21.6]],
   [[-13,-23],[-11.8,-23.3],[5,-24.4],[7,-5.7],[8.3,-5.4],[13,-22.9],[14.5,-23.8],[-19.8,-12],[-20.2,-13.7],[-34,-28.9],[41,-29],[42.2,-29.4],[2,-30]],
   [[-23,-21],[-23.2,-22.4],[-14.8,-15.4],[14.8,-5.3],[15,-4.1],[27,-26.4],[25.4,-26.7],[23.6,19.5],[-31,-15.8],[-32,-16],[7.3,-31],[-6,31.2]],
   [[-9.2,-7.7],[-8,-7.8],[-4.8,-17.8],[3.3,-18],[4.4,-18],[11.3,-7.76],[15,-11.2],[15.4,-12]],
   [[-5,-21.4],[-4,-21.1],[2,1.2],[3.2,1.5],[19.1,-1.7],[24.6,-7.8],[-13.3,-14],[-13.8,-12.7],[18.3,-21],[17,-21.1]]
  ];
  guests[p.i].forEach(([x,y],j)=>{
   const id=j+p.i*3;
   window.BarnPedestrian(put,x,y,p.i===1&&Math.abs(x)<8?.46:.2,2.51*j+.7,1+.053*Math.sin(id*19),id);
  });
  pivot=null;
  if(site)return;
  // Plant intermittent avenues along mapped streets. Keep the driveways open.
  for(const [width,...pts] of window.BarnStreets?.[p.slug]||[]){
   if(width<4)continue;
   for(let j=2;j<pts.length;j+=2){
    const dx=pts[j]-pts[j-2],dy=pts[j+1]-pts[j-1],len=Math.hypot(dx,dy);
    for(let t=6;t<len;t+=10+rnd()*5){
     const side=(width*.5+3.2)*(rnd()<.5?1:-1);
     const x=X+pts[j-2]+(dx*t-dy*side)/len,y=Y-pts[j-1]-(dy*t+dx*side)/len;
     if(inside(x,y)||Math.hypot(x-X,y-Y)>393)continue;
     const z=altitude(x,y);
     if(z>.5)plant(add,x,y,z,5+rnd()*4.45,pick([10,11,11,12]),false);
    }
   }
  }
  anchor=null;
  for(let i=0;i<(key==='yalta'?710:274);i++){
   const a=rnd()*2*pi,r=[54,73,99,97,46,74][p.i]+rnd()**1.7*(key==='yalta'?98:57);
   const x=X+Math.cos(a)*r,y=Y+Math.sin(a)*r;
   const z=altitude(x,y);
   if(z>1&&r>[52,63,92,96,44,69][p.i])tree(x,y,z,6+rnd()*9,i%5===0);
  }

 }
 projects.forEach(residence);
 for(const [k,v] of Object.entries(groups))groups[k]=new Float32Array(v);
};
