/**
 * Payment method catalog for Premium purchases.
 *
 * International methods (cards + wallets) and national methods (India: UPI
 * ecosystem) are listed together so the checkout sheet can group them.
 *
 * Processing currently runs through the app's mock subscription endpoint;
 * wiring real gateways (Stripe / Razorpay / Apple Pay / Google Pay) means
 * swapping `processPayment` for the SDK call keyed by `method.id`.
 */
export type PaymentRegion = 'international' | 'national';

export type PaymentMethod = {
  id: string;
  label: string;
  region: PaymentRegion;
  detail: string;
};

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'card', label: 'Credit / Debit Card', region: 'international', detail: 'Visa, Mastercard, Amex, RuPay' },
  { id: 'apple_pay', label: 'Apple Pay', region: 'international', detail: 'Pay with Face ID / Touch ID' },
  { id: 'google_pay', label: 'Google Pay', region: 'international', detail: 'Tap to pay, cards saved to Google' },
  { id: 'paypal', label: 'PayPal', region: 'international', detail: 'PayPal balance or linked card' },
  { id: 'upi', label: 'UPI', region: 'national', detail: 'Any UPI app — GPay, PhonePe, BHIM' },
  { id: 'phonepe', label: 'PhonePe', region: 'national', detail: 'UPI + wallet' },
  { id: 'paytm', label: 'Paytm', region: 'national', detail: 'Wallet, UPI & Postpaid' },
  { id: 'netbanking', label: 'Net Banking', region: 'national', detail: 'All major Indian banks' },
];

export const PAYMENT_REGION_LABELS: Record<PaymentRegion, string> = {
  international: 'International',
  national: 'India',
};

export function paymentMethodById(id: string | null): PaymentMethod | null {
  if (!id) return null;
  return PAYMENT_METHODS.find((method) => method.id === id) ?? null;
}

/** Mock gateway hand-off — resolves when the (mock) charge succeeds. */
export function processPayment(method: PaymentMethod): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 900));
}
