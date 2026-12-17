import crypto from "node:crypto";

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const sign = (v, secret) => crypto.createHmac("sha256", secret).update(v).digest("base64url");
const make = (payload, secret) => { const body=b64(payload); return body+"."+sign(body,secret); };
const verify = (value, secret) => { const [body,sig]=String(value||"").split("."); if(!body||!sig||sign(body,secret)!==sig) return null; try{return JSON.parse(Buffer.from(body,"base64url").toString());}catch{return null;} };
const base = (req) => process.env.OAUTH_ISSUER || "https://backblaze-b2-gpt-ak-dev-studio1.vercel.app";
const html = (s) => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const bodyOf = (req) => {
 if (req.body && typeof req.body === "object") return req.body;
 if (typeof req.body === "string") {
  try { return JSON.parse(req.body); } catch {}
  try { return Object.fromEntries(new URLSearchParams(req.body)); } catch {}
 }
 return {};
};
export default async function handler(req,res){
 const issuer=base(req), secret=process.env.MCP_ACCESS_TOKEN;
 const path="/"+(req.query?.route || (req.url||"").split("?")[0].split("/").pop());
 if(!secret){res.status(500).json({error:"server_configuration_error"});return;}
 if(path==="/resource" || path.endsWith("/.well-known/oauth-protected-resource")){
  res.setHeader("Cache-Control","no-store"); return res.json({resource:issuer,authorization_servers:[issuer],scopes_supported:["mcp"]});
 }
 if(path==="/metadata" || path.endsWith("/.well-known/oauth-authorization-server")){
  res.setHeader("Cache-Control","no-store"); return res.json({issuer,authorization_endpoint:issuer+"/oauth/authorize",token_endpoint:issuer+"/oauth/token",registration_endpoint:issuer+"/oauth/register",response_types_supported:["code"],grant_types_supported:["authorization_code"],code_challenge_methods_supported:["S256"],token_endpoint_auth_methods_supported:["none"],scopes_supported:["mcp"]});
 }
 if(path.endsWith("/register")){
  if(req.method!=="POST")return res.status(405).json({error:"method_not_allowed"});
  const b=req.body||{}; if(!Array.isArray(b.redirect_uris)||!b.redirect_uris.length)return res.status(400).json({error:"invalid_client_metadata"});
  const id=crypto.randomUUID(); return res.status(201).json({client_id:id,client_name:b.client_name||"MCP Client",redirect_uris:b.redirect_uris,token_endpoint_auth_method:"none"});
 }
 if(path.endsWith("/authorize")){
  const q=req.query||{}; if(req.method==="POST"){
   const b=req.body||{}; if(b.mcp_token!==secret)return res.status(401).send("Invalid server access token. Please try again.");
   const client=String(b.client_id||""), redirect=String(b.redirect_uri||"");
   if(!client||!redirect||!String(b.state||""))return res.status(400).send("Missing OAuth parameters.");
   const code=make({client,redirect,exp:Date.now()+300000,nonce:crypto.randomUUID()},secret);
   return res.redirect(302,redirect+(redirect.includes("?")?"&":"?")+"code="+encodeURIComponent(code)+"&state="+encodeURIComponent(b.state));
  }
  if(!q.client_id||!q.redirect_uri||!q.state)return res.status(400).send("Missing OAuth parameters.");
  res.setHeader("Content-Type","text/html; charset=utf-8");
  return res.status(200).send(`<!doctype html><meta name="viewport" content="width=device-width"><title>Authorize Backblaze B2 MCP</title><main style="font:16px system-ui;max-width:480px;margin:50px auto;padding:20px"><h2>Connect Backblaze B2 MCP</h2><p>Enter your private MCP access token to approve this ChatGPT connection. The token is checked server-side and is not shown to ChatGPT.</p><form method="post"><input type="hidden" name="client_id" value="${html(q.client_id)}"><input type="hidden" name="redirect_uri" value="${html(q.redirect_uri)}"><input type="hidden" name="state" value="${html(q.state)}"><label>Server access token</label><input name="mcp_token" type="password" required autocomplete="current-password" style="display:block;width:100%;padding:12px;margin:10px 0 20px;box-sizing:border-box"><button style="padding:12px 20px">Approve connection</button></form></main>`);
 }
 if(path.endsWith("/token")){
  if(req.method!=="POST")return res.status(405).json({error:"method_not_allowed"});
  const b=req.body||{}, p=verify(b.code,secret);
  if(!p||p.exp<Date.now()||p.client!==b.client_id||p.redirect!==b.redirect_uri||b.grant_type!=="authorization_code")return res.status(400).json({error:"invalid_grant"});
  return res.json({access_token:secret,token_type:"Bearer",expires_in:86400,scope:"mcp"});
 }
 return res.status(404).json({error:"not_found"});
}
