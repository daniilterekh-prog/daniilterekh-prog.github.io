/* Opening title and camera use the same reveal clock. */
(() => {
 'use strict';
 const root=document.documentElement;
 const entrance=document.getElementById('ba-arrival');
 // Use the very same letterforms and wordmark even when motion is disabled.
 const signature=entrance.querySelector('.ba-signature').cloneNode(true);
 window.BarnSignature=()=>signature.cloneNode(true);
 if(!root.classList.contains('ba-arriving')){entrance.remove();return;}
 const began=performance.now(),events=new AbortController();
 const compact=new URLSearchParams(location.search).has('atlas');
 const hold=compact?1430:1920,flight=compact?2630:3380;
 const options={signal:events.signal};
 const ease=n=>n<=0?0:n>=1?1:n*n*(3-2*n);
 let start=null,land,resolve,raf,timer,clouds,done=false,stamp=-100;
 function finish(){
   if(done)return;
   done=true;
   cancelAnimationFrame(raf);
   clearTimeout(timer);
   clouds?.dispose();clouds=null;
   events.abort();
   root.classList.remove('ba-arriving','ba-landed');
   entrance.remove();
   delete window.BarnArrival;
   try{land?.(1);}finally{resolve?.();}
 }
 clearTimeout(window.barnArrivalGuard);
 timer=setTimeout(finish,7700);
 entrance.querySelector('button').addEventListener('click',finish,options);
 for(const type of ['pagehide','wheel','touchmove','hashchange'])window.addEventListener(type,finish,{...options,passive:true});
 window.addEventListener('keydown',e=>{if(['Escape','Enter',' ','Tab','ArrowDown','PageDown'].includes(e.key))finish();},options);
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',finish,options);
 window.BarnArrival={
   prepare(){
     if(window.requestIdleCallback)requestIdleCallback(prepare,{timeout:500});
     else setTimeout(prepare,120);
   },
   run(frame){
     if(done){frame?.(1);return Promise.resolve();}
     land=frame;
     return new Promise(ok=>{resolve=ok;});
   },finish
 };
 // Tileable layers of billowing vapour at different depths. The mist is
 // transient and independent of WebGL, so it can also reveal the fallback.
 function seaMist(canvas) {
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return (_,progress)=>{entrance.style.opacity=String(1-progress);};
  const field=new Float32Array(512*512);
  let seed=341601;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let n=4,gain=1;n<512;n*=2,gain*=.56){
    const sample=Float32Array.from({length:n*n},rand);
    for(let y=0,k=0;y<512;y++){
      const v=y*n/512,a=(v|0)*n,b=((v+1)&(n-1))*n;
      const t=ease(v%1);
      for(let x=0;x<512;x++){
       const u=x*n/512,i=u|0,j=(i+1)&(n-1),s=ease(u-i);
       field[k++]+=gain*((1-t)*(sample[a+i]*(1-s)+sample[a+j]*s)+t*(sample[b+i]*(1-s)+sample[b+j]*s));
      }
    }
  }
  let w,h,pixels,base,fog,dist,xx,yy;
  function size(){
    const scale=Math.min(1,Math.sqrt(176000/(innerWidth*innerHeight)));
    w=canvas.width=Math.max(2,Math.round(innerWidth*scale));
    h=canvas.height=Math.max(2,Math.round(innerHeight*scale));
    pixels=ctx.createImageData(w,h);
    base=new Float32Array(w*h);fog=new Float32Array(w*h);dist=new Float32Array(w*h);
    xx=new Int32Array(w);yy=new Int32Array(h);
    for(let x=0;x<w;x++){
      const u=x/w;
      xx[x]=Math.floor(454*u);
      const ledge=field[xx[x]+11264];
      // A faint double exposure of the coves meeting the Black Sea.
      const ridge=.707-.111*Math.pow(Math.max(0,1-u*1.72),.78)+.04*ledge+.009*Math.sin(u*19);
      const spur=.719-.082*Math.pow(Math.max(0,1-u*2.7),.55)+.021*field[xx[x]+3072];
      const cape=.724-.111*Math.pow(Math.max(0,(u-.605)*2.53),.81)+.024*field[xx[x]+95232];
      for(let y=0;y<h;y++){
        const v=y/h,k=y*w+x;
        yy[y]=Math.floor(486*v);
        const grain=field[xx[x]+yy[y]*512];
        const high=ease((v-ridge)/.009)*ease((.63-u)*4)*.43;
        const low=ease((v-spur)/.006)*ease((.41-u)*5)*.51;
        const far=ease((v-cape)/.008)*ease((u-.54)*3)*.65;
        const horizon=(high+low+far)*ease((.746-v)*12);
        const reflection=field[xx[x]+(((y*16)&511)<<9)];
        const sea=ease((v-.712)*122)*ease((.937-v)*5)*(.24+.18*reflection)*(.28+Math.abs(u-.5));
        base[k]=horizon+sea;
        fog[k]=.132+.907*Math.abs(u-.5)+.809*ease((v-.43)/.4)-.21*ease((v-.9)/.1);
        dist[k]=Math.hypot((u-.495)*1.55,(v-.536)*2.12)+grain*.107;
      }
    }
  }
  size();
  let vw=innerWidth,vh=innerHeight;
  return (time,part)=>{
   if(vw!==innerWidth||vh!==innerHeight){vw=innerWidth;vh=innerHeight;size();}
   const rgba=pixels.data;
   const shift=Math.floor(time*.017),sweep=Math.floor(time*.046+part*46);
   const advance=part*3.1-.735;
   for(let y=0,k=0,index=0;y<h;y++){
    const p=yy[y]*512,q=((y*2+Math.floor(time*.006))&511)*512;
    for(let x=0;x<w;x++,k++){
      const cloud=field[p+((xx[x]+shift)&511)]+.61*field[q+((x-sweep)&511)];
      const clouds=ease((cloud+.44)*1.16);
      const ink=base[k]*(1-.53*clouds)*(1-ease(part*1.92))+fog[k]*clouds*(.34+.44*part);
      rgba[index++]=255-ink*47;
      rgba[index++]=255-ink*35;
      rgba[index++]=255-ink*26;
      rgba[index++]=part<=0?255:255*ease((dist[k]+cloud*.388-advance)*.932+.46);
    }
   }
   ctx.putImageData(pixels,0,0);
  };
 }
 // One density field, sampled in world space so the camera actually crosses
 // cloud banks. Directional extinction lights each sample from the upper left.
 function volumeField(){
   const size=64,count=size**3;
   const field=new Float32Array(count);
   let state=176641;
   function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296-.5;}
   for(let n=4,gain=.593;n<=size;n*=2,gain*=.569){
     const layer=Float32Array.from({length:n*n*n},random);
     for(let z=0,k=0;z<size;z++){
       const w=z*n/size,t=ease(w%1),a=(w|0)*n*n,b=((w+1)&(n-1))*n*n;
       for(let y=0;y<size;y++){
         const v=y*n/size,g=ease(v%1),c=(v|0)*n,d=((v+1)&(n-1))*n;
         for(let x=0;x<size;x++){
           const u=x*n/size,f=ease(u%1),i=u|0,j=(i+1)&(n-1);
           const near=(layer[a+c+i]*(1-f)+layer[a+c+j]*f)*(1-g)+(layer[a+d+i]*(1-f)+layer[a+d+j]*f)*g;
           const far=(layer[b+c+i]*(1-f)+layer[b+c+j]*f)*(1-g)+(layer[b+d+i]*(1-f)+layer[b+d+j]*f)*g;
           field[k++]+=gain*(near*(1-t)+far*t);
         }
       }
     }
   }
   const density=new Uint8ClampedArray(count);
   for(let k=0;k<count;k++)density[k]=255*(.5+field[k]);
   return density;
 }
 function createPassage(){
   const surface=document.createElement('canvas');
   const gl=surface.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true});
   if(!gl)return;
   const program=gl.createProgram();
   const texture=gl.createTexture();
   function dispose(){
     gl.deleteTexture(texture);
     gl.deleteProgram(program);
     gl.getExtension('WEBGL_lose_context')?.loseContext();
     surface.remove();
   }
   const mobile=Math.min(innerWidth,innerHeight)<670;
   let budget=mobile?143000:288000;
   let last=0,strain=0;
   const steps=mobile?35:44;
   const compile=(type,source)=>{
     const shader=gl.createShader(type);
     gl.shaderSource(shader,source);
     gl.compileShader(shader);
     gl.attachShader(program,shader);
     gl.deleteShader(shader);
   };
   compile(gl.VERTEX_SHADER,`#version 300 es
   void main(){
     vec2 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
     gl_Position=vec4(uv*2.-1.,0.,1.);
   }`);
   compile(gl.FRAGMENT_SHADER,`#version 300 es
#define STEPS ${steps}
precision highp float;
precision highp sampler3D;
uniform sampler3D billows;
uniform vec2 size;
uniform float time;
out vec4 frag;

float bank(vec3 pos,vec3 centre,vec3 radius) {
 vec3 q=(pos-centre)/radius;
 return 1.-dot(q,q);
}
float shape(vec3 p){
 float h=bank(p,vec3(.41,-.285,-.22),vec3(1.45,1.18,.52));
 h=max(h,bank(p,vec3(-1.07,.54,.74),vec3(1.32,.93,.68)));
 h=max(h,bank(p,vec3(.92,-.65,1.05),vec3(.97,.78,.65)));
 h=max(h,bank(p,vec3(-.84,-.63,1.83),vec3(.84,.72,.69)));
 h=max(h,bank(p,vec3(.91,.67,2.04),vec3(1.07,.92,.76)));
 h=max(h,bank(p,vec3(-.93,.89,2.86),vec3(.99,.61,.66)));
 return max(h,bank(p,vec3(.74,-.88,2.96),vec3(.69,.66,.68)));
}
const vec3 sun=vec3(-.67,.68,.30);
float weather(vec3 p){
 vec3 uv=p*vec3(.61,.71,.56);
 float f=texture(billows,uv).r-.5;
 float g=texture(billows,uv.zxy*3.94+vec3(.59,.87,.115)).r-.5;
 return f*2.39+g*.64;
}
float haze(vec3 p){
 return shape(p)-.307+weather(p);
}

void main(){
 vec2 uv=gl_FragCoord.xy/size;
 float ratio=clamp(size.x/size.y,.54,1.89);
 vec2 frame=(uv-vec2(.5,.46))*vec2(sqrt(ratio),inversesqrt(ratio))*1.28;
 float t=smoothstep(.018,1.053,time);
 float roll=.14*(1.-t);
 vec2 pivot=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*frame;
 vec3 ray=vec3(pivot,1.);
 vec3 eye=vec3(-.17*(1.-t)+.113*sin(t*4.8),.079*cos(t*5.),-1.82+5.88*t);
 float nearD=max(.022,-1.04-eye.z);
 float farD=min(4.14,3.83-eye.z);
 float ds=(farD-nearD)/float(STEPS);
 float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 offset=mix(.5,offset,.84);
 vec3 accumulated=vec3(0.);
 float trans=1.;
 for(int i=0;i<STEPS;i++){
   float d=nearD+(float(i)+offset)*ds;
   vec3 p=eye+d*ray;
   float mask=shape(p);
   if(mask<-.71)continue;
   float rho=mask-.307+weather(p);
   if(rho<0.)continue;
   float fine=texture(billows,p.yzx*8.15).r;
   rho=max(0.,rho+fine*.248-.124);
   float mass=min(rho,1.)*smoothstep(.005,.174,rho);
   float occlusion=max(0.,haze(p+sun*.145))*.73+max(0.,haze(p+sun*.42))*.59;
   float light=exp(-occlusion*2.8);
   float wrap=clamp(.51+(rho-occlusion)*.47,.0,1.);
   vec3 shade=mix(vec3(.505,.628,.763),vec3(.779,.841,.914),wrap);
   vec3 lit=mix(shade,vec3(1.153,1.055,.928),light);
   lit+=vec3(.087,.071,.047)*smoothstep(.2,.82,light)*pow(max(0.,1.-mass),2.);
   lit=mix(lit,vec3(.76,.844,.91),smoothstep(.9,4.6,d)*.38);
   float alpha=1.-exp(-ds*mass*6.86);
   accumulated+=trans*alpha*lit;
   trans*=1.-alpha;
   if(trans<.011)break;
 }
 float alpha=1.-trans;
 vec3 col=accumulated/max(.0001,alpha);
 float glow=exp(-4.3*length(frame-vec2(-.39,.45)));
 col+=vec3(.167,.129,.072)*glow;
 float air=.27*(1.-smoothstep(.31,.77,time));
 col=mix(col,vec3(.96,.973,.988),air);
 // Haze catches sunlight through the gaps between cloud banks.
 vec2 source=frame-vec2(-.64+.133*t,.974);
 float direction=atan(source.x,-source.y)*.65+t*.09;
 float light=texture(billows,vec3(direction,.37,.31)).r;
 float rays=texture(billows,vec3(direction*3.1,.65,.31)).r;
 float scatter=.049+.295*smoothstep(.43,.88,.72*light+.28*rays);
 float shafts=scatter*exp(-1.27*length(source))*smoothstep(.32,.53,time)*(1.-smoothstep(.58,.724,time));
 float mist=(.155+.42*glow)*(1.-smoothstep(.37,.69,time))+shafts;
 float outAlpha=alpha+(1.-alpha)*mist;
 vec3 bright=vec3(.998,.919,.805);
 frag=vec4(clamp(col,0.,1.)*alpha+bright*(1.-alpha)*mist,outAlpha)*(1.-smoothstep(.68,.846,time));
}`);
   gl.linkProgram(program);
   gl.bindTexture(gl.TEXTURE_3D,texture);
   gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,volumeField());
   if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
     console.warn('Cloud shader unavailable',gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join(' ')||gl.getProgramInfoLog(program));
     dispose();return;
   }
   gl.useProgram(program);
   const clock=gl.getUniformLocation(program,'time'),resolution=gl.getUniformLocation(program,'size');
   let w=0,h=0;
   function render(t,now){
     if(gl.isContextLost())return false;
     // Keep the map sharp. Only the transient cloud pass becomes coarser if
     // the device misses multiple frames in succession.
     if(last&&now-last>28)strain++;else strain=Math.max(0,strain-1);
     last=now;
     if(strain>3&&budget>90000){budget=Math.round(budget*.55);w=0;strain=0;}
     if(w!==innerWidth||h!==innerHeight){
       w=innerWidth;h=innerHeight;
       const scale=Math.min(1,Math.sqrt(budget/(w*h)));
       surface.width=Math.max(2,Math.round(w*scale));
       surface.height=Math.max(2,Math.round(h*scale));
       gl.viewport(0,0,surface.width,surface.height);
       gl.uniform2f(resolution,surface.width,surface.height);
     }
     gl.uniform1f(clock,t);
     gl.drawArrays(gl.TRIANGLES,0,3);
     return true;
   }
   entrance.prepend(surface);
   render(.05);
   return {render,dispose};
 }
 const veil=entrance.querySelector('canvas'),draw=seaMist(veil);
 // Prepare only after the chart has its context and while the title holds.
 // The canvas mist remains available on devices without a second 3D context.
 function prepare(){
   if(done||start!==null||clouds)return;
   try{clouds=createPassage();}catch(e){console.warn('Using sea mist',e);}
 }
 function tick(now){
   if(done)return;
   const elapsed=Math.max(0,now-began);
   if(resolve&&start===null&&elapsed>=hold){
     clearTimeout(timer);
     timer=setTimeout(finish,flight+1500);
     start=now;entrance.classList.add('ba-parting');
   }
   const progress=start===null?0:Math.min(1,(now-start)/flight);
   if(progress>=1){finish();return;}
   if(progress>=.794)root.classList.add('ba-landed');
   if(progress<.849){
     if(clouds&&progress>.103){
       if(!clouds.render(progress,now)){
         clouds.dispose();clouds=null;veil.style.opacity='1';
       }else{
         veil.style.opacity=String(1-ease((progress-.118)/.205));
       }
     }
     if((!clouds||progress<.325)&&now-stamp>(progress>0?14:32)){
       const section=Math.min(1,Math.max(0,(progress-.179)/.67));
       draw(elapsed,clouds?0:section*.64+ease(section)*.36);
       stamp=now;
     }
   }else if(entrance.style.display!=='none'){
     clouds?.dispose();clouds=null;entrance.style.display='none';
   }
   if(progress>.211){
     const u=(progress-.211)/.789;
     // Quintic speed curve has vanishing velocity and acceleration at both ends.
     land?.(u*u*u*(10+u*(6*u-15)));
   }
   raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
})();