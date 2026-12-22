import { randomUUID } from 'node:crypto';
import { redis } from '../config/redis';
import { AppError } from '../utils/AppError';

const LOCK_KEY_PREFIX = 'lock:table';
const LOCK_UNAVAILABLE_MESSAGE = 'Reservation service is temporarily unavailable. Please try again later.';

const COMPARE_AND_DELETE_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

export function tableSlotKey(tableId: string, slotStart: Date): string {
  return `${LOCK_KEY_PREFIX}:${tableId}:${slotStart.getTime()}`;
}

export interface LockAcquisition {
  token: string;
  acquired: boolean;
}

export const lockService = {
  async acquireLock(key: string, ttlSeconds: number, token: string = randomUUID()): Promise<LockAcquisition> {
    try {
      const result = await redis.set(key, token, 'EX', ttlSeconds, 'NX');
      return result === 'OK' ? { token, acquired: true } : { token, acquired: false };
    } catch (error) {
      console.error('[lockService] acquireLock failed:', error);
      throw new AppError(503, LOCK_UNAVAILABLE_MESSAGE);
    }
  },

  async releaseLock(key: string, token: string): Promise<void> {
    try {
      await redis.eval(COMPARE_AND_DELETE_SCRIPT, 1, key, token);
    } catch (error) {
      console.error('[lockService] releaseLock failed:', error);
      throw new AppError(503, LOCK_UNAVAILABLE_MESSAGE);
    }
  },

  async verifyHoldLock(key: string, token: string): Promise<boolean> {
    try {
      const stored = await redis.get(key);
      return stored === token;
    } catch (error) {
      console.error('[lockService] verifyHoldLock failed:', error);
      throw new AppError(503, LOCK_UNAVAILABLE_MESSAGE);
    }
  },

  async consumeHoldLock(key: string, token: string): Promise<void> {
    try {
      await redis.eval(COMPARE_AND_DELETE_SCRIPT, 1, key, token);
    } catch (error) {
      console.error('[lockService] consumeHoldLock failed:', error);
      throw new AppError(503, LOCK_UNAVAILABLE_MESSAGE);
    }
  },

  async purgeLock(key: string): Promise<void> {
    try {
      await redis.del(key);
    } catch (error) {
      console.warn('[lockService] purgeLock failed (best-effort):', error);
    }
  },

  async findActiveLocks(keys: string[]): Promise<Set<string>> {
    try {
      const values = await redis.mget(keys);
      const activeKeys = new Set<string>();
      values.forEach((value, index) => {
        if (value !== null) {
          activeKeys.add(keys[index]!);
        }
      });
      return activeKeys;
    } catch (error) {
      console.error('[lockService] findActiveLocks failed:', error);
      throw new AppError(503, LOCK_UNAVAILABLE_MESSAGE);
    }
  },
};