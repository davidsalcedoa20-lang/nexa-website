import * as T from "three";
import {GLTFLoader} from "./lib/loaders/GLTFLoader.js";
import {HDRLoader} from "./lib/loaders/HDRLoader.js";
import {MeshoptDecoder} from "./lib/meshopt_decoder.module.js";
const lerp=T.MathUtils.lerp, V=(...args)=>new T.Vector3(...args);
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const std=(color,metalness=.2,roughness=.42)=>new T.MeshStandardMaterial({color,metalness,roughness});
const model=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const hdr=new HDRLoader().loadAsync("studio.hdr").then(t=>{t.mapping=T.EquirectangularReflectionMapping;return t});
function renderer(canvas){
 const r=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.04;return r
}
function materials(car,hinge){
 const paint=new T.MeshPhysicalMaterial({color:0x74757c,metalness:.96,roughness:.117,clearcoat:1,clearcoatRoughness:.054});
 // Narrow softboxes reflected in the lacquer layer, evaluated in studio coordinates.
 paint.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 ray=normalize((vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz);
 vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 vec3 hit=point+ray*(3.6-sign(ray.x)*point.x)/max(.001,abs(ray.x));
 float soft=clamp(fwidth(hit.y),.012,.2);
 float softbox=1.-smoothstep(.032,.066+soft,abs(hit.y-1.56));
 softbox*=1.-smoothstep(4.5,6.,abs(hit.z));
 float panel=(1.-smoothstep(.028,.05+soft,abs(hit.y-3.55)))*(1.-smoothstep(5.,7.,abs(hit.z)));
 vec3 roof=point+ray*(4.-point.y)/max(.001,ray.y);
 float rail=(1.-smoothstep(.032,.083+min(.18,fwidth(roof.x)),abs(abs(roof.x)-1.76)))*(1.-smoothstep(3.5,5.,abs(roof.z)));
 float dust=fract(sin(dot(floor(point*1380.),vec3(31.49,64.22,17.11)))*4632.63);
 outgoingLight*=.79+.048*dust;
 outgoingLight+=vec3(.96,.97,1.)*(.53*softbox+.32*panel+.58*rail);
 #include <opaque_fragment>`);
 };
 const black=std(0x111113,.5,.29),silver=std(0x85878d,.92,.24),leather=std(0x111112,.05,.46),rim=std(0x37373c,.91,.25),rubber=std(0x151518,.01,.59),carbon=std(0x212128,.52,.3),red=std(0xcf0710,.42,.26);
 const door=[];car.updateMatrixWorld(true);
 car.traverse(o=>{
 if(!o.isMesh)return;
 const n=o.name.replaceAll('M4xNME_',''),m=o.material.name.replace('M4xNME_','').split('.')[0];
 if(/doorpanel_FL|doorglass_FL|door_FL|mirror_L/.test(n))door.push(o);
 if(/splitter_F_csl/.test(n)){
 const g=o.geometry.clone(),a=g.getAttribute('position'),i=g.index.array,keep=[];
 for(let k=0;k<i.length;k+=3)if(V().fromBufferAttribute(a,i[k]).applyMatrix4(o.matrixWorld).y<1)keep.push(i[k],i[k+1],i[k+2]);
 g.setIndex(keep);o.geometry=g;
 }
 let mat=black;
 if(m==='Paint')mat=paint;
 else if(m==='Badge')mat=o.material;
 else if(m==='Paint2')mat=/panel|seat/.test(n)?red:carbon;
 else if(m==='GlassClear'){
 const lens=/lightglass/.test(n),screen=n.includes('dash_');
 mat=new T.MeshPhysicalMaterial({color:0x080a0e,roughness:.08,metalness:.12,transparent:true,opacity:screen?.06:lens?.18:.69,depthWrite:false,side:T.DoubleSide,envMapIntensity:lens?.6:1.1});
 }
 else if(m==='runningY')mat=light(0xf5fbff);
 else if(m==='Lights'||m==='highbeam'||m==='fog')mat=std(0x191921,.84,.21);
 else if(/wheels_/.test(n))mat=rim;
 else if(n.includes("Object_400"))mat=rubber;
 else if(m.includes("caliper"))mat=red;
 else if(m.includes('brake')&&!m.includes('amdb11')||/taillight_top|red|LS8/.test(m))mat=light(0xf9070e);
 else if(/silver|chrome|Lights|mirror/.test(m))mat=silver;
 else if(m.includes('amdb11'))mat=std(0x68686c,.74,.42);
 else if(m==='Leather'||m==="Colorable1")mat=leather;
 else if(m==='Carbon1')mat=carbon;
 else if(m==='stitch'||m==='Buttons2')mat=red;
 else if(m==="Buttons")mat=std(0x39393e,.3,.35);
 else if(m.includes("Grille"))mat=std(0x070708,.15,.65);
 o.material=mat;
 });
 door.forEach(o=>hinge.attach(o));
}
function cockpit(world){
 const canvas=document.createElement('canvas');canvas.width=2000;canvas.height=320;
 const g=canvas.getContext("2d");g.fillStyle='#030407';g.fillRect(0,0,2000,320);
 const txt=(str,x,y,size,col='#e2e5ec')=>{g.fillStyle=col;g.font='bold '+size+'px Arial';g.textAlign='center';g.fillText(str,x,y)};
 for(const cx of [410,900]){
 let dir=cx<500?-1:1;
 for(let j=0;j<=40;j++){
 let rad=(j/40-.5)*2.7, x=Math.cos(rad)*dir,y=Math.sin(rad);
 g.beginPath();g.strokeStyle=j<7?'#ff1325':j%5===0?'#eee':'#b6bfc7';g.lineWidth=j%5===0?3:1;
 g.moveTo(cx+x*137,161+y*137);let h=j%5===0?119:129;g.lineTo(cx+x*h,161+y*h);g.stroke();
 if(!(j%5))txt(''+(dir<0?(8-j/5)*40:8-j/5),cx+x*98,167+y*98,15);
 }
 g.beginPath();g.arc(cx,161,143,dir<0?Math.PI-1.35:-1.35,dir<0?Math.PI+1.35:1.35);g.strokeStyle='#ed1425';g.lineWidth=6;g.stroke();
 }
 txt('0',460,179,83);txt('km/h',460,207,18);txt('P',845,183,86);txt('SPORT',845,211,16,'#f32227');txt('M4   CSL',653,59,20);txt('23°C     •     10:35',653,267,17);
 g.save();g.translate(1530,129);g.transform(1,0,-.45,1,0,0);
 ['#48a4ff','#183ea1','#e41028'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(i*20,0,18,62)});txt("M",96,62,84);g.restore();
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const surface=new T.PlaneGeometry(.79,.117,36,1),a=surface.attributes.position;
 for(let i=0;i<a.count;i++){let x=a.getX(i);a.setZ(i,.21*x*x+.13*x-.18*a.getY(i))}
 const display=new T.Mesh(surface,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));display.position.set(.222,.902,.344);display.rotation.y=Math.PI;world.add(display);
 const strip=new T.Mesh(new T.BoxGeometry(.65,.002,.002),light(0xe9000a));strip.position.set(-.2,.815,.271);strip.rotation.y=.035;world.add(strip);
 const lamp=new T.PointLight(0xff1020,.065,.58);lamp.position.set(.12,.78,.19);world.add(lamp);
 const dome=new T.PointLight(0xf2f6ff,.27,1.7);dome.position.set(.23,1.19,-.18);world.add(dome);
}
function shadow(s,x,z,w,h,alpha){
 let c=document.createElement("canvas");c.width=c.height=256;const g=c.getContext('2d'),v=g.createRadialGradient(128,128,0,128,128,128);
 v.addColorStop(0,"#000");v.addColorStop(.54,"#000f");v.addColorStop(.8,"#0008");v.addColorStop(1,"#0000");g.fillStyle=v;g.fillRect(0,0,256,256);
 const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:alpha,depthWrite:false}));plane.rotation.x=-Math.PI/2;plane.position.set(x,.005,z);s.add(plane);
}
export async function start(canvas){
 const r=renderer(canvas),world=new T.Scene(),cam=new T.PerspectiveCamera(24,1,.012,60);
 const [{scene:car},env]=await Promise.all([model.loadAsync('csl.glb'),hdr]);
 world.environment=env;world.environmentIntensity=.71;
 const group=new T.Group(),hinge=new T.Group();hinge.position.set(.806,.75,.595);group.add(car,hinge);world.add(group);hinge.updateMatrixWorld(true);
 materials(car,hinge);cockpit(group);
 const key=new T.DirectionalLight(0xf3f6ff,.76);key.position.set(3,5,4);world.add(key);
 const rim=new T.DirectionalLight(0xd7e6ff,1.4);rim.position.set(-1,2,-4);world.add(rim);
 const shadows=new T.Group();world.add(shadows);shadow(shadows,0,-.14,3.25,6.65,.94);shadow(shadows,0,-.12,2.55,5.5,.9);
 for(const x of [-.74,.74])for(const z of [-1.414,1.282])shadow(shadows,x,z,.85,.9,1);
 const mirror=new T.WebGLRenderTarget(512,256);
 const reflScene=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const sheet=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{ref:{value:mirror.texture},fade:{value:.24}},vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D ref;uniform float fade;varying vec2 st;
 void main(){float n=fract(sin(dot(floor(st*vec2(480.,1200.)),vec2(12.9898,78.233)))*43758.54);vec2 uv=st+vec2(n-.5,n-.5)*.012;vec4 col=texture2D(ref,uv)*.38;for(int j=1;j<4;j++){vec2 o=vec2(.002,.006)*float(j);col+=.103*(texture2D(ref,uv+o)+texture2D(ref,uv-o));}gl_FragColor=vec4(col.rgb,fade*col.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 reflScene.add(new T.Mesh(new T.PlaneGeometry(2,2),sheet));
 let W,H;r.autoClear=false;
 return function draw(state){
 let {w,h,small,angle,rotation,opening,enter,cx,cy}=state;
 if(w!==W||h!==H){W=w;H=h;r.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.35),2.4,Math.sqrt(4350000/(w*h))));r.setSize(w,h,false);mirror.setSize(512,Math.round(512*h/w))}
 const aspect=w/h,theta=lerp(.60+(angle-105)*Math.PI/180,1.51,rotation);
 const oblique=Math.abs(Math.sin(theta)),side=T.MathUtils.smoothstep(oblique,.52,.99);
 const width=small?4.48+.74*side:Math.max(6.35+1.47*side,aspect*3.33),dist=7.15;
 const orbit=V(Math.sin(theta)*dist,1.03,-.16+Math.cos(theta)*dist);
 const outside=V(0,.64,-.16);
 const vec=(list)=>new T.CatmullRomCurve3(list).getPoint(enter);
 const pos=vec([orbit,V(4.7,1.24,-.96),V(2.08,1.12,-.58),V(1.14,1.055,-.34),V(.68,1.065,-.24),V(.36,1.047,-.246)]);
 const target=vec([outside,V(.12,.76,-.07),V(.29,.81,.05),V(.34,.86,.12),V(.3,.887,.23),V(small?.31:.232,.902,.352)]);
 let base=2*Math.atan(width/(2*dist*aspect))*180/Math.PI;
 cam.fov=lerp(base,small?85:65,T.MathUtils.smoothstep(enter,0,.81));
 cam.aspect=aspect;cam.position.copy(pos);cam.lookAt(target);cam.setViewOffset(w,h,(.5-cx)*w,(.5-cy)*h,w,h);cam.updateProjectionMatrix();
 hinge.rotation.y=-1.185*opening;
 if(enter<.36){
 group.scale.y=-1;shadows.visible=false;r.setRenderTarget(mirror);r.clear();r.render(world,cam);r.setRenderTarget(null);group.scale.y=1;shadows.visible=true;
 r.clear();sheet.uniforms.fade.value=.178*(1-enter/.36);r.render(reflScene,flat);r.clearDepth();
 }else r.clear();
 r.render(world,cam);
 }
}
export async function engine(canvas){
 const r=renderer(canvas),world=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.01,100);
 const [{scene:part},env]=await Promise.all([model.loadAsync("motor.glb"),hdr]);world.environment=env;
 const box=new T.Box3().setFromObject(part);const pivot=new T.Group();part.position.sub(box.getCenter(V()));pivot.add(part);world.add(pivot);pivot.scale.setScalar(1.9/box.getSize(V()).length());
 let spin=2.42,tilt=.38,zoom=1;r.toneMappingExposure=.79;const key=new T.DirectionalLight(0xffffff,2);key.position.set(2,4,3);world.add(key);
 function draw(){let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(w,h,false);cam.aspect=w/h;cam.position.z=2.49/Math.min(cam.aspect,1)/zoom;cam.updateProjectionMatrix();pivot.rotation.set(tilt,spin,0,'XYZ');r.render(world,cam)}
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){spin+=e.movementX*.013;tilt+=e.movementY*.012;draw()}};
 canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();spin+=(e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0);tilt+=e.key==='ArrowUp'?-.15:e.key==='ArrowDown'?.15:0;draw()}};
 if(canvas.isConnected){document.querySelector('#minus').onclick=()=>{zoom=Math.max(.75,zoom-.25);draw()};document.querySelector('#plus').onclick=()=>{zoom=Math.min(1.9,zoom+.25);draw()}}window.addEventListener('resize',draw);draw();
 return ()=>{window.removeEventListener('resize',draw);part.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(let t of Object.values(o.material))if(t?.isTexture)t.dispose();o.material.dispose()}});r.dispose()}
}
