import { describe, expect, test } from 'claude-code/testing'

import { isEnhanceable } from '../hooks/register'

describe('isEnhanceable', () => {
  test('a draft with no Chinese needs two words and ten characters after trimming', async () => {
    for (const text of ['', '   ', 'A', 'refactor', '  refactorings  ', '\nfix\n', 'fix it', '  fix   it  ', 'fix\tbug']) {
      expect(isEnhanceable(text)).toBe(false)
    }
    for (const text of ['fix the bug', '  fix   the bug  ', 'fix\nthis now', 'fix\tthe bug now']) {
      expect(isEnhanceable(text)).toBe(true)
    }
  })

  test('a draft with Chinese in it passes on six characters: it has no spaces to count words by', async () => {
    for (const text of ['修复', '修一下这个', '  修一下\n', 'Fix 修']) {
      expect(isEnhanceable(text)).toBe(false)
    }
    for (const text of ['修复这个报错', '  修复这个报错  ', '修一下这个bug', 'よろしくお願いします']) {
      expect(isEnhanceable(text)).toBe(true)
    }
  })
})
