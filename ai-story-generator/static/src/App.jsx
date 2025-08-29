import React, { useState, useEffect } from 'react';
import { generateStories, saveDraft, loadDraft, publishDraft, deleteDraft, regenerateStory, reviewDraft } from './api.js';
import { validateDraft, validateStory, parseLabels } from './utils.js';
import StoryRow from './StoryRow.jsx';
import Pagination from './Pagination.jsx';
import BulkBar from './BulkBar.jsx';
import PublishSummary from './PublishSummary.jsx';
import ReviewTable from './ReviewTable.jsx';

function App() {
  // Epic type guard - check if this is an Epic issue
  const isEpic = true; // TODO: Replace with actual issue type check
  
  // State management
  const [formData, setFormData] = useState({
    epicName: '',
    contextText: '',
    personas: '',
    constraints: '',
    dod: ''
  });
  
  const [draft, setDraft] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  
  // Phase 5: Publish state
  const [publishResults, setPublishResults] = useState(null);
  const [showPublishSummary, setShowPublishSummary] = useState(false);
  
  // Phase 6: Single story regeneration state
  const [regeneratingStoryIndex, setRegeneratingStoryIndex] = useState(null);
  
  // Phase 7: Review state
  const [showReviewMode, setShowReviewMode] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  
  const storiesPerPage = 5;
  const epicKey = 'DEMO-123'; // TODO: Get from actual issue context
  const siteUrl = 'your-site'; // TODO: Get from actual site context

  // Load draft on component mount
  useEffect(() => {
    loadExistingDraft();
  }, []);

  // Validate draft whenever it changes
  useEffect(() => {
    if (draft) {
      const validation = validateDraft(draft);
      setValidationErrors(validation.errors);
    }
  }, [draft]);

  const loadExistingDraft = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await loadDraft(epicKey);
      if (result.ok && result.draft) {
        setDraft(result.draft);
        setCurrentPage(1);
      }
    } catch (err) {
      setError('Failed to load draft: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateDraft = async () => {
    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const result = await generateStories(formData);
      
      if (result.ok) {
        setDraft(result.draft);
        setCurrentPage(1);
        setIsDirty(true);
        setSuccessMessage('Draft generated successfully!');
      } else {
        setError(result.error || 'Failed to generate stories');
      }
    } catch (err) {
      setError('Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const result = await saveDraft(epicKey, draft);
      if (result.ok) {
        setIsDirty(false);
        setSuccessMessage('Draft saved successfully!');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(result.error || 'Failed to save draft');
      }
    } catch (err) {
      setError('Failed to save draft: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!draft) return;
    
    const confirmed = window.confirm(
      'This will overwrite your current draft. Are you sure you want to continue?'
    );
    
    if (confirmed) {
      await handleGenerateDraft();
    }
  };

  // Phase 7: Review draft
  const handleReviewDraft = async () => {
    if (!draft) return;
    
    setReviewLoading(true);
    setError(null);
    
    try {
      const result = await reviewDraft(draft);
      
      if (result.ok) {
        // Add accepted property to each review based on AI recommendation
        const reviewsWithAcceptance = result.reviews.map(review => ({
          ...review,
          accepted: review.recommendation === 'accept'
        }));
        
        setReviews(reviewsWithAcceptance);
        setShowReviewMode(true);
      } else {
        setError(result.error || 'Failed to review draft');
      }
    } catch (err) {
      setError('Failed to review draft: ' + err.message);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleAcceptToggle = (storyIndex) => {
    setReviews(prevReviews => 
      prevReviews.map(review => 
        review.storyIndex === storyIndex 
          ? { ...review, accepted: !review.accepted }
          : review
      )
    );
  };

  const handleAcceptAll = () => {
    setReviews(prevReviews => 
      prevReviews.map(review => ({ ...review, accepted: true }))
    );
  };

  const handleRejectAll = () => {
    setReviews(prevReviews => 
      prevReviews.map(review => ({ ...review, accepted: false }))
    );
  };

  const handleReviewRegenerateStory = async (storyIndex) => {
    // Close review mode and go back to editor for regeneration
    setShowReviewMode(false);
    setCurrentPage(Math.floor(storyIndex / storiesPerPage) + 1);
    
    // Trigger regeneration for the specific story
    await handleSingleStoryRegenerate(storyIndex, 'Improve this story based on AI review feedback');
  };

  const handlePublish = async () => {
    if (!draft) return;
    
    // If in review mode, only publish accepted stories
    let storiesToPublish = draft.stories;
    if (showReviewMode && reviews.length > 0) {
      const acceptedStoryIndices = reviews
        .filter(review => review.accepted)
        .map(review => review.storyIndex);
      
      storiesToPublish = draft.stories.filter((_, index) => 
        acceptedStoryIndices.includes(index)
      );
      
      if (storiesToPublish.length === 0) {
        setError('No stories selected for publishing. Please accept at least one story.');
        return;
      }
    }
    
    const confirmed = window.confirm(
      `Publish ${storiesToPublish.length} story${storiesToPublish.length !== 1 ? 'ies' : ''} to Jira? This cannot be undone.`
    );
    
    if (!confirmed) return;
    
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    
    try {
      // Create a filtered draft with only accepted stories
      const filteredDraft = {
        ...draft,
        stories: storiesToPublish
      };
      
      const result = await publishDraft(epicKey, filteredDraft);
      
      if (result.ok) {
        setPublishResults(result.results);
        setShowPublishSummary(true);
        setIsDirty(false);
        setShowReviewMode(false); // Exit review mode
      } else {
        setError(result.error || 'Failed to publish stories');
      }
    } catch (err) {
      setError('Failed to publish stories: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToEditor = () => {
    setShowPublishSummary(false);
    setPublishResults(null);
  };

  const handleBackFromReview = () => {
    setShowReviewMode(false);
    setReviews([]);
  };

  // Phase 6: Single story regeneration
  const handleSingleStoryRegenerate = async (storyIndex, notes) => {
    if (!draft || storyIndex < 0 || storyIndex >= draft.stories.length) return;
    
    setRegeneratingStoryIndex(storyIndex);
    setError(null);
    
    try {
      const currentStory = draft.stories[storyIndex];
      const epicContext = `${draft.epic.name}: ${draft.epic.summary}`;
      
      const result = await regenerateStory(epicKey, currentStory, notes, epicContext);
      
      if (result.ok) {
        // Replace the story in the draft
        const newDraft = {
          ...draft,
          stories: [...draft.stories]
        };
        newDraft.stories[storyIndex] = result.regeneratedStory;
        
        setDraft(newDraft);
        setIsDirty(true);
        
        // Auto-save the updated draft
        try {
          await saveDraft(epicKey, newDraft);
          setIsDirty(false);
          setSuccessMessage('Story regenerated and saved successfully!');
          setTimeout(() => setSuccessMessage(null), 3000);
        } catch (saveError) {
          console.error('Failed to auto-save after regeneration:', saveError);
          // Don't show error to user since regeneration succeeded
        }
      } else {
        setError(result.error || 'Failed to regenerate story');
      }
    } catch (err) {
      setError('Failed to regenerate story: ' + err.message);
    } finally {
      setRegeneratingStoryIndex(null);
    }
  };

  const handleStoryUpdate = (index, updatedStory) => {
    const newDraft = {
      ...draft,
      stories: [...draft.stories]
    };
    newDraft.stories[index] = updatedStory;
    setDraft(newDraft);
    setIsDirty(true);
  };

  const handleStoryDuplicate = (index) => {
    const storyToDuplicate = draft.stories[index];
    const newDraft = {
      ...draft,
      stories: [...draft.stories, { ...storyToDuplicate }]
    };
    setDraft(newDraft);
    setIsDirty(true);
  };

  const handleStoryDelete = (index) => {
    const confirmed = window.confirm('Are you sure you want to delete this story?');
    if (confirmed) {
      const newDraft = {
        ...draft,
        stories: draft.stories.filter((_, i) => i !== index)
      };
      setDraft(newDraft);
      setIsDirty(true);
      
      // Adjust current page if needed
      const totalPages = Math.ceil(newDraft.stories.length / storiesPerPage);
      if (currentPage > totalPages && totalPages > 0) {
        setCurrentPage(totalPages);
      }
    }
  };

  const handleBulkApplyPriority = (priority) => {
    const startIndex = (currentPage - 1) * storiesPerPage;
    const endIndex = startIndex + storiesPerPage;
    const visibleStories = draft.stories.slice(startIndex, endIndex);
    
    const newDraft = {
      ...draft,
      stories: draft.stories.map((story, index) => {
        if (index >= startIndex && index < endIndex) {
          return { ...story, priority };
        }
        return story;
      })
    };
    
    setDraft(newDraft);
    setIsDirty(true);
  };

  const handleBulkAppendLabel = (label) => {
    const startIndex = (currentPage - 1) * storiesPerPage;
    const endIndex = startIndex + storiesPerPage;
    
    const newDraft = {
      ...draft,
      stories: draft.stories.map((story, index) => {
        if (index >= startIndex && index < endIndex) {
          const newLabels = [...(story.labels || []), label];
          return { ...story, labels: newLabels };
        }
        return story;
      })
    };
    
    setDraft(newDraft);
    setIsDirty(true);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Calculate pagination
  const totalPages = draft ? Math.ceil(draft.stories.length / storiesPerPage) : 0;
  const startIndex = (currentPage - 1) * storiesPerPage;
  const endIndex = startIndex + storiesPerPage;
  const visibleStories = draft ? draft.stories.slice(startIndex, endIndex) : [];

  if (!isEpic) {
    return (
      <div style={{ padding: '16px', color: '#5e6c84' }}>
        Open an Epic to use AI Story Generator.
      </div>
    );
  }

  // Show publish summary if available
  if (showPublishSummary && publishResults) {
    return (
      <div style={{ 
        padding: '16px', 
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        backgroundColor: '#f4f5f7',
        minHeight: '100vh'
      }}>
        <PublishSummary
          results={publishResults}
          summary={publishResults.summary || { total: publishResults.length, successful: 0, failed: 0 }}
          onBackToEditor={handleBackToEditor}
          siteUrl={siteUrl}
        />
      </div>
    );
  }

  // Show review mode if active
  if (showReviewMode) {
    return (
      <div style={{ 
        padding: '16px', 
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        backgroundColor: '#f4f5f7',
        minHeight: '100vh'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px'
        }}>
          <h2 style={{ margin: 0, color: '#172b4d' }}>
            Review Stories Before Publishing
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleBackFromReview}
              style={{
                padding: '8px 16px',
                border: '1px solid #dfe1e6',
                borderRadius: '3px',
                backgroundColor: 'white',
                color: '#5e6c84',
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              Back to Editor
            </button>
            <button
              onClick={handlePublish}
              disabled={loading || reviews.filter(r => r.accepted).length === 0}
              style={{
                padding: '8px 16px',
                border: '1px solid #0052cc',
                borderRadius: '3px',
                backgroundColor: reviews.filter(r => r.accepted).length > 0 ? '#0052cc' : '#f4f5f7',
                color: reviews.filter(r => r.accepted).length > 0 ? 'white' : '#5e6c84',
                fontSize: '14px',
                cursor: reviews.filter(r => r.accepted).length > 0 ? 'pointer' : 'not-allowed'
              }}
            >
              {loading ? 'Publishing...' : `Publish ${reviews.filter(r => r.accepted).length} Stories`}
            </button>
          </div>
        </div>

        {error && (
          <div style={{
            backgroundColor: '#ffebe6',
            border: '1px solid #ff8b73',
            borderRadius: '3px',
            padding: '12px',
            marginBottom: '16px',
            color: '#de350b'
          }}>
            <strong>Error:</strong> {error}
          </div>
        )}

        <ReviewTable
          reviews={reviews}
          onAcceptToggle={handleAcceptToggle}
          onAcceptAll={handleAcceptAll}
          onRejectAll={handleRejectAll}
          onRegenerateStory={handleReviewRegenerateStory}
        />
      </div>
    );
  }

  return (
    <div style={{ 
      padding: '16px', 
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      backgroundColor: '#f4f5f7',
      minHeight: '100vh'
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '3px',
        padding: '16px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        marginBottom: '16px'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px'
        }}>
          <div>
            <div style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#172b4d',
              marginBottom: '4px'
            }}>
              AI Story Generator
            </div>
            <div style={{
              color: '#5e6c84',
              fontSize: '14px'
            }}>
              Generate and edit user stories from Epic descriptions
            </div>
          </div>
          
          {draft && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleRegenerate}
                disabled={loading}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #dfe1e6',
                  borderRadius: '3px',
                  backgroundColor: 'white',
                  color: '#5e6c84',
                  fontSize: '14px',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                Regenerate All
              </button>
              <button
                onClick={handleSaveDraft}
                disabled={loading || !isDirty}
                style={{
                  padding: '6px 12px',
                  border: '1px solid #36b37e',
                  borderRadius: '3px',
                  backgroundColor: isDirty ? '#36b37e' : '#f4f5f7',
                  color: isDirty ? 'white' : '#5e6c84',
                  fontSize: '14px',
                  cursor: (loading || !isDirty) ? 'not-allowed' : 'pointer'
                }}
              >
                {isDirty ? 'Save Draft*' : 'Saved'}
              </button>
            </div>
          )}
        </div>

        {/* Success/Error Messages */}
        {successMessage && (
          <div style={{
            backgroundColor: '#e3fcef',
            border: '1px solid #36b37e',
            borderRadius: '3px',
            padding: '12px',
            marginBottom: '16px',
            color: '#006644'
          }}>
            {successMessage}
          </div>
        )}

        {error && (
          <div style={{
            backgroundColor: '#ffebe6',
            border: '1px solid #ff8b73',
            borderRadius: '3px',
            padding: '12px',
            marginBottom: '16px',
            color: '#de350b'
          }}>
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Generate Form (show if no draft) */}
        {!draft && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Epic Name *
              </label>
              <input
                type="text"
                value={formData.epicName}
                onChange={(e) => handleInputChange('epicName', e.target.value)}
                placeholder="Enter epic name"
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #dfe1e6',
                  borderRadius: '3px',
                  fontSize: '14px'
                }}
              />
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Context
              </label>
              <textarea
                value={formData.contextText}
                onChange={(e) => handleInputChange('contextText', e.target.value)}
                placeholder="Describe the epic context and background"
                rows={3}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #dfe1e6',
                  borderRadius: '3px',
                  fontSize: '14px',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Personas
              </label>
              <textarea
                value={formData.personas}
                onChange={(e) => handleInputChange('personas', e.target.value)}
                placeholder="Describe the target users/personas"
                rows={2}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #dfe1e6',
                  borderRadius: '3px',
                  fontSize: '14px',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Constraints
              </label>
              <textarea
                value={formData.constraints}
                onChange={(e) => handleInputChange('constraints', e.target.value)}
                placeholder="List any technical or business constraints"
                rows={2}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #dfe1e6',
                  borderRadius: '3px',
                  fontSize: '14px',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Definition of Done
              </label>
              <textarea
                value={formData.dod}
                onChange={(e) => handleInputChange('dod', e.target.value)}
                placeholder="Define what 'done' means for this epic"
                rows={2}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #dfe1e6',
                  borderRadius: '3px',
                  fontSize: '14px',
                  resize: 'vertical'
                }}
              />
            </div>

            <button
              onClick={handleGenerateDraft}
              disabled={loading || !formData.epicName.trim()}
              style={{
                backgroundColor: loading ? '#deebff' : '#0052cc',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '3px',
                fontSize: '14px',
                fontWeight: '500',
                cursor: (loading || !formData.epicName.trim()) ? 'not-allowed' : 'pointer',
                opacity: (loading || !formData.epicName.trim()) ? 0.7 : 1
              }}
            >
              {loading ? 'Generating...' : 'Generate Draft'}
            </button>
          </div>
        )}

        {/* Draft Editor */}
        {draft && (
          <div>
            {/* Epic Summary */}
            <div style={{ 
              backgroundColor: '#f4f5f7', 
              padding: '12px', 
              borderRadius: '3px', 
              marginBottom: '16px' 
            }}>
              <h4 style={{ margin: '0 0 8px 0', color: '#172b4d' }}>
                Epic: {draft.epic.name}
              </h4>
              <p style={{ margin: '0 0 8px 0', color: '#5e6c84' }}>
                {draft.epic.summary}
              </p>
              {draft.epic.labels.length > 0 && (
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {draft.epic.labels.map((label, index) => (
                    <span key={index} style={{
                      backgroundColor: '#deebff',
                      color: '#0747a6',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}>
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Validation Errors */}
            {validationErrors.length > 0 && (
              <div style={{
                backgroundColor: '#ffebe6',
                border: '1px solid #ff8b73',
                borderRadius: '3px',
                padding: '12px',
                marginBottom: '16px'
              }}>
                <div style={{ fontWeight: '500', color: '#de350b', marginBottom: '8px' }}>
                  Validation Errors ({validationErrors.length}):
                </div>
                <ul style={{ margin: '0', paddingLeft: '20px', color: '#de350b' }}>
                  {validationErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Stories Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px'
            }}>
              <h4 style={{ margin: '0', color: '#172b4d' }}>
                Stories ({draft.stories.length})
              </h4>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleReviewDraft}
                  disabled={reviewLoading || validationErrors.length > 0}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid #ff8b00',
                    borderRadius: '3px',
                    backgroundColor: validationErrors.length > 0 ? '#f4f5f7' : '#ff8b00',
                    color: validationErrors.length > 0 ? '#5e6c84' : 'white',
                    fontSize: '14px',
                    cursor: validationErrors.length > 0 ? 'not-allowed' : 'pointer'
                  }}
                >
                  {reviewLoading ? 'Reviewing...' : 'Review Stories'}
                </button>
                <button
                  onClick={handlePublish}
                  disabled={validationErrors.length > 0 || loading}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid #0052cc',
                    borderRadius: '3px',
                    backgroundColor: validationErrors.length > 0 ? '#f4f5f7' : '#0052cc',
                    color: validationErrors.length > 0 ? '#5e6c84' : 'white',
                    fontSize: '14px',
                    cursor: validationErrors.length > 0 ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loading ? 'Publishing...' : 'Continue to Publish'}
                </button>
              </div>
            </div>

            {/* Bulk Actions */}
            <BulkBar
              visibleStories={visibleStories}
              onApplyPriority={handleBulkApplyPriority}
              onAppendLabel={handleBulkAppendLabel}
            />

            {/* Stories List */}
            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#5e6c84' }}>
                Loading...
              </div>
            ) : (
              <div>
                {visibleStories.map((story, index) => {
                  const globalIndex = startIndex + index;
                  const storyValidation = validateStory(story);
                  const isRegenerating = regeneratingStoryIndex === globalIndex;
                  
                  return (
                    <StoryRow
                      key={globalIndex}
                      story={story}
                      index={globalIndex}
                      onUpdate={handleStoryUpdate}
                      onDuplicate={handleStoryDuplicate}
                      onDelete={handleStoryDelete}
                      onRegenerate={handleSingleStoryRegenerate}
                      validationErrors={storyValidation.errors}
                      isRegenerating={isRegenerating}
                    />
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
