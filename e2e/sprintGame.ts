import hard from '../scenarios/sprint-hard.json' with { type: 'json' };
import light from '../scenarios/sprint-light.json' with { type: 'json' };
import medium from '../scenarios/sprint-medium.json' with { type: 'json' };
import { expect } from './fixtures';
import { Game } from './game';

export const sprints = [light, medium, hard];

export class SprintGame extends Game {
  readonly line = this.page.getByRole('radio', { name: this.texts.text('sprint.title'), exact: true });
  readonly clock = this.run.locator('.run-clock .sr-only');

  difficulty({ name }: (typeof sprints)[number]) {
    return this.page.getByRole('radiogroup', { name: this.texts.text('sprint.difficulty') }).getByRole('radio', { name: name.en, exact: true });
  }

  async choose(sprint: (typeof sprints)[number]): Promise<void> {
    await this.line.click({ force: true });
    await this.difficulty(sprint).click({ force: true });
    await expect(this.difficulty(sprint)).toBeChecked();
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
