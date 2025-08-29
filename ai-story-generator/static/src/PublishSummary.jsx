import React from 'react';

const PublishSummary = ({ results, summary, onBackToEditor, siteUrl }) => {
  const successfulStories = results.filter(r => r.success);
  const failedStories = results.filter(r => !r.success);

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '3px',
      padding: '16px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px',
        paddingBottom: '12px',
        borderBottom: '1px solid #dfe1e6'
      }}>
        <div>
          <h3 style={{ margin: '0 0 4px 0', color: '#172b4d' }}>
            Publish Complete
          </h3>
          <div style={{ color: '#5e6c84', fontSize: '14px' }}>
            {summary.successful} of {summary.total} stories published successfully
          </div>
        </div>
        <button
          onClick={onBackToEditor}
          style={{
            padding: '6px 12px',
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
      </div>

      {/* Success Summary */}
      {successfulStories.length > 0 && (
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ 
            margin: '0 0 12px 0', 
            color: '#36b37e',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{ fontSize: '16px' }}>✓</span>
            Successfully Published ({successfulStories.length})
          </h4>
          <div style={{
            backgroundColor: '#f4f5f7',
            border: '1px solid #dfe1e6',
            borderRadius: '3px',
            padding: '12px'
          }}>
            {successfulStories.map((story, index) => (
              <div key={index} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: index < successfulStories.length - 1 ? '1px solid #dfe1e6' : 'none'
              }}>
                <div style={{ flex: 1 }}>
                  <a
                    href={`https://${siteUrl}.atlassian.net/browse/${story.key}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: '#0052cc',
                      textDecoration: 'none',
                      fontWeight: '500',
                      fontSize: '14px'
                    }}
                  >
                    {story.key}
                  </a>
                  <div style={{ color: '#5e6c84', fontSize: '13px', marginTop: '2px' }}>
                    {story.summary}
                  </div>
                </div>
                <span style={{
                  backgroundColor: '#e3fcef',
                  color: '#006644',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}>
                  Created
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Failed Stories */}
      {failedStories.length > 0 && (
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ 
            margin: '0 0 12px 0', 
            color: '#de350b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{ fontSize: '16px' }}>✗</span>
            Failed to Publish ({failedStories.length})
          </h4>
          <div style={{
            backgroundColor: '#ffebe6',
            border: '1px solid #ff8b73',
            borderRadius: '3px',
            padding: '12px'
          }}>
            {failedStories.map((story, index) => (
              <div key={index} style={{
                padding: '8px 0',
                borderBottom: index < failedStories.length - 1 ? '1px solid #ff8b73' : 'none'
              }}>
                <div style={{ fontWeight: '500', color: '#de350b', marginBottom: '4px' }}>
                  {story.summary}
                </div>
                <div style={{ color: '#de350b', fontSize: '13px' }}>
                  Error: {story.error}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div style={{
        backgroundColor: '#f4f5f7',
        borderRadius: '3px',
        padding: '12px',
        marginTop: '16px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
          <span style={{ color: '#5e6c84' }}>Total Stories:</span>
          <span style={{ fontWeight: '500', color: '#172b4d' }}>{summary.total}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginTop: '4px' }}>
          <span style={{ color: '#36b37e' }}>Successfully Published:</span>
          <span style={{ fontWeight: '500', color: '#36b37e' }}>{summary.successful}</span>
        </div>
        {summary.failed > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginTop: '4px' }}>
            <span style={{ color: '#de350b' }}>Failed:</span>
            <span style={{ fontWeight: '500', color: '#de350b' }}>{summary.failed}</span>
          </div>
        )}
      </div>

      {/* Next Steps */}
      <div style={{
        marginTop: '16px',
        padding: '12px',
        backgroundColor: '#deebff',
        borderRadius: '3px',
        border: '1px solid #b3d4ff'
      }}>
        <div style={{ fontWeight: '500', color: '#0747a6', marginBottom: '4px' }}>
          Next Steps:
        </div>
        <ul style={{ margin: '0', paddingLeft: '20px', color: '#0747a6', fontSize: '14px' }}>
          <li>Review the created stories in Jira</li>
          <li>Add any additional details or attachments</li>
          <li>Move stories to appropriate sprints or backlogs</li>
          {failedStories.length > 0 && (
            <li>Fix any failed stories and try publishing again</li>
          )}
        </ul>
      </div>
    </div>
  );
};

export default PublishSummary;






