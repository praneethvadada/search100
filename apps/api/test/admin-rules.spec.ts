import { describe, expect, it } from 'vitest';
import { attributeValue } from '../src/admin/admin-institutions.service';
import { newTemporaryPassword } from '../src/admin/admin-team.service';

const options = [
  { value: 'english', label: 'English' },
  { value: 'telugu', label: 'Telugu' },
];

describe('attributeValue', () => {
  it('keeps values of the right shape and drops empty ones', () => {
    expect(attributeValue({ label: 'Classes', type: 'TEXT', options: null }, '  Class 1 to 10 ')).toBe('Class 1 to 10');
    expect(attributeValue({ label: 'Classes', type: 'TEXT', options: null }, '   ')).toBeNull();
    expect(attributeValue({ label: 'Batch size', type: 'NUMBER', options: null }, 30)).toBe(30);
    expect(attributeValue({ label: 'Batch size', type: 'NUMBER', options: null }, '')).toBeNull();
    expect(attributeValue({ label: 'Daycare', type: 'BOOLEAN', options: null }, false)).toBe(false);
    expect(attributeValue({ label: 'Medium', type: 'SELECT', options }, 'telugu')).toBe('telugu');
    expect(attributeValue({ label: 'Medium', type: 'MULTI_SELECT', options }, ['english', 'english', 'telugu'])).toEqual(['english', 'telugu']);
    expect(attributeValue({ label: 'Medium', type: 'MULTI_SELECT', options }, [])).toBeNull();
  });

  it('names the field when a value does not fit', () => {
    expect(() => attributeValue({ label: 'Medium', type: 'SELECT', options }, 'french')).toThrow('Medium: choose one of the options.');
    expect(() => attributeValue({ label: 'Batch size', type: 'NUMBER', options: null }, 'thirty')).toThrow('Batch size: enter a number.');
    expect(() => attributeValue({ label: 'Daycare', type: 'BOOLEAN', options: null }, 'yes')).toThrow('Daycare: choose yes or no.');
  });
});

describe('newTemporaryPassword', () => {
  it('is 20 unambiguous characters in groups of five', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const password = newTemporaryPassword();
      expect(password).toMatch(/^[a-km-z2-9]{5}(-[a-km-z2-9]{5}){3}$/);
      expect(password).not.toMatch(/[lo01]/);
      seen.add(password);
    }
    expect(seen.size).toBe(200);
  });
});
