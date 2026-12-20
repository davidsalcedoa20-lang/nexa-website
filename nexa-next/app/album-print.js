// Print each side once at reading resolution. The same ink follows the entire
// surface of the leaf, including the edge that bends back towards the camera.
const font = '"Plus Jakarta Sans Variable", sans-serif';
const pad = n => String(n).padStart(2,'0');

export function printPage(item, picture, width, height, mobile) {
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
  const s=Math.max(width/picture.naturalWidth,height/picture.naturalHeight);
  const w=picture.naturalWidth*s,h=picture.naturalHeight*s;
  c.drawImage(picture,(width-w)/2,(height-h)/2,w,h);
  fill(c.createLinearGradient(0,height,0,0),[
    [0,'#030308f5'],[.16,'#030308be'],[.56,'#03030800'],[1,'#07091a08']
  ]);
  const r=Math.max(19,Math.min(40,width*(mobile ? .089:.065)));
  c.save();
  c.translate(width/2,height*(mobile ? .43:.46));
  c.beginPath();
  c.arc(0,0,r,0,2*Math.PI);
  c.fillStyle='#09091978';
  c.shadowColor='#03020740';c.shadowBlur=r*.32;c.fill();c.shadowBlur=0;
  c.strokeStyle='#ffffffee';c.lineWidth=Math.max(1.2,r*.049);c.stroke();
  c.beginPath();
  c.moveTo(-r*.19,-r*.32);c.lineTo(r*.33,0);c.lineTo(-r*.19,r*.32);
  c.closePath();
  c.fillStyle=c.strokeStyle='#fff';c.lineWidth=r*.065;c.lineJoin='round';
  c.stroke();c.fill();
  c.restore();

  const left=width*(mobile ? .063:.068);
  const bottom=height*(mobile ? .916:.908);
  const size=Math.max(mobile?11:9,Math.min(20,width*(mobile ? .0365:.030)));
  const duration=pad(Math.floor(item.seconds/60))+':'+pad(item.seconds%60);
  c.fillStyle='#f7f7fd';
  c.font='450 '+size+'px '+font;
  c.textAlign='right';c.fillText(duration,width-left,bottom);
  const max=width-2*left-c.measureText(duration).width-size*.85;
  c.textAlign='left';
  const lines=[''];
  for(const word of item.text.split(' ')){
    const line=lines.at(-1),candidate=line?line+' '+word:word;
    if(line&&c.measureText(candidate).width>max)lines.push(word);
    else lines[lines.length-1]=candidate;
  }
  const start=bottom-size*1.34*(lines.length-1);
  lines.forEach((line,i)=>c.fillText(line,left,start+i*size*1.34));
  const titleSize=width*(mobile ? .073:.056);
  c.fillStyle='#fff';c.letterSpacing=(-titleSize*.036)+'px';
  c.font='580 '+titleSize+'px '+font;
  c.fillText(item.name,left,start-size*1.82,width-2*left);
  return canvas;
}
