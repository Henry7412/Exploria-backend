export const SUBSCRIPTION_CREDITS_GRANTER = Symbol(
  'SUBSCRIPTION_CREDITS_GRANTER',
);

export interface SubscriptionCreditsGranterPort {
  grantForSubscription(input: {
    userId: string;
    subscriptionId: string;
    credits: number;
    createdAt: Date;
  }): Promise<void>;
  activateForSubscription?(subscriptionId: string): Promise<void>;
  cancelForSubscription?(subscriptionId: string): Promise<void>;
}
