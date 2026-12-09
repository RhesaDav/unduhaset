import { prisma } from '@server/lib/prisma';
import type { CreditSettingInput } from './credit-settings.schema';

export async function getCreditSetting() {
  return prisma.creditSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default', rupiahPerCredit: null },
  });
}

export async function saveCreditSetting(input: CreditSettingInput) {
  return prisma.creditSetting.upsert({
    where: { id: 'default' },
    update: { rupiahPerCredit: input.rupiahPerCredit },
    create: { id: 'default', rupiahPerCredit: input.rupiahPerCredit },
  });
}
