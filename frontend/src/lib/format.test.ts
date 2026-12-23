import { describe, it, expect } from 'vitest';
import { formatUsdc } from './format';

describe('formatUsdc', () => {
  describe('basic formatting', () => {
    it('formats a typical amount with en-US locale', () => {
      expect(formatUsdc(1234567.89, 'en-US')).toBe('1,234,567.89 USDC');
    });

    it('formats a small amount', () => {
      expect(formatUsdc(1.5, 'en-US')).toBe('1.5 USDC');
    });

    it('formats an integer amount', () => {
      expect(formatUsdc(1000, 'en-US')).toBe('1,000 USDC');
    });
  });

  describe('zero', () => {
    it('formats zero', () => {
      expect(formatUsdc(0, 'en-US')).toBe('0 USDC');
    });

    it('formats zero as a string', () => {
      expect(formatUsdc('0', 'en-US')).toBe('0 USDC');
    });

    it('formats negative zero as zero', () => {
      expect(formatUsdc(-0, 'en-US')).toBe('0 USDC');
    });
  });

  describe('negative amounts', () => {
    it('formats a negative amount', () => {
      expect(formatUsdc(-1234.56, 'en-US')).toBe('-1,234.56 USDC');
    });

    it('formats a small negative amount', () => {
      expect(formatUsdc(-0.01, 'en-US')).toBe('-0.01 USDC');
    });

    it('formats a large negative amount', () => {
      expect(formatUsdc(-1234567.89, 'en-US')).toBe('-1,234,567.89 USDC');
    });
  });

  describe('large amounts', () => {
    it('formats a million-scale amount', () => {
      expect(formatUsdc(1000000, 'en-US')).toBe('1,000,000 USDC');
    });

    it('formats a billion-scale amount', () => {
      expect(formatUsdc(1234567890.12, 'en-US')).toBe('1,234,567,890.12 USDC');
    });

    it('formats a very large amount', () => {
      expect(formatUsdc(999999999999.99, 'en-US')).toBe('999,999,999,999.99 USDC');
    });
  });

  describe('string inputs', () => {
    it('formats a numeric string', () => {
      expect(formatUsdc('1234567.89', 'en-US')).toBe('1,234,567.89 USDC');
    });

    it('formats a negative numeric string', () => {
      expect(formatUsdc('-42.5', 'en-US')).toBe('-42.5 USDC');
    });

    it('formats a string with leading/trailing whitespace', () => {
      expect(formatUsdc('  1000  ', 'en-US')).toBe('1,000 USDC');
    });

    it('formats a zero string', () => {
      expect(formatUsdc('0.00', 'en-US')).toBe('0 USDC');
    });
  });

  describe('locale-specific formatting', () => {
    it('formats with de-DE locale', () => {
      expect(formatUsdc(1234567.89, 'de-DE')).toBe('1.234.567,89 USDC');
    });

    it('formats a negative amount with de-DE locale', () => {
      expect(formatUsdc(-1234.56, 'de-DE')).toBe('-1.234,56 USDC');
    });

    it('formats zero with de-DE locale', () => {
      expect(formatUsdc(0, 'de-DE')).toBe('0 USDC');
    });

    it('formats a large amount with de-DE locale', () => {
      expect(formatUsdc(1234567890.12, 'de-DE')).toBe('1.234.567.890,12 USDC');
    });

    it('formats with fr-FR locale', () => {
      const result = formatUsdc(1234567.89, 'fr-FR');
      expect(result).toContain('USDC');
      expect(result).toContain('1');
      expect(result).toContain('234');
      expect(result).toContain('567');
      expect(result).toContain('89');
    });
  });

  describe('default locale', () => {
    it('uses the runtime default locale when none is provided', () => {
      const result = formatUsdc(1234567.89);
      expect(result).toContain('USDC');
      expect(result).toContain('1');
      expect(result).toContain('234');
      expect(result).toContain('567');
      expect(result).toContain('89');
    });
  });

  describe('invalid inputs', () => {
    it('handles NaN gracefully', () => {
      expect(formatUsdc(NaN, 'en-US')).toBe('0 USDC');
    });

    it('handles non-numeric strings gracefully', () => {
      expect(formatUsdc('not-a-number', 'en-US')).toBe('0 USDC');
    });

    it('handles empty string gracefully', () => {
      expect(formatUsdc('', 'en-US')).toBe('0 USDC');
    });
  });
});