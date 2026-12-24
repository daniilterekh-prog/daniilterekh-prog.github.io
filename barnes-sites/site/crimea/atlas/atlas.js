(() => {
 'use strict';
 const $=(s,node=document)=>node.querySelector(s),all=(s,node=document)=>Array.from(node.querySelectorAll(s));
 const hero=$('.crimea-experience'),screen=$('.cr-map-screen',hero),host=$('#crimea-map-engine'),view=$('.map-visual',screen);
 const status=$('.cr-map-status'),menu=$('.atlas-poi-menu'),tour=$('[data-map-tour]'),toggle=$('[data-poi-toggle]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),pi=Math.PI;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 const names={crimea:'Крым',evpatoria:'Евпатория',saki:'Саки',sudak:'Судак',yalta:'Большая Ялта'};
 const cities=[
   ['Евпатория',33.36655,45.20091,'evpatoria'],['Саки',33.59996,45.13424,'saki'],
   ['Судак',34.97471,44.84924,'sudak'],['Ялта',34.16624,44.50218,'yalta'],
 ];
 const routes={
  'odyssey-residence':'evpatoria','beriy-palace':'evpatoria','sansara-saki':'saki',
  'atlas-sudak':'sudak','romanov-yalta':'yalta','kedrovy-nikita':'yalta'
 };
 const info={
  'simferopol-airport':['crimea','Транспортный ориентир к северо-западу от Симферополя.'],
  'ai-petri':['crimea','Скальные зубцы над Южным берегом и виды на побережье.'],
  'juma-jami':['evpatoria','Купола и минареты у набережной старой Евпатории.'],
  'moynaki':['evpatoria','Солёное озеро в западной части Евпатории, за песчаной пересыпью.'],
  'evpatoria-station':['evpatoria','Железнодорожный вокзал в центральной части курорта.'],
  'lazurny-beach':['evpatoria','Песчаный берег между морем и Мойнакским озером.'],
  'gorkogo':['evpatoria','Прогулочный маршрут вдоль курортной части города.'],
  'frunze-park':['evpatoria','Зелёные аллеи между городской застройкой и пляжем.'],
  'saki-lake':['saki','Солёное озеро между городом и приморской зоной.'],
  'saki-park':['saki','Тенистые дорожки курортного парка рядом с озером.'],
  'saki-station':['saki','Железнодорожная станция к северу от курортного парка.'],
  'sudak-fortress':['sudak','Средневековые башни и стены на скале над Судакской бухтой.'],
  'alchak-beach':['sudak','Побережье у скалистого мыса в восточной части бухты.'],
  'sudak-aqua':['sudak','Горки и бассейны у восточной оконечности набережной Судака.'],
  'nikita-garden':['yalta','Коллекция растений в террасных парках на приморском склоне.'],
  'livadia-palace':['crimea','Белокаменный дворец с итальянским двориком в Ливадии.'],
  'massandra-palace':['yalta','Дворец с башнями и садовыми террасами над Массандрой.'],
  'yalta-beach':['yalta','Галечный пляж к востоку от ялтинского порта.'],
  'yalta-promenade':['yalta','Пешеходная набережная в центре Ялты с видом на порт.']
 };
 const icons={
  'Транспорт':'M4 13l16-9-5 16-3-7-8 0Z M12 13l8-9',
  'Природа':'M2 19l7-13 4 7 3-5 6 11Z M6 12l3 2 2-2',
  'Культура':'M3 9l9-5 9 5ZM4 19h16M6 11v6m4-6v6m4-6v6m4-6v6',
  'Парки':'M12 2l6 9h-3l5 6H4l5-6H6ZM12 17v4',
  'Развлечения':'M2 18q3-3 6 0t6 0t7 0M12 3v11H5ZM15 6v8h5Z',
  'Пляжи':'M3 13q1-9 10-8t8 11ZM12 14l-2 6M8 13q1-6 5-8 3 4 3 9'
 };
 const pois=all('.map-poi',view).map(el=>{
  const d=el.dataset,[scene,desc]=info[d.poiId];
  return {id:d.poiId,title:d.poiName,cat:d.poiCategory,lon:+d.lon,lat:+d.lat,scene,desc};
 });
 const make=(tag,cls,parent,txt)=>{
  const e=document.createElement(tag);e.className=cls;if(txt)e.textContent=txt;
  if(tag==='button')e.type='button';parent.append(e);return e;
 };
 const canvas=make('canvas','ba-canvas',host),layer=make('div','ba-labels',host);
 const header=$('.header');
 const measureHeader=()=>document.documentElement.style.setProperty('--cr-header-height',header.offsetHeight+'px');
 measureHeader();new ResizeObserver(measureHeader).observe(header);
 let render;
 try{ render=BarnAtlasGL.create(canvas); }
 catch(err){console.warn('2D Atlas',err);render=null;}
 function message(t=''){status.hidden=!t;status.textContent=t;}
 const cache=new Map(),resolvers=new Map();
 const lowMemory=navigator.deviceMemory>0&&navigator.deviceMemory<=2;
 const geographicViews=new Set();
 window.BarnAtlasData=data=>resolvers.get(data.key)?.(data);
 function load(key,geographic=false){
  if(cache.has(key))return cache.get(key);
  const source=geographic||key==='crimea'?loadMap(key):BarnAtlasGL.prepareCity(key);
  if(geographic)geographicViews.add(key);
  const task=source.catch(err=>{
    if(cache.get(key)===task){cache.delete(key);geographicViews.delete(key);}
    throw err;
  });
  cache.set(key,task);return task;
 }
 async function destination(key){
  try{return await load(key);}
  catch(err){
   if(key==='crimea')throw err;
   // Only an explicit visit may fall back to the full geographic scene.
   console.warn('Using geographic view',err);
   return load(key,true);
  }
 }
 function loadMap(key){
  return new Promise((resolve,reject)=>{
    const node=make('script','',document.head);
    const timer=setTimeout(()=>fail(),24000);
    function done(){clearTimeout(timer);node.remove();resolvers.delete(key);}
    function fail(){done();reject(Error(key));}
    resolvers.set(key,data=>{done();resolve(BarnAtlasGL.prepare(data));});
    node.onerror=fail;node.src='atlas/'+key+'.js';
  });
 }
 const loadingGround=new Set();
 window.BarnGround=async(slug,encoded)=>{
  const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const image=await createImageBitmap(new Blob([raw],{type:'image/webp'}));
  const key=dest(mapProjects.find(p=>p.slug===slug));
  const data=await cache.get(key);
  loadingGround.delete(slug);
  if(!data){image.close();return;}
  data.models.find(p=>p.slug===slug).image=image;
  if(scene===data)schedule();
 };
 function patch(model){
  if(model.image||loadingGround.has(model.slug))return;
  loadingGround.add(model.slug);
  const el=make('script','',document.head);
  el.onload=()=>el.remove();
  el.onerror=()=>{el.remove();loadingGround.delete(model.slug);};
  el.src='atlas/'+model.slug+'.js';
 }
 const bar=make('div','ba-location',screen);
 const back=make('button','ba-back',screen,'←  К карте Крыма');
 const title=make('button','ba-title',bar,'Крым');
 const subnav=make('nav','ba-projects',screen);subnav.setAttribute('aria-label','Резиденции в городе');
 const compass=make('button','ba-compass',$('.atlas-camera-controls'));
 compass.innerHTML='<svg width="20" height="22" viewBox="0 0 20 24"><path d="M10 1l7 21-7-5-7 5z" fill="#152f40"/><path d="M10 1v16l7 5z" fill="#ba9b69"/></svg>';
 compass.setAttribute('aria-label','На север. Для поворота карты зажмите правую кнопку мыши или используйте два пальца');
 const hint=make('div','ba-hint',screen);
 hint.innerHTML=`<svg class="ba-tap" viewBox="0 0 36 38" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
   <circle class="ba-wave" cx="14" cy="11" r="8.3" opacity=".35"/>
   <path d="M8.8 15a6.6 6.6 0 1 1 10.4-0.1" opacity=".8"/>
   <path class="ba-finger" d="M11.8 23.7V11a2.25 2.25 0 1 1 4.5 0v8.1-2.2a2.25 2.25 0 0 1 4.5 0v2.8-1.6a2.25 2.25 0 1 1 4.5 0v2.6-1a2.25 2.25 0 1 1 4.5 0v4.6c0 3.2-1.5 6.9-3.5 9.5H14.6l-8.3-10a2.4 2.4 0 0 1 3.4-3.3Z"/>
 </svg><span>Нажмите на город или проект</span>`;

 const ring=make('div','ba-mark',layer);
 const placeDot=make('i','ba-point-location',layer);
 placeDot.hidden=true;
 const pop=make('article','ba-popup',screen);pop.hidden=true;pop.setAttribute('aria-live','polite');
 const shot=make('img','',pop),meta=make('small','',pop),head=make('strong','',pop),desc=make('p','',pop);
 const close=make('button','ba-close',pop,'×');close.setAttribute('aria-label','Закрыть ориентир');
 const seaLabels=[['Чёрное море',35.67,44.35],['Азовское море',35.93,45.831]].map(([label,lon,lat])=>({lon,lat,node:make('span','ba-sea',layer,label)}));
 let state,scene,vp,anim,loop,epoch=0,selected=mapProjects[0],poi=null,category='Все',show=true;
 let width=0,height=0,small=false,touring=false,timer,activeModel=null;
 // The sheet reuses the site's selected project, its catalog copy and the existing request form.
 const sheet=$('#atlas-residence'),dismiss=$('.ba-dismiss',sheet),enquire=$('.ba-enquire',sheet);
 let inset=0,insetFrame=0,panelWidth=0,panelHeight=0;
 const below=matchMedia('(max-width:760px) and (orientation:portrait), (max-aspect-ratio: 9/11)');
 function measureSheet(){
  if(sheet.hidden)return;
  panelWidth=sheet.offsetLeft+sheet.offsetWidth;
  panelHeight=height-sheet.offsetTop;
  screen.style.setProperty('--sheet-h',sheet.offsetHeight+'px');
 }
 function reframe(to){
  cancelAnimationFrame(insetFrame);
  if(!render||!scene){inset=to;return;}
  const start=performance.now(),from=inset;
  function tick(t){
   const f=reduced.matches||from===to?1:clamp((t-start)/340,0,1);
   inset=from+(to-from)*f*f*(3-2*f);
   if(!anim)schedule();
   if(f<1)insetFrame=requestAnimationFrame(tick);
  }
  tick(start);
 }
 new ResizeObserver(()=>{measureSheet();if(scene&&render)schedule();}).observe(sheet);
 function hideResidence(restoreFocus=false){
  if(sheet.hidden)return;
  sheet.hidden=true;screen.classList.remove('ba-reading');reframe(0);
  if(restoreFocus){
   const trigger=$('.ba-projects [aria-pressed=true]',screen)||$('.map-pin[aria-pressed=true]',screen)||view;
   trigger.focus({preventScroll:true});
  }
 }
 function showResidence(p,approach=false){
  sheet.classList.toggle("ba-approach",approach);
  const cover=$('.ba-cover',sheet);
  cover.src=$('#map-image').src;cover.alt=p.name;
  $('.ba-locality',sheet).textContent=p.location.replace(/^(Крым · )|( · Крым)$/g,'');
  $('h2',sheet).textContent=p.name;
  $('.ba-caption',sheet).textContent=$('#map-summary').textContent;
  $('.ba-features',sheet).replaceChildren(...all('#map-specs li').map(el=>el.cloneNode(true)));
  $('.ba-value strong',sheet).textContent=p.price;
  $('.ba-value small',sheet).textContent=p.priceNote;
  $('.ba-visit',sheet).href=$('#map-link').href;
  enquire.dataset.leadProject=p.slug;
  sheet.dataset.residenceId=p.slug;
  sheet.hidden=false;sheet.scrollTop=0;screen.classList.add('ba-reading');
  measureSheet();reframe(1);
  sheet.focus({preventScroll:true});
 }
 dismiss.onclick=()=>hideResidence(true);
 enquire.addEventListener('click',()=>hideResidence());
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!menu.open&&!sheet.hidden){
   e.preventDefault();e.stopImmediatePropagation();hideResidence(true);
  }
 });
 menu.addEventListener('toggle',()=>{if(menu.open)hideResidence();});
 const city=()=>scene?.key!=='crimea';
 const focal=()=>Math.max(width,height)*(city()?.98:1.55);
 function home(regional=!city()){
  const m=width<620;
  if(regional){
   if(screen.dataset.layout==='stack'){
    const top=clamp(height*.154+16,96,164);
    const bottom=height-phoneGrid.offsetTop+Math.min(98,height*.11);
    const room=Math.max(132,height-top-bottom);
    const span=Math.max(342000*width/(width-22),211000*width/room);
    return {x:0,y:-8000,z:0,pitch:16,yaw:0,span,offset:1-(top*2+room-4)/height};
   }
   const low=screen.dataset.layout==='wide';
   const span=Math.max(338000*width/Math.max(213,width-(low?Math.min(435,width*.49):176)),182000*width/Math.max(140,height-(low?120:Math.min(height*.35,354))));
   return {x:0,y:-8000,z:0,pitch:30,yaw:0,span,offset:low?-.055:.038};
  }
  if(scene.vista){
    const v=scene.vista;
    const {key,unit}=v,dx=key==='sudak'?(m?-34:-64):key==='yalta'?16:0;
    const orbit={sudak:-13,yalta:-9,saki:7,evpatoria:-6}[key];
    const x=v.cx+unit*dx,y=v.cy;
    return {x,y,z:0,detail:0,elevation:23+Math.min(14,v.at(x,y)),pitch:v.pitch-(m?10:key==='sudak'?2:0),
            yaw:v.yaw+orbit*(m?.52:1),span:v.w*(m?(key==='saki'?.81:key==='sudak'?.946:.911):.987),offset:height<=405?-.126:m?-.037:-.065};
  }
  const [lon,lat,w,yaw,pitch]={
    evpatoria:[33.369,45.189,11800,-7,54],saki:[33.568,45.118,9500,-26,49],
    sudak:[34.9775,44.8389,4800,5,57],yalta:[34.201,44.5021,6900,-12,56]
  }[scene.key];
  const [x,y]=scene.coord(lon,lat);
  return {x,y,z:0,detail:0,elevation:0,pitch:m?pitch-7:pitch,yaw:yaw,span:w*(m?(scene.key==='evpatoria'?1.06:.93):.98),offset:m?-.025:-.09};
 }
 function targetModel(p){
  const [x,y]=p.pos;
  const span=(small?[99,145,192,185,90,133]:[126,187,253,237,114,169])[p.i]*Math.max(1,width/height*.535);
  const pitch=small?55:[64,68,67,62,69,65][p.i];
  const yaw=(small?[-6,-4,-44,-8,-20,22]:[-8,-5,-40,-4,-23,27])[p.i];
  // Match the exact transform used by the city's building shader.
  const d=scene.vista,scale=d?d.scale*d.unit:1,z=p.top*(small?.38:.396);
  const elevation=d?d.pads[scene.models.indexOf(p)][0]+z*d.scale:0;
  return {x,y,z,detail:1,elevation,pitch,yaw,span:span*scale,offset:small?-.01:-.045};
 }
 const dest=p=>routes[p.slug];
 function camera(c){
  const a=c.yaw*pi/180,t=c.pitch*pi/180,ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(t),st=Math.sin(t);
  const f=focal(),dist=c.span*f/width;
  const focus=[c.x,c.y,scene.altitude(c.x,c.y)+c.z];
  const d=scene.vista,detail=c.detail||0;
  const scenic=d?1:0,vistaScale=d?d.scale:1,vistaZ=c.elevation||0;
  const room=inset*detail;
  const shift=below.matches?0:room*panelWidth/width;
  const lift=below.matches?room*Math.max(0,panelHeight-70)/height:0;
  const fit=1-shift*.92-lift*.22;
  return {focus,detail,scenic,vistaScale,vistaZ,shift,right:[ca,sa,0],up:[-sa*ct,ca*ct,st],eye:[sa*st,-ca*st,ct],offset:c.offset+lift,width,height,dist,f:f*fit,scale:city()?clamp(c.span/1750,1,6.1):1};
 }
 function project(x,y,z){
  const v=vp,q=[x-v.focus[0],y-v.focus[1],(z)-v.focus[2]];
  const dot=a=>q[0]*a[0]+q[1]*a[1]+q[2]*a[2];
  const d=v.dist-dot(v.eye);
  if(d<.05*v.dist)return [-5000,-5000];
  return [width*.5*(1+v.shift)+dot(v.right)*v.f/d,height*(.5-v.offset*.5)-dot(v.up)*v.f/d];
 }
 function at(lon,lat,dz=0){
  return projectedPosition(scene.coord(lon,lat),dz);
 }
 function landmarkPosition(o){
  const point=scene.coord(o.lon,o.lat);
  return scene.vista ? scene.vista.landmark(o.id,point) : point;
 }
 function projectedPosition([x,y],dz=0){
  let altitude=scene.altitude(x,y)+dz;
  if(vp.scenic){
    const d=scene.vista;
    const h=vp.focus[2]+(d.at(x,y)-vp.vistaZ+dz*vp.vistaScale/vp.scale)*d.unit;
    altitude+=(h-altitude)*vp.scenic;
  }
  return project(x,y,altitude);
 }
 function placeNode(node,x,y){node.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';}
 function marker(kind,txt,fn){
  const node=make('div','ba-anchor '+kind,layer),line=make('i','ba-stem',node),dot=make('i','ba-dot',node);
  const button=make('button','ba-button',node,txt);
  dot.onclick=fn;
  button.onclick=fn;
  return {node,line,dot,button};
 }
 // Four city entrances share the same project list as the catalogue and city views.
 const directory=make('nav','ba-directory',layer);
 directory.setAttribute('aria-label','Города и проекты Крыма');
 const phoneGrid=make('div','ba-phone-grid',directory);
 const cityNodes=cities.map(([name,lon,lat,key])=>{
  const mk=marker('ba-city ba-main ba-water',name,()=>{interrupt();enter(key);});
  mk.node.dataset.city=name;mk.button.setAttribute('aria-label',name+' · открыть 3D-сцену');
  directory.append(mk.node);
  const links=make('div','ba-residences',directory);
  const projects=mapProjects.filter(p=>dest(p)===key).map(p=>{
   const b=make('button','ba-residence',links);
   b.dataset.residence=p.slug;
   b.setAttribute('aria-label',p.name+' · '+name);
   const img=make('img','',b);img.alt='';img.src='covers/'+p.slug+'-mobile.webp';
   const label=make('span','',b);
   make('strong','',label,p.name);make('small','',label,name);
   b.onclick=()=>selectMapProject(p.slug);
   return b;
  });
  return {...mk,name,lon,lat,key,links,projects};
 });
 function layoutOverview(locate=at){
  const portrait=screen.dataset.layout==='stack';
  const low=screen.dataset.layout==='wide';
  const markers=cityNodes.map(m=>locate(m.lon,m.lat));
  const unit=clamp(width/390,.92,1.3);
  const slots=[[-56,26],[-57,56],[57,33],height<680?[49,31]:[33,43]];
  const gutter=Math.min(width*.04,64);
  const east=width-gutter-Math.max(cityNodes[3].links.offsetWidth,cityNodes[2].links.offsetWidth);
  const groupHeight=m=>m.button.offsetHeight+m.links.offsetHeight;
  const margin=low?clamp(height*.14,55,90):clamp(height*.1,78,100);
  const westTop=low?Math.max(50,height*.24):Math.min(height*.538,height-margin-groupHeight(cityNodes[0])-groupHeight(cityNodes[1])-18);
  const rightSecond=height-margin-groupHeight(cityNodes[3]);
  const groups=low?
   [[gutter,Math.min(westTop,height-margin-groupHeight(cityNodes[0])-groupHeight(cityNodes[1])-12)],
    [gutter,height-margin-groupHeight(cityNodes[1])],
    [east,Math.min(height*.29,rightSecond-groupHeight(cityNodes[2])-12)],[east,rightSecond]]:
   [[gutter,westTop],[width*.195,Math.min(height*.755,height-margin-groupHeight(cityNodes[1]))],
    [width*.825,height*.60],[Math.min(width*.565,width*.818-cityNodes[3].links.offsetWidth-5),Math.min(rightSecond,height*.756)]];
  cityNodes.forEach((m,i)=>{
   const [x,y]=markers[i];
   const w=m.button.offsetWidth,h=m.button.offsetHeight;
   const boxW=Math.max(w,m.links.offsetWidth);
   const boxH=h+m.links.offsetHeight;
   let a,b;
   if(portrait){
    a=clamp(x+slots[i][0]*unit-w/2,7,width-w-7);
    b=Math.min(y+slots[i][1]*unit-h/2,phoneGrid.offsetTop-h-45);
   }else{
    a=clamp(groups[i][0],12,width-boxW-16);
    b=Math.min(groups[i][1],height-boxH-margin);
   }
   a=Math.round(a);b=Math.round(b);
   placeNode(m.node,x,y);placeNode(m.button,a-x,b-y);placeNode(m.links,a,b+h);
   // Keep the sloping western leader clear of long residence captions in landscape.
   const elbow=low&&i===0;
   const dx=clamp(x,a+4,a+(elbow?boxW+4:w-4))-x;
   const dy=elbow?b+h*.5-y:clamp(y,b+5,b+h-5)-y;
   if(elbow)m.button.style.setProperty('--leader',Math.max(0,x+dx-a-w)+'px');
   m.line.style.width=Math.hypot(dx,dy)+'px';m.line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
   rect(a,b,w,h);
   if(!portrait)rect(a,b+h,boxW,boxH-h);
  });
  for(const [i,m] of seaLabels.entries()){
   m.node.hidden=low||portrait&&height<615;
   if(m.node.hidden)continue;
   const w=m.node.offsetWidth,h=m.node.offsetHeight;
   const [x,y]=i?locate(m.lon,m.lat):[width*.866,height*.855];
   const a=clamp(x-w/2,8,width-w-8);
   const b=i?y:portrait?Math.min(markers[3][1]+40*unit,phoneGrid.offsetTop-56):y;
   if(free(a,b,w,h))placeNode(m.node,a,b);else m.node.hidden=true;
  }
 }
 const pins=mapProjects.map(p=>{
  const mk=marker('ba-photo','',()=>selectMapProject(p.slug));
  mk.node.dataset.project=p.slug;mk.button.classList.add('ba-pin');
  const img=make('img','',mk.button);img.alt='';img.src='covers/'+p.slug+'-mobile.webp';
  make('b','',mk.button,p.name);
  return {...mk,p};
 });
 const places=pois.map(o=>{
  const mk=marker('ba-place','',()=>pickPoi(o,false));
  mk.button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[o.cat]+'"/></svg>';
  const text=make('span','',mk.button,o.title);
  if(['juma-jami','saki-lake','sudak-fortress','nikita-garden'].includes(o.id)){
   const img=make('img','ba-landmark-photo',mk.button);img.alt='';img.loading='lazy';img.src='atlas/photos/'+o.id+'.webp';
  }mk.node.dataset.place=o.id;
  mk.button.setAttribute('aria-label',o.title);return {...mk,o,text};
 });
 function visible([x,y]){return x>3&&y>5&&x<width-3&&y<height-4;}
 let taken=[];
 function free(x,y,w,h){
  return x>=5&&x+w<=width-5&&y>=4&&y+h<height-6&&!taken.some(r=>x+w+3>r[0]&&x<r[2]+3&&y+h+2>r[1]&&y<r[3]+2);
 }
 function rect(x,y,w,h){taken.push([x,y,x+w,y+h]);}
 function position(m,pos,choices,force=false){
  const [x,y]=pos;
  if(!visible(pos)){m.node.hidden=true;return;}
  m.node.hidden=false;
  const w=m.button.offsetWidth,h=m.button.offsetHeight;
  const candidates=choices.map(([dx,dy])=>[Math.round(x+dx*w/2+(dx?Math.sign(dx)*6:0)-w/2),Math.round(y+dy*h/2+(dy?Math.sign(dy)*6:0)-h/2)]);
  const good=candidates.find(([a,b])=>free(a,b,w,h));
  if(!good&&!force){m.node.hidden=true;return;}
  const [a,b]=good||[clamp(candidates[0][0],5,width-w-5),clamp(candidates[0][1],5,height-h-5)];
  rect(a,b,w,h);
  placeNode(m.node,x,y);placeNode(m.button,a-x,b-y);
  const dx=clamp(x,a+4,a+w-4)-x,dy=clamp(y,b+3,b+h-3)-y;
  const len=Math.hypot(dx,dy);
  m.line.style.width=len+'px';m.line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
  m.line.hidden=len<3;
 }
 function labels(){
  const main=!city(),ratio=home().span/state.span;

  const bounds=screen.getBoundingClientRect();
  taken=[];
  for(const el of [bar,back,sheet,$('.cr-map-tools'),$('.atlas-camera-controls'),$('.cr-map-bottom'),subnav,hint]){
   const r=el.getBoundingClientRect();if(r.width&&r.height)rect(r.left-bounds.left,r.top-bounds.top,r.width,r.height);
  }
  ring.hidden=true;
  if(main)layoutOverview();else for(const label of seaLabels)label.node.hidden=true;
  if(!main&&show&&ratio<3)for(const o of pois){
   if(o.scene!==scene.key||!['juma-jami','saki-lake','sudak-fortress','nikita-garden'].includes(o.id))continue;
   const [x,y]=projectedPosition(landmarkPosition(o));if(visible([x,y]))rect(x-9,y-9,18,18);
  }
  for(const m of pins){
   const model=scene.models.find(q=>q.slug===m.p.slug);
   m.node.hidden=main||!model;
   if(m.node.hidden)continue;
   const focused=m.p.slug===selected.slug&&Boolean(activeModel);
   m.node.classList.toggle('ba-selected',focused);
   m.button.setAttribute('aria-pressed',String(m.p===selected));
   const pos=at(m.p.lon,m.p.lat,model?model.top*vp.scale:0);
   const close=focused&&vp.detail>.93;
   m.node.classList.toggle('ba-docked',close);
   if(close){
    const l=small?12:25,t=height<500?58:small?111:82;
    placeNode(m.node,l,t);placeNode(m.button,0,0);
    rect(l,t,m.button.offsetWidth,m.button.offsetHeight);
    const [cx,cy]=at(m.p.lon,m.p.lat,model.top*.38);
    const rx=Math.min(width*.47,vp.f/vp.dist*[52,67,92,102,45,68][model.i]);
    rect(cx-rx,cy-rx*.63,rx*2,rx*1.27);
    continue;
   }
   const side=pos[0]<width*.5?1:-1;
   const inline=height<=405&&vp.scenic>.5?[[side*2.52,-.65],[side*2.35,.2],[side*1.94,.39]]:[];
   position(m,pos,[...inline,[0,focused?(small?-2.8:-3.35):-1.9],[-1.3,-1.35],[1.3,-1.35],[0,-2.8],[-1.2,.6],[1.2,.8],[0,1.35]],true);
   if(model&&visible(pos)){
    const [rx,ry]=at(m.p.lon,m.p.lat);const extent=focused?Math.min(width*.26,278):(small?30:70);
    rect(rx-extent,ry-extent*.55,extent*2,extent*1.1);
    rect(rx-13,ry-(small?67:115),26,small?67:115);
   }
   if(model&&focused&&visible(pos)){
    const [x,y]=at(m.p.lon,m.p.lat);
    ring.hidden=false;placeNode(ring,x,y);
   }
  }
  const priority=['sudak-fortress','juma-jami','saki-lake','nikita-garden','yalta-promenade','alchak-beach','saki-park','moynaki'];
  for(const m of places.slice().sort((a,b)=>Number(priority.includes(b.o.id))-Number(priority.includes(a.o.id)))){
   const o=m.o;
   m.node.hidden=main||vp.detail>.6||!show||o.scene!==scene.key||(category!=='Все'&&category!==o.cat)||o===poi;
   if(m.node.hidden)continue;
   const featured=priority.includes(o.id);
   if(vp.scenic>.48&&category==='Все'&&ratio<1.6&&!poi){
    const keep={yalta:['nikita-garden','yalta-beach','massandra-palace'],sudak:['sudak-fortress','alchak-beach'],evpatoria:['juma-jami','gorkogo'],saki:['saki-lake','saki-park']}[scene.key];
    if(!keep.includes(o.id)){m.node.hidden=true;continue;}
   }
   const preview=!main&&!small&&height>405&&!!$('.ba-landmark-photo',m.button)&&ratio<3;
   m.button.classList.toggle('ba-featured',preview);
   m.text.hidden=(!featured||small||height<=405)&&ratio<1.75;
   const options=preview?[[0,-2.05],[-1,-1.76],[1,-1.76],[-1.8,0],[1.8,0],[0,1.78],[-2.8,-1.62],[2.8,-1.62],[-2.5,1.4],[2.5,1.4]]:
    [[0,-1.6],[1,-1.3],[-1,-1.3],[0,1.45],[0,-2.45],[1,0],[-1,0],[1.8,-1.8],[-1.8,1.8],[-1.8,-1.8],[1.8,1.8],[0,-3.65],[-4.2,-2.7],[4.2,-2.7]];
   const lift=({'juma-jami':99,'sudak-fortress':74,'saki-park':59,'nikita-garden':65,'massandra-palace':27})[o.id]||0;
   const origin=projectedPosition(landmarkPosition(o),vp.scenic*lift*vp.scale/vp.vistaScale);
   if(vp.scenic>.5&&o.id==='nikita-garden')options.unshift([-2.36,-1.7],[-2.25,-1.25]);
   if(vp.scenic>.5&&o.id==='sudak-fortress')options.unshift([1.54,-1.09],[1.68,-.58]);
   position(m,origin,options);
   if(m.node.hidden&&preview){
    m.button.classList.remove('ba-featured');
    position(m,origin,[[0,-2],[-1,-2],[1,-2],[0,1.65]]);
   }
  }
  placeDot.hidden=true;
  if(poi){
   const [x,y]=projectedPosition(landmarkPosition(poi));
   if(visible([x,y])){
    placeDot.hidden=false;
    placeNode(placeDot,x,y);
   }
   const w=pop.offsetWidth,h=pop.offsetHeight;
   const left=clamp(x-w/2,9,width-w-9);
   const top=clamp(y>h+85?y-h-21:y+20,small?62:68,Math.max(66,height-h-67));
   placeNode(pop,left,top);
  }
  const icon=$('svg',compass);icon.style.transform='rotate('+state.yaw+'deg)';
  hero.dataset.mapDetail=activeModel?'model':city()?'city':'atlas';
  hero.dataset.zoom=ratio.toFixed(2);
 }
 function paint(){
  if(!scene)return;
  vp=camera(state);
  if(!scene.vista&&vp.dist<2200)for(const model of scene.models)if(Math.hypot(model.pos[0]-state.x,model.pos[1]-state.y)<930)patch(model);
  render(scene,vp,reduced.matches?0:performance.now());labels();
 }
 function sizeOverview(){
  const stack=(width<735&&height>=480&&width<height*1.07)||height>width*1.1;
  const mode=stack?'stack':height<630||width<800?'wide':'standard';
  if(screen.dataset.layout!==mode){
   screen.dataset.layout=mode;
   for(const m of cityNodes)for(const button of m.projects)(stack?phoneGrid:m.links).append(button);
  }
  screen.style.setProperty('--stage-h',height+'px');
 }
 function resize(){
  const before=width&&scene&&Math.abs(state.span/home().span-1)<.01;
  width=host.clientWidth;height=host.clientHeight;small=width<690;sizeOverview();
  const density=Math.min(Math.max(devicePixelRatio||1,small?1.5:1.32),small?1.85:1.55,Math.sqrt(2500000/(width*height)));
  canvas.width=Math.max(1,Math.round(width*density));canvas.height=Math.max(1,Math.round(height*density));
  if(scene&&!anim&&(before||!city()&&!window.BarnArrival))state=home();
  if(scene&&activeModel&&!anim)state=targetModel(activeModel);
  measureSheet();
  paint();
 }
 function stop(){
  if(anim){cancelAnimationFrame(anim.frame);anim.finish(false);anim=null;}
 }
 function fly(to,duration=1100){
  stop();
  if(reduced.matches||!duration){state={...to};paint();return Promise.resolve(true);}
  const from={...state},start=performance.now();
  // Always take the short route, even after the visitor has rotated the city.
  from.yaw=to.yaw+((from.yaw-to.yaw+900)%360)-180;
  return new Promise(finish=>{
   const tick=t=>{
    const f=clamp((t-start)/duration,0,1),k=f*f*(3-2*f);
    const span=from.span*Math.pow(to.span/from.span,k);
    const kt=Math.abs(from.span-to.span)<1?k:(span-from.span)/(to.span-from.span);
    for(const n of Object.keys(to)){
      const a=n==='x'||n==='y'||n==='elevation'?kt:k;
      const initial=from[n]??0;
      state[n]=n==='span'?span:initial+(to[n]-initial)*a;
    }
    if(f===1)anim=null;
    paint();
    if(f<1)anim.frame=requestAnimationFrame(tick);
    else {anim=null;finish(true);}
   };
   anim={finish,frame:requestAnimationFrame(tick)};
  });
 }
 function clearPopup(){poi=null;pop.hidden=true;placeDot.hidden=true;}
 function stopTour(){touring=false;clearTimeout(timer);tour.textContent='▶ Облёт';tour.setAttribute('aria-pressed','false');}
 function interrupt(){
  window.BarnArrival?.finish();
  for(const cover of all('.ba-transition',host))cover.remove();
  ++epoch;stop();stopTour();clearPopup();message();menu.open=false;screen.classList.remove('ba-flying');
 }
 function sync(){
  const key=scene.key,regional=!city();
  hero.dataset.scene=key;hero.dataset.model=activeModel?.slug||'';
  back.hidden=regional;directory.hidden=!regional;
  title.classList.toggle('ba-branded',regional);
  title.disabled=regional;
  if(regional&&window.BarnSignature){
   title.replaceChildren(window.BarnSignature());
   title.setAttribute('aria-label','Крым by BARN Estate');
   title.removeAttribute('title');
  }else{
   title.replaceChildren();
   make('span','ba-town',title,names[key]);
   const byline=window.BarnSignature?.().querySelector('.ba-byline');
   if(byline){byline.setAttribute('aria-hidden','true');title.append(byline);}
   title.setAttribute('aria-label','Показать весь город · '+names[key]);
   title.title='Показать весь город';
  }
  view.setAttribute('aria-label',regional?'Карта Крыма. Выберите город или проект.':'Карта города. Нажмите на проект для приближения. Перемещение стрелками, поворот с Shift.');
  $('.atlas-camera-controls').hidden=regional;
  $('[data-camera="reset"]').setAttribute('aria-label','Вернуться к панораме города');
  hint.hidden=!regional;subnav.hidden=regional;
  if(subnav.dataset.scene!==key){
   subnav.dataset.scene=key;
   subnav.replaceChildren();
   if(!regional)for(const p of scene.models){
    const b=make('button','',subnav,p.name);
    b.dataset.target=p.slug;b.onclick=()=>selectMapProject(p.slug);
   }
  }
  for(const b of subnav.children)b.setAttribute('aria-pressed',String(b.dataset.target===activeModel?.slug));
 }
 // A selection can originate from a partly scrolled map or the project list below it.
 function alignStage(){
  const top=screen.getBoundingClientRect().top;
  if(top < -1)window.scrollTo({top:window.scrollY+top,behavior:reduced.matches?'instant':'smooth'});
 }
 function restore(){alignStage();interrupt();return change('crimea');}
 function cityHome(){if(!city())return;alignStage();interrupt();return change(scene.key);}
 function snapshot(){
  if(reduced.matches)return null;
  const cover=make('canvas','ba-transition',host);
  cover.width=canvas.width;cover.height=canvas.height;
  render(scene,vp,performance.now());
  cover.getContext('2d').drawImage(canvas,0,0);
  return cover;
 }
 function reveal(cover,ms=380){
  if(!cover)return;
  const fade=cover.animate([{opacity:1},{opacity:0}],{duration:ms,easing:'ease-in-out'});
  fade.onfinish=fade.oncancel=()=>cover.remove();
 }
 function releaseCities(old,key){
  if(!small)return;
  for(const [id,promise] of cache){
   if(id==='crimea'||id===key||id===old.key)continue;
   // Keep compact panoramas and pending loads. The geographic fallback
   // has its own large imagery and must still be released on mobile.
   if(!lowMemory&&!geographicViews.has(id))continue;
   geographicViews.delete(id);
   cache.delete(id);
   promise.then(data=>{
    if(scene===data)return;
    data.image?.close();
    for(const p of data.models){p.image?.close();loadingGround.delete(p.slug);}
   },()=>{});
  }
 }
 async function change(key,model=null,read=false){
  const token=++epoch;
  stop();clearPopup();menu.open=false;message();
  if(!read||scene.key!==key)hideResidence();
  const switching=scene.key!==key;
  const valid=()=>token===epoch;
  if(switching){
   // The peninsula has one fixed framing. Switch directly to the destination panorama.
   const old=scene;
   const note=setTimeout(()=>{if(valid())message('Загружаем рельеф · '+names[key]);},650);
   let cover;
   try{
    const next=await destination(key);
    if(!valid())return;
    cover=snapshot();
    scene=next;activeModel=null;
    directory.hidden=city();state=home();
    if(city()&&dest(selected)!==key)selectMapProject(model?.slug||scene.models[0].slug,false);
    sync();paint();message();reveal(cover);
    releaseCities(old,key);
   }catch(err){
    cover?.remove();
    if(valid()){
     console.error(err);scene=old;activeModel=null;state=home();sync();paint();
     message('Не удалось загрузить город. Попробуйте ещё раз.');
    }
    return;
   }finally{clearTimeout(note);}
  }
  if(!valid()||!city())return;
  const target=model?scene.models.find(p=>p.slug===model.slug):null;
  if(!target){
   if(!switching){
    const returning=activeModel||state.detail>0;
    activeModel=null;sync();
    if(returning)screen.classList.add('ba-flying');
    if(await fly(home(),returning?890:520)&&valid())screen.classList.remove('ba-flying');
   }
   return;
  }
  if(!scene.vista)patch(target);
  if(read&&activeModel===target&&vp.detail>.99){
   showResidence(selected);return;
  }
  if(switching&&!reduced.matches){
   // A direct project link still shows the correct city first. A new choice cancels the approach.
   await new Promise(resolve=>setTimeout(resolve,560));
   if(!valid())return;
  }
  screen.classList.add('ba-flying');
  if(activeModel&&activeModel!==target&&state.detail>.1){
   hideResidence();
   activeModel=null;sync();
   if(!await fly(home(),650)||!valid())return;
  }
  if(read)showResidence(selected,state.detail<.94);
  activeModel=target;sync();
  const ok=await fly(targetModel(target),state.detail>.95?410:1080);
  if(ok&&valid())screen.classList.remove('ba-flying');
 }
 function enter(key){alignStage();return change(key);}
 function distance(o){
  const r=pi/180,a=selected.lat*r,b=o.lat*r;
  const km=12742*Math.asin(Math.sqrt(Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin((o.lon-selected.lon)*r/2)**2));
  return km<1?Math.round(km*100)*10+' м':km.toLocaleString('ru-RU',{maximumFractionDigits:1})+' км';
 }
 async function pickPoi(o,move){
  alignStage();interrupt();hideResidence();setShow(true);
  if(move&&scene.key!==o.scene){
   const token=epoch+1;
   await change(o.scene);
   if(epoch!==token||scene.key!==o.scene)return;
  }
  const [x,y]=landmarkPosition(o);
  if(move){
   if(city()){
    activeModel=null;sync();
    const base=home();
    const elevation=scene.vista?scene.vista.at(x,y):0;
    const span=Math.min(base.span,Math.max(2900,(scene.vista?.w||0)*.46));
    const ok=await fly({...base,x,y,elevation,offset:-.24,span},620);
    if(!ok)return;
   }
  }
  poi=o;shot.src='atlas/photos/'+o.id+'.webp';shot.alt=o.title;
  meta.textContent=o.cat+' · '+distance(o)+' по прямой от «'+selected.name+'»';
  head.textContent=o.title;desc.textContent=o.desc;pop.hidden=false;labels();close.focus({preventScroll:true});
 }
 function setShow(on){
  show=on;toggle.setAttribute('aria-pressed',String(on));$('[data-poi-state]').textContent=on?'✓':'–';
  if(!on)clearPopup();labels();
 }
 function bind(){
  close.onclick=()=>{clearPopup();labels();view.focus({preventScroll:true});};
  toggle.onclick=()=>setShow(!show);
  all('[data-poi-filter]').forEach(b=>b.onclick=()=>{
   category=b.dataset.poiFilter;clearPopup();
   all('[data-poi-filter]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
   all('[data-poi-option]').forEach(el=>el.hidden=category!=='Все'&&el.dataset.category!==category);
   setShow(true);
  });
  all('[data-poi-option]').forEach(b=>b.onclick=()=>pickPoi(pois.find(o=>o.id===b.dataset.poiOption),true));

  back.onclick=restore;title.onclick=cityHome;
  compass.onclick=()=>{if(city()&&!screen.classList.contains("ba-flying")){interrupt();fly({...state,yaw:0},550);}};
  $('[data-camera="reset"]').onclick=cityHome;
  document.addEventListener('barn-map-selection',e=>{
   selected=mapProjects.find(p=>p.slug===e.detail.slug);
   const list=$('#selected-project .map-list'),item=$('.map-option[aria-pressed="true"]',list);
   if(list&&item&&list.scrollWidth>list.clientWidth)list.scrollLeft+=item.getBoundingClientRect().left-list.getBoundingClientRect().left-(list.clientWidth-item.clientWidth)/2;
   if(!e.detail.focus)return;
   interrupt();
   alignStage();
   change(dest(selected),selected,e.detail.showCard);
  });
  tour.onclick=async()=>{
   if(touring){interrupt();paint();return;}
   alignStage();interrupt();hideResidence();touring=true;tour.textContent='■ Стоп';tour.setAttribute('aria-pressed','true');
   let i=0;
   async function step(){
    if(!touring)return;
    if(i===mapProjects.length){stopTour();return;}
    const p=mapProjects[i++];selectMapProject(p.slug,false);
    if(scene.key!==dest(p)){
     await change(dest(p));
     const token=epoch;
     await new Promise(resolve=>setTimeout(resolve,reduced.matches?400:900));
     if(!touring||token!==epoch)return;
    }
    await change(dest(p),p);
    if(!touring)return;
    if(!reduced.matches){
     const ok=await fly({...state,yaw:state.yaw+17,pitch:state.pitch-4},2300);
     if(!ok||!touring)return;
    }
    timer=setTimeout(step,reduced.matches?1800:650);
   }
   await step();
  };
  document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
    if(menu.open){menu.open=false;return;}
    if(poi||anim||touring||screen.classList.contains('ba-flying')){interrupt();if(activeModel||state.detail>0)cityHome();else paint();return;}
    if(activeModel)cityHome();else if(city())restore();
   }
  });
  view.addEventListener('keydown',e=>{
   if(!city()||screen.classList.contains("ba-flying"))return;
   if(e.key.startsWith('Arrow')){
    interrupt();e.preventDefault();
    const dx=e.key==='ArrowRight'?-48:e.key==='ArrowLeft'?48:0;
    const dy=e.key==='ArrowUp'?48:e.key==='ArrowDown'?-48:0;
    if(e.shiftKey)rotate(dx*.3,dy*.22);else pan(dx,dy);paint();
   }
  });
  gestures();
 }
 function limit(c){
  const rx=scene.sx*.315,ry=scene.sy*.34;
  c.x=clamp(c.x,-rx,rx);c.y=clamp(c.y,-ry,ry);
  return c;
 }
 function modelAt(px,py){
  let hit=null,best=1;
  for(const p of scene.models){
   const [x,y]=at(p.lon,p.lat,p.top*vp.scale*.48);
   const scale=vp.scenic>.5?vp.vistaScale*scene.vista.unit:vp.scale;
   const pixels=vp.f*scale/vp.dist;
   const r=clamp([62,77,101,110,56,86][p.i]*pixels,small?34:51,width*.33);
   const d=Math.hypot((px-x)/r,(py-y)/Math.max(r*.76,p.top*pixels*.64,42));
   if(d<best){best=d;hit=p;}
  }
  return hit;
 }
 function pan(dx,dy){
  const a=state.span/width,b=dy/Math.cos(state.pitch*pi/180);
  state.x-=a*(dx*vp.right[0]+b*vp.right[1]);state.y+=a*(b*vp.right[0]-dx*vp.right[1]);
  limit(state);
 }
 function rotate(x,y){
  state.yaw=(state.yaw+x)%360;
  state.pitch=clamp(state.pitch+y,0,city()?71:56);
 }
 function schedule(){if(!loop)loop=requestAnimationFrame(()=>{loop=null;paint();});}
 function gestures(){
  const pointers=new Map();let start=null,pinch=false;
  canvas.oncontextmenu=e=>{if(city())e.preventDefault();};
  canvas.onpointerdown=e=>{
   if(!sheet.hidden){hideResidence();return;}
   if(!city()||screen.classList.contains('ba-flying'))return;
   interrupt();canvas.setPointerCapture(e.pointerId);
   if(!pointers.size){start=[e.clientX,e.clientY];pinch=false;}else pinch=true;
   pointers.set(e.pointerId,[e.clientX,e.clientY]);
   canvas.classList.add('drag');schedule();
  };
  const measure=()=>{
   const [a,b]=Array.from(pointers.values());
   return Math.atan2(a[1]-b[1],a[0]-b[0]);
  };
  canvas.onpointermove=e=>{
   const p=pointers.get(e.pointerId);if(!p||!city())return;
   const dx=e.clientX-p[0],dy=e.clientY-p[1];
   const was=pointers.size===2?measure():null;
   pointers.set(e.pointerId,[e.clientX,e.clientY]);
   if(was!==null){
    rotate((measure()-was)*180/pi,0);pan(dx*.5,dy*.5);
   }else if(e.buttons===2||e.shiftKey)rotate(dx*.35,dy*.27);
   else pan(dx,dy);
   schedule();
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
   if(!pointers.delete(e.pointerId)||pointers.size)return;
   canvas.classList.remove('drag');
   if(!city())return;
   if(pinch)return;
   if(e.type==='pointerup'&&e.button===0&&start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<5){
    const hit=modelAt(e.offsetX,e.offsetY);
    if(hit)selectMapProject(hit.slug);
   }
  };
 }
 async function init(){
  window.BarnArrival?.prepare();
  screen.classList.add('ba-loading');message('Загружаем Крым');
  scene=await load('crimea');
  width=host.clientWidth;height=host.clientHeight;small=width<690;sizeOverview();
  const opening=window.BarnArrival;
  const approach=k=>{
   const target=home(),t=1-k;
   const arc=Math.sin(k*pi)*t;
   state={...target,span:target.span*Math.exp(t*(small?.611:.719)),
    pitch:target.pitch+(62-target.pitch)*t-3.1*arc,yaw:-17*t-2.4*arc,
    x:target.x+22100*t-12500*arc,y:target.y-61400*t+7400*arc,offset:target.offset-.047*t};
   if(vp)paint();
  };
  state=home();
  if(opening)approach(0);
  screen.classList.add('is-webgl','ba-ready');screen.classList.remove('ba-loading');
  hero.dataset.mapEngine='webgl2';sync();resize();bind();message();
  new ResizeObserver(()=>{if(width!==host.clientWidth||height!==host.clientHeight)resize();}).observe(host);
  document.fonts.ready.then(paint);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();interrupt();message('Восстанавливаем карту');});
  canvas.addEventListener('webglcontextrestored',()=>{render=BarnAtlasGL.create(canvas);paint();message();});
  // A low-frequency idle pass animates only visible water. Stop for offscreen or reduced-motion views.
  let visible=true,loss=false;
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;}).observe(screen);
  canvas.addEventListener('webglcontextlost',()=>{loss=true;});
  canvas.addEventListener('webglcontextrestored',()=>{loss=false;});
  let last=0;
  function water(time){
   if(window.BarnArrival||!visible||document.hidden||loss||reduced.matches||anim||loop||canvas.classList.contains('drag'))return;
   if(!scene||!vp||time-last<(scene.vista?39:83))return;
   render(scene,vp,time);last=time;
  }
  function idle(time){
   if(!document.hidden&&visible&&!reduced.matches)water(time);
   requestAnimationFrame(idle);
  }
  requestAnimationFrame(idle);
  // A shareable scene link does not touch the request form's project parameters.
  const params=new URLSearchParams(location.search),link=params.get('atlas');
  const requested=mapProjects.find(p=>p.slug===link);
  const cityLink=cities.some(c=>c[3]===link);
  // Start common materials and the requested panorama first. The intro
  // never waits for a download. Avoid speculative data on metered links.
  const network=navigator.connection;
  const direct=requested?dest(requested):cityLink?link:null;
  const warm=opening&&!document.hidden&&!location.hash&&!reduced.matches&&
     !network?.saveData&&!['slow-2g','2g','3g'].includes(network?.effectiveType);
  if(direct||warm){
   const first=direct||'saki';
   const primary=load(first).catch(()=>{});
   if(warm&&!lowMemory&&window.Worker&&location.protocol!=='file:'){
    primary.then(data=>{if(data?.vista)render.prime(data);});
    const rest=()=>{
     if(document.hidden)return;
     for(const [,,,key] of cities)if(key!==first)load(key).catch(()=>{});
    };
    if(direct)primary.then(rest);
    else rest();
   }
  }
  if(opening)await opening.run(approach);
  if(epoch===0){
   if(requested)selectMapProject(requested.slug,true,params.get('card')==='1');
   else if(cityLink)enter(link);
  }
 }
 function flatAtlas(){
  message();pop.remove();host.replaceChildren();bar.remove();back.remove();compass.remove();subnav.remove();hint.hidden=false;
  screen.classList.remove('ba-loading','is-webgl','ba-ready');
  layer.replaceChildren(directory);screen.append(layer);
  for(const m of cityNodes){
   m.button.setAttribute('aria-label','Открыть город · '+m.name);
   m.dot.onclick=m.button.onclick=()=>flat.enter(m.key);
  }
  const flat=window.initCrimeaFallback({
   dest, names, directory, showResidence, hideResidence, alignStage,
   layout(w,h){
    width=w;height=h;small=width<690;sizeOverview();
    const camera=home(true),mapWidth=Math.min(w,370000*w/camera.span*.895);
    const mapHeight=mapWidth*2048/3200;
    const dy=-camera.offset*h*.5;
    taken=[];
    layoutOverview((lon,lat)=>[w/2+(lon-34.425)*78426.0928*mapWidth/370000,h/2+dy-(lat-45.21)*111132*mapHeight/238000]);
    return {mapWidth,dy};
   }
  });
  document.fonts.ready.then(()=>flat.refresh());
 }
 if(!render)flatAtlas();
 else init().catch(err=>{console.error(err);flatAtlas();});
})();