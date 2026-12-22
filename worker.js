
// Hastri Games API - Cloudflare Worker + D1 (binding name: DB)
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization'};
const json=(o,st=200)=>new Response(JSON.stringify(o),{status:st,headers:{'Content-Type':'application/json',...cors}});
async function hash(pw,salt){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pw));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const token=()=>crypto.randomUUID()+crypto.randomUUID();
async function userFrom(req,env){const t=(req.headers.get('Authorization')||'').replace('Bearer ','');if(!t)return null;const r=await env.DB.prepare('SELECT username FROM sessions WHERE token=?').bind(t).first();return r?r.username:null}
const rowToGame=r=>({id:r.id,t:r.title,publisher:r.publisher,publisherDisplay:r.publisher_display,cat:r.cat,gameMode:r.game_mode,dimension:r.dimension,screen:r.screen,maturity:r.maturity,desc:r.description,image:r.image,screenshot:r.screenshot,html:r.html,createdAt:r.created_at,baseLikes:r.base_likes||0});
export default{async fetch(req,env){
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 const url=new URL(req.url),path=url.pathname;
 try{
  if(path==='/api/auth/signup'&&req.method==='POST'){
   const{username,displayName,password}=await req.json();
   if(!username||!password||password.length<4)return json({error:'Username and password (4+) required'},400);
   const exists=await env.DB.prepare('SELECT username FROM users WHERE username=?').bind(username).first();
   if(exists)return json({error:'Username taken'},409);
   const salt=crypto.randomUUID();
   await env.DB.prepare('INSERT INTO users(username,display_name,salt,pass_hash,created_at) VALUES(?,?,?,?,?)').bind(username,displayName||username,salt,await hash(password,salt),Date.now()).run();
   const t=token();await env.DB.prepare('INSERT INTO sessions(token,username,created_at) VALUES(?,?,?)').bind(t,username,Date.now()).run();
   return json({token:t,username,displayName:displayName||username});
  }
  if(path==='/api/auth/login'&&req.method==='POST'){
   const{username,password}=await req.json();
   const u=await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
   if(!u||u.pass_hash!==await hash(password||'',u.salt))return json({error:'Wrong username or password'},401);
   const t=token();await env.DB.prepare('INSERT INTO sessions(token,username,created_at) VALUES(?,?,?)').bind(t,username,Date.now()).run();
   return json({token:t,username,displayName:u.display_name});
  }
  if(path==='/api/games'&&req.method==='GET'){
   const{results}=await env.DB.prepare('SELECT id,title,publisher,publisher_display,cat,game_mode,dimension,screen,maturity,description,image,screenshot,created_at,base_likes FROM games ORDER BY created_at DESC LIMIT 100').all();
   return json({games:results.map(r=>rowToGame({...r,html:null}))});
  }
  const m=path.match(/^\/api\/games\/([^/]+)$/);
  if(m&&req.method==='GET'){
   const r=await env.DB.prepare('SELECT * FROM games WHERE id=?').bind(decodeURIComponent(m[1])).first();
   return r?json({game:rowToGame(r)}):json({error:'Game not found'},404);
  }
  if(path==='/api/games'&&req.method==='POST'){
   const me=await userFrom(req,env);if(!me)return json({error:'Login required'},401);
   const g=await req.json();
   if(!g.t||!g.html)return json({error:'Title and game file required'},400);
   if(g.html.length>1500000)return json({error:'Game file too big (max 1.5MB for now)'},413);
   const id=g.id||('g_'+Date.now()+'_'+Math.floor(Math.random()*9999));
   await env.DB.prepare(`INSERT INTO games(id,title,publisher,publisher_display,cat,game_mode,dimension,screen,maturity,description,image,screenshot,html,created_at,base_likes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)
     ON CONFLICT(id) DO UPDATE SET title=excluded.title,cat=excluded.cat,game_mode=excluded.game_mode,dimension=excluded.dimension,screen=excluded.screen,maturity=excluded.maturity,description=excluded.description,image=excluded.image,screenshot=excluded.screenshot,html=excluded.html WHERE games.publisher=excluded.publisher`)
    .bind(id,g.t,me,g.publisherDisplay||me,g.cat||'',g.gameMode||'',g.dimension||'',g.screen||'',g.maturity||'',g.desc||'',g.image||'',g.screenshot||'',g.html,g.createdAt||Date.now()).run();
   return json({ok:true,id});
  }
  if(m&&req.method==='DELETE'){
   const me=await userFrom(req,env);if(!me)return json({error:'Login required'},401);
   await env.DB.prepare('DELETE FROM games WHERE id=? AND publisher=?').bind(decodeURIComponent(m[1]),me).run();
   return json({ok:true});
  }
  return json({error:'Not found'},404);
 }catch(e){return json({error:String(e.message||e)},500)}
}};
