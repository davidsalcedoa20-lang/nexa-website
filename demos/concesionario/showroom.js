import * as THREE from '../../js/vendor/three-r187/three.module.min.js';
import {GLTFLoader} from '../../js/vendor/three-r187/GLTFLoader.js';
import {RoomEnvironment} from '../../js/vendor/three-r187/RoomEnvironment.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
export async function createShowroom({onProgress=()=>{},onReady=()=>{},onError=()=>{}}={}) {
  const canvas=document.querySelector('#showroom');
  const lifecycle=new AbortController();
  const listen=(target,type,fn,options={})=>target.addEventListener(type,fn,{...options,signal:lifecycle.signal});
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x090c13,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(34,1,.08,180);
  const createEnvironment=()=>{const room=new RoomEnvironment();const pmrem=new THREE.PMREMGenerator(renderer);const target=pmrem.fromScene(room,.045);room.dispose();pmrem.dispose();return target;};
  let environment=createEnvironment();scene.environment=environment.texture;
  const group=new THREE.Group();scene.add(group);
  const floorMaterial=new THREE.MeshBasicMaterial({color:0x070a10});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(150,150),floorMaterial);floor.rotation.x=-Math.PI/2;floor.position.y=-.18;floor.visible=false;scene.add(floor);
  const platform=new THREE.Mesh(new THREE.CylinderGeometry(3.9,3.95,.16,100),new THREE.MeshBasicMaterial({color:0x111722}));platform.position.y=-.10;scene.add(platform);
  const accentMaterial=new THREE.MeshBasicMaterial({color:0x4169ff,transparent:true,opacity:.6});
  const rim=new THREE.Mesh(new THREE.TorusGeometry(3.94,.012,8,100),accentMaterial);rim.rotation.x=Math.PI/2;rim.position.y=-.02;scene.add(rim);
  const backdrop=new THREE.Group();backdrop.visible=false;scene.add(backdrop);
  const architectureMaterial=new THREE.MeshStandardMaterial({color:0x070b13,roughness:.9,metalness:.05,envMapIntensity:.12});
  const backWall=new THREE.Mesh(new THREE.BoxGeometry(36,12,.25),architectureMaterial);backWall.position.set(0,5,-11);backdrop.add(backWall);
  for(const x of [-9,-4,4,9]){const column=new THREE.Mesh(new THREE.BoxGeometry(.22,12,.4),new THREE.MeshStandardMaterial({color:0x252f40,metalness:.7,roughness:.3}));column.position.set(x,5,-10.7);backdrop.add(column);}
  const lightMaterial=new THREE.MeshBasicMaterial({color:0xe4ebff});
  for(const z of [-5,0,5]){const strip=new THREE.Mesh(new THREE.BoxGeometry(13,.035,.045),lightMaterial);strip.position.set(0,6,z);backdrop.add(strip);}
  const ceilingRing=new THREE.Mesh(new THREE.TorusGeometry(5.5,.024,8,100),lightMaterial);ceilingRing.rotation.x=Math.PI/2;ceilingRing.position.y=5.8;backdrop.add(ceilingRing);
  const key=new THREE.DirectionalLight(0xfff7ed,3.2);key.position.set(5,7,5);
  const fill=new THREE.DirectionalLight(0xcbdcff,1.2);fill.position.set(-5,3,3);
  const brandLight=new THREE.PointLight(0x4169ff,16,25,2);brandLight.position.set(-3,2,-4);scene.add(key,fill,brandLight);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=256;shadowCanvas.height=256;
  const ctx=shadowCanvas.getContext('2d');const gradient=ctx.createRadialGradient(128,128,10,128,128,128);gradient.addColorStop(0,'rgba(0,0,0,.75)');gradient.addColorStop(.55,'rgba(0,0,0,.35)');gradient.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);
  const shadowTexture=new THREE.CanvasTexture(shadowCanvas);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(6.5,3.6),new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.005;scene.add(shadow);
  let model,frame=0,ready=false,previous=0,lastRender=0,width=1,height=1,compact=false,chapterTops=[],detail='body',freeYaw=0,freePitch=0,zoom=1,auto=false,drag=null,renderCount=0;
  const cameraPosition=new THREE.Vector3(6.8,2.4,6.8),cameraTarget=new THREE.Vector3(0,.9,0);
  let currentX=.70,currentY=.56,currentRotation=0;
  const tint={value:new THREE.Color(0x2450d8)},tintAmount={value:0};
  const dispose=()=>{lifecycle.abort();cancelAnimationFrame(frame);const geometries=new Set(),materials=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){materials.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});for(const t of textures)t.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();environment?.dispose();renderer.dispose();};
  try {
    const gltf=await new GLTFLoader().loadAsync('./assets/coupe.glb',event=>{if(event.total)onProgress(Math.min(95,Math.round(event.loaded/event.total*95)));});
    model=gltf.scene;
    const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    const scale=5.8/Math.max(size.x,size.z);model.scale.setScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
    if(size.z>size.x){const aligned=new THREE.Group();aligned.add(model);aligned.rotation.y=Math.PI/2;group.add(aligned);}else group.add(model);
    model.traverse(o=>{if(!o.isMesh)return;const original=Array.isArray(o.material)?o.material:[o.material];const adjusted=original.map(m=>{m=m.clone();m.envMapIntensity=1.3;if(m.normalScale)m.normalScale.set(.10,.10);m.onBeforeCompile=shader=>{shader.uniforms.demoTint=tint;shader.uniforms.demoTintAmount=tintAmount;shader.fragmentShader='uniform vec3 demoTint;\nuniform float demoTintAmount;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float lightness=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
      float darkness=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
      float neutralMask=1.0-smoothstep(.18,.50,lightness-darkness);
      float paintMask=smoothstep(.025,.18,lightness)*neutralMask;
      float luminance=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(diffuseColor.rgb,demoTint*(.25+luminance*1.4),paintMask*demoTintAmount);
      `);};m.customProgramCacheKey=()=> 'nexa-car-paint-v1';return m;});o.material=Array.isArray(o.material)?adjusted:adjusted[0];});
    canvas.dataset.model='coupe';canvas.dataset.triangles=String(gltf.parser.json.accessors[gltf.parser.json.meshes[0].primitives[0].indices].count/3);
    ready=true;resize();await renderer.compileAsync(scene,camera);cancelAnimationFrame(frame);frame=0;render(performance.now());
    canvas.dataset.state='ready';document.body.classList.add('model-ready');onProgress(100);onReady();
  } catch(error){dispose();canvas.dataset.state='error';throw error;}
  function resize(){width=innerWidth;height=innerHeight;compact=width<801;renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.35:1.6));renderer.setSize(width,height,false);camera.aspect=width/height;camera.fov=compact?51:34;chapterTops=[...document.querySelectorAll('section[data-chapter]')].map(el=>el.getBoundingClientRect().top+scrollY);schedule();}
  function poseFor(index){
    if(index===0)return {position:[-6.8,2.65,7.3],target:[0,.85,0],x:compact?.50:.71,y:compact?.66:.53,rotation:-.1};
    if(index===1){if(detail==='wheel')return {position:[-4.6,1.1,4.4],target:[-1.5,.5,1.0],x:compact?.50:.29,y:compact?.64:.55,rotation:0};return {position:detail==='full'?[-2,2.0,9]:[-4.4,1.7,6.7],target:[0,.85,0],x:compact?.50:.29,y:compact?.64:.53,rotation:-.18};}
    if(index===2)return {position:[-5.9*zoom,2.35*zoom,7.0*zoom],target:[0,.8,0],x:compact?.50:.70,y:compact?.65:.51,rotation:freeYaw};
    return {position:[7.4,2.35,6.7],target:[0,.8,0],x:compact?.50:.30,y:compact?.52:.65,rotation:.10};
  }
  function render(now){
    frame=0;if(!ready||document.hidden||renderer.getContext().isContextLost())return;
    if(now-lastRender<(compact?1000/32:1000/55)){schedule();return;}lastRender=now;
    const dt=Math.min(.08,previous?(now-previous)/1000:.016);previous=now;
    let section=0;for(let i=1;i<chapterTops.length;i++)if(scrollY>=chapterTops[i])section=i;
    const next=Math.min(section+1,3),distance=(chapterTops[next]-chapterTops[section])||1;
    const progress=section===3?0:smooth((scrollY-chapterTops[section])/distance);
    const a=poseFor(section),b=poseFor(next);const mix=(a,b)=>THREE.MathUtils.lerp(a,b,progress);
    const easing=motion.matches?1:1-Math.exp(-dt*6.5);
    const desiredPosition=new THREE.Vector3(...a.position).lerp(new THREE.Vector3(...b.position),progress);
    const desiredTarget=new THREE.Vector3(...a.target).lerp(new THREE.Vector3(...b.target),progress);
    if(compact)desiredPosition.sub(desiredTarget).multiplyScalar(1.5).add(desiredTarget);
    cameraPosition.lerp(desiredPosition,easing);cameraTarget.lerp(desiredTarget,easing);
    currentX=THREE.MathUtils.lerp(currentX,mix(a.x,b.x),easing);currentY=THREE.MathUtils.lerp(currentY,mix(a.y,b.y),easing);
    if(auto&&!motion.matches&&section===2)freeYaw+=dt*.2;
    currentRotation=THREE.MathUtils.lerp(currentRotation,mix(a.rotation,b.rotation),easing);group.rotation.y=currentRotation;group.rotation.x=section===2?freePitch:0;
    camera.position.copy(cameraPosition);camera.lookAt(cameraTarget);camera.setViewOffset(width,height,(.5-currentX)*width,(.5-currentY)*height,width,height);camera.updateProjectionMatrix();
    const contactScroll=scrollY-chapterTops[3];canvas.style.opacity=String(compact?1-smooth((contactScroll-190)/370):1);
    renderer.render(scene,camera);renderCount++;
    canvas.dataset.chapter=String(section);canvas.dataset.frame=String(renderCount);
    if(!motion.matches)schedule();
  }
  function schedule(){if(!frame&&!document.hidden&&!renderer.getContext().isContextLost())frame=requestAnimationFrame(render);}
  listen(window,'resize',resize);listen(window,'scroll',schedule,{passive:true});listen(document,'visibilitychange',()=>{previous=0;schedule();});listen(motion,'change',schedule);
  listen(document,'demo:config',event=>{accentMaterial.color.set(event.detail.primary);brandLight.color.set(event.detail.primary);floorMaterial.color.set(event.detail.background);schedule();});
  document.querySelectorAll('[data-detail]').forEach(button=>listen(button,'click',()=>{detail=button.dataset.detail;document.querySelectorAll('[data-detail]').forEach(b=>{const selected=b===button;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});document.querySelector('#detail-caption').textContent={body:'Líneas, proporciones y carácter desde otra perspectiva.',wheel:'Un acercamiento a los rines y sus acabados.',full:'El diseño completo. Cada ángulo cuenta una historia.'}[detail];schedule();}));
  document.querySelectorAll('[data-finish]').forEach(button=>listen(button,'click',()=>{const choice=button.dataset.finish;tintAmount.value=choice==='original'?0:1;tint.value.set(choice==='graphite'?0x283341:0x2456de);document.querySelectorAll('[data-finish]').forEach(b=>{const selected=b===button;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});canvas.dataset.finish=choice;schedule();}));
  const pad=document.querySelector('#orbit-pad');
  listen(pad,'pointerdown',event=>{if(event.target.closest('button'))return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,yaw:freeYaw};pad.setPointerCapture(event.pointerId);pad.classList.add('dragging');});
  listen(pad,'pointermove',event=>{if(!drag||event.pointerId!==drag.id)return;freeYaw=drag.yaw+(event.clientX-drag.x)*.008;freePitch=clamp((event.clientY-drag.y)*.0015,-.09,.09);schedule();});
  const release=()=>{drag=null;pad.classList.remove('dragging');};listen(pad,'pointerup',release);listen(pad,'pointercancel',release);listen(pad,'lostpointercapture',release);
  document.querySelectorAll('[data-view]').forEach(button=>listen(button,'click',()=>{switch(button.dataset.view){case'left':freeYaw-=Math.PI/6;break;case'right':freeYaw+=Math.PI/6;break;case'closer':zoom=clamp(zoom-.12,.72,1.3);break;case'farther':zoom=clamp(zoom+.12,.72,1.3);break;default:freeYaw=freePitch=0;zoom=1;auto=false;document.querySelector('#auto-rotate').setAttribute('aria-pressed','false');}schedule();}));
  listen(document.querySelector('#auto-rotate'),'click',event=>{auto=!auto;event.currentTarget.setAttribute('aria-pressed',String(auto));schedule();});
  listen(canvas,'webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);frame=0;environment?.dispose();environment=null;scene.environment=null;document.body.classList.remove('model-ready');canvas.dataset.state='recovering';});
  listen(canvas,'webglcontextrestored',()=>{try{environment=createEnvironment();scene.environment=environment.texture;document.body.classList.add('model-ready');canvas.dataset.state='ready';previous=0;resize();}catch(error){onError(error);}});
  document.fonts?.ready.then(resize);return {dispose,resize,capture:()=>{const hidden=scene.children.filter(o=>o!==group&&!o.isLight).map(o=>[o,o.visible]);hidden.forEach(([o])=>o.visible=false);renderer.setPixelRatio(1);renderer.setSize(1100,700,false);camera.aspect=1100/700;camera.fov=34;camera.clearViewOffset();camera.position.set(-7.4,2.6,7.7);camera.lookAt(0,.85,0);camera.updateProjectionMatrix();renderer.render(scene,camera);const image=canvas.toDataURL('image/png');hidden.forEach(([o,visible])=>o.visible=visible);resize();return image;}};
}
