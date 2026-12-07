import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';
import {
  LARGE_SCHEMA_TYPE_THRESHOLD,
  shouldDisableGraphqlLinting,
} from './gql-extensions';

describe('shouldDisableGraphqlLinting', () => {
  it('keeps linting enabled when no schema is available', () => {
    expect(shouldDisableGraphqlLinting()).toBe(false);
  });

  it('keeps linting enabled below the large-schema threshold', () => {
    const types = Array.from(
      { length: LARGE_SCHEMA_TYPE_THRESHOLD - 100 },
      (_, index) => `type Type${index} { value: String }`
    ).join('\n');
    const schema = buildSchema(`type Query { value: String }\n${types}`);

    expect(shouldDisableGraphqlLinting(schema)).toBe(false);
  });

  it('disables linting for schemas above the large-schema threshold', () => {
    const types = Array.from(
      { length: LARGE_SCHEMA_TYPE_THRESHOLD },
      (_, index) => `type Type${index} { value: String }`
    ).join('\n');
    const schema = buildSchema(`type Query { value: String }\n${types}`);

    expect(shouldDisableGraphqlLinting(schema)).toBe(true);
  });
});
