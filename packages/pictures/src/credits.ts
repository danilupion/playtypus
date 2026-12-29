export type SourceId = 'fluent-emoji' | 'noto-emoji' | 'game-icons';

export interface Credit {
  readonly name: string;
  readonly url: string;
  readonly licence: {
    readonly name: string;
    readonly url: string;
    /** In `licences/`. */ readonly file: string;
  };
  /** Who drew the pictures we use, by picture; without it, they're all the source's. */
  readonly authors: Readonly<Record<string, string>> | null;
}

/**
 * The author of each picture taken from game-icons.net, which its licence asks for: the folder it's in at
 * https://github.com/game-icons/icons. Only pictures that are in one folder alone are used.
 */
const gameIcons: Readonly<Record<string, readonly string[]>> = {
  Lorc: [
    'crossed-swords',
    'treasure-map',
    'wizard-staff',
    'witch-flight',
    'potion-ball',
    'crystal-ball',
    'magic-lamp',
    'anchor',
    'galleon',
    'cyclops',
    'minotaur',
    'ghost',
    'bat-wing',
    'spider-web',
    'skull-crossed-bones',
    'candle-light',
    'hourglass',
    'visored-helm',
    'hydra',
  ],
  Delapouite: [
    'spiked-dragon-head',
    'unicorn',
    'griffin-symbol',
    'mermaid',
    'pirate-hat',
    'viking-helmet',
    'moon-bats',
    'magic-broom',
    'spell-book',
    'goblin-head',
    'mushroom-house',
    'bow-arrow',
  ],
  Skoll: ['open-treasure-chest'],
};

export const credits: Readonly<Record<SourceId, Credit>> = {
  'fluent-emoji': {
    name: 'Fluent Emoji, by Microsoft',
    url: 'https://github.com/microsoft/fluentui-emoji',
    licence: {
      name: 'MIT',
      url: 'https://opensource.org/license/mit',
      file: 'fluent-emoji-MIT.txt',
    },
    authors: null,
  },
  'noto-emoji': {
    name: 'Noto Emoji, by Google',
    url: 'https://github.com/googlefonts/noto-emoji',
    licence: {
      name: 'Apache 2.0',
      url: 'https://www.apache.org/licenses/LICENSE-2.0',
      file: 'noto-emoji-Apache-2.0.txt',
    },
    authors: null,
  },
  'game-icons': {
    name: 'Game-icons.net',
    url: 'https://game-icons.net',
    licence: {
      name: 'CC BY 3.0',
      url: 'https://creativecommons.org/licenses/by/3.0/',
      file: 'game-icons-CC-BY-3.0.txt',
    },
    authors: Object.fromEntries(
      Object.entries(gameIcons).flatMap(([author, pictures]) =>
        pictures.map((picture) => [picture, author]),
      ),
    ),
  },
};
