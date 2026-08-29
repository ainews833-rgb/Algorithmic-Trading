import { LogLevel, LogCategory, SystemLog } from '@/lib/types/trading';

/**
 * High-performance In-Memory Ring Buffer Structured Logger
 * Safe for serverless & long-running containers.
 */
class StructuredLogger {
  private logs: SystemLog[] = [];
  private readonly maxLogs: number = 2000;

  constructor() {
    // Seed initial startup log
    this.log('INFO', 'SYSTEM', 'Structured Audit Logger initialized for Algorithmic Trading Platform');
  }

  public log(level: LogLevel, category: LogCategory, message: string, details?: any, traceId?: string): SystemLog {
    const entry: SystemLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
      details: details ? this.sanitizeDetails(details) : undefined,
      traceId,
    };

    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.pop();
    }

    // Console output with clear color formatting for server logs
    const prefix = `[${entry.timestamp}] [${level}] [${category}]`;
    if (level === 'ERROR') {
      console.error(prefix, message, details || '');
    } else if (level === 'WARN') {
      console.warn(prefix, message, details || '');
    } else {
      console.log(prefix, message, details || '');
    }

    return entry;
  }

  public info(category: LogCategory, message: string, details?: any, traceId?: string) {
    return this.log('INFO', category, message, details, traceId);
  }

  public warn(category: LogCategory, message: string, details?: any, traceId?: string) {
    return this.log('WARN', category, message, details, traceId);
  }

  public error(category: LogCategory, message: string, details?: any, traceId?: string) {
    return this.log('ERROR', category, message, details, traceId);
  }

  public success(category: LogCategory, message: string, details?: any, traceId?: string) {
    return this.log('SUCCESS', category, message, details, traceId);
  }

  public getLogs(options?: {
    category?: LogCategory;
    level?: LogLevel;
    limit?: number;
    search?: string;
  }): SystemLog[] {
    let filtered = [...this.logs];

    if (options?.category) {
      filtered = filtered.filter((l) => l.category === options.category);
    }
    if (options?.level) {
      filtered = filtered.filter((l) => l.level === options.level);
    }
    if (options?.search) {
      const q = options.search.toLowerCase();
      filtered = filtered.filter(
        (l) =>
          l.message.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          (l.traceId && l.traceId.toLowerCase().includes(q))
      );
    }

    return filtered.slice(0, options?.limit || 200);
  }

  public clear(): void {
    this.logs = [];
    this.log('INFO', 'SYSTEM', 'Audit logs cleared by user request');
  }

  /**
   * Redact sensitive secrets (like API tokens, passwords, passkeys) before saving/logging
   */
  private sanitizeDetails(details: any): any {
    if (!details || typeof details !== 'object') return details;

    try {
      const copy = JSON.parse(JSON.stringify(details));
      const sensitiveKeys = ['password', 'token', 'dhanAccessToken', 'accessToken', 'secret', 'passkey', 'authorization'];

      const redact = (obj: any) => {
        if (!obj || typeof obj !== 'object') return;
        for (const key of Object.keys(obj)) {
          if (sensitiveKeys.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
            if (typeof obj[key] === 'string' && obj[key].length > 4) {
              obj[key] = `${obj[key].substring(0, 3)}...[REDACTED]...${obj[key].substring(obj[key].length - 2)}`;
            } else {
              obj[key] = '[REDACTED]';
            }
          } else if (typeof obj[key] === 'object') {
            redact(obj[key]);
          }
        }
      };

      redact(copy);
      return copy;
    } catch {
      return details;
    }
  }
}

// Global Singleton for server-side persistence across API calls
const globalForLogger = global as unknown as { loggerInstance?: StructuredLogger };
export const logger = globalForLogger.loggerInstance || new StructuredLogger();
if (process.env.NODE_ENV !== 'production') globalForLogger.loggerInstance = logger;
