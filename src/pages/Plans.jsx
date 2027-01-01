import { Check, CircleCheck, Clock3 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, Field, LoadError, Notice, Sheet } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { api, post } from '../lib/api.js';
import { useLoad, useReflow, useTitle } from '../lib/hooks.js';
import { MONTHS, monthsText, planDate, planLimits, rupees } from '../lib/plans.js';

function Checkout({ plan, entry, canPay, onClose, onDone }) {
  const { user } = useAccount();
  const { months, price } = entry;
  const [typed, setTyped] = useState('');
  const [bill, setBill] = useState({ base: price, amount: price, coupon: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const now = user.plan?.current ? user.plan : null;
  const body = (coupon) => ({ plan: plan.id, months, coupon });

  const apply = async (event) => {
    event.preventDefault();
    if (!typed.trim()) return;
    setBusy('coupon');
    setErrors({});
    try {
      setBill(await post('/plans/quote', body(typed)));
      setTyped('');
    } catch (error) {
      setErrors({ [error.field === 'coupon' ? 'coupon' : 'general']: error.message });
    }
    setBusy('');
  };
  const dropCoupon = () => {
    setBill({ base: bill.base, amount: bill.base, coupon: '' });
    setErrors({});
  };
  const pay = async () => {
    setBusy('pay');
    setErrors({});
    try {
      const result = await post('/plans/checkout', { ...body(bill.coupon), amount: bill.amount });
      if (result.url) {
        window.location.assign(result.url);
        return; // The button stays busy until the payment page opens.
      }
      onDone();
    } catch (error) {
      if (error.code === 'already_paid') { onDone(); return; }
      if (error.code === 'price_changed') {
        await post('/plans/quote', body(bill.coupon)).then(setBill, () => {});
      } else if (error.field === 'coupon') dropCoupon();
      setErrors({ general: error.message });
      setBusy('');
    }
  };
  // Coming back from Razorpay with the Back button can show this page as it was left.
  useEffect(() => {
    const onShow = (event) => event.persisted && setBusy('');
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const blocked = bill.amount > 0 && !canPay;
  return (
    <Sheet title={`${plan.name}, ${monthsText(months)}`} onClose={onClose}>
      <div className="stack">
        {now && (now.id === plan.id
          ? <p>Your plan runs until {planDate(now.endsAt)}. The new time is added after that.</p>
          : <Notice tone="warn"><p>{plan.name} starts today and replaces your {now.name} plan. The time left on {now.name}, until {planDate(now.endsAt)}, is lost.</p></Notice>)}
        {bill.base > 0 && (bill.coupon ? (
          <div className="row between"><span className="tag safe"><Check size={16} aria-hidden="true" /> {bill.coupon} applied</span><button type="button" className="link-btn" disabled={Boolean(busy)} onClick={dropCoupon}>Remove</button></div>
        ) : (
          <form className="coupon-row" onSubmit={apply} noValidate>
            <Field label="Coupon code (optional)" maxLength={30} autoComplete="off" autoCapitalize="characters" spellCheck="false" value={typed} error={errors.coupon} onChange={(value) => { setTyped(value.toUpperCase()); setErrors({}); }} />
            <Button type="submit" variant="plain" busy={busy === 'coupon'} disabled={!typed.trim() || Boolean(busy)}>Apply</Button>
          </form>
        ))}
        <dl className="bill" aria-live="polite">
          {bill.amount !== bill.base && <div><dt>Price</dt><dd>{rupees(bill.base)}</dd></div>}
          {bill.amount !== bill.base && <div><dt>Coupon discount</dt><dd>− {rupees(Math.round((bill.base - bill.amount) * 100) / 100)}</dd></div>}
          <div className="total"><dt>Total</dt><dd>{bill.amount ? rupees(bill.amount) : 'Free'}</dd></div>
        </dl>
        {blocked && <Notice><p>Online payment is not available right now. Please try again later.</p></Notice>}
        {errors.general && <p className="error-text" role="alert">{errors.general}</p>}
        <Button block busy={busy === 'pay'} disabled={Boolean(busy) || blocked || Boolean(typed.trim())} onClick={pay}>{bill.amount ? `Pay ${rupees(bill.amount)}` : 'Get this plan'}</Button>
        <p className="muted small">{typed.trim() ? 'Apply the coupon or clear the box to continue.' : bill.amount ? 'You pay on Razorpay’s secure page, by UPI, card or net banking. It does not renew by itself.' : 'It does not renew by itself.'}</p>
      </div>
    </Sheet>
  );
}

/** What happened to the payment the user has just come back from. */
function useReturn(onPaid) {
  const { setUser } = useAccount();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState(() => (params.get('payment') === 'done' ? 'checking' : ''));
  const started = useRef(false);
  const check = useCallback(async () => {
    setResult('checking');
    // Banks can take a few seconds to confirm.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (attempt) await new Promise((resolve) => { setTimeout(resolve, 2500); });
      try {
        const { status, user } = await post('/plans/confirm');
        if (status === 'paid') {
          setUser(user);
          setResult('paid');
          onPaid();
          return;
        }
        if (status !== 'pending') {
          setResult('unpaid');
          return;
        }
      } catch { /* Tried again. */ }
    }
    setResult('pending');
  }, [onPaid, setUser]);
  useEffect(() => {
    if (params.get('payment') !== 'done' || started.current) return;
    started.current = true;
    setParams({}, { replace: true }); // Razorpay adds the payment's details to the address.
    check();
  }, [params, setParams, check]);
  return [result, check];
}

export default function Plans() {
  useTitle('Plans');
  const { user } = useAccount();
  const { data, error, reload } = useLoad(() => api('/plans'));
  const [result, check] = useReturn(reload);
  const [wanted, setWanted] = useState(null);
  const [chosen, setChosen] = useState(null);
  const offered = MONTHS.filter((months) => data?.plans.some(({ prices }) => prices.some((entry) => entry.months === months)));
  const months = offered.includes(wanted) ? wanted : offered[0];
  const list = useReflow(String(months));
  const plans = (data?.plans ?? []).map((plan) => ({ plan, entry: plan.prices.find((entry) => entry.months === months) })).filter(({ entry }) => entry);
  const mine = user.plan;

  return (
    <main className="page">
      <h1 className="sr-only">Plans</h1>
      <div aria-live="polite">
        {result && (
          <div className="plan-now">
            {result === 'checking' && <Notice icon={Clock3}><p>Checking your payment…</p></Notice>}
            {result === 'paid' && <Notice icon={CircleCheck}><p><strong>Thank you. {mine?.name ?? 'Your plan'} is active{mine ? ` until ${planDate(mine.endsAt)}` : ''}.</strong></p></Notice>}
            {result === 'unpaid' && <Notice tone="warn"><p>The payment was not completed, so your plan has not changed.</p></Notice>}
            {result === 'pending' && <Notice tone="warn"><p>Your payment is not confirmed yet. If money was taken, your plan starts by itself in a few minutes. Please do not pay again. <button type="button" className="link-btn" onClick={check}>Check again</button></p></Notice>}
          </div>
        )}
      </div>
      {mine && result !== 'paid' && <p className="plan-now">{mine.current ? <>You are on <strong>{mine.name}</strong> until {planDate(mine.endsAt)}.</> : <>Your <strong>{mine.name}</strong> plan ended on {planDate(mine.endsAt)}.</>}</p>}
      {error && !data ? <LoadError error={error} onRetry={reload} /> : !data ? <div className="skeleton" style={{ height: 380 }} aria-busy="true" /> : !data.plans.length ? (
        <div className="empty panel"><h2>No plans right now</h2><p>There is nothing to buy at the moment.</p></div>
      ) : (
        <>
          {offered.length > 1 && (
            <fieldset className="chips plan-length">
              <legend>How long?</legend>
              {offered.map((option) => <button key={option} type="button" className="chip" aria-pressed={option === months} onClick={() => setWanted(option)}>{monthsText(option)}</button>)}
            </fieldset>
          )}
          <ul className="plans" ref={list}>
            {plans.map(({ plan, entry }) => {
              const current = mine?.current && mine.id === plan.id;
              return (
                <li key={plan.id} data-flip={plan.id} className={`panel plan-card ${current ? 'mine' : ''}`}>
                  <div>
                    {(current || plan.badge) && <div className="plan-tags">{current && <span className="tag safe">Your plan</span>}{plan.badge && <span className="tag watch">{plan.badge}</span>}</div>}
                    <h2>{plan.name}</h2>
                    {plan.description && <p className="muted">{plan.description}</p>}
                  </div>
                  <p className="plan-price">
                    {entry.oldPrice !== null && <><span className="sr-only">Old price </span><s className="muted">{rupees(entry.oldPrice)}</s></>}
                    <strong>{entry.price ? rupees(entry.price) : 'Free'}</strong>
                    <span className="muted small">for {monthsText(months)}{months > 1 && entry.price > 0 && `, ${rupees(Math.round(entry.price / months))} a month`}</span>
                  </p>
                  <ul className="plan-features">{[...planLimits(plan), ...plan.features].map((feature, i) => <li key={i}><Check size={18} aria-hidden="true" /><span>{feature}</span></li>)}</ul>
                  <Button disabled={current && !entry.price} onClick={() => setChosen({ plan, entry })} aria-label={`${current ? 'Extend' : 'Choose'} ${plan.name}`}>{current ? 'Extend' : 'Choose'}</Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {data?.payments.length > 0 && (
        <section className="plan-history" aria-labelledby="history">
          <h2 id="history">Your payments</h2>
          <ul className="payments">
            {data.payments.map((payment) => (
              <li key={payment.id}>
                <span>{payment.planName}, {monthsText(payment.months)}<span className="muted small">{[planDate(payment.at), payment.couponCode && `Coupon ${payment.couponCode}`, payment.razorpayPaymentId].filter(Boolean).join(' · ')}</span></span>
                <strong>{payment.amount ? rupees(payment.amount) : 'Free'}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      {chosen && <Checkout {...chosen} canPay={data.canPay} onClose={() => setChosen(null)} onDone={() => { setChosen(null); check(); }} />}
    </main>
  );
}
