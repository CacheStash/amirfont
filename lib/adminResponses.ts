// Validate Worker responses before updating admin screens or marking mail as sent.
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function responseMessage(value: unknown, fallback: string): string {
  if (!isRecord(value)) return fallback;
  if (typeof value.message === 'string' && value.message) return value.message;
  return typeof value.error === 'string' && value.error ? value.error : fallback;
}

export function deliverySender(value: unknown): string | undefined {
  if (!isRecord(value) || value.success !== true || value.error) {
    throw new Error(responseMessage(value, 'Email delivery could not be confirmed.'));
  }
  // A successful delivery may have no sender mapping. Never encourage a duplicate send.
  return typeof value.sender === 'string' && value.sender ? value.sender : undefined;
}

function numberField(value: unknown, key: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Invalid ' + key);
  return value;
}

function readAccounts(value: unknown) {
  if (!Array.isArray(value)) throw new Error('Invalid mail accounts');
  return value.map((account: unknown) => {
    if (!isRecord(account) || typeof account.email !== 'string' || typeof account.url !== 'string') {
      throw new Error('Invalid mail account');
    }
    return {
      email: account.email,
      url: account.url,
      remaining: numberField(account.remaining, 'remaining quota'),
      limit: numberField(account.limit, 'quota limit'),
      status: typeof account.status === 'string' ? account.status : 'UNKNOWN',
      isOnline: account.isOnline === true
    };
  });
}

export function readMailQuota(value: unknown) {
  if (!isRecord(value)) throw new Error('Invalid mail quota');
  return {
    accounts: readAccounts(value.accounts),
    totalRemaining: numberField(value.totalRemaining, 'total remaining'),
    totalLimit: numberField(value.totalLimit, 'total limit')
  };
}

export function readBroadcastSummary(value: unknown) {
  if (!isRecord(value) || !isRecord(value.gas) || !isRecord(value.audience) || !Array.isArray(value.campaigns)) {
    throw new Error('Invalid broadcast dashboard');
  }
  const { gas, audience } = value;
  const campaigns: unknown[] = value.campaigns;
  return {
    gas: {
      accounts: readAccounts(gas.accounts),
      totalRemaining: numberField(gas.totalRemaining, 'total remaining'),
      safetyReserve: numberField(gas.safetyReserve, 'safety reserve'),
      allowedToday: numberField(gas.allowedToday, 'daily allowance')
    },
    audience: {
      buyersCount: numberField(audience.buyersCount, 'buyers'),
      subscribersCount: numberField(audience.subscribersCount, 'subscribers'),
      affiliatesCount: numberField(audience.affiliatesCount ?? 0, 'affiliates'),
      totalUniqueCount: numberField(audience.totalUniqueCount, 'unique audience')
    },
    campaigns
  };
}

export function readBatchResult(value: unknown) {
  if (!isRecord(value) || value.success !== true) {
    throw new Error(responseMessage(value, 'Broadcast failed'));
  }
  // The Worker uses a separate response when a previously sent campaign is retried.
  if (value.message === 'CAMPAIGN_ALREADY_COMPLETED') {
    return { sentInBatch: 0, remainingForCampaign: 0, status: 'completed' };
  }
  if (value.status !== 'completed' && value.status !== 'in_progress') throw new Error('Invalid campaign status');
  return {
    sentInBatch: numberField(value.sentInBatch, 'batch size'),
    remainingForCampaign: numberField(value.remainingForCampaign, 'remaining recipients'),
    status: value.status
  };
}
