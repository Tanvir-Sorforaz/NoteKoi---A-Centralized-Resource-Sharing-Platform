export const createRedisMock = () => {
  const values = new Map<string, string>();
  const expiries = new Map<string, number>();

  const redis = {
    status: "ready",
    on: () => redis,
    connect: async () => undefined,
    quit: async () => "OK",
    disconnect: () => undefined,
    ping: async () => "PONG",
    set: async (key: string, value: string, mode?: string, seconds?: number) => {
      values.set(key, value);
      if (mode === "EX" && seconds) expiries.set(key, Date.now() + seconds * 1000);
      return "OK";
    },
    get: async (key: string) => values.get(key) ?? null,
    exists: async (key: string) => Number(values.has(key)),
    incr: async (key: string) => {
      const value = Number(values.get(key) ?? "0") + 1;
      values.set(key, String(value));
      return value;
    },
    expire: async (key: string, seconds: number) => {
      if (!values.has(key)) return 0;
      expiries.set(key, Date.now() + seconds * 1000);
      return 1;
    },
    ttl: async (key: string) => {
      if (!values.has(key)) return -2;
      const expiresAt = expiries.get(key);
      return expiresAt === undefined ? -1 : Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
    },
    del: async (...keys: string[]) => {
      let deleted = 0;
      for (const key of keys) {
        if (values.delete(key)) deleted += 1;
        expiries.delete(key);
      }
      return deleted;
    },
    multi: () => {
      const operations: Array<() => Promise<unknown>> = [];
      const batch = {
        set(key: string, value: string, mode?: string, seconds?: number) {
          operations.push(() => redis.set(key, value, mode, seconds));
          return batch;
        },
        del(...keys: string[]) {
          operations.push(() => redis.del(...keys));
          return batch;
        },
        exec: async () => Promise.all(operations.map((operation) => operation())),
      };
      return batch;
    },
  };

  return {
    redis,
    ensureRedis: async () => undefined,
    connectRedis: async () => undefined,
    closeRedis: async () => undefined,
    pingRedis: async () => true,
  };
};