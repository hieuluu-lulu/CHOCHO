import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_CONFIG } from '../../src/data/cameraConfig';
import { GIFT_CONFIG } from '../../src/data/feast';
import {
  CHEAPEST_GIFT,
  DELIVERY_CONFIG,
  EXCHANGE_CONFIG,
  FISH_TRADE_CONFIG,
  GIFT_PRICES,
  PLANTING_WAGE,
  TEA_PICKING_CONFIG,
} from '../../src/data/work';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { Spot } from '../../src/game/navigation/Spot';
import { Delivery } from '../../src/game/pastimes/Delivery';
import { FishTrade } from '../../src/game/pastimes/FishTrade';
import { RicePlanting } from '../../src/game/pastimes/RicePlanting';
import { TeaPicking } from '../../src/game/pastimes/TeaPicking';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { PastimeSystem } from '../../src/game/systems/PastimeSystem';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { Purse } from '../../src/game/systems/Purse';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { COUNTRY_DOGS } from '../../src/game/world/countryside/countryDogs';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { TeaRows } from '../../src/game/world/countryside/teaRows';
import { GIFT_SPOTS } from '../../src/game/world/neighborhood/giftStalls';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import {
  DELIVERY_PLACES,
  FISH_BUYERS,
  PRODUCE_BUYERS,
  TEA_PLACES,
  WAGES_SPOT,
} from '../../src/game/world/neighborhood/workPlaces';
import { Dealers } from '../../src/scenes/Dealers';
import { TradeView } from '../../src/scenes/TradeView';
import { createRandom } from '../../src/utils/createRandom';
import { viPastimes } from '../../src/ui/strings/viPastimes';
import { enPastimes } from '../../src/ui/strings/enPastimes';
import { createNeighborhoodNav, HOP, roam } from './neighborhoodMap';
import { Child, DT, finish, STILL, trading, type TradingOptions } from './trading';

describe('selling fish', () => {
  it('hands over the creel, also from the saddle, and is paid by the fish', () => {
    const purse = new Purse();
    const { exchange, events, emit } = trading();
    const trade = new FishTrade([{ x: 0, z: 0 }], purse, exchange, emit);
    const child = new Child();
    expect(trade.distanceFrom(child.position)).toBe(Infinity);
    purse.keep('loc');
    purse.keep('ro');
    const { worth } = purse;
    expect([trade.distanceFrom(child.position), trade.amount]).toEqual([0, worth]);
    child.goTo({ x: FISH_TRADE_CONFIG.reach + 0.1, z: 0 });
    expect(trade.distanceFrom(child.position)).toBe(Infinity);
    child.goTo({ x: 1, z: 0 });
    trade.interact(child);
    expect([trade.active, trade.action, trade.line, purse.money]).toEqual([true, null, 'weigh', 0]);
    // It is weighed before it is paid for.
    expect(finish(trade, child)).toBeGreaterThan(EXCHANGE_CONFIG.weigh + 1);
    expect([purse.money, purse.fish, trade.attended, trade.line]).toEqual([worth, 0, true, 'sold']);
    expect(events).toEqual(['take', 'coins', 'done']);
    // There is nothing to be had for an empty creel.
    trade.interact(child);
    expect([trade.active, purse.money]).toEqual([false, worth]);
    trade.update(FISH_TRADE_CONFIG.thanks + 0.1, child, STILL);
    expect(trade.attended).toBe(false);
  });
});

/** A field with one long hedge along Z, at x = 10, and the scales at the origin. */
function onTheHill(isLaden = () => false, purse = new Purse()) {
  const { exchange, events, emit } = trading();
  const hedgeAt = (x: number, z: number): number | null =>
    Math.abs(x - 10) < 0.6 && Math.abs(z) < 40 ? 0.6 : null;
  const places = { stand: { x: 0, z: 0 }, hedges: { x: 9, z: 0 }, hedgeAt };
  const tea = new TeaPicking(places, purse, isLaden, exchange, emit);
  const system = new PastimeSystem([tea]);
  const child = new Child();
  const wait = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) system.update(DT, child, STILL);
    system.look(child.position, false);
  };
  const press = (): void => {
    system.interact(child);
    system.look(child.position, false);
  };
  /** At the stand: a basket is handed out, or in. */
  const deal = (): void => {
    press();
    finish(tea, child);
    wait(DT);
  };
  return { purse, events, tea, system, child, wait, press, deal };
}

/** The purse of somebody who has closed the game, and comes back to it. */
function nextDay(purse: Purse): Purse {
  const again = new Purse();
  again.restore(purse.save());
  return again;
}

describe('picking tea', () => {
  it('fills a basket along the hedges, never twice at one place, and is weighed', () => {
    const { purse, events, tea, system, child, wait, press, deal } = onTheHill();
    wait(DT);
    expect(system.action).toBe('shoulder');
    deal();
    expect([tea.load, system.action, system.view?.line]).toEqual([0, 'unshoulder', 'start']);
    child.goTo({ x: 9.1, z: -20 });
    child.facing = -Math.PI / 2;
    wait(DT);
    expect([system.action, tea.spot.y]).toEqual(['pluck', 0.6]);
    let steps = 0;
    while (!tea.full && steps < 80) {
      steps += 1;
      if (system.action === 'pluck') press();
      wait(TEA_PICKING_CONFIG.rest + DT);
      // Whoever has picked everything within reach has to move along.
      if (system.action === null && system.view?.line !== 'full') {
        expect(system.view?.line).toBe('bare');
        child.position.z += 1;
        wait(DT);
      }
    }
    expect([tea.full, tea.load, system.view?.line]).toEqual([true, 1, 'full']);
    expect(child.position.z).toBeGreaterThan(-20);
    expect(events.filter((event) => event === 'pluck')).toHaveLength(TEA_PICKING_CONFIG.handfuls);
    // No more goes in.
    expect(system.action).toBeNull();
    child.goTo({ x: 0.5, z: 0 });
    wait(DT);
    const pay = TEA_PICKING_CONFIG.handfuls * TEA_PICKING_CONFIG.pay;
    expect([system.action, system.amount]).toEqual(['weigh', pay]);
    press();
    expect([system.view?.line, purse.money]).toEqual(['weigh', 0]);
    finish(tea, child);
    wait(DT);
    expect([purse.money, tea.load, events.at(-1), system.view?.line]).toEqual([
      pay,
      null,
      'done',
      'paid',
    ]);
  });

  it('pays for a handful as well, though that teaches nobody the job', () => {
    const { purse, events, child, wait, press, deal } = onTheHill();
    wait(DT);
    deal();
    child.goTo({ x: 9.1, z: 0 });
    child.facing = -Math.PI / 2;
    wait(DT);
    press();
    // Both hands are busy: hammering the key does not pick any faster.
    press();
    press();
    expect(events.filter((event) => event === 'pluck')).toHaveLength(1);
    // Whoever wanders off has handed the basket in on their way.
    child.goTo({ x: 0, z: TEA_PICKING_CONFIG.leave + 1 });
    wait(DT);
    expect([purse.money, events.includes('done')]).toEqual([TEA_PICKING_CONFIG.pay, false]);
  });

  it('is not for whoever sits in the saddle, or has a parcel on their back', () => {
    const { tea, child } = onTheHill();
    expect(tea.distanceFrom(child.position, true)).toBe(Infinity);
    expect(onTheHill(() => true).tea.distanceFrom(child.position, false)).toBe(Infinity);
  });

  it('leaves the basket on their back overnight, with what is in it', () => {
    const { purse, wait, press, deal, child, tea } = onTheHill();
    wait(DT);
    deal();
    expect(onTheHill(undefined, nextDay(purse)).tea.load).toBe(0);
    child.goTo({ x: 9.1, z: 0 });
    child.facing = -Math.PI / 2;
    wait(DT);
    press();
    // The basket is out of their hands, and nobody has paid yet: that counts for nothing.
    child.goTo({ x: 0, z: 0 });
    wait(DT);
    press();
    for (let step = 0; step < 600 && tea.load !== null; step += 1) wait(DT);
    expect([tea.load, purse.money]).toEqual([null, 0]);
    const next = onTheHill(undefined, nextDay(purse));
    expect(next.tea.count).toBe(1);
    next.wait(DT);
    next.deal();
    expect([next.purse.money, next.tea.load]).toEqual([TEA_PICKING_CONFIG.pay, null]);
    expect(onTheHill(undefined, nextDay(next.purse)).tea.load).toBeNull();
    // An empty one that is handed back is gone, too.
    next.deal();
    next.deal();
    expect(onTheHill(undefined, nextDay(next.purse)).tea.load).toBeNull();
  });
});

const NEAR = { id: 'near', x: 50, z: 0 };
const FAR = { id: 'far', x: 0, z: -150 };

function atTheDepot(isLaden = () => false, purse = new Purse(), isOut?: TradingOptions['isOut']) {
  const { exchange, events, emit } = trading(isOut ? { isOut } : {});
  const places = { depot: { x: 0, z: 0 }, customers: [NEAR, FAR] };
  const job = new Delivery(places, createRandom(3), purse, isLaden, exchange, emit);
  const child = new Child();
  const look = (): number => job.distanceFrom(child.position);
  const deal = (): void => {
    job.interact(child);
    finish(job, child);
    look();
  };
  const collect = () => {
    child.goTo(places.depot);
    look();
    deal();
    const { customer } = job;
    if (!customer) throw new Error('Nobody waits for it');
    return customer;
  };
  const arrive = (): void => {
    child.goTo(job.customer ?? places.depot);
    look();
  };
  /** So many seconds go by on the way. */
  const ride = (seconds: number): void => {
    job.update(seconds, child, STILL);
  };
  return { purse, events, job, child, look, collect, arrive, deal, ride };
}

describe('delivering parcels', () => {
  it('pays by the way, with something on top for whoever is there in time', () => {
    const { purse, events, job, child, look, collect, arrive, deal, ride } = atTheDepot();
    expect([look(), job.action, job.attended]).toEqual([0, 'collect', false]);
    const first = collect();
    expect([job.line, job.target, job.attended]).toEqual([first.id, first.id, true]);
    child.goTo({ x: 20, z: 20 });
    expect(look()).toBe(Infinity);
    ride(2);
    const left = job.count ?? 0;
    expect(left).toBeGreaterThan(5);
    arrive();
    expect(job.action).toBe('deliver');
    const amount = job.amount ?? 0;
    deal();
    expect([purse.money, job.customer, job.line]).toEqual([amount, null, 'tipped']);
    expect(events).toEqual(['take', 'take', 'coins', 'done']);
    // The next one goes to somebody else, and the longer way brings in more.
    const second = collect();
    expect(second.id).not.toBe(first.id);
    arrive();
    const [near, far] = first === NEAR ? [amount, job.amount ?? 0] : [job.amount ?? 0, amount];
    expect(far).toBeGreaterThan(near);
    for (const pay of [near, far]) expect(pay % DELIVERY_CONFIG.pay.step).toBe(0);
  });

  it('keeps a parcel for somebody who is out until they are back', () => {
    const out = new Set<string>([NEAR.id, FAR.id]);
    const isOut: TradingOptions['isOut'] = ({ x }) => out.has(x === NEAR.x ? NEAR.id : FAR.id);
    const { job, collect, arrive, deal } = atTheDepot(undefined, undefined, isOut);
    out.delete(FAR.id);
    // There is one for whoever is at home.
    expect(collect()).toBe(FAR);
    out.add(FAR.id);
    arrive();
    expect([job.action, job.amount]).toEqual(['giveBack', null]);
    out.clear();
    arrive();
    expect(job.action).toBe('deliver');
    deal();
    expect(job.customer).toBeNull();
  });

  it('pays without the tip when it is late, or when a dog has been at the box', () => {
    const { purse, job, collect, arrive, deal, ride } = atTheDepot();
    collect();
    arrive();
    const prompt = job.amount ?? 0;
    job.dent();
    expect([job.dented, job.line, job.count]).toEqual([true, 'dented', null]);
    const plain = job.amount ?? 0;
    expect(plain).toBeLessThan(prompt);
    deal();
    expect([purse.money, job.line]).toEqual([plain, 'paid']);
    // Another day, another box: it is whole again. This time it takes ages.
    const { id } = collect();
    expect(job.dented).toBe(false);
    ride(500);
    expect([job.line, job.count, job.customer?.id]).toEqual(['late', null, id]);
    ride(DELIVERY_CONFIG.notice + 0.1);
    expect(job.line).toBe(id);
    arrive();
    deal();
    expect([job.customer, job.line]).toEqual([null, 'paid']);
  });

  it('can be given back, for nothing, and is not taken on top of a basket of tea', () => {
    const { purse, events, job, child, look, collect, deal, ride } = atTheDepot();
    collect();
    // Nobody wants it back before they have set out with it.
    expect(look()).toBe(Infinity);
    child.goTo({ x: 20, z: 20 });
    ride(1);
    child.goTo({ x: 0, z: 0 });
    look();
    expect(job.action).toBe('giveBack');
    deal();
    expect([job.customer, purse.money, events.includes('coins')]).toEqual([null, 0, false]);
    expect(atTheDepot(undefined, nextDay(purse)).job.customer).toBeNull();
    expect(atTheDepot(() => true).look()).toBe(Infinity);
    // A dog that bites somebody without a parcel dents nothing.
    job.dent();
    expect(job.dented).toBe(false);
  });
});

describe('a parcel on the next day', () => {
  it('is still for the same person, in the state it was in', () => {
    const { purse, job, collect } = atTheDepot();
    const { id } = collect();
    const whole = atTheDepot(undefined, nextDay(purse));
    expect([whole.job.customer?.id, whole.job.dented]).toEqual([id, false]);
    // Whoever comes back stands somewhere else: the time for it begins anew.
    expect(whole.job.count).toBeGreaterThan(DELIVERY_CONFIG.time.start);
    job.dent();
    const { job: dented, arrive, deal, purse: paid } = atTheDepot(undefined, nextDay(purse));
    expect([dented.customer?.id, dented.dented, dented.count]).toEqual([id, true, null]);
    arrive();
    deal();
    expect(paid.money).toBeGreaterThan(0);
    expect(atTheDepot(undefined, nextDay(paid)).job.customer).toBeNull();
  });

  it('is for nobody if whoever waited for it is not there any more', () => {
    const purse = new Purse();
    purse.note({ parcelFor: 'somebody', dented: true });
    const { job, collect } = atTheDepot(undefined, purse);
    expect([job.customer, job.dented, job.attended]).toEqual([null, false, false]);
    expect(collect().id).toBe(purse.jobs.parcelFor);
  });
});

describe('planting for wages', () => {
  const FARMER = { x: -4, z: 1 };

  function inThePaddy(purse = new Purse()) {
    const { exchange, events, emit } = trading({ sells: false });
    const places = { plot: { minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, farmer: FARMER };
    const paddy = new RicePlanting(places, purse, exchange, emit);
    const child = new Child();
    const plantAll = (): void => {
      child.goTo({ x: 1, z: 1 });
      for (let hand = 0; hand < 60 && paddy.open; hand += 1) {
        paddy.interact(child);
        paddy.update(0.5, child, STILL);
      }
    };
    const collect = (): void => {
      child.goTo({ x: FARMER.x + 1, z: FARMER.z });
      expect(paddy.distanceFrom(child.position, true)).toBeLessThan(PLANTING_WAGE.reach);
      expect([paddy.action, paddy.amount]).toEqual(['wages', PLANTING_WAGE.pay]);
      paddy.interact(child);
      finish(paddy, child);
    };
    return { purse, events, paddy, child, plantAll, collect };
  }

  it('is paid by whoever the plot belongs to, once, for a whole plot', () => {
    const { purse, events, paddy, child, plantAll, collect } = inThePaddy();
    child.goTo({ x: FARMER.x + 1, z: FARMER.z });
    expect(paddy.distanceFrom(child.position, false)).toBe(Infinity);
    plantAll();
    expect([purse.money, paddy.open, paddy.line, paddy.wages]).toEqual([0, false, 'done', FARMER]);
    expect(events.filter((event) => event === 'done')).toHaveLength(1);
    collect();
    expect([purse.money, paddy.line, paddy.wages]).toEqual([PLANTING_WAGE.pay, 'paid', null]);
    expect(paddy.distanceFrom(child.position, false)).toBe(Infinity);
    expect(events.filter((event) => event === 'coins')).toHaveLength(1);
  });

  it('is still owed the next day', () => {
    const { purse, plantAll } = inThePaddy();
    plantAll();
    const next = inThePaddy(nextDay(purse));
    expect([next.paddy.open, next.paddy.isPlanted(0), next.paddy.wages]).toEqual([
      false,
      true,
      FARMER,
    ]);
    next.collect();
    expect(next.purse.money).toBe(PLANTING_WAGE.pay);
    expect(inThePaddy(nextDay(next.purse)).paddy.open).toBe(true);
  });

  it('is still owed however late they come for it, and there is another plot after that', () => {
    const { purse, paddy, child, plantAll, collect } = inThePaddy();
    plantAll();
    const far = { x: PLANTING_WAGE.away + 2, z: 1 };
    child.goTo(far);
    paddy.update(PLANTING_WAGE.due + 1, child, STILL);
    // The compass leads elsewhere by now, and nothing is planted anew before it is paid.
    expect([paddy.wages, paddy.open, paddy.action]).toEqual([null, false, 'wages']);
    collect();
    paddy.update(DT, child, STILL);
    expect(paddy.open).toBe(false);
    child.goTo(far);
    paddy.update(DT, child, STILL);
    expect([paddy.open, paddy.count, paddy.action]).toEqual([true, 0, 'plant']);
    plantAll();
    collect();
    expect(purse.money).toBe(PLANTING_WAGE.pay * 2);
  });
});

describe('work in the village', () => {
  const { world } = createNeighborhoodNav();
  const { depot, customers } = DELIVERY_PLACES;
  const places = [
    ['depot', depot],
    ['tea stand', TEA_PLACES.stand],
    ['landowner', WAGES_SPOT],
    ...GIFT_SPOTS.map((spot, index) => [`cake stall ${String(index)}`, spot] as const),
    ...FISH_BUYERS.map((spot, index) => [`fish buyer ${String(index)}`, spot] as const),
    ...PRODUCE_BUYERS.map((spot, index) => [`greens buyer ${String(index)}`, spot] as const),
    ...customers.map((spot) => [spot.id, spot] as const),
  ] as const;
  const folk = new FolkSystem(world, NEIGHBORHOOD_FOLK);
  const story = new StorySystem(new ProgressSystem(), NEIGHBORHOOD_STORY);

  it('is within reach on foot, with room to stand and dry feet', () => {
    const { spots } = roam(world, HOP);
    for (const [name, { x, z }] of places) {
      const y = COUNTRY_LANDSCAPE.heightAt(x, z);
      const { radius } = PLAYER_CONFIG;
      expect(world.isCircleFree(x, z, radius, y + 0.35, y + 1.5), `room at ${name}`).toBe(true);
      if (name !== 'landowner')
        expect(COUNTRY_LANDSCAPE.isMire(x, z), `dry feet at ${name}`).toBe(false);
      // The cồn is reached by boat.
      const near = spots.some((spot) => Math.hypot(spot.x - x, spot.y - y, spot.z - z) < 0.6);
      if (x > -80) expect(near, `the way to ${name}`).toBe(true);
    }
  }, 20000);

  it('has somebody there who deals with whoever comes, and nobody else in the way', () => {
    const dealers = new Dealers(folk, { system: story, poseOf: () => null });
    const inTheWay = (spot: Spot): number =>
      NEIGHBORHOOD_FOLK.flatMap(({ people }) => people)
        .filter(({ route }) => route === undefined)
        .reduce((least, { x, z }) => Math.min(least, Math.hypot(x - spot.x, z - spot.z)), Infinity);
    const met = new Set<unknown>();
    for (const [name, spot] of places) {
      const dealer = dealers.at(spot);
      expect(dealer, name).not.toBeNull();
      expect(inTheWay(spot), `room at ${name}`).toBeGreaterThan(0.6);
      met.add(dealer);
    }
    // The cake seller is a customer as well; nobody else has two jobs.
    expect(met.size).toBe(places.length - 1);
    // Whoever buys fish or greens is the one who sells them there, not a customer of theirs.
    for (const spot of [...FISH_BUYERS, ...PRODUCE_BUYERS])
      expect(dealers.at(spot)?.sells, `${String(spot.x)}, ${String(spot.z)}`).toBe(true);
    expect(dealers.at({ x: 0, z: 400 })).toBeNull();
  });

  it('can be watched from one side, past posts and whoever looks on', () => {
    const dealers = new Dealers(folk, { system: story, poseOf: () => null });
    const crowd = folk.groups.flatMap(({ people }) => people);
    const view = new TradeView(world, crowd);
    const { distance, closeUp, pivotHeight, clearance } = CAMERA_CONFIG;
    for (const [name, { x, z }] of places) {
      const post = dealers.at({ x, z })?.post ?? { x, z: z - 1 };
      const floor = world.terrainHeight(x, z);
      const counter = { x, z, floor, yaw: Math.atan2(x - post.x, z - post.z) };
      for (const yaw of [counter.yaw - 0.6, counter.yaw + 0.6]) {
        const heading = view.headingFor({ ...counter }, yaw);
        // Not from right behind them, nor from beyond the table.
        const aside = Math.abs(
          Math.atan2(Math.sin(heading - counter.yaw), Math.cos(heading - counter.yaw)),
        );
        expect(aside, name).toBeGreaterThan(0.25);
        expect(aside, name).toBeLessThan(1.2);
        const arm = new Vector3(Math.sin(heading), 0, Math.cos(heading));
        const eye = new Vector3(x, floor + pivotHeight, z);
        const room = world.castSphere(eye, arm, distance * closeUp, clearance);
        expect(room, `room for the camera at ${name}`).toBeGreaterThan(2);
        for (const person of crowd) {
          const out = (person.x - x) * arm.x + (person.z - z) * arm.z;
          const off = Math.abs((person.x - x) * arm.z - (person.z - z) * arm.x);
          if (out > 0.7 && out < room) expect(off, `the view at ${name}`).toBeGreaterThan(0.4);
        }
      }
    }
    // It keeps to the side it has chosen for as long as the deal goes on.
    const counter = { x: 53.1, z: -12.2, floor: 0, yaw: 0 };
    const heading = view.headingFor(counter, 0.5);
    expect(view.headingFor(counter, -2)).toBe(heading);
  });

  it('waits where no dog is at home', () => {
    for (const [name, { x, z }] of places)
      for (const { profile, x: homeX, z: homeZ } of NEIGHBORHOOD_DOGS.concat(COUNTRY_DOGS))
        expect(
          Math.hypot(x - homeX, z - homeZ),
          `${name} and ${profile.displayName}`,
        ).toBeGreaterThan(profile.triggerRadius + profile.homeRadius);
  });

  it('has a name and directions for every customer, in both languages', () => {
    expect(new Set(customers.map(({ id }) => id)).size).toBe(customers.length);
    for (const { customers: names, about } of [viPastimes, enPastimes])
      for (const { id } of customers) {
        expect(names[id], id).toBeTruthy();
        expect(about.delivery.lines[id], id).toBeTruthy();
      }
  });

  it('has tea at the foot of the hill, where the compass leads', () => {
    const rows = new TeaRows(COUNTRY_LANDSCAPE, () => true);
    let closest = Infinity;
    const { x, z } = TEA_PLACES.hedges;
    for (let dx = -4; dx <= 4; dx += 0.25)
      for (let dz = -4; dz <= 4; dz += 0.25)
        if (rows.hedgeAt(x + dx, z + dz)) closest = Math.min(closest, Math.hypot(dx, dz));
    expect(closest).toBeLessThan(2.5);
    expect(rows.hedgeAt(x, z)).toBeNull();
    expect(Math.hypot(x - TEA_PLACES.stand.x, z - TEA_PLACES.stand.z)).toBeLessThan(40);
  });

  it('pays for a basket after a job or two, wherever the parcel goes', () => {
    const { least, perMeter } = DELIVERY_CONFIG.pay;
    const pays = customers.map(
      ({ x, z }) => least + perMeter * Math.hypot(x - depot.x, z - depot.z),
    );
    const { tip } = DELIVERY_CONFIG;
    expect(Math.min(...pays) * (1 + tip) * 2).toBeGreaterThan(CHEAPEST_GIFT);
    expect(Math.max(...pays) * (1 + tip)).toBeLessThan(GIFT_PRICES.sweets);
    const { handfuls, pay } = TEA_PICKING_CONFIG;
    for (const wage of [PLANTING_WAGE.pay, handfuls * pay]) {
      expect(wage).toBeGreaterThanOrEqual(CHEAPEST_GIFT);
      expect(wage).toBeLessThan(GIFT_PRICES.fruit);
    }
    expect(GIFT_CONFIG.wish).toBeGreaterThan(GIFT_CONFIG.advice);
  });
});
