import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_PERMISSION_IDS,
  authenticateUserAccount,
  authorizeAndConfigureAccount,
  canAccessSection,
  createUserAccount,
  getFirstPermittedSection,
  getLocalDateKey,
  getMsUntilNextMidnight,
  hasCrossedMidnight,
  hasIdleTimeoutElapsed,
  IDLE_HOME_TIMEOUT_MS,
  removeUserAccount,
  updateAccountStatus,
} from './accessControl.ts';

test('creates pending account with salted hash and blocks login until authorized', () => {
  const created = createUserAccount([], {
    id: 'acc-1',
    fullName: 'Maria Silva',
    username: 'Maria.Silva',
    department: 'Descarte',
    password: 'segredo123',
    status: 'pending',
  });

  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.account.status, 'pending');
  assert.notEqual(created.account.passwordHash, 'segredo123');
  assert.equal(created.account.permissions.length, 0);

  // Duplicate username rejected case-insensitively
  const dup = createUserAccount([created.account], {
    fullName: 'Outra Maria',
    username: 'maria.silva',
    password: 'abc1234',
  });
  assert.equal(dup.ok, false);

  // Pending account cannot sign in yet
  const authPending = authenticateUserAccount(
    [created.account],
    'maria.silva',
    'segredo123',
  );
  assert.equal(authPending.ok, false);
  if (!authPending.ok) {
    assert.match(authPending.error, /aguarda autorização/i);
  }
});

test('authorizing account configures visible tabs and sub-modules per user', () => {
  const adminRes = createUserAccount([], {
    id: 'admin-1',
    fullName: 'Supervisor Geral',
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    status: 'authorized',
    permissions: ALL_PERMISSION_IDS,
  });
  assert.equal(adminRes.ok, true);
  if (!adminRes.ok) return;

  const opRes = createUserAccount([adminRes.account], {
    id: 'op-1',
    fullName: 'João Operador',
    username: 'joao',
    password: 'op1234',
    status: 'pending',
  });
  assert.equal(opRes.ok, true);
  if (!opRes.ok) return;

  const authz = authorizeAndConfigureAccount(
    [adminRes.account, opRes.account],
    {
      accountId: 'op-1',
      role: 'operator',
      permissions: ['controle-descarte', 'pesagem-romaneio'],
      authorizedBy: 'admin',
      actorAccountId: 'admin-1',
    },
  );
  assert.equal(authz.ok, true);
  if (!authz.ok) return;

  const loginOk = authenticateUserAccount(authz.accounts, 'joao', 'op1234');
  assert.equal(loginOk.ok, true);
  if (!loginOk.ok) return;

  // Derived module visibility: Recebimento appears (has pesagem-romaneio), Cadastro does NOT
  assert.equal(canAccessSection(loginOk.account.permissions, 'recebimento'), true);
  assert.equal(canAccessSection(loginOk.account.permissions, 'pesagem-romaneio'), true);
  assert.equal(canAccessSection(loginOk.account.permissions, 'pesagem-manual'), false);
  assert.equal(canAccessSection(loginOk.account.permissions, 'controle-descarte'), true);
  assert.equal(canAccessSection(loginOk.account.permissions, 'cadastro'), false);
  assert.equal(canAccessSection(loginOk.account.permissions, 'gerenciar-acesso'), false);
  assert.equal(
    getFirstPermittedSection(loginOk.account.permissions),
    'pesagem-romaneio',
  );
});

test('protects last active administrator from being blocked, stripped, or deleted', () => {
  const adminRes = createUserAccount([], {
    id: 'admin-1',
    fullName: 'Supervisor',
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    status: 'authorized',
    permissions: ALL_PERMISSION_IDS,
  });
  assert.equal(adminRes.ok, true);
  if (!adminRes.ok) return;

  const stripRes = authorizeAndConfigureAccount([adminRes.account], {
    accountId: 'admin-1',
    role: 'operator',
    permissions: ['home'],
    authorizedBy: 'admin',
    actorAccountId: 'admin-1',
  });
  assert.equal(stripRes.ok, false);

  const blockSelf = updateAccountStatus([adminRes.account], {
    accountId: 'admin-1',
    status: 'blocked',
    actorAccountId: 'admin-1',
  });
  assert.equal(blockSelf.ok, false);

  const delAdmin = removeUserAccount([adminRes.account], 'admin-1');
  assert.equal(delAdmin.ok, false);
});

test('midnight rollover detects date change at 00:00:00 and computes ms until next midnight', () => {
  const beforeMidnight = new Date(2026, 11, 10, 23, 59, 58, 0);
  const exactlyMidnight = new Date(2026, 11, 11, 0, 0, 0, 0);

  const sessionDate = getLocalDateKey(beforeMidnight);
  assert.equal(sessionDate, '2026-12-10');
  assert.equal(hasCrossedMidnight(sessionDate, beforeMidnight), false);
  assert.equal(hasCrossedMidnight(sessionDate, exactlyMidnight), true);
  assert.equal(hasCrossedMidnight('', beforeMidnight), true);

  const ms = getMsUntilNextMidnight(beforeMidnight);
  assert.equal(ms >= 2000 && ms <= 2100, true);
});

test('inactivity timeout stays false before 30 minutes and returns true at 30 minutes', () => {
  assert.equal(IDLE_HOME_TIMEOUT_MS, 30 * 60 * 1000);
  const start = Date.UTC(2026, 11, 10, 14, 0, 0);
  assert.equal(hasIdleTimeoutElapsed(start, start + 29 * 60 * 1000 + 59_000), false);
  assert.equal(hasIdleTimeoutElapsed(start, start + IDLE_HOME_TIMEOUT_MS), true);
  assert.equal(hasIdleTimeoutElapsed(start, start + IDLE_HOME_TIMEOUT_MS + 60_000), true);
});
