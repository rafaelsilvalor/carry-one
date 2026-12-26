/** Every file in scenarios/, not yet validated. */
export const scenarioFiles = Object.values(
  import.meta.glob<unknown>('../../scenarios/*.json', { eager: true, import: 'default' }),
);
