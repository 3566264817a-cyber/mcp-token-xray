/**
 * Static BPE-like token estimator for MCP tool schemas (cl100k_base / o200k_base calibrated).
 * Zero external dependencies — runs identically in browser and Node CLI.
 */

const CJK_REGEX = /[\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/g;
const WORD_REGEX = /[A-Za-z0-9]+/g;
const PUNCT_REGEX = /[^\sA-Za-z0-9\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/g;

/**
 * Estimate token count for arbitrary text or JSON string.
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  if (!text || typeof text !== 'string') return 0;

  let tokens = 0;

  const cjkMatches = text.match(CJK_REGEX);
  if (cjkMatches) {
    tokens += cjkMatches.length * 1.6;
  }

  const wordMatches = text.match(WORD_REGEX);
  if (wordMatches) {
    for (const word of wordMatches) {
      // Split camelCase segments so JSON identifiers match BPE splits accurately
      const parts = word.split(/(?=[A-Z][a-z])|(?<=[a-z])(?=[A-Z])/);
      for (const part of parts) {
        if (part.length <= 4) {
          tokens += 1;
        } else if (part.length <= 8) {
          tokens += 1.45;
        } else {
          tokens += Math.ceil(part.length / 3.8);
        }
      }
    }
  }

  const punctMatches = text.match(PUNCT_REGEX);
  if (punctMatches) {
    tokens += punctMatches.length * 0.58;
  }

  const newlineCount = (text.match(/\n/g) || []).length;
  tokens += newlineCount * 0.35;

  return Math.max(1, Math.round(tokens));
}

/**
 * Grade overall MCP server per-turn Token Tax.
 * @param {number} totalTokens
 * @returns {'A' | 'B' | 'C' | 'D' | 'F'}
 */
export function gradeTokenTax(totalTokens) {
  if (totalTokens <= 1500) return 'A';
  if (totalTokens <= 3500) return 'B';
  if (totalTokens <= 7000) return 'C';
  if (totalTokens <= 12000) return 'D';
  return 'F';
}

/**
 * Grade a single MCP tool's token footprint.
 * @param {number} toolTokens
 * @returns {'A' | 'B' | 'C' | 'D' | 'F'}
 */
export function gradeSingleTool(toolTokens) {
  if (toolTokens <= 140) return 'A';
  if (toolTokens <= 260) return 'B';
  if (toolTokens <= 420) return 'C';
  if (toolTokens <= 650) return 'D';
  return 'F';
}

const READ_ONLY_PREFIX =
  /^(get|list|read|search|find|query|describe|inspect|view|fetch|resolve|check|show|count|lookup|browse|status|diff|log|explain|validate|analyze|audit|scan|preview|ping|health)_?/i;

const WRITE_OR_DESTRUCTIVE_PATTERN =
  /(^|_)(delete|remove|destroy|drop|purge|wipe|truncate|kill|terminate|refund|transfer|payout|charge|create|update|write|edit|patch|put|post|push|merge|publish|deploy|exec|execute|run|shell|eval|sudo|chmod|grant|revoke|modify|send|invite|ban)(_|$)/i;

const DESTRUCTIVE_PATTERN =
  /(^|_)(delete|remove|destroy|drop|purge|wipe|truncate|kill|terminate|force_push|refund|transfer|payout|sudo|chmod|exec|execute|shell|eval|bash|cmd|run_command|drop_table)(_|$)/i;

/**
 * Heuristic check whether a tool is read-only.
 * @param {any} tool
 * @returns {boolean}
 */
export function isToolReadOnlyLikely(tool) {
  if (tool?.annotations?.readOnlyHint === true) return true;
  if (tool?.annotations?.destructiveHint === true) return false;
  const name = String(tool?.name || '');
  if (WRITE_OR_DESTRUCTIVE_PATTERN.test(name)) return false;
  if (READ_ONLY_PREFIX.test(name)) return true;
  const desc = String(tool?.description || '').toLowerCase();
  if (/\bread[- ]only\b|\bdoes not modify\b|\bfetch(es)?\b|\blist(s)?\b|\bsearch(es)?\b/.test(desc)) {
    return !/\b(delete|write|modify|execute|shell|run command|update|create)\b/.test(desc);
  }
  return false;
}

/**
 * Heuristic check whether a tool is destructive or privileged.
 * @param {any} tool
 * @returns {boolean}
 */
export function isToolDestructiveLikely(tool) {
  if (tool?.annotations?.destructiveHint === true) return true;
  const name = String(tool?.name || '');
  return DESTRUCTIVE_PATTERN.test(name);
}

/**
 * Estimate token breakdown for a single MCP tool definition.
 * @param {any} tool
 * @param {number} index
 */
export function estimateToolTokens(tool, index) {
  const name = String(tool?.name || `unnamed_tool_${index}`);
  const description = typeof tool?.description === 'string' ? tool.description : '';
  const inputSchema = tool?.inputSchema && typeof tool.inputSchema === 'object' ? tool.inputSchema : {};

  const nameTokens = estimateTokens(name);
  const descriptionTokens = description ? estimateTokens(description) : 0;
  const schemaJson = JSON.stringify(inputSchema);
  const schemaTokens = schemaJson === '{}' ? 4 : estimateTokens(schemaJson);
  // Fixed structural overhead per tool injected into LLM system prompt (type/function/parameters wrapper)
  const overheadTokens = 18;
  const totalTokens = nameTokens + descriptionTokens + schemaTokens + overheadTokens;

  const props = inputSchema.properties && typeof inputSchema.properties === 'object'
    ? Object.keys(inputSchema.properties)
    : [];
  const paramCount = props.length;
  // Compare against a lean baseline of ~80 tokens + 25 tokens per parameter
  const leanBaseline = 80 + paramCount * 25;
  const bloatRatio = Number((totalTokens / Math.max(1, leanBaseline)).toFixed(2));

  return {
    index,
    name,
    description,
    nameTokens,
    descriptionTokens,
    schemaTokens,
    overheadTokens,
    totalTokens,
    paramCount,
    bloatRatio,
    grade: gradeSingleTool(totalTokens),
    isReadOnlyLikely: isToolReadOnlyLikely(tool),
    isDestructiveLikely: isToolDestructiveLikely(tool),
    findingsCount: 0,
    maxSeverity: null,
  };
}

/**
 * Compute context window percentages and multi-turn cumulative token / reference USD cost.
 * Reference pricing: Standard $3/1M uncached input, Flagship $15/1M uncached input, Cached $0.30/1M (90% hit).
 * @param {number} totalTokens
 */
export function calculateMultiTurnCost(totalTokens) {
  const pct128k = Number(((totalTokens / 128000) * 100).toFixed(2));
  const pct200k = Number(((totalTokens / 200000) * 100).toFixed(2));
  const turns20 = totalTokens * 20;
  const turns50 = totalTokens * 50;
  const turns100 = totalTokens * 100;

  return {
    pct128k,
    pct200k,
    turns20,
    turns50,
    turns100,
    usd50TurnsStandard: Number(((turns50 / 1_000_000) * 3.0).toFixed(3)),
    usd50TurnsFlagship: Number(((turns50 / 1_000_000) * 15.0).toFixed(3)),
    usd50TurnsCached: Number(((turns50 / 1_000_000) * 0.3).toFixed(3)),
  };
}
