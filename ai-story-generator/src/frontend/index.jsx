import ForgeReconciler, { Text, Textfield, Button, SectionMessage, Checkbox, Spinner, Box, Stack, Inline } from '@forge/react';
import { invoke, view } from '@forge/bridge';
import React, { useEffect, useState } from 'react';

const App = () => {
  const [prompt, setPrompt] = useState('');
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [target, setTarget] = useState('backlog');
  const [message, setMessage] = useState(null);
  const [messageType, setMessageType] = useState('info');
  const [groqStatus, setGroqStatus] = useState(null);
  const [epicKey, setEpicKey] = useState(null);
  
  // Read current Epic key from Jira context on mount
  useEffect(() => {
    (async () => {
      try {
        // Try multiple ways to get the Epic key
        let issueKey = null;
        
        // Method 1: Try view.getContext()
        try {
          const ctx = await view.getContext();
          console.log('Full context:', ctx);
          issueKey = ctx?.platformContext?.issueKey || ctx?.extension?.issue?.key || ctx?.jira?.issue?.key;
        } catch (ctxError) {
          console.log('Context method failed:', ctxError);
        }
        
        // Method 2: Try to get from URL if context failed
        if (!issueKey) {
          const urlParams = new URLSearchParams(window.location.search);
          issueKey = urlParams.get('selectedIssue') || urlParams.get('issueKey');
        }
        
        // Method 3: Try to extract from current URL path
        if (!issueKey) {
          const pathMatch = window.location.pathname.match(/\/browse\/([A-Z]+-\d+)/);
          if (pathMatch) {
            issueKey = pathMatch[1];
          }
        }
        
        console.log('Final extracted issue key:', issueKey);
        setEpicKey(issueKey);
        
        if (!issueKey) {
          setMessage('Could not read Epic key. Please ensure you are viewing an Epic issue.');
          setMessageType('error');
        }
      } catch (e) {
        console.error('Failed to get context:', e);
        setMessage('Failed to read Jira context: ' + e.message);
        setMessageType('error');
      }
    })();
  }, []);

  useEffect(() => {
    if (!epicKey) return; // Wait for context

    // Load existing drafts for this epic when context is ready
    (async () => {
      try {
        const res = await invoke('loadDrafts', { epicKey });
        setDrafts(res?.drafts || []);
      } catch (error) {
        console.error('Failed to load drafts:', error);
        setMessage('Failed to load existing drafts');
        setMessageType('error');
      }
    })();

    // Check Groq health
    (async () => {
      try {
        const health = await invoke('groqHealth');
        setGroqStatus(health);
        if (!health.ok) {
          setMessage(`Groq API issue: ${health.status} - ${health.body}`);
          setMessageType('error');
        }
      } catch (error) {
        console.error('Groq health check failed:', error);
        setGroqStatus({ ok: false, status: 'ERROR', body: error.message });
        setMessage(`Groq health check failed: ${error.message}`);
        setMessageType('error');
      }
    })();
  }, [epicKey]);

  const onGenerate = async () => {
    setLoading(true);
    setMessage(null);
    if (!epicKey) {
      setMessage('Epic context not available yet. Please wait a moment and try again.');
      setMessageType('warning');
      setLoading(false);
      return;
    }
    try {
      const res = await invoke('generateDrafts', { epicKey, prompt });
      setDrafts(res.drafts || []);
      setMessage(`Generated ${res.drafts?.length || 0} drafts successfully!`);
      setMessageType('confirmation');
    } catch (e) {
      console.error('Generate error:', e);
      setMessage(e?.message || 'Failed to generate drafts. Check logs.');
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const onSaveDrafts = async () => {
    try {
      await invoke('saveDrafts', { epicKey, drafts });
      setMessage('Drafts saved successfully!');
      setMessageType('confirmation');
    } catch (e) {
      setMessage(`Failed to save drafts: ${e.message}`);
      setMessageType('error');
    }
  };

  const onPublish = async () => {
    if (drafts.length === 0) {
      setMessage('No drafts to publish');
      setMessageType('warning');
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const res = await invoke('publishDrafts', { epicKey, drafts, target });
      setMessage(`Created ${res.created.length} issues${res.errors?.length ? `, ${res.errors.length} errors` : ''}.`);
      setMessageType(res.errors?.length ? 'warning' : 'confirmation');
      
      // Clear drafts after successful publish
      if (res.created.length > 0) {
        setDrafts([]);
        await invoke('saveDrafts', { epicKey, drafts: [] });
      }
    } catch (e) {
      setMessage(`Failed to publish: ${e.message}`);
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const onDeleteDraft = (draftId) => {
    setDrafts(prev => prev.filter(x => x.id !== draftId));
  };

  const onToggleDraft = (draftId) => {
    setDrafts(prev => prev.map(d => 
      d.id === draftId ? { ...d, selected: !d.selected } : d
    ));
  };

  const onDeleteSelected = () => {
    setDrafts(prev => prev.filter(x => !x.selected));
  };

  const onSelectAll = () => {
    setDrafts(prev => prev.map(d => ({ ...d, selected: true })));
  };

  const onDeselectAll = () => {
    setDrafts(prev => prev.map(d => ({ ...d, selected: false })));
  };

  return (
    <Stack gap="medium">
      <Text>AI Story Generator</Text>
      
      {message && (
        <SectionMessage title={message} appearance={messageType}>
          <Text>{message}</Text>
        </SectionMessage>
      )}

      {groqStatus && (
        <SectionMessage 
          title={`Groq Status: ${groqStatus.ok ? 'Connected' : 'Error'}`} 
          appearance={groqStatus.ok ? 'confirmation' : 'error'}
        >
          <Text>Status: {groqStatus.status}</Text>
          {!groqStatus.ok && <Text>Response: {groqStatus.body}</Text>}
        </SectionMessage>
      )}

      <Box>
        <Textfield
          label="Describe what you need (or leave empty to use the Epic)"
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          placeholder="e.g., Create user stories for user authentication features"
        />
        <Button 
          appearance="primary" 
          onClick={onGenerate} 
          isDisabled={loading || !epicKey}
          style={{ marginTop: 8 }}
        >
          {loading ? 'Generating…' : 'Generate drafts'}
        </Button>
      </Box>

      {loading && <Spinner />}

      {drafts.length > 0 && (
        <Stack gap="small">
          <Box>
            <Text>Generated Drafts ({drafts.length})</Text>
            <Inline gap="small" style={{ marginTop: 4 }}>
              <Button onClick={onSelectAll} size="small">Select All</Button>
              <Button onClick={onDeselectAll} size="small">Deselect All</Button>
              <Button onClick={onDeleteSelected} size="small" appearance="danger">Delete Selected</Button>
            </Inline>
          </Box>

          {drafts.map(d => (
            <SectionMessage 
              key={d.id} 
              title={d.summary} 
              appearance="information"
            >
              <Stack gap="small">
                <Inline gap="small">
                  <Button onClick={() => onDeleteDraft(d.id)}>Delete</Button>
                </Inline>
                <Checkbox
                  label="Select for publishing"
                  isChecked={d.selected || false}
                  onChange={() => onToggleDraft(d.id)}
                />
                <Text>{d.description}</Text>
                {d.acceptanceCriteria?.length > 0 && (
                  <Stack gap="small">
                    <Text>
                      <Text as="span" weight="bold">Acceptance Criteria:</Text>
                    </Text>
                    {d.acceptanceCriteria.map((ac, i) => (
                      <Text key={i}>• {ac}</Text>
                    ))}
                  </Stack>
                )}
              </Stack>
            </SectionMessage>
          ))}
        </Stack>
      )}

      {drafts.length > 0 && (
        <SectionMessage title="Publish Options" appearance="info">
          <Stack gap="small">
            <Inline gap="small">
              <Button onClick={onSaveDrafts}>Save drafts</Button>
              <Button 
                appearance="primary" 
                onClick={onPublish} 
                isDisabled={loading || drafts.filter(d => d.selected).length === 0}
              >
                {loading ? 'Publishing...' : 'Publish Selected'}
              </Button>
            </Inline>
            <Text size="small" color="subtlest">
              Selected: {drafts.filter(d => d.selected).length} of {drafts.length} drafts
            </Text>
          </Stack>
        </SectionMessage>
      )}
    </Stack>
  );
};

ForgeReconciler.render(<App />);
