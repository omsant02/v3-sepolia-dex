export const erc20Abi = [
  { type:"function", name:"decimals", stateMutability:"view", inputs:[], outputs:[{type:"uint8"}] },
  { type:"function", name:"symbol",   stateMutability:"view", inputs:[], outputs:[{type:"string"}] },
  { type:"function", name:"allowance",stateMutability:"view", inputs:[{type:"address","name":"o"},{type:"address","name":"s"}], outputs:[{type:"uint256"}] },
  { type:"function", name:"approve",  stateMutability:"nonpayable", inputs:[{type:"address","name":"s"},{type:"uint256","name":"amt"}], outputs:[{type:"bool"}] },
] as const;

// QuoterV2: quoteExactInputSingle((tokenIn,tokenOut,amountIn,fee,sqrtPriceLimitX96))
export const quoterV2Abi = [
  {
    type: "function",
    name: "quoteExactInputSingle",
    stateMutability: "nonpayable",
    inputs: [{
      name: "params",
      type: "tuple",
      components: [
        { name:"tokenIn", type:"address" },
        { name:"tokenOut", type:"address" },
        { name:"amountIn", type:"uint256" },
        { name:"fee", type:"uint24" },
        { name:"sqrtPriceLimitX96", type:"uint160" },
      ]
    }],
    outputs: [
      { name:"amountOut", type:"uint256" },
      { name:"sqrtPriceX96After", type:"uint160" },
      { name:"initializedTicksCrossed", type:"uint32" },
      { name:"gasEstimate", type:"uint256" },
    ]
  },
] as const;

// SwapRouter02: exactInputSingle((tokenIn,tokenOut,fee,recipient,amountIn,amountOutMinimum,sqrtPriceLimitX96)) payable
export const swapRouter02Abi = [
  {
    type: "function",
    name: "exactInputSingle",
    stateMutability: "payable",
    inputs: [{
      name: "params",
      type: "tuple",
      components: [
        { name:"tokenIn", type:"address" },
        { name:"tokenOut", type:"address" },
        { name:"fee", type:"uint24" },
        { name:"recipient", type:"address" },
        { name:"amountIn", type:"uint256" },
        { name:"amountOutMinimum", type:"uint256" },
        { name:"sqrtPriceLimitX96", type:"uint160" },
      ]
    }],
    outputs: [{ name:"amountOut", type:"uint256" }]
  },
] as const;
