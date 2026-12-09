import {normalizeDemoConfig} from '../../demos/shared/demo-config.js';
const TABLE='immersive_demos';
let clientPromise;
async function client(){
  if(!clientPromise)clientPromise=(async()=>{
    if(!window.supabase?.createClient)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/js/vendor/supabase-js.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('No se pudo cargar la conexión con Nexa Hub.'));document.head.append(script);});
    const {supabase}=await import('./supabaseClient.js');if(!supabase)throw new Error('No se pudo conectar con Nexa Hub.');return supabase;
  })();
  return clientPromise;
}
export async function currentDemoEditor(){
  const db=await client();const {data,error}=await db.auth.getUser();if(error||!data?.user)throw new Error('Inicia sesión en Nexa Hub para editar las demos.');
  const {data:profile,error:profileError}=await db.from('profiles').select('id,role,is_active').eq('id',data.user.id).maybeSingle();
  if(profileError)throw profileError;if(!profile||!['owner','admin'].includes(profile.role)||profile.is_active===false)throw new Error('Tu cuenta no tiene acceso a las presentaciones.');
  return {db,profile};
}
export async function listMyDemos(){const {db,profile}=await currentDemoEditor();const {data,error}=await db.from(TABLE).select('id,name,slug,is_published,updated_at,version').eq('created_by',profile.id).order('updated_at',{ascending:false});if(error)throw error;return data||[];}
export async function getMyDemo(id){const {db,profile}=await currentDemoEditor();const {data,error}=await db.from(TABLE).select('id,name,slug,config,is_published,version,updated_at').eq('id',id).eq('created_by',profile.id).maybeSingle();if(error)throw error;return data;}
export async function loadPublicDemo(slug){const db=await client();const {data,error}=await db.from(TABLE).select('name,config').eq('slug',slug).eq('is_published',true).maybeSingle();if(error)throw error;return data?{...data,config:normalizeDemoConfig(data.config)}:null;}
export async function saveDemo({id,name,slug,config,is_published,version}){
  const {db,profile}=await currentDemoEditor();
  name=String(name||'').trim().slice(0,100);slug=String(slug||'').trim().toLowerCase();
  if(!name)throw new Error('Ponle un nombre a la presentación.');
  if(!/^[a-z0-9][a-z0-9-]{2,69}$/.test(slug))throw new Error('El enlace debe tener de 3 a 70 letras minúsculas, números o guiones.');
  const payload={name,slug,config:normalizeDemoConfig(config),is_published:!!is_published};
  let query;
  if(id)query=db.from(TABLE).update(payload).eq('id',id).eq('created_by',profile.id).eq('version',version);
  else query=db.from(TABLE).insert({...payload,template:'automotive',created_by:profile.id});
  const {data,error}=await query.select('id,name,slug,config,is_published,version,updated_at').maybeSingle();
  if(error){if(error.code==='23505')throw new Error('Ese enlace ya existe. Elige otro nombre para el enlace.');throw error;}
  if(!data)throw new Error('La presentación cambió en otra ventana. Vuelve a abrirla antes de guardar.');
  return data;
}
export async function removeDemo(id){const {db,profile}=await currentDemoEditor();const {data,error}=await db.from(TABLE).delete().eq('id',id).eq('created_by',profile.id).select('id');if(error)throw error;if(!data?.length)throw new Error('No se pudo eliminar la presentación.');}
export function sharedDemoUrl(slug){const url=new URL('/demos/concesionario/',location.origin);url.searchParams.set('demo',slug);return url.href;}
