import assert from "node:assert/strict";
import {
  verifyCommitHash,
  processJsonRpcMessage,
  handleToolCall,
} from "./index.mjs";

async function run() {
  // 1. Verify commit-reveal digest generation + constant-time match & mismatch
  const alice = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";
  const res1 = verifyCommitHash({
    bounty_id: 1,
    researcher: alice,
    salt: "salt-123",
    report_uri: "ipfs://QmProof",
  });
  assert.equal(res1.commit_hex.length, 64);
  assert.equal(
    res1.preimage,
    "VERILEDGER_V1|1|g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5|salt-123|ipfs://QmProof"
  );

  const resMatch = verifyCommitHash({
    bounty_id: 1,
    researcher: alice,
    salt: "salt-123",
    report_uri: "ipfs://QmProof",
    expected_commit_hex: res1.commit_hex,
  });
  assert.equal(resMatch.verified, true);

  const resMismatch = verifyCommitHash({
    bounty_id: 1,
    researcher: "g1akeqsvhucjt8gf5yupyzjxsjd29wv8fayng37c",
    salt: "salt-123",
    report_uri: "ipfs://QmProof",
    expected_commit_hex: res1.commit_hex,
  });
  assert.equal(resMismatch.verified, false);

  // 2. Verify MCP JSON-RPC initialize & tools/list
  const initResp = await processJsonRpcMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {},
  });
  assert.equal(initResp.result.serverInfo.name, "veriledger-mcp");

  const listResp = await processJsonRpcMessage({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
  });
  const toolNames = listResp.result.tools.map((t) => t.name);
  assert.deepEqual(toolNames, [
    "list_bounties",
    "get_bounty",
    "verify_commit_hash",
    "render_realm_state",
    "get_protocol_stats",
  ]);

  // 3. Live ABCI vm/qrender check against public Gno.land Onyx-1 testnet
  const liveRender = await handleToolCall("render_realm_state", {
    rpc_url: "https://rpc.latest.testnets.gno.land:443",
    pkgpath: "gno.land/r/sys/cla",
    route: "",
  });
  assert.ok(
    liveRender.markdown.includes("Contributor License Agreement"),
    "Expected live onyx-1 vm/qrender output"
  );

  console.log("ALL MCP SERVER UNIT + LIVE ONYX-1 ABCI TESTS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
