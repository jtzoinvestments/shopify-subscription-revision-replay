// Helpers for writing scenarios. IDs here are synthetic.
export const gid = n => `gid://shopify/SubscriptionContract/${n}`;
let seq = 0;
export const wid = () => `b54557e4-bdd9-4b37-8a5f-${String(++seq).padStart(12, '0')}`;
export const at = s => `2027-01-19T10:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.000Z`;
export function contractPayload(c) {
  return {
    admin_graphql_api_id: gid(c.n), id: c.n,
    billing_policy: { interval: c.interval || 'month', interval_count: 1, min_cycles: 1, max_cycles: null },
    currency_code: 'USD', customer_id: 7001, admin_graphql_api_customer_id: 'gid://shopify/Customer/7001',
    delivery_policy: { interval: c.interval || 'month', interval_count: 1 },
    status: c.status, admin_graphql_api_origin_order_id: 'gid://shopify/Order/8101', origin_order_id: 8101,
    revision_id: String(c.rev),
  };
}
// One contract state change: sets Shopify's truth and delivers the matching webhook.
export function change(c, t, opts = {}) {
  const truth = { id: gid(c.n), status: c.status, revisionId: String(c.rev), updatedAt: at(t), interval: c.interval || 'month' };
  return { truth, deliver: { topic: opts.topic || 'subscription_contracts/update', webhookId: opts.webhookId || wid(), triggeredAt: at(t), payload: contractPayload(c) } };
}
export function billing(n, attempt, t, ok = true, opts = {}) {
  return { deliver: { topic: `subscription_billing_attempts/${ok ? 'success' : 'failure'}`, webhookId: opts.webhookId || wid(), triggeredAt: at(t),
    payload: { id: attempt, admin_graphql_api_id: `gid://shopify/SubscriptionBillingAttempt/${attempt}`, idempotency_key: `cycle-${attempt}`,
      order_id: ok ? 9000 + attempt : null, subscription_contract_id: n, admin_graphql_api_subscription_contract_id: gid(n), ready: true, error_message: ok ? null : 'card_declined' } } };
}
// Re-send an earlier delivery unchanged (Shopify retry: same webhook id), without touching truth.
export const redeliver = step => ({ deliver: step.deliver });
// Deliver an earlier webhook late: truth stays as it is now.
export const late = step => ({ deliver: step.deliver });
