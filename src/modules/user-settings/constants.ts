export const FITNESS_GOALS = [
  { key: 'muscle_gain', label: 'Muscle Gain', desc: 'Build size and strength' },
  { key: 'weight_loss', label: 'Fat Loss', desc: 'Lean out and cut' },
  { key: 'strength', label: 'Get Stronger', desc: 'Increase lift performance' },
  { key: 'endurance', label: 'Endurance', desc: 'Run faster and longer' },
  { key: 'general_fitness', label: 'General Fitness', desc: 'Stay active and healthy' },
  { key: 'mobility', label: 'Mobility', desc: 'Improve range of motion' },
];

export const ACTIVITY_LEVELS = [
  { key: 'sedentary', label: 'Sedentary', desc: 'Mostly desk work' },
  { key: 'lightly_active', label: 'Lightly Active', desc: '1 to 3 workouts per week' },
  { key: 'moderately_active', label: 'Moderately Active', desc: '3 to 5 workouts per week' },
  { key: 'very_active', label: 'Very Active', desc: '6 to 7 workouts per week' },
  { key: 'extra_active', label: 'Athlete', desc: 'Multiple sessions per day' },
];

export const GENDERS = [
  { key: 'male', label: 'Male' },
  { key: 'female', label: 'Female' },
  { key: 'non_binary', label: 'Non-binary' },
  { key: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export const UNIT_OPTIONS = [
  { key: 'kg', label: 'KG' },
  { key: 'lb', label: 'LB' },
] as const;

export const DEFAULT_PROFILE_FORM = {
  fullName: '',
  username: '',
  gender: '',
  fitnessGoal: 'general_fitness',
  activityLevel: 'moderately_active',
  heightCm: '',
  weight: '',
  age: '',
};
