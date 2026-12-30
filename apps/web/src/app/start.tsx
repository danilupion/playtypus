'use client';

import type { NewRoom } from '@playtypus/protocol/http';

import { readCode } from '@playtypus/protocol/codes';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { introduce } from '@/me/store';
import { wakeSounds } from '@/sound/sounds';
import { button, field, hidden } from '@/ui/styles';

const trouble = css({ fontWeight: '800', color: 'ink' });

export const OpenRoom = () => {
  const t = useTranslations();
  const router = useRouter();
  const [isOpening, setOpening] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const open = async (): Promise<void> => {
    wakeSounds();
    setOpening(true);
    setRefused(null);
    const me = await introduce();
    const answer = me.ok ? await callApi<NewRoom>('POST', '/rooms') : me;
    if (answer.ok) {
      router.push(`/r/${answer.body.code}`);
      return;
    }
    setOpening(false);
    setRefused(t(`refusals.${answer.error}`));
  };
  return (
    <div>
      <button
        type="button"
        className={button({ size: 'big' })}
        disabled={isOpening}
        onClick={() => void open()}
      >
        {isOpening ? t('home.opening') : t('home.open')}
      </button>
      <p role="alert" className={trouble}>
        {refused}
      </p>
    </div>
  );
};

export const JoinForm = () => {
  const t = useTranslations('home');
  const router = useRouter();
  const [isBad, setBad] = useState(false);
  const [id, hint] = [useId(), useId()];
  return (
    <form
      className={css({ display: 'grid', gap: '1.5' })}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const typed = new FormData(event.currentTarget).get('code');
        const code = typeof typed === 'string' ? readCode(typed) : null;
        setBad(code === null);
        if (code !== null) {
          wakeSounds();
          router.push(`/r/${code}`);
        }
      }}
    >
      <label htmlFor={id} className={css({ fontWeight: '800' })}>
        {t('code')}
      </label>
      <div className={css({ display: 'flex', gap: '2' })}>
        <input
          id={id}
          name="code"
          aria-describedby={hint}
          aria-invalid={isBad}
          placeholder="K7M 4QX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          className={cx(field, css({ textTransform: 'uppercase', letterSpacing: '0.08em' }))}
        />
        <button type="submit" className={css(button.raw({ look: 'accent' }), { px: '6' })}>
          {t('join')}
        </button>
      </div>
      <p id={hint} role={isBad ? 'alert' : undefined} className={isBad ? trouble : hidden}>
        {isBad ? t('badCode') : t('codeHint')}
      </p>
    </form>
  );
};
