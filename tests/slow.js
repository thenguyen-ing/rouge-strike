// Marks a test that takes more than about 2 seconds: test('name', slow, () => ...).
// `node tools/test.js` (FAST=1) skips these, `node tools/test.js --all` runs them.
export const slow = process.env.FAST ? { skip: 'slow' } : {};
