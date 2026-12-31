// A handler written the way many were before December 2026:
// "a bigger revision ID means a newer contract". It fails on purpose.
export function createApp(shopify) {
  const db = new Map();
  return {
    async handleWebhook({ topic, payload }) {
      if (topic.startsWith('subscription_contracts/')) {
        const id = payload.admin_graphql_api_id;
        const cur = db.get(id);
        const rev = Number(payload.revision_id);
        if (!cur || rev > cur.rev) {
          db.set(id, { rev, revisionId: String(rev), status: payload.status, interval: payload.billing_policy.interval });
        }
      } else if (topic === 'subscription_billing_attempts/success') {
        shopify.dispatch(payload.admin_graphql_api_subscription_contract_id, 'billing success');
      }
    },
    async getState(id) { return db.get(id); },
  };
}
