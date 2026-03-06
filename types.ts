
export interface Topic {
  id: string;
  title: string;
  description: string;
}

export interface ScriptScene {
  timestamp: string;
  title: string;
  content: string;
  imagePrompt: string;
  imageUrl?: string;
}

export interface ScriptResult {
  topic: string;
  fullScript: string;
  scenes: ScriptScene[];
  sources: { title: string; uri: string }[];
}

export enum AppStep {
  INITIAL,
  TOPIC_GENERATION,
  TOPIC_SELECTION,
  SCRIPT_GENERATION,
  FINAL_RESULT
}
