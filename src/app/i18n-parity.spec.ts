/**
 * Every user-facing string ships in both languages (`src/CLAUDE.md` → i18n). A key missing from one
 * file renders as the raw key in that language only, which a check in the other language never sees.
 */
interface Tree {
  [key: string]: string | Tree;
}

const keysOf = (tree: Tree, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [prefix + key] : keysOf(value, `${prefix}${key}.`)
  );

const load = async (language: string): Promise<Tree> => {
  const response: Response = await fetch(`/assets/i18n/${language}.json`);

  return (await response.json()) as Tree;
};

describe('translation files', () => {
  it('pl.json and en.json carry the same keys', async () => {
    const [pl, en]: Tree[] = await Promise.all([load('pl'), load('en')]);

    const plKeys: string[] = keysOf(pl).sort();
    const enKeys: string[] = keysOf(en).sort();

    expect(plKeys.length).toBeGreaterThan(0);
    expect(plKeys.filter((key) => !enKeys.includes(key)))
      .withContext('missing in en.json')
      .toEqual([]);
    expect(enKeys.filter((key) => !plKeys.includes(key)))
      .withContext('missing in pl.json')
      .toEqual([]);
  });
});
