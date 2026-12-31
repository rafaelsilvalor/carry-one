import hard from '../scenarios/sprint-hard.json' with { type: 'json' };
import light from '../scenarios/sprint-light.json' with { type: 'json' };
import medium from '../scenarios/sprint-medium.json' with { type: 'json' };
import { expect } from './fixtures';
import { Game } from './game';

export const sprints = [light, medium, hard];

export class SprintGame extends Game {
  readonly clock = this.run.locator('.run-clock .sr-only');

  difficulty({ id }: (typeof sprints)[number]) {
    return this.line(id);
  }

  async choose(sprint: (typeof sprints)[number]): Promise<void> {
    await this.goTo('play', 'arcade', 'sprint', sprint.id);
  }

  /** The seconds that the clock shows. */
  async left(): Promise<number> {
    const [minutes = NaN, seconds = NaN] = ((await this.clock.textContent()) ?? '').split(':').map(Number);
    return minutes * 60 + seconds;
  }

  /** Lets the time go until the clock shows so many seconds. */
  async waitUntil(left: number): Promise<void> {
    await this.skip((await this.left() - left) * 1000);
    // The clock is drawn again after the timer.
    await this.wait(20);
    expect(await this.left()).toBe(left);
  }
}

export { light };
