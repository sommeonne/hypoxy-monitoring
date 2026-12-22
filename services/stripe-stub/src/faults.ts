export const FAULT_ROUTES = ['create', 'refund', 'retrieve'] as const;
export type FaultRoute = (typeof FAULT_ROUTES)[number];

/**
 * `timeout`: the request never arrived. `timeout_after_success`: it was done, but the answer
 * got lost. `error500`: Stripe failed, and repeats the 500 for the same key.
 */
export const FAULT_EFFECTS = ['error500', 'timeout', 'timeout_after_success'] as const;
export type FaultEffect = (typeof FAULT_EFFECTS)[number];

const planned = new Map<FaultRoute, FaultEffect[]>();

export function planFault(route: FaultRoute, effect: FaultEffect, times: number): void {
  const list = planned.get(route) ?? [];
  planned.set(route, [...list, ...Array<FaultEffect>(times).fill(effect)]);
}

export function takeFault(route: FaultRoute): FaultEffect | undefined {
  return planned.get(route)?.shift();
}

export function clearFaults(): void {
  planned.clear();
}
