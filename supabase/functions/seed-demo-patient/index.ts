import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { requireAdmin } from '../_shared/caller-auth.ts';
import { prepareSpec } from './spec.ts';
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST') return respond({error:'Método não permitido'},405);
  const auth=await requireAdmin(req,corsHeaders); if(auth instanceof Response) return auth;
  if(Number(req.headers.get('content-length')??0)>2_000_000) return respond({error:'Especificação muito grande'},413);
  try {
    const raw=await req.text(); if(raw.length>2_000_000) return respond({error:'Especificação muito grande'},413);
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const prepared=prepareSpec(JSON.parse(raw),today);
    const url=Deno.env.get('SUPABASE_URL'); const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!url || !service) return respond({error:'Serviço indisponível'},503);
    const db=createClient(url,service,{auth:{persistSession:false}});
    const access=await db.rpc('can_manage_demo_patients',{_actor:auth.userId,_clinic:prepared.clinic_id});
    if(access.error || access.data!==true) return respond({error:'Acesso restrito ao administrador da vitrine'},403);
    const {data,error}=await db.rpc('seed_demo_patient',{_actor:auth.userId,_clinic:prepared.clinic_id,_bundle:prepared.bundle});
    if(error) return respond({error:error.message},409);
    return respond({...data,skipped:prepared.skipped});
  } catch(error) { return respond({error:error instanceof Error?error.message:'Especificação inválida'},400); }
});
