//! #399 / #400 — supplier-initiated proposals and automatic shipment expiry.
//!
//! Covers:
//! - `propose_shipment` records an unfunded proposal in each buyer's pending
//!   list, and `accept_shipment` funds the escrow and clears the marker.
//! - The admin-configurable funding-expiry window (`set_funding_expiry_ledgers`).
//! - The expiry boundary: the ledger equal to `expires_at_ledger` is still
//!   valid, one ledger later the shipment is expired and every action on it
//!   (funding, proof submission, confirmation) is rejected.
//! - Expired funded shipments refund their remaining escrow to the buyer.

#![cfg(test)]

extern crate std;

use super::*;
use crate::test_common::{build_milestones, default_options, setup, single_buyer_vec};
use soroban_sdk::testutils::Ledger as _;
use soroban_sdk::{String, Symbol, token, vec};

fn contract_balance(t: &crate::test_common::TestSetup) -> i128 {
    token::Client::new(&t.env, &t.token_id).balance(&t.contract_id)
}

fn propose(
    t: &crate::test_common::TestSetup,
    client: &StellarSettleContractClient,
    id: &str,
    opts: ShipmentOptions,
) -> String {
    let shipment_id = String::from_str(&t.env, id);
    client.propose_shipment(
        &shipment_id,
        &single_buyer_vec(&t.env, &t.buyer),
        &t.supplier,
        &t.logistics,
        &t.arbiter,
        &t.token_id,
        &1_000_000,
        &build_milestones(&t.env),
        &opts,
    );
    shipment_id
}

#[test]
fn test_funding_expiry_window_defaults_and_is_configurable() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);

    assert_eq!(
        client.get_funding_expiry_ledgers(),
        constants::DEFAULT_FUNDING_EXPIRY_LEDGERS
    );

    client.set_funding_expiry_ledgers(&t.buyer, &120u32);
    assert_eq!(client.get_funding_expiry_ledgers(), 120);
}

#[test]
#[should_panic(expected = "unauthorized")]
fn test_non_admin_cannot_configure_funding_expiry() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);
    client.set_funding_expiry_ledgers(&t.supplier, &120u32);
}

#[test]
fn test_proposal_is_listed_until_buyer_accepts() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);

    let shipment_id = propose(&t, &client, "PROP-1", default_options(&t.env));

    assert!(client.is_shipment_pending_funding(&shipment_id));
    let pending = client.get_pending_proposals(&t.buyer);
    assert_eq!(pending.len(), 1);
    assert_eq!(pending.get(0).unwrap(), shipment_id);

    // Nothing is escrowed while the proposal waits for the buyer.
    assert_eq!(contract_balance(&t), 0);
    // Milestone actions stay unavailable until the buyer funds the escrow.
    assert!(client
        .try_submit_proof(
            &t.supplier,
            &shipment_id,
            &0u32,
            &String::from_str(&t.env, "proof-hash"),
            &Symbol::new(&t.env, "document"),
        )
        .is_err());

    client.accept_shipment(&t.buyer, &shipment_id);

    assert!(!client.is_shipment_pending_funding(&shipment_id));
    assert_eq!(client.get_pending_proposals(&t.buyer).len(), 0);
    assert_eq!(contract_balance(&t), 1_000_000);

    let summary = client.get_shipment_summary(&shipment_id);
    assert_eq!(summary.status, ShipmentStatus::Active);
    assert!(!summary.pending_funding);
    assert!(summary.expires_in_ledgers > 0);
}

#[test]
fn test_accept_by_non_buyer_is_rejected() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);
    let shipment_id = propose(&t, &client, "PROP-1B", default_options(&t.env));
    assert!(client.try_accept_shipment(&t.buyer2, &shipment_id).is_err());
    assert!(client.is_shipment_pending_funding(&shipment_id));
}

#[test]
fn test_funding_on_the_expiry_ledger_is_still_allowed() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);

    // Explicit expiry equal to the current ledger: boundary is inclusive.
    let mut opts = default_options(&t.env);
    opts.expires_at_ledger = Some(t.env.ledger().sequence());
    let shipment_id = propose(&t, &client, "PROP-2", opts);

    client.accept_shipment(&t.buyer, &shipment_id);
    assert_eq!(contract_balance(&t), 1_000_000);

    let summary = client.get_shipment_summary(&shipment_id);
    assert_eq!(summary.status, ShipmentStatus::Active);
}

#[test]
fn test_unfunded_proposal_expires_and_rejects_funding_after_boundary() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);

    let mut opts = default_options(&t.env);
    opts.expires_at_ledger = Some(t.env.ledger().sequence());
    let shipment_id = propose(&t, &client, "PROP-3", opts);

    t.env.ledger().with_mut(|l| l.sequence_number += 1);

    assert!(client.try_accept_shipment(&t.buyer, &shipment_id).is_err());
    assert!(client
        .try_submit_proof(
            &t.supplier,
            &shipment_id,
            &0u32,
            &String::from_str(&t.env, "proof-hash"),
            &Symbol::new(&t.env, "document"),
        )
        .is_err());
    assert!(client
        .try_confirm_milestone(&t.buyer, &shipment_id, &0u32)
        .is_err());

    let summary = client.get_shipment_summary(&shipment_id);
    assert_eq!(summary.status, ShipmentStatus::Expired);
    assert_eq!(summary.expires_in_ledgers, 0);
    // Nothing was ever escrowed, so expiry moved no funds.
    assert_eq!(contract_balance(&t), 0);
    assert_eq!(client.get_pending_proposals(&t.buyer).len(), 0);
}

#[test]
fn test_funded_shipment_expires_refunds_escrow_and_rejects_actions() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);

    let shipment_id = String::from_str(&t.env, "SHIP-EXP");
    let mut opts = default_options(&t.env);
    opts.expires_at_ledger = Some(t.env.ledger().sequence());
    client.create_shipment(
        &shipment_id,
        &single_buyer_vec(&t.env, &t.buyer),
        &t.supplier,
        &t.logistics,
        &t.arbiter,
        &t.token_id,
        &1_000_000,
        &build_milestones(&t.env),
        &opts,
    );
    assert_eq!(contract_balance(&t), 1_000_000);

    // Still valid on the expiry ledger itself.
    client.submit_proof(
        &t.supplier,
        &shipment_id,
        &0u32,
        &String::from_str(&t.env, "proof-hash"),
        &Symbol::new(&t.env, "document"),
    );

    t.env.ledger().with_mut(|l| l.sequence_number += 1);

    assert!(client
        .try_confirm_milestone(&t.buyer, &shipment_id, &0u32)
        .is_err());
    assert!(client
        .try_raise_dispute(&t.buyer, &shipment_id, &0u32)
        .is_err());
    assert!(client
        .try_top_up_escrow(&t.buyer, &shipment_id, &100i128)
        .is_err());

    let summary = client.get_shipment_summary(&shipment_id);
    assert_eq!(summary.status, ShipmentStatus::Expired);

    // Remaining escrow is returned to the primary buyer on expiry.
    assert_eq!(contract_balance(&t), 0);
}

#[test]
fn test_multi_buyer_proposals_list_every_buyer() {
    let t = setup();
    let client = StellarSettleContractClient::new(&t.env, &t.contract_id);

    let shipment_id = String::from_str(&t.env, "PROP-4");
    let buyers = vec![&t.env, t.buyer.clone(), t.buyer2.clone()];
    client.propose_shipment(
        &shipment_id,
        &buyers,
        &t.supplier,
        &t.logistics,
        &t.arbiter,
        &t.token_id,
        &1_000_000,
        &build_milestones(&t.env),
        &default_options(&t.env),
    );

    assert_eq!(client.get_pending_proposals(&t.buyer).len(), 1);
    assert_eq!(client.get_pending_proposals(&t.buyer2).len(), 1);

    client.accept_shipment(&t.buyer, &shipment_id);
    assert_eq!(client.get_pending_proposals(&t.buyer).len(), 0);
    assert_eq!(client.get_pending_proposals(&t.buyer2).len(), 0);
}
