#![cfg(test)]

extern crate std;

#[path = "fuzz_tests.rs"]
mod fuzz_tests;
#[path = "test_common.rs"]
pub mod test_common;
#[path = "test_flash_loan_guard.rs"]
mod test_flash_loan_guard;
#[path = "test_fz_interest.rs"]
mod test_fz_interest;
#[path = "test_lending.rs"]
mod test_lending;
#[path = "test_jh_events.rs"]
mod test_jh_events;
#[path = "test_jh_liq_threshold.rs"]
mod test_jh_liq_threshold;
#[path = "test_jh_repay_release.rs"]
mod test_jh_repay_release;
#[path = "test_liquidation.rs"]
mod test_liquidation;
#[path = "test_loan_terms.rs"]
mod test_loan_terms;
#[path = "test_oracle.rs"]
mod test_oracle;
#[path = "test_partial_repay.rs"]
mod test_partial_repay;

#[test]
fn test_get_contract_admin() {
    use soroban_sdk::{testutils::Address as _, Address, Env};
    use crate::{LoanManager, LoanManagerClient};

    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register_contract(None, LoanManager);
    let client = LoanManagerClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.initialize(&admin);

    // Read-only call must succeed without authentication.
    env.set_auths(&[]);
    assert_eq!(client.get_contract_admin(), admin);
}

#[test]
fn test_two_step_admin_transfer() {
    use soroban_sdk::{testutils::Address as _, Address, Env};
    use crate::{LoanManager, LoanManagerClient};

    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register_contract(None, LoanManager);
    let client = LoanManagerClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let new_admin = Address::generate(&env);
    client.initialize(&admin);

    // Propose the transfer; admin remains unchanged until acceptance.
    client.propose_admin_transfer(&new_admin);
    assert_eq!(client.get_contract_admin(), admin);

    // Acceptance by the proposed address completes the transfer.
    client.accept_admin_transfer();
    assert_eq!(client.get_contract_admin(), new_admin);
}
