const { hasPermission } = require('../middlewares/rbac');

describe('RBAC permission evaluation', () => {
  test('allows a permission granted to the user', () => {
    expect(hasPermission({ permissions: ['event:create'] }, 'event:create')).toBe(true);
  });
  test('denies a permission not granted to the user', () => {
    expect(hasPermission({ permissions: ['event:view'] }, 'event:delete')).toBe(false);
  });
  test('supports populated role objects', () => {
    expect(hasPermission({ roles: [{ name: 'CUSTOMER', permissions: ['seat:view'] }] }, 'seat:view')).toBe(true);
  });
  test('denies missing user context', () => {
    expect(hasPermission(null, 'seat:view')).toBe(false);
  });
});
