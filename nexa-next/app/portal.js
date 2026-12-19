import {useEffect, useRef} from 'react';
import {startTour} from './tour';
import {projects} from './content';

// The preview uses a bounded selection. The full catalog is browsed in the dialog.
const tau=2*Math.PI;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=(n,count)=>(n%count+count)%count;
const sample = projects.slice(0, 16);

function surface(T, point) {
  const xyz=[], uv=[], indices=[];
  const columns=48, rows=4;
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<=columns;i++) {
      const u=i/columns, v=j/rows;
      xyz.push(...point(u,v));
      uv.push(u,v);
      if(i && j) {
        const d=j*(columns+1)+i, a=d-columns-2;
        indices.push(a,a+1,d,a,d,d-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  return geo;
}

function createScene(T, canvas, context, images) {
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(31.1,1,10,3000);
  camera.position.z=1800;
  const group=new T.Group();
  const ray=new T.Raycaster();
  let selected=null;
  scene.add(group);
  const textures=new Map();
  function texture(image) {
    const map=new T.Texture(image);
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    map.needsUpdate=true;
    textures.set(projects[image.dataset.project],map);
    return map;
  }
  const maps=images.map(texture);
  const pending=new Set();
  const failed=new Set();
  let disposed=false;
  function request(project) {
    if(textures.has(project)||pending.has(project)||failed.has(project)) return;
    pending.add(project);
    const image=new Image();
    image.dataset.project=projects.indexOf(project);
    image.src='/catalogo/'+project.image+'.webp';
    image.decode().then(()=>{if(!disposed) texture(image)})
      .catch(()=>failed.add(project)).finally(()=>pending.delete(project));
  }
  function panel(parent,geo,index,light,aspect,focus=false) {
    const map=maps[index%maps.length];
    const img=map.image;
    const crop=Math.min(1,img.width/img.height/aspect);
    const material=new T.ShaderMaterial({
      transparent:true, side:T.DoubleSide,
      uniforms:{photo:{value:map}, crop:{value:crop}, brightness:{value:light}, focus:{value:focus?1:0}},
      vertexShader:`
        varying vec2 st;
        varying float sideX;
        void main(){
          st=uv;
          vec4 p=modelViewMatrix*vec4(position,1.);
          sideX=p.x;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform sampler2D photo;
        uniform float crop, brightness, focus;
        varying vec2 st;
        varying float sideX;
        void main(){
          vec2 q=abs(st-.5)*vec2(1.85,1.)-vec2(.903,.478);
          float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.022;
          if(d>0.) discard;
          vec3 img=texture2D(photo,vec2(st.x,1.-(1.-st.y)*crop)).rgb;
          vec3 rim=mix(vec3(.17,.55,1.),vec3(1.,.15,.78),smoothstep(-280.,280.,sideX));
          float edge=1.-smoothstep(.0,.018,-d);
          float haze=exp(d*16.);
          float line=pow(abs(st.y-.5)*2.,12.);
          vec3 c=img*brightness*(.82+.18*sin(3.14159*st.x)) + rim*(.23+.24*focus)*haze;
          c+=rim*(.12+.18*focus)*line;
          c=mix(c,rim+.31,edge*(.48+line*.38+focus*.3));
          gl_FragColor=vec4(c,1.);
        }`
    });
    const mesh=new T.Mesh(geo,material);
    mesh.userData={index:Number(map.image.dataset.project),light,map,crop};
    parent.add(mesh);
    return mesh;
  }
  // The three flat rings unfold into the walls of one cylinder. Each vertex
  // keeps its UV and moves from the front of the portal to the inner wall.
  const mainCount=Math.min(8,Math.max(7,maps.length));
  const mainHeight=350*(tau/mainCount)*.946/1.6;
  const rowSpacing=mainHeight/2+64+14;
  function ribbon(count,radius,height,depth,phase,light,offset,level) {
    const band=new T.Group();
    group.add(band);
    const span=tau/count;
    const wallHeight=level?128:mainHeight;
    for(let i=0;i<count;i++) {
      const theta=phase-i*span;
      const up=Math.sin(theta)<-.01?-1:1;
      const geo=surface(T,(u,v)=>{
        const a=theta-(u-.5)*span*.938*up;
        const r=radius+(v-.5)*height*up;
        return [r*Math.cos(a),r*Math.sin(a),depth+22*Math.cos(2.6*(u-.5))+(v-.5)*up*20+14*Math.sin(i*5.)];
      });
      const mesh=panel(band,geo,wrap((i>=count/2?i-count:i)+offset,maps.length),light,span*radius/height);
      const base=geo.attributes.position.array.slice();
      const wall=new Float32Array(base.length);
      const uv=geo.attributes.uv;
      for(let j=0;j<uv.count;j++){
        const a=theta-(uv.getX(j)-.5)*span*.946*up;
        wall.set([350*Math.cos(a),350*Math.sin(a),level*rowSpacing+wallHeight*(uv.getY(j)-.5)*up],j*3);
      }
      Object.assign(mesh.userData,{base,wall,up,flipped:false});
      mesh.frustumCulled=false;
    }
    return {band,span,phase,level};
  }
  // Stagger the upper and lower rows so different designs flank the center.
  const stagger=count=>Math.min(3,Math.floor((count-2)/2));
  const rear=ribbon(10,474,54,-118,1.5,.63,stagger(maps.length),1);
  const main=ribbon(mainCount,342,135,-12,1.72+tau/mainCount,.94,0,0);
  const inner=ribbon(10,239,43,-64,1.14,.68,-stagger(maps.length),-1);
  const rings=[rear,main,inner];
  const cover=panel(group,surface(T,(u,v)=>{
    const a=(u-.5)*1.18;
    return [346*Math.sin(a), (v-.5)*193+35*(1-Math.cos(a))*5, 204*(1-Math.cos(a))];
  }),0,1.08,2.02,true);
  cover.position.set(-223,-234,110);
  cover.rotation.z=-.39;
  cover.rotation.y=-.12;

  // A shallow field of luminous grains marks the floor beneath the screens.
  const dustGeo=new T.BufferGeometry();
  const points=[];
  for(let i=0;i<11000;i++){
    const a=Math.random()*tau,r=450*Math.random()**.8;
    const wave=9*Math.sin(r*.08+Math.sin(4*a)*3)+7*Math.cos(8*a+r*.07);
    points.push(Math.cos(a)*r,Math.sin(a)*r,-253+wave+Math.random()**5*35);
  }
  dustGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const dust=new T.Points(dustGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{amount:{value:0},time:{value:0}},
    vertexShader:`
      uniform float amount,time;
      varying vec4 tone;
      void main(){
        vec3 p=position;
        p.z+=sin(p.x*.04+time)*6.;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float side=smoothstep(-180.,180.,eye.x);
        vec3 color=mix(vec3(.09,.47,1.),vec3(.93,.12,.68),side);
        float pulse=.6+.4*sin(p.x*39.+time);
        tone=vec4(color,amount*(.23+.7*pulse));
        gl_PointSize=1.+pulse*1.6;
      }`,
    fragmentShader:`
      varying vec4 tone;
      void main(){gl_FragColor=tone*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5)));}`
  }));
  group.add(dust);
  let lastFold=0;
  function fold(value) {
    if(value===lastFold) return;
    lastFold=value;
    for(const {band} of rings) for(const mesh of band.children){
      const {base,wall}=mesh.userData;
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<base.length;i++) pos.array[i]=mix(base[i],wall[i],value);
      pos.needsUpdate=true;
      mesh.geometry.boundingSphere=null;
    }
  }
  // The lower thumbnails face the reader outside the portal. Turn their
  // textures upright once the camera looks past them, keeping the mesh intact.
  function orient(mesh,inside) {
    const data=mesh.userData;
    if(data.up>0 || data.flipped===inside) return;
    const uv=mesh.geometry.attributes.uv;
    for(let i=0;i<uv.array.length;i++) uv.array[i]=1-uv.array[i];
    uv.needsUpdate=true;
    data.flipped=inside;
  }
  function pick(x,y) {
    ray.setFromCamera({x,y:-y},camera);
    const hit=ray.intersectObjects(group.children,true).find(h=>h.object.isMesh && h.object.visible)?.object;
    if(selected) selected.material.uniforms.brightness.value=selected.userData.light;
    selected=hit;
    if(hit) hit.material.uniforms.brightness.value=1.25;
    return hit?.userData.index ?? null;
  }
  function reset(){
    camera.clearViewOffset();
    camera.aspect=1;camera.fov=31.1;camera.position.z=1800;
    camera.rotation.x=0; camera.updateProjectionMatrix();
    group.rotation.z=0;
    dust.visible=false;
    cover.visible=true;
    cover.scale.setScalar(1);
    fold(0);
    selected=null;
    for(const {band} of rings) for(const mesh of band.children){
      orient(mesh,false);
      const {map,light,crop}=mesh.userData;
      const u=mesh.material.uniforms;
      mesh.visible=true;
      mesh.userData.index=Number(map.image.dataset.project);
      u.photo.value=map;u.brightness.value=light;u.crop.value=crop;u.focus.value=0;
    }
    for(const [key,map] of textures) if(!maps.includes(map)){map.dispose();textures.delete(key)}
  }
  reset();
  return {
    pick,reset,
    resize(w,h=w){renderer.setSize(w,h,false)},
    render(t,x,y,lift){
      group.rotation.x=.035+y*.12;
      group.rotation.y=.035+x*.13;
      rear.band.rotation.z=t*.055;
      main.band.rotation.z=.105*Math.sin(t*.32)+x*.045;
      inner.band.rotation.z=-t*.075;
      cover.position.z=110+Math.sin(t*1.1)*10+lift*42;
      renderer.render(scene,camera);
    },
    begin(){
      selected=null;
      for(const ring of rings) ring.from=ring.band.rotation.z%tau;
      return {x:group.rotation.x,y:group.rotation.y};
    },
    fly({width,height,rect,origin,progress,turn,tilt,items,seconds}){
      const ratio=width/height;
      const center=ease(progress/.53);
      const unfold=ease((progress-.21)/.46);
      const flight=ease((progress-.07)/.72);
      const inside=ease((progress-.48)/.52);
      const view=Math.max(.56,Math.min(1.24,.99/ratio))*8/mainCount;
      const tan=mix(.2783*height/rect.width,view,ease((progress-.18)/.69));
      camera.fov=Math.atan(tan)*360/Math.PI;
      camera.setViewOffset(width,height,(width/2-rect.left-rect.width/2)*(1-center),
        (height/2-rect.top-rect.height/2)*(1-center)+inside*(width<760?height*.012:0),width,height);
      camera.position.z=1800*(1-flight);
      camera.rotation.x=(Math.PI/2+tilt)*inside;
      group.rotation.x=origin.x*(1-center);
      group.rotation.y=origin.y*(1-center);
      fold(unfold);
      cover.scale.setScalar(1-ease(progress/.35));
      cover.visible=progress<.35;
      dust.visible=progress>.14;
      dust.material.uniforms.amount.value=unfold;
      dust.material.uniforms.time.value=seconds;
      const used=new Set(maps);
      for(const {band,phase,level,span,from} of rings){
        const slots=band.children.length;
        const cursor=turn*main.span/span+level*.38;
        const end=Math.PI/2-phase+cursor*span;
        const start=end+Math.atan2(Math.sin(from-end),Math.cos(from-end));
        band.rotation.z=mix(start,end,ease(progress))+.86*Math.sin(progress*Math.PI);
        band.children.forEach((mesh,i)=>{
          // Recycle only on the far side of the cylinder so the visitor
          // can keep turning through catalogs larger than the physical ring.
          const slot=i+Math.round((cursor-i)/slots)*slots;
          const dist=Math.abs(slot-cursor);
          const index=wrap(slot+level*stagger(items.length),items.length);
          const item=items[index];
          const u=mesh.material.uniforms;
          const {light,map,crop}=mesh.userData;
          orient(mesh,progress>.71);
          if(progress<.57){
            mesh.visible=true;u.photo.value=map;u.brightness.value=light;u.crop.value=crop;
            return;
          }
          mesh.visible=items.length>=5 || (!level && slot>=Math.round(turn)-Math.floor((items.length-1)/2) && slot<=Math.round(turn)+Math.floor(items.length/2));
          if(!mesh.visible) return;
          request(item);
          const photo=textures.get(item);
          if(!photo){mesh.visible=false;return}
          used.add(photo);
          mesh.userData.index=index;
          u.photo.value=photo;
          const aspect=level?1.62:1.6;
          u.crop.value=Math.min(1,photo.image.width/photo.image.height/aspect);
          const focus=level?0:1-ease(dist);
          u.focus.value=focus;
          u.brightness.value=mesh===selected?1.15:level ? .77 : .84+focus*.24;
        });
      }
      if(textures.size>maps.length+32) for(const [key,map] of textures){
        if(!used.has(map)){map.dispose();textures.delete(key)}
      }
      renderer.render(scene,camera);
    },
    dispose(){
      disposed=true;
      scene.traverse(obj=>{if(obj.isMesh||obj.isPoints){obj.geometry.dispose();obj.material.dispose()}});
      textures.forEach(map=>map.dispose());
      renderer.dispose();
    }
  };
}

export default function Portal({setEngine,launch}) {
  const canvas=useRef(null);
  const pick=useRef(null);
  useEffect(()=>{
    const target=canvas.current;
    const el=document.createElement('canvas');
    el.setAttribute('aria-hidden','true');
    target.appendChild(el);
    let tour=null;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let stopped=false,started=false,visible=false,render,frame;
    let x=0,y=0,dx=0,dy=0,lift=0,hover=0,last=0,t=0;
    function draw(ms) {
      if(!visible || !render || stopped || tour) return;
      if(!motion.matches) frame=requestAnimationFrame(draw);
      if(ms-last<32 && !motion.matches) return;
      if(!hover) t+=Math.min((ms-last)/1000,.06);
      last=ms;
      x+=(dx-x)*.12; y+=(dy-y)*.12; lift+=(hover-lift)*.12;
      render.render(motion.matches?0:t,x,y,lift);
    }
    function restart() {
      cancelAnimationFrame(frame);
      if(visible && render) frame=requestAnimationFrame(draw);
    }
    function resize(){
      if(tour) return;
      render?.resize(Math.min(1536,Math.round(target.clientWidth*Math.min(2,Math.max(1.5,devicePixelRatio)))));
      restart();
    }
    function point(e) {
      if(e.pointerType==='touch' || motion.matches) return;
      const r=target.getBoundingClientRect();
      dx=2*(e.clientX-r.left)/r.width-1;
      dy=2*(e.clientY-r.top)/r.height-1;
      hover=1;
      render?.pick(dx,dy);
    }
    function reset(){dx=dy=hover=0;if(!tour) render?.pick(0,0)}
    async function load() {
      started=true;
      const [T, ...images]=await Promise.all([import('three'),...sample.map(async (p,i)=>{
        const image=new Image();
        image.dataset.project=i;
        image.src='/catalogo/'+p.image+'.webp';
        try {await image.decode();return image} catch {return null}
      })]);
      if(stopped) return;
      if(!images.some(Boolean)){setEngine(false);return}
      const gl=el.getContext('webgl2',{alpha:true,antialias:true});
      if(!gl){setEngine(false);return}
      render=createScene(T,el,gl,images.filter(Boolean));
      pick.current=render.pick;
      setEngine({enter(options){
        cancelAnimationFrame(frame);
        tour=startTour({...options,el,target,render,motion});
        return {
          ...tour,
          dispose(){
            tour.dispose();
            tour=null;
            target.appendChild(el);
            render.reset();
            resize();
            render.render(motion.matches?0:t,x,y,lift);
          }
        };
      }});
      target.classList.add('ready');
      resize();
    }
    const visibility=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible && !started) load().catch(()=>{if(!stopped) setEngine(false)});
      restart();
    },{rootMargin:'320px'});
    const size=new ResizeObserver(resize);
    visibility.observe(target);
    size.observe(target);
    target.addEventListener('pointermove',point);
    target.addEventListener('pointerleave',reset);
    motion.addEventListener('change',restart);
    return ()=>{
      stopped=true;
      cancelAnimationFrame(frame);
      visibility.disconnect();size.disconnect();
      target.removeEventListener('pointermove',point);
      target.removeEventListener('pointerleave',reset);
      motion.removeEventListener('change',restart);
      pick.current=null;
      tour?.dispose();
      render?.dispose();
      el.remove();
    };
  },[]);
  function open(event) {
    const r=event.currentTarget.getBoundingClientRect();
    const hit=event.detail && pick.current
      ? pick.current(2*(event.clientX-r.left)/r.width-1,2*(event.clientY-r.top)/r.height-1)
      : Number(event.target.dataset.project || 0);
    launch(hit??0);
  }
  return <button ref={canvas} className="portal" onClick={open} aria-label="Abrir portafolio 3D" aria-haspopup="dialog">
    <span className="dock" aria-hidden="true"/>
    <span className="portal-fallback" aria-hidden="true">{sample.slice(0,8).map((p,i)=>
      <img key={p.image} data-project={i} loading="lazy" alt="" src={'/catalogo/'+p.image+'.webp'} style={{'--turn':(360*i/Math.min(8,sample.length))+'deg'}}/>
    )}</span>
  </button>;
}
