// VELLOURA COLLECTION - one place to change shop settings.
// This is the ONLY file where the WhatsApp number and Supabase keys live.

export const CONFIG = Object.freeze({
  brandName: "VELLOURA COLLECTION",
  currency: "GHS",
  siteUrl: "https://vellouracollection.com",

  // WhatsApp number in international format WITHOUT the + symbol.
  whatsappNumber: "233556555317",
  phoneDisplay: "055 655 5317",

  // Publishable Supabase settings (safe in the browser). Never put a
  // service_role or secret key here.
  supabaseUrl: "https://tslvalxmctnjimrbbvsd.supabase.co",
  supabaseAnonKey: "sb_publishable_d6HyDpoKRQiGiND_LH5Nxg_OMZhnK1M",

  // Listing photos. Seller Center uploads to this PUBLIC Storage bucket
  // (reads are public; uploads/deletes require an authenticated admin —
  // see supabase/setup.sql and DEPLOYMENT.md).
  storageBucket: "product-images",

  // Checkout payment. The customer sees "Pay"; Valmont is the processor.
  // The browser never holds a Valmont secret: /api/valmont-pay mints a
  // server-side access_code and returns pay.html?access_code=...
  // Requires a "velloura" tenant on valmontpay.app and
  // VALMONTPAY_TENANT_SECRET_KEY set in Vercel.
  valmontPayUrl: "https://valmontpay.app",
  valmontPayEndpoint: "/api/valmont-pay",

  // Delivery is Greater Accra only. Area fees live in js/delivery.js
  // and can be edited in Seller Center. Not listed on public pages.
  freeDeliveryThreshold: 500
});

const supabaseReady = Boolean(
  CONFIG.supabaseUrl &&
  CONFIG.supabaseAnonKey &&
  CONFIG.supabaseUrl.startsWith("http")
);

export const isSupabaseConfigured = supabaseReady;
export const isDemoMode = !supabaseReady;
