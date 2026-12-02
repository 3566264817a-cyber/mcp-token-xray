import type { EvidenceLocation, InputFormat, McpServerConfigEntry, McpTool } from './types';

export interface ParsedToolEntry {
  tool: McpTool;
  astSegments: Array<string | number>;
}

export interface ParsedConfigEntry {
  name: string;
  config: McpServerConfigEntry;
  astSegments: Array<string | number>;
}

export interface ParsedMcpInput {
  serverName: string;
  inputFormat: InputFormat;
  formattedSource: string;
  sourceLines: string[];
  ast: unknown;
  toolEntries: ParsedToolEntry[];
  configEntries: ParsedConfigEntry[];
}

export declare function parseJsonWithLocations(source: string): unknown;
export declare function resolveAstNode(ast: unknown, segments: Array<string | number>): unknown;
export declare function buildEvidenceLocation(
  sourceLines: string[],
  node: unknown,
  fieldPath: string,
  matchedText: string,
  fullFieldValue: string
): EvidenceLocation;
export declare function parseMcpInput(
  rawInput: string | Record<string, unknown> | unknown[],
  options?: { fallbackServerName?: string }
): ParsedMcpInput;
