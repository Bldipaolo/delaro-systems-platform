import test from "node:test";
import assert from "node:assert/strict";
import { deliverIncidentEmail, sanitizeAlertDeliveryError } from "../lib/incidents/email-adapter.ts";

const alert={alert_id:"00000000-0000-4000-8000-000000000001",organization_id:"00000000-0000-4000-8000-000000000002",recipient_email:"owner@example.invalid",subject:"INC-000001 · Test incident",message:"A test service is delayed.",attempt:1};

test("incident email delivery defers safely when no provider is configured",async()=>{
  const originalKey=process.env.RESEND_API_KEY; const originalFrom=process.env.INCIDENT_ALERT_FROM_EMAIL;
  delete process.env.RESEND_API_KEY; delete process.env.INCIDENT_ALERT_FROM_EMAIL;
  try{const result=await deliverIncidentEmail(alert); assert.equal(result.outcome,"deferred"); assert.equal(result.errorCode,"ADAPTER_NOT_CONFIGURED");}
  finally{if(originalKey)process.env.RESEND_API_KEY=originalKey;if(originalFrom)process.env.INCIDENT_ALERT_FROM_EMAIL=originalFrom;}
});

test("incident email adapter uses a stable idempotency key and records provider reference",async()=>{
  const originalKey=process.env.RESEND_API_KEY; const originalFrom=process.env.INCIDENT_ALERT_FROM_EMAIL;
  process.env.RESEND_API_KEY="re_test_stage6a"; process.env.INCIDENT_ALERT_FROM_EMAIL="Delaro <alerts@example.invalid>";
  try{
    const result=await deliverIncidentEmail(alert,async(_url,init)=>{
      assert.equal(init.headers["Idempotency-Key"],`incident-alert/${alert.alert_id}`);
      assert.equal(init.headers.Authorization,"Bearer re_test_stage6a");
      return new Response(JSON.stringify({id:"provider-message-1"}),{status:200,headers:{"Content-Type":"application/json"}});
    });
    assert.deepEqual(result,{outcome:"delivered",provider:"resend",providerReference:"provider-message-1"});
  } finally {
    if(originalKey)process.env.RESEND_API_KEY=originalKey;else delete process.env.RESEND_API_KEY;
    if(originalFrom)process.env.INCIDENT_ALERT_FROM_EMAIL=originalFrom;else delete process.env.INCIDENT_ALERT_FROM_EMAIL;
  }
});

test("incident delivery errors redact bearer and query credentials",()=>{
  const result=sanitizeAlertDeliveryError(new Error("Bearer secret-token https://example.invalid?api_key=hidden"));
  assert.doesNotMatch(result,/secret-token|hidden/); assert.match(result,/\[redacted\]/);
});

test("a successful HTTP response without a provider receipt is not a delivery", async (t) => {
  const previous = {...process.env};
  t.after(()=>{ for (const name of ["RESEND_API_KEY","INCIDENT_ALERT_FROM_EMAIL"]) {
    if (previous[name] === undefined) delete process.env[name];
    else process.env[name]=previous[name];
  }});
  process.env.RESEND_API_KEY="local-test";
  process.env.INCIDENT_ALERT_FROM_EMAIL="sender@example.invalid";
  for(const body of ["null","{}","not JSON",'{"id":" "}']) {
    const outcome=await deliverIncidentEmail(alert,async()=>new Response(body));
    assert.equal(outcome.outcome,"failed");
    assert.equal(outcome.errorCode,"MISSING_REFERENCE");
  }
});
