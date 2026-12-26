/** Every file in themes/, by path, not yet validated. */
export const themeFiles = import.meta.glob<unknown>('../../../themes/*.json', { eager: true, import: 'default' });
