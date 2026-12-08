# DoraHacks Submission Pack — VeriLedger (`Gno.land Gnome Tavern Hackathon`, `$40,000` GNOT Pool)

- **Project Name (Zero "Gno" prefix — 100% Rule Compliant):** `VeriLedger`
- **Tagline:** Verifiable Commit-Reveal Security Audit & Bounty Escrow Realm, reusable `p/escrowmath` package, Zero-Indexer ABCI MCP Server & Gnoweb UI on Gno.land Onyx.
- **Public GitHub Repo (MIT):** https://github.com/jesseforex42-a11y/veriledger
- **Live Interactive Workbench:** https://jesseforex42-a11y.github.io/veriledger/
- **Target Gno.land Testnet Deployment:** `https://latest.testnets.gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger` (`onyx-1`)
- **Automated Verification:** `6/6` `gno test -v` + filetest PASS + Live Onyx-1 ABCI MCP Server tests PASS + 3 HD `1580x918` screenshots visually verified (`0` overflow).

## Short Description
**VeriLedger** is an anti-frontrunning security audit and milestone bounty escrow protocol built natively in **Gno** for Gno.land. Unlike naive on-chain bounties that expose findings in the mempool, VeriLedger pairs a reusable pure Gno math/crypto package (`p/escrowmath`) with a stateful commit-reveal escrow realm (`r/veriledger`), a native multi-route `gnoweb` Markdown UI (`/`, `/bounty/<id>`, `/leaderboard`, `/stats.json`), a Zero-Indexer Model Context Protocol server (`mcp-server/index.mjs`) querying ABCI `vm/qrender` directly, and a live browser workbench with Adena & `gnokey` execution helpers.
