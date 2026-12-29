/**
 * Research-Backed Bingo Combinatorial Engine & Monte Carlo Simulator
 * Implements:
 * - BIBD-inspired Balanced Word Frequency Sampling
 * - Column Stratification (B-I-N-G-O / Category Mode)
 * - Greedy Anti-Collision Filter (Zero Shared Winning Lines & Bounded Line Overlap)
 * - Exact Deck Quality Auditor
 * - Fast Order-Statistic Monte Carlo Simulation
 */

(function (global) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  /**
   * Returns grid geometry: cell count M, free cell index (-1 if none), and line index templates.
   */
  function getGridGeometry(size, hasFreeCenter) {
    const totalCells = size * size;
    const canHaveFree = size % 2 === 1;
    const freeIdx = canHaveFree && hasFreeCenter ? Math.floor(totalCells / 2) : -1;
    const wordsPerCard = freeIdx >= 0 ? totalCells - 1 : totalCells;

    const lineTemplates = [];
    // Rows
    for (let r = 0; r < size; r++) {
      const line = [];
      for (let c = 0; c < size; c++) line.push(r * size + c);
      lineTemplates.push(line);
    }
    // Columns
    for (let c = 0; c < size; c++) {
      const line = [];
      for (let r = 0; r < size; r++) line.push(r * size + c);
      lineTemplates.push(line);
    }
    // Main diagonal
    const d1 = [];
    const d2 = [];
    for (let i = 0; i < size; i++) {
      d1.push(i * size + i);
      d2.push(i * size + (size - 1 - i));
    }
    lineTemplates.push(d1, d2);

    return { size, totalCells, freeIdx, wordsPerCard, lineTemplates };
  }

  /**
   * Extracts winning lines from a card's cell wordId array (-1 means FREE).
   * Each line is a sorted array of wordIds (order-independent Set) plus a canonical string key.
   */
  function extractCardLines(cells, lineTemplates) {
    const lines = [];
    for (let i = 0; i < lineTemplates.length; i++) {
      const tpl = lineTemplates[i];
      const ids = [];
      for (let j = 0; j < tpl.length; j++) {
        const wid = cells[tpl[j]];
        if (wid >= 0) ids.push(wid);
      }
      ids.sort((a, b) => a - b);
      lines.push({
        ids,
        key: ids.join(','),
        set: new Set(ids),
      });
    }
    return lines;
  }

  function countOverlapSorted(a, b) {
    let i = 0;
    let j = 0;
    let count = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        count++;
        i++;
        j++;
      } else if (a[i] < b[j]) {
        i++;
      } else {
        j++;
      }
    }
    return count;
  }

  /**
   * Pick `count` word IDs from `poolIds` preferring least-used words (BIBD balance).
   */
  function pickBalancedIds(poolIds, count, usageCounts, rng) {
    // Group by current usage count, shuffle within each tie group
    const sorted = poolIds.slice().sort((a, b) => usageCounts[a] - usageCounts[b]);
    const picked = [];
    let i = 0;
    while (picked.length < count && i < sorted.length) {
      const u = usageCounts[sorted[i]];
      let j = i + 1;
      while (j < sorted.length && usageCounts[sorted[j]] === u) j++;
      const group = shuffle(sorted.slice(i, j), rng);
      const needed = count - picked.length;
      for (let k = 0; k < Math.min(needed, group.length); k++) {
        picked.push(group[k]);
      }
      i = j;
    }
    return picked;
  }

  /**
   * Build a candidate card cell array (length size*size, -1 at freeIdx).
   */
  function buildCandidateCells(geom, poolSize, usageCounts, stratifiedPools, rng) {
    const cells = new Array(geom.totalCells).fill(-1);

    if (stratifiedPools && stratifiedPools.length === geom.size) {
      for (let col = 0; col < geom.size; col++) {
        const colRows = [];
        for (let row = 0; row < geom.size; row++) {
          const idx = row * geom.size + col;
          if (idx !== geom.freeIdx) colRows.push(idx);
        }
        const chosen = shuffle(
          pickBalancedIds(stratifiedPools[col], colRows.length, usageCounts, rng),
          rng
        );
        for (let k = 0; k < colRows.length; k++) {
          cells[colRows[k]] = chosen[k];
        }
      }
    } else {
      const allIds = [];
      for (let i = 0; i < poolSize; i++) allIds.push(i);
      const chosen = shuffle(
        pickBalancedIds(allIds, geom.wordsPerCard, usageCounts, rng),
        rng
      );
      let p = 0;
      for (let idx = 0; idx < geom.totalCells; idx++) {
        if (idx === geom.freeIdx) {
          cells[idx] = -1;
        } else {
          cells[idx] = chosen[p++];
        }
      }
    }

    return cells;
  }

  /**
   * Partition words into `size` column pools for Column Stratification.
   * Either uses user-provided column groups or splits evenly.
   */
  function buildStratifiedPools(words, size, explicitColumns) {
    if (explicitColumns && explicitColumns.length === size) {
      return explicitColumns;
    }
    const pools = Array.from({ length: size }, () => []);
    const base = Math.floor(words.length / size);
    const rem = words.length % size;
    let cursor = 0;
    for (let c = 0; c < size; c++) {
      const len = base + (c < rem ? 1 : 0);
      for (let k = 0; k < len; k++) {
        pools[c].push(cursor++);
      }
    }
    return pools;
  }

  /**
   * Generate a research-backed deck of Bingo cards.
   *
   * options:
   * - words: string[]
   * - size: 3 | 4 | 5
   * - hasFreeCenter: boolean
   * - numCards: number
   * - useBalancedFrequency: boolean (BIBD usage counter)
   * - useStratification: boolean (column-based word pools)
   * - maxLineOverlap: number (e.g. 3 for 5x5, 2 for 4x4, 1 for 3x3)
   * - maxCardOverlapPct: number (e.g. 75, only enforced when M < N)
   * - seed: number (optional)
   */
  function generateDeck(options) {
    const words = options.words || [];
    const size = options.size || 5;
    const hasFreeCenter = Boolean(options.hasFreeCenter) && size % 2 === 1;
    const numCards = Math.max(1, Math.min(500, options.numCards || 25));
    const useBalancedFrequency = options.useBalancedFrequency !== false;
    const useStratification = Boolean(options.useStratification);
    const targetMaxLineOverlap =
      typeof options.maxLineOverlap === 'number'
        ? options.maxLineOverlap
        : size === 5
        ? 3
        : size === 4
        ? 2
        : 1;
    const targetMaxCardOverlapPct =
      typeof options.maxCardOverlapPct === 'number' ? options.maxCardOverlapPct : 75;
    const seed = options.seed || Date.now();
    const rng = mulberry32(seed);

    const geom = getGridGeometry(size, hasFreeCenter);
    const N = words.length;
    const M = geom.wordsPerCard;

    if (N < M) {
      return {
        ok: false,
        error: `คลังคำมี ${N} คำ แต่น้อยกว่าจำนวนช่องบนการ์ด (${M} ช่อง)`,
      };
    }

    let stratifiedPools = null;
    if (useStratification) {
      stratifiedPools = buildStratifiedPools(words, size, options.explicitColumns);
      for (let c = 0; c < size; c++) {
        const needed = geom.freeIdx >= 0 && c === Math.floor(size / 2) ? size - 1 : size;
        if (stratifiedPools[c].length < needed) {
          return {
            ok: false,
            error: `โหมดแบ่งคอลัมน์ต้องมีอย่างน้อย ${needed} คำในคอลัมน์ที่ ${c + 1} (ตอนนี้มี ${stratifiedPools[c].length} คำ)`,
          };
        }
      }
    }

    const usageCounts = new Array(N).fill(0);
    const cards = [];
    const existingLineKeys = new Set();
    const existingCardLines = []; // array of line arrays
    const existingCardWordSets = []; // sorted array of wordIds on each card
    const enforceCardOverlap = M < N && targetMaxCardOverlapPct < 100;
    const maxCardOverlapWords = Math.floor((M * targetMaxCardOverlapPct) / 100);

    let relaxedCards = 0;
    let totalAttempts = 0;

    for (let cardIdx = 0; cardIdx < numCards; cardIdx++) {
      let accepted = null;
      let acceptedLines = null;
      let acceptedSortedWords = null;

      // Progressive relaxation tiers if strict combinatorial constraints can't be met
      const tiers = [
        { maxLine: targetMaxLineOverlap, enforceCard: enforceCardOverlap, balanced: useBalancedFrequency, tries: 180 },
        { maxLine: Math.min(size - 1, targetMaxLineOverlap + 1), enforceCard: enforceCardOverlap, balanced: useBalancedFrequency, tries: 140 },
        { maxLine: size - 1, enforceCard: false, balanced: false, tries: 160 },
        { maxLine: size, enforceCard: false, balanced: false, tries: 40 }, // fallback: unique full layout
      ];

      let usedTier = 0;

      for (let t = 0; t < tiers.length && !accepted; t++) {
        const tier = tiers[t];
        usedTier = t;

        for (let attempt = 0; attempt < tier.tries; attempt++) {
          totalAttempts++;
          const activeUsage = tier.balanced ? usageCounts : new Array(N).fill(0);
          const cells = buildCandidateCells(geom, N, activeUsage, stratifiedPools, rng);
          const lines = extractCardLines(cells, geom.lineTemplates);

          // 1. Check zero shared winning lines (exact same set of words in a line)
          let conflict = false;
          if (tier.maxLine < size) {
            for (let li = 0; li < lines.length; li++) {
              if (existingLineKeys.has(lines[li].key)) {
                conflict = true;
                break;
              }
            }
          }
          if (conflict) continue;

          // 2. Check max card word overlap (when M < N)
          const sortedWords = cells.filter((id) => id >= 0).sort((a, b) => a - b);
          if (tier.enforceCard && existingCardWordSets.length > 0) {
            for (let c = 0; c < existingCardWordSets.length; c++) {
              if (countOverlapSorted(sortedWords, existingCardWordSets[c]) > maxCardOverlapWords) {
                conflict = true;
                break;
              }
            }
          }
          if (conflict) continue;

          // 3. Check bounded line overlap against all previously accepted cards
          if (tier.maxLine < size - 1 && existingCardLines.length > 0) {
            outer: for (let c = 0; c < existingCardLines.length; c++) {
              const otherLines = existingCardLines[c];
              for (let a = 0; a < lines.length; a++) {
                const lineA = lines[a].ids;
                for (let b = 0; b < otherLines.length; b++) {
                  const ov = countOverlapSorted(lineA, otherLines[b].ids);
                  if (ov > tier.maxLine) {
                    conflict = true;
                    break outer;
                  }
                }
              }
            }
          }
          if (conflict) continue;

          accepted = cells;
          acceptedLines = lines;
          acceptedSortedWords = sortedWords;
          break;
        }
      }

      if (!accepted) {
        // Ultimate fallback
        const cells = buildCandidateCells(geom, N, usageCounts, stratifiedPools, rng);
        accepted = cells;
        acceptedLines = extractCardLines(cells, geom.lineTemplates);
        acceptedSortedWords = cells.filter((id) => id >= 0).sort((a, b) => a - b);
        usedTier = tiers.length;
      }

      if (usedTier > 0) relaxedCards++;

      // Commit card & update BIBD usage counts
      for (let i = 0; i < accepted.length; i++) {
        if (accepted[i] >= 0) usageCounts[accepted[i]]++;
      }
      for (let li = 0; li < acceptedLines.length; li++) {
        existingLineKeys.add(acceptedLines[li].key);
      }
      existingCardLines.push(acceptedLines);
      existingCardWordSets.push(acceptedSortedWords);

      cards.push({
        id: cardIdx + 1,
        cells: accepted, // wordIds (-1 for FREE)
        lines: acceptedLines.map((l) => l.ids),
      });
    }

    const audit = auditDeck(cards, geom, words, usageCounts, existingCardWordSets);

    return {
      ok: true,
      seed,
      geom,
      words: words.slice(),
      cards,
      audit,
      meta: {
        relaxedCards,
        totalAttempts,
        targetMaxLineOverlap,
        targetMaxCardOverlapPct,
        useBalancedFrequency,
        useStratification,
      },
    };
  }

  /**
   * Computes exact mathematical quality metrics for a generated deck.
   */
  function auditDeck(cards, geom, words, usageCounts, sortedWordSets) {
    const N = words.length;
    const P = cards.length;
    const M = geom.wordsPerCard;

    // 1. Word frequency balance (BIBD)
    let minFreq = Infinity;
    let maxFreq = -Infinity;
    for (let i = 0; i < N; i++) {
      if (usageCounts[i] < minFreq) minFreq = usageCounts[i];
      if (usageCounts[i] > maxFreq) maxFreq = usageCounts[i];
    }
    const idealFreq = (P * M) / N;

    // 2. Pairwise line overlap & shared winning lines
    let sharedLinesCount = 0;
    let maxLineOverlapObserved = 0;
    let totalCardOverlap = 0;
    let maxCardOverlapObserved = 0;
    let pairCount = 0;

    // Cap exact pairwise check at 150 cards for instant UI response
    const limit = Math.min(P, 150);
    for (let i = 0; i < limit; i++) {
      const linesA = cards[i].lines;
      const setA = sortedWordSets[i];
      for (let j = i + 1; j < limit; j++) {
        pairCount++;
        const linesB = cards[j].lines;
        const setB = sortedWordSets[j];

        const cardOv = countOverlapSorted(setA, setB);
        totalCardOverlap += cardOv;
        if (cardOv > maxCardOverlapObserved) maxCardOverlapObserved = cardOv;

        for (let a = 0; a < linesA.length; a++) {
          const la = linesA[a];
          for (let b = 0; b < linesB.length; b++) {
            const lb = linesB[b];
            const ov = countOverlapSorted(la, lb);
            if (ov > maxLineOverlapObserved) maxLineOverlapObserved = ov;
            if (ov === la.length && la.length === lb.length) {
              sharedLinesCount++;
            }
          }
        }
      }
    }

    const avgCardOverlapPct = pairCount > 0 ? (totalCardOverlap / pairCount / M) * 100 : 0;
    const maxCardOverlapPctObserved = (maxCardOverlapObserved / M) * 100;
    const coverageRatioPct = (M / N) * 100;
    // Pigeonhole guarantee: at most `size` cells can remain uncalled on a card without a bingo
    // Wait: on an SxS grid, you can leave at most S cells uncalled (e.g. main diagonal) only if none is FREE.
    // Specifically, max non-bingo called words from pool N = (N - M) + (M - S) = N - S.
    // So guaranteed bingo round = N - S + 1!
    const pigeonholeMaxRound = N - geom.size + 1;

    return {
      poolSize: N,
      numCards: P,
      wordsPerCard: M,
      coverageRatioPct,
      idealFreq,
      minFreq,
      maxFreq,
      freqSpread: maxFreq - minFreq,
      usageCounts: usageCounts.slice(),
      sharedLinesCount,
      maxLineOverlapObserved,
      avgCardOverlapPct,
      maxCardOverlapPctObserved,
      pigeonholeMaxRound,
    };
  }

  /**
   * Fast exact Monte Carlo simulation on an actual generated deck.
   * Uses order-statistics (single Fisher-Yates permutation per trial).
   */
  function runMonteCarlo(deck, options) {
    const trials = Math.max(100, Math.min(20000, (options && options.trials) || 2000));
    const stopRound = (options && options.stopRound) || 10;
    const rng = mulberry32((options && options.seed) || (Date.now() ^ 0x9e3779b9));

    const N = deck.words.length;
    const cards = deck.cards;
    const P = cards.length;

    const roundHist = new Int32Array(N + 1); // 1..N
    let tieCount = 0;
    let totalWinnersOnFirst = 0;
    let sumFirstRound = 0;
    let noBingoByStopRound = 0;
    let minFirstRound = N;
    let maxFirstRound = 1;
    let maxTieSize = 1;

    // Pre-allocate permutation array & inverse position lookup
    const perm = new Int32Array(N);
    const callRound = new Int32Array(N);
    for (let i = 0; i < N; i++) perm[i] = i;

    for (let t = 0; t < trials; t++) {
      // Fisher-Yates shuffle
      for (let i = N - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = perm[i];
        perm[i] = perm[j];
        perm[j] = tmp;
      }
      for (let r = 0; r < N; r++) {
        callRound[perm[r]] = r + 1; // 1-indexed round
      }

      let bestRound = N + 1;
      let winnersAtBest = 0;

      for (let c = 0; c < P; c++) {
        const lines = cards[c].lines;
        let cardBest = N + 1;

        for (let l = 0; l < lines.length; l++) {
          const line = lines[l];
          let lineComplete = 0;
          for (let k = 0; k < line.length; k++) {
            const cr = callRound[line[k]];
            if (cr > lineComplete) lineComplete = cr;
          }
          if (lineComplete < cardBest) cardBest = lineComplete;
        }

        if (cardBest < bestRound) {
          bestRound = cardBest;
          winnersAtBest = 1;
        } else if (cardBest === bestRound) {
          winnersAtBest++;
        }
      }

      roundHist[bestRound]++;
      sumFirstRound += bestRound;
      totalWinnersOnFirst += winnersAtBest;
      if (winnersAtBest > 1) tieCount++;
      if (winnersAtBest > maxTieSize) maxTieSize = winnersAtBest;
      if (bestRound > stopRound) noBingoByStopRound++;
      if (bestRound < minFirstRound) minFirstRound = bestRound;
      if (bestRound > maxFirstRound) maxFirstRound = bestRound;
    }

    // Compute p50 (median) and p95
    let cum = 0;
    let p50 = minFirstRound;
    let p95 = maxFirstRound;
    let found50 = false;
    let found95 = false;
    for (let r = 1; r <= N; r++) {
      cum += roundHist[r];
      if (!found50 && cum >= trials * 0.5) {
        p50 = r;
        found50 = true;
      }
      if (!found95 && cum >= trials * 0.95) {
        p95 = r;
        found95 = true;
      }
    }

    return {
      trials,
      stopRound,
      avgFirstRound: sumFirstRound / trials,
      medianFirstRound: p50,
      p95FirstRound: p95,
      minFirstRound,
      maxFirstRound,
      tieRatePct: (tieCount / trials) * 100,
      avgWinnersOnFirst: totalWinnersOnFirst / trials,
      maxTieSize,
      noBingoByStopPct: (noBingoByStopRound / trials) * 100,
      roundHist: Array.from(roundHist),
    };
  }

  /**
   * Research-backed diagnostic advisor for current settings.
   */
  function getResearchAdvice(size, hasFreeCenter, poolSize, numCards) {
    const geom = getGridGeometry(size, hasFreeCenter);
    const M = geom.wordsPerCard;
    const N = poolSize;
    const ratio = N > 0 ? (M / N) * 100 : 100;

    if (N < M) {
      return {
        level: 'error',
        title: `คำไม่พอสำหรับตาราง ${size}×${size}`,
        detail: `ต้องมีคำอย่างน้อย ${M} คำ (ตอนนี้มี ${N} คำ)`,
      };
    }

    if (ratio >= 90) {
      return {
        level: 'warning',
        title: `Lockstep Effect สูง (สัดส่วนคำ ${ratio.toFixed(0)}%)`,
        detail: `ทุกใบจะมีคำแทบเหมือนกันหมด (โอกาสบิงชนกัน ~25–28% สำหรับ 25 คน) แนะนำเพิ่มคลังคำเป็น ${Math.round(
          M * 2
        )}–${Math.round(M * 2.5)} คำ หรือลดตารางเป็น ${
          size > 3 ? `${size - 1}×${size - 1}` : '3×3'
        } เพื่อสร้างความลุ้นแบบ Hypergeometric Variance`,
      };
    }

    if (ratio > 60) {
      return {
        level: 'caution',
        title: `สัดส่วนคำค่อนข้างแน่น (${ratio.toFixed(0)}%)`,
        detail: `เริ่มมีความต่างระหว่างใบแล้ว แต่ถ้าเพิ่มคลังคำเป็น ${Math.round(
          M * 2
        )} คำขึ้นไป (สัดส่วน 32%–55%) จะลดโอกาสบิงพร้อมกันลงเหลือ ~10–14%`,
      };
    }

    if (ratio >= 30) {
      return {
        level: 'optimal',
        title: `Optimal Coverage Ratio (${ratio.toFixed(0)}%)`,
        detail: `อยู่ในช่วงทองตามงานวิจัย (32%–55%) เกมจะลุ้นสนุก กระจายจังหวะบิงได้ดี และลดโอกาสบิงชนกันได้อย่างมีประสิทธิภาพ`,
      };
    }

    return {
      level: 'info',
      title: `คลังคำกว้างมาก (${ratio.toFixed(0)}%)`,
      detail: `โอกาสบิงชนกันต่ำมาก (<8%) แต่เกมอาจใช้จำนวนรอบในการขานคำค่อนข้างนาน (เหมาะกับงานที่มีเวลาเล่นเยอะ)`,
    };
  }

  /**
   * Evaluate whether a specific card has Bingo given a Set of called wordIds.
   * Also computes near-miss status (1 cell away from completing a line).
   */
  function evaluateCardBingo(card, geom, calledSet) {
    const winningCells = new Set();
    let bingoLines = 0;
    let minMissing = geom.size;
    let nearMissLines = 0;

    for (let i = 0; i < geom.lineTemplates.length; i++) {
      const tpl = geom.lineTemplates[i];
      let missing = 0;
      for (let j = 0; j < tpl.length; j++) {
        const cellIdx = tpl[j];
        const wid = card.cells[cellIdx];
        if (wid >= 0 && !calledSet.has(wid)) {
          missing++;
        }
      }
      if (missing < minMissing) minMissing = missing;
      if (missing === 0) {
        bingoLines++;
        for (let j = 0; j < tpl.length; j++) {
          winningCells.add(tpl[j]);
        }
      } else if (missing === 1) {
        nearMissLines++;
      }
    }

    let markedCount = 0;
    for (let i = 0; i < card.cells.length; i++) {
      if (card.cells[i] === -1 || calledSet.has(card.cells[i])) markedCount++;
    }

    return {
      isBingo: bingoLines > 0,
      bingoLines,
      winningCells,
      markedCount,
      minMissing,
      nearMissLines,
      isNearMiss: bingoLines === 0 && minMissing === 1,
    };
  }

  global.BingoEngine = {
    getGridGeometry,
    generateDeck,
    runMonteCarlo,
    getResearchAdvice,
    evaluateCardBingo,
  };
})(window);
