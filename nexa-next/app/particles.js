import { useEffect, useRef } from 'react';
import { shapes } from './shapes';
import { reels, projectorUnit } from './projector-shape';

const axes = reels.map(([x,y])=>[(x-125)*projectorUnit,(145-y)*projectorUnit]);

const vertexShader = `
  attribute vec3 drone, cameraShape, playShape, editShape, codeShape, graphShape, markShape, projectorShape;
  uniform vec2 reelA, reelB;
  uniform float progress, time, scale;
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
    float u = fract(progress);
    // Let the wave cross the volume. At either endpoint every point is
    // exactly on its own target, even when scrolling backwards.
    float delay = .15*position.y + .08*position.z + .055*sin(phase);
    float f = smoothstep(.025,.975,u + delay*sin(u*3.14159));
    float bend = 4.*f*(1.-f);
    vec3 p = mix(a,b,f);
    vec3 path = b-a;
    p.xy += vec2(-path.y,path.x)*(.29*bend);
    p.xy = turn(.19*bend*position.z)*p.xy;
    p.z += .24*bend*position.z;
    float focus = 1.-smoothstep(.01,.62,abs(progress-7.));
    vec3 locked = p;
    float body = smoothstep(0.,1.,progress);
    float ripple = sin(6.*p.y + 4.*p.z + t*2.)*cos(3.*p.x-t);
    p *= 1. + mix(.057,.018,body)*ripple;
    // Loose grains orbit the denser core. Their phase and color follow
    // the same particle for the entire page.
    float loose = pow(hash(id*1.97+.13),9.);
    float radius = .013 + loose*(.108+.042*body) + .05*bend;
    vec3 flow = vec3(sin(phase+t*2.4),cos(phase*3.+t*2.),sin(phase*4.-t*2.8));
    p += flow*radius;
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
  const uniforms = { reelA:{value:axes[0]}, reelB:{value:axes[1]}, progress:{value:0}, time:{value:0}, scale:{value:1}, pointer:{value:new THREE.Vector2(5,5)} };
  const mat = new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  scene.add(new THREE.Points(geo,mat));
  return {
    resize(w) {renderer.setSize(w,w,false);uniforms.scale.value = w/130;},
    draw(progress,time,x,y) {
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
  const timeline=[sphere,code,graph,drone,camera,play,edit,projector,mark];
  const last = timeline.length-1;
  return {
    resize(w) {canvas.width=canvas.height=w;},
    draw(progress,time) {
      const w=canvas.width, unit=w/2.6;
      ctx.clearRect(0,0,w,w);
      const from=Math.floor(progress), to=Math.min(last,from+1), u=progress-from;
      const a=timeline[from], b=timeline[to];
      const focus=Math.max(0,1-Math.abs(progress-7)*2);
      const rot=(1-focus)*(.17+.51*Math.max(0,1-progress))*Math.sin(time*.32);
      const cos=Math.cos(rot),sin=Math.sin(rot);
      const wave=Math.sin(u*Math.PI);
      const wheels = axes.map(([cx,cy],i)=>{
        const angle=-time*(i===0?.26:.34);
        return {cx,cy,c:Math.cos(angle),s:Math.sin(angle)};
      });
      for(let i=0;i<a.length;i+=3) {
        const delay=.15*data[0][i+1]+.08*data[0][i+2];
        const f=u+delay*wave, k=f*f*(3-2*f);
        const bend=1.16*k*(1-k);
        const radius=(i%27===0?.1:.015)*(1-focus*.83);
        const dx=b[i]-a[i],dy=b[i+1]-a[i+1];
        let x=(a[i]+dx*k-dy*bend)*cos+(a[i+2]*(1-k)+b[i+2]*k)*sin+radius*Math.sin(i+time);
        let y=a[i+1]+dy*k+dx*bend+radius*Math.cos(2*i+time*.77);
        ctx.fillStyle=i%5<2?'#f0eeffae':data[0][i]<0?'#68acff9a':'#ff85d198';
        if(focus>0) {
          const z=projector[i+2], wheel=wheels[Math.floor(z)-1];
          if(wheel) {
            const rx=x-wheel.cx,ry=y-wheel.cy;
            x+=focus*(rx*(wheel.c-1)-.91*ry*wheel.s);
            y+=focus*(ry*(wheel.c-1)+rx*wheel.s/.91);
          }
          ctx.globalAlpha=1-focus+focus*(z%1);
          if(i%5!==0) ctx.fillStyle=x<-.28?'#2296ff':x<.37?'#9168ff':'#ff4dcc';
        }
        const r=(i%13+5)*w/4400*(1+.42*focus);
        ctx.fillRect(w/2+x*unit,w/2-y*unit,r,r);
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
    let stopped=false,engine,frame,last=-1,lastStep=-1,position=0,previous;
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
      if(document.querySelector('.templates[data-entered],.templates[data-flat],.nx-cinema[open]')) return;
      const pose=tracking.current;
      if(!pose) return;
      if(pose!==previous) {
        node.style.transform='translate3d('+pose.x+'px,'+pose.y+'px,0) translate(-50%,-50%) scale('+(pose.size/base)+')';
        field.classList.toggle('following',pose.following);
        field.style.setProperty('--cover',pose.cover);
        previous=pose;
      }
      if(pose.y < -pose.size/2) { last=-1; return; }
      const raw=pose.progress;
      if(reduced.matches && raw===lastStep) return;
      if(last>=0 && ms-last < (small?30:15) && raw===lastStep) return;
      const delta=raw-position;
      if (reduced.matches || last<0 || Math.abs(delta)<.001) position=raw;
      else position+=delta*(1-Math.exp(-(ms-last)/74));
      const mx=(px-pose.x)*2.6/pose.size, my=(pose.y-py)*2.6/pose.size;
      if (reduced.matches || Math.abs(mx)>1.5 || Math.abs(my)>1.5) x=y=5;
      else {
        x=x===5?mx:x+(mx-x)*.14;
        y=y===5?my:y+(my-y)*.14;
      }
      engine.draw(position,reduced.matches?0:ms/1000,x,y);
      last=ms;
      lastStep=position;
    }
    let base=1;
    function resize() {
      base=node.clientWidth || 1;
      engine?.resize(Math.round(base*Math.min(devicePixelRatio,2)));
      lastStep=-1;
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
