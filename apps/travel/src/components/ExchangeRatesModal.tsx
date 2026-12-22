import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Loading, Modal } from '@chpli2/ui';
import type { TripDto, TripExchangeRateDto, TripExchangeRatesDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';

interface ExchangeRatesModalProps {
  trip: TripDto;
  onClose: () => void;
}

/** Per-trip manual exchange rates; online rates are shown when available. */
export default function ExchangeRatesModal({ trip, onClose }: ExchangeRatesModalProps) {
  const { t } = useTranslation();
  const [data, setData] = useState<TripExchangeRatesDto | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [newCurrency, setNewCurrency] = useState('');
  const [newRate, setNewRate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const result = await api.listExchangeRates(trip.id);
      setData(result);
      setValues(
        Object.fromEntries(
          result.rates.map((item) => [item.currency, item.rate !== null ? String(item.rate) : '']),
        ),
      );
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // The modal is mounted for one trip at a time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.id]);

  const saveRate = async (currencyValue: string, rateValue: string) => {
    const currency = currencyValue.trim().toUpperCase();
    const rate = Number(rateValue);
    if (!/^[A-Z]{3}$/.test(currency)) {
      setError(t('travel.rates.invalidCurrency'));
      return;
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      setError(t('travel.rates.invalidRate'));
      return;
    }
    setSaving(currency);
    setError(null);
    try {
      await api.setExchangeRate(trip.id, currency, rate);
      setNewCurrency('');
      setNewRate('');
      await load();
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setSaving(null);
    }
  };

  const clearRate = async (currency: string) => {
    setSaving(currency);
    setError(null);
    try {
      await api.clearExchangeRate(trip.id, currency);
      await load();
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setSaving(null);
    }
  };

  const sourceLabel = (item: TripExchangeRateDto) =>
    item.source ? t(`travel.rates.source.${item.source}`) : t('travel.rates.missing');

  return (
    <Modal
      open
      onClose={onClose}
      title={t('travel.rates.title')}
      closeLabel={t('travel.close')}
      width={620}
      footer={<Button onClick={onClose}>{t('travel.close')}</Button>}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {loading && <Loading label={t('common.loading')} />}
      {!loading && data && (
        <>
          {data.baseCurrency ? (
            <p className="travel-rates__base">
              {t('travel.rates.base')}: <strong>{data.baseCurrency}</strong>
            </p>
          ) : (
            <Alert tone="warning">{t('travel.rates.noBase')}</Alert>
          )}
          {data.baseCurrency && data.rates.length === 0 && (
            <p className="travel-empty travel-empty--compact">{t('travel.rates.noRates')}</p>
          )}
          {data.baseCurrency && data.rates.length > 0 && (
            <div className="travel-rates__list">
              {data.rates.map((item) => (
                <div className="travel-rates__row" key={item.currency}>
                  <div className="travel-rates__row-head">
                    <strong>
                      {t('travel.rates.rateLabel', {
                        currency: item.currency,
                        base: data.baseCurrency,
                      })}
                    </strong>
                    <span>{sourceLabel(item)}</span>
                  </div>
                  <div className="travel-rates__row-actions">
                    <Input
                      type="number"
                      min={0}
                      step="0.00000001"
                      value={values[item.currency] ?? ''}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [item.currency]: event.target.value,
                        }))
                      }
                      aria-label={t('travel.rates.rateInput', { currency: item.currency })}
                    />
                    <Button
                      size="sm"
                      disabled={saving === item.currency}
                      onClick={() => void saveRate(item.currency, values[item.currency] ?? '')}
                    >
                      {t('travel.rates.save')}
                    </Button>
                    {item.source === 'MANUAL' && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={saving === item.currency}
                        onClick={() => void clearRate(item.currency)}
                      >
                        {t('travel.rates.clear')}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {data.baseCurrency && (
            <div className="travel-rates__add">
              <h3>{t('travel.rates.add')}</h3>
              <div className="travel-rates__add-grid">
                <Field label={t('travel.rates.currency')}>
                  <Input
                    value={newCurrency}
                    maxLength={3}
                    onChange={(event) => setNewCurrency(event.target.value.toUpperCase())}
                    placeholder="USD"
                  />
                </Field>
                <Field label={t('travel.rates.newRate')}>
                  <Input
                    type="number"
                    min={0}
                    step="0.00000001"
                    value={newRate}
                    onChange={(event) => setNewRate(event.target.value)}
                  />
                </Field>
                <Button
                  disabled={saving !== null || !newCurrency || !newRate}
                  onClick={() => void saveRate(newCurrency, newRate)}
                >
                  {t('travel.rates.addButton')}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
