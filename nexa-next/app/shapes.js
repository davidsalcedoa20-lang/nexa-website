import { projectorPoint } from './projector-shape';

// Partition each volume in the same order so neighboring particles travel as
// small groups. A random permutation would collapse every morph into a blob.
function spatialOrder(points) {
  const indices = Uint16Array.from({length: points.length/3}, (_,i)=>i);
  const axes = [0,1,0,1,2,0,1,2,0,1];
  function split(start,end,depth) {
    if (depth === axes.length || end-start <= 6) return;
    const axis = axes[depth];
    indices.subarray(start,end).sort((a,b)=>points[3*a+axis]-points[3*b+axis]);
    const mid = (start+end) >> 1;
    split(start,mid,depth+1);
    split(mid,end,depth+1);
  }
  split(0, indices.length, 0);
  const ordered = new Float32Array(points.length);
  indices.forEach((index,i)=>{
    for(let d=0;d<3;d++) ordered[3*i+d]=points[3*index+d];
  });
  return ordered;
}

export function shapes(count) {
  let seed = 34563;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const signed = () => rand() * 2 - 1;
  const angle = () => rand() * Math.PI * 2;
  const make = fn => {
    const data = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) data.set(fn(i), i*3);
    return spatialOrder(data);
  };
  function line(a,b,noise=.013) {
    const t=rand();
    return a.map((x,i)=>x+(b[i]-x)*t+signed()*noise);
  }
  function rect(x,y,w,h,depth) {
    const z=signed()*depth;
    return rand() < w/(w+h)
      ? [x+signed()*w, y+(rand()<.5?-h:h),z]
      : [x+(rand()<.5?-w:w),y+signed()*h,z];
  }
  function ring(r,z=0) {
    const a=angle();
    return [Math.cos(a)*r,Math.sin(a)*r,z];
  }

  const sphere=make(()=>{
    const y=signed(), theta=angle(), arc=Math.sqrt(1-y*y);
    const r=.92 + .024*Math.sin(theta*5+y*8) + signed()*.045 - (rand()<.16 ? rand()*.52 : 0);
    return [Math.sin(theta)*arc*r,y*r,Math.cos(theta)*arc*r];
  });

  const drone=make(()=>{
    const side=rand()<.5?1:-1, far=rand()<.5?1:-1;
    const t=rand(), a=angle();
    const x=side*.685, z=far*.51, y=.15-z*.29;
    if(t<.34) {
      const radius = rand()<.9 ? .31 : Math.sqrt(rand())*.31;
      return [x+Math.cos(a)*radius, y+.12+Math.sin(a)*radius*.29, z+Math.sin(a)*radius];
    }
    if(t<.49) return line([side*.18,0,far*.12],[x,y,z],.033);
    if(t<.56) return line([x,y-.025,z],[x,y+.12,z],.04);
    if(t<.71) return [signed()*.26,.025+signed()*.092,signed()*.25];
    if(t<.8) return line([side*.21,-.02,0],[side*.36,-.46,0]);
    if(t<.84) return line([side*.28,-.46,0],[side*.45,-.46,0]);
    if(t<.91) return rect(0,-.26,.17,.139,.075);
    const p=ring(.09,.095);
    p[1]-=.26;
    return p;
  });

  const camera=make(()=>{
    const t=rand();
    if(t<.31) return rect(0,-.065,.85,.5,.15);
    if(t<.42) return rect(0,.51,.29,.115,.09);
    if(t<.49) return rect(.59,.26,.095,.04,.025);
    const p=ring(t<.7?.408:t<.9?.314:.13, .21+signed()*.08);
    p[1]-=.065;
    return p;
  });

  const play=make(()=>{
    const t=rand();
    if(t<.59) return ring(t<.43?.84:.765,signed()*.08);
    const v=[[-.245,.435,.1],[.495,0,.1],[-.245,-.435,.1]];
    const i=Math.floor(rand()*3);
    return line(v[i],v[(i+1)%3],.036);
  });

  const edit=make(()=>{
    const t=rand();
    if(t<.27) return rect(0,0,.91,.59,.08);
    const x=(Math.floor(rand()*19)-9)*.086;
    const amp=.06+.37*Math.pow(Math.cos(6.2*x-.5),2)*Math.cos(x*1.6);
    return [x+signed()*.007,signed()*amp,signed()*.03];
  });

  const code=make(()=>{
    const side=rand()<.5?1:-1, sign=rand()<.5?1:-1;
    if(rand()<.32) return line([-.19,-.68,0],[.19,.68,0],.045);
    return line([side*.95,0,.06],[side*.49,.44*sign,-.07],.048);
  });

  const graph=make(()=>{
    const t=rand();
    if(t<.68) {
      const index=Math.floor(rand()*3);
      const height=[.16,.29,.46][index];
      const x=(index-1)*.59;
      if(rand()<.5) return rect(x,height-.72,.165,height,.14);
      return [x+signed()*.165,height-.72+signed()*height,signed()*.14];
    }
    if(t<.92) return line([-.82,-.12,.09],[.76,.77,.09],.04);
    if(t<.96) return line([.76,.77,.09],[.31,.81,.09],.035);
    return line([.76,.77,.09],[.6,.35,.09],.035);
  });

  const mark=make(()=>{
    const side=rand()<.5?1:-1;
    const y=signed();
    const edge=rand()<.33 ? Math.sign(signed()) : signed();
    return [side*(.64*Math.abs(y)+.17*edge),y*.73,.11*signed()];
  });
  return [sphere,drone,camera,play,edit,code,graph,mark,make(projectorPoint(rand))];
}
