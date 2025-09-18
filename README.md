# 🦄 Minimal Uniswap v3 Swap DApp (Sepolia)

A simple React + wagmi frontend for swapping tokens on **Uniswap v3** (Sepolia testnet).  
Supports ETH ↔ ERC20 and ERC20 ↔ ERC20 swaps through **single-hop Pools** (best fee tier auto-selected).  

---

## 🚀 What’s Inside
- React + Vite + TypeScript
- wagmi + viem for Ethereum interactions
- Uniswap v3 **SwapRouter02** and **QuoterV2**
- Works on Sepolia (default token = USDC testnet)

---

# Uniswap V3 Complete Architecture & Integration

## Full Ecosystem Overview

```
Deployment Flow:
1. UniswapV3Factory → 2. SwapRouter → 3. NonfungiblePositionManager → 4. Pools → 5. User Integration

Runtime Flow:
User dApp → SwapRouter → QuoterV2 → Factory (find pools) → Pool Contract → Execute Swap
```

## Complete Contract Architecture

### Core Contracts (Deploy Once)
```solidity
// Step 1: Deploy Factory
UniswapV3Factory factory = new UniswapV3Factory();

// Step 2: Deploy Periphery Contracts
SwapRouter router = new SwapRouter(factory, WETH);
QuoterV2 quoter = new QuoterV2(factory, WETH);
NonfungiblePositionManager positionManager = new NonfungiblePositionManager(
    factory, WETH, tokenDescriptor
);
```

### Pool Creation & Initialization
```solidity
// Step 3: Create pools with different fee tiers
address pool1 = factory.createPool(USDC, WETH, 500);   // 0.05%
address pool2 = factory.createPool(USDC, WETH, 3000);  // 0.30%
address pool3 = factory.createPool(USDC, WETH, 10000); // 1.00%

// Step 4: Initialize each pool with starting price
IUniswapV3Pool(pool1).initialize(sqrtPriceX96);
// Each deploys a full UniswapV3Pool contract (not proxy)
```

### Contract Responsibilities

| Contract | Purpose | When Deployed | Who Calls It |
|----------|---------|---------------|--------------|
| **UniswapV3Factory** | Creates & tracks pools | Once at launch | Router, dApps |
| **SwapRouter** | Swap execution | Once at launch | User dApps |
| **QuoterV2** | Price quotes & simulation | Once at launch | User dApps |
| **NonfungiblePositionManager** | LP position management | Once at launch | Liquidity providers |
| **UniswapV3Pool** | Individual AMM pools | Per token+fee combination | Router |

## Integration Flow for dApps

### Step 1: Setup (What you need)
```typescript
const SWAP_ROUTER = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E"; // Sepolia
const QUOTER_V2 = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";   // Sepolia
const FEES = [500, 3000, 10000]; // 0.05%, 0.30%, 1.00%
```

### Step 2: Fee Tier Discovery & Quoting
```typescript
// Try all fee tiers, pick best output
let bestOutput = 0n;
let bestFee = 3000;

for (const fee of FEES) {
  try {
    const result = await quoter.quoteExactInputSingle({
      tokenIn, tokenOut, amountIn, fee, sqrtPriceLimitX96: 0
    });
    if (result.amountOut > bestOutput) {
      bestOutput = result.amountOut;
      bestFee = fee;
    }
  } catch { /* Pool doesn't exist for this fee tier */ }
}
```

### Step 3: Execute Swap
```typescript
// Router finds specific pool and executes
await swapRouter.exactInputSingle({
  tokenIn: tokenA,
  tokenOut: tokenB,
  fee: bestFee,                    // Must specify exact fee tier
  recipient: userAddress,
  amountIn: amountIn,
  amountOutMinimum: amountOutMin,
  sqrtPriceLimitX96: 0
});
```

## What Happens Under the Hood

```
User calls swapRouter.exactInputSingle()
↓
Router calls factory.getPool(tokenA, tokenB, fee)
↓
Factory returns specific pool address for that fee tier
↓
Router transfers tokens to pool
↓
Router calls pool.swap()
↓
Pool executes concentrated liquidity math
↓
Pool sends output tokens to user
```

## Key V3 Innovations

- **Multiple Pools Per Pair**: USDC/WETH has 3 separate pools (0.05%, 0.30%, 1.00%)
- **Concentrated Liquidity**: LPs provide liquidity in specific price ranges
- **Non-Fungible Positions**: Each LP position is unique NFT
- **Fee Tier Selection**: Must check all tiers to find best price
- **No Proxy Pattern**: Each pool is full deployed contract

## Advanced Features

### Concentrated Liquidity (For LPs)
```solidity
// LPs choose specific price ranges
positionManager.mint({
  token0: USDC,
  token1: WETH,
  fee: 3000,
  tickLower: -887220,  // $1800 per ETH
  tickUpper: 887220,   // $2200 per ETH
  amount0Desired: 1000 * 1e6,
  amount1Desired: 0.5 ether
});
```

### Price Oracle (Built-in)
```solidity
// Every pool maintains price history
(uint160 sqrtPriceX96, int24 tick, , , , , ) = pool.slot0();
```

## Live Addresses (Sepolia)

| Contract | Address |
|----------|---------|
| Factory | `0x0227628f3F023bb0B980b67D528571c95c6DaC1c` |
| SwapRouter | `0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E` |
| QuoterV2 | `0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3` |
| PositionManager | `0x1238536071E1c677A632429e3655c799b22cDA52` |
| WETH | `0xfff9976782d46cc05630d1f6ebab18b2324d6b14` |

**For swap integrations: You need SwapRouter + QuoterV2 addresses.**

---

## ⚙️ Setup

```bash
# clone repo
git clone https://github.com/omsant02/v3-sepolia-dex
cd v3-sepolia-dex

# install deps
npm install

# run dev server
npm run dev
