const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),ts=require("typescript");
const sharp=require("sharp");
function load(file,deps={},env={}) {
  const module={exports:{}};
  const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext("(function(require,module,exports){"+code+"\n})",{
    Buffer,TextDecoder,URL,URLSearchParams,Request,Response,AbortSignal,
    process:{env},fetch:deps.fetch,console:{info(){},error(){}},
  })((key)=>key==="server-only"?{}:deps[key]??require(key),module,module.exports);
  return module.exports;
}
const signing="s".repeat(64);
const emailTemplate=load("src/lib/briefing-email.ts");
class FatalError extends Error {}
class RetryableError extends Error { constructor(message,options){super(message);this.retryAfter=options?.retryAfter;} }
function setup() {
  const id="7725720000000721630",leadId="7725720000000715005";
  const leads=[{id:leadId,Email:"reader@example.com",First_Name:"William",Newsletter_Status:"Subscribed",Newsletter_Consent:true,Email_Opt_Out:false}];
  const state={campaign:null,sends:[],statusCodes:[],crmReads:0};
  const sql=async(strings,...values)=>{
    const query=strings.join("?");
    if(query.includes("to_char"))return[{title:"An industry update",description:"The latest briefing",date_string:"2026-12-24",slug:"industry-update",image:"https://demo.public.blob.vercel-storage.com/banner.webp",newsletter_campaign:state.campaign}];
    if(query.startsWith("SELECT"))return[{newsletter_campaign:state.campaign}];
    if(query.includes("ARRAY['deliveries'")){state.campaign.deliveries[values[0]]=JSON.parse(values[1]);return[];}
    if(query.includes("'{status}'")){state.campaign.status=JSON.parse(values[0]);return[];}
    if(query.includes("newsletter_campaign=")){if(!state.campaign)state.campaign=JSON.parse(values[0]);return[];}
    throw new Error("Unexpected SQL "+query);
  };
  const api=load("src/lib/newsletter-campaign.ts",{
    "@neondatabase/serverless":{neon:()=>sql},
    workflow:{FatalError,RetryableError},
    "./zoho-event-publisher":{
      assertDemoPublishingConfig(){},verifyDemoOrganization:async()=>{},
      websiteUrl:(slug)=>"https://auxilee-automation-demo.vercel.app/news-events/"+slug,
      crm:async(path)=>{
        state.crmReads++;
        if(path.startsWith("/Leads?"))return Response.json({data:leads,info:{more_records:false}});
        return Response.json({data:leads.filter(lead=>path.endsWith("/"+lead.id))});
      },
    },
    "./newsletter-unsubscribe":{createUnsubscribeToken:()=>"signed-token"},
    "./briefing-email":emailTemplate,
    fetch:async(url,init)=>{
      assert.equal(url,"https://api.resend.com/emails");
      state.sends.push({payload:JSON.parse(init.body),headers:init.headers});
      const status=state.statusCodes.shift()||200;
      return Response.json(status===200?{id:"email-"+state.sends.length}:{message:"Daily quota reached"},{status});
    },
  },{
    DATABASE_URL:"postgresql://demo.invalid",RESEND_API_KEY:"demo-key",
    NEWSLETTER_FROM_EMAIL:"Auxilee Demo <onboarding@resend.dev>",
    NEWSLETTER_TEST_RECIPIENT:"reader@example.com",NEWSLETTER_UNSUBSCRIBE_SECRET:signing,
    NEWSLETTER_SENDING_ENABLED:"true",
  });
  return{api,state,leads,id};
}
test("email HTML personalizes safely and links to the briefing and unsubscribe page",()=>{
  const message=emailTemplate.renderBriefingEmail({name:"<William>",title:"A & B",description:"<script>no</script>",date:"2026-12-24",url:"https://example.com/briefing",unsubscribeUrl:"https://example.com/unsubscribe"});
  assert.ok(message.html.includes("Hi &lt;William&gt;"));
  assert.ok(!message.html.includes("<script>"));
  assert.ok(message.html.includes("Read the event summary"));
  assert.ok(message.text.includes("https://example.com/briefing"));
  assert.ok(message.text.includes("https://example.com/unsubscribe"));
});
test("audience selection requires consent, suppresses opt-outs and deduplicates email",()=>{
  const{api,leads}=setup();
  const duplicate={...leads[0],id:"7725720000000715008",Email:"READER@example.com"};
  assert.equal(Object.keys(api.selectAudience([...leads,duplicate])).length,1);
  assert.equal(Object.keys(api.selectAudience([...leads,{...duplicate,Email_Opt_Out:true}])).length,0);
  assert.equal(Object.keys(api.selectAudience([{...leads[0],Newsletter_Consent:false}])).length,0);
  assert.equal(Object.keys(api.selectAudience([{...leads[0],Email_Opt_Out:undefined}])).length,0);
});
test("a campaign sends privately once and keeps a durable provider receipt",async()=>{
  const{api,state,id}=setup();
  const keys=await api.initializeCampaign(id);
  assert.equal(keys.length,1);
  await api.sendCampaignDelivery(id,keys[0]);
  await api.sendCampaignDelivery(id,keys[0]);
  assert.equal(state.sends.length,1);
  assert.deepEqual(state.sends[0].payload.to,["reader@example.com"]);
  assert.ok(state.sends[0].payload.html.includes("Hi William,"));
  assert.ok(state.sends[0].payload.headers["List-Unsubscribe"]);
  assert.ok(state.sends[0].headers["Idempotency-Key"].startsWith("briefing/"));
  assert.equal(state.campaign.deliveries[keys[0]].providerId,"email-1");
  assert.equal((await api.finishCampaign(id)).status,"complete");
  assert.equal(await api.shouldQueueCampaign(id,false),false);
});
test("consent is rechecked before sending and provider limits retry without losing progress",async()=>{
  const stopped=setup(),keys=await stopped.api.initializeCampaign(stopped.id);
  stopped.leads[0].Newsletter_Status="Unsubscribed";
  await stopped.api.sendCampaignDelivery(stopped.id,keys[0]);
  assert.equal(stopped.state.sends.length,0);
  assert.equal(stopped.state.campaign.deliveries[keys[0]].state,"skipped");
  const limited=setup(),other=await limited.api.initializeCampaign(limited.id);
  limited.state.statusCodes.push(429);
  await assert.rejects(limited.api.sendCampaignDelivery(limited.id,other[0]),/limit was reached/);
  assert.equal(limited.state.campaign.deliveries[other[0]].attemptedAt,undefined);
  await limited.api.sendCampaignDelivery(limited.id,other[0]);
  assert.equal(limited.state.campaign.deliveries[other[0]].state,"accepted");
});
test("an ambiguous old send is not retried outside the provider deduplication window",async()=>{
  const{api,state,id}=setup(),keys=await api.initializeCampaign(id);
  state.campaign.deliveries[keys[0]].state="attempting";
  state.campaign.deliveries[keys[0]].attemptedAt=new Date(Date.now()-24*60*60*1000).toISOString();
  await api.sendCampaignDelivery(id,keys[0]);
  assert.equal(state.sends.length,0);
  assert.equal((await api.finishCampaign(id)).status,"needs-review");
});
test("unsubscribe signatures reject tampering and update only matching demo Leads",async()=>{
  const updates=[],id="7725720000000715005";
  const api=load("src/lib/newsletter-unsubscribe.ts",{
    "./zoho-event-publisher":{
      verifyDemoOrganization:async()=>{},
      crm:async(path,init)=>{
        if(init?.method==="PUT"){updates.push(JSON.parse(init.body));return Response.json({data:[{code:"SUCCESS"}]});}
        if(path.includes("/search?"))return Response.json({data:[{id,Email:"reader@example.com"},{id:"7725720000000715008",Email:"other@example.com"}]});
        return Response.json({data:[{id,Email:"reader@example.com"}]});
      },
    },
  },{NEWSLETTER_UNSUBSCRIBE_SECRET:signing});
  const token=api.createUnsubscribeToken(id,"reader@example.com");
  assert.equal(api.verifyUnsubscribeToken(token).id,id);
  assert.equal(api.verifyUnsubscribeToken(token.slice(0,-2)+"xx"),undefined);
  await api.unsubscribeNewsletter(token);
  assert.equal(updates[0].data.length,1);
  assert.equal(updates[0].data[0].Newsletter_Status,"Unsubscribed");
  assert.equal(updates[0].data[0].Newsletter_Consent,false);
  assert.equal(updates[0].data[0].Email_Opt_Out,undefined);
});
test("uploaded banners are compressed to WebP and non-images are rejected",async()=>{
  const uploads=[];
  const api=load("src/lib/event-image-storage.ts",{
    "@vercel/blob":{put:async(path,bytes,options)=>{uploads.push({path,bytes,options});return{url:"https://demo.public.blob.vercel-storage.com/"+path};}},
  });
  const png=await sharp({create:{width:100,height:70,channels:3,background:"#173b73"}}).png().toBuffer();
  await api.uploadEventBanner("test-briefing",png);
  const metadata=await sharp(uploads[0].bytes).metadata();
  assert.equal(metadata.format,"webp");
  assert.ok(metadata.width<=1600 && metadata.height<=1200);
  assert.equal(uploads[0].options.contentType,"image/webp");
  await assert.rejects(api.uploadEventBanner("test-briefing",Buffer.from("<svg/>")),/JPEG, PNG or WebP/);
  assert.equal(uploads.length,1);
});
