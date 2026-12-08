#!/usr/bin/env node
/**
 * VeriLedger Zero-Indexer MCP Server
 *
 * Exposes Gno.land realm state & commit-reveal cryptographic verification
 * directly over Tendermint2 ABCI JSON-RPC (`vm/qrender` and `vm/qeval`).
 * Zero centralized indexers or databases required.
 */

import crypto from "node:crypto";
import readline from "node:readline";

export const DEFAULT_RPC_URL =
  process.env.GNO_RPC_URL || "https://rpc.latest.testnets.gno.land:443";
export const DEFAULT_PKGPATH =
  process.env.VERILEDGER_PKGPATH ||
  "gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger";

export function buildCommitPreimage({ bountyId, researcher, salt, reportUri }) {
  if (bountyId === undefined || bountyId === null || Number(bountyId) < 0) {
    throw new Error("bounty_id must be a non-negative integer");
  }
  if (!researcher || !/^g1[a-z0-9]{38}$/.test(String(researcher).trim())) {
    throw new Error("researcher must be a valid g1 Bech32 address (40 chars)");
  }
  if (!salt || !String(salt).trim()) {
    throw new Error("salt must be non-empty");
  }
  if (!reportUri || !String(reportUri).trim()) {
    throw new Error("report_uri must be non-empty");
  }
  return `VERILEDGER_V1|${Number(bountyId)}|${String(researcher).trim()}|${salt}|${String(reportUri).trim()}`;
}

export function verifyCommitHash({
  bounty_id,
  researcher,
  salt,
  report_uri,
  expected_commit_hex,
}) {
  const preimage = buildCommitPreimage({
    bountyId: bounty_id,
    researcher,
    salt,
    reportUri: report_uri,
  });
  const computedHex = crypto
    .createHash("sha256")
    .update(preimage, "utf8")
    .digest("hex");

  let matches = null;
  if (expected_commit_hex !== undefined && expected_commit_hex !== "") {
    const normalized = String(expected_commit_hex).trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(normalized)) {
      throw new Error("expected_commit_hex must be 64 hexadecimal characters");
    }
    matches = crypto.timingSafeEqual(
      Buffer.from(computedHex, "utf8"),
      Buffer.from(normalized, "utf8")
    );
  }

  return {
    domain_prefix: "VERILEDGER_V1",
    preimage,
    commit_hex: computedHex,
    expected_commit_hex: expected_commit_hex || null,
    verified: matches,
  };
}

export async function abciQuery(rpcUrl, path, rawData) {
  const encoded = Buffer.from(rawData, "utf8").toString("base64");
  const resp = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "abci_query",
      params: { path, data: encoded },
    }),
  });
  if (!resp.ok) {
    throw new Error(`ABCI RPC HTTP ${resp.status}: ${resp.statusText}`);
  }
  const payload = await resp.json();
  if (payload.error) {
    throw new Error(
      `ABCI RPC error ${payload.error.code}: ${payload.error.message} (${payload.error.data || ""})`
    );
  }
  const response = payload.result?.response;
  const base = response?.ResponseBase;
  if (!base) {
    throw new Error("Malformed ABCI response: missing ResponseBase");
  }
  if (base.Error) {
    throw new Error(`GnoVM ABCI error: ${JSON.stringify(base.Error)}`);
  }
  const decoded = base.Data
    ? Buffer.from(base.Data, "base64").toString("utf8")
    : "";
  return {
    height: response.Height ?? "0",
    data: decoded,
    log: base.Log || "",
  };
}

export function extractQEvalString(rawResult) {
  // vm/qeval returns Gno typed output like ("..." string)
  const trimmed = rawResult.trim();
  const match = trimmed.match(/^\("([\s\S]*)"\s+string\)$/);
  if (!match) return trimmed;
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
}

export const TOOLS = [
  {
    name: "list_bounties",
    description:
      "Query all funded VeriLedger bounties directly from Gno.land ABCI vm/qeval & vm/qrender with zero centralized indexer.",
    inputSchema: {
      type: "object",
      properties: {
        rpc_url: { type: "string", description: "Gno.land Tendermint2 RPC URL" },
        pkgpath: { type: "string", description: "VeriLedger realm package path" },
      },
    },
  },
  {
    name: "get_bounty",
    description:
      "Fetch full bounty escrow metadata and rendered audit trail for a specific bounty_id via Gno.land ABCI RPC.",
    inputSchema: {
      type: "object",
      properties: {
        bounty_id: { type: "integer", description: "Numeric bounty ID" },
        rpc_url: { type: "string" },
        pkgpath: { type: "string" },
      },
      required: ["bounty_id"],
    },
  },
  {
    name: "verify_commit_hash",
    description:
      "Compute and constant-time verify a VeriLedger domain-separated SHA-256 commit-reveal digest.",
    inputSchema: {
      type: "object",
      properties: {
        bounty_id: { type: "integer" },
        researcher: { type: "string", description: "Bech32 g1... researcher address" },
        salt: { type: "string" },
        report_uri: { type: "string" },
        expected_commit_hex: {
          type: "string",
          description: "Optional 64-char hex digest to compare against",
        },
      },
      required: ["bounty_id", "researcher", "salt", "report_uri"],
    },
  },
  {
    name: "render_realm_state",
    description:
      "Execute Gno.land ABCI vm/qrender on any VeriLedger route ('', 'leaderboard', 'verify', 'bounty/<id>') or any Gno realm.",
    inputSchema: {
      type: "object",
      properties: {
        route: { type: "string", description: "Render path after ':'" },
        rpc_url: { type: "string" },
        pkgpath: { type: "string" },
      },
    },
  },
  {
    name: "get_protocol_stats",
    description:
      "Fetch live protocol TVL, cumulative payouts, fee bps, and chain height via vm/qeval GetStatsJSON().",
    inputSchema: {
      type: "object",
      properties: {
        rpc_url: { type: "string" },
        pkgpath: { type: "string" },
      },
    },
  },
];

export async function handleToolCall(name, args = {}) {
  const rpcUrl = args.rpc_url || DEFAULT_RPC_URL;
  const pkgpath = args.pkgpath || DEFAULT_PKGPATH;

  switch (name) {
    case "list_bounties": {
      const q = await abciQuery(rpcUrl, "vm/qeval", `${pkgpath}.GetBountiesJSON()`);
      const jsonStr = extractQEvalString(q.data);
      const bounties = JSON.parse(jsonStr || "[]");
      return {
        rpc_url: rpcUrl,
        pkgpath,
        height: q.height,
        count: bounties.length,
        bounties,
      };
    }
    case "get_bounty": {
      const id = Number(args.bounty_id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new Error("bounty_id must be a positive integer");
      }
      const [evalRes, renderRes] = await Promise.all([
        abciQuery(rpcUrl, "vm/qeval", `${pkgpath}.GetBountyJSON(${id})`),
        abciQuery(rpcUrl, "vm/qrender", `${pkgpath}:bounty/${id}`),
      ]);
      return {
        rpc_url: rpcUrl,
        pkgpath,
        height: evalRes.height,
        bounty: JSON.parse(extractQEvalString(evalRes.data) || "{}"),
        rendered_markdown: renderRes.data,
      };
    }
    case "verify_commit_hash": {
      return verifyCommitHash(args);
    }
    case "render_realm_state": {
      const route = args.route ? String(args.route).replace(/^\/+/, "") : "";
      const q = await abciQuery(rpcUrl, "vm/qrender", `${pkgpath}:${route}`);
      return {
        rpc_url: rpcUrl,
        pkgpath,
        route,
        height: q.height,
        markdown: q.data,
      };
    }
    case "get_protocol_stats": {
      const q = await abciQuery(rpcUrl, "vm/qeval", `${pkgpath}.GetStatsJSON()`);
      return {
        rpc_url: rpcUrl,
        pkgpath,
        height: q.height,
        stats: JSON.parse(extractQEvalString(q.data) || "{}"),
      };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function sendJson(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

export async function processJsonRpcMessage(msg) {
  const { id, method, params } = msg;
  if (method === "notifications/initialized") {
    return null;
  }
  try {
    if (method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "veriledger-mcp", version: "1.0.0" },
        },
      };
    }
    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    }
    if (method === "tools/call") {
      const data = await handleToolCall(params?.name, params?.arguments || {});
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        },
      };
    }
    if (id !== undefined) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      };
    }
    return null;
  } catch (err) {
    if (id === undefined) return null;
    return {
      jsonrpc: "2.0",
      id,
      result: {
        isError: true,
        content: [{ type: "text", text: `Error: ${err.message}` }],
      },
    };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const res = await processJsonRpcMessage(msg);
      if (res) sendJson(res);
    } catch (err) {
      sendJson({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: `Parse error: ${err.message}` },
      });
    }
  });
}
