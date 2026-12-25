export const cycleDays = { monthly: 365.25 / 12, quarterly: 365.25 / 4,
  semiannually: 365.25 / 2, annually: 365.25, biennially: 365.25 * 2,
  triennially: 365.25 * 3, quinquennially: 365.25 * 5 };
const cycleNames = { monthly: '月', quarterly: '季', semiannually: '半年',
  annually: '年', biennially: '两年', triennially: '三年', quinquennially: '五年' };
const currencies = ['USD', 'GBP', 'EUR', 'JPY', 'KRW', 'HKD', 'TWD', 'CAD', 'SGD', 'AUD', 'CNY'];
const defaultSources = [
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.json',
  'https://latest.currency-api.pages.dev/v1/currencies/cny.json',
];
export const xml = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);

// Keep in step with money() in public/index.html.
const grouped = value => value.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,
  (match, group, at, text) => at < text.indexOf('.') ? ',' : '');
// SVG text cannot shrink to fit, so derive a size from the text length.
const fitSize = (text, width, largest) => Math.min(largest, width / (text.length * 0.6)).toFixed(1);

function dateNumber(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid date');
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) throw new Error('Invalid date');
  return ms / 86400000;
}

export function calculateCard(params, tradeDate) {
  const amount = params.get('amount');
  const rate = params.get('rate');
  const currency = params.get('currency');
  const cycle = params.get('cycle');
  const expiry = params.get('expiry');
  if (!amount?.trim() || !rate?.trim() || !currencies.includes(currency) ||
      !Object.hasOwn(cycleDays, cycle)) throw new Error('Invalid card parameters');
  const money = Number(amount), exchange = Number(rate);
  if (!Number.isFinite(money) || money < 0 || !Number.isFinite(exchange) || exchange < 0) throw new Error('Invalid amount or rate');
  const remainingDays = Math.max(0, dateNumber(expiry ?? '') - dateNumber(tradeDate) + 1);
  const totalValue = money * exchange;
  const remainingValue = totalValue / cycleDays[cycle] * remainingDays;
  if (!Number.isFinite(totalValue) || !Number.isFinite(remainingValue)) throw new Error('Amount too large');
  const part = Math.min(1, remainingDays / cycleDays[cycle]), worth = grouped(remainingValue);
  const renewal = `${grouped(money)} ${currency} / ${cycleNames[cycle]}`;
  return { worth, total: grouped(totalValue), worthSize: fitSize(worth, 330, 72), daysSize: fitSize(String(remainingDays), 140, 56),
    litWidth: (part * 360).toFixed(1), percent: Math.round(part * 100),
    remainingDays, remainingValue: remainingValue.toFixed(2), totalValue: totalValue.toFixed(2),
    expiry, trade: tradeDate, renewal, renewalSize: fitSize(renewal, 148, 15), rate: exchange.toFixed(exchange > 0 && exchange < 0.1 ? 6 : 4) };
}

export function today(timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = type => parts.find(part => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function createRatesService({ fetcher = fetch, sources = defaultSources, now = Date.now,
  cacheMs = 6 * 60 * 60 * 1000, maxAgeMs = 7 * 86400000 } = {}) {
  let cached, refreshAfter = 0, inFlight;
  // Judge age by the provider's own date: a frozen upstream still answers 200.
  const isFresh = date => now() - dateNumber(date) * 86400000 <= maxAgeMs;
  const current = () => cached && isFresh(cached.last_updated_utc.slice(0, 10)) ? cached : { success: false };
  return async function getRates() {
    if (now() < refreshAfter) return current();
    if (inFlight) return inFlight;
    inFlight = (async () => {
      for (const source of sources) {
        try {
          const response = await fetcher(source, { signal: AbortSignal.timeout(5000) });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const data = await response.json();
          if (!isFresh(data.date ?? '')) throw new Error('Stale currency data');
          const rates = {};
          for (const code of currencies) {
            const quoted = data.cny?.[code.toLowerCase()];
            if (typeof quoted !== 'number' || !Number.isFinite(quoted) || quoted <= 0 || !Number.isFinite(1 / quoted)) throw new Error('Invalid currency data');
            rates[code] = code === 'CNY' ? 1 : 1 / quoted;
          }
          cached = { success: true, last_updated_utc: `${data.date}T00:00:00Z`, base_code: 'CNY', rates };
          refreshAfter = now() + cacheMs;
          return cached;
        } catch {
          // Try the second mirror; never label static values as live rates.
        }
      }
      refreshAfter = now() + 60000;
      return current();
    })();
    try { return await inFlight; } finally { inFlight = undefined; }
  };
}

