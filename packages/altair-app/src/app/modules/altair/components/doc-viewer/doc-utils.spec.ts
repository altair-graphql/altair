import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';
import { DocUtils } from './doc-utils';

describe('DocUtils', () => {
  it('indexes deeply connected schemas without recursive traversal', () => {
    const typeCount = 1500;
    const types = Array.from(
      { length: typeCount },
      (_, index) =>
        `type Type${index} { ${
          index < typeCount - 1 ? `next: Type${index + 1}` : 'value: String'
        } }`
    ).join('\n');
    const docUtils = new DocUtils();

    docUtils.schema = buildSchema(
      `schema { query: Query mutation: Mutation }
       type Query { node: Type0 mutationRoot: Mutation }
       type Mutation { execute: String }
       ${types}`
    );

    const index = docUtils.generateSearchIndex();
    const directIndex = docUtils.getTypeIndices(
      docUtils.schema.getQueryType()!,
      true,
      []
    );

    expect(index.some((entry) => entry.name === `Type${typeCount - 1}`)).toBe(
      true
    );
    expect(
      directIndex.some(
        (entry) => entry.name === `Type${typeCount - 1}` && entry.cat === 'type'
      )
    ).toBe(true);
    expect(
      index.find((entry) => entry.name === 'execute')?.isQuery
    ).toBe(true);
  });
});
