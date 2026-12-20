import { BufferGeometry, Float32BufferAttribute, DynamicDrawUsage } from 'three';

const pi=Math.PI;
const lift=u=>.043*Math.sin(pi*u)+.025*(1-Math.exp(-24*u))*(1-u)**5;

// Rows cluster at the top and bottom so the rounded outline has enough
// samples even at phone sizes. All dimensions are in units of page width.
function row(j,rows,h,r){
  const v=(1-Math.cos(pi*j/rows))*.5;
  const dy=Math.max(0,r-h*Math.min(v,1-v));
  return {v,end:1-r+Math.sqrt(Math.max(0,r*r-dy*dy))};
}

function grid(columns,rows){
  const geometry=new BufferGeometry();
  const n=(columns+1)*(rows+1);
  const pos=new Float32BufferAttribute(new Float32Array(n*3),3);
  const uv=new Float32BufferAttribute(new Float32Array(n*2),2);
  pos.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('uv',uv);
  const indices=[];
  for(let j=1;j<=rows;j++)for(let i=1;i<=columns;i++){
    const d=j*(columns+1)+i, a=d-columns-2;
    indices.push(a,a+1,d,a,d,d-1);
  }
  geometry.setIndex(indices);
  return geometry;
}

export function leafGeometry(height,moving) {
  const columns=moving?80:40, rows=44;
  const geometry=grid(columns,rows);
  const {uv}=geometry.attributes;
  for(let j=0;j<=rows;j++){
    const {v,end}=row(j,rows,height,.026);
    for(let i=0;i<=columns;i++)uv.setXY(j*(columns+1)+i,end*i/columns,v);
  }
  geometry.userData={columns,rows,height};
  return geometry;
}

// Integrate tangent vectors across each row instead of scaling a flat image.
// The gutter stays pinned. The leading corner starts first and relaxes last.
export function shapeLeaf(geometry,phase,grip,direction,hard,liftCorner=0) {
  const {columns,rows,height}=geometry.userData;
  const {uv,position}=geometry.attributes;
  const wave=Math.sin(phase*pi), rock=Math.cos(phase*pi);
  const side=phase<.5?1:-1;
  const softness=hard ? .055:1;
  for(let j=0;j<=rows;j++){
    const first=j*(columns+1),v=uv.getY(first),y=(v-.5)*height;
    // The hand controls the amount of twist, but the edge of the paper must
    // stay smooth even when the pointer moves away from the actual corner.
    const free=Math.abs(grip)*(grip<0 ? 1-v : v)**3;
    const twist=grip*(v*2-1);
    const du=uv.getX(first+columns)/columns;
    let x=0,z=0;
    for(let i=0;i<=columns;i++){
      const k=first+i, u=uv.getX(k);
      if(i) {
        const a=u-.5*du;
        const flex=(a-.5)*(direction*1.38+rock*.64);
        const pull=direction*(.44*twist*a+.45*free*a*a);
        const angle=phase*pi+wave*softness*(flex+pull);
        x+=du*Math.cos(angle);
        z+=du*Math.sin(angle);
      }
      const corner=free*(u**9)*(1-wave)*liftCorner;
      const camber=lift(u)*(1-wave);
      const dip=softness*wave*wave*u*u;
      const fold=(1-wave)*.018*(1-Math.exp(-25*u))*(1-u)**6;
      position.setXYZ(k,
        x-side*.12*corner,
        y+(v-.5)*.018*Math.sin(pi*u)*(1-wave)+fold-grip*(.016*dip+.32*corner),
        z+camber+corner
      );
    }
  }
  position.needsUpdate=true;
  geometry.computeVertexNormals();
}

// A continuous edge joins the printed front to the reverse. Its UV.y is
// depth into the paper block, allowing the grain to wrap around both corners.
export function binding(leaf,stack) {
  const {columns,rows}=leaf.userData;
  const edge=[];
  for(let x=0;x<=columns;x++)edge.push(x);
  for(let y=1;y<=rows;y++)edge.push(y*(columns+1)+columns);
  for(let x=columns-1;x>=0;x--)edge.push(rows*(columns+1)+x);
  const layers=stack?[0,.08,.66,.7,.77,.86,.96,1]:[0,1];
  const geo=grid(edge.length-1,layers.length-1);
  const {uv,position}=geo.attributes;
  const src=leaf.attributes;
  function fit(thickness=.003,spread=1){
    for(let j=0;j<layers.length;j++){
      const depth=layers[j], board=depth>=.7;
      for(let i=0;i<edge.length;i++){
        const k=edge[i], idx=j*edge.length+i;
        const x=src.position.getX(k),y=src.position.getY(k),z=src.position.getZ(k);
        if(stack){
          const extra=board ? .013:0;
          const lateral=(depth*.022+extra)*spread;
          const joint=Math.exp(-Math.abs(x)*21);
          const drop=depth*spread;
          position.setXYZ(idx,x*(1+lateral),y*(1+lateral*.65)-(.026+.009*joint)*drop,z*(1-drop*.68)-.044*drop-.001);
        }else{
          const shift=(.5-depth)*thickness;
          position.setXYZ(idx,x+shift*src.normal.getX(k),y+shift*src.normal.getY(k),z+shift*src.normal.getZ(k));
        }
        uv.setXY(idx,src.uv.getX(k),depth);
      }
    }
    uv.needsUpdate=true;
    position.needsUpdate=true;
  }
  fit();
  return {geo,fit};
}
