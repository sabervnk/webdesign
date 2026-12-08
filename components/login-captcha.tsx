'use client';

import {CircleAlert, Clock3, ImageOff, RefreshCw, ShieldCheck} from 'lucide-react';
import {useEffect, useEffectEvent, useId, useState} from 'react';
import {z} from 'zod';
import {NativeImage} from '@/components/native-image';
import {localizedApiMessage, readJson} from '@/lib/client-json';

type Value = {captchaId: string; captchaCode: string};
const challengeSchema = z.object({image: z.string(), id: z.string()});

export function LoginCaptcha({reset, onChange, error, busy}: {
  reset: number; onChange: (value: Value) => void; error?: string; busy: boolean;
}) {
  const hintId = useId();
  const errorId = useId();
  const [challenge, setChallenge] = useState<z.infer<typeof challengeSchema> | null>(null);
  const [code, setCode] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshCount, setRefreshCount] = useState(0);

  async function load(signal?: AbortSignal) {
    setLoading(true);
    setCode('');
    setChallenge(null);
    setLoadError('');
    onChange({captchaId: '', captchaCode: ''});
    try {
      const response = await fetch('/api/auth/captcha', {cache: 'no-store', signal});
      const next = await readJson(response, challengeSchema, 'تصویر امنیتی دریافت نشد. دوباره تلاش کنید.');
      if (signal?.aborted) return;
      setChallenge(next);
      onChange({captchaId: next.id, captchaCode: ''});
    } catch (cause) {
      if (!signal?.aborted) setLoadError(cause instanceof TypeError
        ? 'اتصال برقرار نشد. دوباره تلاش کنید.'
        : localizedApiMessage((cause as Error).message, 'fa'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  const refresh = useEffectEvent(load);
  useEffect(() => {
    const request = new AbortController();
    const timer = setTimeout(() => void refresh(request.signal), 0);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [reset, refreshCount]);

  const problem = loadError || error;
  return <fieldset className="login-captcha" aria-describedby={hintId}>
    <legend className="sr-only">بررسی امنیتی</legend>
    <div className="captcha-heading">
      <span className="captcha-shield"><ShieldCheck size={22} aria-hidden="true"/></span>
      <div><strong aria-hidden="true">بررسی امنیتی</strong><p>۶ رقم داخل تصویر را وارد کنید.</p></div>
    </div>
    <div className="captcha-controls">
      <div className="captcha-picture" aria-busy={loading}>
        {challenge ? <NativeImage src={challenge.image} alt="تصویر کد امنیتی شش‌رقمی" width={220} height={72}
          onError={() => {
            setChallenge(null);
            setCode('');
            setLoadError('تصویر باز نشد. یک تصویر تازه بگیرید.');
            onChange({captchaId: '', captchaCode: ''});
          }}/>
          : <span className="captcha-picture-state" role="status">
            {loading ? <RefreshCw className="captcha-spinner" size={17} aria-hidden="true"/> : <ImageOff size={18} aria-hidden="true"/>}
            {loading ? 'در حال دریافت تصویر…' : 'تصویر در دسترس نیست'}
          </span>}
      </div>
      <button className="btn captcha-refresh" type="button" disabled={loading || busy} onClick={() => {
        setLoading(true);
        setRefreshCount(count => count + 1);
      }}>
        <RefreshCw size={16} aria-hidden="true"/><span>{loadError ? 'تلاش دوباره' : 'تصویر تازه'}</span>
      </button>
    </div>
    <label className="field captcha-answer">کد تصویر
      <input name="captchaAnswer" type="text" inputMode="numeric" dir="ltr" required autoComplete="off"
        maxLength={6} placeholder="••••••" value={code} disabled={!challenge || busy}
        aria-invalid={Boolean(error) || undefined} aria-describedby={problem ? errorId : hintId}
        onChange={event => {
          const value = event.target.value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/\D/g, '').slice(0, 6);
          setCode(value);
          onChange({captchaId: challenge?.id ?? '', captchaCode: value});
        }}/>
    </label>
    <small className="captcha-hint" id={hintId}><Clock3 size={14} aria-hidden="true"/>اعتبار کد ۲ دقیقه و برای یک تلاش است.</small>
    {problem && <p className="auth-field-error" id={errorId} role="alert"><CircleAlert size={16} aria-hidden="true"/>{problem}</p>}
  </fieldset>;
}
