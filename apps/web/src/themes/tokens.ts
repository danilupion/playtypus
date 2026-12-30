/** What every theme has to say of itself in values. `panda.config.ts` turns them into variables under `data-theme`. */
export interface Tokens {
  readonly colors: {
    /** Behind everything, and the pattern on it. */
    readonly backdrop: string;
    readonly pattern: string;
    /** Where things are read, and a quieter part of it. */
    readonly page: string;
    readonly soft: string;
    readonly ink: string;
    /** The button that matters most, and the others that call. */
    readonly strong: string;
    readonly onStrong: string;
    readonly accent: string;
    /** The edge of what's typed in or chosen: 3 to 1 on the page. */
    readonly edge: string;
    readonly cardBack: string;
    /** What a card that's open is framed with. */
    readonly frame: string;
  };
  readonly fonts: { readonly display: string; readonly body: string };
  readonly display: { readonly weight: string; readonly spacing: string; readonly scale: string };
  readonly radii: { readonly control: string; readonly card: string; readonly page: string };
  readonly shadow: string;
  /** The sixteen players, in order: variables that `Mark`, `Seat` and `CardFront` draw with. */
  readonly marks: readonly Readonly<Record<`--${string}`, string>>[];
}
