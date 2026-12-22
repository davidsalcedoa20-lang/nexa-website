// The same index identifies a grain of gold throughout the entire scroll.
function sculpt(count,ambient){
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
 function implant(a,t){
   let r,y;
   if(t<.24){
    const v=t/.24;
    y=-.33+.33*v;
    r=.188+.033*v+.048*exp(-((v-.54)**2)*60)+.051*exp(-((v-.94)**2)*200);
   }else{
    const v=(t-.24)/.76;
    y=.003+v*1.018;
    r=.249-.045*v-.067*v**4;
    if(v<.11)r+=.026+.006*sin(v*206);
    else{
     const phase=(v*9.9-a/tau+1)%1;
     r+=.099*pow(1-abs(phase-.5)*2,1.45)*min(1,(1-v)*15);
    }
    r*=sqrt(max(0,1-v**36));
   }
   return [r*cos(a),y,r*sin(a)];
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
 const data=new Float32Array((count+ambient)*16);
 for(let i=0;i<count;i++){
   const a=random()*tau,t=random(),crown=random()<.554;
   let A,B,part;
   if(crown){
    const u=t<.21?.29*sqrt(t/.21):.29+.71*(t-.21)/.79;
    A=surface(enamel,a,u);B=A.slice();
    B[0]*=.88;B[2]*=.88;B[1]=B[1]*.87-.14;
    if(u>.86){const b=1-.53*((u-.86)/.14)**2;B[0]*=b;B[2]*=b}
    part=0;
   }else{
    const u=1-(1-t)**1.35;
    A=surface(roots[random()<.5?0:1],a,u);
    B=surface(implant,a,u);
    B[3]=.03+.95*B[3];part=u<.24?1:2;
   }
   const C=smile();
   let fuzz=random()<.11?.109*random():.008;
   const dx=noise()*fuzz,dy=noise()*fuzz,dz=noise()*fuzz;
   for(const target of [A,B,C]){
    target[0]+=dx;target[1]+=dy;target[2]+=dz;target[3]+=.145*noise();
   }
   data.set([...A,...B,...C,random(),random(),part,fuzz],16*i);
 }
 for(let i=count;i<count+ambient;i++){
   const u=random();
   data.set([u,noise(),noise(),random(),0,0,0,0,0,0,0,0,random(),random(),random()<.68?3:4,random()],i*16)
 }
 return data;
}
