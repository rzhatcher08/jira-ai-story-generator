import React, { useState } from 'react';

const ReviewTable = ({ 
  reviews, 
  onAcceptToggle, 
  onAcceptAll, 
  onRejectAll, 
  onRegenerateStory,
  filter = 'all' // 'all', 'accepted', 'rejected'
}) => {
  const [hoveredRow, setHoveredRow] = useState(null);

  const filteredReviews = reviews.filter(review => {
    if (filter === 'all') return true;
    if (filter === 'accepted') return review.accepted;
    if (filter === 'rejected') return !review.accepted;
    return true;
  });

  const acceptedCount = reviews.filter(r => r.accepted).length;
  const rejectedCount = reviews.filter(r => !r.accepted).length;

  const getScoreColor = (score) => {
    if (score >= 8) return '#36b37e'; // Green
    if (score >= 6) return '#ff8b00'; // Orange
    return '#de350b'; // Red
  };

  const getScoreLabel = (score) => {
    if (score >= 9) return 'Excellent';
    if (score >= 7) return 'Good';
    if (score >= 5) return 'Acceptable';
    if (score >= 3) return 'Needs Work';
    return 'Poor';
  };

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '6px',
      padding: '20px',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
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
            AI Review Results
          </h3>
          <div style={{ color: '#5e6c84', fontSize: '14px' }}>
            {acceptedCount} accepted, {rejectedCount} rejected
          </div>
        </div>
        
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={onAcceptAll}
            style={{
              padding: '6px 12px',
              border: '1px solid #36b37e',
              borderRadius: '3px',
              backgroundColor: '#36b37e',
              color: 'white',
              fontSize: '14px',
              cursor: 'pointer'
            }}
          >
            Accept All
          </button>
          <button
            onClick={onRejectAll}
            style={{
              padding: '6px 12px',
              border: '1px solid #ff5630',
              borderRadius: '3px',
              backgroundColor: '#ff5630',
              color: 'white',
              fontSize: '14px',
              cursor: 'pointer'
            }}
          >
            Reject All
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{
        display: 'flex',
        gap: '4px',
        marginBottom: '16px',
        borderBottom: '1px solid #dfe1e6'
      }}>
        <button
          onClick={() => window.location.reload()} // Simple way to reset filter
          style={{
            padding: '8px 16px',
            border: 'none',
            backgroundColor: filter === 'all' ? '#0052cc' : 'transparent',
            color: filter === 'all' ? 'white' : '#5e6c84',
            fontSize: '14px',
            cursor: 'pointer',
            borderRadius: '3px 3px 0 0'
          }}
        >
          All ({reviews.length})
        </button>
        <button
          onClick={() => window.location.reload()} // Simple way to reset filter
          style={{
            padding: '8px 16px',
            border: 'none',
            backgroundColor: filter === 'accepted' ? '#36b37e' : 'transparent',
            color: filter === 'accepted' ? 'white' : '#5e6c84',
            fontSize: '14px',
            cursor: 'pointer',
            borderRadius: '3px 3px 0 0'
          }}
        >
          Accepted ({acceptedCount})
        </button>
        <button
          onClick={() => window.location.reload()} // Simple way to reset filter
          style={{
            padding: '8px 16px',
            border: 'none',
            backgroundColor: filter === 'rejected' ? '#ff5630' : 'transparent',
            color: filter === 'rejected' ? 'white' : '#5e6c84',
            fontSize: '14px',
            cursor: 'pointer',
            borderRadius: '3px 3px 0 0'
          }}
        >
          Rejected ({rejectedCount})
        </button>
      </div>

      {/* Review Table */}
      <div style={{
        border: '1px solid #dfe1e6',
        borderRadius: '3px',
        overflow: 'hidden'
      }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: '14px'
        }}>
          <thead>
            <tr style={{
              backgroundColor: '#f4f5f7',
              borderBottom: '1px solid #dfe1e6'
            }}>
              <th style={{
                padding: '12px',
                textAlign: 'left',
                fontWeight: '600',
                color: '#172b4d',
                borderRight: '1px solid #dfe1e6'
              }}>
                Story Summary
              </th>
              <th style={{
                padding: '12px',
                textAlign: 'left',
                fontWeight: '600',
                color: '#172b4d',
                borderRight: '1px solid #dfe1e6',
                width: '200px'
              }}>
                AI Feedback
              </th>
              <th style={{
                padding: '12px',
                textAlign: 'center',
                fontWeight: '600',
                color: '#172b4d',
                borderRight: '1px solid #dfe1e6',
                width: '100px'
              }}>
                Score
              </th>
              <th style={{
                padding: '12px',
                textAlign: 'center',
                fontWeight: '600',
                color: '#172b4d',
                borderRight: '1px solid #dfe1e6',
                width: '120px'
              }}>
                Status
              </th>
              <th style={{
                padding: '12px',
                textAlign: 'center',
                fontWeight: '600',
                color: '#172b4d',
                width: '100px'
              }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredReviews.map((review, index) => (
              <tr
                key={index}
                style={{
                  borderBottom: '1px solid #dfe1e6',
                  backgroundColor: hoveredRow === index ? '#f8f9fa' : 'white'
                }}
                onMouseEnter={() => setHoveredRow(index)}
                onMouseLeave={() => setHoveredRow(null)}
              >
                <td style={{
                  padding: '12px',
                  borderRight: '1px solid #dfe1e6',
                  verticalAlign: 'top'
                }}>
                  <div style={{
                    fontWeight: '500',
                    color: '#172b4d',
                    marginBottom: '4px'
                  }}>
                    {review.summary}
                  </div>
                </td>
                <td style={{
                  padding: '12px',
                  borderRight: '1px solid #dfe1e6',
                  verticalAlign: 'top'
                }}>
                  <div style={{
                    color: '#5e6c84',
                    lineHeight: '1.4',
                    maxHeight: '60px',
                    overflow: 'hidden',
                    position: 'relative'
                  }}>
                    {review.feedback}
                    {review.feedback.length > 100 && (
                      <div style={{
                        position: 'absolute',
                        bottom: '0',
                        right: '0',
                        background: 'linear-gradient(transparent, white)',
                        width: '20px',
                        height: '20px'
                      }} />
                    )}
                  </div>
                  {review.feedback.length > 100 && (
                    <div style={{
                      fontSize: '12px',
                      color: '#0052cc',
                      marginTop: '4px',
                      cursor: 'pointer'
                    }}>
                      Show more
                    </div>
                  )}
                </td>
                <td style={{
                  padding: '12px',
                  borderRight: '1px solid #dfe1e6',
                  textAlign: 'center',
                  verticalAlign: 'top'
                }}>
                  <div style={{
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px'
                  }}>
                    <span style={{
                      backgroundColor: getScoreColor(review.score),
                      color: 'white',
                      padding: '4px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}>
                      {review.score}/10
                    </span>
                    <span style={{
                      fontSize: '11px',
                      color: '#5e6c84'
                    }}>
                      {getScoreLabel(review.score)}
                    </span>
                  </div>
                </td>
                <td style={{
                  padding: '12px',
                  borderRight: '1px solid #dfe1e6',
                  textAlign: 'center',
                  verticalAlign: 'top'
                }}>
                  <button
                    onClick={() => onAcceptToggle(review.storyIndex)}
                    style={{
                      padding: '6px 12px',
                      border: '1px solid',
                      borderRadius: '3px',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      backgroundColor: review.accepted ? '#36b37e' : 'white',
                      color: review.accepted ? 'white' : '#36b37e',
                      borderColor: '#36b37e'
                    }}
                  >
                    {review.accepted ? '✅ Accepted' : '❌ Rejected'}
                  </button>
                </td>
                <td style={{
                  padding: '12px',
                  textAlign: 'center',
                  verticalAlign: 'top'
                }}>
                  <button
                    onClick={() => onRegenerateStory(review.storyIndex)}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #ff8b00',
                      borderRadius: '3px',
                      backgroundColor: '#ff8b00',
                      color: 'white',
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                    title="Regenerate this story"
                  >
                    🔄
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredReviews.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '40px',
          color: '#5e6c84',
          fontSize: '14px'
        }}>
          No stories match the current filter.
        </div>
      )}
    </div>
  );
};

export default ReviewTable;






