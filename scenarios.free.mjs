import { gid, change, billing, redeliver } from './kit.mjs';

const s1a = change({ n: 501, status: 'active', rev: 902 }, 0, { topic: 'subscription_contracts/create' });
const s1b = change({ n: 501, status: 'active', rev: 14, interval: 'week' }, 60);

const s2a = change({ n: 502, status: 'active', rev: 14 }, 0, { topic: 'subscription_contracts/create' });
const s2b = change({ n: 502, status: 'paused', rev: 14 }, 120);

const s3a = change({ n: 503, status: 'active', rev: 77 }, 0, { topic: 'subscription_contracts/create' });
const s3b = billing(503, 1, 30);

export const scenarios = [
  { id: 'R01', title: 'A newer edit arrives with a lower revision ID',
    why: 'From January 18, 2027 a newer revision can carry a lower ID. Code that keeps "the highest revision" silently drops the customer\'s latest edit.',
    steps: [s1a, s1b],
    expect: { contracts: { [gid(501)]: { status: 'active', revisionId: '14', interval: 'week' } } } },
  { id: 'R02', title: 'Pause keeps the same revision ID',
    why: 'Status changes do not create a new revision. Code that skips "already seen" revisions never applies the pause and keeps billing.',
    steps: [s2a, s2b],
    expect: { contracts: { [gid(502)]: { status: 'paused', revisionId: '14' } } } },
  { id: 'R03', title: 'Billing success is delivered twice',
    why: 'Shopify retries deliveries with the same X-Shopify-Webhook-Id. Without a duplicate check you ship or bill twice.',
    steps: [s3a, s3b, redeliver(s3b)],
    expect: { contracts: { [gid(503)]: { status: 'active' } }, dispatches: { [gid(503)]: 1 } } },
];
