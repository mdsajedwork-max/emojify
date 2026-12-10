// Firebase Auth runs in the browser only.
export const ssr = false;
// Vercel: run the server code in Mumbai, near the app's users, not the default Washington (iad1).
export const config = { regions: ['bom1'] };
