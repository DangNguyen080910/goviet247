import ts from "typescript";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AvailableTripPresentation } from '../src/shared/availableTripPresentation.js';
import { AvailableTripState, confirmsTripUnavailable } from '../src/shared/availableTripState.js';

const trip = { id: 'trip-1', status: 'PENDING' };
const event = { tripId: trip.id, toStatus: 'ACCEPTED', driverId: 'other-driver' };

test('acceptance blocks further taps immediately, before any HTTP response', () => {
  const state = new AvailableTripState();
  assert.equal(state.handleEvent(event), trip.id);
  assert.equal(state.canAccept(trip.id), false);
  assert.equal(state.canAccept('unrelated'), true);
});

test('an in-flight list cannot restore an accepted or cancelled trip', () => {
  for (const status of ['ACCEPTED', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) {
    const state = new AvailableTripState();
    const request = state.beginRequest();
    state.handleEvent({ tripId: trip.id, toStatus: status });
    assert.equal(state.applySnapshot(request, [trip]), null);
    assert.deepEqual(state.applySnapshot(state.beginRequest(), []), []);
    assert.equal(state.canAccept(trip.id), false);
  }
});

test('a slower older refresh cannot overwrite a newer response', () => {
  const state = new AvailableTripState();
  const older = state.beginRequest();
  const newer = state.beginRequest();
  assert.deepEqual(state.applySnapshot(newer, []), []);
  assert.equal(state.applySnapshot(older, [trip]), null);
});

test('returned trips reopen only after a fresh authoritative response', () => {
  const state = new AvailableTripState();
  state.handleEvent(event);
  const beforeReturn = state.beginRequest();
  assert.equal(state.handleEvent({ tripId: trip.id, toStatus: 'PENDING', driverId: null }), null);
  assert.equal(state.canAccept(trip.id), false);
  assert.equal(state.applySnapshot(beforeReturn, []), null);
  assert.deepEqual(state.applySnapshot(state.beginRequest(), [trip]), [trip]);
  assert.equal(state.canAccept(trip.id), true);
});

test('fresh response on reconnect recovers a missed trip-return event', () => {
  const state = new AvailableTripState();
  state.handleEvent(event);
  assert.deepEqual(state.applySnapshot(state.beginRequest(), [trip]), [trip]);
  assert.equal(state.canAccept(trip.id), true);
});

test('new trips and note-only events do not remove valid cards', () => {
  const state = new AvailableTripState();
  for (const payload of [undefined, {}, { id: trip.id, status: 'PENDING' }, { tripId: trip.id, reason: 'dispatcher_note_updated' }]) {
    assert.equal(state.handleEvent(payload), null);
    assert.equal(state.canAccept(trip.id), true);
  }
  assert.equal(state.handleEvent({ id: trip.id, status: 'CANCELLED' }), trip.id);
});

test('confirmed accept results invalidate old refreshes; uncertain failures do not hide trips', () => {
  const state = new AvailableTripState();
  const request = state.beginRequest();
  state.markUnavailable(trip.id);
  assert.equal(state.applySnapshot(request, [trip]), null);
  for (const code of ['TRIP_ALREADY_ACCEPTED', 'TRIP_ALREADY_YOURS', 'TRIP_CANCELLED', 'TRIP_NOT_FOUND', 'TRIP_NOT_AVAILABLE']) {
    assert.equal(confirmsTripUnavailable({ code }), true);
  }
  for (const code of ['NETWORK_UNCONFIRMED', 'INSUFFICIENT_BALANCE', 'ACTIVE_TRIP_LIMIT', 'AUTH_REQUIRED', 'TRIP_NOT_OPEN', 'TRIP_CHANGED']) {
    assert.equal(confirmsTripUnavailable({ code }), false);
  }
});

// Exercise the actual dashboard callbacks with a deliberately stalled network.
const dashboard = readFileSync(new URL('../../driver-mobile/app/dashboard.tsx', import.meta.url), 'utf8');
const availableLoader = dashboard.slice(dashboard.indexOf('  const loadAvailableTrips ='), dashboard.indexOf('  const loadMyTrips ='));
const changedHandler = dashboard.slice(dashboard.indexOf('        socket.on("trip:changed"'), dashboard.indexOf('        socket.on("admin:dashboard_changed"'));

test('dashboard disables the card before reload finishes, keeps positions, and rejects a late pre-event response', async () => {
  let cards = [trip, { id: 'unrelated', status: 'PENDING' }];
  const stateRef = { current: new AvailableTripState() };
  let finishOldRequest;
  const oldResponse = new Promise(resolve => { finishOldRequest = resolve; });
  const { presentation, advance } = fakePresentation(next => { cards = next; });
  presentation.publish(cards);
  const presentationRef = { current: presentation };
  const loader = new Function('availableFetchRef', 'useCallback', 'availableTripStateRef', 'getAvailableTrips', 'presentationRef', 'setAvailableError', 'setLoadingAvailable', 'setCurrentTimeMs', 'driverServerClock', `const recoveringConnection={current:false},taken={current:new Set()},sortTripList=items=>items; ${availableLoader}; return loadAvailableTrips;`)({current:{promise:null,pending:false}}, fn => fn, stateRef, () => oldResponse, presentationRef, () => {}, () => {}, () => {}, {now:()=>0});
  let listener;
  let finishRefresh;
  const refresh = new Promise(resolve => { finishRefresh = resolve; });
  new Function('socket', 'availableTripStateRef', 'presentationRef', 'reloadTripsFromRealtime', 'appStateRef', 'playTripChangedNotify', 'const taken={current:new Set()};'+changedHandler)(
    { on: (_, fn) => { listener = fn; } }, stateRef, presentationRef, () => refresh, { current: 'active' }, () => {},
  );
  const oldLoad = loader();
  const handlingEvent = listener(event);
  assert.deepEqual(cards.map(card => card.id), [trip.id, 'unrelated']);
  assert.equal(presentation.canAccept('unrelated'), false);
  assert.equal(stateRef.current.canAccept(trip.id), false);
  finishOldRequest([trip]);
  await oldLoad;
  assert.deepEqual(cards.map(card => card.id), [trip.id, 'unrelated']);
  advance(1200);
  assert.deepEqual(cards.map(card => card.id), ['unrelated']);
  assert.equal(presentation.canAccept('unrelated'), false);
  advance(600);
  assert.equal(presentation.canAccept('unrelated'), true);
  finishRefresh();
  await handlingEvent;
});

const acceptHandlerSource = dashboard.slice(dashboard.indexOf('  const handleAcceptTrip ='), dashboard.indexOf('  const handleConfirmStatusChange ='))
  .replace('async (tripId: string)', 'async (tripId)')
  .replace('catch (error: any)', 'catch (error)');
function acceptanceFixture(accept) {
  let cards = [trip];
  let calls = 0;
  const state = new AvailableTripState();
  const { presentation, advance } = fakePresentation(next => { cards = next; });
  presentation.publish(cards);
  const handler = new Function('deps', `const mounted={current:true},driverSessionGeneration=()=>1,requestedTabOffset={current:null},setChecking=()=>{},setJustAccepted=()=>{},taken={current:new Set()},swipeRef={current:null},Constants={},Platform={},recoverAcceptedTrip=async()=>undefined;
  const {useCallback, availableTrips, availableTripStateRef, acceptingTripRef, getAcceptLockRemainingSeconds, setAcceptingTripId, acceptDriverTrip, presentationRef, loadAvailableTrips, loadMyTrips, setActiveTab, showSuccess, confirmsTripUnavailable, tripAcceptFeedback, showTripAcceptError,setLastTouchedTripId,focusedTripY,focusedTripScrolled,setFocusedTripId,myTripsVersion,setMyTrips} = deps; ${ts.transpileModule(acceptHandlerSource,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText}; return id=>{swipeRef.current={id,updatedAt:availableTrips[0].updatedAt};return handleAcceptTrip(id);};`)({
    useCallback: fn => fn, availableTrips: cards, availableTripStateRef: { current: state }, acceptingTripRef: { current: null },
    getAcceptLockRemainingSeconds: () => 0, setAcceptingTripId: () => {},
    setLastTouchedTripId:()=>{},focusedTripY:{current:{}},focusedTripScrolled:{current:false},setFocusedTripId:()=>{},myTripsVersion:{current:0},setMyTrips:()=>{},
    acceptDriverTrip: async () => { ++calls; return accept(); },
    presentationRef: { current: presentation },
    loadAvailableTrips: async () => {}, loadMyTrips: async () => {}, setActiveTab: () => {}, showSuccess: () => {},
    confirmsTripUnavailable, tripAcceptFeedback: () => 'failure', showTripAcceptError: () => {},
  });
  return { handler, state, advance, cards: () => cards, calls: () => calls };
}

test('rapid repeated taps send only one acceptance request', async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const f = acceptanceFixture(() => pending);
  const first = f.handler(trip.id);
  await f.handler(trip.id);
  assert.equal(f.calls(), 1);
  finish();
  await first;
  assert.deepEqual(f.cards(), [trip]);
  f.advance(1200);
  assert.deepEqual(f.cards(), []);
  f.advance(600);
  await f.handler(trip.id); // Even the pre-render handler must reject this tap.
  assert.equal(f.calls(), 1);
});

test('another driver acceptance removes the card and stops repeated requests after an error', async () => {
  const f = acceptanceFixture(() => { throw { code: 'TRIP_ALREADY_ACCEPTED' }; });
  await f.handler(trip.id);
  assert.deepEqual(f.cards(), [trip]);
  f.advance(1200);
  assert.deepEqual(f.cards(), []);
  f.advance(600);
  await f.handler(trip.id);
  assert.equal(f.calls(), 1);
});

test('an uncertain network error keeps the trip and releases the tap lock', async () => {
  const f = acceptanceFixture(() => { throw { code: 'NETWORK_UNCONFIRMED' }; });
  await f.handler(trip.id);
  assert.deepEqual(f.cards(), [trip]);
  assert.equal(f.state.canAccept(trip.id), true);
  await f.handler(trip.id);
  assert.equal(f.calls(), 2);
});


function fakePresentation(onChange) {
  let now = 0, id = 0;
  const scheduled = new Map();
  const presentation = new AvailableTripPresentation(onChange, (fn, delay) => {
    scheduled.set(++id, { fn, at: now + delay });
    return id;
  }, timer => scheduled.delete(timer));
  function advance(ms) {
    const end = now + ms;
    for (;;) {
      const due = [...scheduled.entries()].filter(([, item]) => item.at <= end).sort((a,b) => a[1].at - b[1].at)[0];
      if (!due) break;
      scheduled.delete(due[0]);
      now = due[1].at;
      due[1].fn();
    }
    now = end;
  }
  return { presentation, advance };
}

test('new trips, simultaneous removals and reorders are coalesced without exposing a tappable moving card', () => {
  let visible;
  const { presentation, advance } = fakePresentation(items => { visible = items; });
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
  presentation.publish([a,b]);
  assert.equal(presentation.canAccept('a'), true);
  presentation.remove('a');
  presentation.publish([c,b]);
  advance(1199);
  assert.deepEqual(visible, [a,b]);
  assert.equal(presentation.canAccept('b'), false);
  advance(1);
  assert.deepEqual(visible, [c,b]);
  assert.equal(presentation.canAccept('c'), false);
  presentation.remove('c');
  advance(600);
  assert.equal(presentation.canAccept('b'), false);
  advance(1800);
  assert.deepEqual(visible, [b]);
  assert.equal(presentation.canAccept('b'), true);
});
