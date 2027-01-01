import * as assert from 'assert';
import { matchingLines, parseIgnorePattern } from '../extension';

suite('parseIgnorePattern', () => {
  test('keeps delimited patterns with g flag as they are', () => {
    const re = parseIgnorePattern('/[ \t]+[/]{2}/g');
    assert.strictEqual(re.flags, 'g');
  });

  test('adds g to delimited patterns without it (#210)', () => {
    const re = parseIgnorePattern('/bad/i');
    assert.strictEqual(re.source, 'bad');
    assert.ok(re.global);
    assert.ok(re.ignoreCase);
  });

  test('adds g to bare patterns (#210)', () => {
    const re = parseIgnorePattern('bad');
    assert.strictEqual(re.source, 'bad');
    assert.ok(re.global);
  });

  test('an exec loop over a parsed bare pattern terminates', () => {
    const re = parseIgnorePattern('bad');
    const text = 'bad\n  bad\nok\n';
    let count = 0;
    while (re.exec(text) !== null) {
      count++;
      assert.ok(count < 10, 'exec loop did not terminate');
    }
    assert.strictEqual(count, 2);
  });
});

suite('matchingLines', () => {
  const text = '    | first\n  | second\n    | third';
  const lineAt = (offset: number) => text.slice(0, offset).split('\n').length - 1;

  test('marks pipes at whole indent levels and deduplicates matches', () => {
    const patterns = ['/^(    )+\\|/m', 'third'].map(parseIgnorePattern);
    assert.deepStrictEqual([...matchingLines(text, patterns, lineAt)], [0, 2]);
  });

  test('advances over empty matches and can reuse patterns', () => {
    const patterns = [parseIgnorePattern('/^/m')];
    assert.strictEqual(matchingLines(text, patterns, lineAt).size, 3);
    assert.strictEqual(matchingLines(text, patterns, lineAt).size, 3);
  });
});
