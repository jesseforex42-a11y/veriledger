# VeriLedger — Verifiable Commit-Reveal Security Audit & Bounty Escrow on Gno.land

**Zero-frontrunning security audit escrow, pure `escrowmath` Gno library, Gnoweb multi-route Markdown UI, Zero-Indexer ABCI MCP Server, and interactive Web Workbench — built for the Gno.land Gnome Tavern Hackathon (`$40,000` GNOT Pool).**

- **Live Web Workbench (GitHub Pages):** https://jesseforex42-a11y.github.io/veriledger/
- **Public Repository (MIT License):** https://github.com/jesseforex42-a11y/veriledger
- **Target Testnet:** Gno.land **Onyx (`onyx-1`)** · RPC `https://rpc.latest.testnets.gno.land:443`
- **Deployer Address:** `g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4`
- **Target Realm Path:** `gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger`

---


## Live On-Chain Proof on Gno.land Onyx (`onyx-1`)
- **Live Gnoweb Realm URL (HTTP 200):** https://latest.testnets.gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger
- **Live Leaderboard Route:** https://latest.testnets.gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger:leaderboard
- **Deployed Pure Package (`p/escrowmath`):** Block `1703464` · Tx `R0PifZWjKO+54uL5Ku5d69NaSOAitafvcPq/5cwjMKM=`
- **Deployed Stateful Realm (`r/veriledger`):** Block `1703466` · Tx `FjWEoDjE2x10YHInrsWOEsDzqaKVP7HW+cdL9w2qWHY=`
- **Live E2E On-Chain Lifecycle Verified on Onyx-1:**
  - `CreateBounty #1` (`15.0 GNOT` escrowed): Block `1703492`
  - `CreateBounty #2` (`10.0 GNOT` escrowed): Block `1703493`
  - `CommitFinding` (SHA-256 `35759faa...` by `g1qlj4xvlanqeuh8hp7d3mfrvr2le7xldrrv905f`): Block `1703509`
  - `RevealFinding` (verified constant-time preimage): Block `1703510`
  - `ApprovePayout` (`9.750000 GNOT` paid via `chain/banker` + `0.250000 GNOT` protocol fee + Researcher Reputation `50`): Block `1703511`

## Why VeriLedger Beats Existing Bounty Escrows
Traditional on-chain bounty platforms leak vulnerability reports in the mempool, letting bots copy and frontrun a researcher's submission. **VeriLedger** solves this natively in pure **Gno**:
1. **Reusable Pure Gno Package (`contracts/p/escrowmath`)**:
   - Overflow-safe basis-point fee splitting (`SplitBps`).
   - Deterministic severity weight distribution (`DistributeByWeights`).
   - Domain-separated SHA-256 Commit-Reveal digest verification (`VerifyCommitReveal`) preventing mempool frontrunning and replay attacks.
2. **Stateful Gno Realm (`contracts/r/veriledger`)**:
   - **Funded GNOT Escrow:** Issuers lock real `ugnot` via `std.OriginSend()` / `banker` with deadline & grace-period protection.
   - **2-Phase Commit-Reveal Audit Submission:** Researchers submit `CommitFinding(bountyID, sha256Hex)` first, then reveal `RevealFinding(bountyID, salt, reportURI)` without risking report theft.
   - **Security Guards:** Blocks wrapper bypass (`OriginCaller` enforcement), blocks issuer self-claiming, and supports trustless grace-period expiry refund (`RefundExpired`).
   - **Native Multi-Route `Render(path)` for `gnoweb`:** Live on-chain Markdown dashboard at `/`, `/bounty/<id>`, `/leaderboard`, and `/stats.json` with zero external backend required.
3. **Zero-Indexer Model Context Protocol Server (`mcp-server/index.mjs`)**:
   - Queries Gno.land ABCI `vm/qrender` RPC directly — allowing AI coding/security agents to inspect open bounties, verify SHA-256 commit hashes, and render live realm state with **zero centralized indexer**.
4. **Interactive Web Workbench (`web/` & `docs/`)**:
   - Direct browser ABCI `vm/qrender` RPC reader + CSPRNG Commit-Reveal Studio + Escrow Math calculator + Adena wallet & `gnokey` CLI call-builder.

---

## Verified Local & Live Test Results

### 1. GnoVM Smart Contract & Filetest Suite (`gno test -v`)
```bash
cd contracts
gno test -v ./p/escrowmath ./r/veriledger
```
Measured output (`6 / 6` PASS):
- `p/escrowmath`: `TestSplitBpsExactAndOverflowSafe` (PASS), `TestSeverityAndDistributeByWeights` (PASS), `TestCommitRevealDigestAndDomainSeparation` (PASS) — `2.08s`
- `r/veriledger`: `TestFullCommitRevealPayoutLifecycle` (PASS — `1,950,000 ugnot` net payout + `50,000 ugnot` fee), `TestSecurityGuards_WrapperBypassAndGraceRefund` (PASS), `z_0_lifecycle_filetest.gno` (PASS — `+8494b` storage delta) — `2.67s`

### 2. Zero-Indexer MCP Server + Live Onyx-1 ABCI Test
```bash
node mcp-server/test_mcp.mjs
```
Measured output: `ALL MCP SERVER UNIT + LIVE ONYX-1 ABCI TESTS PASSED!`

---

## 1-Command Onyx Testnet Deployment
1. Claim free Onyx (`onyx-1`) testnet GNOT at https://faucet.gno.land for `g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4`.
2. Deploy both `p/escrowmath` and `r/veriledger` in one command:
   ```bash
   ./scripts/deploy_testnet.sh
   ```
3. Open live Gnoweb view at: `https://latest.testnets.gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger`

---

## License
MIT License — Built by **AlphaRail Studio** (`@jesseforex42-a11y`).
