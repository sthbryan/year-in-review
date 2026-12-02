import { describe, expect, it } from 'vitest';
import { listTarget } from './roving';

describe('listTarget', () => {
  it('walks horizontally with left and right', () => {
    expect(listTarget(3, 0, 'ArrowRight', 'x')).toBe(1);
    expect(listTarget(3, 2, 'ArrowLeft', 'x')).toBe(1);
  });

  it('walks vertically with up and down', () => {
    expect(listTarget(10, 4, 'ArrowDown', 'y')).toBe(5);
    expect(listTarget(10, 4, 'ArrowUp', 'y')).toBe(3);
  });

  it('wraps at both ends', () => {
    expect(listTarget(3, 2, 'ArrowRight', 'x')).toBe(0);
    expect(listTarget(3, 0, 'ArrowLeft', 'x')).toBe(2);
    expect(listTarget(10, 0, 'ArrowUp', 'y')).toBe(9);
    expect(listTarget(10, 9, 'ArrowDown', 'y')).toBe(0);
  });

  it('jumps to the ends with Home and End, on either axis', () => {
    expect(listTarget(10, 6, 'Home', 'y')).toBe(0);
    expect(listTarget(10, 6, 'End', 'y')).toBe(9);
    expect(listTarget(4, 1, 'Home', 'x')).toBe(0);
    expect(listTarget(4, 1, 'End', 'x')).toBe(3);
  });

  it('ignores keys that belong to the other axis', () => {
    expect(listTarget(10, 3, 'ArrowRight', 'y')).toBeNull();
    expect(listTarget(3, 0, 'ArrowDown', 'x')).toBeNull();
    expect(listTarget(3, 0, 'Enter', 'x')).toBeNull();
  });

  it('has nowhere to go in an empty list', () => {
    expect(listTarget(0, 0, 'Home', 'y')).toBeNull();
    expect(listTarget(0, 0, 'ArrowDown', 'y')).toBeNull();
  });

  it('clamps a current index that is outside the list', () => {
    expect(listTarget(3, 9, 'ArrowRight', 'x')).toBe(0);
    expect(listTarget(3, -4, 'ArrowLeft', 'x')).toBe(2);
  });
});
