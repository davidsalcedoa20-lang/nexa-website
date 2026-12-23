// The same index identifies a grain of gold throughout the entire scroll.
function sculpt(count,ambient,logo){
 const {sin,cos,sqrt,pow,abs,PI,exp,hypot,max,min}=Math, tau=2*PI;
 let seed=47;
 function random(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
 const noise=()=>random()+random()+random()-1.5;
 const clamp=t=>max(0,min(1,t));
 function surface(fn,a,t){
   const [x,y,z]=fn(a,t),p=fn(a+.003,t),q=fn(a,t+.0007);
   const ax=p[0]-x,ay=p[1]-y,az=p[2]-z,bx=q[0]-x,by=q[1]-y,bz=q[2]-z;
   const nx=by*az-bz*ay,ny=bz*ax-bx*az,nz=bx*ay-by*ax, l=hypot(nx,ny,nz)||1;
   const diffuse=(-nx*.55-ny*.58+nz*.48)/l;
   const shine=pow(max(0,(-nx*.39-ny*.31+nz*.865)/l),18);
   return [x,y,z,.33+.42*diffuse+.36*shine+.13*abs(nz)/l];
 }
 function enamel(a,t){
   const c=cos(a),s=sin(a),k=pow(c**4+s**4,.19);
   const peak=.076*cos(4*a+.26)+.048*sin(a+.3)+.02*cos(3*a+.1);
   let y,r;
   if(t<.29){
     const j=t/.29;
     r=.57*j;
     y=-.685+(-.157+peak)*(.5-.5*cos(PI*j))+.027*exp(-((j-.35)**2)/.025)*cos(4*a);
   }else{
     const j=(t-.29)/.71;
     r=.57+.125*pow(max(0,sin(PI*pow(j,.69))),.62)-.061*j*j;
     y=-.842+peak*pow(1-j,2)+.716*j**1.33+.043*sin(a*2+.35)*j*j;
   }
   const groove=exp(-((c+.035*sin(10*t))**2)*110);
   const ridges=1+.015*cos(5*a+2*t)-.044*groove*exp(-((t-.45)**2)*15);
   return [r*c/k*ridges+.014*sin(a*3),y,r*s/k*.85*ridges];
 }
 function root(side){return (a,t)=>{
   const u=clamp((t-.13)/.87),d=1-u;
   const w=(.288-.087*sin(u*PI*.95))*pow(d,.29)*min(1,.68+3*t);
   const cx=.245+.16*sin(u*1.59)+.045*sin(5*u)+.048*side*u;
   return [side*cx+w*cos(a),-.295+(1.24+.042*side)*t+.012*cos(2*a)*d,
    .039*sin(6*u+side)+.404*sin(a)*pow(d,.6)*(.87+.13*cos(5*u))];
 }}
 const roots=[root(-1),root(1)];

 // Upper and lower arches, with individual rounded incisors, canines and premolars.
 function arches(){
   const side=random()<.5?1:-1,lower=random()<.46;
   const slot=Math.floor(random()*6);
   const width=[.3,.24,.207,.19,.157,.122][slot],center=[.15,.42,.643,.841,1.014,1.153][slot];
   const u=random()*2-1,v=random()*2-1;
   const bulb=pow(1-abs(v)**5,.18);
   const x=side*(center+width*.48*u*bulb),edge=.037-.145*x*x;
   const length=(lower?.352:.483)-slot*.026;
   const y=edge+(lower?1:-1)*(.026+length*(v+1)*.5-(slot===2?.055:0)*(1-abs(u)));
   const z=.43-.46*x*x+.087*(1-u*u)+.044*(1-v*v)-(lower?.08:0);
   const light=.55-.29*u*side-.29*abs(u)**3-.23*abs(v)**3-.12*slot/6;
   return [x,y,z,light];
 }
 function facing(){
   const j=Math.floor(random()*6),side=j<3?-1:1,k=side===1?j-3:2-j;
   const u=random()*2-1,v=random()*2-1;
   const panel=random()<.33;
   const w=[.47,.375,.32][k],x=side*([.24,.672,1.03][k]+.49*w*u*pow(1-abs(v)**5,.22));
   const y=(.332-.034*k)*v-.1*x*x-.11+.08*max(0,-v)**4*u*u;
   const z=.31-.47*x*x+.078*(1-u*u)+.034*(1-v*v);
   return [[x,y,z+(panel?.058:0),(panel?.74:.36)-.22*abs(v)**4-.25*u*side-.16*abs(u)**3],panel?1:0];
 }
 // Two lip surfaces surrounding a curved row of individually rounded incisors.
 function smile(){
   const u=random()*2-1,t=random(),f=1-u*u,q=random();
   const top=-.205+.032*cos(PI*u),bottom=top+.427*pow(f,1.47);
   if(q<.55){
    const upper=q<.275;
    const thick=upper?.185+.074*exp(-((abs(u)-.22)**2)*49):.288;
    return [u*1.23,(upper?top:bottom)+(upper?-1:1)*t*thick*pow(f,.64),
      -.49*u*u+(.064+.16*sin(PI*t))*f, .13+.42*sin(PI*t)+.08*sin(91*u+t*5)+.08*noise()];
   }
   const n=Math.floor(random()*8),sign=n<4?-1:1,j=n%4;
   const start=[0,.295,.54,.758][j],end=[.295,.54,.758,.94][j];
   const h=t*2-1,r=pow(max(0,1-h**8),.19);
   const x=sign*(start+(end-start)*(.5+.49*u*r)),v=x/1.23;
   const y=-.205+.032*cos(PI*v)+(.012+.32*t)*(1-v*v)**1.92;
   return [x,y,-.49*v*v+.083*(1-u*u)-.02*h*h,.54+.39*(1-u*u)-.14*h*h];
 }

 const n=count+ambient,poses=Array.from({length:6},()=>new Float32Array(n*4)),props=new Float32Array(n*4);
 for(let i=0;i<count;i++){
   const a=random()*tau,t=random(),crown=random()<.554;
   const tooth=crown?surface(enamel,a,t<.21?.29*sqrt(t/.21):.29+.71*(t-.21)/.79):surface(roots[random()<.5?0:1],a,1-(1-t)**1.35);
   const [veneer,panel]=facing();
   const restoration=tooth.slice();
   const [x,y,z]=tooth;
   const chip=x-y+.06*cos(z*14)+.046*sin(y*21)>.75;
   if(chip)restoration[3]+=.25;
   const j=2*Math.floor(random()*logo.length/2),depth=noise()*.12;
   const mark=[logo[j],logo[j+1],depth,.36+.25*depth+.18*noise()-.18*logo[j+1]];
   const fuzz=random()<.085?.087*random():.008;
   const dx=noise()*fuzz,dy=noise()*fuzz,dz=noise()*fuzz;
   const samples=[tooth,arches(),veneer,restoration,mark,smile()];
   for(let k=0;k<6;k++){
     const r=samples[k],off=i*4,o=poses[k];
     o[off]=r[0]+dx;o[off+1]=r[1]+dy;o[off+2]=r[2]+dz;o[off+3]=r[3]+.14*noise();
   }
   props.set([random(),random(),panel+2*Number(chip),fuzz],i*4);
 }
 for(let i=count;i<n;i++){
   const attr=[random(),noise(),noise(),random()];
   for(const o of poses)o.set(attr,4*i);
   props.set([random(),random(),random()<.68?4:5,random()],4*i);
 }
 // Pair nearby parts of every silhouette. Matching equal-population columns
 // and then rows gives a continuous path instead of a dense knot halfway.
 // Bucket passes are linear in the number of particles.
 const counts=new Uint32Array(512),byX=new Uint32Array(count),bin=new Uint16Array(count);
 function order(shape){
   const indices=new Uint32Array(count);
   const slot=v=>max(0,min(511,Math.floor(v*177+256)));
   const prefix=base=>{
     for(let b=0;b<counts.length;b++){
       const n=counts[b];counts[b]=base;base+=n;
     }
   };
   counts.fill(0);
   for(let i=0;i<count;i++)counts[bin[i]=slot(shape[i*4])]++;
   prefix(0);
   for(let i=0;i<count;i++)byX[counts[bin[i]]++]=i;
   const block=Math.ceil(count/64);
   for(let start=0;start<count;start+=block){
     const end=min(count,start+block);
     counts.fill(0);
     for(let i=start;i<end;i++)counts[bin[i]=slot(shape[byX[i]*4+1])]++;
     prefix(start);
     for(let i=start;i<end;i++)indices[counts[bin[i]]++]=byX[i];
   }
   return indices;
 }
 const reference=order(poses[0]);
 for(const k of [1,2,4,5]){
   const from=poses[k],target=order(from),aligned=from.slice();
   const panels=k===2?props.slice():null;
   for(let i=0;i<count;i++){
     const a=reference[i]*4,b=target[i]*4;
     for(let j=0;j<4;j++)aligned[a+j]=from[b+j];
     // Restoration fragments belong to the tooth. Veneer flags follow the panels.
     if(panels)props[a+2]=(panels[a+2]&2)|(panels[b+2]&1);
   }
   poses[k]=aligned;
 }
 // Pair the sphere's latitudes with the tooth's vertical distribution.
 // Stratification keeps the poles uniform without sorting the full point cloud.
 const tooth=poses[0],sphere=new Float32Array(n*4);
 const offsets=new Uint32Array(320);
 const band=i=>Math.max(0,Math.min(319,Math.floor(155+tooth[i+1]*145)));
 for(let i=0;i<count*4;i+=4)offsets[band(i)]++;
 let prior=0;
 for(let i=0;i<offsets.length;i++){const size=offsets[i];offsets[i]=prior;prior+=size}
 for(let i=0;i<count*4;i+=4){
   const y=(offsets[band(i)]++ +.5)*2/count-1;
   const theta=tau*random();
   const radius=sqrt(1-y*y);
   sphere[i]=radius*cos(theta);sphere[i+1]=y;sphere[i+2]=radius*sin(theta);
   sphere[i+3]=noise();
 }
 sphere.set(tooth.subarray(count*4),count*4);
 return {poses,props,sphere};
}
async function sampleLogo(){
 const logo=new Image();logo.src="simbolo.webp";await logo.decode();
 const layer=document.createElement('canvas');layer.width=layer.height=480;
 const draw=layer.getContext('2d',{willReadFrequently:true});draw.drawImage(logo,0,0,480,480);
 const pixels=draw.getImageData(0,0,480,480).data,shape=[];
 for(let i=0;i<480*480;i++){
   const x=i%480,y=Math.floor(i/480);
   if(pixels[4*i]<217&&pixels[4*i+3]>180&&x>6&&y>6&&x<474&&y<474)shape.push((x-240)/152,(y-241)/152);
 }
 return shape;
}
