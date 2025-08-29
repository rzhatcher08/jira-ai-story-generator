// Utility helper functions for data validation and transformation

// Parse labels from comma-separated string
export const parseLabels = (input) => {
  if (!input || typeof input !== 'string') return [];
  
  return input
    .split(',')
    .map(label => label.trim().toLowerCase().replace(/\s+/g, '-'))
    .filter(label => label.length > 0)
    .filter((label, index, arr) => arr.indexOf(label) === index); // dedupe
};

// Convert acceptance criteria array to textarea string
export const acToTextarea = (ac) => {
  if (!Array.isArray(ac)) return '';
  return ac.join('\n');
};

// Convert textarea string to acceptance criteria array
export const acFromTextarea = (value) => {
  if (!value || typeof value !== 'string') return [];
  
  return value
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .slice(0, 10); // max 10 acceptance criteria
};

// Clamp story points to valid range
export const clampPoints = (n) => {
  if (n === null || n === undefined || n === '') return null;
  const num = parseInt(n, 10);
  if (isNaN(num)) return null;
  if (num < 1) return 1;
  if (num > 8) return 8;
  return num;
};

// Validate a single story
export const validateStory = (story) => {
  const errors = [];
  
  // Summary validation
  if (!story.summary || story.summary.trim().length === 0) {
    errors.push('Summary is required');
  } else if (story.summary.length > 255) {
    errors.push('Summary must be 255 characters or less');
  }
  
  // Priority validation
  const validPriorities = ['Low', 'Medium', 'High', 'Critical'];
  if (!validPriorities.includes(story.priority)) {
    errors.push('Priority must be one of: Low, Medium, High, Critical');
  }
  
  // Story points validation
  if (story.story_points_hint !== null && story.story_points_hint !== undefined) {
    const points = clampPoints(story.story_points_hint);
    if (points === null) {
      errors.push('Story points must be a number between 1 and 8');
    }
  }
  
  // Acceptance criteria validation
  if (!Array.isArray(story.acceptance_criteria)) {
    errors.push('Acceptance criteria must be an array');
  } else if (story.acceptance_criteria.length === 0) {
    errors.push('At least one acceptance criterion is required');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
};

// Validate entire draft
export const validateDraft = (draft) => {
  const errors = [];
  
  if (!draft || !draft.stories) {
    errors.push('Invalid draft structure');
    return { valid: false, errors };
  }
  
  if (draft.stories.length === 0) {
    errors.push('Draft must contain at least one story');
  }
  
  if (draft.stories.length > 25) {
    errors.push('Draft cannot contain more than 25 stories');
  }
  
  // Validate each story
  draft.stories.forEach((story, index) => {
    const storyValidation = validateStory(story);
    if (!storyValidation.valid) {
      errors.push(`Story ${index + 1}: ${storyValidation.errors.join(', ')}`);
    }
  });
  
  return {
    valid: errors.length === 0,
    errors
  };
};

