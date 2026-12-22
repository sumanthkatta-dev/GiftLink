import { LIMITS } from "@/lib/limits";
import { m } from "@/lib/messages";

/** The "Dear …," that follows the receiver's name until someone writes their own. */
export function openingFor(name: string): string {
  const receiver = name.trim();
  if (!receiver) return m.christmas.openingFallback;
  // A very long name would pass the limit: use its first word, or no name at all.
  const fits = [receiver, receiver.split(/\s+/)[0]].map(m.christmas.openingDefault).find((line) => line.length <= LIMITS.opening);
  return fits ?? m.christmas.openingFallback;
}
