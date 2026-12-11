import { describe, expect, it } from 'vitest';
import {
  feeFrom,
  feeRange,
  formatCount,
  formatDuration,
  formatPhone,
  lowerFirst,
  roundCount,
  rupees,
  sortOpeningHours,
} from '../lib/format';
import { directionsHref, hostOf, telHref, whatsappHref } from '../lib/links';

describe('money', () => {
  it('writes rupees the Indian way', () => {
    expect(rupees(45000)).toBe('₹45,000');
    expect(rupees(125000)).toBe('₹1.25 lakh');
    expect(rupees(100000)).toBe('₹1 lakh');
  });

  it('describes fee ranges with their period', () => {
    expect(feeRange({ min: 80000, max: 125000, period: 'YEAR' })).toBe(
      '₹80,000 to ₹1.25 lakh a year',
    );
    expect(feeRange({ min: 3000, max: 3000, period: 'MONTH' })).toBe('₹3,000 a month');
    expect(feeRange({ min: null, max: 90000, period: 'COURSE' })).toBe('₹90,000 for the course');
    expect(feeFrom({ min: 80000, max: 125000, period: 'TERM' })).toBe('From ₹80,000 a term');
  });
});

describe('contact links', () => {
  it('formats and links phone numbers', () => {
    expect(formatPhone('+914000000101')).toBe('+91 40 0000 0101');
    expect(formatPhone('+919876543210')).toBe('+91 98765 43210');
    expect(telHref('+91 98765 43210')).toBe('tel:+919876543210');
    expect(whatsappHref('+91 98765 43210')).toBe('https://wa.me/919876543210');
  });

  it('prefers coordinates for directions', () => {
    expect(directionsHref(17.49, 78.39, 'x')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=17.49%2C78.39',
    );
    expect(directionsHref(null, null, 'Kukatpally, Hyderabad')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Kukatpally%2C%20Hyderabad',
    );
    expect(hostOf('https://www.example.test/about')).toBe('example.test');
  });
});

describe('text', () => {
  it('lower-cases category names but keeps acronyms', () => {
    expect(lowerFirst('Schools')).toBe('schools');
    expect(lowerFirst('MBA colleges')).toBe('MBA colleges');
    expect(lowerFirst('JEE coaching centres')).toBe('JEE coaching centres');
  });

  it('orders opening hours from Monday', () => {
    const hours = {
      Saturday: '8 am to 1 pm',
      'Monday to Friday': '8 am to 4 pm',
      Holidays: 'Closed',
    };
    expect(sortOpeningHours(hours).map(([days]) => days)).toEqual([
      'Monday to Friday',
      'Saturday',
      'Holidays',
    ]);
  });
});

describe('formatDuration', () => {
  it('reads like a video player', () => {
    expect(formatDuration(95)).toBe('1:35');
    expect(formatDuration(7)).toBe('0:07');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
});

describe('counts', () => {
  it('rounds down and never shows the exact number', () => {
    expect([0, 6, 9, 10, 20, 22, 99, 222, 1234, 12_345].map(roundCount)).toEqual([
      '0',
      '6',
      '9',
      '10',
      '20',
      '20+',
      '90+',
      '200+',
      '1,000+',
      '10,000+',
    ]);
    expect(formatCount(22, 'school')).toBe('20+ schools');
    expect(formatCount(1, 'school')).toBe('1 school');
  });
});
