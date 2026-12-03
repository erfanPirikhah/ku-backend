import { BadRequestException } from '@nestjs/common';
import { validateCompositionLimits } from './composition-limits';

function codeOf(run: () => void): string | undefined {
  try {
    run();
    return undefined;
  } catch (error) {
    if (error instanceof BadRequestException) {
      const body = error.getResponse() as { code?: string };
      return body.code;
    }
    throw error;
  }
}

describe('validateCompositionLimits', () => {
  const none = { minimumPercentage: null, maximumPercentage: null, targetPercentage: null };

  it('accepts a two-sided range', () => {
    expect(
      codeOf(() =>
        validateCompositionLimits({ minimumPercentage: 3.1, maximumPercentage: 3.5, targetPercentage: null }),
      ),
    ).toBeUndefined();
  });

  it('accepts one-sided configurations', () => {
    expect(
      codeOf(() => validateCompositionLimits({ ...none, minimumPercentage: 3.1 })),
    ).toBeUndefined();
    expect(
      codeOf(() => validateCompositionLimits({ ...none, maximumPercentage: 0.1 })),
    ).toBeUndefined();
    expect(
      codeOf(() => validateCompositionLimits({ ...none, targetPercentage: 3.3 })),
    ).toBeUndefined();
  });

  it('accepts a target inside an inclusive range', () => {
    expect(
      codeOf(() =>
        validateCompositionLimits({ minimumPercentage: 3.1, maximumPercentage: 3.5, targetPercentage: 3.1 }),
      ),
    ).toBeUndefined();
    expect(
      codeOf(() =>
        validateCompositionLimits({ minimumPercentage: 3.1, maximumPercentage: 3.5, targetPercentage: 3.5 }),
      ),
    ).toBeUndefined();
  });

  it('accepts a single-sided range with a target', () => {
    expect(
      codeOf(() => validateCompositionLimits({ ...none, minimumPercentage: 3, targetPercentage: 3.2 })),
    ).toBeUndefined();
    expect(
      codeOf(() => validateCompositionLimits({ ...none, maximumPercentage: 3.5, targetPercentage: 3.2 })),
    ).toBeUndefined();
  });

  it('rejects a minimum above the maximum', () => {
    expect(
      codeOf(() =>
        validateCompositionLimits({ minimumPercentage: 4, maximumPercentage: 3, targetPercentage: null }),
      ),
    ).toBe('INVALID_COMPOSITION_LIMIT');
  });

  it('rejects a target outside the configured limits', () => {
    expect(
      codeOf(() =>
        validateCompositionLimits({ minimumPercentage: 3, maximumPercentage: 3.5, targetPercentage: 2.9 }),
      ),
    ).toBe('INVALID_COMPOSITION_LIMIT');
    expect(
      codeOf(() =>
        validateCompositionLimits({ minimumPercentage: 3, maximumPercentage: 3.5, targetPercentage: 3.6 }),
      ),
    ).toBe('INVALID_COMPOSITION_LIMIT');
    expect(
      codeOf(() =>
        validateCompositionLimits({ ...none, maximumPercentage: 1, targetPercentage: 2 }),
      ),
    ).toBe('INVALID_COMPOSITION_LIMIT');
  });

  it('rejects a configuration without any limit instead of defaulting one', () => {
    expect(codeOf(() => validateCompositionLimits(none))).toBe('INVALID_COMPOSITION_LIMIT');
  });

  it('rejects percentages outside 0-100', () => {
    expect(
      codeOf(() => validateCompositionLimits({ ...none, minimumPercentage: -0.1 })),
    ).toBe('INVALID_COMPOSITION_LIMIT');
    expect(
      codeOf(() => validateCompositionLimits({ ...none, maximumPercentage: 100.1 })),
    ).toBe('INVALID_COMPOSITION_LIMIT');
  });
});
