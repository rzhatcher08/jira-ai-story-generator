import React, { useState } from 'react';

const BulkBar = ({ visibleStories, onApplyPriority, onAppendLabel }) => {
  const [priority, setPriority] = useState('Medium');
  const [label, setLabel] = useState('');

  const handleApplyPriority = () => {
    if (visibleStories.length > 0) {
      onApplyPriority(priority);
    }
  };

  const handleAppendLabel = () => {
    if (label.trim() && visibleStories.length > 0) {
      onAppendLabel(label.trim());
      setLabel('');
    }
  };

  if (visibleStories.length === 0) return null;

  return (
    <div style={{
      backgroundColor: '#f4f5f7',
      border: '1px solid #dfe1e6',
      borderRadius: '3px',
      padding: '12px',
      marginBottom: '12px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      flexWrap: 'wrap'
    }}>
      <span style={{ color: '#5e6c84', fontSize: '14px', fontWeight: '500' }}>
        Bulk Actions ({visibleStories.length} stories):
      </span>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          style={{
            padding: '4px 8px',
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
        <button
          onClick={handleApplyPriority}
          style={{
            padding: '4px 8px',
            border: '1px solid #0052cc',
            borderRadius: '3px',
            backgroundColor: '#0052cc',
            color: 'white',
            fontSize: '12px',
            cursor: 'pointer'
          }}
        >
          Apply Priority
        </button>
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Enter label"
          style={{
            padding: '4px 8px',
            border: '1px solid #dfe1e6',
            borderRadius: '3px',
            fontSize: '14px',
            width: '120px'
          }}
        />
        <button
          onClick={handleAppendLabel}
          disabled={!label.trim()}
          style={{
            padding: '4px 8px',
            border: '1px solid #36b37e',
            borderRadius: '3px',
            backgroundColor: label.trim() ? '#36b37e' : '#f4f5f7',
            color: label.trim() ? 'white' : '#5e6c84',
            fontSize: '12px',
            cursor: label.trim() ? 'pointer' : 'not-allowed'
          }}
        >
          Append Label
        </button>
      </div>
    </div>
  );
};

export default BulkBar;






