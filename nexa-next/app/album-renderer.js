import {
  Camera, CanvasTexture, DoubleSide, Mesh, Scene, ShaderMaterial,
  Vector2, Vector4, WebGLRenderer
} from 'three';
import { leafGeometry, shapeLeaf, binding } from './album-geometry';
import { cinemaLayout, printPage } from './album-print';

const vertex=`
  uniform vec2 extent;
  uniform vec4 turn;
  uniform float offsetX, bias, mobile;
  varying vec2 ink;
  varying vec3 lightNormal;
  varying vec3 pos;
  void main(){
    ink=uv;
    lightNormal=normal;
    pos=position;
    float rise=turn.y;
    float lens=1.0+(pos.y*0.085-pos.z*0.14)*mix(1.,.64,mobile);
    // Keep the arc inside the album's space, including the stiff cover.
    vec2 p=vec2(pos.x+offsetX,pos.y*.971+pos.z*.091-rise*.035);
    p*=1.-rise*.018;
    p.y-=.04*lens;
    gl_Position=vec4(2.*p/extent,-.5*pos.z-bias,lens);
  }
`;
const paper=`
  uniform sampler2D face, reverseInk;
  uniform vec4 turn;
  uniform vec2 extent;
  uniform float moving, highlight, lifted, mobile;
  uniform vec4 playArea, action;
  varying vec3 lightNormal;
  varying vec2 ink;
  varying vec3 pos;
  void main(){
    vec3 normalDir=normalize(lightNormal)*(gl_FrontFacing?1.:-1.);
    vec2 st=gl_FrontFacing?ink:vec2(1.-ink.x,ink.y);
    vec3 color=gl_FrontFacing?texture2D(face,st).rgb:texture2D(reverseInk,st).rgb;
    float u=ink.x;
    float bend=1.-clamp(normalDir.z,0.,1.);
    float spine=exp(-u*23.);
    float reflectance=exp(-pow(abs(u-.14)*8.,2.));
    color=color*(1.-.54*spine)+.052*reflectance*vec3(.84,.87,1.);
    if(moving<.5){
      // Penumbra sweeps across the exposed photograph with the turning edge.
      float side=sign(pos.x);
      float sweep=turn.x+turn.y*turn.z*turn.w*(ink.y-.5)*.125;
      float boundary=side*(cos(sweep*3.141593)-.17*turn.y);
      float shadow=1.-smoothstep(boundary-.09-.11*turn.y,boundary+.04+.2*turn.y,u);
      color*=1.-turn.y*(.48*shadow+.36*exp(-u*4.8));
      vec2 point=vec2(st.x,(1.-st.y)*(extent.y-.39));
      float disk=length(point-vec2(playArea.x,.5*(extent.y-.39)))-playArea.y;
      vec2 d=point-action.xy;
      d.x-=clamp(d.x,-action.z,action.z);
      float control=1.-smoothstep(-.004,0.,min(disk,length(d)-action.w));
      color+=highlight*control*mix(vec3(.04,.22,.54),vec3(.52,.04,.3),playArea.z);
    } else {
      float sheen=pow(max(dot(normalDir,normalize(vec3(-.58,.22,.8))),0.),15.);
      vec3 tint=mix(vec3(.46,.64,1.),vec3(1.,.58,.80),smoothstep(-.5,.5,pos.x));
      color*=1.-.37*bend;
      color+=turn.y*(sheen*.17+pow(bend,3.)*.28)*tint;
    }
    // A narrow satin rim follows the printed outline, including the corner arc.
    float dy=min(ink.y,1.-ink.y);
    float px=max(fwidth(u),.0001);
    float rim=min((1.-u)/px,dy/max(fwidth(ink.y),.0001));
    float corner=length(max(vec2(0.),vec2(u-.974,.026-dy*(extent.y-.39))));
    float arc=(.026-corner)/max(fwidth(corner),.0001);
    if(corner>.001)rim=min(rim,arc);
    color=mix(color,vec3(.98,.93,.85),.43*(1.-smoothstep(0.,1.8,rim)));
    color+=lifted*.14*pow(u,12.)*exp(-dy*14.);
    gl_FragColor=vec4(color,1.);
  }
`;
const trim=`
  uniform float moving, hard;
  varying vec2 ink;
  varying vec3 pos;
  void main(){
    float d=ink.y;
    vec3 tint=mix(vec3(.73,.81,1.),vec3(.99,.76,.89),smoothstep(-.95,.95,pos.x));
    if(moving>.5){
      vec3 edge=mix(vec3(.98,.925,.84),tint*.47,hard);
      gl_FragColor=vec4(edge*(1.-.44*d),1.);
      return;
    }
    float fiber=.11*cos(d*58.+ink.x*2.)+.035*sin(d*96.-ink.x*7.);
    fiber*=1.-smoothstep(.05,.12,fwidth(d));
    vec3 color=vec3(.90,.845,.80)*(.85-.62*d+fiber);
    if(d>.68)color=tint*(.08+.24*exp(-pow(abs(d-.81)*22.,2.)));
    color*=.32+.68*smoothstep(0.,.11,ink.x);
    color*=.95+.05*cos(ink.x*5.);
    gl_FragColor=vec4(color,1.);
  }
`;

export function createAlbum(canvas,projects,pictures) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl)return null;
  const renderer=new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene=new Scene(), camera=new Camera();
  const common={
    extent:{value:new Vector2()},turn:{value:new Vector4()},
    offsetX:{value:0},mobile:{value:0},
  };
  const art=new Map();
  let left,right,leaf,width=0,height=0,single=false;
  function createSurface(moving,side) {
    const geometry=leafGeometry(height/width,moving);
    shapeLeaf(geometry,side<0?1:0,-1,1,false);
    const edge=binding(geometry,!moving);
    function mesh(geo,fragmentShader,bias) {
      const material=new ShaderMaterial({
        side:DoubleSide,vertexShader:vertex,fragmentShader,
        uniforms:{...common,bias:{value:bias},moving:{value:moving?1:0},hard:{value:0},
          playArea:{value:new Vector4()},action:{value:new Vector4()},
          lifted:{value:0},highlight:{value:0},face:{value:null},reverseInk:{value:null}}
      });
      const obj=new Mesh(geo,material);
      obj.frustumCulled=false;
      scene.add(obj);
      return obj;
    }
    const surface=mesh(geometry,paper,moving ? .005:0);
    const rim=mesh(edge.geo,trim,moving ? .0051:0);
    const params=surface.material.uniforms;
    let coverEdge=false;
    return {
      show(visible) { surface.visible=rim.visible=visible; },
      print(front,back=front){
        if(!moving){
          const pink=front%2===1;
          const {posterX,playR,copyX,buttonW,buttonH,buttonY}=cinemaLayout(single,pink);
          params.playArea.value.set(posterX/1000,playR/1000,Number(pink),0);
          params.action.value.set((copyX+buttonW/2)/1000,buttonY*height/width,(buttonW-buttonH)/2000,buttonH/2000);
        }
        params.face.value=texture(front);
        params.reverseInk.value=texture(back);
        params.hard.value=rim.material.uniforms.hard.value=front<0?1:0;
      },
      rest(play){
        params.highlight.value=play;
        if(!coverEdge)return;
        shapeLeaf(geometry,1,-1,1,false);
        edge.fit();coverEdge=false;
      },
      openBinding(t,grip,direction){
        // The block on the left settles underneath the moving front cover.
        // Use the same angle for both edges until it comes to rest.
        surface.visible=false;
        rim.visible=coverEdge=true;
        shapeLeaf(geometry,t,grip,direction,true);
        const u=Math.min(1,(t-.63)/.37);
        edge.fit(0,u*u*(3-2*u));
      },
      bend(t,grip,direction,cover,lift){
        params.lifted.value=lift;
        shapeLeaf(geometry,t,grip,direction,cover,.066*lift);
        edge.fit(cover ? .011:.0035);
      },
      dispose(){
        for(const object of [surface,rim]){
          scene.remove(object);
          object.material.dispose();object.geometry.dispose();
        }
      }
    };
  }
  function texture(index){
    const key=projects[index]?index:-1;
    if(!art.has(key)){
      const print=printPage(projects[key],pictures.get(key),width,height,single,key%2===1);
      const map=new CanvasTexture(print);
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      art.set(key,map);
    }
    return art.get(key);
  }
  function clear(){
    for(const side of [left,right,leaf])side?.dispose();
    for(const map of art.values())map.dispose();
    art.clear();
  }
  function size(w,h,mobile){
    if(w===width&&h===height&&single===mobile)return;
    clear();
    width=w;height=h;single=mobile;
    const span=mobile?1.23:2.25, depth=h/w+.39;
    const density=Math.min(2.25,Math.max(1.85,devicePixelRatio),2710/(span*w),2032/(depth*w));
    renderer.setSize(Math.round(span*w*density),Math.round(depth*w*density),false);
    canvas.style.width=(span*w)+'px';canvas.style.height=(depth*w)+'px';
    canvas.style.top=(h/2-(depth/2+.04)*w)+'px';
    common.extent.value.set(span,depth);
    common.mobile.value=mobile?1:0;
    left=createSurface(false,-1);right=createSurface(false,1);leaf=createSurface(true,1);
  }
  function draw(index,flip,hover){
    // A lifted corner is already the first instant of the real turn. The
    // photograph below and the paper edge both stay visible during the drag.
    const lift=Math.max(hover.left,hover.right);
    if(!flip&&lift>0&&index>=0){
      const delta=(hover.right>hover.left?1:-1)*(single?1:2);
      const target=Math.max(-1,index+delta);
      if(target<projects.length)flip={from:index,target,lift,progress:0,grip:hover.anchor};
    }
    const closed=index<0&&!flip;
    const low=flip?Math.min(flip.from,flip.target):index;
    const high=flip?Math.max(flip.from,flip.target):index;
    const sign=flip&&flip.from>flip.target?-1:1;
    const p=flip?.progress??0;
    const t=sign>0?p:1-p;
    const grip=flip?.grip??-1;
    const cover=flip&&low<0;
    const center=single||closed?-.5:cover?-.5*(1-t):0;
    common.offsetX.value=center;
    common.turn.value.set(t,Math.sin(t*Math.PI),grip,sign);
    const leftVisible=!single&&!closed&&!cover;
    left.show(leftVisible);
    right.show(true);
    if(leftVisible){
      left.print(low);
      left.rest(hover.playLeft);
    }else if(!single&&cover&&t>.63)left.openBinding(t,grip,sign);
    right.print(single||closed?high:high+1);
    right.rest(hover.playRight);
    leaf.show(!!flip);
    if(flip){
      leaf.print(cover||single?low:low+1,single?-1:high);
      leaf.bend(t,grip,sign,cover,flip.lift*Math.max(0,1-p*4)**2);
    }
    renderer.render(scene,camera);
  }
  return {size,draw,dispose(){clear();renderer.dispose()}};
}
