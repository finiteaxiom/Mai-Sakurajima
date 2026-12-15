const {
  MEMORY_CATEGORIES,
  MAX_LONG_TERM_MEMORIES,
  MAX_MEMORY_CORRECTIONS
} = require('../persistence/memory-limits');
const {
  normalizeMemoryText,
  memoryTextKey,
  canonicalizeMemoryKey,
  findMemoryMatch,
  normalizeEvidenceTrail,
  appendEvidenceTrail,
  resolveCanonicalFactConflicts
} = require('./memory-engine');
const {
  MAX_MEMORY_CANDIDATES_PER_REPLY
} = require('../chat/reply');
const {
  shouldStoreAsLongTermFact,
  hasStatementEvidence,
  extractExplicitMemoryCandidates
} = require('./memory-extractor');
const {
  memoryCandidateIsBlocked,
  normalizeMemoryCorrection
} = require('../life/shared-life');
const {
  normalizeTemporalMetadata
} = require('../life/life-hub');

function createMemoryService({
  getSettings,
  getMemoryState,
  makeLocalId,
  publicMemories,
  saveMemory
}) {
  function memoryKey(value) {
    return memoryTextKey(normalizeMemoryText(value));
  }

  function memoryLooksSensitive(value) {
    return /\bsk-[a-z0-9_-]+|api\s*key|密码|口令|验证码|身份证|银行卡|信用卡|私钥|助记词/i.test(value);
  }

  // Main 的长期事实写入边界：检查敏感性、用户修正与原话证据，再匹配已有事实。
  function mergeCandidateMemories(candidates, options = {}) {
    if ((!getSettings().deepseek.memoryEnabled && options.force !== true) || !Array.isArray(candidates)) {
      return { added: 0, updated: 0, skipped: 0 };
    }

    const now = new Date().toISOString();
    const sourceText = String(options.sourceText || '').trim();
    const manualSource = options.source === 'manual';
    const stats = { added: 0, updated: 0, skipped: 0 };
    for (const candidate of candidates.slice(0, MAX_MEMORY_CANDIDATES_PER_REPLY)) {
      const text = normalizeMemoryText(
        typeof candidate === 'string' ? candidate : candidate?.text
      );
      if (
        text.length < 3
        || memoryLooksSensitive(text)
        || (!manualSource && !shouldStoreAsLongTermFact({ ...(candidate || {}), text }))
        || (!manualSource && memoryCandidateIsBlocked({ ...candidate, text }, getMemoryState().memoryCorrections))
      ) {
        stats.skipped += 1;
        continue;
      }

      const evidence = String(candidate?.evidence || options.evidence || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 240);
      if (!manualSource && sourceText && !hasStatementEvidence(evidence, sourceText)) {
        stats.skipped += 1;
        continue;
      }
      if (!manualSource && !sourceText && options.allowUnverified !== true) {
        stats.skipped += 1;
        continue;
      }

      const textKey = memoryKey(text);
      const factsWithTextKeys = getMemoryState().facts.map((fact) => ({
        ...fact,
        _textKey: memoryKey(fact.text)
      }));
      const importance = Math.max(1, Math.min(5, Math.round(Number(candidate?.importance) || 3)));
      const category = MEMORY_CATEGORIES.has(candidate?.category) ? candidate.category : 'other';
      const confidence = manualSource
        ? 1
        : Math.max(0.55, Math.min(1, Number(candidate?.confidence) || 0.82));
      const temporal = normalizeTemporalMetadata({ ...(candidate || {}), text, evidence }, options.sourceCreatedAt || now);
      const semanticKey = canonicalizeMemoryKey(candidate?.key);
      const matched = findMemoryMatch(factsWithTextKeys, {
        ...(typeof candidate === 'object' && candidate ? candidate : {}),
        text,
        key: semanticKey,
        category
      }, textKey);
      const existing = matched
        ? getMemoryState().facts.find((fact) => fact.id === matched.id)
        : null;
      if (existing) {
        const existingTrail = normalizeEvidenceTrail(existing.evidenceTrail, {
          evidence: existing.evidence,
          sourceSessionId: existing.sourceSessionId,
          sourceMessageId: existing.sourceMessageId,
          sourceCreatedAt: existing.sourceCreatedAt,
          recordedAt: existing.updatedAt
        });
        const repeatsSameSource = Boolean(options.sourceMessageId) && existingTrail.some((item) => (
          item.sourceMessageId === String(options.sourceMessageId)
          && item.sourceSessionId === String(options.sourceSessionId || '')
        ));
        if (repeatsSameSource && existing.text !== text && semanticKey) {
          stats.skipped += 1;
          continue;
        }
        const changesSemanticValue = existing.text !== text && Boolean(semanticKey);
        const protectedManualMemory = !manualSource
          && changesSemanticValue
          && (existing.source === 'manual' || existing.pinned === true);
        if (protectedManualMemory) {
          stats.skipped += 1;
          continue;
        }
        const evidenceSource = {
          evidence,
          sourceSessionId: options.sourceSessionId,
          sourceMessageId: options.sourceMessageId,
          sourceCreatedAt: options.sourceCreatedAt || now,
          recordedAt: now
        };
        if (changesSemanticValue) {
          existing.history = [
            ...(Array.isArray(existing.history) ? existing.history : []),
            {
              text: existing.text,
              evidence: existing.evidence || '',
              sourceSessionId: existing.sourceSessionId || '',
              sourceMessageId: existing.sourceMessageId || '',
              sourceCreatedAt: existing.sourceCreatedAt || '',
              temporalStatus: 'historical',
              validFrom: existing.validFrom || '',
              validTo: now,
              cause: existing.cause || '',
              effect: existing.effect || '',
              confirmationCount: Math.max(1, Number(existing.confirmationCount) || 1),
              evidenceTrail: normalizeEvidenceTrail(existing.evidenceTrail, {
                evidence: existing.evidence,
                sourceSessionId: existing.sourceSessionId,
                sourceMessageId: existing.sourceMessageId,
                sourceCreatedAt: existing.sourceCreatedAt,
                recordedAt: existing.updatedAt
              }),
              replacedAt: now
            }
          ].slice(-12);
          existing.text = text;
          existing.confidence = confidence;
          existing.evidence = evidence;
          existing.evidenceTrail = normalizeEvidenceTrail([], evidenceSource);
          existing.confirmationCount = Math.max(1, existing.evidenceTrail.length);
          existing.sourceSessionId = String(options.sourceSessionId || '').slice(0, 120);
          existing.sourceMessageId = String(options.sourceMessageId || '').slice(0, 120);
          existing.sourceCreatedAt = options.sourceCreatedAt || now;
        } else {
          const appended = appendEvidenceTrail(existing.evidenceTrail, evidenceSource);
          existing.evidenceTrail = appended.trail;
          if (appended.added) {
            existing.confirmationCount = Math.max(1, Number(existing.confirmationCount) || 1) + 1;
            if (evidence) existing.evidence = evidence;
            if (options.sourceSessionId) existing.sourceSessionId = String(options.sourceSessionId).slice(0, 120);
            if (options.sourceMessageId) existing.sourceMessageId = String(options.sourceMessageId).slice(0, 120);
            if (options.sourceCreatedAt) existing.sourceCreatedAt = options.sourceCreatedAt;
          }
          existing.confidence = Math.max(Number(existing.confidence) || 0, confidence);
        }
        existing.updatedAt = now;
        existing.lastConfirmedAt = now;
        existing.importance = Math.max(Number(existing.importance) || 1, importance);
        existing.category = category === 'other' ? existing.category : category;
        existing.key = semanticKey || existing.key || '';
        existing.temporalStatus = temporal.status;
        existing.validFrom = changesSemanticValue ? temporal.validFrom : (temporal.validFrom || existing.validFrom || '');
        existing.validTo = temporal.validTo;
        existing.cause = temporal.cause;
        existing.effect = temporal.effect;
        if (manualSource) {
          existing.source = 'manual';
          existing.pinned = options.pinned === true || existing.pinned === true;
          existing.confidence = 1;
        }
        if (!changesSemanticValue && !semanticKey && text.length >= existing.text.length) {
          existing.text = text;
        }
        stats.updated += 1;
        continue;
      }

      getMemoryState().facts.push({
        id: makeLocalId('memory'),
        text,
        key: semanticKey,
        category,
        importance,
        pinned: options.pinned === true,
        source: options.source === 'manual' ? 'manual' : 'conversation',
        confidence,
        evidence,
        sourceSessionId: String(options.sourceSessionId || '').slice(0, 120),
        sourceMessageId: String(options.sourceMessageId || '').slice(0, 120),
        sourceCreatedAt: options.sourceCreatedAt || now,
        evidenceTrail: normalizeEvidenceTrail([], {
          evidence,
          sourceSessionId: options.sourceSessionId,
          sourceMessageId: options.sourceMessageId,
          sourceCreatedAt: options.sourceCreatedAt || now,
          recordedAt: now
        }),
        temporalStatus: temporal.status,
        validFrom: temporal.validFrom,
        validTo: temporal.validTo,
        cause: temporal.cause,
        effect: temporal.effect,
        confirmationCount: 1,
        history: [],
        useCount: 0,
        lastUsedAt: '',
        retrievalCount: 0,
        lastRetrievedAt: '',
        lastConfirmedAt: now,
        createdAt: now,
        updatedAt: now
      });
      stats.added += 1;
    }

    getMemoryState().facts = resolveCanonicalFactConflicts(publicMemories()).slice(0, MAX_LONG_TERM_MEMORIES);
    if (options.save !== false) saveMemory();
    return stats;
  }

  function rebuildMemoriesFromHistory(options = {}) {
    const total = { messages: 0, candidates: 0, added: 0, updated: 0, skipped: 0 };
    for (const session of getMemoryState().sessions) {
      for (const message of Array.isArray(session.messages) ? session.messages : []) {
        if (message?.role !== 'user' || message.contextSource === 'workspace') continue;
        total.messages += 1;
        const candidates = extractExplicitMemoryCandidates(message.content);
        total.candidates += candidates.length;
        if (!candidates.length) continue;
        const stats = mergeCandidateMemories(candidates, {
          force: true,
          sourceText: message.content,
          sourceSessionId: session.id,
          sourceMessageId: message.id,
          sourceCreatedAt: message.createdAt,
          save: false
        });
        total.added += stats.added;
        total.updated += stats.updated;
        total.skipped += stats.skipped;
      }
    }
    getMemoryState().memoryMeta = {
      ...(getMemoryState().memoryMeta || {}),
      lastRebuiltAt: new Date().toISOString(),
      lastRebuildMessageCount: total.messages
    };
    if (options.save !== false) saveMemory();
    return total;
  }

  function addOrUpdateMemory(input, memoryId = '') {
    const text = normalizeMemoryText(input?.text);
    if (text.length < 3) {
      throw new Error('长期记忆至少需要 3 个字。');
    }
    if (memoryLooksSensitive(text)) {
      throw new Error('这条内容看起来包含敏感信息，未保存到长期记忆。');
    }
    const now = new Date().toISOString();
    const category = MEMORY_CATEGORIES.has(input?.category) ? input.category : 'other';
    const importance = Math.max(1, Math.min(5, Math.round(Number(input?.importance) || 3)));
    const semanticKey = canonicalizeMemoryKey(input?.key);
    const pinned = input?.pinned === true;
    const temporal = normalizeTemporalMetadata({ ...input, text }, now);
    getMemoryState().memoryCorrections = (getMemoryState().memoryCorrections || []).filter((correction) => (
      !memoryCandidateIsBlocked({ text, key: semanticKey }, [correction])
    ));
    const existing = getMemoryState().facts.find((fact) => fact.id === String(memoryId || ''));
    if (existing) {
      if (existing.text !== text) {
        existing.history = [
          ...(Array.isArray(existing.history) ? existing.history : []),
          {
            text: existing.text,
            evidence: existing.evidence || '',
            temporalStatus: existing.temporalStatus || 'historical',
            validFrom: existing.validFrom || '',
             validTo: now,
             cause: existing.cause || '',
             effect: existing.effect || '',
             confirmationCount: Math.max(1, Number(existing.confirmationCount) || 1),
             evidenceTrail: normalizeEvidenceTrail(existing.evidenceTrail, {
               evidence: existing.evidence,
               sourceSessionId: existing.sourceSessionId,
               sourceMessageId: existing.sourceMessageId,
               sourceCreatedAt: existing.sourceCreatedAt,
               recordedAt: existing.updatedAt
             }),
             replacedAt: now
          }
        ].slice(-12);
      }
      existing.text = text;
      existing.key = semanticKey || existing.key || '';
      existing.category = category;
      existing.importance = importance;
      existing.pinned = typeof input?.pinned === 'boolean' ? input.pinned : existing.pinned === true;
      existing.source = 'manual';
      existing.confidence = 1;
      existing.evidence = '';
      existing.evidenceTrail = [];
      existing.temporalStatus = temporal.status;
      existing.validFrom = temporal.validFrom;
      existing.validTo = temporal.validTo;
      existing.cause = temporal.cause;
      existing.effect = temporal.effect;
      existing.confirmationCount = Math.max(1, Number(existing.confirmationCount) || 1) + 1;
      existing.lastConfirmedAt = now;
      existing.updatedAt = now;
    } else {
      mergeCandidateMemories(
        [{
          text,
          key: semanticKey,
          category,
          importance,
          temporalStatus: temporal.status,
          validFrom: temporal.validFrom,
          validTo: temporal.validTo,
          cause: temporal.cause,
          effect: temporal.effect
        }],
        { force: true, source: 'manual', pinned }
      );
      for (const fact of getMemoryState().facts) {
        if (
          memoryKey(fact.text) === memoryKey(text)
          || (semanticKey && canonicalizeMemoryKey(fact.key) === semanticKey)
        ) {
          fact.source = 'manual';
          fact.pinned = pinned;
          fact.lastConfirmedAt = now;
        }
      }
      saveMemory();
      return publicMemories();
    }
    saveMemory();
    return publicMemories();
  }

  // Keep one short-lived undo record in Main. Never overwrite a subsequent change.
  let pendingUndo, expiry;
  function forgetUndo() {
    clearTimeout(expiry);
    pendingUndo = null;
  }
  function fingerprint(state) {
    return require('node:crypto').createHash('sha256')
      .update(JSON.stringify([state.facts, state.memoryCorrections])).digest('hex');
  }
  function correctMemory(memoryId, action, input = {}) {
    const state = getMemoryState();
    if (action === 'undo') {
      const entry = pendingUndo;
      if (!entry || entry.before.id !== memoryId || entry.until <= Date.now() ||
          entry.state !== state || entry.after !== fingerprint(state))
        throw new Error('撤销已过期或记忆已变化，请刷新后查看。');
      const facts = state.facts;
      const corrections = state.memoryCorrections;
      state.facts = facts.filter(item => item.id !== memoryId);
      state.facts.splice(entry.index, 0, entry.before);
      state.memoryCorrections = entry.corrections;
      try { saveMemory(); } catch (error) {
        state.facts = facts;
        state.memoryCorrections = corrections;
        throw error;
      }
      forgetUndo();
      return publicMemories();
    }
    const index = state.facts.findIndex(item => item.id === memoryId);
    if (index < 0) throw new Error('找不到这条记忆，它可能已经被修改或删除。');
    const before = structuredClone(state.facts[index]);
    const corrections = state.memoryCorrections;
    const result = applyCorrection(memoryId, action, input);
    forgetUndo();
    pendingUndo = { state, index, before, corrections, after: fingerprint(state), until: Date.now() + 30000 };
    expiry = setTimeout(forgetUndo, 30000);
    expiry.unref();
    return result;
  }

  function applyCorrection(memoryId, action, input) {
    const fact = getMemoryState().facts.find((item) => item.id === String(memoryId || ''));
    if (!fact) throw new Error('找不到这条记忆，它可能已经被修改或删除。');
    const now = new Date().toISOString();
    if (action === 'visibility') {
      if (Object.hasOwn(input, 'quietUntil') && (!Number.isSafeInteger(input.quietUntil) ||
          input.quietUntil <= Date.now() || input.quietUntil > 8640000000000000))
        throw new Error('请选择将来的日期和时间。');
      const before = { ...fact };
      if (input.quietUntil) fact.quietUntil = input.quietUntil;
      if (typeof input.excludeReply === 'boolean') fact.excludeReply = input.excludeReply;
      if (typeof input.excludeReel === 'boolean') fact.excludeReel = input.excludeReel;
      if (typeof input.quiet === 'boolean') fact.quietUntil = input.quiet ? Date.now() + 86400000 : 0;
      try { saveMemory(); } catch (error) {
        getMemoryState().facts = getMemoryState().facts.map(f => f === fact ? before : f);
        throw error;
      }
      return publicMemories();
    }
    if (action === 'confirm') {
      fact.source = 'manual';
      fact.confidence = 1;
      fact.confirmationCount = Math.max(1, Number(fact.confirmationCount) || 1) + 1;
      fact.lastConfirmedAt = now;
      fact.updatedAt = now;
      saveMemory();
      return publicMemories();
    }
    if (action === 'update') {
      return addOrUpdateMemory({
        text: input?.text,
        key: fact.key,
        category: input?.category || fact.category,
        importance: input?.importance || fact.importance,
        pinned: typeof input?.pinned === 'boolean' ? input.pinned : fact.pinned
      }, fact.id);
    }
    if (action === 'reject' || action === 'delete') {
      getMemoryState().memoryCorrections = [
        ...(getMemoryState().memoryCorrections || []),
        normalizeMemoryCorrection({
          ...(action === 'delete' ? { deletedText: fact.text } : {
            targetKey: fact.key, targetText: fact.text, evidence: fact.evidence
          }),
          note: input?.note || '用户标记为误会，禁止再次自动写入。',
          createdAt: now
        })
      ].slice(-MAX_MEMORY_CORRECTIONS);
      getMemoryState().facts = getMemoryState().facts.filter((item) => item.id !== fact.id);
      saveMemory();
      return publicMemories();
    }
    throw new Error('不支持的记忆纠正操作。');
  }

  return {
    memoryLooksSensitive,
    mergeCandidateMemories,
    rebuildMemoriesFromHistory,
    addOrUpdateMemory,
    correctMemory
  };
}

module.exports = { createMemoryService };
