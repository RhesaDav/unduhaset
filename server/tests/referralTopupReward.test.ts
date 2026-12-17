import { describe, expect, it } from 'bun:test';
import {
  computeFirstTopupBonusCredits,
  computeReferrerTopupBonus,
} from '../modules/referrals/referrals.service';

describe('referral topup reward calculations', () => {
  it('computes 20% first topup bonus in credits floored', () => {
    expect(computeFirstTopupBonusCredits(10_000, 20, 100)).toBe(20);
    expect(computeFirstTopupBonusCredits(12_300, 20, 100)).toBe(24);
    expect(computeFirstTopupBonusCredits(0, 20, 100)).toBe(0);
  });

  it('computes 10% referrer bonus and accumulates rupiah remainder', () => {
    const first = computeReferrerTopupBonus(550, 10, 100, 0);
    expect(first.bonusRupiah).toBe(55);
    expect(first.bonusCredits).toBe(0);
    expect(first.newRemainderRupiah).toBe(55);

    const second = computeReferrerTopupBonus(550, 10, 100, first.newRemainderRupiah);
    expect(second.bonusRupiah).toBe(55);
    expect(second.bonusCredits).toBe(1);
    expect(second.newRemainderRupiah).toBe(10);
  });

  it('computes 10% referrer bonus for Rp50.000 and Rp100.000', () => {
    const res50k = computeReferrerTopupBonus(50_000, 10, 100, 0);
    expect(res50k.bonusCredits).toBe(50);
    expect(res50k.newRemainderRupiah).toBe(0);

    const res100k = computeReferrerTopupBonus(100_000, 10, 100, 0);
    expect(res100k.bonusCredits).toBe(100);
    expect(res100k.newRemainderRupiah).toBe(0);
  });
});
