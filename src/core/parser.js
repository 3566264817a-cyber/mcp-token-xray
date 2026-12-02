/**
 * JSON parser with exact 1-based line & column AST location tracking.
 * Supports:
 * 1) MCP tools/list JSON-RPC response ({ jsonrpc, result: { tools: [...] } })
 * 2) Plain object ({ tools: [...] })
 * 3) Raw array of tool objects ([ { name, description, inputSchema } ])
 * 4) IDE mcp_config.json ({ mcpServers: { ... } })
 */

/**
 * Parse JSON text into an AST with exact line/column spans for every node.
 * @param {string} source
 */
export function parseJsonWithLocations(source) {
  let i = 0;
  let line = 1;
  let col = 1;
  const len = source.length;

  function peek() {
    return source[i];
  }

  function next() {
    const ch = source[i++];
    if (ch === '\n') {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
    return ch;
  }

  function skipWhitespace() {
    while (i < len) {
      const ch = source[i];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        next();
      } else {
        break;
      }
    }
  }

  function parseString() {
    const startLine = line;
    const startCol = col;
    const startOffset = i;
    next(); // opening "
    let raw = '';
    while (i < len) {
      const ch = next();
      if (ch === '"') {
        break;
      }
      if (ch === '\\') {
        const esc = next();
        raw += '\\' + esc;
      } else {
        raw += ch;
      }
    }
    const endLine = line;
    const endCol = col;
    const value = JSON.parse('"' + raw + '"');
    return {
      type: 'string',
      value,
      startLine,
      startCol,
      endLine,
      endCol,
      startOffset,
      endOffset: i,
    };
  }

  function parseLiteral() {
    const startLine = line;
    const startCol = col;
    const startOffset = i;
    while (i < len && !/[\s,\]}]/.test(source[i])) {
      next();
    }
    const raw = source.slice(startOffset, i);
    const value = JSON.parse(raw);
    return {
      type: typeof value,
      value,
      startLine,
      startCol,
      endLine: line,
      endCol: col,
      startOffset,
      endOffset: i,
    };
  }

  function parseArray() {
    const startLine = line;
    const startCol = col;
    const startOffset = i;
    next(); // [
    const items = [];
    skipWhitespace();
    if (peek() === ']') {
      next();
      return {
        type: 'array',
        items,
        startLine,
        startCol,
        endLine: line,
        endCol: col,
        startOffset,
        endOffset: i,
      };
    }
    while (i < len) {
      skipWhitespace();
      items.push(parseValue());
      skipWhitespace();
      if (peek() === ',') {
        next();
      } else if (peek() === ']') {
        next();
        break;
      } else {
        break;
      }
    }
    return {
      type: 'array',
      items,
      startLine,
      startCol,
      endLine: line,
      endCol: col,
      startOffset,
      endOffset: i,
    };
  }

  function parseObject() {
    const startLine = line;
    const startCol = col;
    const startOffset = i;
    next(); // {
    const props = {};
    skipWhitespace();
    if (peek() === '}') {
      next();
      return {
        type: 'object',
        props,
        startLine,
        startCol,
        endLine: line,
        endCol: col,
        startOffset,
        endOffset: i,
      };
    }
    while (i < len) {
      skipWhitespace();
      const keyNode = parseString();
      skipWhitespace();
      if (peek() === ':') next();
      skipWhitespace();
      const valNode = parseValue();
      props[keyNode.value] = {
        key: keyNode,
        value: valNode,
      };
      skipWhitespace();
      if (peek() === ',') {
        next();
      } else if (peek() === '}') {
        next();
        break;
      } else {
        break;
      }
    }
    return {
      type: 'object',
      props,
      startLine,
      startCol,
      endLine: line,
      endCol: col,
      startOffset,
      endOffset: i,
    };
  }

  function parseValue() {
    skipWhitespace();
    const ch = peek();
    if (ch === '{') return parseObject();
    if (ch === '[') return parseArray();
    if (ch === '"') return parseString();
    return parseLiteral();
  }

  return parseValue();
}

/**
 * Look up a node inside the parsed JSON AST using a path array of keys/indices.
 * @param {any} ast
 * @param {Array<string | number>} segments
 */
export function resolveAstNode(ast, segments) {
  let curr = ast;
  for (const seg of segments) {
    if (!curr) return null;
    if (typeof seg === 'number' && curr.type === 'array') {
      curr = curr.items[seg] || null;
    } else if (typeof seg === 'string' && curr.type === 'object') {
      curr = curr.props[seg]?.value || null;
    } else {
      return null;
    }
  }
  return curr;
}

/**
 * Build a reproducible EvidenceLocation with exact 1-based line number and context lines.
 * @param {string[]} sourceLines
 * @param {any} node
 * @param {string} fieldPath e.g. "schema.tools[0].description"
 * @param {string} matchedText
 * @param {string} fullFieldValue
 */
export function buildEvidenceLocation(sourceLines, node, fieldPath, matchedText, fullFieldValue) {
  const line = node?.startLine || 1;
  const column = node?.startCol || 1;
  const safeLine = Math.max(1, Math.min(line, sourceLines.length));

  // Build concise snippet around the match inside the field value
  let snippet = '';
  if (typeof fullFieldValue === 'string' && matchedText) {
    const idx = fullFieldValue.toLowerCase().indexOf(matchedText.toLowerCase());
    if (idx !== -1) {
      const start = Math.max(0, idx - 48);
      const end = Math.min(fullFieldValue.length, idx + matchedText.length + 64);
      const prefix = start > 0 ? '…' : '';
      const suffix = end < fullFieldValue.length ? '…' : '';
      snippet = `${prefix}${fullFieldValue.slice(start, end).replace(/\r?\n/g, ' \\n ')}${suffix}`;
    }
  }
  if (!snippet) {
    snippet = (sourceLines[safeLine - 1] || '').trim().slice(0, 160);
  }

  const startCtx = Math.max(1, safeLine - 2);
  const endCtx = Math.min(sourceLines.length, safeLine + 2);
  const contextLines = [];
  for (let ln = startCtx; ln <= endCtx; ln++) {
    contextLines.push({
      lineNumber: ln,
      text: sourceLines[ln - 1] ?? '',
      isMatchLine: ln === safeLine,
    });
  }

  return {
    path: `${fieldPath}:L${safeLine}`,
    fieldPath,
    line: safeLine,
    column,
    matchedText,
    snippet,
    contextLines,
  };
}

/**
 * Parse raw JSON string or object into normalized MCP tools + server config + AST location index.
 * @param {string | Record<string, any> | any[]} rawInput
 * @param {{ fallbackServerName?: string }} [options]
 */
export function parseMcpInput(rawInput, options = {}) {
  let parsedObj;
  let formattedSource;

  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      throw new Error('输入内容为空，请粘贴 MCP tools/list JSON 或 mcp_config.json。');
    }
    try {
      parsedObj = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`JSON 解析失败：${msg}`);
    }
    // Preserve exact line layout if user provided multi-line JSON; pretty-print single-line minified JSON
    formattedSource = trimmed.includes('\n') ? trimmed : JSON.stringify(parsedObj, null, 2);
  } else if (rawInput && typeof rawInput === 'object') {
    parsedObj = rawInput;
    formattedSource = JSON.stringify(parsedObj, null, 2);
  } else {
    throw new Error('无效的输入类型：需要 JSON 字符串或对象。');
  }

  const ast = parseJsonWithLocations(formattedSource);
  const sourceLines = formattedSource.split(/\r?\n/);

  let inputFormat = 'mcp_tools_object';
  let serverName = options.fallbackServerName || 'Custom MCP Server';
  /** @type {Array<{ tool: any, astSegments: Array<string | number> }>} */
  const toolEntries = [];
  /** @type {Array<{ name: string, config: any, astSegments: Array<string | number> }>} */
  const configEntries = [];

  if (Array.isArray(parsedObj)) {
    inputFormat = 'mcp_tools_array';
    parsedObj.forEach((tool, idx) => {
      if (tool && typeof tool === 'object' && typeof tool.name === 'string') {
        toolEntries.push({ tool, astSegments: [idx] });
      }
    });
  } else if (parsedObj && typeof parsedObj === 'object') {
    if (typeof parsedObj.serverName === 'string' && parsedObj.serverName.trim()) {
      serverName = parsedObj.serverName.trim();
    } else if (typeof parsedObj.name === 'string' && parsedObj.name.trim()) {
      serverName = parsedObj.name.trim();
    }

    if (Array.isArray(parsedObj.result?.tools)) {
      inputFormat = 'mcp_tools_list_rpc';
      parsedObj.result.tools.forEach((tool, idx) => {
        if (tool && typeof tool === 'object' && typeof tool.name === 'string') {
          toolEntries.push({ tool, astSegments: ['result', 'tools', idx] });
        }
      });
    } else if (Array.isArray(parsedObj.tools)) {
      inputFormat = 'mcp_tools_object';
      parsedObj.tools.forEach((tool, idx) => {
        if (tool && typeof tool === 'object' && typeof tool.name === 'string') {
          toolEntries.push({ tool, astSegments: ['tools', idx] });
        }
      });
    } else if (parsedObj.mcpServers && typeof parsedObj.mcpServers === 'object') {
      inputFormat = 'mcp_config_json';
      const serverKeys = Object.keys(parsedObj.mcpServers);
      if (serverKeys.length > 0 && serverName === 'Custom MCP Server') {
        serverName =
          serverKeys.length === 1
            ? `mcp_config (${serverKeys[0]})`
            : `mcp_config (${serverKeys.length} servers)`;
      }
      for (const key of serverKeys) {
        const srv = parsedObj.mcpServers[key];
        if (!srv || typeof srv !== 'object') continue;
        configEntries.push({
          name: key,
          config: srv,
          astSegments: ['mcpServers', key],
        });
        if (Array.isArray(srv.tools)) {
          srv.tools.forEach((tool, idx) => {
            if (tool && typeof tool === 'object' && typeof tool.name === 'string') {
              toolEntries.push({
                tool,
                astSegments: ['mcpServers', key, 'tools', idx],
              });
            }
          });
        }
      }
    } else if (typeof parsedObj.name === 'string' && ('description' in parsedObj || 'inputSchema' in parsedObj)) {
      inputFormat = 'mcp_tools_object';
      toolEntries.push({ tool: parsedObj, astSegments: [] });
    } else {
      throw new Error(
        '未识别的 MCP JSON 结构：请提供 tools/list 响应（含 result.tools 或 tools 数组）或 mcp_config.json（含 mcpServers）。'
      );
    }
  }

  return {
    serverName,
    inputFormat,
    formattedSource,
    sourceLines,
    ast,
    toolEntries,
    configEntries,
  };
}
