(() => {
  const d = window.SOLO_DATA;
  const $ = (s) => document.querySelector(s);
  const track = d.track;
  const clock = (h, m, s=0) => Date.UTC(2026, 10, 28, h+8, m, s)/1000;
  const chapters = [
    {t:clock(14,19), time:'2:19', title:'The first call', desc:'Kat calls Oakland Ground at Signature and asks to taxi for pattern work.'},
    {t:clock(14,27,59), time:'2:28', title:'Up into the pattern', desc:'Cleared for takeoff on runway 28R, right closed traffic.'},
    {t:clock(14,35,2), time:'2:35', title:'A 360 for spacing', desc:'Tower asks for a left circle over the Coliseum while other traffic arrives.'},
    {t:clock(14,37,18), time:'2:37', title:'One more 360', desc:'Another left circle creates space behind a Challenger.'},
    {t:clock(14,54,48), time:'2:55', title:'Full stop & taxi back', desc:'The dual flight pauses. Kat requested a full stop on this pass.'},
    {t:clock(14,58,50), time:'2:59', title:'The right seat empties', desc:'Nick steps out near the runup area. The illustrated position is inferred.'},
    {t:clock(15,1,56), time:'3:02', title:'Kat goes solo', desc:'Tower clears N84DL for a second takeoff. This time she is on her own.', solo:true},
    {t:clock(15,9,26), time:'3:09', title:'Another circle', desc:'A left 360 over the Coliseum fits N84DL into the arrival sequence.'},
    {t:clock(15,11,4), time:'3:11', title:'Extend downwind', desc:'Kat follows a Gulfstream and gets a wake turbulence caution.'},
    {t:clock(15,20,53), time:'3:21', title:'This will be a full stop', desc:'The pilot confirms that the next landing ends the solo flight.'},
    {t:clock(15,23,30), time:'3:23', title:'Back on the ground', desc:'N84DL exits 28R. The radio closes with talk of picking Nick up.'}
  ];
  const fmt = (t, secs=true) => new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit',second:secs?'2-digit':undefined,hour12:true}).format(new Date(t*1000));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let current = d.start, lastFrame=0, activeCall=-1;
  const radioHighlights = {
    0:['The first call','Kat asks Oakland Ground for a taxi clearance to begin pattern work.'],
    3:['Into the pattern','N84DL is cleared for the first takeoff with Nick aboard.'],
    8:['A circle over the Coliseum','Tower makes room for other arrivals.'],
    10:['One more turn','Kat makes another left 360 for spacing.'],
    22:['A full stop','Kat asks to land and taxi back. This is the last landing with Nick aboard.'],
    29:['Kat goes solo','Tower clears N84DL to take off again, this time with Kat flying alone.'],
    32:['Traffic and a weather balloon','Tower shares traffic information during the solo pattern.'],
    34:['Another 360','Kat circles over the Coliseum for sequencing.'],
    36:['Extend downwind','Kat follows a Gulfstream into the arrival sequence.'],
    51:['This one is a full stop','Kat confirms the next landing will end the solo pattern work.'],
    57:['A nice landing','A happy line from the final radio exchange.'],
    58:['Nick is waiting','Tower spots the instructor walking back as Kat finishes.']
  };
  const interludes = [
    {kind:'photo',media:15,t:clock(14,32),title:'A view from the airfield',desc:'An untimed photo from the day. Its exact place in the flight is unknown.',duration:4},
    {kind:'clip',media:7,t:clock(14,43),title:'Watching the approach',desc:'Untimed exterior film from the airfield; shown here as a visual interlude.',duration:6},
    {kind:'nick',t:clock(14,58,50),title:'The right seat empties',desc:'Nick steps out near the runup. His exact position and exit time are illustrated from the flight sequence.',duration:6},
    {kind:'cockpit',t:clock(15,2,10),title:'Alone in the cockpit',desc:'A timed excerpt from Kat’s own in-flight recording.',duration:12},
    {kind:'cockpit',t:clock(15,9,35),title:'The view from her seat',desc:'A timed excerpt from the cockpit film.',duration:10},
    {kind:'clip',media:11,t:clock(15,16),title:'Across the airfield',desc:'Untimed exterior film from the day; its exact flight moment is unknown.',duration:6},
    {kind:'photo',media:18,t:clock(15,18),title:'An approach remembered',desc:'An untimed still photo from the airfield.',duration:4},
    {kind:'cockpit',t:clock(15,23,15),title:'Back to Oakland',desc:'A timed cockpit excerpt from the final return.',duration:12}
  ];
  const story = d.calls.map((call,i)=>({kind:'radio',call:i,t:call.t,title:radioHighlights[i]?.[0]||`Radio call ${String(i+1).padStart(2,'0')}`,desc:radioHighlights[i]?.[1]||'Hear the original Oakland radio at this point in the flight.'})).concat(interludes).sort((a,b)=>a.t-b.t || (a.kind==='radio'&&b.kind!=='radio'?-1:a.kind!=='radio'&&b.kind==='radio'?1:(a.call??0)-(b.call??0)));
  const markers=$('#timelineMarkers');
  chapters.forEach(c=>{const dot=document.createElement('i');dot.className='timeline-marker'+(c.solo?' solo':'');dot.style.left=((c.t-d.start)/(d.end-d.start)*100)+'%';dot.title=c.time+' '+c.title;markers.appendChild(dot)});
  const callList=$('#callList');
  d.calls.forEach((call,i)=>{const b=document.createElement('button');b.className='call';b.innerHTML=`<span class="call-play">▶</span><span class="call-body"><small>${esc(fmt(call.t))} · RADIO</small><span>${esc(call.text)}</span></span>`;b.addEventListener('click',()=>playCall(i));callList.appendChild(b)});
  const mediaGallery=$('#mediaGallery');
  d.media.forEach((m,i)=>{const b=document.createElement('button');b.className='media-card';b.innerHTML=`<img src="${esc(m.poster||m.src)}" alt="${esc(m.title)}"><div><strong>${m.type==='video'?'▶ ':'▧ '}${esc(m.title)}</strong><small>${m.type==='video'?'Exterior film · '+Math.round(m.duration)+' sec':'Still photograph'}</small></div>`;b.addEventListener('click',()=>openMedia(i));mediaGallery.appendChild(b)});

  const sceneEl=$('#scene');
  const scene=new THREE.Scene(); scene.background=new THREE.Color('#d9e5e8');
  const camera=new THREE.PerspectiveCamera(42,1,.1,1200);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;sceneEl.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x8c9494,1.65));
  const sun=new THREE.DirectionalLight(0xfff0dd,1.2);sun.position.set(-50,110,60);scene.add(sun);
  const mapTexture=new THREE.TextureLoader().load(window.SOLO_MAP_DATA,()=>render());mapTexture.colorSpace=THREE.SRGBColorSpace;
  const bounds={west:-122.245,east:-122.145,south:37.707,north:37.763};
  const dem=window.SOLO_ELEVATION;
  const terrainScale=.0412;
  function groundY(lat,lon){const u=Math.max(0,Math.min(dem.width-1,(lon-bounds.west)/(bounds.east-bounds.west)*(dem.width-1)));const v=Math.max(0,Math.min(dem.height-1,(bounds.north-lat)/(bounds.north-bounds.south)*(dem.height-1)));const x=Math.floor(u),z=Math.floor(v),fx=u-x,fz=v-z;const at=(a,b)=>Math.max(0,dem.values[Math.min(dem.height-1,b)*dem.width+Math.min(dem.width-1,a)])*terrainScale;return (at(x,z)*(1-fx)+at(x+1,z)*fx)*(1-fz)+(at(x,z+1)*(1-fx)+at(x+1,z+1)*fx)*fz}
  const terrainGeometry=new THREE.PlaneGeometry(260,180,dem.width-1,dem.height-1);
  const terrainPositions=terrainGeometry.attributes.position;
  for(let i=0;i<terrainPositions.count;i++)terrainPositions.setZ(i,Math.max(0,dem.values[i])*terrainScale);
  terrainPositions.needsUpdate=true;terrainGeometry.computeVertexNormals();
  const terrain=new THREE.Mesh(terrainGeometry,new THREE.MeshStandardMaterial({map:mapTexture,roughness:1,metalness:0,side:THREE.DoubleSide}));terrain.rotation.x=-Math.PI/2;terrain.position.y=-.35;scene.add(terrain);
  const base=new THREE.Mesh(new THREE.BoxGeometry(260,1.8,180),new THREE.MeshStandardMaterial({color:0xb7c4bd,roughness:1}));base.position.y=-1.45;scene.add(base);
  const rim=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(260,1.8,180)),new THREE.LineBasicMaterial({color:0x748d88,transparent:true,opacity:.65}));rim.position.y=-1.45;scene.add(rim);
  const xyz=(p,yadd=0)=>new THREE.Vector3((p[2]-bounds.west)/(bounds.east-bounds.west)*260-130,Math.max((typeof p[3]==='number'?Math.max(p[3],0):0)/36,groundY(p[1],p[2]))+yadd,(bounds.north-p[1])/(bounds.north-bounds.south)*180-90);
  const vectors=track.map(p=>xyz(p,.35));
  function makeLine(points,color,opacity){const geom=new THREE.BufferGeometry().setFromPoints(points);const line=new THREE.Line(geom,new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));scene.add(line);return line}
  const r28east=xyz([0,37.72481456,-122.20470872,0],.55),r28west=xyz([0,37.73046922,-122.22218006,0],.55);
  makeLine([r28east,r28west],0xffeecc,.92);
  function mapLabel(text,lat,lon){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=72;const ctx=canvas.getContext('2d');ctx.fillStyle='rgba(91,37,47,.9)';ctx.beginPath();ctx.roundRect(4,4,248,64,16);ctx.fill();ctx.fillStyle='#fff8ed';ctx.font='bold 27px Manrope, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,37);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false}));sprite.position.copy(xyz([0,lat,lon,0],3.8));sprite.scale.set(18,5,1);scene.add(sprite)}
  mapLabel('KOAK · 28R',37.7321,-122.2175);mapLabel('COLISEUM',37.7515,-122.2004);
  const split=track.findIndex(p=>p[0]>=clock(14,55));const soloStart=track.findIndex(p=>p[0]>=clock(15,2));
  makeLine(vectors.slice(0,split),0x5b252f,.29);makeLine(vectors.slice(split,soloStart),0xb99a87,.33);makeLine(vectors.slice(soloStart),0xef7556,.42);
  const flown=makeLine(vectors,0xef7556,.98);flown.geometry.setDrawRange(0,1);
  const groundTrace=makeLine(vectors.filter((_,i)=>i%6===0).map(v=>new THREE.Vector3(v.x,.5,v.z)),0xffffff,.35);
  groundTrace.visible=false;
  const pinMat=new THREE.MeshStandardMaterial({color:0x5b252f,emissive:0x5b252f,emissiveIntensity:.25});
  chapters.filter((_,i)=>[0,1,2,4,5,6,7,10].includes(i)).forEach(c=>{const p=nearest(c.t);const pos=xyz(p,.5);const dot=new THREE.Mesh(new THREE.SphereGeometry(c.solo?1.5:.9,12,8),new THREE.MeshStandardMaterial({color:c.solo?0xef7556:0x5b252f,emissive:c.solo?0xef7556:0x5b252f,emissiveIntensity:.35}));dot.position.copy(pos);scene.add(dot)});
  const soloHalo=new THREE.Mesh(new THREE.RingGeometry(2,3,32),new THREE.MeshBasicMaterial({color:0xef7556,transparent:true,opacity:.75,side:THREE.DoubleSide}));soloHalo.rotation.x=-Math.PI/2;soloHalo.position.copy(xyz(nearest(clock(14,58,50)),.9));scene.add(soloHalo);
  const nickCanvas=document.createElement('canvas');nickCanvas.width=128;nickCanvas.height=160;const nc=nickCanvas.getContext('2d');
  nc.fillStyle='#5b252f';nc.beginPath();nc.roundRect(20,98,88,61,24);nc.fill();
  nc.fillStyle='#e77970';nc.beginPath();nc.ellipse(64,67,37,44,0,0,Math.PI*2);nc.fill();
  nc.fillStyle='#24252a';nc.beginPath();nc.moveTo(27,65);nc.bezierCurveTo(20,12,50,7,69,10);nc.bezierCurveTo(109,6,112,39,101,64);nc.lineTo(91,43);nc.bezierCurveTo(77,58,48,56,27,65);nc.fill();
  nc.strokeStyle='#292526';nc.lineWidth=5;nc.lineCap='round';nc.beginPath();nc.moveTo(43,74);nc.lineTo(56,78);nc.moveTo(84,78);nc.lineTo(97,74);nc.stroke();
  nc.fillStyle='#292526';nc.beginPath();nc.arc(52,84,2.7,0,7);nc.arc(89,84,2.7,0,7);nc.fill();nc.strokeStyle='#792d39';nc.lineWidth=3;nc.beginPath();nc.moveTo(55,108);nc.quadraticCurveTo(70,96,84,108);nc.stroke();
  nc.fillStyle='#f7f3ec';nc.font='bold 13px sans-serif';nc.fillText('NICK',46,146);
  const nickTexture=new THREE.CanvasTexture(nickCanvas);const nickSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:nickTexture,transparent:true,depthWrite:false}));nickSprite.position.copy(soloHalo.position).add(new THREE.Vector3(0,10,0));nickSprite.scale.set(12,15,1);scene.add(nickSprite);

  function strut(group,a,b,r,mat){const v1=new THREE.Vector3(...a),v2=new THREE.Vector3(...b),dir=v2.clone().sub(v1);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),8),mat);mesh.position.copy(v1).add(v2).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());group.add(mesh)}
  function makeCessna(){
    const g=new THREE.Group();const cream=new THREE.MeshStandardMaterial({color:0xfffcf2,roughness:.46,metalness:.08});const wine=new THREE.MeshStandardMaterial({color:0x6a313b,roughness:.45});const orange=new THREE.MeshStandardMaterial({color:0xef7556,roughness:.42});const glass=new THREE.MeshStandardMaterial({color:0x2e5964,metalness:.28,roughness:.22});const tire=new THREE.MeshStandardMaterial({color:0x292526,roughness:.8});
    const body=new THREE.Mesh(new THREE.SphereGeometry(.56,18,12),cream);body.scale.set(1,.78,5.6);g.add(body);
    const nose=new THREE.Mesh(new THREE.SphereGeometry(.39,14,10),cream);nose.position.z=-2.9;g.add(nose);
    const cowling=new THREE.Mesh(new THREE.CylinderGeometry(.36,.39,.8,12),cream);cowling.rotation.x=Math.PI/2;cowling.position.z=-2.75;g.add(cowling);
    const windshield=new THREE.Mesh(new THREE.BoxGeometry(.82,.39,.045),glass);windshield.position.set(0,.28,-1.65);windshield.rotation.x=-.22;g.add(windshield);
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(.91,.055,2.8),orange);stripe.position.set(0,-.04,-.8);g.add(stripe);
    const noseStripe=new THREE.Mesh(new THREE.BoxGeometry(.46,.025,1.15),orange);noseStripe.position.set(0,.22,-2.68);g.add(noseStripe);
    for(const side of [-1,1]){
      const wing=new THREE.Mesh(new THREE.BoxGeometry(4.7,.16,1.38),cream);wing.position.set(side*2.5,.77,-.48);wing.rotation.z=side*.045;g.add(wing);
      const tip=new THREE.Mesh(new THREE.BoxGeometry(.55,.19,1.4),orange);tip.position.set(side*4.67,.95,-.48);g.add(tip);
      const wingstripe=new THREE.Mesh(new THREE.BoxGeometry(4.4,.025,.19),wine);wingstripe.position.set(side*2.5,.87,.08);g.add(wingstripe);
      const navLight=new THREE.Mesh(new THREE.SphereGeometry(.11,8,6),new THREE.MeshBasicMaterial({color:side<0?0xff4949:0x5aff8a}));navLight.position.set(side*5.02,.91,-.4);g.add(navLight);
      const window=new THREE.Mesh(new THREE.BoxGeometry(.035,.42,.96),glass);window.position.set(side*.56,.38,-.62);g.add(window);
      strut(g,[side*.42,-.05,.05],[side*2.7,.72,-.15],.045,cream);
      strut(g,[side*.38,-.28,-.15],[side*1.33,-.96,.23],.055,cream);
      const wheel=new THREE.Mesh(new THREE.TorusGeometry(.18,.095,8,16),tire);wheel.position.set(side*1.37,-1.02,.23);wheel.rotation.y=Math.PI/2;g.add(wheel);
      const tail=new THREE.Mesh(new THREE.BoxGeometry(1.75,.1,.52),cream);tail.position.set(side*.94,.23,2.35);g.add(tail);
      const tailTip=new THREE.Mesh(new THREE.BoxGeometry(.26,.11,.53),orange);tailTip.position.set(side*1.75,.23,2.35);g.add(tailTip);
    }
    const finGeometry=new THREE.BufferGeometry();finGeometry.setAttribute('position',new THREE.Float32BufferAttribute([-.05,.2,1.9,-.05,1.55,2.55,-.05,.2,3.05,.05,.2,1.9,.05,1.55,2.55,.05,.2,3.05],3));finGeometry.setIndex([0,1,2,3,5,4]);finGeometry.computeVertexNormals();g.add(new THREE.Mesh(finGeometry,new THREE.MeshStandardMaterial({color:0xfffcf2,side:THREE.DoubleSide})));
    const noseWheel=new THREE.Mesh(new THREE.TorusGeometry(.13,.07,8,16),tire);noseWheel.position.set(0,-.78,-2.15);noseWheel.rotation.y=Math.PI/2;g.add(noseWheel);strut(g,[0,-.34,-2.1],[0,-.8,-2.15],.04,cream);
    const prop=new THREE.Group();const hub=new THREE.Mesh(new THREE.SphereGeometry(.13,12,8),wine);prop.add(hub);const blade=new THREE.Mesh(new THREE.BoxGeometry(.11,2.4,.07),tire);prop.add(blade);prop.position.z=-3.22;g.add(prop);
    g.userData.prop=prop;g.scale.setScalar(1.18);return g;
  }
  const plane=makeCessna();scene.add(plane);
  const stemGeom=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);const stem=new THREE.Line(stemGeom,new THREE.LineDashedMaterial({color:0x5b252f,dashSize:1.4,gapSize:1.2,transparent:true,opacity:.47}));scene.add(stem);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.4,32),new THREE.MeshBasicMaterial({color:0x5b252f,transparent:true,opacity:.24,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.65;scene.add(shadow);
  const routeBounds=vectors.reduce((b,p)=>({minX:Math.min(b.minX,p.x),maxX:Math.max(b.maxX,p.x),minZ:Math.min(b.minZ,p.z),maxZ:Math.max(b.maxZ,p.z)}),{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
  const home={theta:.12,phi:.27,radius:300,target:new THREE.Vector3((routeBounds.minX+routeBounds.maxX)/2,8,(routeBounds.minZ+routeBounds.maxZ)/2)};
  let theta=home.theta,phi=home.phi,radius=home.radius,target=home.target.clone();
  let wantTheta=theta,wantPhi=phi,wantRadius=radius,wantTarget=target.clone(),follow=false,cameraTouched=false;
  const pointers=new Map();let pointerMode='pan',panMode=true;
  $('#panMode').classList.add('active');
  function updateCamera(){camera.position.set(target.x+radius*Math.sin(phi)*Math.sin(theta),target.y+radius*Math.cos(phi),target.z+radius*Math.sin(phi)*Math.cos(theta));camera.lookAt(target);render()}
  function updateCameraFrame(dt){if(follow)wantTarget.set(plane.position.x,8,plane.position.z);const k=1-Math.exp(-Math.min(dt,.05)*9);const moving=Math.abs(wantTheta-theta)+Math.abs(wantPhi-phi)+Math.abs(wantRadius-radius)*.01+wantTarget.distanceTo(target)*.01>.0001;if(!moving)return;theta+=(wantTheta-theta)*k;phi+=(wantPhi-phi)*k;radius+=(wantRadius-radius)*k;target.lerp(wantTarget,k);updateCamera()}
  function fitRadius(){
    let lo=80,hi=950;
    for(let n=0;n<19;n++){
      const test=(lo+hi)/2;
      camera.position.set(home.target.x+test*Math.sin(home.phi)*Math.sin(home.theta),home.target.y+test*Math.cos(home.phi),home.target.z+test*Math.sin(home.phi)*Math.cos(home.theta));
      camera.lookAt(home.target);camera.updateMatrixWorld();
      let fits=true;
      for(let i=0;i<vectors.length;i+=3){const q=vectors[i].clone().project(camera);if(Math.abs(q.x)>.78||Math.abs(q.y)>.76||q.z>1||q.z< -1){fits=false;break}}
      if(fits)hi=test;else lo=test;
    }
    return hi;
  }
  function resize(){const w=sceneEl.clientWidth,h=sceneEl.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();home.radius=fitRadius();if(!cameraTouched){theta=wantTheta=home.theta;phi=wantPhi=home.phi;radius=wantRadius=home.radius;target.copy(home.target);wantTarget.copy(home.target)}updateCamera()}
  new ResizeObserver(resize).observe(sceneEl);
  const groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);const raycaster=new THREE.Raycaster();
  function groundAt(clientX,clientY){const rect=sceneEl.getBoundingClientRect();raycaster.setFromCamera(new THREE.Vector2(((clientX-rect.left)/rect.width)*2-1,-((clientY-rect.top)/rect.height)*2+1),camera);return raycaster.ray.intersectPlane(groundPlane,new THREE.Vector3())}
  function panBy(dx,dy,clientX,clientY){
    let x,z;
    if(clientX!==undefined){const before=groundAt(clientX-dx,clientY-dy),after=groundAt(clientX,clientY);if(before&&after){x=before.x-after.x;z=before.z-after.z}}
    if(x===undefined){const units=2*radius*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.max(1,sceneEl.clientHeight);x=(-dx*Math.cos(theta)-dy*Math.sin(theta))*units;z=(dx*Math.sin(theta)-dy*Math.cos(theta))*units}
    wantTarget.x=THREE.MathUtils.clamp(wantTarget.x+x,-125,125);wantTarget.z=THREE.MathUtils.clamp(wantTarget.z+z,-85,85);
    target.copy(wantTarget);follow=false;cameraTouched=true;$('#followPlane').classList.remove('active');updateCamera();
  }
  function zoomBy(factor,clientX,clientY){cameraTouched=true;const old=wantRadius;wantRadius=THREE.MathUtils.clamp(old*factor,45,950);if(clientX!==undefined&&wantRadius<old){const hit=groundAt(clientX,clientY);if(hit){wantTarget.lerp(new THREE.Vector3(hit.x,8,hit.z),Math.min(.35,1-wantRadius/old));wantTarget.x=THREE.MathUtils.clamp(wantTarget.x,-125,125);wantTarget.z=THREE.MathUtils.clamp(wantTarget.z,-85,85)}}}
  sceneEl.addEventListener('contextmenu',e=>e.preventDefault());
  sceneEl.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});pointerMode=(e.button===2||e.shiftKey)?'orbit':panMode?'pan':'orbit';sceneEl.setPointerCapture(e.pointerId)});
  sceneEl.addEventListener('pointerup',e=>pointers.delete(e.pointerId));sceneEl.addEventListener('pointercancel',e=>pointers.delete(e.pointerId));
  sceneEl.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>=2){const entries=[...pointers.entries()];const a=entries[0],b=entries[1];const previousA=a[0]===e.pointerId?old:a[1],previousB=b[0]===e.pointerId?old:b[1];const oldDistance=Math.hypot(previousA.x-previousB.x,previousA.y-previousB.y);const newDistance=Math.hypot(a[1].x-b[1].x,a[1].y-b[1].y);if(oldDistance>8&&newDistance>8)zoomBy(oldDistance/newDistance);const dx=(a[1].x+b[1].x-previousA.x-previousB.x)/2,dy=(a[1].y+b[1].y-previousA.y-previousB.y)/2;panBy(dx,dy,(a[1].x+b[1].x)/2,(a[1].y+b[1].y)/2)}else if(pointerMode==='pan'&&!e.shiftKey){panBy(e.clientX-old.x,e.clientY-old.y,e.clientX,e.clientY)}else{cameraTouched=true;wantTheta-=(e.clientX-old.x)*.0048;wantPhi=THREE.MathUtils.clamp(wantPhi-(e.clientY-old.y)*.0045,.055,1.35)}});
  sceneEl.addEventListener('wheel',e=>{e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?sceneEl.clientHeight:1);zoomBy(Math.exp(THREE.MathUtils.clamp(delta,-220,220)*.0011),e.clientX,e.clientY)},{passive:false});
  sceneEl.addEventListener('dblclick',()=>{wantTarget.set(plane.position.x,8,plane.position.z);wantRadius=Math.min(wantRadius,125)});
  $('#zoomIn').onclick=()=>zoomBy(.8);$('#zoomOut').onclick=()=>zoomBy(1.25);
  $('#panMode').onclick=()=>{panMode=!panMode;$('#panMode').classList.toggle('active',panMode);$('#panMode').textContent=panMode?'Pan':'Orbit';$('#panMode').setAttribute('aria-label',panMode?'Pan mode active. Click for orbit mode.':'Orbit mode active. Click for pan mode.');$('#sceneHint').textContent=panMode?'Drag to move map · Shift-drag to turn · Scroll to zoom':'Drag to turn · Click Orbit to pan · Scroll to zoom'};
  $('#view3d').onclick=()=>{cameraTouched=true;wantTheta=home.theta;wantPhi=home.phi};$('#viewTop').onclick=()=>{cameraTouched=true;wantTheta=0;wantPhi=.06};
  $('#followPlane').onclick=()=>{follow=!follow;$('#followPlane').classList.toggle('active',follow);if(follow)wantTarget.set(plane.position.x,8,plane.position.z)};
  $('#resetView').onclick=()=>{follow=false;cameraTouched=false;panMode=true;$('#followPlane').classList.remove('active');$('#panMode').classList.add('active');$('#panMode').textContent='Pan';$('#panMode').setAttribute('aria-label','Pan mode active. Click for orbit mode.');$('#sceneHint').textContent='Drag to move map · Shift-drag to turn · Scroll to zoom';wantTheta=home.theta;wantPhi=home.phi;wantRadius=home.radius;wantTarget.copy(home.target)};
  function render(){renderer.render(scene,camera)}
  function nearest(t){let lo=0,hi=track.length-1;while(lo<hi){let mid=(lo+hi)>>1;if(track[mid][0]<t)lo=mid+1;else hi=mid}return track[Math.max(0,Math.min(track.length-1,lo))]}
  function indexAt(t){let lo=0,hi=track.length-1;while(lo<hi){let mid=(lo+hi)>>1;if(track[mid][0]<t)lo=mid+1;else hi=mid}return lo}
  function positionAt(t){const i=indexAt(t);if(i===0)return track[0];const a=track[i-1],b=track[i],r=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]||1)));return [t,a[1]+(b[1]-a[1])*r,a[2]+(b[2]-a[2])*r,(typeof a[3]==='number'?a[3]:0)+((typeof b[3]==='number'?b[3]:0)-(typeof a[3]==='number'?a[3]:0))*r,(a[4]||0)+((b[4]||0)-(a[4]||0))*r,b[5]??a[5]??0,b[6]]}
  function currentChapter(){let c=chapters[0],i=0;chapters.forEach((x,j)=>{if(current>=x.t){c=x;i=j}});return [c,i]}
  const radio=$('#radioPlayer'), cockpit=$('#cockpitVideo'), guideClip=$('#guideClip'), score=$('#scorePlayer');
  $('#guideNick').prepend($('#nickMoment .nick-art svg').cloneNode(true));
  let phase='ready', cueIndex=0, travel=null, endAt=0, timerLeft=0, scoreTarget=0, scoreEnabled=true, cueStarted=false;
  const modelNose=new THREE.Vector3(0,0,-1);
  function setTime(t){
    current=Math.max(d.start,Math.min(d.end,t));
    const p=positionAt(current),v=xyz(p,1.5);plane.position.copy(v);
    const before=xyz(positionAt(Math.max(track[0][0],current-5))),after=xyz(positionAt(Math.min(track[track.length-1][0],current+5)));
    const direction=new THREE.Vector3(after.x-before.x,0,after.z-before.z);
    if(direction.lengthSq()<.03){const heading=THREE.MathUtils.degToRad(p[5]||0);direction.set(Math.sin(heading),0,-Math.cos(heading))}
    plane.quaternion.setFromUnitVectors(modelNose,direction.normalize());plane.userData.prop.rotation.z+=.3;
    const ground=groundY(p[1],p[2]),arr=stem.geometry.attributes.position.array;
    arr[0]=v.x;arr[1]=ground+.15;arr[2]=v.z;arr[3]=v.x;arr[4]=v.y;arr[5]=v.z;
    stem.geometry.attributes.position.needsUpdate=true;stem.computeLineDistances();shadow.position.set(v.x,ground+.18,v.z);shadow.material.opacity=.23-Math.min(v.y/200,.16);
    flown.geometry.setDrawRange(0,Math.max(1,indexAt(current)+1));
    $('#timeline').value=Math.round((current-d.start)/(d.end-d.start)*1000);
    $('#readoutTime').textContent=fmt(current).replace(' PM','');
    $('#readoutAlt').textContent=typeof p[3]==='number'?Math.round(Math.max(0,p[3])).toLocaleString():'—';
    $('#readoutSpeed').textContent=Math.round(p[4]||0);
    $('#flightState').textContent=current<clock(14,29)?'TAXI & DEPARTURE':current<clock(14,55)?'PATTERN WORK · WITH NICK':current<clock(15,2)?'TAXI BACK · THE HANDOFF':current<clock(15,23)?'KAT FLYING SOLO':'FINAL LANDING';
    $('#transportTime').textContent=fmt(current,false)+' · PST';
    const nickVisible=current>=clock(14,56,15);
    $('#nickMoment').hidden=!nickVisible;nickSprite.visible=nickVisible;soloHalo.visible=nickVisible;
    $('#nickCaption').textContent=current>=clock(15,23)?'Kat is back. Nick waits to rejoin her. His exact location is illustrated.':'Nick stepped out; Kat flies this one alone. His exact exit spot is inferred.';
    render();
  }
  function scrollToScene(){$('#explore').scrollIntoView({behavior:'smooth'})}
  function stopMedia(){radio.pause();cockpit.pause();guideClip.pause()}
  function playMusic(){if(!scoreEnabled)return;score.play().catch(()=>{$('#musicToggle').textContent='Music unavailable'})}
  function seekScore(seconds){const forCue=cueIndex;const apply=()=>{if(cueIndex!==forCue||phase!=='playing'||!(score.duration>seconds+2))return;score.volume=0;score.currentTime=seconds;playMusic()};if(score.readyState>=1)apply();else score.addEventListener('loadedmetadata',apply,{once:true})}
  function musicFor(kind){scoreTarget=!scoreEnabled?0:kind==='radio'?.045:kind==='cockpit'?.075:kind==='clip'?.09:kind==='nick'?.43:kind==='travel'?.16:.23;if(['radio','cockpit','clip'].includes(kind))score.volume=Math.min(score.volume,scoreTarget)}
  function showCue(s){
    $('#guideCount').textContent=String(cueIndex+1).padStart(2,'0')+' / '+story.length;
    $('#guideClock').textContent='NOV 28 · '+fmt(s.t,false)+' PST';
    $('#guideTitle').textContent=s.title;$('#guideDescription').textContent=s.desc;
    $('#transportLabel').textContent=s.title;
    $('#guideNext').textContent=story[cueIndex+1]?.title||'The whole story, yours to replay';
    $('#guideProgressFill').style.width=(cueIndex/story.length*100)+'%';
    for(const id of ['guidePlaceholder','guideRadio','guideImage','guideClip','cockpitVideo','guideNick'])$('#'+id).hidden=true;
    const media=d.media[s.media];
    if(s.kind==='radio'){$('#guideRadio').hidden=false;$('#guideTranscript').textContent=d.calls[s.call].text;$('#guideMediaNote').textContent='Original Oakland radio · provider clip end time · transcript may contain errors.'}
    if(s.kind==='photo'){$('#guideImage').hidden=false;$('#guideImage').src=media.src;$('#guideImage').alt=media.title;$('#guideMediaNote').textContent='Untimed airfield photo · exact capture moment unavailable.'}
    if(s.kind==='clip'){$('#guideClip').hidden=false;$('#guideMediaNote').textContent='Untimed exterior film · shown as an interlude, not synchronized to this flight position.'}
    if(s.kind==='cockpit'){$('#cockpitVideo').hidden=false;$('#guideMediaNote').textContent='Timed cockpit film · synchronized to the aircraft track.'}
    if(s.kind==='nick'){$('#guideNick').hidden=false;$('#guideMediaNote').textContent='Playful illustration · Nick’s exact exit time and spot are inferred.'}
  }
  function beginCue(){
    travel=null;phase='playing';cueStarted=true;
    const s=story[cueIndex];setTime(s.t);showCue(s);musicFor(s.kind);playMusic();
    $('#playButton').textContent='Ⅱ';$('#guideStatus').textContent=s.kind==='radio'?'Playing the radio':s.kind==='nick'?'The handoff':'Playing the moment';
    endAt=performance.now()+(s.duration||5)*1000;
    if(s.kind==='nick')seekScore(45)
    if(s.call===29)seekScore(58);if(s.call===57)seekScore(120)
    if(s.kind==='radio'){radio.src=d.calls[s.call].audio;radio.currentTime=0;radio.play().catch(()=>{$('#guideStatus').textContent='Tap Play or Skip to continue';pauseGuide()})}
    if(s.kind==='clip'){guideClip.src=d.media[s.media].src;guideClip.currentTime=0;guideClip.play().catch(()=>{$('#guideStatus').textContent='Tap Play or Skip to continue';pauseGuide()})}
    if(s.kind==='cockpit'){cockpit.currentTime=Math.max(0,s.t-d.cockpitStart);cockpit.play().catch(()=>{$('#guideStatus').textContent='Tap Play or Skip to continue';pauseGuide()})}
  }
  function goToCue(i){
    stopMedia();cueIndex=Math.max(0,Math.min(story.length-1,i));cueStarted=false;phase='travel';
    const s=story[cueIndex];showCue(s);$('#guideStatus').textContent='Flying ahead to '+fmt(s.t,false);
    $('#playButton').textContent='Ⅱ';musicFor('travel');playMusic();
    travel={from:current,to:s.t,start:performance.now(),duration:Math.min(950,Math.max(400,Math.abs(s.t-current)*.35))};
  }
  function nextCue(){if(cueIndex+1<story.length)goToCue(cueIndex+1);else{stopMedia();phase='complete';scoreTarget=.16;setTimeout(()=>{if(phase==='complete'){scoreTarget=0;setTimeout(()=>score.pause(),1800)}},3000);$('#guideProgressFill').style.width='100%';$('#guideStatus').textContent='The whole flight, in moments';$('#guideNext').textContent='Replay from the first call';$('#playButton').textContent='↻'}}
  function pauseGuide(){if(phase!=='playing'&&phase!=='travel')return;timerLeft=Math.max(0,endAt-performance.now());stopMedia();score.pause();phase='paused';travel=null;$('#playButton').textContent='▶';$('#guideStatus').textContent='Paused · Play or skip'}
  function toggleGuide(){if(phase==='playing'||phase==='travel'){pauseGuide();return}if(phase==='complete'){goToCue(0);return}if(phase==='paused'&&cueStarted){phase='playing';endAt=performance.now()+timerLeft;$('#playButton').textContent='Ⅱ';$('#guideStatus').textContent='Playing the moment';playMusic();const s=story[cueIndex];if(s.kind==='radio')radio.play().catch(()=>{});if(s.kind==='clip')guideClip.play().catch(()=>{});if(s.kind==='cockpit')cockpit.play().catch(()=>{});return}goToCue(cueIndex)}
  $('#startStory').onclick=()=>{scrollToScene();goToCue(0)};
  $('#jumpSolo').onclick=()=>{scrollToScene();goToCue(story.findIndex(s=>s.call===29))};
  $('#playButton').onclick=toggleGuide;
  $('#previousMoment').onclick=()=>goToCue(Math.max(0,cueIndex-1));
  $('#skipMoment').onclick=nextCue;
  $('#timeline').oninput=e=>{pauseGuide();setTime(d.start+(+e.target.value/1000)*(d.end-d.start));cueIndex=story.reduce((best,s,i)=>Math.abs(s.t-current)<Math.abs(story[best].t-current)?i:best,0);cueStarted=false;showCue(story[cueIndex]);$('#guideStatus').textContent='At '+fmt(current,false)+' · Play nearest moment'};
  $('#musicToggle').onclick=()=>{scoreEnabled=!scoreEnabled;$('#musicToggle').textContent=scoreEnabled?'♫ Music on':'♫ Music off';if(scoreEnabled){musicFor(phase==='playing'?story[cueIndex].kind:'travel');if(phase==='playing'||phase==='travel')playMusic()}else{scoreTarget=0;score.pause()}};
  radio.addEventListener('ended',()=>{if(phase==='playing'&&story[cueIndex].kind==='radio')nextCue()});
  guideClip.addEventListener('ended',()=>{if(phase==='playing'&&story[cueIndex].kind==='clip')nextCue()});
  cockpit.addEventListener('timeupdate',()=>{if(phase==='playing'&&story[cueIndex].kind==='cockpit')setTime(d.cockpitStart+cockpit.currentTime)});
  function playCall(i){pauseGuide();activeCall=i;document.querySelectorAll('.call').forEach((el,j)=>el.classList.toggle('active',i===j));setTime(d.calls[i].t);radio.src=d.calls[i].audio;radio.play().catch(()=>{});document.querySelectorAll('.call')[i]?.scrollIntoView({block:'nearest'})}
  $('#archiveVideo').addEventListener('play',()=>{pauseGuide();radio.pause()});
  function openMedia(i){pauseGuide();const m=d.media[i],inner=$('#mediaDialogInner');inner.replaceChildren();const el=document.createElement(m.type==='video'?'video':'img');el.src=m.src;if(m.type==='video'){el.controls=true;el.autoplay=true;el.playsInline=true}inner.appendChild(el);const p=document.createElement('p');p.textContent=m.type==='video'?`${m.title} · ${Math.round(m.duration)} sec · Original capture time unavailable (file export: ${m.exported||'unknown'})`:`${m.title} · Capture time unavailable`;inner.appendChild(p);$('#mediaDialog').showModal()}
  $('#notesButton').onclick=()=>$('#notesDialog').showModal();$('#notesFooter').onclick=()=>$('#notesDialog').showModal();document.querySelectorAll('dialog .dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog').forEach(el=>el.addEventListener('click',e=>{if(e.target===el)el.close()}));$('#mediaDialog').addEventListener('close',()=>{const v=$('#mediaDialog video');if(v)v.pause()});
  document.addEventListener('keydown',e=>{if(e.target.closest('dialog')||['INPUT','SELECT'].includes(document.activeElement.tagName))return;if(e.key==='ArrowRight'){nextCue();e.preventDefault()}if(e.key==='ArrowLeft'){goToCue(Math.max(0,cueIndex-1));e.preventDefault()}if(e.code==='Space'){toggleGuide();e.preventDefault()}});
  function animate(now){
    const dt=lastFrame?(now-lastFrame)/1000:.016;lastFrame=now;
    if(phase==='travel'&&travel){const u=Math.min(1,(now-travel.start)/travel.duration),ease=1-Math.pow(1-u,3);setTime(travel.from+(travel.to-travel.from)*ease);if(u>=1)beginCue()}
    if(phase==='playing'&&['photo','nick','clip','cockpit'].includes(story[cueIndex].kind)&&now>=endAt)nextCue();
    if(scoreEnabled&&!score.paused){score.volume+=(scoreTarget-score.volume)*Math.min(1,dt*3.4);if(score.volume<.001)score.volume=0}
    const beat=1+.15*(.5+.5*Math.sin(now/135));if(nickSprite.visible){nickSprite.scale.set(12*beat,15*beat,1);soloHalo.material.opacity=.42+.3*(.5+.5*Math.sin(now/170));render()}
    updateCameraFrame(dt);requestAnimationFrame(animate);
  }
  setTime(d.start);showCue(story[0]);resize();requestAnimationFrame(animate);
})();
