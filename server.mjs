import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,join,normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('.',import.meta.url));
const API_KEY=process.env.OPENAI_API_KEY||'';
const MODEL=process.env.OPENAI_MODEL||'gpt-5.2';
const PORT=Number(process.env.PORT||8787);
const photoSchema={type:'object',additionalProperties:false,required:['issueDetected','photoQuality','suggestions','visibleEvidence','limitations','safetyEscalation'],properties:{issueDetected:{type:'boolean'},photoQuality:{type:'object',additionalProperties:false,required:['usable','brightness','focus','framing','feedback'],properties:{usable:{type:'boolean'},brightness:{type:'string',enum:['good','dark','bright','unknown']},focus:{type:'string',enum:['good','soft','poor','unknown']},framing:{type:'string',enum:['good','too_close','too_far','unknown']},feedback:{type:'string'}}},suggestions:{type:'array',maxItems:3,items:{type:'object',additionalProperties:false,required:['title','classification','description','recommendation','location','confidence'],properties:{title:{type:'string'},classification:{type:'string',enum:['Satisfactory','Monitor','Repair','Safety','Not Inspected','Inaccessible']},description:{type:'string'},recommendation:{type:'string'},location:{type:'string'},confidence:{type:'string',enum:['high','medium','low']}}}},visibleEvidence:{type:'array',items:{type:'string'}},limitations:{type:'array',items:{type:'string'}},safetyEscalation:{type:'boolean'}}};
const agentSchema = {
  type: 'object', additionalProperties: false,
  required: ['answer','confidence','evidence','proposedFields','action'],
  properties: {
    answer: {type:'string'},
    confidence: {type:'string', enum:['high','medium','low','insufficient']},
    evidence: {type:'array', items:{type:'string'}},
    proposedFields: {
      type:'array', items:{
        type:'object', additionalProperties:false,
        required:['key','label','value','basis','confidence'],
        properties:{
          key:{type:'string'}, label:{type:'string'}, value:{type:'string'},
          basis:{type:'string'}, confidence:{type:'string',enum:['high','medium','low']}
        }
      }
    },
    action: {
      type:'object', additionalProperties:false,
      required:['type','target','requiresConfirmation'],
      properties:{
        type:{type:'string',enum:['none','navigate','propose_field_values','open_report_preview','list_incomplete','create_draft_finding']},
        target:{type:'string'}, requiresConfirmation:{type:'boolean'}
      }
    }
  }
};
const send=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>25_000_000)throw Object.assign(new Error('Request too large'),{status:413})}return JSON.parse(s||'{}')}
async function responseJSON({instructions,input,schema,name}){if(!API_KEY)throw Object.assign(new Error('APAI Intelligence is not configured on the server.'),{status:503});const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,instructions,input,text:{format:{type:'json_schema',name,strict:true,schema}}})});const raw=await r.text();if(!r.ok)throw Object.assign(new Error(`AI provider error (${r.status})`),{status:502,detail:raw.slice(0,800)});const d=JSON.parse(raw);const text=d.output_text||d.output?.flatMap(x=>x.content||[]).find(x=>x.type==='output_text')?.text;if(!text)throw new Error('AI provider returned no structured result');return JSON.parse(text)}
async function analyzePhoto(p){return responseJSON({name:'apai_photo_analysis',schema:photoSchema,instructions:'You are APAI Visual Intelligence assisting a licensed property inspector. Analyze only visible evidence. Never diagnose concealed conditions, claim causation, invent dimensions, confirm mold, call a crack structural, assert code violations, or state active leakage unless directly verified in supplied context. Use neutral professional wording and state limitations. The inspector must approve all suggestions.',input:[{role:'user',content:[{type:'input_text',text:JSON.stringify({area:p.area,component:p.component,item:p.item,location:p.location,inspectorMemory:p.memory||[],request:'Analyze this inspection photo and return evidence-based suggestions.'})},{type:'input_image',image_url:p.image,detail:'high'}]}]})}
async function agent(p){const ctx=p.context||{};return responseJSON({name:'apai_agent_answer',schema:agentSchema,instructions:`You are APAI Intelligence, an app-wide assistant for property inspectors. The user-selected call sign is ${ctx.settings?.agentCallSign||'Watson'}. Answer from supplied project/app context only unless clearly explaining general app usage. Never invent inspection facts, quantities, prices, causes, code conclusions, product specifications, or field values. If evidence is insufficient, say so. For field filling, only propose values supported by explicit project data and describe the basis. Never directly apply, delete, finalize, classify, or estimate without inspector confirmation. Be concise and field-friendly.`,input:[{role:'user',content:[{type:'input_text',text:JSON.stringify({question:p.question,appContext:ctx,allowedActions:p.allowedActions||[]})}]}]})}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.txt':'text/plain; charset=utf-8'};
async function serve(req,res){let path=decodeURIComponent((req.url||'/').split('?')[0]);if(path==='/')path='/inspect-app/index.html';const f=normalize(join(ROOT,path));if(!f.startsWith(ROOT))return send(res,403,{error:'Forbidden'});try{const st=await stat(f);if(st.isDirectory())return serve({...req,url:path.replace(/\/$/,'')+'/index.html'},res);const b=await readFile(f);res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'});res.end(b)}catch{return send(res,404,{error:'Not found'})}}
const server=http.createServer(async(req,res)=>{try{if(req.method==='GET'&&req.url==='/api/health')return send(res,200,{ok:true,service:'APAI Intelligence',configured:Boolean(API_KEY),model:MODEL});if(req.method==='POST'&&req.url==='/api/analyze-photo')return send(res,200,await analyzePhoto(await body(req)));if(req.method==='POST'&&req.url==='/api/agent')return send(res,200,await agent(await body(req)));return serve(req,res)}catch(e){send(res,e.status||500,{error:e.message,detail:e.detail})}});
server.listen(PORT,()=>console.log(`APAI Intelligence server running at http://localhost:${PORT}`));
