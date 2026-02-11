export interface Category {
  id: string;
  name: string;
  description: string | null;
  mode: 'practice' | 'test' | 'official';
  time_limit_minutes: number | null;
  pass_percentage: number | null;
  icon: string | null;
  order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Option {
  id: string;
  text: string;
  image_base64: string | null;
  is_correct: boolean;
  order: number;
}

export interface Question {
  id: string;
  subcategory_id: string;
  text: string;
  image_base64: string | null;
  explanation_text: string | null;
  explanation_image_base64: string | null;
  options: Option[];
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface TestAttempt {
  id: string;
  user_id: string;
  category_id: string;
  mode: string;
  test_set_id: string | null;
  answers: UserAnswer[];
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  score_percentage: number;
  passed: boolean | null;
  time_spent_seconds: number;
  completed: boolean;
  started_at: string;
  completed_at: string | null;
}

export interface UserAnswer {
  question_id: string;
  selected_option_id: string;
  is_correct: boolean;
  time_spent_seconds: number;
}

export interface Bookmark {
  id: string;
  user_id: string;
  question_id: string;
  created_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  question_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface Report {
  id: string;
  user_id: string;
  question_id: string;
  reason: string;
  comment: string | null;
  status: string;
  admin_response: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface ProgressSummary {
  total_attempts: number;
  total_questions_answered: number;
  total_correct: number;
  accuracy_percentage: number;
  total_time_seconds: number;
  streak_days: number;
  category_stats: Record<string, { total: number; correct: number; attempts: number }>;
  weak_topics: Array<{ question_id: string; mastery_level: number; subcategory_name: string }>;
}
