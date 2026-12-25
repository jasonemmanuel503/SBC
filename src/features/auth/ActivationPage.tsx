import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuCircleCheck, LuHouse, LuPhone } from 'react-icons/lu';
import { normalizeCmPhone, validatePinRule } from '@/lib/format';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';
import { CampusBackdropSlider } from '@/components/ui/CampusBackdropSlider';
import { Button } from '@/components/ui/primitives';
import { Field, TextInput } from '@/components/ui/forms';

export function ActivationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const entry = params.get('entry') || 'teacher';
  const { school } = useAppStore();

  const pinLen: 4 | 6 = entry === 'admin' || entry === 'sponsor' || entry === 'platform' ? 6 : 4;
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [phone, setPhone] = useState('+237 6 70 12 34 56');
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');

  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [waConfigured, setWaConfigured] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const normalized = normalizeCmPhone(phone) || phone;
    if (!normalized.replace(/\D/g, '').length) {
      setError('Enter your registered phone number.');
      return;
    }
    setBusy(true);
    try {
      const result = await authService.startActivation(normalized);
      setPhone(normalized);
      setWaConfigured(result.configured);
      setDemoCode(result.demoCode ?? null);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach messaging server.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (code.trim().length !== 4) {
      setError('Enter the 4-digit code.');
      return;
    }
    setBusy(true);
    try {
      await authService.verifyCode(phone, code.trim());
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.invalidCode'));
    } finally {
      setBusy(false);
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const ruleErr = validatePinRule(pin, pinLen);
    if (ruleErr) {
      setError(ruleErr);
      return;
    }
    if (pin !== confirmPin) {
      setError(t('auth.pinMismatch'));
      return;
    }
    setBusy(true);
    try {
      await authService.setPin(phone, pin);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-white">
      <div className="hidden md:flex relative overflow-hidden flex-col justify-between bg-[var(--hero-bg)] text-white p-10 lg:p-12">
        <CampusBackdropSlider
          portal={entry === 'admin' ? 'admin' : entry === 'parent' ? 'parent' : 'activate'}
          variant="split"
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
            <LuHouse size={20} />
          </div>
          <div>
            <div className="text-[15px] font-extrabold leading-tight">{school.shortName}</div>
            <div className="text-xs text-white/85">{school.subtitle}</div>
          </div>
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="text-[30px] lg:text-[34px] font-extrabold leading-tight [text-wrap:balance]">
            {t('brand.sloganActivate1')}
            <br />
            {t('brand.sloganActivate2')}
          </h2>
          <p className="text-sm lg:text-[15px] text-white/90 mt-3 max-w-sm leading-relaxed">
            {t('brand.sloganActivateSub')}
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center px-6 sm:px-12 py-10">
        <div className="max-w-[420px] w-full mx-auto flex flex-col gap-5">
          <button
            type="button"
            onClick={() => (step === 2 ? setStep(1) : navigate(`/login?entry=${entry}`))}
            className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
          >
            <LuArrowLeft size={14} /> {t('auth.backToSignIn')}
          </button>

          {/* Progress dots */}
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  s === step ? 'w-7 bg-[var(--p)]' : s < step ? 'w-3 bg-[var(--p)]/50' : 'w-3 bg-[var(--line)]'
                }`}
              />
            ))}
          </div>

          {step === 1 && (
            <form onSubmit={handleSendCode} className="flex flex-col gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('auth.activateTitle')}</h1>
                <p className="text-sm text-[var(--mut)] mt-1">{t('auth.activateSub')}</p>
              </div>
              <Field label={t('auth.phone')} error={error || undefined}>
                <TextInput
                  icon={<LuPhone size={16} />}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+237 6 XX XX XX XX"
                />
              </Field>
              <Button type="submit" fullWidth disabled={busy}>
                {busy ? 'Sending…' : t('auth.sendCode')}
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerify} className="flex flex-col gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('auth.enterCode')}</h1>
                <p className="text-sm text-[var(--mut)] mt-1">{t('auth.enterCodeSub')}</p>
              </div>

              {/* Show sandbox preview bubble only when WhatsApp Business credentials are not yet configured */}
              {!waConfigured && demoCode && (
                <div>
                  <div className="rounded-[14px] rounded-tl-[4px] bg-[#dcf8c6] border border-[#c3eab0] px-4 py-3 text-[13px] text-[#1b3a1a] max-w-[300px] leading-snug shadow-xs">
                    <b>{demoCode}</b> is your verification code for {school.abbr}. For your security, do not share this code.
                    <div className="text-[10px] text-[#4c7246] text-right mt-1">Preview</div>
                  </div>
                  <div className="text-[11px] text-[var(--mut)] mt-1.5">
                    WhatsApp API not configured — preview code shown locally.
                  </div>
                </div>
              )}

              <Field label={t('auth.code')} error={error || undefined}>
                <TextInput
                  value={code}
                  inputMode="numeric"
                  maxLength={4}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="0000"
                />
              </Field>
              <Button type="submit" fullWidth disabled={busy}>
                {busy ? 'Verifying…' : t('auth.verifyCode')}
              </Button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleSavePin} className="flex flex-col gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('auth.setPinTitle')}</h1>
                <p className="text-sm text-[var(--mut)] mt-1">
                  {pinLen === 4 ? t('auth.setPinSub4') : t('auth.setPinSub6')}
                </p>
              </div>
              <Field label={t('auth.pin')}>
                <TextInput
                  type="password"
                  inputMode="numeric"
                  maxLength={pinLen}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={pinLen === 4 ? '••••' : '••••••'}
                />
              </Field>
              <Field label={t('auth.confirmPin')} error={error || undefined}>
                <TextInput
                  type="password"
                  inputMode="numeric"
                  maxLength={pinLen}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={pinLen === 4 ? '••••' : '••••••'}
                />
              </Field>
              <Button type="submit" fullWidth disabled={busy}>
                {busy ? 'Saving…' : t('auth.savePin')}
              </Button>
            </form>
          )}

          {step === 4 && (
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <div className="w-14 h-14 rounded-full bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
                <LuCircleCheck size={30} />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('auth.activatedTitle')}</h1>
                <p className="text-sm text-[var(--mut)] mt-1.5">{t('auth.activatedSub')}</p>
              </div>
              <Button fullWidth onClick={() => navigate(`/login?entry=${entry}`)}>
                {t('auth.goSignIn')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
