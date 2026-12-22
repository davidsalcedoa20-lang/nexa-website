const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const people=[
['Adriano','Innovation','adriano-feruglio-01012427'],['Francesco','Creative direction','maradido'],['Kamelija','Graphic design','kamelija-gievska-21a5853'],['Pasquale','Full-stack development','heypasquale'],
['Mehdi','Engineering','mehdi-karimi-a9448515'],['Sofia','Photography','sofia-dalc%C3%B2'],['Alex','3D design','alessandro-lomarco-41494629'],['Gianluca','Creative development','gianluca-lomarco-2a496b5b'],
['Riccardo','Web development','riccardosbardellati'],['Elisabetta','Graphic design','elisabetta-ubaldini-730a80147'],['Fulvio','Unity','fulvio-bertolini-9722b3b7'],['Greta','Fashion & 3D','greta-vicer%C3%A9-653823137'],['Andrea','Film','andreamellonifilmmaker']]
for(const a of [people.slice(0,4),people.slice(4,8),people.slice(8)]){
 $('#people').innerHTML+='<div>'+a.concat(a).map(([name,role,id],i)=>'<a '+(i>=a.length?'tabindex="-1" aria-hidden="true"':'')+' href="https://www.linkedin.com/in/'+id+'/" rel="noopener" target="_blank">'+name+'<span>'+role+' &nbsp; · &nbsp; in</span></a>').join('')+'</div>'
}
const services=[['Strategy','Brand positioning','Digital roadmaps','Prototyping'],['Creative','Visual identity','Interface design','Motion graphics','Illustration'],['Tech','Interactive 3D','Web platforms','Immersive apps','AI experiences'],['Production','3D modelling','Animation','Film','Photography']]
const italian=[['Strategia','Posizionamento','Piani digitali','Prototipi'],['Creatività','Identità visiva','Interfacce','Motion design','Illustrazione'],['Tecnologia','3D interattivo','Piattaforme web','App immersive','Esperienze IA'],['Produzione','Modellazione 3D','Animazione','Video','Fotografia']]
function service(it){$('#services').innerHTML=(it?italian:services).map(([h,...s])=>'<div><b>'+h+'</b>'+s.map(v=>'<span>'+v+'</span>').join('')+'</div>').join('')}
service(false)
$('#language').onclick=()=>{
 let it=document.documentElement.lang==='en'
 document.documentElement.lang=it?'it':'en';$('#language').textContent=it?'En':'It'
 all('[data-it]').forEach(n=>{n.dataset.en??=n.innerHTML;n.innerHTML=it?n.dataset.it:n.dataset.en})
 $('.strip').innerHTML=(it?'Le nostre <em>competenze</em> &nbsp; ':'Area of <em>expertise</em> &nbsp; ').repeat(3)
 service(it)
}
function menu(open){$('nav').hidden=!open;$('#toggle').setAttribute('aria-expanded',open)}
$('#toggle').onclick=()=>menu($('nav').hidden)
document.addEventListener('click',e=>{if(!e.target.closest('#toggle'))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
let pause=matchMedia('(prefers-reduced-motion:reduce)').matches
function control(){document.body.classList.toggle('still',pause);$('#pause').setAttribute('aria-label',pause?'Play particles':'Pause particles')}
$('#pause').onclick=()=>{pause=!pause;control();wake()};control()
const canvas=$('canvas'),c=canvas.getContext('2d',{alpha:true}),{sin,cos,PI,sqrt,random:r}=Math,tau=2*PI
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),mix=(a,b,k)=>a+(b-a)*k
function sphere(x,y,z,a,b,d,tint){
 const v=r()*2-1,q=sqrt(1-v*v),u=r()*tau
 return [x+a*q*cos(u),y+b*v,z+d*q*sin(u),tint]
}
// Colours run from azure through cold white to amber.
function rocket(){
 const p=r(),t=r()*tau,h=r()
 if(p<.455){
  const y=h*1.45-.99,rad=.423*Math.pow(Math.sin(Math.pow(h,.87)*2.56),.68)
  let x=cos(t)*rad,z=sin(t)*rad
  if(z>0&&x*x+(y+.249)**2<.041)return rocket()
  return [x,y,z,h<.24?1:h>.81?-.86:sin(t*2.8+h*5)*.78+.16]
 }
 if(p<.635){
  const rim=p>.598,rad=rim?.197+r()*.026:sqrt(h)*.192
  return [rad*cos(t),-.249+rad*sin(t),.385+.068*(1-rad/.21),rim?.22:-1]
 }
 if(p<.85){
  const a=Math.floor(r()*3)*tau/3,q=.302+h*.291,k=(r()-.5)*.082*(1-h*.78)
  return [sin(a)*q+cos(a)*k,-.004+.519*h+(.385-.26*h)*r(),cos(a)*q-sin(a)*k,h>.61?-.89:a===0?1:.14]
 }
 if(p<.922){let rad=.209+.06*h;return [rad*cos(t),.423+.16*h,rad*sin(t),.9]}
 let q=.192*(1-h)*r();return [q*cos(t),.58+.59*h,q*sin(t),h<.35?.08:-.96]
}
function planet(){
 if(r()<.755){const p=sphere(0,0,0,.691,.691,.691,0);p[3]=Math.sin(p[1]*7+p[0]*1.6+sin(p[2]*7)*.7)*.94;return p}
 const u=r()*tau,q=.82+r()*.35;return [q*cos(u),q*sin(u)*.13+(r()-.5)*.015,q*sin(u),q>1?-.9:.93]
}
function astronaut(){
 let s=r()>.5?1:-1,t=r(),a=r()*tau
 if(t<.37){
 const v=sphere(0,-.526,0,.44,.422,.408,.25)
 if(v[2]>.224&&Math.abs(v[1]+.52)<.245){v[3]=v[1]<-.67?1:-1;if(v[2]>.29&&r()>.15)return astronaut()}
 return v}
 if(t<.46)return [.433*cos(a),-.243+r()*.064,.38*sin(a),.98]
 if(t<.675)return sphere(0,.126,0,.365,.46,.286,r()>.72?1:.12)
 if(t<.72)return [(r()-.5)*.4,r()*.21-.038,.281,r()>.6?1:-.84]
 if(t<.855){let p=sphere(.43*s,.063,0,.122,.357,.131,.18);p[0]+=s*p[1]*.31;p[3]=p[1]>.238?-.96:.72;return p}
 return sphere(.189*s,.64,.042,.146,.29,.175,t>.936?-1:.64)
}
const small=innerWidth<760,N=small?16800:33500,cloud=new Float32Array(N*16)
for(let i=0;i<N;i++){
 const q=i*16;cloud.set([...rocket(),...planet(),...astronaut(),r()-.5,r()-.5,r()-.5,r()],q)
}
const stars=Array.from({length:550},()=>[r(),r(),r(),r()*6])
const palette=Array.from({length:61},(_,j)=>{let t=(j-30)/30;return 'rgb('+(t<0?Math.round(241+194*t):255)+','+Math.round(237-Math.abs(t)*(t<0?97:76))+','+(t<0?255:Math.round(235-187*t))+')'})
let pixels,buf,row,rows,W,H,D,mobile,px=0,py=0,tx=0,ty=0,clock=0,last=0,frame=0,marks=[],scroll=scrollY,hover=-1e4,hy=0
function resize(){
 W=innerWidth;H=innerHeight;mobile=W<=760||W<=H;D=Math.min(devicePixelRatio,1.65)
 canvas.width=W*D;canvas.height=H*D
 row=canvas.width;rows=canvas.height
 pixels=c.createImageData(row,rows);buf=pixels.data;c.globalCompositeOperation='lighter'
 marks=all('section,aside').map(el=>{let b=el.getBoundingClientRect();return b.y+scrollY+b.height/2-H/2});wake()
}
const hues=palette.map(v=>v.match(/[0-9]+/g).map(Number))
function plot(x,y,s,b,col){
 x*=D;y*=D;s*=D
 if(x<0||y<0||x+s>=row||y+s>=rows)return
 const l=x|0,r=(x+s)|0,t=y|0,k=(y+s)|0
 for(let j=t;j<=k;j++){
 let h=b*(Math.min(j+1,y+s)-Math.max(j,y))
 for(let i=l;i<=r;i++){
 let v=h*(Math.min(i+1,x+s)-Math.max(i,x)),offset=(j*row+i)*4
 buf[offset]+=v*col[0];buf[offset+1]+=v*col[1];buf[offset+2]+=v*col[2];buf[offset+3]=255
 }}
}
function wake(){if(!frame)frame=requestAnimationFrame(paint)}
function paint(now){
 frame=0
 if(!pause&&now-last<25){wake();return}
 let dt=Math.min(200,now-last);last=now
 if(!pause)clock+=dt*.001
 let t=clock
 scroll=pause?scrollY:scroll+(scrollY-scroll)*(1-Math.exp(-dt/98))
 px+=(tx-px)*.075;py+=(ty-py)*.075
 const f=i=>smooth((scroll-marks[i])/(marks[i+1]-marks[i])),a=f(0),b=f(1),d=f(2),e=f(3),g=f(4),k=f(5),v=b+e
 const p=Math.min(1,v),m=Math.max(0,v-1),burst=sin(v*PI)**2
 let cx=W*(mobile?.5:.675-.414*a+.435*b-.39*e+.19*k)
 let cy=H*(mobile?.30+.114*d-.13*e+.16*k:.502+.07*d-.08*e)+sin(t*1.12)*6
 let scale=(mobile?Math.min(W*.47,H*.223):Math.min(W*.317,H*.442))*(1-.17*d+.01*e-.096*g+.05*k)
 const roll=-.84+1.65*a-1.02*b+.43*e+.065*sin(t*.83)+px*.14
 const yaw=.17+.32*sin(t*.61)+px*.78+tau*a+4.25*b+2.21*d+6.1*e+1.21*k
 const tilt=.08+py*.35+.18*sin(t*.58)+.2*d
 const C=cos(roll),S=sin(roll),Y=cos(yaw),Z=sin(yaw),U=cos(tilt),V=sin(tilt)
 buf.fill(0)
 c.fillStyle='#d4e4ff'
 for(const [u,y,q,o] of stars){
 c.globalAlpha=.3+.26*sin(t+o)+q*.22
 let sz=.5+q**6*1.6
 plot((u*W+W+sin(o+t*.12)*17+px*16*q)%W,((y*H-scroll*(.028+q*.12)+H*5)%H),sz,c.globalAlpha,[212,228,255])
 }
 let size=Math.min(1.65,Math.max(.94,scale*.004)),scatter=.033+burst*.94,alpha=(mobile?.94:1)*(1-.51*d+.37*e-.48*g+.19*k)

 for(let n=0;n<N;n++){
 const i=n*16,h=cloud[i+15],jitter=scatter*(.36+h*h*1.66)+(h>.974?.139:0)
 let x=cloud[i]*(1-p)+cloud[i+4]*(p-m)+cloud[i+8]*m+cloud[i+12]*jitter
 let y=cloud[i+1]*(1-p)+cloud[i+5]*(p-m)+cloud[i+9]*m+cloud[i+13]*jitter
 let z=cloud[i+2]*(1-p)+cloud[i+6]*(p-m)+cloud[i+10]*m+cloud[i+14]*jitter
 const colour=cloud[i+3]*(1-p)+cloud[i+7]*(p-m)+cloud[i+11]*m
 const X=x*Y-z*Z,A=z*Y+x*Z,B=y*U-A*V,depth=y*V+A*U
 const zoom=scale/(1-depth*.146)
 let sx=cx+(X*C-B*S)*zoom,sy=cy+(X*S+B*C)*zoom
 if(!pause){
 const u=sx-hover,w=sy-hy,l=u*u+w*w
 if(l<5400){let fac=(1-l/5400)**2*1.16;sx+=u*fac;sy+=w*fac}
 }
 let light=.16+.84*clamp(.47+depth*.79+.17*cloud[i+13])
 let dot=size*(.5+h*.91)*(1+depth*.19)
 const strength=clamp((.32+.62*h)*alpha*light)
 const tone=hues[Math.round(clamp(.5+colour*.49+cloud[i+14]*.29)*60)]
 plot(sx,sy,dot,strength,tone)
 }
 c.putImageData(pixels,0,0)
 $('.strip').style.transform='translateX('+(-W*.55*(d+e))+'px)'
 if(!pause)wake()
}
document.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||pause)return
 hover=e.clientX;hy=e.clientY;tx=hover/W*2-1;ty=hy/H*2-1
 $('#cursor').style.cssText='opacity:1;transform:translate('+hover+'px,'+hy+'px)'
})
document.addEventListener('pointerleave',()=>{hover=-10000;tx=ty=0;$('#cursor').style.opacity=0})
addEventListener('resize',resize);addEventListener('scroll',wake,{passive:true});document.fonts.ready.then(resize);resize()

;document.querySelector("nexa-agenda").catalog={services, italian}
