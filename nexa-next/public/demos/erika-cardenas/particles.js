(async()=>{
const logo=await sampleLogo();
const canvas=$('#cloud'),gl=canvas.getContext('webgl',{alpha:true,antialias:false,powerPreference:'low-power'}),ctx=gl?null:canvas.getContext('2d');
let width,height,scale,cx,cy,orbX,orbY,orbRadius,dpr,mobile,points,count,dust,program,buffers,attrs;
const vertex=`
precision highp float;
attribute vec4 first,second,seed;
attribute vec2 destination;
uniform vec4 flight; // progress, stage offset, title center and gallery origin
uniform vec2 screen,center,look;
uniform vec4 cursor; // screen position, radius and strength in CSS pixels
uniform float scale,time,stepper,spread,damage,segment,dpr,mobile,globeScale;
varying vec4 color;
const float pi=3.14159265;
vec2 rotate(vec2 v,float a){
 float c=cos(a),s=sin(a);
 return vec2(c*v.x-s*v.y,s*v.x+c*v.y);
}
void main(){
 float p=stepper,phase=2.*pi*seed.x,rnd=seed.y;
 vec2 xy;float size;
 if(seed.z<3.5){
    // Each grain has its own timing and keeps its identity even when scrolling back.
    // Vary individual paths while leaving the scroll position and endpoints intact.
    float tide=sin(time*2.15+3.7*first.y+2.1*second.x+phase*.32);
    float u=p+sin(pi*p)*(.079*sin(phase)+.055*first.y+.052*tide);
    float a=smoothstep(0.,1.,u),swell=sin(pi*a);
    float globe=segment<0.?1.-a:0.;
    float index=max(0.,segment+a);
    float molar=max(0.,1.-index)+max(0.,1.-abs(index-3.));
    float plates=max(0.,1.-abs(index-2.)),fracture=max(0.,1.-abs(index-3.));
    float planar=smoothstep(3.,4.,index);
    vec4 origin=first;
    float ring=0.;
    if(segment<0.){
      // A revolving champagne-gold shell with finer ripples travelling along the surface.
      float lat=origin.y;
      float band=lat*12.+time*1.22+sin(lat*7.-time*.67);
      origin.xz=rotate(origin.xz,-time*.52+.29*sin(band*.63)+.75*swell);
      float stream=sin(band+origin.z*2.6+origin.x*2.2);
      float ribbon=sin(47.*lat+6.*stream-time*1.43+origin.z*3.);
      ring=.5+.5*stream;
      float radius=.963+.032*stream+.012*ribbon+first.w*(.013+.075*pow(rnd,5.));
      if(seed.w>.02)radius+=first.w*.19;
      origin.xyz*=radius*globeScale;
      origin.yz=rotate(origin.yz,.3+.16*sin(time*.42));
      origin.xy=rotate(origin.xy,.43+.15*sin(time*.49));
      origin.w=.37+.25*ring+.17*ribbon+.14*first.w;
    }
    vec4 m=mix(origin,second,a);vec3 pos=m.xyz;
    float lift=spread*plates;
    pos.y+=lift*(mod(seed.z,2.)>.5?.575:-.325);
    pos.z+=lift*(mod(seed.z,2.)>.5?.255:-.12);
    float chip=fracture*damage*step(1.5,seed.z);
    pos+=vec3(.3,-.17,.08)*chip;
    // Clock-driven motion survives the endpoints of every morph.
    // Gentle surface currents carry clusters of grains together. Most grains
    // stay close to the surface; a smaller, brighter layer circulates over it.
    float t=time*(1.42+.72*rnd)+phase*3.;
    float wave=pos.y*5.2+pos.x*2.5+1.65*pos.z-time*2.43;
    float crossWave=pos.x*4.1-pos.y*1.7+time*1.89;
    float loose=smoothstep(.018,.085,seed.w);
    float runner=smoothstep(.79,.985,rnd);
    float wander=.009+.009*rnd+runner*.036+loose*(.10+.12*rnd);
    float flow=(.024+.035*abs(first.x-second.x)+runner*.063)*swell+.058*chip;
    pos+=vec3(cos(t+pos.y*2.),sin(t*.89+phase+pos.x),sin(t+pos.y))*(flow*(.32+rnd)+wander);
    pos+=vec3(.032*sin(wave),.026*cos(crossWave),.055*cos(wave))*(1.-globe*.65);
    float current=.5+.5*sin(wave+.65*cos(crossWave));
    float crest=current*current*current;
    float yaw=(.20*molar+.395*sin(time*.89)+.064*sin(time*1.83)+look.x*.20)*(1.-planar*.4);
    float pitch=.24*molar+.116*cos(time*1.23)+look.y*.12;
    float roll=-.175*molar+.072*sin(time*1.12+1.1)+look.x*.045;
    float weight=1.-globe;
    pos.xz=rotate(pos.xz,-yaw*weight-swell*.29);
    pos.yz=rotate(pos.yz,-pitch*weight);
    pos.xy=rotate(pos.xy,roll*weight);
    float z=pos.z;
    float s=scale*mix(.9+.1*molar-.018*swell-damage*fracture*.15,1.,globe)*(1.+.068*z*weight);
    xy=center+s*pos.xy*(1.+.018*sin(time*2.03+.3*pos.y));
    xy+=scale*vec2(.036*sin(time*1.09),.052*sin(time*1.41))*(1.-.78*globe);
    float glint=pow(max(0.,sin(phase*16.+time*2.35+pos.y*5.)),22.);
    float lum=clamp(m.w+.075*sin(phase*47.)+.15*z+.26*glint+.23*crest-.065,0.,1.);
    vec3 bronze=vec3(.415,.204,.033),gold=vec3(.807,.513,.122),light=vec3(1.,.876,.541);
    vec3 ink=mix(bronze,gold,smoothstep(.02,.6,lum));
    ink=mix(ink,light,smoothstep(.59,1.,lum));
    if(glint>.95 && rnd>.78) ink=vec3(1.,.992,.96);
    float alpha=clamp(.70+.18*z+.21*rnd-seed.w*3.,.19,1.);
    alpha*=mix(1.,.65+.28*ring,globe);
    size=clamp(scale/272.,.74,1.65)*(.95+rnd*1.46+.56*glint+seed.w*4.);
    size*=(1.-.13*globe)*(.92+.19*crest+.26*runner*crest);
    color=vec4(ink,alpha);
  }else{
    float u=first.x;
    float stage=segment+p;
    float a=u*8.+time*.36+stage*1.42;
    float h=.775+.108*sin(u*4.1+.09+sin(time*.34)*.42)-.213*u*u+.068*sin(a+seed.w*.89);
    h=mix(h,.395+.053*sin(u*5.6+time*.45+stage*1.18)-.058*u,mobile);
    float variance=.009+.072*pow(seed.x,3.)+.009*sin(a);
    xy=vec2(u*screen.x,(h+first.y*variance)*screen.y);
    float alpha=(.18+.53*first.w)*smoothstep(.22,.62,u)+.19;
    if(seed.z>4.5){
       float radius=(.46+1.45*seed.w)*scale;
       xy=center+vec2(cos(phase+time*.073+stage*.38)*1.17,sin(phase+time*.073+stage*.38))*radius;
       alpha=.17+.58*rnd;
    }
    xy+=vec2(sin(time*.63+seed.x*27.),cos(time*.5+seed.x*14.))*scale*.033;
    size=(.59+1.81*rnd*rnd)*(.91+.31*cos(time+phase))*clamp(scale/240.,.81,1.5);
    color=vec4(mix(vec3(.69,.38,.054),vec3(.99,.77,.306),seed.x),alpha);
  }
  if(flight.x>0.){
    xy.y+=flight.y;
    if(seed.z<3.5){
      float lag=fract(seed.x*31.73+rnd*17.19);
      float t=clamp(flight.x+(lag-.5)*.32*sin(pi*flight.x),0.,1.);
      float drop=smoothstep(0.,.61,t), land=smoothstep(.46,.94,t);
      float arc=sin(pi*t)*(1.-land);
      vec2 target=destination+vec2(0.,flight.w);
      vec2 mid=vec2(screen.x*(.50+.38*(rnd-.5)),flight.z);
      mid.x+=screen.x*(.12*sin(t*6.+time*.68)+.05*sin(phase+time));
      mid.y+=screen.y*(.17*(seed.x-.5)+.035*cos(phase+time*1.2));
      xy=mix(mix(xy,mid,drop),target,land);
      xy.x+=arc*screen.x*.052*sin(phase*3.+time*1.3+6.*t);
      xy.y+=arc*screen.y*(.062*sin(phase+time*.7)+.09*(rnd-.5)+.048*sin(phase*13.1+time));
      xy+=land*vec2(sin(time*2.+phase),cos(phase+time))* (2.+7.*rnd);
      color.a*=mix(1.,.105+.115*rnd,smoothstep(.04,.38,t))*(1.-smoothstep(.81,1.,flight.x));
      size*=1.-.19*arc;
    }else{color.a*=1.-smoothstep(0.,.36,flight.x);}
  }
  // In screen space the same field works on the sphere, the moving models
  // and passing dust. Bounded offsets keep the silhouette and spring back.
  if(cursor.w>.002){
    vec2 delta=xy-cursor.xy;
    float radius=cursor.z;
    float r=length(delta)/radius;
    if(r<1.){
      float force=cursor.w*(1.-smoothstep(.0,1.,r));
      float pulse=time*4.3-9.*r;
      float mass=.22+.78*smoothstep(.08,.86,rnd);
      float bend=force*mass;
      float turn=bend*(1.43+.67*sin(pulse)+.48*sin(phase+time*2.7));
      // Two slowly turning streams catch the light even under a still pointer.
      vec2 axis=rotate(delta/max(1.,length(delta)),r*3.1-time*1.86);
      float arc=smoothstep(.49,.98,abs(axis.x))*force;
      vec2 orbit=vec2(cos(phase+time*3.2),sin(phase+time*3.2));
      xy=cursor.xy+rotate(delta,turn)*(1.+bend*(.58+.41*cos(pulse)+.32*arc))+orbit*(radius*.135*bend);
      size*=1.+bend*.32+arc*.78;
      color.rgb=mix(color.rgb,vec3(1.,.91,.63),arc*.94);
      color.rgb=mix(color.rgb,vec3(1.,.80,.34),bend*(.43+.26*cos(pulse)));
      color.a=min(1.,color.a+.2*force);
    }
  }
  gl_Position=vec4((xy/screen*2.-1.)*vec2(1.,-1.),0.,1.);
  gl_PointSize=max(1.,size*dpr);
}`;
const fragment=`
precision mediump float;
varying vec4 color;
void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(color.rgb,color.a*(1.-smoothstep(.285,.5,d)));
}`;
function setup(){
 program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));

 gl.useProgram(program);
 attrs=['first','second','seed','destination'].map(att=>gl.getAttribLocation(program,att));
 attrs.forEach(a=>gl.enableVertexAttribArray(a));
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 for(const name of ['flight','screen','center','scale','time','stepper','spread','look','dpr','mobile','segment','damage','globeScale','cursor'])uniforms[name]=gl.getUniformLocation(program,name);
}
const uniforms={};
const gallery=$('#sonrisas'), orbit=$('.orbit'), heading=$('#sonrisas h2');
let targets, targetBuffer, travel=0, offset=0, titleY=0, orbitY=0;
function updateFlight(){
 const delta=story.offsetTop+story.offsetHeight-height-scrollY;
 const next=Math.min(1,Math.max(0,-delta/Math.max(1,height-$('header').offsetHeight)));
 if(next===travel)return;
 travel=next;
 stage.classList.toggle('transferring',next>0&&next<1);
 stage.style.setProperty("--leave",1-easeRange(next,.12,.46));
 canvas.style.visibility=next===1?'hidden':'';
 gallery.style.setProperty('--portrait-in',easeRange(next,.75,.96));
 gallery.style.setProperty('--gold-in',easeRange(next,.61,.95));
 offset=Math.min(0,delta);
 const rect=heading.getBoundingClientRect();
 titleY=rect.top+rect.height*.5;
 orbitY= orbit.getBoundingClientRect().top;
}
function resize(){
 width=stage.clientWidth;height=stage.clientHeight;
 mobile=matchMedia('(max-width:740px) and (orientation:portrait),(max-width:590px)').matches;
 dpr=Math.min(devicePixelRatio,2);
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 cx=width*(mobile?.5:.722);cy=mobile?height*.253+33:height*.492;
 scale=mobile?Math.min(.22*height-29,.373*width):Math.min(.315*height,.192*width);
 const photoH=portrait.offsetHeight;
 orbX=width*(mobile?.5:.736);
 orbY=mobile?portrait.offsetTop+.554*photoH:height*(width>1000?.516:.504);
 orbRadius=mobile?Math.min(.411*width,.444*photoH):Math.min(.219*width,.378*height);
 const total=gl?(mobile?32400:74200):19300;
 if(count!==total){
  count=total;dust=mobile?5300:10700;

  points=sculpt(count,dust,logo);
  if(gl){
    if(buffers)buffers.forEach(b=>gl.deleteBuffer(b));
    buffers=[...points.poses,points.props,points.sphere].map(set=>{
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,set,gl.STATIC_DRAW);return b;
    });
  }
 }
 targets=new Float32Array((count+dust)*2);
 for(let i=0;i<count;i++)targets.set(window.orbitTarget(points.props[4*i],points.props[4*i+1]),2*i);
 if(gl){
   if(targetBuffer)gl.deleteBuffer(targetBuffer);
   targetBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,targetBuffer);
   gl.bufferData(gl.ARRAY_BUFFER,targets,gl.STATIC_DRAW);
   gl.vertexAttribPointer(attrs[3],2,gl.FLOAT,false,8,0);
   gl.viewport(0,0,canvas.width,canvas.height);
 }
 travel=-1;updateFlight();
}
function draw(time,p,s,lx,ly){
 const u=uniforms,idx=Math.min(4,Math.floor(p)),g=1-easeRange(p,-.93,-.02);
 [idx<0?7:idx,idx+1,6].forEach((n,i)=>{
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[n]);gl.vertexAttribPointer(attrs[i],4,gl.FLOAT,false,16,0);
 });
 gl.uniform4f(u.flight,travel,offset,titleY,orbitY);
 gl.uniform1f(u.segment,idx);gl.uniform1f(u.damage,damage);
 gl.clear(gl.COLOR_BUFFER_BIT);
 gl.uniform2f(u.screen,width,height);gl.uniform2f(u.center,cx+(orbX-cx)*g,cy+(orbY-cy)*g);
 gl.uniform1f(u.globeScale,orbRadius/scale);
 gl.uniform2f(u.look,lx,ly);
 gl.uniform4f(u.cursor,field.x,field.y,field.radius,field.power);
 gl.uniform1f(u.mobile,mobile?1:0);gl.uniform1f(u.scale,scale);
 gl.uniform1f(u.dpr,dpr);gl.uniform1f(u.time,time);gl.uniform1f(u.stepper,p-idx);
 gl.uniform1f(u.spread,s);
 gl.drawArrays(gl.POINTS,count,dust);
 gl.drawArrays(gl.POINTS,0,count);
}
function draw2d(time,p,s,lx,ly){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const {sin,cos}=Math;

 const idx=Math.min(4,Math.floor(p)),frac=p-idx;
 const first=idx<0?points.sphere:points.poses[idx],second=points.poses[idx+1],seed=points.props;
 const tPose=Math.max(0,p),globe=1-easeRange(p,-1,0);
 const molar=Math.max(0,1-tPose)+Math.max(0,1-Math.abs(tPose-3));
 const angle=(.22*molar+.395*sin(time*.89)+lx*.20)*(1-.34*easeRange(p,3,4))*(1-globe)+.29*sin(frac*Math.PI);
 const tilt=(-.18*molar+.072*sin(time*1.12))*(1-globe);
 const size=scale*(.89+.11*molar-.15*damage);
 const centerX=cx+(orbX-cx)*globe+scale*.036*sin(time*1.09);
 const centerY=cy+(orbY-cy)*globe+scale*.052*sin(time*1.41);
 const orbit=time*.52,so=sin(orbit),co=cos(orbit);
 const colors=['#894307','#b26a10','#cb892c','#e4af53','#f6d082'];
 // Canvas fallback uses the same bounded field, including ambient grains.
 function grain(x,y,w,r,f){
   if(field.power>.002){
     const dx=x-field.x,dy=y-field.y,R=field.radius,dist2=dx*dx+dy*dy;
     if(dist2<R*R){
       const d=Math.sqrt(dist2)/R,pulse=time*4.3-9*d,phase=6.283*r;
       const bend=field.power*(1-easeRange(d,0,1))*(.22+.78*easeRange(f,.08,.86));
       const turn=bend*(1.16+.44*sin(pulse)+.42*sin(phase+time*2.7));
       const gain=1+bend*(.42+.33*cos(pulse)),tx=cos(turn)*gain,ty=sin(turn)*gain;
       x=field.x+dx*tx-dy*ty+R*.135*bend*cos(phase+time*3.2);
       y=field.y+dx*ty+dy*tx+R*.135*bend*sin(phase+time*3.2);
       w*=1+bend*.68;
     }
   }
   ctx.fillRect(x,y,w,w);
 }
 for(let i=0;i<count+dust;i++){
   const j=i*4,r=seed[j],f=seed[j+1],flag=seed[j+2];
   if(i>=count){
    const u=first[j];ctx.fillStyle='#c3861e';ctx.globalAlpha=.29*(1-easeRange(travel,0,.36));
    grain(width*u+5*cos(time+f*6),height*((mobile?.37:.77)+.067*sin(6*u+time*.55+p*1.18)+.082*first[j+1]),1.65*f,r,f);continue;
   }
   const tide=sin(time*2.15+3.7*first[j+1]+2.1*second[j]+2*r);
   const t=frac+sin(frac*Math.PI)*(.095*sin(6.28*r)+.052*tide),q=t*t*(3-2*t);
   const phase=time*(1.42+.72*f)+r*15;
   const flow=.012+.034*easeRange(f,.79,.985)+sin(q*Math.PI)*(.03+.05*f)+seed[j+3]*1.52;
   const chip=flag>=2?damage:0;
   let x0=first[j],y0=first[j+1],z0=first[j+2],lum=first[j+3];
   if(idx<0){
     const wave=sin(y0*12+time*1.22+x0);
     const radius=orbRadius/scale*(.966+.034*wave+.033*lum);
     x0=(first[j]*co-z0*so)*radius;z0=(z0*co+first[j]*so)*radius;
     y0*=radius;lum=.5+wave*.21;
   }
   const baseX=x0*(1-q)+second[j]*q,baseY=y0*(1-q)+second[j+1]*q;
   const wave=sin(baseY*5.2+baseX*2.5-time*2.43);
   const x=baseX+flow*sin(phase)+chip*.3+.032*wave;
   const z=z0*(1-q)+second[j+2]*q;
   const y=baseY+flow*cos(phase)+(.24*molar+.116*cos(time*1.23)+ly*.1)*z*(1-globe)+s*(flag%2?.575:-.325)-chip*.17+.026*cos(baseX*4.1-baseY*1.7+time*1.89);
   const rx=x*cos(angle)+z*sin(angle);
   ctx.globalAlpha=Math.min(1,.76+.21*z-.16*globe);
   ctx.fillStyle=colors[Math.max(0,Math.min(4,Math.floor(5*(lum*(1-q)+second[j+3]*q+.087*cos(phase)+.11*wave))))];
   const w=(mobile?1.15:1.83)*(.58+f);
   let gx=centerX+size*(rx*cos(tilt)-y*sin(tilt)),gy=centerY+size*(y*cos(tilt)+rx*sin(tilt));
   if(travel>0){
     const t=travel+((r*31.73+f*17.19)%1-.5)*.32*sin(Math.PI*travel),drop=easeRange(t,0,.59),land=easeRange(t,.46,.94);
     gx+=(width*(.5+.38*(f-.5)+.12*sin(t*6+time*.68)+.07*sin(phase+time))-gx)*drop;
     gy+=offset;
     gy+=(titleY+height*(.21*(r-.5)+.12*sin(phase+time*.7))-gy)*drop;
     gx+=(targets[2*i]+4*sin(phase+time)-gx)*land;
     gy+=(targets[2*i+1]+orbitY+4*cos(phase+time)-gy)*land;
     ctx.globalAlpha*=(1-.68*easeRange(t,.04,.38))*(1-easeRange(travel,.81,1));
   }
   grain(gx,gy,w,r,f);
 }
}
const field={x:0,y:0,power:0,radius:100};
let px=0,py=0,last=performance.now(),time=0;
function follow(dt){
 const pointer=goldFlow.pointer;
 field.x=pointer.x;field.y=pointer.y;field.power=pointer.power;
 field.radius=Math.min(158,Math.max(70,scale*.54));
 const ease=1-Math.exp(-dt*4);
 px+=((field.x/width-.5)*2*field.power-px)*ease;
 py+=((field.y/height-.5)*2*field.power-py)*ease;
}
const readPosition=()=>Math.min(6,Math.max(-1,(scrollY-story.offsetTop)/step()-1));
let progress=readPosition(),velocity=0,separation=0,damage=0;
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.max(0,Math.min(.15,(now-last)*.001));last=now;

 updateFlight();
 if(travel===1||scrollY>story.offsetTop+story.offsetHeight){velocity=0;progress=6;return}
 // The visual clock never depends on scroll velocity or pointer events.
 time=goldFlow.time;
 follow(dt);
 const target=readPosition();
 const delta=progress-target,spring=10,h=velocity+spring*delta,decay=Math.exp(-dt*spring);
 progress=target+(delta+dt*h)*decay;velocity=(velocity-spring*dt*h)*decay;

 progress=Math.max(-1,Math.min(6,progress));
 reveal(progress);
 const pose=progress-Math.max(0,Math.min(.5,progress-2))-Math.max(0,Math.min(.5,progress-3.5));
 updateText(Math.max(0,pose));
 assembly(progress);
 // Scrub the two assemblies continuously in both directions. The buttons
 // can still demonstrate either state independently at the current stop.
 const k=1-Math.exp(-dt*9);
 const plates=manualJoin?Number(!joined):1-easeRange(progress,2,2.5);
 const chip=manualFix?Number(!repair):1-easeRange(progress,3.5,4);
 separation+=(plates*easeRange(pose,1.24,2)*(1-easeRange(pose,2,2.6))-separation)*k;
 damage+=(chip*easeRange(pose,2.24,3)*(1-easeRange(pose,3,3.6))-damage)*k;
 (gl?draw:draw2d)(time,pose,separation,px,py);
}
if(gl)setup();resize();
canvas.addEventListener('webglcontextrestored',()=>{setup();count=0;resize()});
const observer=new ResizeObserver(resize);
observer.observe(stage);observer.observe(portrait);
requestAnimationFrame(frame);
})();
