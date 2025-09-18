export type Address = `0x${string}`;

export const V3_FACTORY: Address   = "0x0227628f3F023bb0B980b67D528571c95c6DaC1c"; // v3
export const QUOTER_V2: Address    = "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3";
export const SWAP_ROUTER_02: Address = "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E";
export const WETH9: Address        = "0xfff9976782d46cc05630d1f6ebab18b2324d6b14";

export const USDC_SEPOLIA: Address = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"; // default token
export const ETH_PLACEHOLDER       = "ETH";

// Common v3 fee tiers (in hundredths of a bip): 500=0.05%, 3000=0.3%, 10000=1%
export const FEE_500  = 500 as const;
export const FEE_3000 = 3000 as const;
export const FEE_10000 = 10000 as const;
