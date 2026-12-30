import { type MessageFormatElement, parse, TYPE } from '@formatjs/icu-messageformat-parser';
import { describe, expect, it } from 'vitest';

import { messages } from './catalog.js';
import { roomName, words } from './room-names.js';

/** What a text leaves to be filled in, branches of plurals included. It throws if the text can't be read. */
const asks = (elements: MessageFormatElement[]): string[] =>
  elements.flatMap((element) => {
    if (element.type === TYPE.literal || element.type === TYPE.pound) {
      return [];
    }
    if (element.type === TYPE.tag) {
      return [element.value, ...asks(element.children)];
    }
    return element.type === TYPE.select || element.type === TYPE.plural
      ? [element.value, ...Object.values(element.options).flatMap(({ value }) => asks(value))]
      : [element.value];
  });

const texts = (node: object, path = ''): [string, string[]][] =>
  Object.entries(node).flatMap(([key, value]: [string, unknown]): [string, string[]][] =>
    typeof value === 'string'
      ? [[`${path}${key}`, [...new Set(asks(parse(value)))].sort()]]
      : texts(value as object, `${path}${key}.`),
  );

describe('The texts', () => {
  it('ask for the same in both languages', () => {
    // The types already check that none is missing.
    expect(texts(messages.es)).toEqual(texts(messages.en));
  });
});

describe("Rooms' names", () => {
  it('mean the same in both languages, and agree', () => {
    expect([roomName('en', [0, 0]), roomName('es', [0, 0])]).toEqual([
      'Sleepy Otter',
      'Nutria dormilona',
    ]);
    expect([roomName('en', [1, 2]), roomName('es', [2, 1])]).toEqual([
      'Brave Llama',
      'Tejón peludo',
    ]);
  });

  it('are as many as the rooms draw from, each once', () => {
    for (const list of [words.adjectives, words.animals]) {
      expect(new Set(list.map(([en]) => en)).size).toBe(32);
      expect(new Set(list.map(([, es]) => es)).size).toBe(32);
    }
  });
});
