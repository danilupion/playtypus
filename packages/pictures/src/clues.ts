import { list, type Picture } from './decks.js';

/**
 * Small pictures to say something with, without a word: what Incognito gives clues with. Things, places and weathers that
 * could go with almost anything, and none that's in a deck: to give that one would be to say the secret. All Fluent Emoji's; `id` is its name there.
 */
export const clues: readonly Picture[] = list(`
  snowflake | snowflake | copo de nieve
  sun | sun | sol
  fire | fire | fuego
  droplet | drop of water | gota de agua
  water-wave | wave | ola
  cloud-with-lightning-and-rain | storm | tormenta
  rainbow | rainbow | arcoíris
  night-with-stars | night | noche
  glowing-star | star | estrella
  snow-capped-mountain | mountain | montaña
  volcano | volcano | volcán
  desert-island | desert island | isla desierta
  cactus | cactus | cactus
  deciduous-tree | tree | árbol
  sunflower | sunflower | girasol
  fallen-leaf | fallen leaves | hojas caídas
  globe-showing-europe-africa | the world | el mundo
  house | house | casa
  castle | castle | castillo
  tent | tent | tienda de campaña
  cityscape | city | ciudad
  school | school | colegio
  stadium | stadium | estadio
  ferris-wheel | big wheel | noria
  sailboat | sailing boat | velero
  airplane | plane | avión
  rocket | rocket | cohete
  bicycle | bicycle | bicicleta
  sport-utility-vehicle | car | coche
  bed | bed | cama
  bathtub | bath | bañera
  kitchen-knife | knife | cuchillo
  fork-and-knife | cutlery | cubiertos
  hot-beverage | hot drink | bebida caliente
  ice | ice | hielo
  hammer | hammer | martillo
  key | key | llave
  locked | padlock | candado
  light-bulb | light bulb | bombilla
  books | books | libros
  artist-palette | paints | pinturas
  musical-note | music | música
  drum | drum | tambor
  soccer-ball | ball | pelota
  trophy | trophy | trofeo
  crown | crown | corona
  money-bag | money | dinero
  gem-stone | jewel | joya
  wrapped-gift | present | regalo
  balloon | balloon | globo
  teddy-bear | teddy bear | osito
  top-hat | top hat | chistera
  running-shoe | running shoe | zapatilla
  scarf | scarf | bufanda
  umbrella | umbrella | paraguas
  glasses | glasses | gafas
  feather | feather | pluma
  bone | bone | hueso
  tooth | tooth | diente
  eyes | eyes | ojos
  ear | ear | oreja
  flexed-biceps | strength | fuerza
  zzz | sleep | sueño
  sparkles | sparkles | brillos
  alarm-clock | alarm clock | despertador
  baby-bottle | baby’s bottle | biberón
  pile-of-poo | poo | caca
  alien | alien | extraterrestre
`);
