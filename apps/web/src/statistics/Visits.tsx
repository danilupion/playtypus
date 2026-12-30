'use client';

import { useEffect } from 'react';

let isCounting = false;

/** Counts visits, wherever the app goes from page to page. What it sees goes to this origin (`relay.ts`). */
export const Visits = () => {
  useEffect(() => {
    if (isCounting) {
      return;
    }
    isCounting = true;
    void import('@plausible-analytics/tracker').then(({ init }) => {
      init({
        domain: location.hostname,
        endpoint: '/_relay/views',
        // It leaves out this machine, and browsers driven by a program. Here, whoever gave it a Plausible is trying it.
        captureOnLocalhost: location.hostname === 'localhost',
      });
    });
  }, []);
  return null;
};
