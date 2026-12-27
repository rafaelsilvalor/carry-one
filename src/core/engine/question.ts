/** The skills of docs/game-rules.md that can be drawn. A new skill starts here. */
export type SkillTag =
  | 'add_1d'
  | 'add_2d_1d'
  | 'add_no_carry_2d'
  | 'add_carry_2d'
  | 'add_3d_1d'
  | 'add_3d_2d'
  | 'add_no_carry_3d'
  | 'add_carry_3d'
  | 'sub_1d'
  | 'sub_2d_1d'
  | 'sub_3d_1d'
  | 'sub_no_borrow_2d'
  | 'sub_borrow_2d'
  | 'sub_3d_2d'
  | 'sub_no_borrow_3d'
  | 'sub_borrow_round'
  | 'sub_borrow_3d'
  | 'mul_table_2_5'
  | 'mul_table_6_9'
  | 'mul_table_10_12'
  | 'mul_2d_1d'
  | 'mul_near_base_2d'
  | 'mul_2d_2d'
  | 'div_table'
  | 'div_exact_2d_1d'
  | 'div_exact_3d_1d';

/** Two numbers and the sign between them. */
export interface OperationPrompt {
  kind: 'operation';
  operator: 'add' | 'subtract' | 'multiply' | 'divide';
  left: number;
  right: number;
}

/** What appears. A formula or a chart will be another `kind`, joined with `|`. */
export type Prompt = OperationPrompt;

/** What is right. Another way of being right will be another `kind`, joined with `|`. */
export type AnswerSpec = { kind: 'exact_number'; value: number };

export interface Question {
  skillTag: SkillTag;
  prompt: Prompt;
  answerSpec: AnswerSpec;
}

/** A translation key and its values: the core never returns text. */
export interface Message {
  key: string;
  values: Record<string, number>;
}

// No default case on purpose: a new kind stops compiling until it is handled.
export function describePrompt(prompt: Prompt): Message {
  switch (prompt.kind) {
    case 'operation':
      return { key: `prompt.${prompt.operator}`, values: { left: prompt.left, right: prompt.right } };
  }
}
