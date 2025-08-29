import React, { useState } from 'react';

const RegenerateModal = ({ isOpen, onClose, onRegenerate, storySummary }) => {
  const [notes, setNotes] = useState('');
  const [isRegenerating, setIsRegenerating] = useState(false);

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    try {
      await onRegenerate(notes);
      setNotes('');
      onClose();
    } catch (error) {
      console.error('Regeneration failed:', error);
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCancel = () => {
    setNotes('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '6px',
        padding: '24px',
        width: '90%',
        maxWidth: '500px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px'
        }}>
          <h3 style={{ margin: 0, color: '#172b4d' }}>
            Regenerate Story
          </h3>
          <button
            onClick={handleCancel}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '20px',
              cursor: 'pointer',
              color: '#5e6c84',
              padding: '4px'
            }}
          >
            ×
          </button>
        </div>

        {/* Story Summary */}
        <div style={{
          backgroundColor: '#f4f5f7',
          padding: '12px',
          borderRadius: '3px',
          marginBottom: '16px'
        }}>
          <div style={{ fontSize: '14px', color: '#5e6c84', marginBottom: '4px' }}>
            Current Story:
          </div>
          <div style={{ fontSize: '14px', color: '#172b4d', fontWeight: '500' }}>
            {storySummary}
          </div>
        </div>

        {/* Notes Input */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{
            display: 'block',
            marginBottom: '8px',
            fontWeight: '500',
            color: '#172b4d',
            fontSize: '14px'
          }}>
            Improvement Notes (Optional)
          </label>
          <div style={{
            fontSize: '12px',
            color: '#5e6c84',
            marginBottom: '8px'
          }}>
            Describe how you'd like to improve this story
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Make it more specific, add technical details, focus on user value..."
            rows={4}
            style={{
              width: '100%',
              padding: '12px',
              border: '1px solid #dfe1e6',
              borderRadius: '3px',
              fontSize: '14px',
              resize: 'vertical',
              fontFamily: 'inherit'
            }}
          />
        </div>

        {/* Buttons */}
        <div style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px'
        }}>
          <button
            onClick={handleCancel}
            disabled={isRegenerating}
            style={{
              padding: '8px 16px',
              border: '1px solid #dfe1e6',
              borderRadius: '3px',
              backgroundColor: 'white',
              color: '#5e6c84',
              fontSize: '14px',
              cursor: isRegenerating ? 'not-allowed' : 'pointer',
              opacity: isRegenerating ? 0.6 : 1
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleRegenerate}
            disabled={isRegenerating}
            style={{
              padding: '8px 16px',
              border: '1px solid #0052cc',
              borderRadius: '3px',
              backgroundColor: '#0052cc',
              color: 'white',
              fontSize: '14px',
              cursor: isRegenerating ? 'not-allowed' : 'pointer',
              opacity: isRegenerating ? 0.6 : 1
            }}
          >
            {isRegenerating ? 'Regenerating...' : 'Regenerate'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RegenerateModal;






