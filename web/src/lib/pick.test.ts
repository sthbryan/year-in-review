import { describe, expect, it } from 'vitest';
import { choices, readOrg } from './pick';

describe('choices', () => {
  it('puts the account first, then orgs alphabetically as given', () => {
    expect(choices('sthbryan', ['acme', 'zeta'], '')).toEqual([
      { name: 'sthbryan', account: true },
      { name: 'acme', account: false },
      { name: 'zeta', account: false },
    ]);
  });

  it('does not repeat the account when it is also in the org list', () => {
    expect(choices('sthbryan', ['sthbryan', 'acme'], '').map((x) => x.name)).toEqual(['sthbryan', 'acme']);
  });

  it('filters case-insensitively and trims the query', () => {
    expect(choices('me', ['Abaco-Tech', 'other'], '  abaco ').map((x) => x.name)).toEqual(['Abaco-Tech']);
  });

  it('returns nothing for an unmatched query', () => {
    expect(choices('me', ['a'], 'zzz')).toEqual([]);
  });

  it('omits the account row when the login is empty', () => {
    expect(choices('', ['a'], '')).toEqual([{ name: 'a', account: false }]);
  });
});

describe('readOrg', () => {
  it('returns the stored value', () => {
    expect(readOrg((k) => (k === 'yir-org' ? 'acme' : null))).toBe('acme');
  });

  it('returns null for missing or blank values', () => {
    expect(readOrg(() => null)).toBeNull();
    expect(readOrg(() => '   ')).toBeNull();
  });

  it('survives a storage that throws', () => {
    expect(readOrg(() => { throw new Error('denied'); })).toBeNull();
  });
});
