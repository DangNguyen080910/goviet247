const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function acceptHandler(error, result) {
  const source = fs.readFileSync(path.join(root, 'apps/driver-mobile/app/dashboard.tsx'), 'utf8');
  const start = source.indexOf('    async (tripId: string) => {', source.indexOf('const handleAcceptTrip'));
  const end = source.indexOf('\n    },\n    [', start) + 6;
  assert.ok(start > 0 && end > start);
  const calls = [];
  const stateSource = fs.readFileSync(path.join(root, 'apps/api/src/shared/availableTripState.js'), 'utf8').replace(/export /g, '');
  const { AvailableTripState, confirmsTripUnavailable } = new Function(stateSource + '; return { AvailableTripState, confirmsTripUnavailable };')();
  const context = { driverSessionGeneration:()=>1,mounted:{current:true},swipeRef:{current:{id:'trip'}},
    Platform:{OS:'android'},Constants:{expoConfig:{}},setJustAccepted:()=>{},requestedTabOffset:{current:null},
    setChecking:()=>{},taken:{current:new Set()},availableTrips: [{ id: 'trip' }], getAcceptLockRemainingSeconds: () => 0,
    availableTripStateRef: { current: new AvailableTripState() }, acceptingTripRef: { current: null },
    presentationRef: { current: { canAccept: id => id === 'trip', remove: () => {} } },
    myTripsVersion: { current: 0 }, focusedTripY: { current: {} }, focusedTripScrolled: { current: false },
    setLastTouchedTripId: () => {}, setFocusedTripId: () => {}, setMyTrips: () => {},
    confirmsTripUnavailable, setAvailableTrips: () => {},
    setAcceptingTripId: id => calls.push(['loading', id]),
    acceptDriverTrip: async () => { if (error) throw error; return result; },
    loadAvailableTrips: async () => calls.push(['available']), loadMyTrips: async () => calls.push(['mine']),
    setActiveTab: tab => calls.push(['tab', tab]), showSuccess: message => calls.push(['success', message]),
    formatMoney: amount => `${amount.toLocaleString('vi-VN')}đ`,
    showTripAcceptError: () => calls.push(['error']), showError: () => calls.push(['error']), tripAcceptFeedback: error=> {
      const source=fs.readFileSync(path.join(root,'apps/api/src/shared/tripAcceptFeedback.js'),'utf8').replace('export function','function');
      return new Function(source+';return tripAcceptFeedback;')()(error);
    }, Error,
  };
  const js = ts.transpileModule(`const handler = ${source.slice(start, end)};`, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  const handler = vm.runInNewContext(js + '\nhandler;', context);
  return { handler, calls };
}
test('blocked acceptance explains the Support action and clears loading', async () => {
  const { handler, calls } = acceptHandler(Object.assign(new Error('unavailable'), { code: 'TRIP_ACCEPT_UNAVAILABLE' }));
  await handler('trip'); assert.deepEqual(calls, [['loading','trip'], ['error'], ['available'], ['mine'], ['loading',null]]);
});
test('ordinary acceptance errors remain visible', async () => {
  const { handler, calls } = acceptHandler(new Error('insufficient wallet'));
  await handler('trip'); assert.deepEqual(calls, [['loading','trip'], ['error'], ['available'], ['mine'], ['loading',null]]);
});
test('successful acceptance refreshes trips and opens my trips', async () => {
  const { handler, calls } = acceptHandler(); await handler('trip');
  assert.deepEqual(calls, [['loading','trip'], ['available'], ['mine'], ['tab','MY_TRIPS'], ['success','Nhận chuyến thành công.'], ['loading',null]]);
});
test('successful acceptance displays only the total wallet fee', async () => {
  const { handler, calls } = acceptHandler(null, {
    wallet: { requiredWalletAmount: 95000, driverVatAmount: 5000, driverPitAmount: 3000 },
  });
  await handler('trip');
  assert.deepEqual(calls.find(([event]) => event === 'success'),
    ['success', 'Nhận chuyến thành công. Phí nhận chuyến: 95.000đ.']);
});
for (const platform of ['android','ios','web']) test(`Rider usage telemetry on ${platform} is independent of push permissions`, async () => {
  const source = fs.readFileSync(path.join(root, 'apps/rider-mobile/services/authApi.ts'), 'utf8');
  const calls = [];
  const exports = {};
  const context = { exports, require: id => ({
    'react-native': { Platform: { OS: platform } }, '../constants/api': { API_BASE_URL: 'https://test.invalid' },
    './storage': { getRiderToken: async () => 'token', setRiderToken: async () => {}, removeRiderToken: async () => {} },
  })[id], fetch: async (url, options) => { calls.push([url, options]); return { ok: true, json: async () => ({ success: true, user: { id: 'rider' } }) }; } };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, context);
  await exports.getMe('token');
  assert.equal(calls.length, platform === 'web' ? 1 : 2);
  if (platform !== 'web') { assert.ok(calls[1][0].endsWith('/devices/rider-app')); assert.equal(JSON.parse(calls[1][1].body).platform, platform); }
});
