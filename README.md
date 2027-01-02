# Shopify Subscription Revision Replay

Replay Shopify subscription webhooks offline against your own handler. Test out-of-order
`revision_id` changes, missed pauses, stale billing policies and duplicate billing attempts
before they reach production.

## Why this exists

Shopify's December 15, 2026 changelog says IDs stop implying order. For subscription
contracts, Shopify staff confirmed on the developer forum that "a newer revision can have a
lower revision ID in both GraphQL and webhooks," and the docs add that pausing, activating or
cancelling "don't create a new version," so those webhooks carry the same `revision_id`.

Two of these already happen today. Staff wrote that "status changes like pause or cancel
already keep the same `revision_id` today," and that Shopify "reads `status` when building
the webhook delivery," so "one payload can mix a newer status with an older version."
January 18, 2027 is the earliest date revision IDs can also stop increasing.

You can't switch the new ID behavior on early in a development store. A static scan tells you where
your code compares IDs. It doesn't tell you what your handler does when the events arrive.
This does.

## Run it in 30 seconds

Needs Node.js 20 or later. No install, no dependencies, no credentials, no network.

```
git clone https://github.com/jtzoinvestments/shopify-subscription-revision-replay.git
cd shopify-subscription-revision-replay
node replay.mjs --adapter ./naive-adapter.example.mjs
```

The example handler trusts "bigger ID means newer." It fails all three free scenarios:

```
FAIL  R01  A newer edit arrives with a lower revision ID
      gid://shopify/SubscriptionContract/501: revisionId is "902", expected "14"
FAIL  R02  Pause keeps the same revision ID
      gid://shopify/SubscriptionContract/502: status is "active", expected "paused"
FAIL  R03  Billing success is delivered twice
      gid://shopify/SubscriptionContract/503: dispatched 2 time(s), expected 1
```

## Test your own handler

1. Copy `adapter.template.mjs` to `my-adapter.mjs`.
2. Call your real webhook handler inside `handleWebhook`, pointed at a test store or an
   in-memory database.
3. Return what your storage believes in `getState`.
4. Run `node replay.mjs --adapter ./my-adapter.mjs`.

The runner exits 1 when a scenario fails, so it drops into CI as one line. Add `--json` for
machine-readable output.

## GitHub Action

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: '22'
  - uses: jtzoinvestments/shopify-subscription-revision-replay@main
    with:
      adapter: ./test/my-adapter.mjs
```

## The free scenarios

| ID | Sequence | What breaks |
| --- | --- | --- |
| R01 | Create at revision 902, then an edit at revision 14 | The latest edit is dropped |
| R02 | Active, then paused, same revision | The pause is skipped and billing continues |
| R03 | One billing success delivered twice | The order ships twice |

## The full pack: 15 scenarios, $19

The full pack adds the 12 sequences that are harder to think of and worse to meet in
production, plus a reference handler that passes all 15.

| ID | Sequence |
| --- | --- |
| R04 | The pause arrives before the edit that preceded it |
| R05 | A stale "active" webhook lands after the cancel |
| R06 | Resume and pause share one trigger timestamp |
| R07 | Your read of the contract returns an older snapshot |
| R08 | Three edits: IDs go down, up, then down again |
| R09 | A legitimate billing success arrives after the pause |
| R10 | The create webhook is retried after the contract was cancelled |
| R11 | Revision IDs beyond JavaScript's safe integer range |
| R12 | Active, paused, active on one revision, then one charge |
| R13 | The failed attempt is delivered after the later success |
| R14 | Two contracts, six deliveries, shuffled with duplicates |
| R15 | One webhook mixes a newer status with an older revision and billing policy |

The example handler above fails 14 of the 15. A second example, "the latest delivery
wins," has no ID comparison at all and still fails 10. R15 is why: every ID in it increases
normally.

**Get the full pack ($19):** https://530441057134.gumroad.com/l/qhrhpm

One payment, instant download, same runner and adapter you already wired up.

## Questions this answers

- Will `SubscriptionContract` revision IDs remain incremental after January 18, 2027? No.
  See R01 and R08.
- What happens when a Shopify `revisionId` is lower than the previous one? R01.
- Does pausing a subscription change `revision_id`? No. R02 and R12.
- How do I handle a duplicate subscription billing attempt webhook? R03.
- What if `subscription_contracts/update` webhooks arrive out of order? R04 and R05.
- What if two changes share one `X-Shopify-Triggered-At` second? R06.
- Can a webhook carry a new status with a stale billing policy? Yes. R15.

## What this is not

- Not affiliated with or endorsed by Shopify.
- All payloads are synthetic. Field names follow Shopify's documented
  `subscription_contracts/update` and billing attempt webhooks.
- It tests the logic you put behind the adapter. It can't see code you leave out.
- Passing is evidence, not proof. Keep reading the contract with `subscriptionContract`
  and `updatedAt` as Shopify recommends.

## How far this has been tested

- The free runner and the 15-scenario pack run against three handlers: a reference handler (passes 15 of 15), a "highest revision wins" handler (fails 14) and a "latest delivery wins" handler (fails 10).
- The behaviors come from Shopify's own words, quoted above and linked under Sources. The payloads are synthetic and built to those statements.
- Not yet run against another team's production handler, and nobody outside this repository has reported results. If you run it, open an issue with what you saw, pass or fail.
- Shopify does not let you turn the new ID behavior on early, so no test here comes from a live store.

## Sources

- Shopify docs, About subscription contracts: https://shopify.dev/docs/apps/build/purchase-options/subscriptions/contracts
- Shopify developer forum, staff answer on revision IDs: https://community.shopify.dev/t/will-subscriptioncontract-revision-ids-remain-incremental-after-the-january-2027-id-changes/40692

## License

The free runner and three scenarios are MIT licensed. The full pack is licensed per team.

Built with AI assistance and tested before release. Open an issue if a scenario is wrong.
