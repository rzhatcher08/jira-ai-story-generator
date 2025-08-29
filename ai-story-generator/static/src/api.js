// API client functions for communicating with the Forge backend
import { invoke } from '@forge/bridge';

// Generate stories using AI
export const generateStories = async (formData) => {
  return await invoke('generateStories', {
    epicKey: 'DEMO-123', // TODO: Get from actual issue context
    epicName: formData.epicName,
    contextText: formData.contextText,
    personas: formData.personas,
    constraints: formData.constraints,
    dod: formData.dod
  });
};

// Save draft to storage
export const saveDraft = async (epicKey, draft) => {
  return await invoke('saveDraft', {
    epicKey,
    draft
  });
};

// Load draft from storage
export const loadDraft = async (epicKey) => {
  return await invoke('loadDraft', {
    epicKey
  });
};

// Publish draft to Jira
export const publishDraft = async (epicKey, draft) => {
  return await invoke('publishDraft', {
    epicKey,
    draft
  });
};

// Delete draft from storage
export const deleteDraft = async (epicKey) => {
  return await invoke('deleteDraft', {
    epicKey
  });
};

// Regenerate a single story using AI
export const regenerateStory = async (epicKey, currentStory, notes, epicContext) => {
  return await invoke('regenerateStory', {
    epicKey,
    currentStory,
    notes,
    epicContext
  });
};

// Review draft using AI
export const reviewDraft = async (draft) => {
  return await invoke('reviewDraft', {
    draft
  });
};
