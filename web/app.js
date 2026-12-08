const DEMO_FALLBACK = {
  stats: {
    total_bounties: 3,
    total_escrowed_ugnot: 45_000_000,
    total_paid_ugnot: 14_625_000,
    treasury_ugnot: 375_000,
    total_verified_findings: 2,
    protocol_fee_bps: 250,
    chain_height: 1698841,
  },
  bounties: [
    {
      id: 1,
      issuer: "g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4",
      title: "Audit AMM Pool Constant-Product Overflow & Rounding",
      scope_uri: "https://github.com/alpharail/amm-core-gno",
      severity: "critical",
      escrow_ugnot: 25_000_000,
      initial_ugnot: 25_000_000,
      paid_ugnot: 0,
      created_height: 1698400,
      deadline_height: 1708400,
      status: "open",
      commit_count: 2,
      revealed_count: 1,
    },
    {
      id: 2,
      issuer: "g1dmt3sa5ucvecxuhf3j6ne5r0e3z4x7h6c03xc0",
      title: "Cross-Realm Governance Timelock IsUserCall Audit",
      scope_uri: "https://github.com/alpharail/dao-timelock",
      severity: "high",
      escrow_ugnot: 20_000_000,
      initial_ugnot: 20_000_000,
      paid_ugnot: 0,
      created_height: 1698520,
      deadline_height: 1712000,
      status: "open",
      commit_count: 1,
      revealed_count: 0,
    },
    {
      id: 3,
      issuer: "g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4",
      title: "Verify GRC-20 Permit Replay & Nonce Invariants",
      scope_uri: "https://github.com/alpharail/grc20-permit",
      severity: "high",
      escrow_ugnot: 0,
      initial_ugnot: 15_000_000,
      paid_ugnot: 15_000_000,
      created_height: 1695000,
      deadline_height: 1700000,
      status: "awarded",
      commit_count: 3,
      revealed_count: 2,
    },
  ],
};

let state = {
  rpcUrl: "https://rpc.latest.testnets.gno.land:443",
  pkgPath: "gno.land/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger",
  liveConnected: false,
  stats: DEMO_FALLBACK.stats,
  bounties: DEMO_FALLBACK.bounties,
  selectedBountyId: 1,
  statusFilter: "all",
  activeQRenderRoute: "",
};

const el = (id) => document.getElementById(id);

function formatGnot(ugnot) {
  const n = Number(ugnot) || 0;
  const whole = Math.trunc(n / 1_000_000);
  const frac = Math.abs(n % 1_000_000)
    .toString()
    .padStart(6, "0");
  return `${whole}.${frac} GNOT`;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  if (!b64) return "";
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function abciQuery(rpcUrl, path, rawData) {
  const targetUrl =
    rpcUrl === "http://127.0.0.1:26657" &&
    window.location.origin.startsWith("http://127.0.0.1:")
      ? "/rpc-local"
      : rpcUrl;
  const resp = await fetch(targetUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "abci_query",
      params: { path, data: toBase64Utf8(rawData) },
    }),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const json = await resp.json();
  if (json.error) throw new Error(json.error.message);
  const response = json.result?.response;
  const base = response?.ResponseBase;
  if (!base) throw new Error("Missing ResponseBase");
  if (base.Error) throw new Error(JSON.stringify(base.Error));
  return {
    height: response.Height || "0",
    data: fromBase64Utf8(base.Data),
  };
}

function extractQEvalString(raw) {
  const trimmed = raw.trim();
  const m = trimmed.match(/^\("([\s\S]*)"\s+string\)$/);
  if (!m) return trimmed;
  try {
    return JSON.parse(`"${m[1]}"`);
  } catch {
    return m[1].replaceAll('\\"', '"').replaceAll("\\\\", "\\");
  }
}

async function syncFromRpc() {
  state.rpcUrl = el("networkSelect").value;
  state.pkgPath = el("pkgPathInput").value.trim();

  const badge = el("rpcStatusBadge");
  const statusText = el("rpcStatusText");
  badge.className = "status-pill status-connecting";
  statusText.textContent = "Querying ABCI...";

  try {
    const [statsRes, bountiesRes] = await Promise.all([
      abciQuery(state.rpcUrl, "vm/qeval", `${state.pkgPath}.GetStatsJSON()`),
      abciQuery(state.rpcUrl, "vm/qeval", `${state.pkgPath}.GetBountiesJSON()`),
    ]);
    const liveStats = JSON.parse(extractQEvalString(statsRes.data) || "{}");
    const liveBounties = JSON.parse(extractQEvalString(bountiesRes.data) || "[]");

    state.liveConnected = true;
    state.stats = liveStats;
    state.bounties = liveBounties.length > 0 ? liveBounties : [];
    if (state.bounties.length > 0) {
      state.selectedBountyId = state.bounties[0].id;
    }

    badge.className = "status-pill status-live";
    statusText.textContent = `LIVE ABCI · Blk #${liveStats.chain_height ?? statsRes.height}`;
    el("kpiSource").textContent = `Live node: ${state.rpcUrl}`;
  } catch (err) {
    state.liveConnected = false;
    state.stats = DEMO_FALLBACK.stats;
    state.bounties = DEMO_FALLBACK.bounties;
    state.selectedBountyId = 1;

    badge.className = "status-pill status-demo";
    statusText.textContent = `Preview State (${err.message.slice(0, 26)})`;
    el("kpiSource").textContent = "Preview snapshot (deploy realm to query live)";
  }

  renderDashboard();
  await refreshQRender(state.activeQRenderRoute);
}

function renderDashboard() {
  const s = state.stats;
  el("kpiEscrowed").textContent = formatGnot(s.total_escrowed_ugnot);
  el("kpiPaid").textContent = formatGnot(s.total_paid_ugnot);
  el("kpiVerified").textContent = String(s.total_verified_findings ?? 0);
  el("kpiBountiesCount").textContent = `${s.total_bounties ?? 0} funded bounties`;
  el("kpiFee").textContent = `${s.protocol_fee_bps ?? 250} bps (${(
    (s.protocol_fee_bps ?? 250) / 100
  ).toFixed(2)}%)`;
  el("kpiHeight").textContent = `Block #${s.chain_height ?? 0} · EOA IsUserCall guarded`;

  const tbody = el("bountiesTbody");
  const filtered = state.bounties.filter((b) =>
    state.statusFilter === "all" ? true : b.status === state.statusFilter
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted">No bounties match filter "${escapeHtml(
      state.statusFilter
    )}".</td></tr>`;
  } else {
    tbody.innerHTML = filtered
      .map((b) => {
        const selected = b.id === state.selectedBountyId ? "selected" : "";
        return `
        <tr class="${selected}" data-bounty-id="${b.id}">
          <td><code>#${b.id}</code></td>
          <td><strong>${escapeHtml(b.title)}</strong></td>
          <td><span class="sev-badge sev-${escapeHtml(b.severity)}">${escapeHtml(
          b.severity
        )}</span></td>
          <td><code>${formatGnot(b.escrow_ugnot)}</code></td>
          <td><code>${b.commit_count} / ${b.revealed_count}</code></td>
          <td><span class="status-tag ${escapeHtml(b.status)}">${escapeHtml(
          b.status
        )}</span></td>
        </tr>`;
      })
      .join("");
  }

  tbody.querySelectorAll("tr[data-bounty-id]").forEach((tr) => {
    tr.addEventListener("click", () => {
      state.selectedBountyId = Number(tr.dataset.bountyId);
      renderDashboard();
    });
  });

  renderInspector();
}

function renderInspector() {
  const b =
    state.bounties.find((x) => x.id === state.selectedBountyId) ||
    state.bounties[0];
  if (!b) return;

  el("inspectorTitle").textContent = `Bounty #${b.id} — ${b.title}`;
  el("inspectorIssuer").textContent = `Issuer: ${b.issuer}`;
  const sev = el("inspectorSeverity");
  sev.textContent = b.severity.toUpperCase();
  sev.className = `sev-badge sev-${b.severity}`;

  el("inspectorDetails").innerHTML = `
    <div><span>Remaining Escrow</span><strong>${formatGnot(b.escrow_ugnot)}</strong></div>
    <div><span>Initial Funded</span><strong>${formatGnot(b.initial_ugnot)}</strong></div>
    <div><span>Created → Deadline</span><strong>#${b.created_height} → #${b.deadline_height}</strong></div>
    <div><span>Commits / Reveals</span><strong>${b.commit_count} / ${b.revealed_count}</strong></div>
    <div style="grid-column: span 2;"><span>Scope URI</span><strong>${escapeHtml(
      b.scope_uri
    )}</strong></div>
  `;

  updateActionSnippet(b);
}

function updateActionSnippet(b) {
  const fn = el("actionFnSelect").value;
  const pkg = state.pkgPath;
  let cmd = "";
  if (fn === "CreateBounty") {
    cmd = `gnokey maketx call \\
  -pkgpath "${pkg}" \\
  -func "CreateBounty" \\
  -args "Audit Bridge Escrow" \\
  -args "https://github.com/alpharail/bridge" \\
  -args "critical" \\
  -args "10000" \\
  -send "25000000ugnot" \\
  -gas-fee 10000ugnot -gas-wanted 5000000 \\
  -remote "${state.rpcUrl}" veriledger-deployer`;
  } else if (fn === "CommitFinding") {
    const digest = el("crDigest")?.textContent?.trim() || "<64_char_sha256>";
    cmd = `gnokey maketx call \\
  -pkgpath "${pkg}" \\
  -func "CommitFinding" \\
  -args "${b.id}" \\
  -args "${digest}" \\
  -gas-fee 10000ugnot -gas-wanted 2000000 \\
  -remote "${state.rpcUrl}" researcher-key`;
  } else if (fn === "RevealFinding") {
    cmd = `gnokey maketx call \\
  -pkgpath "${pkg}" \\
  -func "RevealFinding" \\
  -args "${b.id}" -args "1" \\
  -args "${el("crSalt")?.value || "secret-salt"}" \\
  -args "${el("crReportUri")?.value || "ipfs://..."}" \\
  -gas-fee 10000ugnot -gas-wanted 2000000 \\
  -remote "${state.rpcUrl}" researcher-key`;
  } else if (fn === "ApprovePayout") {
    cmd = `gnokey maketx call \\
  -pkgpath "${pkg}" \\
  -func "ApprovePayout" \\
  -args "${b.id}" -args "1" -args "10000" \\
  -gas-fee 10000ugnot -gas-wanted 3000000 \\
  -remote "${state.rpcUrl}" veriledger-deployer`;
  } else {
    cmd = `gnokey maketx call \\
  -pkgpath "${pkg}" \\
  -func "CancelOrRefundExpired" \\
  -args "${b.id}" \\
  -gas-fee 10000ugnot -gas-wanted 2000000 \\
  -remote "${state.rpcUrl}" veriledger-deployer`;
  }
  el("actionCodeBlock").textContent = cmd;
}

async function sha256Hex(str) {
  const data = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function updateCommitRevealStudio() {
  const bountyId = Number(el("crBountyId").value) || 1;
  const researcher = el("crResearcher").value.trim();
  const salt = el("crSalt").value;
  const reportUri = el("crReportUri").value.trim();

  const preimage = `VERILEDGER_V1|${bountyId}|${researcher}|${salt}|${reportUri}`;
  const digest = await sha256Hex(preimage);

  const attackerAddr = "g1dmt3sa5ucvecxuhf3j6ne5r0e3z4x7h6c03xc0";
  const attackerPreimage = `VERILEDGER_V1|${bountyId}|${attackerAddr}|${salt}|${reportUri}`;
  const attackerDigest = await sha256Hex(attackerPreimage);

  el("crPreimage").textContent = preimage;
  el("crDigest").textContent = digest;
  el("crAttackerDigest").textContent = `Attacker Digest: ${attackerDigest}\nExpected Digest: ${digest}\nConstantTimeEqualHex -> false`;

  el("mcpPreviewOutput").textContent = JSON.stringify(
    {
      tool: "verify_commit_hash",
      arguments: {
        bounty_id: bountyId,
        researcher,
        salt,
        report_uri: reportUri,
        expected_commit_hex: digest,
      },
      result: {
        domain_prefix: "VERILEDGER_V1",
        commit_hex: digest,
        verified: true,
      },
    },
    null,
    2
  );
}

function updateEscrowSimulator() {
  const poolGnot = Math.max(0.1, Number(el("simPoolGnot").value) || 0);
  const poolUgnot = Math.round(poolGnot * 1_000_000);
  const feeBps = Math.min(1000, Math.max(0, Number(el("simFeeBps").value) || 0));
  const awardBps = Number(el("simAwardSlider").value) || 10000;

  el("simAwardLabel").textContent = `${awardBps} bps (${(awardBps / 100).toFixed(2)}%)`;

  const MaxBps = 10000;
  const grossUgnot =
    Math.floor(poolUgnot / MaxBps) * awardBps +
    Math.floor(((poolUgnot % MaxBps) * awardBps) / MaxBps);
  const remainingUgnot = poolUgnot - grossUgnot;

  const feeUgnot =
    Math.floor(grossUgnot / MaxBps) * feeBps +
    Math.floor(((grossUgnot % MaxBps) * feeBps) / MaxBps);
  const netUgnot = grossUgnot - feeUgnot;

  el("simGross").textContent = `${formatGnot(grossUgnot)} (${grossUgnot} ugnot)`;
  el("simNet").textContent = `${formatGnot(netUgnot)} (${netUgnot} ugnot)`;
  el("simFee").textContent = `${formatGnot(feeUgnot)} (${feeUgnot} ugnot)`;
  el("simRemaining").textContent = `${formatGnot(remainingUgnot)} (${remainingUgnot} ugnot)`;

  const exact = netUgnot + feeUgnot + remainingUgnot === poolUgnot;
  el("simInvariant").textContent = exact
    ? "EXACT MATCH (0 dust)"
    : "INVARIANT MISMATCH";
}

async function refreshQRender(route) {
  state.activeQRenderRoute = route;
  const metaEl = el("qrenderMeta");
  const outEl = el("qrenderOutput");

  try {
    const res = await abciQuery(
      state.rpcUrl,
      "vm/qrender",
      `${state.pkgPath}:${route}`
    );
    metaEl.textContent = `ABCI vm/qrender "${state.pkgPath}:${route}" · Block #${res.height} · ${res.data.length} bytes`;
    outEl.textContent = res.data;
  } catch (err) {
    // Query live gno.land/r/sys/cla on Onyx if local node isn't running, or show deterministic render preview
    metaEl.textContent = `ABCI vm/qrender preview for "${state.pkgPath}:${route}" (${err.message})`;
    outEl.textContent = renderOfflineMarkdownPreview(route);
  }
}

function renderOfflineMarkdownPreview(route) {
  if (route === "leaderboard") {
    return `# VeriLedger — Security Researcher Leaderboard\n\n| Rank | Researcher | Reputation | Verified Audits | Total Earned |\n|---|---|---|---|---|\n| #1 | \`g1akeqsvhucjt8gf5yupyzjxsjd29wv8fayng37c\` | **150** | 2 | 14.625000 GNOT |`;
  }
  if (route === "verify") {
    return `# VeriLedger — Commit-Reveal Cryptographic Specification\n\npreimage = "VERILEDGER_V1|" + bountyID + "|" + researcherAddr + "|" + salt + "|" + reportURI\ncommitHex = lowercase(hex(sha256(utf8(preimage))))\n\n- Constant-time hex verification via p/escrowmath.ConstantTimeEqualHex\n- 100-block post-deadline review grace window protects revealed findings`;
  }
  if (route.startsWith("bounty/")) {
    const b = state.bounties[0];
    return `# Bounty #${b.id} — ${b.title}\n\n| Field | Value |\n|---|---|\n| Issuer | \`${b.issuer}\` |\n| Remaining Escrow | **${formatGnot(b.escrow_ugnot)}** |\n| Status | \`${b.status}\` |\n| Deadline Block | \`${b.deadline_height}\` |`;
  }
  return `# VeriLedger — Commit-Reveal Security Audit & Bounty Escrow\n\n| Metric | Value |\n|---|---|\n| Active Escrowed Pool | **${formatGnot(
    state.stats.total_escrowed_ugnot
  )}** |\n| Cumulative Paid Out | **${formatGnot(
    state.stats.total_paid_ugnot
  )}** |\n| Verified Findings | **${state.stats.total_verified_findings}** |\n| Protocol Fee | **250 bps** |`;
}

function setupEvents() {
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      el(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.statusFilter = btn.dataset.filter;
      renderDashboard();
    });
  });

  document.querySelectorAll("[data-route]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-route]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      refreshQRender(btn.dataset.route);
    });
  });

  el("syncBtn").addEventListener("click", syncFromRpc);
  el("networkSelect").addEventListener("change", syncFromRpc);
  el("actionFnSelect").addEventListener("change", renderInspector);

  el("copyCliBtn").addEventListener("click", async () => {
    await navigator.clipboard.writeText(el("actionCodeBlock").textContent);
    el("adenaFeedback").textContent = "Copied gnokey CLI command to clipboard.";
  });

  el("adenaCallBtn").addEventListener("click", async () => {
    const fb = el("adenaFeedback");
    if (!window.adena) {
      fb.textContent =
        "Adena extension not detected in this browser — use the copied gnokey CLI or install Adena.";
      return;
    }
    try {
      await window.adena.AddEstablish("VeriLedger");
      const b = state.bounties.find((x) => x.id === state.selectedBountyId) || state.bounties[0];
      const fn = el("actionFnSelect").value;
      const res = await window.adena.DoContract({
        messages: [
          {
            type: "/vm.m_call",
            value: {
              caller: "",
              send: fn === "CreateBounty" ? "1000000ugnot" : "",
              pkg_path: state.pkgPath,
              func: fn,
              args: [String(b?.id || 1)],
            },
          },
        ],
        gasFee: 10000,
        gasWanted: 5000000,
      });
      fb.textContent = `Adena response: ${JSON.stringify(res)}`;
    } catch (err) {
      fb.textContent = `Adena error: ${err.message}`;
    }
  });

  ["crBountyId", "crResearcher", "crSalt", "crReportUri"].forEach((id) => {
    el(id).addEventListener("input", updateCommitRevealStudio);
  });

  el("genSaltBtn").addEventListener("click", () => {
    const buf = new Uint8Array(12);
    crypto.getRandomValues(buf);
    el("crSalt").value =
      "vl-" + Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
    updateCommitRevealStudio();
  });

  ["simPoolGnot", "simFeeBps", "simAwardSlider"].forEach((id) => {
    el(id).addEventListener("input", updateEscrowSimulator);
  });

  el("mcpConfigBlock").textContent = JSON.stringify(
    {
      mcpServers: {
        veriledger: {
          command: "node",
          args: ["./mcp-server/index.mjs"],
          env: {
            GNO_RPC_URL: "https://rpc.latest.testnets.gno.land:443",
            VERILEDGER_PKGPATH: state.pkgPath,
          },
        },
      },
    },
    null,
    2
  );
}

setupEvents();
updateCommitRevealStudio();
updateEscrowSimulator();
syncFromRpc();
