// Copy this file, then wire the three marked places to your own code.
// Keep it isolated: use an in-memory or test database, never production.
export function createApp(shopify) {
  // shopify.fetchContract(gid) -> { id, status, revisionId, updatedAt, interval } | null
  //   stands in for your subscriptionContract(id) GraphQL read.
  // shopify.dispatch(gid, reason) -> call wherever your app would bill, fulfil or ship.
  return {
    // delivery = { topic, headers: { 'x-shopify-webhook-id', 'x-shopify-triggered-at', 'x-shopify-topic' }, payload }
    async handleWebhook(delivery) {
      // 1. Call your real webhook handler here.
    },
    // Return what YOUR storage now believes about the contract:
    // { status, revisionId, interval }
    async getState(contractGid) {
      // 2. Read from your test store here.
    },
  };
}
