import type {
  HealthGrade,
  McpTool,
  MultiTurnCostEstimate,
  ToolTokenBreakdown,
} from './types';

export declare function estimateTokens(text: string): number;
export declare function gradeTokenTax(totalTokens: number): HealthGrade;
export declare function gradeSingleTool(toolTokens: number): HealthGrade;
export declare function isToolReadOnlyLikely(tool: McpTool): boolean;
export declare function isToolDestructiveLikely(tool: McpTool): boolean;
export declare function estimateToolTokens(tool: McpTool, index: number): ToolTokenBreakdown;
export declare function calculateMultiTurnCost(totalTokens: number): MultiTurnCostEstimate;
