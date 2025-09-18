import { useEffect, useState } from "react";
import {
  useAccount, useConnect, useDisconnect, usePublicClient, useWalletClient,
  useWriteContract, useWaitForTransactionReceipt
} from "wagmi";
// import { injected } from "wagmi/connectors";
import { formatUnits, parseEther, parseUnits } from "viem";
import type { Address } from "./addresses";
import { QUOTER_V2, SWAP_ROUTER_02, WETH9, USDC_SEPOLIA, ETH_PLACEHOLDER,
  FEE_500, FEE_3000, FEE_10000
} from "./addresses";
import { erc20Abi, quoterV2Abi, swapRouter02Abi } from "./abis";

const FEES = [FEE_500, FEE_3000, FEE_10000] as const;

export default function App() {
  const { address, isConnected } = useAccount();
  const { connectors, connectAsync } = useConnect();
  const { disconnect } = useDisconnect();
  const publicClient = usePublicClient();
  const { data: wallet } = useWalletClient();
  const { writeContractAsync } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { data: receipt } = useWaitForTransactionReceipt({ hash: txHash });

  // UI state
  const [tokenIn, setTokenIn] = useState<string>(ETH_PLACEHOLDER);
  const [tokenOut, setTokenOut] = useState<string>(USDC_SEPOLIA);
  const [amountIn, setAmountIn] = useState<string>("0.01");
  const [decIn, setDecIn] = useState<number>(18);
  const [decOut, setDecOut] = useState<number>(6);
  const [bestFee, setBestFee] = useState<number>(FEE_3000);
  const [quote, setQuote] = useState<string>("-");
  const [needsApproval, setNeedsApproval] = useState(false);

  const isETHin = tokenIn === ETH_PLACEHOLDER;
  const isETHout = tokenOut === ETH_PLACEHOLDER;

  // helpers
  const isAddress = (s: string): s is Address => /^0x[0-9a-fA-F]{40}$/.test(s);

  async function decimalsOf(s: string) {
    if (!publicClient) return 18;
    if (!isAddress(s)) return 18;     // ETH fallback
    const d = await publicClient.readContract({ address: s, abi: erc20Abi, functionName: "decimals" });
    return Number(d);
  }

  // fetch decimals on change
  useEffect(() => {
    (async () => {
      setDecIn(await decimalsOf(tokenIn));
      setDecOut(await decimalsOf(tokenOut));
    })();
  }, [tokenIn, tokenOut, publicClient]);

  // quote: try fee tiers until one succeeds, pick the highest output
  useEffect(() => {
    (async () => {
      try {
        if (!publicClient || !amountIn) { setQuote("-"); return; }
        // Normalize ETH -> WETH for quoting
        const tIn = isETHin ? WETH9 : (tokenIn as Address);
        const tOut = isETHout ? WETH9 : (tokenOut as Address);
        if (tIn.toLowerCase() === tOut.toLowerCase()) { setQuote("-"); return; }

        const amountInRaw = isETHin ? parseEther(amountIn) : parseUnits(amountIn, decIn);

        let best = 0n; let bestTier: number = 3000;

        for (const fee of FEES) {
          try {
            const res = await publicClient.readContract({
              address: QUOTER_V2,
              abi: quoterV2Abi,
              functionName: "quoteExactInputSingle",
              args: [{
                tokenIn: tIn,
                tokenOut: tOut,
                amountIn: amountInRaw,
                fee,
                sqrtPriceLimitX96: 0n
              }]
            });
            const amountOut = (res as readonly any[])[0] as bigint;
            if (amountOut > best) { best = amountOut; bestTier = fee; }
          } catch { /* pool for this fee may not exist; try next */ }
        }

        if (best === 0n) { setQuote("No pool/liquidity"); return; }

        setBestFee(bestTier);
        setQuote(formatUnits(best, decOut));
      } catch {
        setQuote("Quote error");
      }
    })();
  }, [publicClient, tokenIn, tokenOut, amountIn, decIn, decOut, isETHin, isETHout]);

  // allowance check (only when tokenIn is ERC20)
  useEffect(() => {
    (async () => {
      try {
        if (!publicClient || !address || isETHin || !isAddress(tokenIn)) { setNeedsApproval(false); return; }
        const allowance: bigint = await publicClient.readContract({
          address: tokenIn as Address,
          abi: erc20Abi,
          functionName: "allowance",
          args: [address, SWAP_ROUTER_02],
        });
        const required = parseUnits(amountIn || "0", decIn);
        setNeedsApproval(allowance < required);
      } catch {
        setNeedsApproval(true);
      }
    })();
  }, [publicClient, address, tokenIn, amountIn, decIn, isETHin]);

 async function connect() {
  await connectAsync({ connector: connectors[0] });
}


  async function approve() {
    if (!wallet || isETHin || !isAddress(tokenIn)) return;
    const amt = parseUnits(amountIn || "0", decIn);
    const hash = await writeContractAsync({
      address: tokenIn as Address,
      abi: erc20Abi,
      functionName: "approve",
      args: [SWAP_ROUTER_02, amt],
    });
    setTxHash(hash);
  }

  async function swap() {
    if (!wallet || !address) return;
    if (!quote || quote === "-" || quote.startsWith("No") || quote.includes("error")) return;

    const tIn = isETHin ? WETH9 : (tokenIn as Address);
    const tOut = isETHout ? WETH9 : (tokenOut as Address);

    const amountInRaw = isETHin ? parseEther(amountIn) : parseUnits(amountIn, decIn);
    const amountOutMin = (parseUnits(quote, decOut) * 995n) / 1000n; // 0.5% slippage

    // Single-pool swap (exactInputSingle)
    const params = {
      tokenIn: tIn,
      tokenOut: tOut,
      fee: bestFee as any,
      recipient: address,
      amountIn: amountInRaw,
      amountOutMinimum: amountOutMin,
      sqrtPriceLimitX96: 0n,
    };

    if (isETHin) {
      const hash = await writeContractAsync({
        address: SWAP_ROUTER_02,
        abi: swapRouter02Abi,
        functionName: "exactInputSingle",
        args: [params],
        value: amountInRaw, // send ETH; router wraps to WETH under the hood
      });
      setTxHash(hash);
    } else {
      const hash = await writeContractAsync({
        address: SWAP_ROUTER_02,
        abi: swapRouter02Abi,
        functionName: "exactInputSingle",
        args: [params],
      });
      setTxHash(hash);
    }
  }

  return (
    <div style={{ maxWidth: 460, margin: "40px auto", padding: 20, border: "1px solid #ddd", borderRadius: 12, fontFamily: "ui-sans-serif" }}>
      <h2 style={{ marginBottom: 16 }}>Uniswap v3 Swap — Sepolia</h2>

      {!isConnected ? (
        <button onClick={connect} style={{ width: "100%", padding: 10, marginBottom: 16 }}>Connect Wallet</button>
      ) : (
        <button onClick={() => disconnect()} style={{ width: "100%", padding: 10, marginBottom: 16 }}>
          Disconnect ({address?.slice(0, 6)}…{address?.slice(-4)})
        </button>
      )}

      <label style={{ fontSize: 12, opacity: 0.8 }}>Token In (address or “ETH”)</label>
      <input value={tokenIn} onChange={(e) => setTokenIn(e.target.value.trim() || ETH_PLACEHOLDER)} placeholder="ETH or 0x..." style={{ width: "100%", padding: 8, marginBottom: 10 }} />

      <label style={{ fontSize: 12, opacity: 0.8 }}>Token Out (address or “ETH”)</label>
      <input value={tokenOut} onChange={(e) => setTokenOut(e.target.value.trim() || ETH_PLACEHOLDER)} placeholder="0x... or ETH" style={{ width: "100%", padding: 8, marginBottom: 10 }} />

      <label style={{ fontSize: 12, opacity: 0.8 }}>Amount In</label>
      <input value={amountIn} onChange={(e) => setAmountIn(e.target.value)} style={{ width: "100%", padding: 8, marginBottom: 12 }} />

      <div style={{ margin: "8px 0 6px" }}>Best fee tier picked: <b>{bestFee / 10000}%</b></div>
      <div style={{ margin: "0 0 12px" }}>Estimated Out: <b>{quote}</b></div>

      {!isETHin && needsApproval && (
        <button onClick={approve} disabled={!isConnected} style={{ width: "100%", padding: 10, marginBottom: 8 }}>
          Approve
        </button>
      )}
      <button onClick={swap} disabled={!isConnected} style={{ width: "100%", padding: 10, background: "#4f46e5", color: "#fff", border: "none", borderRadius: 6 }}>
        Swap
      </button>

      {txHash && (
        <div style={{ marginTop: 10 }}>
          Tx: <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">
            {txHash.slice(0, 10)}…
          </a>
        </div>
      )}
      {receipt && <div style={{ marginTop: 10, color: "green" }}>✅ Confirmed!</div>}

      <details style={{ marginTop: 14 }}>
        <summary>Addresses</summary>
        <div>Router02: {SWAP_ROUTER_02}</div>
        <div>QuoterV2: {QUOTER_V2}</div>
        <div>WETH: {WETH9}</div>
      </details>
      <p style={{ fontSize: 12, opacity: 0.8, marginTop: 8 }}>
        Tip: Paste any ERC-20. If no pool on a tried fee tier (0.05/0.3/1%), you’ll see “No pool/liquidity”.
      </p>
    </div>
  );
}
