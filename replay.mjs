#!/usr/bin/env node
// Shopify Subscription Revision Replay
// Replays webhook sequences that become possible when Shopify stops issuing
// increasing IDs (earliest January 18, 2027) against YOUR handler, offline.
// No dependencies, no credentials, no network.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

function parseArgs(argv) {
  const a = { adapter: null, scenarios: null, json: false, only: null };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--adapter') a.adapter = argv[++i];
    else if (k === '--scenarios') a.scenarios = argv[++i];
    else if (k === '--only') a.only = argv[++i];
    else if (k === '--json') a.json = true;
    else if (k === '-h' || k === '--help') a.help = true;
    else { console.error(`Unknown argument: ${k}`); process.exit(2); }
  }
  return a;
}

const HELP = `Usage: node replay.mjs --adapter ./your-adapter.mjs [--scenarios ./scenarios.free.mjs] [--only ID] [--json]

The adapter is an ES module that exports:
  createApp(shopify) -> { handleWebhook(delivery), getState(contractId) }
See adapter.template.mjs.
Exit codes: 0 all passed, 1 at least one scenario failed, 2 usage error.`;

// Simulated Shopify: holds the true contract state at each step.
function makeShopify() {
  const truth = new Map();   // contractId -> current snapshot
  const prior = new Map();   // contractId -> previous snapshot (for stale reads)
  let stale = false;
  const dispatches = [];
  return {
    _set(c) { if (truth.has(c.id)) prior.set(c.id, truth.get(c.id)); truth.set(c.id, { ...c }); },
    _stale(v) { stale = v; },
    _dispatches: dispatches,
    // What your app sees when it queries subscriptionContract(id).
    async fetchContract(id) {
      const src = stale && prior.has(id) ? prior.get(id) : truth.get(id);
      return src ? { ...src } : null;
    },
    // Call this when your app would bill, fulfil or ship for a contract.
    dispatch(contractId, reason = '') { dispatches.push({ contractId, reason }); },
  };
}

function delivery(d) {
  return {
    topic: d.topic,
    headers: {
      'x-shopify-topic': d.topic,
      'x-shopify-webhook-id': d.webhookId,
      'x-shopify-triggered-at': d.triggeredAt,
    },
    payload: structuredClone(d.payload),
  };
}

async function runScenario(sc, createApp) {
  const shopify = makeShopify();
  const app = await createApp(shopify);
  for (const [i, step] of sc.steps.entries()) {
    if (step.truth) shopify._set(step.truth);
    shopify._stale(Boolean(step.staleRead));
    if (step.deliver) {
      try { await app.handleWebhook(delivery(step.deliver)); }
      catch (e) { return { id: sc.id, title: sc.title, pass: false, diffs: [`step ${i + 1}: handler threw ${e && e.message}`], why: sc.why }; }
    }
  }
  const diffs = [];
  for (const [cid, exp] of Object.entries(sc.expect.contracts)) {
    const got = (await app.getState(cid)) || {};
    for (const key of Object.keys(exp)) {
      if (String(got[key]) !== String(exp[key])) diffs.push(`${cid}: ${key} is ${JSON.stringify(got[key])}, expected ${JSON.stringify(exp[key])}`);
    }
    const n = shopify._dispatches.filter(d => d.contractId === cid).length;
    const want = sc.expect.dispatches?.[cid];
    if (want !== undefined && n !== want) diffs.push(`${cid}: dispatched ${n} time(s), expected ${want}`);
  }
  return { id: sc.id, title: sc.title, pass: diffs.length === 0, diffs, why: sc.why };
}

const args = parseArgs(process.argv);
if (args.help || !args.adapter) { console.log(HELP); process.exit(args.help ? 0 : 2); }
const here = new URL('.', import.meta.url);
const scenUrl = args.scenarios ? pathToFileURL(resolve(args.scenarios)) : new URL('./scenarios.free.mjs', here);
const { scenarios } = await import(scenUrl);
const mod = await import(pathToFileURL(resolve(args.adapter)));
if (typeof mod.createApp !== 'function') { console.error('Adapter must export createApp(shopify).'); process.exit(2); }
const list = args.only ? scenarios.filter(s => s.id === args.only) : scenarios;
if (!list.length) { console.error('No scenarios matched.'); process.exit(2); }
const results = [];
for (const sc of list) results.push(await runScenario(sc, mod.createApp));
const failed = results.filter(r => !r.pass);
if (args.json) console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, results }, null, 2));
else {
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.title}`);
    if (!r.pass) { for (const d of r.diffs) console.log(`      ${d}`); console.log(`      Why it matters: ${r.why}`); }
  }
  console.log(`\n${results.length - failed.length} of ${results.length} scenarios passed.`);
}
process.exit(failed.length ? 1 : 0);
