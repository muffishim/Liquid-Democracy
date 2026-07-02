/**
 * Seed Intuition knowledge graph atoms for the liquid democracy demo.
 * Run from the frontend directory: node seed-atoms.mjs
 */
import { createWalletClient, createPublicClient, http, keccak256, toBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, "../contracts/.env");
const envContent = fs.readFileSync(envPath, "utf8");
const PRIVATE_KEY = envContent.match(/PRIVATE_KEY=(.+)/)[1].trim();

const account = privateKeyToAccount(PRIVATE_KEY);
console.log("Seeding from:", account.address);

const chain = {
  id: 13579,
  name: "Intuition Testnet",
  nativeCurrency: { name: "tTRUST", symbol: "tTRUST", decimals: 18 },
  rpcUrls: { default: { http: ["https://testnet.rpc.intuition.systems"] } },
};

const walletClient = createWalletClient({ account, chain, transport: http() });
const publicClient = createPublicClient({ chain, transport: http() });

const VAULT = "0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91";
const ABI = [
  { name: "createAtom",  type: "function", inputs: [{ name: "atomUri", type: "bytes" }], outputs: [{ name: "id", type: "uint256" }], stateMutability: "payable" },
  { name: "createTriple", type: "function", inputs: [{ name: "subjectId", type: "uint256" }, { name: "predicateId", type: "uint256" }, { name: "objectId", type: "uint256" }], outputs: [{ name: "id", type: "uint256" }], stateMutability: "payable" },
  { name: "getAtomCost",  type: "function", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { name: "getTripleCost", type: "function", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { name: "atomsByHash", type: "function", inputs: [{ name: "h", type: "bytes32" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
];

async function lookupAtom(name) {
  const hash = keccak256(toBytes(name));
  const id = await publicClient.readContract({ address: VAULT, abi: ABI, functionName: "atomsByHash", args: [hash] });
  return id > 0n ? id : null;
}

async function createAtom(name, cost) {
  const uri = toBytes(name);

  // Check if already exists
  const existing = await lookupAtom(name);
  if (existing !== null) {
    console.log(`  "${name}" already exists → id: ${existing}`);
    return existing;
  }

  // Simulate first to get the return value and surface errors clearly
  let expectedId;
  try {
    const { result } = await publicClient.simulateContract({
      address: VAULT, abi: ABI, functionName: "createAtom",
      args: [uri], value: cost * 5n, account: account.address, gas: 2_000_000n,
    });
    expectedId = result;
    console.log(`  simulate "${name}" → id: ${result}`);
  } catch (e) {
    console.error(`  simulate "${name}" FAILED:`, e.shortMessage ?? e.message);
    if (e.cause?.message) console.error("    cause:", e.cause.message);
    return null;
  }

  const hash = await walletClient.writeContract({
    address: VAULT, abi: ABI, functionName: "createAtom",
    args: [uri], value: cost * 5n, gas: 2_000_000n,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  created "${name}" → id: ${expectedId}  tx: ${hash}  status: ${receipt.status}`);
  return expectedId;
}

async function createTriple(subId, predId, objId, cost, label) {
  let expectedId;
  try {
    const { result } = await publicClient.simulateContract({
      address: VAULT, abi: ABI, functionName: "createTriple",
      args: [subId, predId, objId], value: cost * 5n, account: account.address, gas: 2_000_000n,
    });
    expectedId = result;
    console.log(`  simulate triple(${label}) → id: ${result}`);
  } catch (e) {
    console.error(`  simulate triple(${label}) FAILED:`, e.shortMessage ?? e.message);
    if (e.cause?.message) console.error("    cause:", e.cause.message);
    return null;
  }

  const hash = await walletClient.writeContract({
    address: VAULT, abi: ABI, functionName: "createTriple",
    args: [subId, predId, objId], value: cost * 5n, gas: 2_000_000n,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  created triple(${label}) → id: ${expectedId}  tx: ${hash}  status: ${receipt.status}`);
  return expectedId;
}

async function main() {
  const atomCost   = await publicClient.readContract({ address: VAULT, abi: ABI, functionName: "getAtomCost" });
  const tripleCost = await publicClient.readContract({ address: VAULT, abi: ABI, functionName: "getTripleCost" });
  console.log(`atomCost: ${atomCost} wei   tripleCost: ${tripleCost} wei\n`);

  console.log("=== Creating atoms ===");
  const designId    = await createAtom("design",             atomCost);
  const brandingId  = await createAtom("branding",           atomCost);
  const uxId        = await createAtom("ux",                 atomCost);
  const logoId      = await createAtom("logo",               atomCost);
  const predicateId = await createAtom("is a sub-domain of", atomCost);

  if (!designId || !brandingId || !uxId || !logoId || !predicateId) {
    console.error("\nOne or more atoms failed. Stopping before triples.");
    return;
  }

  console.log("\n=== Creating triples ===");
  await createTriple(brandingId, predicateId, designId,   tripleCost, "branding→design");
  await createTriple(uxId,       predicateId, designId,   tripleCost, "ux→design");
  await createTriple(logoId,     predicateId, brandingId, tripleCost, "logo→branding");

  console.log("\n=== Copy these into frontend/.env ===");
  console.log(`VITE_ATOM_DESIGN=${designId}`);
  console.log(`VITE_ATOM_BRANDING=${brandingId}`);
  console.log(`VITE_ATOM_UX=${uxId}`);
  console.log(`VITE_ATOM_LOGO=${logoId}`);
  console.log(`VITE_ATOM_PREDICATE=${predicateId}`);
}

main().catch(console.error);
