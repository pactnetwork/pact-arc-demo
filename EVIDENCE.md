# Demo run evidence

This file gets updated after each end-to-end run. Each entry is a self-contained block of arcscan-linkable tx hashes the grant reviewer (or anyone else) can click through.

## Template — paste a new run on top

```
Date: YYYY-MM-DD
Chain: Arc Testnet (5042002)
Slug: arc-grant-demo
Wallets:
  AUTHORITY  0x…  (registry.authority())
  SETTLER    0x…  (SETTLER_ROLE on Registry + Pool)
  AGENT      0x…

Setup (one-time, skipped on subsequent runs):
- registerEndpoint   https://testnet.arcscan.app/tx/0x…
- grantRole(Registry) https://testnet.arcscan.app/tx/0x…
- grantRole(Settler)  https://testnet.arcscan.app/tx/0x…
- topUp 0.05 USDC    https://testnet.arcscan.app/tx/0x…
- approve(settler)   https://testnet.arcscan.app/tx/0x…

Settlements (every run):
- PASS    https://testnet.arcscan.app/tx/0x…   callId 0x…
- BREACH  https://testnet.arcscan.app/tx/0x…   callId 0x…   refund 0.008 USDC
- REPLAY  reverted DuplicateCallId(0x4999df69) — not on-chain

Pool state after:
  currentBalance  …  USDC
  totalDeposits   …  USDC
  totalPremiums   …  USDC
  totalRefunds    …  USDC

Dashboard: http://…/?slug=arc-grant-demo
```

## Runs

_(empty — first end-to-end run pending)_

## Reference: phase-07b run (the deploy verification, 2026-05-19)

Pre-dates this script but proves the same flow against the same contracts. Pinned here for reviewers who want chain-anchored evidence today.

```
Date: 2026-05-19
Chain: Arc Testnet (5042002)
Deployer (== authority): 0x777d569Bd3b0A2De007097A3D7E1687C5E5EB859
Test slug: "e2e-test-slug-01"

- grantRole(SETTLER_ROLE)  https://testnet.arcscan.app/tx/0xa7ffe96af735b384f305cf17c3e4a7036a2ab0fc5d1d6f1052dce484c29d071d
- registerEndpoint         https://testnet.arcscan.app/tx/0x1c918da4151480bd70e107c47c6c5a557aa8aa1ced794e7b33f4e725f90342bd
- topUp 0.05 USDC          https://testnet.arcscan.app/tx/0x1855d8fcf0e7ae64ada5854b522765cb9e6d1810cf2d56245cf19093a727c602
- approve(settler)         https://testnet.arcscan.app/tx/0x547e59c80e8b16926c12504a229bc96354a18fa063cc7ac16c98302b6a60e197
- settleBatch PASS         https://testnet.arcscan.app/tx/0x5de62ff55be0bf55004eff5a8008fa7aec6c1c98e34c9738dac0021fa20c4461
- settleBatch BREACH       https://testnet.arcscan.app/tx/0x6014f63d9f2e4e34e0f3d6c3a785a9ff93446dc8d36ec1c1d21689efdd57b67f
- settleBatch REPLAY       reverted DuplicateCallId(0x4999df69)
```
