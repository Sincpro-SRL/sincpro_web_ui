/* An amount spread over several things, to the cent. Plain: the server that receives a payment
   by an API spreads it the same way. Everything is counted in whole cents — 0.1 + 0.2 is not
   0.3 for a computer, and a payment that is one cent short does not close an invoice. */

export type AllocationItem = {
  id: string;
  /** The most it takes: what an invoice still owes. Without it, it takes any amount — a line
   *  that receives its part of the freight. Never negative. */
  limit?: number;
};

/** What each one takes, by id. One that takes nothing is not in it. */
export type Allocated = Readonly<Record<string, number>>;

function counter(decimals: number) {
  const scale = 10 ** decimals;
  return {
    whole: (value: number) => Math.round(value * scale),
    value: (whole: number) => whole / scale,
  };
}

/** Everything that was given. */
export function allocatedTotal(allocated: Allocated, decimals = 2): number {
  const { whole, value } = counter(decimals);
  return value(Object.values(allocated).reduce((sum, one) => sum + whole(one), 0));
}

/** What is left of the amount: negative when more was given than there is. */
export function allocationLeft(amount: number, allocated: Allocated, decimals = 2): number {
  const { whole, value } = counter(decimals);
  return value(whole(amount) - whole(allocatedTotal(allocated, decimals)));
}

/** Each one takes all it can before the next one starts: a payment over the invoices, the oldest
 *  first when they come in that order. */
export function spreadInOrder(
  amount: number,
  items: readonly AllocationItem[],
  decimals = 2,
): Allocated {
  const { whole, value } = counter(decimals);
  let left = Math.max(0, whole(amount));
  const allocated: Record<string, number> = {};
  for (const item of items) {
    const takes = item.limit === undefined ? left : Math.min(left, whole(item.limit));
    if (takes <= 0) continue;
    allocated[item.id] = value(takes);
    left -= takes;
  }
  return allocated;
}

/**
 * Each one takes its part of the amount, by a weight: the freight over the lines by what they
 * cost, a discount over the invoices. The parts add up to the amount: the cents that rounding
 * leaves over go to the ones it took the most from. What does not fit in one goes to the rest.
 */
export function spreadByWeight<T extends AllocationItem>(
  amount: number,
  items: readonly T[],
  weightOf: (item: T) => number,
  decimals = 2,
): Allocated {
  const { whole, value } = counter(decimals);
  const allocated: Record<string, number> = {};
  let left = Math.max(0, whole(amount));
  let open = items
    .map((item) => ({
      id: item.id,
      weight: weightOf(item),
      limit: item.limit === undefined ? Number.POSITIVE_INFINITY : whole(item.limit),
    }))
    .filter((one) => one.weight > 0 && one.limit > 0);

  while (left > 0 && open.length > 0) {
    const weight = open.reduce((sum, one) => sum + one.weight, 0);
    const parts = open.map((one) => ({ ...one, part: (left * one.weight) / weight }));
    const full = parts.filter((one) => one.part >= one.limit);
    if (full.length > 0) {
      /* These take all they can, and what they leave is spread again over the others. */
      for (const one of full) {
        allocated[one.id] = value(one.limit);
        left -= one.limit;
      }
      open = parts.filter((one) => one.part < one.limit);
      continue;
    }
    const given = new Map(parts.map((one) => [one.id, Math.floor(one.part)]));
    let over = left - [...given.values()].reduce((sum, one) => sum + one, 0);
    const byLoss = [...parts].sort((a, b) => (b.part % 1) - (a.part % 1));
    for (const one of byLoss) {
      if (over <= 0) break;
      given.set(one.id, given.get(one.id)! + 1);
      over -= 1;
    }
    for (const [id, cents] of given) if (cents > 0) allocated[id] = value(cents);
    break;
  }
  return allocated;
}
