import type { SourceId } from './credits.js';

import { credits } from './credits.js';

export interface Picture {
  /** Its name in its source, and in a deck's sprite. */
  readonly id: string;
  /** For whoever can't see it. */
  readonly name: { readonly en: string; readonly es: string };
}

export interface Deck {
  readonly id: DeckId;
  readonly source: SourceId;
  readonly name: { readonly en: string; readonly es: string };
  readonly pictures: readonly Picture[];
}

export const deckIds = ['animals', 'food', 'fantasy', 'clocks'] as const;
export type DeckId = (typeof deckIds)[number];

/** `id | English | Spanish`, one for each line. */
export const list = (text: string): Picture[] =>
  text
    .trim()
    .split('\n')
    .map((line) => {
      const [id, en, es] = line.split('|').map((part) => part.trim());
      if (!id || !en || !es) {
        throw new Error(`Not a picture: ${line}`);
      }
      return { id, name: { en, es } };
    });

const animals = list(`
  fox | fox | zorro
  frog | frog | rana
  octopus | octopus | pulpo
  owl | owl | búho
  hedgehog | hedgehog | erizo
  crab | crab | cangrejo
  snail | snail | caracol
  butterfly | butterfly | mariposa
  turtle | turtle | tortuga
  penguin | penguin | pingüino
  koala | koala | koala
  flamingo | flamingo | flamenco
  duck | duck | pato
  elephant | elephant | elefante
  giraffe | giraffe | jirafa
  zebra | zebra | cebra
  kangaroo | kangaroo | canguro
  sloth | sloth | perezoso
  whale | whale | ballena
  dolphin | dolphin | delfín
  shark | shark | tiburón
  lion | lion | león
  panda | panda | panda
  parrot | parrot | loro
  peacock | peacock | pavo real
  beaver | beaver | castor
  bat | bat | murciélago
  snake | snake | serpiente
  lizard | lizard | lagarto
  honeybee | bee | abeja
  lady-beetle | ladybird | mariquita
  squid | squid | calamar
`);

const food = list(`
  watermelon | watermelon | sandía
  pineapple | pineapple | piña
  strawberry | strawberry | fresa
  cherries | cherries | cerezas
  avocado | avocado | aguacate
  broccoli | broccoli | brócoli
  carrot | carrot | zanahoria
  ear-of-corn | corn | mazorca
  pretzel | pretzel | pretzel
  croissant | croissant | cruasán
  pizza | pizza | pizza
  hamburger | hamburger | hamburguesa
  hot-dog | hot dog | perrito caliente
  taco | taco | taco
  sushi | sushi | sushi
  doughnut | doughnut | rosquilla
  cookie | cookie | galleta
  birthday-cake | birthday cake | tarta de cumpleaños
  lollipop | lollipop | piruleta
  popcorn | popcorn | palomitas
  banana | banana | plátano
  grapes | grapes | uvas
  lemon | lemon | limón
  coconut | coconut | coco
  mango | mango | mango
  kiwi-fruit | kiwi | kiwi
  eggplant | aubergine | berenjena
  hot-pepper | chilli | guindilla
  cheese-wedge | cheese | queso
  pancakes | pancakes | tortitas
  waffle | waffle | gofre
  soft-ice-cream | ice cream | helado
`);

const fantasy = list(`
  spiked-dragon-head | dragon | dragón
  crossed-swords | swords | espadas
  treasure-map | treasure map | mapa del tesoro
  open-treasure-chest | treasure chest | cofre del tesoro
  wizard-staff | wizard's staff | bastón de mago
  witch-flight | witch | bruja
  potion-ball | potion | poción
  crystal-ball | crystal ball | bola de cristal
  magic-lamp | magic lamp | lámpara mágica
  unicorn | unicorn | unicornio
  griffin-symbol | griffin | grifo
  mermaid | mermaid | sirena
  pirate-hat | pirate's hat | sombrero pirata
  anchor | anchor | ancla
  galleon | galleon | galeón
  cyclops | cyclops | cíclope
  minotaur | minotaur | minotauro
  ghost | ghost | fantasma
  bat-wing | bat's wing | ala de murciélago
  spider-web | spider's web | telaraña
  skull-crossed-bones | skull | calavera
  viking-helmet | viking helmet | casco vikingo
  candle-light | candle | vela
  hourglass | hourglass | reloj de arena
  moon-bats | moon | luna
  visored-helm | knight's helmet | yelmo
  magic-broom | broom | escoba
  spell-book | spell book | libro de hechizos
  hydra | hydra | hidra
  goblin-head | goblin | duende
  mushroom-house | mushroom house | casa seta
  bow-arrow | bow and arrow | arco y flecha
`);

const hours = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');
const horas = 'una dos tres cuatro cinco seis siete ocho nueve diez once doce'.split(' ');

/** The cruel one: the same face 24 times, with the hands moved. */
const clocks: Picture[] = hours.flatMap((hour, index) => {
  const hora = `${index === 0 ? 'la' : 'las'} ${horas[index] ?? ''}`;
  return [
    { id: `${hour}-oclock`, name: { en: `${hour} o'clock`, es: `${hora} en punto` } },
    { id: `${hour}-thirty`, name: { en: `half past ${hour}`, es: `${hora} y media` } },
  ];
});

export const decks: Readonly<Record<DeckId, Deck>> = {
  animals: {
    id: 'animals',
    source: 'fluent-emoji',
    name: { en: 'Animals', es: 'Animales' },
    pictures: animals,
  },
  food: { id: 'food', source: 'noto-emoji', name: { en: 'Food', es: 'Comida' }, pictures: food },
  fantasy: {
    id: 'fantasy',
    source: 'game-icons',
    name: { en: 'Fantasy', es: 'Fantasía' },
    pictures: fantasy,
  },
  clocks: {
    id: 'clocks',
    source: 'fluent-emoji',
    name: { en: 'Clocks', es: 'Relojes' },
    pictures: clocks,
  },
};

/** The deck with that picture: no two have one with the same name. */
export const deckWith = (picture: string): Deck | null =>
  Object.values(decks).find(({ pictures }) => pictures.some(({ id }) => id === picture)) ?? null;

export const isDeckId = (id: string): id is DeckId => (deckIds as readonly string[]).includes(id);

/** What has to be said about a deck's pictures: whose they are and under which licence. */
export const creditOf = (deck: DeckId): (typeof credits)[SourceId] => credits[decks[deck].source];
