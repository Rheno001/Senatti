import env from '../config/env.js';
const base='https://api.paystack.co';
async function call(path,options={}){if(!env.PAYSTACK_SECRET_KEY || (!env.PAYSTACK_SECRET_KEY.startsWith('sk_test_') && !env.PAYSTACK_SECRET_KEY.startsWith('sk_live_'))){const e=new Error('Paystack credentials are required.');e.statusCode=503;throw e;}const r=await fetch(base+path,{...options,headers:{Authorization:`Bearer ${env.PAYSTACK_SECRET_KEY}`,'Content-Type':'application/json',...(options.headers||{})}});const j=await r.json().catch(()=>null);if(!r.ok||!j?.status){const e=new Error(j?.message||'Paystack request failed.');e.statusCode=502;throw e;}return j.data;}
export const initializePaystack=data=>call('/transaction/initialize',{method:'POST',body:JSON.stringify(data)});
export const verifyPaystack=reference=>call(`/transaction/verify/${encodeURIComponent(reference)}`);
export const refundPaystack=reference=>call('/refund',{method:'POST',body:JSON.stringify({transaction:reference})});
