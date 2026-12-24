/* Perspective atlas. Terrain, instanced architecture and directional shadow pass.
   World coordinates are east / north / up in metres, relative to each local origin. */
(() => {
'use strict';
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 origin;
layout(location=3) in vec3 dimensions;
layout(location=4) in vec4 paint;
layout(location=5) in vec2 turn;
layout(location=6) in vec3 pivot;
uniform vec3 center, rightV, upV, eyeV;
uniform vec4 camera;
uniform float shiftX;
uniform float span, detail, exaggerate, scaleModel;
uniform vec4 vessels[2];
uniform int stage;
uniform vec4 pose;
uniform float vista,unit;
uniform vec4 sites[2];
out vec3 world, nrm, local, sizeV;
out vec4 material;
out vec3 shadowCoord,branchUV; flat out vec2 idV;
out float depth;
void main(){
  vec3 p;branchUV=vec3(0,1,0);idV=origin.xy;
  // Fill pixels above the terrain with the same sky used at the far edge.
  if(stage==6){
    vec2 corner=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    gl_Position=vec4(corner*2.-1.,1.,1.);
    world=vec3(0.,2000.,0.);depth=camera.z*5.;
    nrm=local=sizeV=shadowCoord=vec3(0.);
    material=vec4(0.,0.,0.,-3.);
    return;
  }
  if(stage==5){
    p=position;material=vec4(normal,21.);nrm=vec3(0,0,1);local=position;sizeV=vec3(1);
  }else if(stage==4){
    p=position;branchUV=normal;
    local=vec3(0);sizeV=vec3(1);nrm=vec3(0,0,1);material=vec4(0.,0.,0.,-2.);
  }else if(stage==0){
    p=position*vec3(1.,1.,exaggerate);
    for(int i=0;i<2;i++){
      vec4 site=sites[i];
      if(site.w>0.){
        float r=distance(p.xy,site.xy)/(site.w*scaleModel);
        p.z=mix(site.z-1.6,p.z,smoothstep(.87,1.33,r));
      }
    }
    nrm=vec3(0,0,1); material=vec4(0.,0.,0.,-1.);
    local=vec3(0); sizeV=vec3(1);
  } else {
    mat2 r=mat2(turn.x,turn.y,-turn.y,turn.x);
    vec3 v=position*dimensions;
    p=origin+vec3(r*v.xy,v.z);
    if(paint.a>=10. && paint.a<14.){
      branchUV=normal;
      nrm=normalize(vec3(r*vec2((normal.x-.5)*1.62,1.),normal.z*1.7));
    }else{
      vec3 n=normal/dimensions;
      nrm=normalize(vec3(r*n.xy,n.z));
      bool side=abs(n.x)>abs(n.y);
      branchUV=vec3(side?v.y:v.x,side?dimensions.y:dimensions.x,side?1.:0.);
    }
    local=v;sizeV=dimensions;material=paint;
    if(stage==3&&pivot.z>0.){
     // Moving meshes do not leave a baked shadow on the water.
     if(detail<0.){gl_Position=vec4(3.,3.,3.,1.);return;}
     vec4 boat=vessels[int(pivot.z)-1];
     mat2 turn=mat2(boat.z,boat.w,-boat.w,boat.z);
     p.xy=pivot.xy+boat.xy+turn*(p.xy-pivot.xy);
     nrm.xy=turn*nrm.xy;
    }
    if(stage==2&&vista>.5){
     mat2 transform=mat2(pose.z,-pose.w,pose.w,pose.z);
     vec2 site=transform*(pivot.xy-pose.xy)/unit;
     float altitude=distance(site,sites[0].xy)<1.?sites[0].z:sites[1].z;
     p=vec3(site,altitude)+vec3(transform*(p.xy-pivot.xy),p.z-pivot.z)*scaleModel;
     nrm.xy=transform*nrm.xy;
    }else if(stage==2) p=pivot+(p-pivot)*scaleModel;
    else if(stage==1&&scaleModel>1.){
      if(dot(abs(pivot.xy),vec2(1))>.0){
        float a=smoothstep(1.,4.7,scaleModel);
        bool plant=(paint.a>9.5&&paint.a<13.5)||paint.a==15.;
        vec3 size=plant?vec3(3.57,3.57,2.77):vec3(1.43,1.43,2.36);
        p=pivot+(p-pivot)*mix(vec3(1.),size,a);
      }
      // Hide context footprints covered by the enlarged architectural miniatures.
      for(int i=0;i<2;i++){
        vec4 site=sites[i];
        if(site.w>0. && distance(origin.xy,site.xy)<site.w*scaleModel*.96){
          gl_Position=vec4(3.,3.,3.,1.);return;
        }
      }
    }

  }
  world=p;
  vec3 rel=p-center;
  vec3 light=vec3((rel.xy+rel.z*vec2(.92,.61))/span, -rel.z/(span*2.));
  shadowCoord=light*.5+.5;
  if(stage>=1 && detail<0.) {gl_Position=vec4(light,1.);return;}
  float z=camera.z-dot(rel,eyeV);
  depth=z;
  float near=camera.z*.025;
  gl_Position=vec4(dot(rel,rightV)*camera.x+shiftX*z,dot(rel,upV)*camera.y+camera.w*z,z*1.0003-2.*near,z);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 world,nrm,local,sizeV,shadowCoord;
in vec4 material;
in float depth; in vec3 branchUV; flat in vec2 idV;
uniform float vista,palette;
uniform vec4 tracks[2];
uniform vec2 wakeTurn;
uniform sampler2D limeMap,woods;
uniform sampler2D foliage,finishes,glazing,streets;
uniform vec4 camera;
uniform vec3 center,eyeV;
uniform vec2 extent,viewport;
uniform float detail,span,tt;
uniform sampler2D surface,randomTex,groundTex;
uniform vec3 groundOrigin;
uniform highp sampler2DShadow shade;
out vec4 frag;
float rand2(vec2 uv){return texture(randomTex,uv/256.).r-.5;}
float grit(vec2 p){
 return rand2(p)*.54+rand2(p*3.23)*.27+rand2(p*9.19)*.19;
}
float shadow(){
 if(any(greaterThan(abs(shadowCoord-.5),vec3(.497)))) return 1.;
 float s=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  s+=texture(shade,shadowCoord+vec3(vec2(i,j)*.00044,-.00029));
 }
 return detail>.5?s/9.:.58+.42*(s/9.);
}
// Coordinates for the four material swatches and sixteen separate window bays.
// Keep unwrapped gradients at tile boundaries so the mip chain never flashes there.
vec3 swatch(vec2 st,vec2 cell){
  return textureGrad(finishes,.5*cell+.005+fract(st)*.49,dFdx(st)*.49,dFdy(st)*.49).rgb;
}
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
vec3 glass(vec2 cell,vec3 viewDir,float tint){
 vec2 bay=floor(cell);
 float r=hash(bay+floor(idV.xy));
 vec2 index=vec2(floor(4.*r),floor(4.*fract(r*8.331)));
 vec2 uv=fract(cell);
 vec3 room=textureGrad(glazing,(index+vec2(uv.x,1.-uv.y))*.25,dFdx(cell)*vec2(.25,-.25),dFdy(cell)*vec2(.25,-.25)).rgb;
 vec3 refl=reflect(-viewDir,nrm);
 float sky=smoothstep(-.4,.31,refl.z+.075*sin(refl.x*27.+refl.y*17.));
 vec3 env=mix(vec3(.085,.153,.151),vec3(.67,.825,.89),sky);
 float fresnel=pow(1.-clamp(abs(dot(viewDir,nrm)),0.,1.),3.);
 return mix(room*vec3(.93,.98,1.015),env,.16+.55*fresnel+.13*r)*mix(vec3(1),vec3(.48,.8,1.18),tint);
}
vec3 cliff(vec3 p,vec3 n,float sh){
 vec3 w=pow(abs(n),vec3(3.));
 w/=max(dot(w,vec3(1)),.0001);
 vec2 q=vec2(p.x-.46*p.z,p.y+.35*p.z);
 vec3 a=texture(limeMap,vec2(q.x,-p.z)*vec2(.007,.005)).rgb;
 vec3 b=texture(limeMap,vec2(q.y,-p.z)*vec2(.007,.005)).rgb;
 vec3 c=texture(limeMap,q*.0065).rgb;
 vec3 strata=a*w.y+b*w.x+c*w.z;
 float cut=dot(strata,vec3(.33))-.65;
 float fault=grit(q*vec2(.16,.046)+p.z*.016);
 float sun=max(0.,dot(n,normalize(vec3(-.92,-.61,1.))));
 vec3 rock=mix(vec3(.302,.295,.286),vec3(.908,.825,.736),clamp(.33+2.29*cut+.82*fault,0.,1.));
 rock*=vec3(.46,.555,.661)+vec3(.933,.765,.549)*sun*(.17+.83*sh);
 return rock*(1.+.29*fault);
}
// The wake is sampled in hull lengths along the current sailing tangent.
vec3 boatWater(vec3 color,vec2 xy,vec4 track,float curvature,float chop){
 vec2 delta=xy-track.xy;
 float length2=dot(track.zw,track.zw);
 if(dot(delta,delta)>length2*6.25)return color;
 vec2 aft=vec2(-dot(delta,track.zw),dot(delta,vec2(-track.w,track.z)))/length2;
 float trail=max(0.,aft.x-.23);
 float wakeY=abs(aft.y-.5*curvature*trail*trail+chop*(.025+trail*.084));
 float envelope=smoothstep(-.52,-.24,aft.x)*(1.-smoothstep(.42,2.4,aft.x));
 float diverge=.098+.262*trail;
 float waveWidth=.034+.049*trail;
 float bow=1.-smoothstep(0.,waveWidth,abs(wakeY-diverge));
 float churn=(1.-smoothstep(.036,.16+trail*.066,wakeY))*smoothstep(.25,.58,trail);
 float spray=rand2(xy*.56+vec2(.26*tt,-tt*.57));
 float foam=(bow*.81+churn*.54)*envelope*clamp(.65+spray+.95*chop,.07,1.);
 float shade=1.-smoothstep(.25,.73,length(vec2(aft.x+.036,(aft.y-.04+chop*.06)*2.7)));
 color*=1.-.52*shade;
 color+=vec3(.02,.16,.13)*envelope*(1.-smoothstep(0.,diverge,wakeY));
 return mix(color,vec3(.90,.977,.956),foam);
}

vec3 coastalWater(vec3 p,float shore,float lake,float sh,float swell,float shoals){
 vec2 xy=p.xy;
 vec2 alongWind=mat2(.97,-.24,.24,.97)*xy;
 vec2 wind=alongWind*vec2(.147,.564);
 float surge=grit(wind*.21+vec2(.054,-.168)*tt+swell*.68);
 float chop=rand2(wind+vec2(.09,-.54)*tt+surge*.94);
 float crest=rand2(wind*vec2(2.48,2.01)-vec2(.27,.65)*tt+chop*.4);
 float capillary=rand2(wind*vec2(4.4,5.6)+vec2(.365,-.46)*tt);
 float slope=chop+.46*crest+.33*capillary;
 float distanceInWater=max(0.,-shore+swell*10.+shoals*22.);
 vec3 shallows=mix(vec3(.542,.78,.70),vec3(.088,.512,.531),smoothstep(.0,53.,distanceInWater));
 vec3 ocean=mix(shallows,vec3(.038,.294,.376),smoothstep(16.,166.,distanceInWater));
 ocean=mix(ocean,vec3(.035,.167,.256),smoothstep(117.,490.,distanceInWater));
 if(lake>.5){
   ocean=mix(vec3(.53,.726,.687),vec3(.151,.400,.434),smoothstep(2.,112.,distanceInWater));
   if(palette<.5&&p.x>-306.){
    vec3 salt=mix(vec3(.85,.613,.553),vec3(.597,.466,.47),smoothstep(25.,139.,distanceInWater));
    ocean=mix(ocean,salt,clamp(.82+shoals*.6+swell*.14,.38,1.));
   }
 }
 float shimmer=.31*surge+.23*slope+.18*swell+.22*shoals;
 vec3 viewDir=normalize(center+eyeV*camera.z-p);
 vec3 normal=normalize(vec3(.093*surge+.106*crest,.176*slope+.09*surge,1.));
 float grazing=pow(1.-clamp(dot(viewDir,normal),0.,1.),3.);
 float distanceFade=1.-smoothstep(1.02,1.97,depth/camera.z);
 float strength=mix(1.,.51,lake);
 ocean*=1.+shimmer*strength;
 ocean=mix(ocean,vec3(.697,.863,.898),(.019+.42*grazing)*strength);
 // Warm, broken highlights follow the water when the visitor turns the camera.
 float sunlight=dot(reflect(-viewDir,normal),normalize(vec3(-.25,.84,.59)));
 float glint=pow(max(0.,sunlight),62.);
 float sparkle=smoothstep(.26,.556,slope+.36*surge);
 ocean+=vec3(1.,.897,.718)*strength*distanceFade*(glint*(.063+.78*sparkle)+.142*sparkle*sparkle);
 float shallow=1.-smoothstep(4.,78.,distanceInWater);
 ocean+=vec3(.096,.117,.077)*shallow*smoothstep(.04,.31,shoals+surge*.64+swell*.33);
 ocean*=mix(vec3(.31,.52,.57),vec3(1.),sh);
 if(lake<.5){
   float shorePhase=shore+3.1+surge*2.7+swell*3.2;
   float wash=1.-smoothstep(.18,3.8,abs(shorePhase+1.23*sin(.86*tt+.064*xy.x)));
   float breaker=1.-smoothstep(.16,2.69,abs(shorePhase+9.3-2.85*sin(.78*tt+.018*xy.x)));
   float lace=clamp(.56+.9*chop+.68*surge+.8*capillary,0.,1.);
   ocean=mix(ocean,vec3(.937,.97,.91),lace*(.86*wash+.373*breaker));
   ocean=boatWater(ocean,xy,tracks[0],wakeTurn.x,slope);
   ocean=boatWater(ocean,xy,tracks[1],wakeTurn.y,slope);
 }
 return ocean;
}
vec3 bay(vec3 p,vec3 field,float sh){
 vec2 xy=p.xy;
 float lake=step(field.y,field.x);
 float shore=min(field.x,field.y);
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float drift=grit(xy*.052);
 float patches=grit(xy*.012+vec2(.31,1.3));
 vec3 water=vec3(0.);
 if(shore<3.)water=coastalWater(p,shore,lake,sh,drift,patches);
 if(shore< -3.)return water;
 float ripples=grit(xy*vec2(.75,1.4));
 float sun=clamp(dot(n,normalize(vec3(-.92,-.61,1.))),0.,1.);
 vec3 rock=cliff(p,n,sh);
 vec2 uv=xy+vec2(-.15,.84)*p.z;
 vec3 tree=texture(woods,uv*.0035+vec2(.09,.07)+.007*patches).rgb;
 vec3 farTree=texture(woods,vec2(uv.x,-uv.y)*.0019).rgb;
 float shadeRock=smoothstep(.22,.72,field.z*.788+1.-abs(n.z)+.49*drift+.16*patches);
 float ridge=smoothstep(45.,144.,p.z);
 vec3 pine=mix(tree,farTree,clamp(.42+.51*patches,.18,.78))*vec3(.86,.95,.96);
 pine*=vec3(.366,.479,.601)+vec3(.982,.851,.561)*sun*(.22+.78*sh);
 vec3 meadow=vec3(.39,.443,.23)*(.86+.64*patches+.41*drift+.21*ripples);
 vec3 land=mix(meadow,mix(pine,rock,shadeRock),clamp(.53+ridge*.55+patches*.6,0.,1.));
 if(palette<1.5){
   vec2 f=mat2(.91,.42,-.42,.91)*xy*.0073;
   float field=hash(floor(f));
   vec3 crops=mix(vec3(.295,.374,.136),vec3(.754,.605,.278),field);
   crops*=.83+.04*sin(f.y*35.)+.24*drift;
   land=mix(land,crops,.91*smoothstep(402.,817.,xy.y));
 }
 float sandgrain=rand2(xy*vec2(.33,1.08));
 vec3 sand=vec3(.96,.835,.695)*(.94+.123*ripples+.124*drift+.127*sandgrain);
 float border=palette>1.5?mix(18.,4.,field.z):32.;
 if(palette<1.5&&lake>.5)sand=vec3(.883,.78,.649);
 land=mix(sand,land,smoothstep(border*.73,border*1.56,shore+drift*8.));
 land*=mix(vec3(.539,.56,.655),vec3(1.),sh);
 if(p.z>140.)land=mix(land,mix(pine*.84,rock,shadeRock),smoothstep(140.,207.,p.z));
 float wet=1.-smoothstep(.4,6.8,shore+drift*4.);
 land*=mix(vec3(1.),vec3(.76,.80,.83),wet);
 float edge=smoothstep(-1.3,1.36,shore+drift*3.+.84*sin(.09*xy.x+tt));
 return mix(water,land,edge);
}
void main(){
 float kind=floor(material.a+.5);
 bool leaves=kind>=10. && kind<=13.;
 vec4 needles=vec4(0);
 if(leaves){
   vec2 atlasUV=vec2(mod(kind,2.),floor((kind-10.)*.5))*.5;
   vec2 shift=kind==12.?vec2(.097,.499):kind==13.?vec2(.459,.503):atlasUV;
   vec2 width=kind==12.?vec2(.291,.499):kind==13.?vec2(.54,.487):vec2(.496,.488);
   needles=texture(foliage,shift+width*branchUV.xy);
   float fringe=hash(floor(branchUV.xy*217.));
   if(needles.a<.34+.23*fringe)discard;
 }
 if(detail<0.) {frag=vec4(1);return;}
 vec3 col;

 vec2 xy=world.xy;
 float city=step(.5,detail);
 float fine=1.-smoothstep(600.,4500.,camera.z);
 vec2 uv=xy/extent*vec2(1,-1)+.5;
 float sh=shadow();
 if(material.w<-2.5){col=vec3(0.);
 }else if(material.w<-1.5){col=bay(world,branchUV,sh);
 }else if(material.w<-.5 && city<.5){
   // Regional relief is already lit in geographical coordinates, independent of the view.
   // The sea continues 256 samples past the mesh on all sides.
   vec2 reliefUV=(uv-.5)*vec2(3200./3712.,2048./2560.)+.5;
   vec3 surf=texture(surface,reliefUV).rgb;
   vec2 screen=gl_FragCoord.xy/viewport;
   float sea=smoothstep(.04,.14,surf.b-surf.r);
   vec3 deep=vec3(.07843,.17255,.23922);
   float rim=smoothstep(.92,1.,2.*max(abs(reliefUV.x-.5),abs(reliefUV.y-.5)));
   surf=mix(surf,deep,rim);
   vec2 r=xy*vec2(.00033,.0016);
   float shimmer=grit(r+vec2(.015,.048)*tt)+.4*grit(r*3.1);
   float soft=1.-smoothstep(.0,.85,length(screen-vec2(.32,.68)));
   // Fine relief and silk-like ripples at the scale of the peninsula.
   float coast=smoothstep(.22,.46,surf.g)*sea;
   float cloudLight=grit(xy*.000032+vec2(.009,-.007)*tt);
   float trail=grit(vec2(r.x+.08*r.y,r.y)*1.63+vec2(-.024,.125)*tt);
   float speck=pow(max(0.,2.2*(trail+.56*shimmer)),4.);
   surf+=vec3(.012,.036,.042)*sea*(.56+.68*soft+cloudLight);
   surf+=vec3(.004,.039,.037)*coast;
   surf+=vec3(.127,.131,.115)*speck*soft*sea;
   surf*=1.+.082*sea*cloudLight;
   float paper=hash(gl_FragCoord.xy)-.5;
   col=surf+vec3(.018,.031,.033)*soft*sea;
   col+=vec3(.013*paper+sea*.031*shimmer);
   col*=1.-.15*dot(screen-.5,screen-.5);
 }else if(material.w<-.5){
   vec3 surf=texture(surface,uv).rgb;
   vec2 patchUV=(world.xy-groundOrigin.xy)*vec2(1.,-1.)/930.+.5;
   if(groundOrigin.z>0.) {
      float weight=1.-smoothstep(.335,.494,max(abs(patchUV.x-.5),abs(patchUV.y-.5)));
      surf=mix(surf,texture(groundTex,patchUV).rgb,weight*(1.-smoothstep(1050.,1950.,camera.z)));
   }
   float sea=smoothstep(.008,.1,surf.b-surf.r);
   vec2 point=xy*mix(.002,.054,city);
   vec2 p=point*vec2(.53,2.4);
   float ripples=grit(p+vec2(tt*.17,tt*.25)+rand2(p*.066)*2.);
   float waves=grit(p*.19+vec2(tt*.11,0));
   float closeWave=grit(p*6.+vec2(0,tt*.58));
   float spec=pow(max(0.,ripples*2.9+waves*.62),5.);
   float glint=pow(max(0.,1.-abs(gl_FragCoord.x/viewport.x-.23+waves*.13)),8.);
   vec3 water=surf*(.99+.44*ripples+.18*waves+closeWave*.36*fine)
     +vec3(.8,1.,1.)*(spec*(.11+.54*glint)+.012*glint);
   vec3 norm=normalize(cross(dFdx(world),dFdy(world)));
   float sun=dot(norm,normalize(vec3(-.92,-.61,1.)));
   float rough=grit(point*.87)+grit(point*6.)*.53+fine*grit(xy*.8);
   vec3 land=surf*(1.015+rough*.25+clamp(sun-.74,-.65,.32)*.46);

   if(city>.5){
     float cover=smoothstep(.03,.16,surf.g-surf.r);
     land*=mix(vec3(.94,.97,.99),vec3(.75,.91,.94),cover);
     land*=1.+fine*(grit(xy*.16)*.26+grit(xy*1.8)*.21);
     // Fine geological strata on bare slopes, canopy relief and sunlit rock.
     float slope=1.-abs(norm.z);
     float mountains=smoothstep(55.,410.,world.z)*smoothstep(.007,.15,slope);
     float stratum=grit(xy*.091+vec2(.065,.16)*world.z);
     vec3 stoneColor=vec3(.83,.71,.575)*(.83+stratum*.67+.5*(sun-.53));
     land=mix(land,stoneColor,mountains*.52);
     vec3 dark=vec3(.185,.273,.127)*(1.+rough*.58+stratum*.37);
     float forest=smoothstep(.011,.09,surf.g-surf.r);
     land=mix(land,dark,forest*(.47+.13*rough));
     if(groundOrigin.z>0.){
       float wt=1.-smoothstep(.338,.469,max(abs(patchUV.x-.5),abs(patchUV.y-.5)));
       vec3 masks=texture(streets,patchUV).rgb;
       vec3 pavement=mix(vec3(.771,.718,.624),vec3(.344,.34,.315),masks.g);
       pavement+=.14*grit(xy*1.4)+.48*masks.b;
       land=mix(land,pavement,masks.r*wt*(1.-smoothstep(1020.,1750.,camera.z)));
     }
     land*=mix(vec3(.43,.48,.56),vec3(1.),sh);
   }else land*=sh;
   col=mix(land,water*(city>.5?.7+.3*sh:sh),sea);
 } else {
   col=material.rgb;
   vec3 toEye=normalize(center+eyeV*camera.z-world);
   vec3 lightDir=normalize(vec3(-.92,-.61,1.));
   float sun=max(0.,dot(nrm,lightDir));
   vec2 st=vec2(branchUV.x,local.z);
   vec2 face=abs(nrm.z)>.65?local.xy:st;
   float grain=grit(face*1.65+world.xy*.28);
   vec3 illumination=vec3(.522,.55,.609)+vec3(.681,.599,.511)*sun*sh+.081*nrm.z;
   if(city<.5){
     float lum=.72+.38*sun+.036*nrm.z;
     if(kind==3.){
       vec3 roundN=normalize(local/sizeV+.08*nrm);
       float rim=abs(dot(roundN,toEye));
       float noise=grit(st*2.7+world.xy*1.1)+.57*grit(st*8.6);
       if(rim<.065+noise*.29 && length(local.xy/sizeV.xy)>.41)discard;
       lum=clamp(.81+.34*dot(roundN,lightDir)+.66*noise+.12*grain+.18*local.z/sizeV.z,.5,1.35);
     }else if(kind==4.)lum+=.08*sin(local.x*20.)+.05*grain;
     else if(kind==1. && abs(nrm.z)<.1){
       vec2 f=abs(fract(st/vec2(3.55,3.45))-.5);
       col=mix(col,vec3(.19,.28,.29),.8*(1.-smoothstep(.2,.3,f.x))*(1.-smoothstep(.23,.36,f.y)));
     }
     col*=lum*(.99+.057*grain)*sh;
   } else if(leaves){
     // Each spray curves away from its own branch. Light the crown as a whole,
     // with a shaded root, warm translucent tips and cool inner branches.
     float crown=clamp(1.-branchUV.y,0.,1.);
     float wrap=.82+.29*sun+.22*crown;
     vec3 albedo=needles.rgb*material.rgb*vec3(1.4,1.51,1.46);
     if(material.r>.98&&material.b>.44){
       albedo=mix(albedo,vec3(.94,.49,.63)*needles.g*1.81,smoothstep(.29,.48,needles.g));
     }
     col=albedo*(vec3(.48,.56,.62)+vec3(.58,.52,.39)*sh)*wrap;
     col+=vec3(.091,.067,.024)*crown*sh;
     if(vista>.5){
       col*=vec3(.88,.891,.91)*(.791+.226*sh);
       col+=vec3(.098,.068,.025)*pow(crown,4.)*sh;
     }
   } else {
     vec2 cell=vec2((st.x/branchUV.y+.5)*max(1.,round(branchUV.y/3.25)),(local.z+sizeV.z*.5)/3.45);
     float up=local.z/sizeV.z+.5;
     if(kind==1. && abs(nrm.z)<.1){
       // Recessed windows, deep reveals, stone sills and cornices on town buildings.
       cell.y=(local.z-sizeV.z*.5)/3.18;
       vec2 f=fract(cell);
       float style=hash(floor(idV.xy));
       vec2 boundary=vec2(.25+style*.106,.302)-abs(f-.5);
       float hole=min(boundary.x,boundary.y);
       vec3 lit=glass(cell,toEye,.125);
       col*=.94+.08*f.y;
       if(hole>-.045)col*=vec3(1.10,1.11,1.13);
       if(hole>-.016)col*=.44;
       if(hole>.01)col=lit*(.64+.24*f.x)*mix(1.,.53,smoothstep(.70,.80,f.y));
       if(f.y>.94)col*=.84;
       if(f.y<.015)col*=1.14;
       col*=1.-.24*smoothstep(-.34,0.,cell.y);
     } else if(kind==2.){
       vec3 room=glass(cell,toEye,material.b>.34?.95:.04);
       vec2 f=fract(cell);
       float recess=1.-.37*smoothstep(.68,.998,f.y);
       col=room*recess;
       illumination=mix(illumination,vec3(.94,1.,1.02),.42);
     } else if(kind==4.){
       vec2 tile=(abs(branchUV.z)>.5?local.yx:local.xy)/vec2(5.3,4.2);
       col*=mix(vec3(1.),swatch(tile,vec2(0,1))*vec3(1.43,2.52,3.33),.81);
     } else if(kind==5.){
       float ripple=grit(xy*.71+tt*.21);
       vec2 uv=xy/5.+vec2(ripple*.056,tt*.008);
       vec3 caustic=swatch(uv,vec2(1.));
       float glint=pow(max(0.,ripple*2.8),3.);
       col=mix(caustic*vec3(.81,1.06,1.15),material.rgb,.29);
       col+=vec3(.2,.27,.25)*glint+.16*grit(xy*1.8-tt*.2);
       col=mix(col,vec3(.8,.96,1.),.24*pow(1.-abs(toEye.z),2.));
     } else if(kind==7.){
       col*=swatch(face/vec2(4.2,2.4),vec2(1,0))*vec3(1.32,1.86,2.94);
     } else if(kind==8.){
       float fresnel=pow(1.-abs(dot(toEye,nrm)),2.);
       col=mix(material.rgb,vec3(.75,.85,.85),.25+.55*fresnel+.125*up);
       col*=.91+.1*sin(st.x*1.9);
       illumination=mix(illumination,vec3(.9),.29);
     } else if(kind==9.){
       col*=1.+.55*grit(world.xy*.92)+.43*grit(xy*4.);
     } else if(kind==21.){
       vec3 n=normalize(cross(dFdx(world),dFdy(world)));
       illumination=vec3(.51,.55,.63)+vec3(.68,.56,.45)*max(.0,dot(n,lightDir))*sh;
     } else if(kind==18.){
       col=cliff(world,nrm,sh);illumination=vec3(1.);
     } else if(kind==22.){
       // Both sides of the thin, stitched canvas transmit sunlight.
       vec2 panel=local.xz/sizeV.xz+.5;
       float seams=abs(fract(panel.y*6.8+.28*panel.x)-.5);
       float hem=1.-smoothstep(.025,.079,min(panel.y,abs(panel.x-.48*panel.y)));
       col=mix(col,vec3(.61,.55,.44),.27*hem+.105*smoothstep(.41,.5,seams));
       illumination=vec3(.88,.896,.931)+.28*abs(dot(nrm,lightDir))+.045*grain;
     } else if(kind==23.){
       float edge=pow(1.-abs(dot(toEye,nrm)),2.);
       illumination=vec3(.849,.863,.89)+.34*sun+.123*edge;
     } else if(kind==20.){
       col=material.rgb;illumination=vec3(1.14);
     } else if(kind==17.){
       vec3 ref=reflect(-toEye,nrm);
       col*=.67+.78*smoothstep(-.2,.7,ref.z);
       col+=vec3(.86,.78,.62)*pow(max(0.,dot(ref,lightDir)),13.);
       col*=.87+.13*smoothstep(.0,.24,fract(local.z*.54));
     } else if(kind==14.){
       vec3 ref=reflect(-toEye,nrm);
       col*=.6+.47*smoothstep(-.4,.4,ref.z);
       col+=.36*pow(max(0.,dot(ref,lightDir)),22.);
     } else if(kind==15.){
       col*=.76+.35*grit(face*vec2(5.,.53))+.12*grain;
     } else {
       vec3 stone=swatch(face/3.3,vec2(0));
       col*=mix(vec3(1.),stone*vec3(1.11,1.24,1.41),kind==6.?.81:.48);
       if(kind==6.||kind==16.){
         vec2 p=face*(kind==6.?vec2(.71,1.4):vec2(.5,1.15));
         p.x+=.5*mod(floor(p.y),2.);
         vec2 f=abs(fract(p)-.5);
         float seam=smoothstep(.476,.50,max(f.x,f.y));
         col*=1.-.14*seam+.065*(hash(floor(p))-.5);
       }
     }
     if(vista<.5&&(kind==1.||kind==4.))col=mix(col,material.rgb,smoothstep(900.,3300.,camera.z)*.46);
     col*=illumination*(1.+.045*grain);
   }
 }
 if(vista>.5){
   float farView=smoothstep(1.13,2.52,depth/camera.z);
   float horiz=smoothstep(1.72,3.54,depth/camera.z);
   vec2 screen=gl_FragCoord.xy/viewport;
   horiz=max(horiz,max(smoothstep(970.,1410.,world.y),smoothstep(1120.,1490.,abs(world.x))*smoothstep(-270.,80.,world.y)));
   float cloud=grit(screen*vec2(4.,15.))+.4*grit(screen*vec2(21.,71.));
   vec3 sky=mix(vec3(.22,.40,.52),vec3(.98,.887,.748),smoothstep(.0,.42,1.-screen.y+.12*cloud));
   sky=mix(sky,vec3(.98,.964,.916),smoothstep(.115,.312,cloud)*.36);
   float val=dot(vec3(.24,.65,.11),col);
   col=mix(vec3(val),col,.86);
   col=col*vec3(1.113,1.067,1.00)-vec3(.029,.028,.012);
   col+=vec3(.036,.024,.002)*smoothstep(.48,.83,val);
   col=mix(col,vec3(.70,.784,.814),.505*farView+.126*smoothstep(166.,650.,world.y));
   col=mix(col,sky,horiz);
 }else if(city>.5){
   float haze=smoothstep(1.02,3.8,depth/camera.z);
   float edge=max(abs(uv.x-.5),abs(uv.y-.5))*2.;
   float rim=smoothstep(.73,1.,edge);
   float d=max(haze*.67,rim);
   if(camera.z<475.)d=max(d,smoothstep(2.35,3.55,depth/camera.z));
   if(depth<camera.z && col.b>col.r){
     d=0.;col=mix(col,vec3(.015,.175,.245)+grit(world.xy*vec2(.01,.08))*.065,rim);
   }
   vec2 screen=gl_FragCoord.xy/viewport;
   float cloud=grit(screen*vec2(4.,15.))+.4*grit(screen*vec2(9.,31.));
   vec3 sky=mix(vec3(.46,.725,.91),vec3(.99,.92,.78),smoothstep(.0,.32,1.-screen.y+.10*cloud));
   sky=mix(sky,vec3(.99,.96,.93),smoothstep(.1,.37,cloud)*.54);
   col=mix(col,sky,d);
 }
 if(vista<.5&&city>.5){
   float farView=smoothstep(1100.,4600.,camera.z);
   float lum=dot(col,vec3(.28,.6,.12));
   col=mix(vec3(lum),col,1.03+.086*farView);
   col*=vec3(1.048,1.006,.955);
   col+=vec3(.054,.026,.004)*smoothstep(.43,.89,lum);
   col=mix(col,vec3(.91,.855,.74),farView*.37*smoothstep(1.08,1.83,depth/camera.z));
 }
 // Match the ivory relief, cool blue shadow and sage vegetation of the peninsula.
 if(city>.5 || vista>.5){
   float y=dot(col,vec3(.26,.65,.09));
   float foliage=smoothstep(.02,.13,min(col.g-col.b,col.g-col.r)*1.5);
   float warm=smoothstep(.08,.27,col.r-col.b);
   float cyan=smoothstep(.035,.21,col.b-col.r);
   col=mix(vec3(y),col,.89-.26*foliage-.19*warm+.14*cyan);
   col+=vec3(-.004,.012,.028)*(1.-smoothstep(.2,.68,y))*(1.-cyan);
   col+=vec3(.005,.007,.047)*foliage;
   col+=vec3(.018,.012,.0)*smoothstep(.48,.83,y);
   col=mix(col,vec3(.055,.122,.157),.075*(1.-smoothstep(.19,.62,y)));
 }
 col=(col-vec3(.28))*1.055+.28;
 col-=max(vec3(0.),col-.82)*.32;
 frag=vec4(col,1.);
}`;
// Depth-aware contact shade for balconies, pergolas and trees at architectural scale.
const quad=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const finish=`#version 300 es
precision highp float;
uniform highp sampler2D zMap;
uniform sampler2D frame;
uniform vec2 px;
uniform float lens,focus;
in vec2 uv;
out vec4 frag;
float zAt(vec2 offset){
 return .025*focus/(1.00015-texture(zMap,uv+offset*px).r);
}
float luma(vec3 x){return dot(x,vec3(.27,.65,.08));}
void main(){
 vec3 c=texture(frame,uv).rgb;
 float dc=zAt(vec2(0));
 float mpp=dc/lens;
 float R=clamp(1.63/mpp,4.,29.);
 float area=R*mpp;
 vec2 ox=vec2(1,0),oy=ox.yx;
 vec2 slopeA=dc-vec2(zAt(-ox),zAt(-oy));
 vec2 slopeB=vec2(zAt(ox),zAt(oy))-dc;
 vec2 slope=mix(slopeB,slopeA,lessThan(abs(slopeA),abs(slopeB)));
 vec3 norm=normalize(vec3(slope,mpp));
 float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 direction=vec2(cos(angle),sin(angle));
 float occlusion=0.;
 for(int i=0;i<16;i++){
   float t=(float(i)+1.)*.0625;
   vec2 shift=round((1.14+R*t*t)*direction);
   float diff=dc-zAt(shift);
   vec3 path=vec3(shift*mpp,diff);
   float dist=length(path);
   float contrib=max(0.,dot(norm,path)/max(.0001,dist)-.078);
   occlusion+=contrib*(1.-smoothstep(.0,area*1.72,dist));
   direction=mat2(-.73737,.67549,-.67549,-.73737)*direction;
 }
 float ao=clamp(occlusion*.122,0.,.43)*(1.-smoothstep(1.5,3.,dc/focus));
 vec3 n=texture(frame,uv+px*oy).rgb,s=texture(frame,uv-px*oy).rgb;
 vec3 e=texture(frame,uv+px*ox).rgb,w=texture(frame,uv-px*ox).rgb;
 float lx=abs(luma(n+s-2.*c)),ly=abs(luma(e+w-2.*c));
 vec3 blend=mix(e+w,n+s,step(ly,lx))*.5;
 c=mix(c,blend,smoothstep(.15,.55,max(lx,ly))*.225);
 c*=1.-ao*vec3(1.,.945,.84);
 float horizon=smoothstep(1.2,2.57,dc/focus);
 vec3 air=vec3(.76,.815,.834);
 c=mix(c,air,.29*horizon);
 c=vec3(.018,.021,.022)+c*vec3(1.028,1.009,.993);
 c+=vec3(.029,.017,.007)*smoothstep(.54,.91,luma(c));
 c-=.46*max(vec3(0.),c-.855);
 c*=1.-.145*dot(uv-.5,uv-.5);
 frag=vec4(c,1.);
}`;
// A unit primitive can be shared by thousands of independent instances.
function primitive(type){
 const a=[];
 function tri(p,q,r){
  const u=q.map((v,i)=>v-p[i]),v=r.map((h,i)=>h-p[i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(!Math.hypot(...n))return;
  for(const s of [p,q,r])a.push(...s,...n);
 }
 if(type==='oval'){
  const point=(i,j)=>{
   const u=i*Math.PI/3,t=(j-2)*Math.PI/4;
   return [Math.cos(u)*Math.cos(t),Math.sin(u)*Math.cos(t),Math.sin(t)];
  };
  function face(...pts){for(const p of pts)a.push(...p.map(v=>v*.5),...p);}
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
   if(j)face(point(i,j),point(i+1,j),point(i+1,j+1));
   if(j<3)face(point(i,j),point(i+1,j+1),point(i,j+1));
  }
  return new Float32Array(a);
 }
 if(type==='crag'){
   const levels=[[-.5,1.04],[.02,.91],[.41,.51],[.5,.16]];
   const p=(j,i)=>{
    const a=2*Math.PI*(i%9)/9,r=levels[j][1]*(.47+.107*Math.sin(i%9*13.4+j*4.83));
    return [r*Math.cos(a)+.11*j,r*Math.sin(a)-.053*j,levels[j][0]+.062*Math.sin(i%9*51.41+j)];
   };
   for(let j=0;j<3;j++)for(let i=0;i<9;i++){
    tri(p(j,i),p(j,i+1),p(j+1,i+1));tri(p(j,i),p(j+1,i+1),p(j+1,i));
   }
   for(let i=0;i<9;i++)tri([.33,-.159,.499],p(3,i),p(3,i+1));
   return new Float32Array(a);
 }
 if(type==='sail'||type==='jib'){
   const point=(u,t)=>{
     const width=1-t;
     const x=type==='jib'?u*width-.5:.5-u*width;
     const belly=Math.sin(Math.PI*u)*(.68+.19*Math.sin(Math.PI*t));
     return [x,(belly+.22*u)*width,t-.5];
   };
   for(let i=0;i<10;i++)for(let row=0;row<6;row++){
     const u=i/10,v=(i+1)/10,t=row/6,b=(row+1)/6;
     tri(point(u,t),point(v,t),point(u,b));
     tri(point(u,b),point(v,t),point(v,b));
   }
   return new Float32Array(a);
 }
 if(type==='hull'){
   const outline=[[-.5,-.35],[-.35,-.49],[.09,-.48],[.33,-.31],[.56,0],[.33,.31],[.09,.48],[-.35,.49],[-.5,.35]];
   for(let i=0;i<outline.length;i++){
    const p=outline[i],q=outline[(i+1)%outline.length];
    const s=[p[0]*.89,p[1]*.77,-.5],u=[q[0]*.89,q[1]*.77,-.5];
    tri(s,u,[...q,.5]);tri(s,[...q,.5],[...p,.5]);tri([0,0,.5],[...p,.5],[...q,.5]);
   }
   return new Float32Array(a);
 }
 if(type==='portalL'||type==='portalR'||type==='rib'){
   const point=(t,i)=>{
     const x=(i===0||i===3)?-1:1,y=i<2?-.5:.5;
     if(type==='rib'){
       const z=[-.5,-.14,.20,.42,.5],r=[1,.96,.74,.4,.015];
       return [.5*r[t]+x*.0036,y*.009,z[t]];
     }
     return [(type==='portalR'?1:-1)*(.5-t*t)+x*.043,y,t-.5];
   };
   const count=type==='rib'?4:32,step=type==='rib'?1:1/count;
   for(let j=0;j<count;j++)for(let i=0;i<4;i++){
     const v=j*step,w=(j+1)*step,k=(i+1)%4;
     const p=point(v,i),q=point(v,k),r=point(w,k),s=point(w,i);
     tri(p,q,r);tri(p,r,s);
   }
   return new Float32Array(a);
 }
 if(type==='bough'||type==='spray'||type==='frond'){
   // A bent branch, with a folded leaf fan on the separate upper and lower stems.
   const point=(u,t)=>{
     const x=u-.5, palm=type==='frond', simple=type==='spray';
     return [x*(palm?.42+.62*t:1),simple?t*.56-.28:t*(palm?.97:.81)-.39-x*x*.36,
             t-.5+(palm?.49:.111)*Math.sin(t*Math.PI)-x*x*(palm?.94:.09),u,1-t,.18+.64*t];
   };
   const nx=type==='spray'?1:2,ny=type==='frond'?4:nx;
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
     const p=point(i/nx,j/ny),q=point((i+1)/nx,j/ny),r=point((i+1)/nx,(j+1)/ny),s=point(i/nx,(j+1)/ny);
     a.push(...p,...q,...r,...p,...r,...s);
   }
   return new Float32Array(a);
 }
 if(type==='hip'){
   const A=[-.5,-.5,-.5],B=[.5,-.5,-.5],C=[.5,.5,-.5],D=[-.5,.5,-.5],L=[-.29,0,.5],R=[.29,0,.5];
   tri(A,B,R);tri(A,R,L);tri(B,C,R);tri(C,D,L);tri(C,L,R);tri(D,A,L);tri(B,A,D);tri(D,C,B);
   return new Float32Array(a);
 }
 if(type==='brace'||type==='braceR'||type==='stem'){
   // Extrude the diagonal rather than building a staircase of boxes.
   const p=(u,v,t)=>type==='stem'?[u*(.21-.13*t)+t-.5,v*.11,t-.5]:[u*.039+(t-.5)*(type==='brace'?1:-1),v,t-.5];
   const q=(i,t)=>p(i===1||i===2?.5:-.5,i>=2?.5:-.5,t);
   for(let i=0;i<4;i++){const j=(i+1)%4;tri(q(i,0),q(j,0),q(j,1));tri(q(i,0),q(j,1),q(i,1));}
   return new Float32Array(a);
 }
 if(type==='arch'||type==='ogive'){
   const point=(t,j,y)=>{
    const x=t*2-1;
    const h=type==='arch'?Math.sqrt(Math.max(0,1-x*x)):1.-Math.abs(x)**1.55;
    return [.5*x,y,j===1?.5:-.5+h*.89];
   };
   for(let i=0;i<32;i++){
     const u=i/32,v=(i+1)/32;
     for(const side of [-.5,.5]){
       const p=point(u,0,side),q=point(v,0,side),r=point(v,1,side),s=point(u,1,side);
       if(side<0){tri(p,q,r);tri(p,r,s);}else{tri(q,p,r);tri(r,p,s);}
     }
     for(const edge of [0,1]){
       const p=point(u,edge,-.5),q=point(u,edge,.5),r=point(v,edge,.5),s=point(v,edge,-.5);
       if(edge){tri(p,r,q);tri(p,s,r);}else{tri(p,q,r);tri(p,r,s);}
     }
   }
   return new Float32Array(a);
 }
 const rings={
   box:[4,[-.5,1],[.5,1]],roof:[4,[-.5,1],[.5,.04]],
   leaf:[8,[-.5,.21],[-.31,.82],[-.035,1],[.29,.85],[.5,.28]],
   pine:[7,[-.5,.44],[-.29,.99],[.05,.86],[.3,.52],[.5,.02]],
   pole:[10,[-.5,1],[.5,1]], cone:[12,[-.5,1],[.5,.01]],
   dome:[20,[-.5,1],[-.14,.96],[.20,.74],[.42,.4],[.5,.015]]
 };
 const [steps,...rows]=rings[type];
 const ring=(i,[z,r])=>{
   const t=Math.PI*2*(i+.5)/steps,k=r*(steps===4?Math.SQRT1_2:.5);
   return [Math.cos(t)*k,Math.sin(t)*k,z];
 };
 for(let i=0;i<steps;i++){
   for(let j=1;j<rows.length;j++){
    const p=ring(i,rows[j-1]),q=ring(i+1,rows[j-1]),r=ring(i+1,rows[j]),s=ring(i,rows[j]);
    tri(p,q,r);tri(p,r,s);
   }
   tri([0,0,.5],ring(i,rows.at(-1)),ring(i+1,rows.at(-1)));
   tri([0,0,-.5],ring(i+1,rows[0]),ring(i,rows[0]));
 }
 return new Float32Array(a);
}
function bytes(str){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(str);
 const bin=atob(str),data=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)data[i]=bin.charCodeAt(i);
 return data;
}
async function unpack(data,Type=Int16Array){
 const stream=new Blob([bytes(data)]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Type(await new Response(stream).arrayBuffer());
}
// Vector detail for the last kilometre. Each channel is coverage for one
// geometric layer (sidewalk, roadway and centre markings respectively).
function streetPlan(slug){
 const n=2048,canvas=document.createElement('canvas');
 canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.translate(n/2,n/2);ctx.scale(n/930,n/930);ctx.lineJoin='round';ctx.lineCap='round';
 const paths=window.BarnStreets?.[slug]||[];
 for(let pass=0;pass<3;pass++){
  ctx.strokeStyle=['#f00','#ff0','#fff'][pass];
  if(pass===2)ctx.setLineDash([2.35,3.8]);
  for(const [w,...points] of paths){
   if(pass===2&&w<5.4)continue;
   ctx.lineWidth=pass===0?w+(w>4?3.12:.9):pass===1?w:.21;
   ctx.beginPath();ctx.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
   ctx.stroke();
  }
 }
 return canvas;
}
let districts;
function streetData(){
 if(!districts)districts=new Promise(resolve=>{
    const el=document.createElement('script');
    el.src='atlas/districts.js';
    el.onload=el.onerror=()=>{el.remove();resolve();};
    document.head.append(el);
 });
 return districts;
}
let library;
function textures(){
 if(!library)library=new Promise((resolve,reject)=>{
  const el=document.createElement('script');
  el.src='atlas/materials.js';
  el.onload=()=>{
   const list=window.BarnMaterials;
   delete window.BarnMaterials;
   el.remove();
   resolve(Promise.all(list.map(str=>createImageBitmap(new Blob([bytes(str)],{type:'image/webp'}),{premultiplyAlpha:'none'}))));
  };
  el.onerror=()=>{el.remove();reject(Error('atlas materials'));};
  document.head.append(el);
 }).catch(err=>{library=null;throw err;});
 return library;
}
// A panorama only draws the coastal mesh and the residence instances.
// Coordinates and [random state, foundation z] are sampled before each
// residence in the original district builder.
const panoramas={
 saki:{"sx":19400,"sy":17800,"lon":33.568,"lat":45.125,"kx":78543.20992297227,"ky":111132,"sites":{"sansara-saki":[3452419296,1.2072938130794335]}},
 evpatoria:{"sx":20600,"sy":17800,"lon":33.37,"lat":45.19,"kx":78453.66531192318,"ky":111132,"sites":{"odyssey-residence":[2962690305,9.137026532821258],"beriy-palace":[949702119,1.7028542368074755]}},
 sudak:{"sx":15300,"sy":14200,"lon":34.978,"lat":44.845,"kx":78927.7834973715,"ky":111132,"sites":{"atlas-sudak":[2196249041,11.40510729020362]}},
 yalta:{"sx":19600,"sy":17800,"lon":34.197,"lat":44.508,"kx":79388.14485010505,"ky":111132,"sites":{"romanov-yalta":[611068735,105.82359576701941],"kedrovy-nikita":[3405588542,39.98774559110466]}}
};
async function prepareCity(key){
 const cfg=panoramas[key];
 const scene={...cfg,key,altitude:()=>0,
   coord:(lon,lat)=>[(lon-cfg.lon)*cfg.kx,(lat-cfg.lat)*cfg.ky]};
 const [,art]=await Promise.all([
   window.BarnVista(scene,unpack,bytes),textures(),
   streetData().then(()=>window.BarnAtlasModels(scene))
 ]);
 scene.art=art;
 return scene;
}
async function prepare(d){
 const art=d.key!=='crimea'?textures():null;
 const streets=art?streetData():null;
 const [height,trees,blocks,image]=await Promise.all([unpack(d.h,Uint16Array),unpack(d.trees),unpack(d.blocks),createImageBitmap(new Blob([bytes(d.tex)],{type:'image/webp'}))]);
 const {nx,ny,sx,sy,ex}=d;
 const at=(i,j)=>height[i+j*nx]*.1;
 const altitude=(x,y)=>{
   const a=Math.max(0,Math.min(nx-1.001,(x/sx+.5)*(nx-1))),b=Math.max(0,Math.min(ny-1.001,(.5-y/sy)*(ny-1)));
   const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
   return ex*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v);
 };
 const coord=(lon,lat)=>[(lon-d.lon)*d.kx,(lat-d.lat)*d.ky];
 const verts=[],ix=[],stride=nx+2;
 for(let j=-1;j<=ny;j++)for(let i=-1;i<=nx;i++){
   const k=verts.length/3;
   // The steep approach sees beyond the default ocean on tall screens.
   const horizon=d.key==='crimea'?24:8;
   const x=i<0?-horizon:i===nx?horizon:i/(nx-1)-.5;
   const y=j<0?horizon:j===ny?-horizon:.5-j/(ny-1);
   verts.push(x*sx,y*sy,at(Math.min(nx-1,Math.max(i,0)),Math.min(ny-1,Math.max(j,0))));
   if(i<nx&&j<ny)ix.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
 }
 const scene={...d,tex:null,h:null,image,altitude,coord,trees,blocks,verts:new Float32Array(verts),indices:new Uint32Array(ix)};
 await streets;
 if(d.key==='crimea'){
   scene.groups={};scene.models=[];scene.water=d.mask?bytes(d.mask):null;
 }else window.BarnAtlasModels(scene);
 scene.trees=scene.blocks=null;
 scene.art=await art;
 return scene;
}
function create(canvas){
 const g=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 if(!g||!window.DecompressionStream)throw Error('WebGL 2 / gzip unavailable');
 const program=g.createProgram();
 function compile(type,src,target=program){
  const sh=g.createShader(type);
  g.shaderSource(sh,src);g.compileShader(sh);
  if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));
  g.attachShader(target,sh);g.deleteShader(sh);
 }
 compile(g.VERTEX_SHADER,vertex);compile(g.FRAGMENT_SHADER,fragment);
 g.linkProgram(program);
 if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
 g.useProgram(program);
 const loc={};
 for(const n of ['vessels','tracks','wakeTurn','center','rightV','upV','eyeV','camera','shiftX','span','detail','exaggerate','scaleModel','stage','extent','viewport','tt','surface','randomTex','shade','groundOrigin','groundTex','sites','foliage','finishes','glazing','streets','vista','palette','unit','pose','limeMap','woods'])loc[n]=g.getUniformLocation(program,n);
 const tex=(unit,filter,wrap=g.CLAMP_TO_EDGE)=>{
   g.activeTexture(g.TEXTURE0+unit);
   const id=g.createTexture();g.bindTexture(g.TEXTURE_2D,id);
   for(const [key,value] of [[g.TEXTURE_MIN_FILTER,filter],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,wrap],[g.TEXTURE_WRAP_T,wrap]])g.texParameteri(g.TEXTURE_2D,key,value);
   return id;
 };
 g.uniform1i(loc.surface,0);g.uniform1i(loc.randomTex,1);g.uniform1i(loc.shade,2);
 g.uniform1i(loc.groundTex,3);
 g.uniform1i(loc.streets,9);
 const roads=tex(9,g.LINEAR_MIPMAP_LINEAR);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));g.generateMipmap(g.TEXTURE_2D);
 const ground=tex(3,g.LINEAR_MIPMAP_LINEAR);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));g.generateMipmap(g.TEXTURE_2D);
 let lastPatch;
 const albedo=tex(0,g.LINEAR_MIPMAP_LINEAR);
 const aniso=g.getExtension('EXT_texture_filter_anisotropic');
 if(aniso)g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 tex(1,g.LINEAR_MIPMAP_LINEAR,g.REPEAT);
 const noise=Uint8Array.from({length:65536},()=>Math.random()*256);
 g.texImage2D(g.TEXTURE_2D,0,g.R8,256,256,0,g.RED,g.UNSIGNED_BYTE,noise);g.generateMipmap(g.TEXTURE_2D);
 const maps=['foliage','finishes','glazing'].map((name,i)=>{
  g.uniform1i(loc[name],i+4);
  const t=tex(i+4,g.LINEAR_MIPMAP_LINEAR);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));g.generateMipmap(g.TEXTURE_2D);
  if(aniso)g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return t;
 });
 let loadedSurface,coastMesh,laneMesh;
 const landMaps=['limeMap','woods'].map((name,i)=>{
  g.uniform1i(loc[name],10+i);
  const map=tex(10+i,g.LINEAR_MIPMAP_LINEAR,g.MIRRORED_REPEAT);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));g.generateMipmap(g.TEXTURE_2D);
  return map;
 });
 const shadow=tex(2,g.LINEAR),res=innerWidth<700?1536:2048;
 g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,res,res,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
 const fb=g.createFramebuffer();
 g.bindFramebuffer(g.FRAMEBUFFER,fb);
 g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,shadow,0);
 g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
 g.bindFramebuffer(g.FRAMEBUFFER,null);
 g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
 const resolve=g.createProgram();
 compile(g.VERTEX_SHADER,quad,resolve);compile(g.FRAGMENT_SHADER,finish,resolve);
 g.linkProgram(resolve);
 if(!g.getProgramParameter(resolve,g.LINK_STATUS))throw Error(g.getProgramInfoLog(resolve));
 const uniforms=Object.fromEntries(['frame','zMap','px','lens','focus'].map(k=>[k,g.getUniformLocation(resolve,k)]));
 const off=g.createFramebuffer(),color=tex(7,g.LINEAR),zBuffer=tex(8,g.NEAREST);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
 g.bindFramebuffer(g.FRAMEBUFFER,off);
 g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,color,0);
 g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,zBuffer,0);
 g.bindFramebuffer(g.FRAMEBUFFER,null);
 let resolution='',valid=false;
 function film(w,h){
   g.bindFramebuffer(g.FRAMEBUFFER,off);
   if(resolution!==w+'x'+h){
     g.activeTexture(g.TEXTURE7);g.bindTexture(g.TEXTURE_2D,color);
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
     g.activeTexture(g.TEXTURE8);g.bindTexture(g.TEXTURE_2D,zBuffer);
     g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
     resolution=w+'x'+h;
     valid=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
   }
   if(!valid)g.bindFramebuffer(g.FRAMEBUFFER,null);
   return valid;
 }
 function develop(w,h,v){
   g.bindFramebuffer(g.FRAMEBUFFER,null);
   g.useProgram(resolve);g.disable(g.DEPTH_TEST);
   g.uniform1i(uniforms.frame,7);g.uniform1i(uniforms.zMap,8);
   g.uniform2f(uniforms.px,1/w,1/h);g.uniform1f(uniforms.lens,v.f*w/v.width);
   g.uniform1f(uniforms.focus,v.dist);
   g.drawArrays(g.TRIANGLES,0,3);
   g.enable(g.DEPTH_TEST);g.useProgram(program);
 }
 let active,terrain,chunks=[],buffers=[],lastShadow='';
 let coastIndexBuffer,coastIndices;
 function buffer(array,target=g.ARRAY_BUFFER){
  const b=g.createBuffer();buffers.push(b);g.bindBuffer(target,b);g.bufferData(target,array,g.STATIC_DRAW);
 }
 function attr(id,count,stride,offset,inst=0){
  g.enableVertexAttribArray(id);g.vertexAttribPointer(id,count,g.FLOAT,false,stride*4,offset*4);g.vertexAttribDivisor(id,inst);
 }
 const uploaded=new Map();
 function upload(tex,unit,image){
  if(uploaded.get(tex)===image)return;
  g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,tex);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image);
  g.generateMipmap(g.TEXTURE_2D);
  uploaded.set(tex,image);
 }
 // Spread shared texture uploads over separate frames. If a tap comes
 // first, activate() completes any remaining uploads before drawing.
 render.prime=scene=>{
  let i=0;
  function step(){
   if(active?.key!=='crimea'||document.hidden||g.isContextLost())return;
   const j=i-maps.length;
   if(j<0)upload(maps[i],4+i,scene.art[i]);
   else upload(landMaps[j],10+j,scene.vista.images[j]);
   if(++i<maps.length+landMaps.length)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
 };
 function activate(s){
  if(active===s)return;
  buffers.forEach(b=>g.deleteBuffer(b));buffers=[];
  chunks.forEach(m=>g.deleteVertexArray(m.vao));chunks=[];
  if(terrain){g.deleteVertexArray(terrain);terrain=null;}
  if(laneMesh){g.deleteVertexArray(laneMesh);laneMesh=null;}
  if(coastMesh){g.deleteVertexArray(coastMesh);coastMesh=null;}
  if(s.art)maps.forEach((tex,i)=>upload(tex,4+i,s.art[i]));
  active=s;lastShadow='';
  if(s.image){
    if(loadedSurface!==s.image){
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,albedo);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,s.image);g.generateMipmap(g.TEXTURE_2D);
      loadedSurface=s.image;
    }
    terrain=g.createVertexArray();g.bindVertexArray(terrain);
    buffer(s.verts);attr(0,3,3,0);buffer(s.indices,g.ELEMENT_ARRAY_BUFFER);
  }
  if(s.vista){
    const v=s.vista;
    landMaps.forEach((tex,i)=>upload(tex,10+i,v.images[i]));
    coastMesh=g.createVertexArray();g.bindVertexArray(coastMesh);
    buffer(v.terrainVertices());attr(0,3,6,0);attr(1,3,6,3);
    // The topology persists across city switches and is local to this GL context.
    if(!coastIndexBuffer)coastIndexBuffer=g.createBuffer();
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,coastIndexBuffer);
    if(coastIndices!==v.indices){
      g.bufferData(g.ELEMENT_ARRAY_BUFFER,v.indices,g.STATIC_DRAW);
      coastIndices=v.indices;
    }
    laneMesh=g.createVertexArray();g.bindVertexArray(laneMesh);buffer(v.lanes);attr(0,3,6,0);attr(1,3,6,3);
    for(const [name,data] of Object.entries(v.groups)){
     const vao=g.createVertexArray();g.bindVertexArray(vao);
     const shape=primitive(name);buffer(shape);attr(0,3,6,0);attr(1,3,6,3);
     buffer(data);attr(2,3,15,0,1);attr(3,3,15,3,1);attr(4,4,15,6,1);attr(5,2,15,10,1);attr(6,3,15,12,1);
     chunks.push({vao,stage:3,lod:0,count:data.length/15,vertices:shape.length/6});
    }
  }
  for(const [key,data] of Object.entries(s.groups)){
   const [stage,name,lod,zone]=key.split('/');
   const vao=g.createVertexArray();g.bindVertexArray(vao);
   const shape=primitive(name);buffer(shape);attr(0,3,6,0);attr(1,3,6,3);
   buffer(data);attr(2,3,15,0,1);attr(3,3,15,3,1);attr(4,4,15,6,1);attr(5,2,15,10,1);attr(6,3,15,12,1);
   chunks.push({vao,zone:+zone,stage:+stage,lod:+lod,count:data.length/15,vertices:shape.length/6});
  }
 }
 function geography(s,v,time){
  g.uniform1f(loc.vista,0);
  const city=s.key!=='crimea',w=canvas.width,h=canvas.height;
  const span=Math.min(v.dist*.94,v.width*v.dist/v.f*1.31);
  const target=s.models.find(p=>v.dist<1950&&Math.hypot(v.focus[0]-p.pos[0],v.focus[1]-p.pos[1])<760);
  if(target?.image){
    if(lastPatch!==target){
      g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_2D,ground);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,target.image);
      g.generateMipmap(g.TEXTURE_2D);lastPatch=target;
      g.activeTexture(g.TEXTURE9);g.bindTexture(g.TEXTURE_2D,roads);
      const plan=streetPlan(target.slug);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,plan);
      g.generateMipmap(g.TEXTURE_2D);plan.width=plan.height=1;
    }
    g.uniform3f(loc.groundOrigin,...target.pos,1);
  } else g.uniform3f(loc.groundOrigin,0,0,0);
  const sites=new Float32Array(8);
  s.models.forEach((p,i)=>sites.set([...p.pos,p.z,[62,77,101,110,56,86][p.i]],i*4));
  g.uniform4fv(loc.sites,sites);
  g.uniform3fv(loc.center,v.focus);g.uniform3fv(loc.rightV,v.right);g.uniform3fv(loc.upV,v.up);g.uniform3fv(loc.eyeV,v.eye);
  g.uniform1f(loc.shiftX,v.shift||0.);
  g.uniform4f(loc.camera,2*v.f/v.width,2*v.f/v.height,v.dist,v.offset);
  g.uniform2f(loc.extent,s.sx,s.sy);g.uniform2f(loc.viewport,w,h);
  g.uniform1f(loc.exaggerate,s.ex);g.uniform1f(loc.scaleModel,v.scale);
  g.uniform1f(loc.span,span);g.uniform1f(loc.tt,time*.001);
  const zone=v.dist<438?2+s.models.findIndex(p=>Math.max(Math.abs(v.focus[0]-p.pos[0]),Math.abs(v.focus[1]-p.pos[1]))<300):0;
  const objects=()=>{
   for(const m of chunks){
    if(m.stage===3||(zone>1&&m.zone!==zone)||(m.lod===1&&v.dist>2300))continue;
    g.uniform1i(loc.stage,m.stage);g.bindVertexArray(m.vao);g.drawArraysInstanced(g.TRIANGLES,0,m.vertices,m.count);
   }
  };
  const id=[...v.focus,v.dist,v.scale].join(',');
  if(lastShadow!==id){
   lastShadow=id;g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,res,res);
   g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,null);
   g.uniform1f(loc.detail,-1);g.clear(g.DEPTH_BUFFER_BIT);
   objects();
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,shadow);
  }
  const close=city&&v.dist<1800&&film(w,h);
  g.viewport(0,0,w,h);g.clearColor(.59,.76,.83,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.uniform1f(loc.detail,+city);g.uniform1i(loc.stage,0);g.bindVertexArray(terrain);
  g.drawElements(g.TRIANGLES,s.indices.length,g.UNSIGNED_INT,0);
  objects();g.bindVertexArray(null);
  if(close)develop(w,h,v);
 }
 function panorama(s,v,time){
  const view=s.vista,w=canvas.width,h=canvas.height,dist=v.dist/view.unit;
  const ang=view.yaw*Math.PI/180,cs=Math.cos(ang),sn=Math.sin(ang);
  const rotate=([x,y,z])=>[x*cs+y*sn,y*cs-x*sn,z];
  const focus=[...view.local(v.focus[0],v.focus[1]),v.vistaZ];
  const span=Math.max(356,Math.min(1640,v.width*dist/v.f*.984));
  g.uniform1f(loc.vista,1);g.uniform1f(loc.palette,['saki','evpatoria','sudak','yalta'].indexOf(s.key));
  g.uniform3fv(loc.center,focus);g.uniform3fv(loc.rightV,rotate(v.right));g.uniform3fv(loc.upV,rotate(v.up));g.uniform3fv(loc.eyeV,rotate(v.eye));
  g.uniform1f(loc.shiftX,v.shift||0.);
  g.uniform4f(loc.camera,2*v.f/v.width,2*v.f/v.height,dist,v.offset);
  g.uniform2f(loc.extent,6600,6600);g.uniform2f(loc.viewport,w,h);
  g.uniform1f(loc.span,span);g.uniform1f(loc.tt,time*.001);
  g.uniform1f(loc.scaleModel,v.vistaScale);
  if(!view.departure&&time)view.departure=time;
  g.uniform4fv(loc.vessels,view.sailing(time?(time-view.departure)*.001:0));
  g.uniform4f(loc.pose,view.cx,view.cy,cs,sn);
  g.uniform1f(loc.unit,view.unit);
  g.uniform4fv(loc.tracks,view.tracks);
  g.uniform2fv(loc.wakeTurn,view.wakeTurn);
  const sites=new Float32Array(8);
  s.models.forEach((m,i)=>sites.set([...view.marks[i],view.pads[i][0],1],i*4));
  g.uniform4fv(loc.sites,sites);
  const draw=()=>{
    g.uniform1i(loc.stage,4);g.bindVertexArray(coastMesh);
    g.drawElements(g.TRIANGLES,view.indices.length,g.UNSIGNED_INT,0);
    g.uniform1i(loc.stage,5);g.bindVertexArray(laneMesh);g.drawArrays(g.TRIANGLES,0,view.lanes.length/6);
    for(const m of chunks){
     if(m.stage<2||m.lod&&dist>1200)continue;
     g.uniform1i(loc.stage,m.stage);g.bindVertexArray(m.vao);
     g.drawArraysInstanced(g.TRIANGLES,0,m.vertices,m.count);
    }
    g.bindVertexArray(null);
  };
  const id='vista/'+[...focus,span,v.vistaScale,dist>1200].join('/');
  if(id!==lastShadow){
   lastShadow=id;g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,res,res);
   g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,null);
   g.clear(g.DEPTH_BUFFER_BIT);g.uniform1f(loc.detail,-1);
   g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.3,1.7);
   draw();
   g.disable(g.POLYGON_OFFSET_FILL);
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,shadow);
  }
  const ok=film(w,h);
  g.viewport(0,0,w,h);g.clearColor(.568,.758,.896,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.uniform1f(loc.detail,1);draw();
  g.uniform1i(loc.stage,6);g.drawArrays(g.TRIANGLES,0,3);
  if(ok){
   if(v.scenic<1){g.enable(g.BLEND);g.blendFunc(g.CONSTANT_ALPHA,g.ONE_MINUS_CONSTANT_ALPHA);g.blendColor(0,0,0,v.scenic);}
   develop(w,h,{...v,dist});
   g.disable(g.BLEND);
  }
 }
 function render(s,v,time){
  activate(s);
  if(!s.vista||v.scenic<1)geography(s,v,time);
  if(s.vista&&v.scenic>0)panorama(s,v,time);
 }
 return render;
}
window.BarnAtlasGL={create,prepare,prepareCity};
})();