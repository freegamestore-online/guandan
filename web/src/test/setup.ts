import '@testing-library/jest-dom/vitest';

// Lets React know that tests wrap updates in act().
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
