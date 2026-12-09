import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

const canvas=document.querySelector("#avatarCanvas");
if(canvas){
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(34,1,.1,100);
 camera.position.set(0,1.15,5.8);
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.shadowMap.enabled=true;
 const hemi=new THREE.HemisphereLight(0xb8f4ff,0x201038,2.1);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(3,5,5);scene.add(key);
 const rim=new THREE.PointLight(0x27eaff,30,10);rim.position.set(-3,2,1);scene.add(rim);
 const pink=new THREE.PointLight(0xff35c9,24,9);pink.position.set(3,1,-2);scene.add(pink);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(1.35,64),new THREE.MeshBasicMaterial({color:0x1bdfff,transparent:true,opacity:.12}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-1.15;scene.add(floor);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1.05,.018,8,90),new THREE.MeshBasicMaterial({color:0x3deeff}));
 ring.rotation.x=Math.PI/2;ring.position.y=-1.08;scene.add(ring);
 let hero,drag=false,lastX=0,rot=0;
 const mat=(color,metal=0,rough=.35)=>new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough});
 function buildHero(kind="fox"){
   if(hero)scene.remove(hero);
   hero=new THREE.Group();scene.add(hero);
   const bodyMat=mat(kind==="panda"?0xf2f4ff:kind==="frog"?0x69e88b:kind==="cat"?0x9da9c8:0xff914d,.35);
   const dark=mat(0x202344,.45),glow= new THREE.MeshStandardMaterial({color:0x4df5ff,emissive:0x12aaff,emissiveIntensity:1.7,metalness:.4});
   const white=mat(0xffffff,.05);
   function ball(parent,x,y,z,sx,sy,sz,m){const o=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
   function cone(parent,x,y,z,r,h,m,rx=0){const o=new THREE.Mesh(new THREE.ConeGeometry(r,h,32),m);o.position.set(x,y,z);o.rotation.x=rx;parent.add(o);return o;}
   ball(hero,0,-.35,0,.58,.68,.43,bodyMat);
   ball(hero,0,.48,0,.66,.62,.52,bodyMat);
   ball(hero,-.24,-.92,.02,.2,.32,.22,dark);ball(hero,.24,-.92,.02,.2,.32,.22,dark);
   ball(hero,-.68,-.28,0,.18,.43,.2,bodyMat).rotation.z=-.4;
   ball(hero,.68,-.28,0,.18,.43,.2,bodyMat).rotation.z=.4;
   ball(hero,-.23,.52,.45,.13,.17,.07,white);ball(hero,.23,.52,.45,.13,.17,.07,white);
   ball(hero,-.23,.52,.51,.065,.09,.035,dark);ball(hero,.23,.52,.51,.065,.09,.035,dark);
   ball(hero,0,.27,.51,.11,.07,.06,mat(0x24203c));
   ball(hero,0,-.05,.445,.27,.08,.025,glow);
   if(kind==="fox"||kind==="cat"){cone(hero,-.39,1.05,0,.25,.65,bodyMat,-.12);cone(hero,.39,1.05,0,.25,.65,bodyMat,.12);}
   if(kind==="panda"){ball(hero,-.55,.84,0,.23,.23,.18,dark);ball(hero,.55,.84,0,.23,.23,.18,dark);}
   if(kind==="frog"){ball(hero,-.3,1.0,.08,.22,.22,.2,bodyMat);ball(hero,.3,1.0,.08,.22,.22,.2,bodyMat);}
   // floating shoulder armor and luminous chest core
   ball(hero,-.52,-.2,.04,.23,.18,.24,glow);ball(hero,.52,-.2,.04,.23,.18,.24,glow);
   const core=ball(hero,0,-.28,.47,.16,.16,.08,glow);core.userData.pulse=true;
   hero.position.y=-.05;
 }
 const avatars={"🦊":"fox","🐼":"panda","🐸":"frog","🐱":"cat","🐯":"fox","🐰":"cat","🐻":"panda","🐵":"frog","🐧":"panda","🦄":"cat","🐲":"fox","🐙":"frog"};
 buildHero("fox");
 function resize(){const w=canvas.clientWidth||400,h=canvas.clientHeight||220;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 new ResizeObserver(resize).observe(canvas.parentElement);resize();
 canvas.addEventListener("pointerdown",e=>{drag=true;lastX=e.clientX;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener("pointermove",e=>{if(drag){rot+=(e.clientX-lastX)*.012;lastX=e.clientX;}});
 canvas.addEventListener("pointerup",()=>drag=false);canvas.addEventListener("pointercancel",()=>drag=false);
 window.setNeonAvatar=emoji=>buildHero(avatars[emoji]||"fox");
 const clock=new THREE.Clock();
 function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();if(hero){hero.rotation.y=rot+Math.sin(t*.6)*.08;hero.position.y=-.05+Math.sin(t*1.7)*.09;}ring.rotation.z=t*.25;renderer.render(scene,camera);}
 animate();
}
