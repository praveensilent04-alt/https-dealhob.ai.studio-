/**
 * Security Rules Verification Spec for DealHob Firestore Rules.
 * Covers the Dirty Dozen payloads defined in security_spec.md.
 * Intended to be executed with @firebase/rules-unit-testing against a local Firestore emulator.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated Deal Create',
    operation: 'create',
    path: '/deals/deal-unauth',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Non-Admin Verified User Create',
    operation: 'create',
    path: '/deals/deal-nonadmin',
    auth: { uid: 'user-2', email: 'other@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Spoofed Unverified Admin Email',
    operation: 'create',
    path: '/deals/deal-spoof',
    auth: { uid: 'spoof-1', email: 'praveensilent04@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Public Read of Draft Deal',
    operation: 'get',
    path: '/deals/deal-draft',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Public Unfiltered List',
    operation: 'list',
    path: '/deals',
    auth: null,
    query: 'unfiltered',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Shadow Field Injection on Create',
    operation: 'create',
    path: '/deals/deal-shadow',
    auth: { uid: 'admin-1', email: 'praveensilent04@gmail.com', email_verified: true },
    extraFields: { isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Deal Price Exceeds Original Price',
    operation: 'create',
    path: '/deals/deal-badprice',
    auth: { uid: 'admin-1', email: 'praveensilent04@gmail.com', email_verified: true },
    override: { originalPrice: 500, dealPrice: 700 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. JavaScript Scheme XSS Link',
    operation: 'create',
    path: '/deals/deal-xss',
    auth: { uid: 'admin-1', email: 'praveensilent04@gmail.com', email_verified: true },
    override: { link: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Forged Client Timestamp',
    operation: 'create',
    path: '/deals/deal-time',
    auth: { uid: 'admin-1', email: 'praveensilent04@gmail.com', email_verified: true },
    override: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Immutable Author Tampering',
    operation: 'update',
    path: '/deals/deal-existing',
    auth: { uid: 'admin-1', email: 'praveensilent04@gmail.com', email_verified: true },
    override: { authorId: 'someone-else' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Value Poisoning on Update',
    operation: 'update',
    path: '/deals/deal-existing',
    auth: { uid: 'admin-1', email: 'praveensilent04@gmail.com', email_verified: true },
    override: { title: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Self-Escalation to /admins',
    operation: 'create',
    path: '/admins/attacker-uid',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    override: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
] as const;
