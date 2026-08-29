import crypto from 'crypto';

/**
 * Security and Cryptographic Utilities for Algorithmic Trading Platform
 */

class SecurityEngine {
  // Rolling cache of processed signal hashes & IDs to prevent replay attacks
  private processedNonces: Map<string, number> = new Map();
  // Max time window in milliseconds (e.g. 2 minutes) for webhook signals
  private readonly MAX_SIGNAL_AGE_MS = 2 * 60 * 1000;
  // Cleanup interval for nonces (every 10 mins)
  private lastCleanup = Date.now();

  constructor() {
    this.scheduleCleanup();
  }

  /**
   * Generates HMAC-SHA256 signature for a payload
   */
  public generateHmacSignature(payload: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  /**
   * Constant-time comparison to verify HMAC-SHA256 signature against timing attacks
   */
  public verifyHmacSignature(rawBody: string, signature: string, secret: string): boolean {
    if (!signature || !secret || !rawBody) return false;

    try {
      const expectedSignature = this.generateHmacSignature(rawBody, secret);
      const signatureBuffer = Buffer.from(signature, 'hex');
      const expectedBuffer = Buffer.from(expectedSignature, 'hex');

      if (signatureBuffer.length !== expectedBuffer.length) {
        return false;
      }

      return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
    } catch {
      return false;
    }
  }

  /**
   * Validates if a passkey matches the configured webhook passkey in constant time
   */
  public verifyPasskey(providedKey: string, configuredSecret: string): boolean {
    if (!providedKey || !configuredSecret) return false;
    try {
      const bufA = Buffer.from(providedKey);
      const bufB = Buffer.from(configuredSecret);
      if (bufA.length !== bufB.length) return false;
      return crypto.timingSafeEqual(bufA, bufB);
    } catch {
      return false;
    }
  }

  /**
   * Validates timestamp freshness to prevent delayed/replayed webhook execution
   */
  public isTimestampFresh(timestampStr?: string, maxAgeMs: number = this.MAX_SIGNAL_AGE_MS): { valid: boolean; ageMs: number; error?: string } {
    if (!timestampStr) {
      // If no timestamp is provided in test mode or older TradingView syntax, we can accept with warning
      return { valid: true, ageMs: 0 };
    }

    const signalTime = new Date(timestampStr).getTime();
    if (isNaN(signalTime)) {
      return { valid: false, ageMs: 0, error: 'Invalid ISO timestamp format in payload' };
    }

    const now = Date.now();
    const ageMs = Math.abs(now - signalTime);

    if (ageMs > maxAgeMs) {
      return {
        valid: false,
        ageMs,
        error: `Signal timestamp is too old (${Math.round(ageMs / 1000)}s old). Maximum allowed window is ${Math.round(maxAgeMs / 1000)}s.`,
      };
    }

    return { valid: true, ageMs };
  }

  /**
   * Idempotency & Replay Attack Protection
   * Ensures the exact same signalId or payload hash has not been processed recently
   */
  public checkAndRegisterNonce(identifier: string): { isDuplicate: boolean } {
    this.cleanExpiredNonces();

    if (this.processedNonces.has(identifier)) {
      return { isDuplicate: true };
    }

    this.processedNonces.set(identifier, Date.now());
    return { isDuplicate: false };
  }

  /**
   * Generates a deterministic hash for an incoming trade payload to detect duplicates without explicit IDs
   */
  public hashPayload(payload: Record<string, any>): string {
    const key = `${payload.symbol}_${payload.action}_${payload.entry}_${payload.timeframe}_${payload.strategy || ''}_${payload.timestamp || ''}`;
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  private cleanExpiredNonces(): void {
    const now = Date.now();
    if (now - this.lastCleanup < 60000) return; // run at most once per minute

    const cutoff = now - this.MAX_SIGNAL_AGE_MS * 5; // keep 10 mins worth
    for (const [key, timestamp] of this.processedNonces.entries()) {
      if (timestamp < cutoff) {
        this.processedNonces.delete(key);
      }
    }
    this.lastCleanup = now;
  }

  private scheduleCleanup(): void {
    // Non-blocking in memory cleanup
  }
}

const globalForSecurity = global as unknown as { securityEngineInstance?: SecurityEngine };
export const securityEngine = globalForSecurity.securityEngineInstance || new SecurityEngine();
if (process.env.NODE_ENV !== 'production') globalForSecurity.securityEngineInstance = securityEngine;
