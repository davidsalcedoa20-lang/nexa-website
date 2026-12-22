// Profile in a 250 × 290 frame, centred inside the 300-unit particle canvas.
// The integer part of z identifies a moving reel. The fraction controls light.
export const projectorUnit = 2.6 / 300;
export const reels = [[90,68,65],[201,81,52]];
export const lens = [247,171];

export function projectorPoint(rand) {
  const pick = list => list[Math.floor(rand()*list.length)];
  const jitter = () => rand()+rand()-1;
  const point = (x,y,light=.76,rotor=0) => [
    (x-125+jitter()*1.7)*projectorUnit,
    (145-y+jitter()*1.7)*projectorUnit,
    rotor+light
  ];
  function line(x,y,u,v,light) {
    const t=rand();
    return point(x+(u-x)*t,y+(v-y)*t,light);
  }
  function rim(x,y,w,h,light) {
    const a=rand()*2*Math.PI;
    return point(x+Math.cos(a)*w,y+Math.sin(a)*h,light);
  }
  function frame(x,y,w,h,r=4) {
    const a=rand()*Math.PI*2;
    const right=Math.cos(a)>0, bottom=Math.sin(a)>0;
    const u=x+(right?w-r:r), v=y+(bottom?h-r:r);
    if(rand()<.10) return point(u+r*Math.cos(a),v+r*Math.sin(a));
    if(rand()<w/(w+h)) return line(x+r,bottom?y+h:y,x+w-r,bottom?y+h:y);
    return line(right?x+w:x,y+r,right?x+w:x,y+h-r);
  }
  function reel(i) {
    const [x,y,r]=reels[i];
    const choice=rand();
    let a=rand()*Math.PI*2;
    const dot=(radius,light,offset=0,spin=0)=>point(
      x+Math.cos(a)*radius*.91-offset, y+Math.sin(a)*radius+offset*.14,light,spin
    );
    if(choice<.28) return dot(r-(rand()<.82?0:rand()*5),.88);
    if(choice<.42) return dot(r,rand()<.5?.64:.36,rand()<.55?10:rand()*10);
    if(choice<.57) return dot(pick([.10,.23,.30])*r,.62);
    if(choice<.71) return dot(pick([.31,.85])*r,.52);
    // Six tapered spokes. Only these particles turn, leaving the rims still.
    const radius=.29+rand()*.59;
    const edge=rand()<.55?(rand()<.5?-1:1):jitter();
    a=pick([0,1,2,3,4,5])*Math.PI/3+edge*(.07+.065/radius);
    return dot(radius*r,Math.abs(edge)===1?.56:.35,0,i+1);
  }
  return () => {
    const t=rand();
    if(t<.50) return reel(t<.28?0:1);
    if(t<.545) return frame(41,143,154,86,9);
    if(t<.605) return frame(70,138,136,81,6);
    if(t<.65) return point(42+rand()*29,144+rand()*83,.24);
    if(t<.68) return rand()<.6 ? line(96,139,97,222,.49) : frame(53,139,141,88,8);
    if(t<.707) return rand()<.65 ? rim(119,191,10,10,.73) : rim(113,163,4,4,.86);
    if(t<.736) return frame(139,155,28,37,3);
    if(t<.774) return frame(107,220,87,12,2);
    if(t<.808) return point(74+rand()*125,140+rand()*77,.15);
    if(t<.862) {
      const x=pick([165,204,216,225,235,241]);
      const r=x>=235?22:x>=216?19:17;
      return rim(x,lens[1],r*.3,r,.82);
    }
    if(t<.888) {
      const a=rand()*Math.PI*2;
      return point(163+rand()*78,lens[1]+17*Math.sin(a),.32);
    }
    if(t<.915) {
      const y=lens[1]+pick([-17,17]);
      return line(164,y,240,y,.60);
    }
    if(t<.987) {
      const [x,u]=pick([[83,44],[111,83],[160,191],[176,206]]);
      const offset=rand()<.72?pick([0,9]):rand()*9;
      return line(x+offset,231,u+offset,286,.77);
    }
    return point(41+rand()*175,287+jitter()*2,.22);
  };
}
