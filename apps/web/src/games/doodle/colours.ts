/** In the order the game counts them: ink, red, yellow, green, blue and brown. */
export const colours = ['#1a1040', '#e8243f', '#ffb400', '#12a150', '#2479e8', '#8a4b22'] as const;
export const widthOf = (thick: boolean): number => (thick ? 46 : 15);
