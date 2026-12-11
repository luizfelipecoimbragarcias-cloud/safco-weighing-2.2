import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_PERMISSION_IDS, createUserAccount } from './accessControl.ts';
import {
  buildPcBackupPayload,
  buildSelectableUserHints,
  parseAndValidateBackupPayload,
  upsertRecentUserList,
} from './storageVault.ts';

test('upsertRecentUserList deduplicates case-insensitively and preserves most recent order', () => {
  const first = upsertRecentUserList([], {
    username: 'Maria.Silva',
    fullName: 'Maria Silva',
    department: 'Balança',
    lastUsedAt: '2026-12-10T10:00:00Z',
  });
  const second = upsertRecentUserList(first, {
    username: 'joao.safco',
    fullName: 'João Pereira',
    department: 'Descarte',
    lastUsedAt: '2026-12-10T11:00:00Z',
  });
  const reordered = upsertRecentUserList(second, {
    username: 'maria.silva',
    fullName: 'Maria Silva',
    department: 'Balança',
    lastUsedAt: '2026-12-10T12:00:00Z',
  });

  assert.equal(reordered.length, 2);
  assert.equal(reordered[0].username, 'maria.silva');
  assert.equal(reordered[1].username, 'joao.safco');
});

test('buildSelectableUserHints lists only authorized users who previously used the terminal', () => {
  const admin = createUserAccount([], {
    id: 'a1',
    fullName: 'Supervisor Geral',
    username: 'admin.safco',
    department: 'Supervisão',
    password: 'pass1234',
    role: 'admin',
    status: 'authorized',
    permissions: ALL_PERMISSION_IDS,
  });
  assert.equal(admin.ok, true);
  if (!admin.ok) return;

  const blockedOp = createUserAccount([admin.account], {
    id: 'o1',
    fullName: 'Pedro Bloqueado',
    username: 'pedro',
    password: 'pass1234',
    status: 'blocked',
  });
  assert.equal(blockedOp.ok, true);
  if (!blockedOp.ok) return;

  const recent = [
    {
      username: 'pedro',
      fullName: 'Pedro Bloqueado',
      department: 'Pátio',
      lastUsedAt: '2026-12-10T09:00:00Z',
    },
    {
      username: 'admin.safco',
      fullName: 'Supervisor Antigo',
      department: 'Supervisão',
      lastUsedAt: '2026-12-10T12:00:00Z',
    },
  ];

  const hints = buildSelectableUserHints(
    recent,
    [admin.account, blockedOp.account],
    '',
  );
  assert.equal(hints.length, 1);
  assert.equal(hints[0].username, 'admin.safco');
  assert.equal(hints[0].fullName, 'Supervisor Geral');
});

test('buildPcBackupPayload and parseAndValidateBackupPayload preserve valid keys and reject foreign keys', () => {
  const mockStore: Record<string, string> = {
    safco_weighing_saved_romaneios: '[{"id":"r1"}]',
    safco_weighing_accounts: '[{"id":"a1"}]',
    safco_weighing_session: '{"secret":"ignore"}',
  };

  const payload = buildPcBackupPayload((k) => mockStore[k] ?? null);
  assert.equal(payload.data.safco_weighing_saved_romaneios, '[{"id":"r1"}]');
  assert.equal(payload.data.safco_weighing_accounts, '[{"id":"a1"}]');
  assert.equal(payload.data.safco_weighing_session, undefined);

  const parsed = parseAndValidateBackupPayload(JSON.stringify(payload));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.restoredKeysCount, 2);
  }

  const invalid = parseAndValidateBackupPayload('{"app":"OTHER","data":{}}');
  assert.equal(invalid.ok, false);
});
