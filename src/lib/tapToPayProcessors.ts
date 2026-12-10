/** US Tap to Pay processors a shop can choose before sending credentials to Tradesman. */

export type TapToPayProcessor = {
  name: string
  inTradesman: boolean
  how: string
}

export const TAP_TO_PAY_APPLE_LIST_URL = "https://developer.apple.com/tap-to-pay/regions/"

/** Processors Tradesman can already store under Provider settings. Apple lists each for the United States. */
export const TAP_TO_PAY_IN_TRADESMAN: TapToPayProcessor[] = [
  {
    name: "Stripe",
    inTradesman: true,
    how: "Apple lists Stripe as an SDK. A shop can use the Stripe Dashboard app now. A tap inside the Tradesman app needs that SDK later.",
  },
  {
    name: "Square",
    inTradesman: true,
    how: "Tap to Pay runs in the Square Point of Sale app on iPhone XS or later.",
  },
  {
    name: "Clover from Fiserv",
    inTradesman: true,
    how: "Tap to Pay runs in the Clover Go app. Confirm the tapped rate with Clover before signup.",
  },
  {
    name: "Helcim",
    inTradesman: true,
    how: "Apple lists Helcim for the United States. Use this only when the shop already has a Helcim account. Confirm the tap fee with Helcim.",
  },
]

/** Other US processors shops ask about. Tradesman does not store their keys yet. */
export const TAP_TO_PAY_OTHER_US: TapToPayProcessor[] = [
  { name: "PayPal and PayPal Point of Sale", inTradesman: false, how: "Tap to Pay runs in the PayPal app." },
  { name: "Chase", inTradesman: false, how: "Tap to Pay runs in the Chase Point of Sale app or the Chase Mobile app." },
  { name: "Adyen", inTradesman: false, how: "Apple lists Adyen as an SDK for a custom app." },
  { name: "Worldpay", inTradesman: false, how: "On Apple’s United States list. Confirm the shop’s Worldpay product includes tap on iPhone." },
  { name: "Elavon", inTradesman: false, how: "On Apple’s United States list." },
  { name: "GoDaddy", inTradesman: false, how: "Tap to Pay runs in the GoDaddy Commerce app." },
]
