// Pact Network — Arc Testnet dashboard.
// Read-only. No keys. No tx. Just live RPC reads against the deployed contracts.

import {
  createPublicClient, http, stringToHex, formatUnits, decodeEventLog,
} from "https://esm.sh/viem@2.21.0";

// --- config (pinned, mirrors src/config.ts) ---
const ARC_RPC = "https://rpc.testnet.arc.network";
const CHAIN_ID = 5042002;
const REGISTRY = "0x056BAC33546b5b51B8CF6f332379651f715B889C";
const POOL     = "0xa6135d9C6BFA0F256B9DeBa10d76C7698329aFdE";
const SETTLER  = "0xe461CE50ef53BFC10945B101FB94b11Ec5eB591f";
const SCAN     = "https://testnet.arcscan.app";

// CallSettled event signature (from PactSettler ABI).
const CALL_SETTLED_TOPIC = "0x6884720a8479645f77c753251ab0b8f919333116f952044ef1006b8a237473c5";

// Minimal ABI subset — only what the dashboard reads.
const POOL_ABI = [
  {
    type: "function", stateMutability: "view", name: "balanceOf",
    inputs: [{ name: "slug", type: "bytes16" }],
    outputs: [{ type: "tuple", components: [
      { name: "currentBalance", type: "uint64" },
      { name: "totalDeposits",  type: "uint64" },
      { name: "totalPremiums",  type: "uint64" },
      { name: "totalRefunds",   type: "uint64" },
      { name: "createdAt",      type: "uint64" },
    ]}],
  },
];
const REGISTRY_ABI = [
  { type: "function", stateMutability: "view", name: "isRegistered",
    inputs: [{ name: "slug", type: "bytes16" }],
    outputs: [{ type: "bool" }] },
  { type: "function", stateMutability: "view", name: "protocolPaused",
    inputs: [],
    outputs: [{ type: "bool" }] },
  { type: "function", stateMutability: "view", name: "getEndpointConfig",
    inputs: [{ name: "slug", type: "bytes16" }],
    outputs: [{ type: "tuple", components: [
      { name: "agentTokenId",          type: "uint256" },
      { name: "flatPremium",           type: "uint96" },
      { name: "percentBps",            type: "uint16" },
      { name: "imputedCost",           type: "uint96" },
      { name: "latencySloMs",          type: "uint16" },
      { name: "exposureCapPerHour",    type: "uint96" },
      { name: "currentPeriodStart",    type: "uint64" },
      { name: "currentPeriodRefunds",  type: "uint96" },
      { name: "totalCalls",            type: "uint64" },
      { name: "totalBreaches",         type: "uint64" },
      { name: "totalPremiums",         type: "uint96" },
      { name: "totalRefunds",          type: "uint96" },
      { name: "lastUpdated",           type: "uint64" },
      { name: "paused",                type: "bool" },
      { name: "exists",                type: "bool" },
    ]}],
  },
];
const SETTLER_EVENT_ABI = [
  { type: "event", name: "CallSettled",
    inputs: [
      { name: "callId",       type: "bytes16", indexed: true },
      { name: "slug",         type: "bytes16", indexed: true },
      { name: "agent",        type: "address", indexed: true },
      { name: "premium",      type: "uint64",  indexed: false },
      { name: "refund",       type: "uint64",  indexed: false },
      { name: "actualRefund", type: "uint64",  indexed: false },
      { name: "status",       type: "uint8",   indexed: false },
      { name: "breach",       type: "bool",    indexed: false },
      { name: "latencyMs",    type: "uint32",  indexed: false },
      { name: "timestamp",    type: "uint64",  indexed: false },
    ]
  },
];

const STATUS_NAME = {
  0: "Settled", 1: "DelegateFailed", 2: "PoolDepleted", 3: "ExposureCapClamped",
};

const client = createPublicClient({
  chain: { id: CHAIN_ID, name: "arc-testnet" },
  transport: http(ARC_RPC),
});

function $(id) { return document.getElementById(id); }
function setText(id, v) { const el = $(id); if (el) el.textContent = v; }
function fmtUsdc(units) {
  const u = BigInt(units);
  const whole = u / 1_000_000n;
  const frac = (u % 1_000_000n).toString().padStart(6, "0");
  return `${whole}.${frac}`;
}
function slugBytes16(slug) {
  return stringToHex(slug, { size: 16 });
}
function shortHash(h) { return `${h.slice(0, 8)}…${h.slice(-6)}`; }

function setStatus(text, kind) {
  const el = $("status");
  if (!el) return;
  el.textContent = text;
  el.className = `small`;
  if (kind === "ok")   el.style.color = "var(--good)";
  if (kind === "warn") el.style.color = "var(--warn)";
  if (kind === "bad")  el.style.color = "var(--bad)";
  if (!kind)            el.style.color = "var(--muted)";
}

async function load() {
  const slug = $("slug").value.trim() || "arc-grant-demo";
  const slugHex = slugBytes16(slug);
  setStatus(`refreshing slug "${slug}"…`);

  try {
    const [registered, paused, pool, headBlock] = await Promise.all([
      client.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: "isRegistered", args: [slugHex] }),
      client.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: "protocolPaused" }),
      client.readContract({ address: POOL, abi: POOL_ABI, functionName: "balanceOf", args: [slugHex] }),
      client.getBlockNumber(),
    ]);

    setText("m-balance",  fmtUsdc(pool.currentBalance));
    setText("m-deposits", fmtUsdc(pool.totalDeposits));
    setText("m-premiums", fmtUsdc(pool.totalPremiums));
    setText("m-refunds",  fmtUsdc(pool.totalRefunds));

    const ePauseEl = $("e-paused");
    ePauseEl.innerHTML = paused
      ? `<span class="pill bad">paused</span>`
      : `<span class="pill ok">live</span>`;
    const eRegEl = $("e-registered");
    eRegEl.innerHTML = registered
      ? `<span class="pill ok">yes</span>`
      : `<span class="pill warn">no — run demo to register</span>`;

    if (registered) {
      try {
        const cfg = await client.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: "getEndpointConfig", args: [slugHex] });
        setText("e-sla", `${cfg.latencySloMs} ms`);
        setText("e-calls", cfg.totalCalls.toString());
        setText("e-breaches", cfg.totalBreaches.toString());
        setText("e-cap", `${fmtUsdc(cfg.exposureCapPerHour)} USDC`);
      } catch (e) {
        setText("e-sla", "—");
      }
    }

    // Pull CallSettled logs for this slug across the last ~30k blocks (~12h on Arc).
    const fromBlock = headBlock > 30000n ? headBlock - 30000n : 0n;
    const logs = await client.getLogs({
      address: SETTLER,
      event: SETTLER_EVENT_ABI[0],
      args: { slug: slugHex },
      fromBlock,
      toBlock: headBlock,
    });

    const events = logs.slice(-20).reverse().map((log) => {
      const ev = decodeEventLog({ abi: SETTLER_EVENT_ABI, data: log.data, topics: log.topics });
      return {
        block: log.blockNumber,
        txHash: log.transactionHash,
        callId: ev.args.callId,
        premium: ev.args.premium,
        refund: ev.args.refund,
        actualRefund: ev.args.actualRefund,
        status: Number(ev.args.status),
        breach: ev.args.breach,
        latencyMs: ev.args.latencyMs,
      };
    });

    const tbody = $("events");
    if (events.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="small">no settlements yet for this slug</td></tr>`;
    } else {
      tbody.innerHTML = events.map((e) => `
        <tr>
          <td>${e.block}</td>
          <td><span class="pill ${e.status === 0 ? 'ok' : (e.status === 2 || e.status === 1 ? 'bad' : 'warn')}">${STATUS_NAME[e.status] || e.status}</span></td>
          <td>${e.breach ? '<span class="pill warn">breach</span>' : '<span class="small">—</span>'}</td>
          <td>${e.latencyMs}ms</td>
          <td>${fmtUsdc(e.premium)}</td>
          <td>${fmtUsdc(e.actualRefund)}${e.actualRefund !== e.refund ? ' <span class="small">(clamped)</span>' : ''}</td>
          <td><span class="small">${shortHash(e.callId)}</span></td>
          <td><a target="_blank" rel="noopener" href="${SCAN}/tx/${e.txHash}">${shortHash(e.txHash)}</a></td>
        </tr>
      `).join("");
    }

    setStatus(`updated — block ${headBlock} · ${events.length} events`, "ok");
  } catch (e) {
    console.error(e);
    setStatus(`error: ${e.message || e}`, "bad");
  }
}

function initLinks() {
  $("link-registry").href = `${SCAN}/address/${REGISTRY}`;
  $("link-pool").href     = `${SCAN}/address/${POOL}`;
  $("link-settler").href  = `${SCAN}/address/${SETTLER}`;
  $("rpc-url").textContent = ARC_RPC;

  const qs = new URLSearchParams(location.search);
  const fromQs = qs.get("slug");
  if (fromQs) $("slug").value = fromQs;

  $("refresh").addEventListener("click", load);
  $("slug").addEventListener("change", load);
}

initLinks();
load();
setInterval(load, 8000);
