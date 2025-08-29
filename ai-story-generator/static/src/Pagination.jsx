import React from 'react';

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const canGoPrev = currentPage > 1;
  const canGoNext = currentPage < totalPages;

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '12px 0',
      borderTop: '1px solid #dfe1e6'
    }}>
      <div style={{ color: '#5e6c84', fontSize: '14px' }}>
        Page {currentPage} of {totalPages}
      </div>
      
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!canGoPrev}
          style={{
            padding: '6px 12px',
            border: '1px solid #dfe1e6',
            borderRadius: '3px',
            backgroundColor: canGoPrev ? 'white' : '#f4f5f7',
            color: canGoPrev ? '#172b4d' : '#5e6c84',
            cursor: canGoPrev ? 'pointer' : 'not-allowed',
            fontSize: '14px'
          }}
        >
          Previous
        </button>
        
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!canGoNext}
          style={{
            padding: '6px 12px',
            border: '1px solid #dfe1e6',
            borderRadius: '3px',
            backgroundColor: canGoNext ? 'white' : '#f4f5f7',
            color: canGoNext ? '#172b4d' : '#5e6c84',
            cursor: canGoNext ? 'pointer' : 'not-allowed',
            fontSize: '14px'
          }}
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default Pagination;






