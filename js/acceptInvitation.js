import {supabase} from './supabase.js';
const message=document.getElementById('message'),form=document.getElementById('passwordForm');
try{
 if(!supabase)throw new Error('No se pudo conectar con Nexa.');
 const{data,error}=await supabase.auth.getUser();
 if(error||!data.user)throw new Error('La invitación venció o no es válida. Solicita una nueva invitación al administrador.');
 message.textContent='Tu invitación está lista.';document.getElementById('setup').hidden=false;
}catch(e){message.textContent=e.message;}
form.addEventListener('submit',async e=>{
 e.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{const password=document.getElementById('password').value;if(password!==document.getElementById('repeat').value)throw new Error('Las contraseñas no coinciden.');
 const{error}=await supabase.auth.updateUser({password,data:{must_change_password:false}});if(error)throw new Error('No se pudo guardar la contraseña. Revisa los requisitos o solicita una nueva invitación.');
 form.reset();location.assign('/portal/index.html');
 }catch(e){message.textContent=e.message;}finally{button.disabled=false;}
});
