import type { Locale } from './catalog.js';

/**
 * Rooms are called by two words, drawn as places in these lists, so everyone reads the same name in their own language:
 * "Sleepy Otter" is "Nutria dormilona".
 */
const adjectives = `
  Sleepy | dormilón | dormilona
  Brave | valiente
  Fuzzy | peludo | peluda
  Grumpy | gruñón | gruñona
  Dizzy | mareado | mareada
  Jolly | alegre
  Sneaky | sigiloso | sigilosa
  Hungry | hambriento | hambrienta
  Clumsy | patoso | patosa
  Shiny | reluciente
  Wobbly | tambaleante
  Curious | curioso | curiosa
  Fancy | elegante
  Giggly | risueño | risueña
  Mighty | poderoso | poderosa
  Noisy | ruidoso | ruidosa
  Polite | educado | educada
  Quirky | peculiar
  Rusty | oxidado | oxidada
  Salty | salado | salada
  Speedy | veloz
  Stormy | tormentoso | tormentosa
  Tiny | diminuto | diminuta
  Wild | salvaje
  Witty | ingenioso | ingeniosa
  Cosmic | cósmico | cósmica
  Bouncy | saltarín | saltarina
  Dreamy | soñador | soñadora
  Golden | dorado | dorada
  Lucky | suertudo | suertuda
  Spicy | picante
  Velvet | aterciopelado | aterciopelada`;

/** With an asterisk, those whose name in Spanish is feminine. */
const animals = `
  Otter | Nutria*
  Badger | Tejón
  Llama | Llama*
  Penguin | Pingüino
  Walrus | Morsa*
  Gecko | Geco
  Moose | Alce
  Panda | Panda
  Raccoon | Mapache
  Toucan | Tucán
  Wombat | Uómbat
  Yak | Yak
  Beaver | Castor
  Camel | Camello
  Dolphin | Delfín
  Ferret | Hurón
  Goose | Ganso
  Hamster | Hámster
  Iguana | Iguana*
  Jaguar | Jaguar
  Koala | Koala
  Lemur | Lémur
  Mole | Topo
  Newt | Tritón
  Ostrich | Avestruz
  Pelican | Pelícano
  Turtle | Tortuga*
  Rhino | Rinoceronte
  Sloth | Perezoso
  Tapir | Tapir
  Giraffe | Jirafa*
  Zebra | Cebra*`;

const read = (text: string): string[][] =>
  text
    .trim()
    .split('\n')
    .map((line) => line.split('|').map((word) => word.trim()));

export const words = { adjectives: read(adjectives), animals: read(animals) };

export const roomName = (locale: Locale, [first, second]: readonly [number, number]): string => {
  const [en = '', masculine = '', feminine = masculine] =
    words.adjectives[first % words.adjectives.length] ?? [];
  const [animal = '', es = ''] = words.animals[second % words.animals.length] ?? [];
  if (locale === 'en') {
    return `${en} ${animal}`;
  }
  return es.endsWith('*') ? `${es.slice(0, -1)} ${feminine}` : `${es} ${masculine}`;
};
