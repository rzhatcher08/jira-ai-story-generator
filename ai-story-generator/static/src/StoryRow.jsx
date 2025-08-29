import React, { useState } from 'react';
import { parseLabels, acToTextarea, acFromTextarea, clampPoints, validateStory } from './utils.js';
import RegenerateModal from './RegenerateModal.jsx';

const StoryRow = ({ 
  story, 
  index, 
  onUpdate, 
  onDuplicate, 
  onDelete, 
  onRegenerate,
  validationErrors = [],
  isRegenerating = false
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [localStory, setLocalStory] = useState({
    ...story,
    labels: Array.isArray(story.labels) ? story.labels.join(', ') : '',
    acceptance_criteria: acToTextarea(story.acceptance_criteria || [])
  });
  const [showAC, setShowAC] = useState(false);
  const [showRegenerateModal, setShowRegenerateModal] = useState(false);

  const handleSave = () => {
    const updatedStory = {
      ...localStory,
      labels: parseLabels(localStory.labels),
      acceptance_criteria: acFromTextarea(localStory.acceptance_criteria),
      story_points_hint: clampPoints(localStory.story_points_hint)
    };
    
    onUpdate(index, updatedStory);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setLocalStory({
      ...story,
      labels: Array.isArray(story.labels) ? story.labels.join(', ') : '',
      acceptance_criteria: acToTextarea(story.acceptance_criteria || [])
    });
    setIsEditing(false);
  };

  const handleRegenerate = async (notes) => {
    await onRegenerate(index, notes);
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'Critical': return '#de350b';
      case 'High': return '#ff5630';
      case 'Medium': return '#ff8b00';
      case 'Low': return '#36b37e';
      default: return '#5e6c84';
    }
  };

  const hasErrors = validationErrors.length > 0;

  return (
    <>
      <div style={{
        backgroundColor: 'white',
        border: `1px solid ${hasErrors ? '#ff5630' : '#dfe1e6'}`,
        borderRadius: '3px',
        padding: '12px',
        marginBottom: '8px',
        position: 'relative',
        opacity: isRegenerating ? 0.6 : 1
      }}>
        {hasErrors && (
          <div style={{
            position: 'absolute',
            top: '4px',
            right: '4px',
            backgroundColor: '#ffebe6',
            color: '#de350b',
            padding: '2px 6px',
            borderRadius: '10px',
            fontSize: '11px',
            fontWeight: '500'
          }}>
            {validationErrors.length} error{validationErrors.length > 1 ? 's' : ''}
          </div>
        )}

        {isRegenerating && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            padding: '8px 16px',
            borderRadius: '20px',
            fontSize: '12px',
            color: '#0052cc',
            fontWeight: '500',
            zIndex: 10
          }}>
            Regenerating...
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px' }}>
          {/* Left Column - Summary and AC */}
          <div style={{ flex: 1 }}>
            {isEditing ? (
              <div style={{ marginBottom: '8px' }}>
                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                  Summary *
                </label>
                <input
                  type="text"
                  value={localStory.summary}
                  onChange={(e) => setLocalStory(prev => ({ ...prev, summary: e.target.value }))}
                  maxLength={255}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #dfe1e6',
                    borderRadius: '3px',
                    fontSize: '14px'
                  }}
                />
                <div style={{ fontSize: '12px', color: '#5e6c84', marginTop: '2px' }}>
                  {localStory.summary.length}/255 characters
                </div>
              </div>
            ) : (
              <h5 style={{ margin: '0 0 8px 0', color: '#172b4d' }}>
                {story.summary}
              </h5>
            )}

            {/* Acceptance Criteria */}
            <div>
              <button
                onClick={() => setShowAC(!showAC)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#0052cc',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  padding: '0',
                  marginBottom: '4px'
                }}
              >
                AC ({story.acceptance_criteria?.length || 0})
              </button>
              
              {showAC && (
                <div style={{ marginTop: '8px' }}>
                  {isEditing ? (
                    <div>
                      <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                        Acceptance Criteria (one per line)
                      </label>
                      <textarea
                        value={localStory.acceptance_criteria}
                        onChange={(e) => setLocalStory(prev => ({ ...prev, acceptance_criteria: e.target.value }))}
                        rows={4}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          border: '1px solid #dfe1e6',
                          borderRadius: '3px',
                          fontSize: '14px',
                          resize: 'vertical'
                        }}
                      />
                    </div>
                  ) : (
                    <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px', color: '#5e6c84' }}>
                      {story.acceptance_criteria?.map((ac, acIndex) => (
                        <li key={acIndex}>{ac}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Priority, Points, Labels, Actions */}
          <div style={{ width: '200px' }}>
            {/* Priority */}
            <div style={{ marginBottom: '8px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Priority
              </label>
              {isEditing ? (
                <select
                  value={localStory.priority}
                  onChange={(e) => setLocalStory(prev => ({ ...prev, priority: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #dfe1e6',
                    borderRadius: '3px',
                    fontSize: '14px'
                  }}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              ) : (
                <span style={{
                  backgroundColor: getPriorityColor(story.priority),
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}>
                  {story.priority}
                </span>
              )}
            </div>

            {/* Story Points */}
            <div style={{ marginBottom: '8px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Story Points
              </label>
              {isEditing ? (
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={localStory.story_points_hint || ''}
                  onChange={(e) => setLocalStory(prev => ({ ...prev, story_points_hint: e.target.value }))}
                  placeholder="1-8"
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #dfe1e6',
                    borderRadius: '3px',
                    fontSize: '14px'
                  }}
                />
              ) : (
                story.story_points_hint && (
                  <span style={{
                    backgroundColor: '#e3fcef',
                    color: '#006644',
                    padding: '4px 8px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: '500'
                  }}>
                    {story.story_points_hint} pts
                  </span>
                )
              )}
            </div>

            {/* Labels */}
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: '#172b4d' }}>
                Labels
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={localStory.labels}
                  onChange={(e) => setLocalStory(prev => ({ ...prev, labels: e.target.value }))}
                  placeholder="comma, separated, labels"
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    border: '1px solid #dfe1e6',
                    borderRadius: '3px',
                    fontSize: '14px'
                  }}
                />
              ) : (
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {story.labels?.map((label, labelIndex) => (
                    <span key={labelIndex} style={{
                      backgroundColor: '#f4f5f7',
                      color: '#5e6c84',
                      padding: '2px 6px',
                      borderRadius: '10px',
                      fontSize: '11px'
                    }}>
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {isEditing ? (
                <>
                  <button
                    onClick={handleSave}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #36b37e',
                      borderRadius: '3px',
                      backgroundColor: '#36b37e',
                      color: 'white',
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    Save
                  </button>
                  <button
                    onClick={handleCancel}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #dfe1e6',
                      borderRadius: '3px',
                      backgroundColor: 'white',
                      color: '#5e6c84',
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setIsEditing(true)}
                    disabled={isRegenerating}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #0052cc',
                      borderRadius: '3px',
                      backgroundColor: '#0052cc',
                      color: 'white',
                      fontSize: '12px',
                      cursor: isRegenerating ? 'not-allowed' : 'pointer',
                      opacity: isRegenerating ? 0.6 : 1
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setShowRegenerateModal(true)}
                    disabled={isRegenerating}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #ff8b00',
                      borderRadius: '3px',
                      backgroundColor: '#ff8b00',
                      color: 'white',
                      fontSize: '12px',
                      cursor: isRegenerating ? 'not-allowed' : 'pointer',
                      opacity: isRegenerating ? 0.6 : 1
                    }}
                    title="Regenerate with AI"
                  >
                    🔄
                  </button>
                  <button
                    onClick={() => onDuplicate(index)}
                    disabled={isRegenerating}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #dfe1e6',
                      borderRadius: '3px',
                      backgroundColor: 'white',
                      color: '#5e6c84',
                      fontSize: '12px',
                      cursor: isRegenerating ? 'not-allowed' : 'pointer',
                      opacity: isRegenerating ? 0.6 : 1
                    }}
                  >
                    Copy
                  </button>
                  <button
                    onClick={() => onDelete(index)}
                    disabled={isRegenerating}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #ff5630',
                      borderRadius: '3px',
                      backgroundColor: '#ff5630',
                      color: 'white',
                      fontSize: '12px',
                      cursor: isRegenerating ? 'not-allowed' : 'pointer',
                      opacity: isRegenerating ? 0.6 : 1
                    }}
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Regenerate Modal */}
      <RegenerateModal
        isOpen={showRegenerateModal}
        onClose={() => setShowRegenerateModal(false)}
        onRegenerate={handleRegenerate}
        storySummary={story.summary}
      />
    </>
  );
};

export default StoryRow;
