// Print each side once at reading resolution. The same ink follows the entire
// surface of the leaf, including the edge that bends back towards the camera.
const font = '"Plus Jakarta Sans Variable", sans-serif';
const pad = n => String(n).padStart(2,'0');

export function printPage(item, picture, width, height, mobile, right) {
  const canvas=document.createElement('canvas');
  const scale=Math.min(3,Math.max(1.75,devicePixelRatio),1600/Math.max(width,height));
  canvas.width=Math.round(width*scale);
  canvas.height=Math.round(height*scale);
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(canvas.width/width,canvas.height/height);
  c.imageSmoothingQuality='high';
  const fill=(gradient,stops)=>{
    stops.forEach(([at,color])=>gradient.addColorStop(at,color));
    c.fillStyle=gradient;
    c.fillRect(0,0,width,height);
  };
  if(!item) {
    fill(c.createLinearGradient(0,0,width,height),[
      [0,'#080814'],[.17,'#22233b'],[.47,'#171626'],[.84,'#211422'],[1,'#100d15']
    ]);
    fill(c.createLinearGradient(0,0,width,0),[
      [0,'#07060acf'],[.027,'#f1d4ff1c'],[.041,'#0504169a'],[.077,'#08081000']
    ]);
    const inset=width*.043;
    c.strokeStyle='#ded4eb35';
    c.lineWidth=.9;
    c.strokeRect(inset*1.6,inset,width-inset*2.6,height-inset*2);
    const w=width*.68,h=w*picture.naturalHeight/picture.naturalWidth;
    c.drawImage(picture,(width-w)/2,(height-h)/2,w,h);
    c.fillStyle='#f6f2ff';
    c.textAlign='center';
    c.font='500 '+(width*.024)+'px '+font;
    c.letterSpacing=(width*.005)+'px';
    c.fillText('PORTAFOLIO AUDIOVISUAL',width/2,height*.81);
    return canvas;
  }
  const layout=cinemaLayout(mobile,right);
  const {posterX,copyX,buttonW,buttonH,buttonY,playR}=layout;
  // Draw at a common reference width so the artwork scales with the paper.
  const h=height*1000/width;
  c.scale(width/1000,width/1000);
  const accent=right?'#ff18aa':'#1479ff';
  const graphite=c.createLinearGradient(0,0,160,h);
  graphite.addColorStop(0,'#26262d');
  graphite.addColorStop(1,'#131319');
  c.fillStyle=graphite;
  c.fillRect(0,0,1000,h);
  c.fillStyle=c.createPattern(paperGrain(),'repeat');
  c.fillRect(0,0,1000,h);
  c.strokeStyle=accent;
  c.lineWidth=1.5;
  c.globalAlpha=.5;
  for(const [x,y] of (right?[[38,-96],[206,h+132]]:[[962,-96],[794,h+132]])){
    for(let i=0;i<8;i++){
      c.beginPath();
      c.arc(x,y,118+i*16,0,Math.PI*2);
      c.stroke();
    }
  }
  c.globalAlpha=1;

  // Only crop the poster. The cinema plays the original video at its own ratio.
  const w=344,ph=h*(mobile ? .65:.747),px=posterX-w/2,py=(h-ph)/2;
  const scaleToFill=Math.max(w/picture.naturalWidth,ph/picture.naturalHeight)*(item.zoom||1);
  const iw=picture.naturalWidth*scaleToFill,ih=picture.naturalHeight*scaleToFill;
  c.save();
  c.shadowColor='#0009';c.shadowBlur=width*.025;c.shadowOffsetY=width*.012;
  c.fillStyle='#080910';c.fillRect(px,py,w,ph);
  c.shadowColor='transparent';
  c.beginPath();c.rect(px,py,w,ph);c.clip();
  c.drawImage(picture,px+(w-iw)*(item.focus??.5),py+(ph-ih)*(item.focusY??.5),iw,ih);
  c.restore();
  c.strokeStyle='#f8f7ff';c.lineWidth=3;
  c.strokeRect(px,py,w,ph);
  c.beginPath();c.arc(posterX,h*.5,playR,0,Math.PI*2);
  c.fillStyle='#08091585';c.fill();c.stroke();
  triangle(c,posterX,h*.5,playR*.33);

  const max=468;
  c.fillStyle=accent;
  c.fillRect(copyX,h*(mobile ? .235:.19),right?324:294,9);
  const title=item.name.split(/ (?=de )/);
  const headlineSize=mobile?86:91;
  c.font='720 '+headlineSize+'px '+font;
  c.letterSpacing='-4px';
  const textWidth=Math.max(...title.map(line=>c.measureText(line).width));
  const size=Math.min(headlineSize,headlineSize*max/textWidth);
  c.font='720 '+size+'px '+font;
  c.letterSpacing=(-.046*size)+'px';
  c.fillStyle='#fff';
  const mid=h*.374;
  title.forEach((line,i)=>c.fillText(line,copyX,mid+size*(.36+(i-(title.length-1)/2)*1.07),max));
  c.fillStyle='#f1f1f4';
  c.letterSpacing='-.65px';
  const body=mobile?44:38;
  c.font='450 '+body+'px '+font;
  const lines=[''];
  for(const word of item.text.split(' ')){
    const line=lines.at(-1),candidate=line?line+' '+word:word;
    if(line&&c.measureText(candidate).width>max)lines.push(word);
    else lines[lines.length-1]=candidate;
  }
  lines.forEach((line,i)=>c.fillText(line,copyX,h*(mobile ? .528:.584)+i*body*1.24,max));

  const y=h*buttonY;
  c.lineWidth=2.6;
  c.beginPath();c.roundRect(copyX,y-buttonH/2,buttonW,buttonH,buttonH/2);c.stroke();
  triangle(c,copyX+buttonW*.19,y,buttonH*.135);
  c.fillStyle='#fff';
  c.textBaseline='middle';
  c.font='550 '+(mobile?39:34)+'px '+font;
  c.fillText('Ver video',copyX+buttonW*.303,y,buttonW*.59);
  c.textAlign='right';
  c.font='450 '+(mobile?39:34)+'px '+font;
  c.fillText(pad(Math.floor(item.seconds/60))+':'+pad(item.seconds%60),copyX+max,y);
  return canvas;
}

export function cinemaLayout(mobile,right){
  return {posterX:right?761:239,copyX:right?72:460,playR:mobile?73:56,
    buttonW:mobile?312:284,buttonH:mobile?113:83,buttonY:mobile ? .747:.79};
}

function triangle(c,x,y,r){
  c.beginPath();c.moveTo(x-r*.66,y-r);c.lineTo(x+r,y);c.lineTo(x-r*.66,y+r);c.closePath();
  c.fillStyle='#fff';c.fill();
}

let grain;
function paperGrain(){
  if(grain)return grain;
  grain=document.createElement('canvas');
  grain.width=grain.height=192;
  const c=grain.getContext('2d');
  const pixels=c.createImageData(192,192);
  let seed=47;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(seed*16807)%2147483647;
    pixels.data.fill(seed%2?255:0,i,i+3);
    pixels.data[i+3]=seed%15;
  }
  c.putImageData(pixels,0,0);
  return grain;
}
