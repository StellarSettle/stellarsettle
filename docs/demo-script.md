# StellarSettle Testnet Demo — Video Walkthrough Script

A ~5-minute recording script for the project homepage. Follow each step in order;
every step lists the **exact UI action** and the **expected result** so the
recording stays in sync with the shipped dashboard.

## Before you record

- [ ] Freighter wallet installed and unlocked, switched to **Testnet**.
- [ ] Testnet account funded with testnet USDC (see `README.md` → *Deploying to Testnet*).
- [ ] `frontend` running locally against the testnet contract ID
      (`VITE_STELLAR_TESTNET_CONTRACT_ID` set).
- [ ] Browser zoom at 100%, notifications muted, clean tab with only the dashboard open.
- [ ] Have a second browser profile (or a second Freighter account) ready for the
      supplier/logistics role.

**Timing budget:** Intro 0:00–0:20 · Connect wallet 0:20–0:50 · Create shipment
0:50–2:00 · Submit proof 2:00–3:00 · Confirm milestone 3:00–3:50 · Final payout
3:50–4:40 · Outro 4:40–5:00.

---

## Step 0 — Intro (0:00–0:20)

**Action:** Open the dashboard landing page. Do not click anything yet.

**Expected result:** The dashboard loads with the wallet disconnected state and a
visible **Connect Wallet** button. Narration: one sentence on what StellarSettle
does (milestone escrow on Stellar Soroban).

---

## Step 1 — Connect wallet (0:20–0:50)

**Action:** Click **Connect Wallet** in the top-right header. In the Freighter
popup, select the buyer testnet account and click **Approve**.

**Expected result:** The header replaces the button with the truncated public key
(e.g. `GABC…XYZ`) and the network badge reads **Testnet**. The dashboard now
shows the buyer's shipments list (empty on a fresh account).

---

## Step 2 — Create shipment (0:50–2:00)

**Action:** Click **New Shipment**. Fill in the form:

| Field | Value to enter |
| --- | --- |
| Shipment ID | `SHIP-DEMO-001` |
| Supplier address | supplier testnet public key |
| Logistics address | logistics testnet public key |
| Arbiter address | arbiter testnet public key |
| Total amount | `1000` (USDC) |
| Milestones | 3 rows: *Goods Dispatched* 25%, *In Transit* 50%, *Delivered* 25% |

Then click **Create Shipment** and approve the Freighter transaction.

**Expected result:** Freighter shows the contract invocation; after approval a
toast confirms the transaction, and the new shipment appears in the list with
status **Active**, `released_amount` of `0`, and all three milestones marked
**Pending**. The escrow balance reflects the locked 1000 USDC.

---

## Step 3 — Submit proof (2:00–3:00)

**Action:** Switch to the supplier account (second profile), reconnect the wallet,
open `SHIP-DEMO-001`, and on the *Goods Dispatched* milestone click **Submit
Proof**. Paste an IPFS CID (e.g. `bafybeigdyrzt…`) into the proof hash field and
click **Submit**, then approve in Freighter.

**Expected result:** The milestone status changes from **Pending** to
**Proof Submitted** and the proof hash is displayed on the milestone card. The
shipment remains **Active**; no funds have moved yet.

---

## Step 4 — Confirm milestone (3:00–3:50)

**Action:** Switch back to the buyer account, reopen `SHIP-DEMO-001`, and click
**Confirm Milestone** on the *Goods Dispatched* row. Approve the Freighter
transaction.

**Expected result:** The milestone status becomes **Confirmed**, `released_amount`
increases to `250` (25% of 1000), and a toast reports the release. The remaining
milestones stay **Pending**.

---

## Step 5 — Final payout (3:50–4:40)

**Action:** Repeat Steps 3–4 for the remaining two milestones: supplier submits
proof for *In Transit* (50%) and *Delivered* (25%), buyer confirms each.

**Expected result:** After the third confirmation, `released_amount` equals
`1000`, the shipment status flips to **Completed**, and the supplier's wallet
balance reflects the full payout. The shipment card shows all milestones as
**Confirmed**.

---

## Step 6 — Outro (4:40–5:00)

**Action:** Return to the shipments list view.

**Expected result:** `SHIP-DEMO-001` is listed as **Completed**. Narration: recap
the flow (escrow → proof → confirm → payout) and point viewers to the repo
README for setup and deployment instructions.

---

## Re-recording notes

- If any button label or field name changes in the dashboard, update this script
  in the same PR as the UI change.
- Keep the recording under 5 minutes; trim pauses between Freighter approvals.
- Replace `docs/assets/demo-flow.gif` with the new capture once the video is
  published so the README walkthrough matches the script.
