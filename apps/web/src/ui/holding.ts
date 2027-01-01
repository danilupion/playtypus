import type { ButtonHTMLAttributes } from 'react';

/** For something that's held down, with a finger or a key, and let go. */
export const holding = ({
  press,
  letGo,
  click,
}: {
  press: () => void;
  letGo: () => void;
  /** A screen reader's click has no finger to hold down. */
  click: () => void;
}): ButtonHTMLAttributes<HTMLButtonElement> => ({
  onPointerDown: (event) => {
    // So that a finger that slips off it is still holding it.
    event.currentTarget.setPointerCapture(event.pointerId);
    press();
  },
  onPointerUp: letGo,
  onPointerCancel: letGo,
  onKeyDown: (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      // A key that's held down says so over and over.
      if (!event.repeat) {
        press();
      }
    }
  },
  onKeyUp: (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      letGo();
    }
  },
  onBlur: letGo,
  onClick: (event) => {
    if (event.detail === 0) {
      click();
    }
  },
  onContextMenu: (event) => {
    event.preventDefault();
  },
});
