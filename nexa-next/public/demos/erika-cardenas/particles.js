(()=>{
const canvas=$('#cloud'),gl=canvas.getContext('webgl',{alpha:true,antialias:false,powerPreference:'low-power'}),ctx=gl?null:canvas.getContext('2d');
let width,height,scale,cx,cy,dpr,mobile,points,count,dust,program,buffer;
const vertex=`
precision highp float;
attribute vec4 tooth,bolt,smile,seed;
uniform vec2 screen,center,look;
uniform float scale,time,stepper,spread,dpr,mobile;
varying vec4 color;
void main(){
  float p=stepper;
  float k=min(1.,p),l=max(0.,p-1.);
  float phase=6.283185*seed.x, rnd=seed.y;
  vec2 xy;
  float size;
  if(seed.z<2.5){
    float u=k+sin(k*3.141593)*(.105*sin(phase)+.08*tooth.y);
    float v=l+sin(l*3.141593)*(.14*cos(phase)+.08*bolt.x);
    float a=u*u*(3.-2.*u),b=v*v*(3.-2.*v);
    float swell=sin(3.141593*a),turn=sin(3.141593*b);
    float lift=spread*a*(1.-b);
    vec4 m=mix(mix(tooth,bolt,a),smile,b);
    vec3 pos=m.xyz;
    pos.y+=(seed.z<.5?-.22:seed.z<1.5?.025:.22)*lift;
    pos.y+=swell*(seed.z<.5?-.125:.065);
    float flow=(seed.z<.5?.035:.18)*swell+.32*turn;
    float wiggle=phase+time*.85+rnd*8.;
    pos+=vec3(sin(wiggle+pos.y*2.),cos(wiggle+pos.x),sin(wiggle+pos.y))*(flow*(.35+rnd)+seed.w*.57+.003);
    float yaw=(.26+.24*sin(time*.53)+look.x*.31+swell*1.5+a*.35+turn*1.35)*(1.-b)+b*.14*look.x;
    float pitch=(.28+.065*cos(time*.64)-a*.16)*(1.-b)+look.y*.15;
    float roll=(-.215+.095*a+.055*sin(time*.74)+look.x*.04)*(1.-b);
    float x=pos.x*cos(yaw)+pos.z*sin(yaw);
    float z=pos.z*cos(yaw)-pos.x*sin(yaw);
    float y=pos.y*cos(pitch)+z*sin(pitch);
    z=z*cos(pitch)-pos.y*sin(pitch);
    float s=scale*(1.-.165*lift-.09*swell-.09*b)*(1.+.065*z);
    xy=center+s*vec2(x*cos(roll)-y*sin(roll),x*sin(roll)+y*cos(roll));
    xy.y+=.022*scale*sin(time*1.21);
    float glint=pow(max(0.,sin(phase*16.+time*1.9+pos.y*5.)),24.);
    float lum=clamp(m.w+.085*sin(phase*47.)+.14*z+.32*glint,0.,1.);
    vec3 bronze=vec3(.415,.204,.033),gold=vec3(.807,.513,.122),light=vec3(1.,.876,.541);
    vec3 ink=mix(bronze,gold,smoothstep(.02,.6,lum));
    ink=mix(ink,light,smoothstep(.59,1.,lum));
    if(glint>.955 && rnd>.8) ink=vec3(1.,.992,.96);
    float alpha=clamp(.70+.18*z+.21*rnd-seed.w*3.,.19,1.);
    size=clamp(scale/272.,.71,1.7)*(.95+rnd*1.46+.4*glint+seed.w*4.);
    color=vec4(ink,alpha);
  }else{
    float u=tooth.x;
    float a=u*8.+time*.36;
    float h=.775+.108*sin(u*4.1+.09+sin(time*.34)*.42)-.213*u*u+.068*sin(a+seed.w*.89);
    h=mix(h,.395+.053*sin(u*5.6+time*.45)-.058*u,mobile);
    float variance=.009+.072*pow(seed.x,3.)+.009*sin(a);
    xy=vec2(u*screen.x,(h+tooth.y*variance)*screen.y);
    float alpha=(.18+.53*tooth.w)*smoothstep(.22,.62,u)+.19;
    if(seed.z>3.5){
       float radius=(.46+1.45*seed.w)*scale;
       xy=center+vec2(cos(phase+time*.045)*1.17,sin(phase+time*.045))*radius;
       alpha=.17+.58*rnd;
    }
    xy+=vec2(sin(time*.63+seed.x*27.),cos(time*.5+seed.x*14.))*scale*.033;
    size=(.59+1.81*rnd*rnd)*(.91+.31*cos(time+phase))*clamp(scale/240.,.81,1.5);
    color=vec4(mix(vec3(.69,.38,.054),vec3(.99,.77,.306),seed.x),alpha);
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
 gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 ['tooth','bolt','smile','seed'].forEach((att,i)=>{
  const at=gl.getAttribLocation(program,att);gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at,4,gl.FLOAT,false,64,i*16);
 });
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 for(const name of ['screen','center','scale','time','stepper','spread','look','dpr','mobile'])uniforms[name]=gl.getUniformLocation(program,name);
}
const uniforms={};
function resize(){
 width=stage.clientWidth;height=stage.clientHeight;
 mobile=matchMedia('(max-width:740px) and (orientation:portrait),(max-width:590px)').matches;
 dpr=Math.min(devicePixelRatio,2);
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 cx=width*(mobile?.5:.722);cy=mobile?height*.25+34:height*.492;
 scale=mobile?Math.min(.22*height-29,.373*width):Math.min(.325*height,.206*width);
 const total=gl?(mobile?32400:74200):19300;
 if(count!==total){
  count=total;dust=mobile?5300:10700;
  points=sculpt(count,dust);
  if(gl)gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
 }
 if(gl)gl.viewport(0,0,canvas.width,canvas.height);
}
function draw(time,p,s,lx,ly){
 const u=uniforms;
 gl.clear(gl.COLOR_BUFFER_BIT);
 gl.uniform2f(u.screen,width,height);gl.uniform2f(u.center,cx,cy);
 gl.uniform2f(u.look,lx,ly);
 gl.uniform1f(u.mobile,mobile?1:0);gl.uniform1f(u.scale,scale);
 gl.uniform1f(u.dpr,dpr);gl.uniform1f(u.time,time);gl.uniform1f(u.stepper,p);
 gl.uniform1f(u.spread,s);
 gl.drawArrays(gl.POINTS,count,dust);
 gl.drawArrays(gl.POINTS,0,count);
}
function draw2d(time,p,s,lx,ly){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const {sin,cos}=Math;
 const angle=(.24+.23*sin(time*.55)+lx*.3)*(1-Math.max(0,p-1));
 const tilt=-.195*(1-p/2),size=scale*(1-.17*s);
 const colors=['#894307','#b26a10','#cb892c','#e4af53','#f6d082'];
 const start=p>=1?4:0,frac=p-start/4;
 for(let i=0;i<count+dust;i++){
   const j=i*16,r=points[j+12],f=points[j+13],a=j+start;
   if(i>=count){
    const u=points[j];ctx.fillStyle='#c3861e';ctx.globalAlpha=.29;
    ctx.fillRect(width*u,height*((mobile?.37:.77)+.067*sin(6*u+time*.4)+.082*points[j+1]),1.4*f,1.4*f);continue;
   }
   const t=frac+.145*sin(frac*Math.PI)*sin(6.28*r),q=t*t*(3-2*t);
   const flow=(.005+sin(q*Math.PI)*.17+points[j+15]*.35);
   const x=points[a]*(1-q)+points[a+4]*q+flow*sin(time+6.28*r);
   const z=points[a+2]*(1-q)+points[a+6]*q;
   const y=points[a+1]*(1-q)+points[a+5]*q+flow*cos(time+6.28*r)+(.26-.13*p)*z+s*.23*(points[j+14]-1);
   const rx=x*cos(angle)+z*sin(angle);
   ctx.globalAlpha=.78+.2*z;ctx.fillStyle=colors[Math.max(0,Math.min(4,Math.floor(5*(points[a+3]*(1-q)+points[a+7]*q))))];
   const w=(mobile?1.14:1.78)*(.55+f);
   ctx.fillRect(cx+size*(rx*cos(tilt)-y*sin(tilt)),cy+size*(y*cos(tilt)+rx*sin(tilt)+.02*sin(time)),w,w)
 }
}
let mx=0,my=0,px=0,py=0,last=performance.now(),time=0;
let progress=Math.min(2,scrollY/step()),velocity=0,separation=0;
stage.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'){mx=(e.clientX/width-.5)*2;my=(e.clientY/height-.5)*2}
});
stage.addEventListener('pointerleave',()=>{mx=my=0});
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.05,(now-last)*.001);last=now;
 const target=Math.min(2,Math.max(0,scrollY/step()));
 if(scrollY>story.offsetHeight+5){progress=2;velocity=0;return}
 if(!reduced.matches){
  const delta=progress-target,k=11,h=velocity+k*delta,decay=Math.exp(-dt*k);
  progress=target+(delta+dt*h)*decay;velocity=(velocity-k*dt*h)*decay;
  const ease=1-Math.exp(-dt*4);
  px+=(mx-px)*ease;py+=(my-py)*ease;time+=dt;
 }else progress=target;
 separation+=(Number(split)-separation)*(reduced.matches?1:1-Math.exp(-dt*5));
 updateText(progress);
 (gl?draw:draw2d)(time,progress,separation,px,py);
}
if(gl)setup();resize();
canvas.addEventListener('webglcontextrestored',()=>{setup();count=0;resize()});
new ResizeObserver(resize).observe(stage);requestAnimationFrame(frame);
})();
