import { useEffect, useRef } from 'react';
import { createMotion } from './journey';
import { shapes } from './shapes';
import { reels, projectorUnit } from './projector-shape';

const axes = reels.map(([x,y])=>[(x-125)*projectorUnit,(145-y)*projectorUnit]);

const vertexShader = `
  attribute vec3 drone, cameraShape, playShape, editShape, codeShape, graphShape, markShape, projectorShape;
  uniform vec2 reelA, reelB;
  uniform float progress, time, scale, drive;
  uniform vec2 pointer;
  varying vec3 tint;
  varying float opacity;

  float hash(float n) { return fract(sin(n)*43758.5453); }
  mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }

  vec3 destination(float n) {
    if(n < .5) return position;
    if(n < 1.5) return codeShape;
    if(n < 2.5) return graphShape;
    if(n < 3.5) return drone;
    if(n < 4.5) return cameraShape;
    if(n < 5.5) return playShape;
    if(n < 6.5) return editShape;
    if(n < 7.5) {
      vec3 p = projectorShape;
      float wheel = floor(p.z);
      if (wheel > .5) {
        vec2 axis = wheel < 1.5 ? reelA : reelB;
        vec2 aspect = vec2(.91,1.);
        p.xy = axis + aspect*(turn(-time*(wheel < 1.5 ? .26 : .34))*((p.xy-axis)/aspect));
      }
      p.z = fract(p.z) - .5;
      return p;
    }
    return markShape;
  }

  void main() {
    float id = float(gl_VertexID);
    float seed = hash(id + .2);
    float phase = seed*6.28318;
    float t = time*.35;
    float index = floor(progress);
    vec3 a = destination(index);
    vec3 b = destination(index + 1.);
    vec3 incoming = .37*(b-destination(index-1.));
    vec3 outgoing = .37*(destination(index+2.)-a);
    // Shared tangents carry each grain through adjacent shapes. Alternating
    // the wave preserves its slope on both sides of every integer boundary.
    float delay = .105*position.y + .065*position.z + .07*sin(phase);
    float f = fract(progress) + delay*sin(progress*3.14159265);
    float k = f*(1.-f);
    float bend = 16.*k*k;
    vec3 path = b-a;
    vec3 p = a + path*(f*f*(3.-2.*f)) + k*mix(incoming,-outgoing,f);
    vec3 tangent = 6.*k*path + (1.-2.*f)*mix(incoming,-outgoing,f) - k*(incoming+outgoing);
    // Leading and trailing groups move along the path, not just radially
    // outwards. The tangent is continuous even when direction reverses.
    p -= tangent*drive*(.18*seed*seed-.045);
    p.xy += vec2(-path.y,path.x)*(.19*bend);
    p.xy = turn(.17*bend*position.z)*p.xy;
    p.z += .21*bend*position.z;
    float focus = 1.-smoothstep(.01,.62,abs(progress-7.));
    vec3 locked = p;
    float body = smoothstep(0.,1.,progress);
    float ripple = sin(6.*p.y + 4.*p.z + t*2.)*cos(3.*p.x-t);
    p *= 1. + mix(.057,.018,body)*ripple;
    // Loose grains orbit the denser core. Their phase and color follow
    // the same particle for the entire page.
    float loose = pow(hash(id*1.97+.13),9.);
    float radius = .016 + loose*(.115+.055*body) + .032*bend;
    // A low-frequency current gives nearby points a common direction while
    // the lighter outer grains continue to swirl after a scroll impulse.
    vec3 current = vec3(sin(3.4*p.y+t*2.2+position.z),
                        cos(3.1*p.x-t*1.9+position.y),
                        sin(2.6*(p.x+p.y)+t*2.4));
    p += current*(.017+.042*bend+drive*(.07+.065*loose));
    p.xy = turn(drive*(.09*position.y+.11*loose))*p.xy;
    vec3 flow = vec3(sin(phase+t*2.4),cos(phase*3.+t*2.),sin(phase*4.-t*2.8));
    p += flow*(radius+abs(drive)*(.018+.072*loose));
    p.xz = turn(sin(.88*t)*mix(.68,.17,body)+.19*bend)*p.xz;
    p.yz = turn(.065*sin(t*1.35))*p.yz;
    p.xy = turn(.042*cos(t*.85))*p.xy;
    p.y += .025*sin(t*1.6);
    vec2 d = p.xy-pointer;
    p.xy += d*exp(-dot(d,d)*12.)*.70;
    // Keep enough fine motion to see individual grains without moving the lens.
    p = mix(p,locked+flow*(.002+.065*loose),focus);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
    float size = .40 + 1.35*pow(seed,3.) + .11*sin(t*4.+phase);
    float inCatalog = 1.-smoothstep(0.,.85,abs(progress-1.));
    gl_PointSize = max(1.4,scale*size*(1.+p.z*.24)*(1.+.27*inCatalog));
    gl_PointSize = mix(gl_PointSize,max(1.85,scale*(1.+1.25*seed+.35*p.z)),focus);
    float white = smoothstep(.26,.97,hash(id*3.85));
    float brand = smoothstep(7.,8.,progress);
    float side = mix(position.x + position.y*.27,p.x*2.,brand);
    vec3 base = mix(vec3(.12,.49,1.), vec3(1.,.16,.61), smoothstep(-.65,.82,side));
    tint = mix(base,vec3(.96,.96,1.),white*(.93-brand*.53));
    opacity = (.7+.22*p.z+.11*sin(t*6.+phase))*(1.-.24*loose);
    vec3 film = mix(vec3(.018,.47,1.),vec3(.52,.23,1.),smoothstep(-.65,.12,p.x));
    film = mix(film,vec3(1.,.09,.74),smoothstep(.02,.87,p.x));
    tint = mix(tint,mix(film,vec3(1.),white*white*.49),focus);
    opacity = mix(opacity,(p.z+.5)*(1.31+.26*sin(t*6.+phase))*(1.-.55*loose),focus);
  }`;

const fragmentShader = `
  varying vec3 tint;
  varying float opacity;
  void main() {
    float r = length(gl_PointCoord - .5) * 2.;
    float alpha = 1.-smoothstep(.08,.56,r) + .3*(1.-smoothstep(.0,1.,r));
    gl_FragColor = vec4(tint, alpha*opacity);
  }`;

function webGL(canvas, context, THREE, data) {
  const renderer = new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.30,1.30,1.30,-1.30,.1,10);
  camera.position.z=4;
  const geo = new THREE.BufferGeometry();
  ['position','drone','cameraShape','playShape','editShape','codeShape','graphShape','markShape','projectorShape'].forEach((attr,i)=>{
    geo.setAttribute(attr,new THREE.BufferAttribute(data[i],3));
  });
  const uniforms = { reelA:{value:axes[0]}, reelB:{value:axes[1]}, progress:{value:0}, drive:{value:0}, time:{value:0}, scale:{value:1}, pointer:{value:new THREE.Vector2(5,5)} };
  const mat = new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  scene.add(new THREE.Points(geo,mat));
  return {
    resize(w) {renderer.setSize(w,w,false);uniforms.scale.value = w/130;},
    draw(progress,time,x,y,drive) {
      uniforms.drive.value=drive;
      uniforms.progress.value=progress;
      uniforms.time.value=time;
      uniforms.pointer.value.set(x,y);
      renderer.render(scene,camera);
    },
    destroy() {geo.dispose();mat.dispose();renderer.dispose();}
  };
}

// Canvas keeps the same silhouettes when hardware acceleration is unavailable.
function flat(canvas, data) {
  const ctx = canvas.getContext('2d');
  const [sphere,drone,camera,play,edit,code,graph,mark,projector]=data;
  const reelPoints=projector.slice(), wheelIndices=[[],[]];
  const delays=new Float32Array(sphere.length/3);
  for(let i=0;i<sphere.length;i+=3) {
    const wheel=Math.floor(projector[i+2]);
    if(wheel) wheelIndices[wheel-1].push(i);
    reelPoints[i+2]=projector[i+2]-wheel-.5;
    delays[i/3]=.105*sphere[i+1]+.065*sphere[i+2]+.07*Math.sin(i);
  }
  const timeline=[sphere,code,graph,drone,camera,play,edit,reelPoints,mark];
  const last=timeline.length-1;
  return {
    resize(w) {canvas.width=canvas.height=w;},
    draw(progress,time,px,py,drive) {
      const w=canvas.width, unit=w/2.6;
      ctx.clearRect(0,0,w,w);
      const from=Math.floor(progress);
      const a=timeline[from], b=timeline[Math.min(last,from+1)];
      const before=timeline[Math.max(0,from-1)], after=timeline[Math.min(last,from+2)];
      const focus=Math.max(0,1-Math.abs(progress-7)*2);
      const rot=(1-focus)*(.17+.51*Math.max(0,1-progress))*Math.sin(time*.32);
      const cos=Math.cos(rot),sin=Math.sin(rot);
      const wave=Math.sin(progress*Math.PI), u=progress-from;
      if(from>=5) axes.forEach(([cx,cy],wheel)=>{
        const angle=-time*(wheel===0?.26:.34);
        const c=Math.cos(angle),s=Math.sin(angle);
        for(const i of wheelIndices[wheel]) {
          const x=projector[i]-cx,y=projector[i+1]-cy;
          reelPoints[i]=cx+x*c-.91*y*s;
          reelPoints[i+1]=cy+y*c+x*s/.91;
        }
      });
      for(let i=0;i<a.length;i+=3) {
        const f=u+delays[i/3]*wave, k=f*(1-f);
        const blend=f*f*(3-2*f), bend=3.04*k*k;
        const dx=b[i]-a[i],dy=b[i+1]-a[i+1];
        const lead=.37*k*(1-f), tail=.37*k*f;
        const radius=(i%27===0?.14:.016)*(1-focus*.87);
        const drift=drive*(1-focus);
        const z=a[i+2]+(b[i+2]-a[i+2])*blend;
        const x=a[i]+dx*blend-dy*bend+lead*(b[i]-before[i])-tail*(after[i]-a[i]);
        const y=a[i+1]+dy*blend+dx*bend+lead*(b[i+1]-before[i+1])-tail*(after[i+1]-a[i+1]);
        const sx=x*cos+z*sin+radius*Math.sin(i+time)+drift*.08*Math.sin(y*3.4+time);
        const sy=y+radius*Math.cos(2*i+time*.77)+drift*.08*Math.cos(x*3.1-time);
        ctx.globalAlpha=1-focus+focus*(reelPoints[i+2]+.5);
        const side=sphere[i]+(x-sphere[i])*focus;
        ctx.fillStyle=i%5<2?'#f0eeffae':side<-.15?'#68acffad':side<.15?'#ac82ffae':'#ff85d1ab';
        const r=(i%13+5)*w/4400*(1+.42*focus);
        ctx.fillRect(w/2+sx*unit,w/2-sy*unit,r,r);
      }
      ctx.globalAlpha=1;
    },
    destroy() {}
  };
}

export default function Particles({tracking}) {
  const holder=useRef(null);
  useEffect(()=>{
    const node=holder.current;
    const field=node.parentElement;
    const canvas=document.createElement('canvas');
    node.appendChild(canvas);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const small=matchMedia('(max-width: 760px)').matches;
    const data=shapes(small?4900:8600);
    const follow=createMotion();
    const cinema=document.querySelector('.nx-cinema');
    let stopped=false,engine,frame,last=-1,previous,elapsed=0;
    let x=5,y=5,px=-5000,py=-5000;

    function move(e) {
      if(reduced.matches || e.pointerType==='touch') return;
      px=e.clientX;
      py=e.clientY;
    }
    function leave(){px=py=-5000;}
    function animate(ms) {
      if(!engine || stopped) return;
      frame=requestAnimationFrame(animate);
      const route=tracking.current;
      if(!route || document.hidden || cinema?.open || document.querySelector('.templates[data-entered],.templates[data-flat]')) return;
      const {layout,projection}=route;
      const pose=follow(layout,window.scrollY,ms,reduced.matches);
      const old=previous;
      if(pose.x!==old?.x || pose.y!==old?.y || pose.size!==old?.size) {
        node.style.transform='translate3d('+pose.x+'px,'+pose.y+'px,0) translate(-50%,-50%) scale('+(pose.size/base)+')';
      }
      if(pose.following!==old?.following) field.classList.toggle('following',pose.following);
      if(pose.cover!==old?.cover) field.style.setProperty('--cover',pose.cover);
      if(pose.reveal!==old?.reveal) projection.style.setProperty('--arrive',pose.reveal??0);
      if(pose.light!==old?.light) projection.style.setProperty('--light',pose.light??0);
      previous=pose;
      if(pose.y < -pose.size/2) {last=-1;return;}
      pose.reduced=reduced.matches;
      if(reduced.matches && last>=0 && old?.reduced && pose.progress===old.progress) return;
      const dt=last<0?0:Math.min(ms-last,45);
      elapsed+=dt/1000;
      const mx=(px-pose.x)*2.6/pose.size, my=(pose.y-py)*2.6/pose.size;
      if (reduced.matches || Math.abs(mx)>1.5 || Math.abs(my)>1.5) x=y=5;
      else {
        const ease=1-Math.exp(-dt/100);
        x=x===5?mx:x+(mx-x)*ease;
        y=y===5?my:y+(my-y)*ease;
      }
      engine.draw(pose.progress,reduced.matches?0:elapsed,x,y,pose.drive);
      last=ms;
    }
    let base=1;
    function resize() {
      base=node.clientWidth || 1;
      engine?.resize(Math.round(base*Math.min(devicePixelRatio,2)));
      previous=null;
    }
    const size=new ResizeObserver(resize);
    async function start() {
      const THREE=await import('three').catch(()=>null);
      if(stopped) return;
      const context=THREE && canvas.getContext('webgl2',{alpha:true,antialias:false});
      engine=context?webGL(canvas,context,THREE,data):flat(canvas,data);
      resize();
      size.observe(node);
      frame=requestAnimationFrame(animate);
      window.addEventListener('pointermove',move);
      document.addEventListener('pointerleave',leave);
    }
    start();
    return ()=>{
      stopped=true;
      size.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove',move);
      document.removeEventListener('pointerleave',leave);
      engine?.destroy();
      canvas.remove();
    };
  },[tracking]);
  return <div className="particle-field" aria-hidden="true">
    <div className="particles" ref={holder}/>
  </div>;
}
