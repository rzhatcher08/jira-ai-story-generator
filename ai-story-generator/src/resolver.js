import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { storage } from '@forge/api';
import crypto from 'crypto';

function extractFirstJsonBlock(text) {
  // Try to find the first {...} or [...] balanced block
  const starts = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{' || text[i] === '[') starts.push(i);
  }
  for (const start of starts) {
    let depth = 0;
    const open = text[start];
    const close = open === '{' ? '}' : ']';
    for (let i = start; i < text.length; i++) {
      if (text[i] === open) depth++;
      if (text[i] === close) depth--;
      if (depth === 0) {
        const candidate = text.slice(start, i + 1).trim();
        if ((candidate.startsWith('{') && candidate.endsWith('}')) || (candidate.startsWith('[') && candidate.endsWith(']'))) {
          return candidate;
        }
      }
    }
  }
  // Fallback: return original to trigger error upstream
  return text;
}

const resolver = new Resolver();

function resolveEpicKeyFromContext(context, fallback) {
  if (fallback) return fallback;
  // Try common locations for Jira issue key in Forge context
  // Custom UI / UI Kit 2 contexts can differ, so check multiple paths
  const c = context || {};
  return (
    c?.extension?.issue?.key ||
    c?.jira?.issue?.key ||
    c?.issue?.key ||
    c?.platformContext?.issueKey ||
    undefined
  );
}

resolver.define('groqHealth', async () => {
  const res = await api.fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }
  });
  const body = await res.text();
  return { ok: res.ok, status: res.status, body: body.slice(0, 800) };
});

resolver.define('generateDrafts', async ({ payload, context }) => {
  const { epicKey: payloadEpicKey, prompt } = payload;
  const epicKey = resolveEpicKeyFromContext(context, payloadEpicKey);

  try {
    // 1) Get Epic context
    const epicRes = await api.asApp().requestJira(route`/rest/api/3/issue/${epicKey}`);
    if (!epicRes.ok) throw new Error(`Epic ${epicKey} fetch failed`);
    const epic = await epicRes.json();

    // 2) Build prompt (combine user prompt + epic summary/desc)
    const system = 'You are a senior product owner. You must respond with ONLY valid JSON. No markdown, no prose, no code fences.';
    const user = `
Generate user stories for: ${prompt || epic.fields.summary}
Include a brief description and 3-5 acceptance criteria each.
Return ONLY a JSON array where each item has fields: summary (string), description (string), acceptanceCriteria (string[]). If you cannot produce stories, return an empty JSON array []. Do not include any text outside the JSON.
`;

    // 2) Call Groq API
    console.log('Calling Groq API with prompt:', prompt);
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama3-70b-8192',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        max_tokens: 2000,
        temperature: 0.7
      })
    });
    
    const bodyText = await groqResponse.text();
    
    if (groqResponse.status === 429) {
      // Try to distinguish quota vs. rate-limit
      let msg = 'Groq rate limit. Please try again in a moment.';
      try {
        const obj = JSON.parse(bodyText);
        const raw = obj?.error?.message || '';
        if (raw.toLowerCase().includes('exceeded your current quota') ||
            raw.toLowerCase().includes('check your plan and billing')) {
          msg = 'Groq quota exhausted on this API key. Please update billing or switch keys.';
        }
      } catch (_) {}
      throw new Error(msg);
    }
    
    if (!groqResponse.ok) {
      throw new Error(`Groq HTTP ${groqResponse.status}: ${bodyText.slice(0, 300)}`);
    }
    
    const data = JSON.parse(bodyText);
    
    // 4) Validate Groq response
    if (!data.choices || !Array.isArray(data.choices) || data.choices.length === 0) {
      throw new Error('Groq returned no choices in response');
    }
    
    if (!data.choices[0].message || !data.choices[0].message.content) {
      throw new Error('Groq response missing message content');
    }

    // 5) Parse drafts
    const content = data.choices[0].message.content;
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (_) {
      // Attempt to extract a JSON block from the text
      const jsonCandidate = extractFirstJsonBlock(content);
      try {
        parsed = JSON.parse(jsonCandidate);
      } catch (parseError) {
        throw new Error(`Failed to parse Groq response as JSON: ${parseError.message}`);
      }
    }
    
    const drafts = (Array.isArray(parsed) ? parsed : parsed.drafts || [])
      .map(d => ({
        id: crypto.randomUUID(),
        summary: d.summary?.trim() || 'Untitled',
        description: d.description?.trim() || '',
        acceptanceCriteria: Array.isArray(d.acceptanceCriteria) ? d.acceptanceCriteria : []
      }));

    if (drafts.length === 0) {
      throw new Error('No valid drafts generated from Groq response');
    }

    // 6) Save to storage (optional auto-save)
    await storage.set(`drafts:${epicKey}`, drafts);

    return { drafts };
  } catch (error) {
    console.error('Error generating drafts:', error);
    throw new Error(`Failed to generate drafts: ${error.message}`);
  }
});

resolver.define('saveDrafts', async ({ payload, context }) => {
  const { epicKey: payloadEpicKey, drafts } = payload;
  const epicKey = resolveEpicKeyFromContext(context, payloadEpicKey);
  try {
    await storage.set(`drafts:${epicKey}`, drafts);
    return { ok: true };
  } catch (error) {
    console.error('Error saving drafts:', error);
    throw new Error(`Failed to save drafts: ${error.message}`);
  }
});

resolver.define('loadDrafts', async ({ payload, context }) => {
  const epicKey = resolveEpicKeyFromContext(context, payload?.epicKey);
  try {
    const drafts = (await storage.get(`drafts:${epicKey}`)) || [];
    return { drafts };
  } catch (error) {
    console.error('Error loading drafts:', error);
    throw new Error(`Failed to load drafts: ${error.message}`);
  }
});

resolver.define('publishDrafts', async ({ payload, context }) => {
  const { epicKey: payloadEpicKey, drafts, target, sprintId } = payload;
  const epicKey = resolveEpicKeyFromContext(context, payloadEpicKey);

  try {
    // 1) Create issues with robust epic linking and ADF description
    const created = [];
    const errors = [];

    const projectKey = epicKey.split('-')[0];

    async function getEpicLinkFieldId() {
      try {
        const fieldsRes = await api.asApp().requestJira(route`/rest/api/3/field`);
        if (!fieldsRes.ok) {
          console.error('Failed to fetch fields for epic link field ID:', fieldsRes.status);
          return null;
        }
        const fields = await fieldsRes.json();
        console.log('Fields response structure:', typeof fields, Array.isArray(fields) ? 'array' : 'object');
        console.log('Fields response keys:', Object.keys(fields));
        
        // Handle both array and object responses
        const fieldsArray = Array.isArray(fields) ? fields : (fields.fields || []);
        console.log('Fields array length:', fieldsArray.length);
        
        // Log first few fields to see structure
        if (fieldsArray.length > 0) {
          console.log('First field example:', JSON.stringify(fieldsArray[0], null, 2));
        }
        
        const epicLinkField = fieldsArray.find(f => 
          f.name === 'Epic Link' || 
          f.schema?.custom === 'com.pyxis.greenhopper.jira:gh-epic-link' ||
          f.id === 'customfield_10014' // Common epic link field ID
        );
        
        console.log('Found epic link field:', epicLinkField);
        return epicLinkField?.id;
      } catch (error) {
        console.error('Error getting epic link field ID:', error);
        return null;
      }
    }

    async function createDescription(draft) {
      const descriptionText = draft.description || '';
      const acceptanceCriteria = draft.acceptanceCriteria || [];
      
      const content = [];
      
      // Add main description
      if (descriptionText) {
        content.push({
          type: 'paragraph',
          content: [{
            type: 'text',
            text: descriptionText
          }]
        });
      }
      
      // Add acceptance criteria if available
      if (acceptanceCriteria.length > 0) {
        content.push({
          type: 'paragraph',
          content: [{
            type: 'text',
            text: 'Acceptance Criteria:',
            marks: [{ type: 'strong' }]
          }]
        });
        
        acceptanceCriteria.forEach(criteria => {
          content.push({
            type: 'paragraph',
            content: [{
              type: 'text',
              text: `• ${criteria}`
            }]
          });
        });
      }
      
      return {
        type: 'doc',
        version: 1,
        content: content
      };
    }

    for (const d of drafts) {
      try {
        console.log(`Attempting to create story: "${d.summary}" for Epic: ${epicKey}`);
        console.log('Full draft data:', JSON.stringify(d, null, 2));
        
        // Try method 1: Story with parent (epic)
        let body = {
          fields: {
            project: { key: projectKey },
            summary: d.summary,
            description: await createDescription(d),
            issuetype: { name: 'Story' },
            parent: { key: epicKey }
          }
        };
        
        console.log('Sending body to Jira:', JSON.stringify(body, null, 2));
        
        let res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        
        if (res.ok) {
          const issue = await res.json();
          console.log(`Created story ${issue.key} successfully`);
          created.push(issue.key);
          
          // Now try to link it to the epic
          const epicLinkFieldId = await getEpicLinkFieldId();
          if (epicLinkFieldId) {
            const linkBody = {
              fields: {
                [epicLinkFieldId]: epicKey
              }
            };
            
            const linkRes = await api.asApp().requestJira(route`/rest/api/3/issue/${issue.key}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(linkBody)
            });
            
            if (linkRes.ok) {
              console.log(`Successfully linked ${issue.key} to epic ${epicKey}`);
            } else {
              console.log(`Failed to link ${issue.key} to epic:`, await linkRes.text());
            }
          }
        } else {
          const errorText = await res.text();
          console.log(`Story creation failed (${res.status}):`, errorText);
          console.log('Full response headers:', Object.fromEntries(res.headers.entries()));
          
          // Try method 2: Task instead of Story
          body.fields.issuetype = { name: 'Task' };
          console.log('Trying with Task, body:', JSON.stringify(body, null, 2));
          res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          
          if (res.ok) {
            const issue = await res.json();
            console.log(`Created task ${issue.key} successfully`);
            created.push(issue.key);
            
            // Try to link to epic
            const epicLinkFieldId = await getEpicLinkFieldId();
            if (epicLinkFieldId) {
              const linkBody = {
                fields: {
                  [epicLinkFieldId]: epicKey
                }
              };
              
              const linkRes = await api.asApp().requestJira(route`/rest/api/3/issue/${issue.key}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(linkBody)
              });
              
              if (linkRes.ok) {
                console.log(`Successfully linked ${issue.key} to epic ${epicKey}`);
              } else {
                console.log(`Failed to link ${issue.key} to epic:`, await linkRes.text());
              }
            }
          } else {
            const errorText = await res.text();
            console.log(`Task creation also failed (${res.status}):`, errorText);
            console.log('Full response headers:', Object.fromEntries(res.headers.entries()));
            errors.push(`Failed to create issue for "${d.summary}": ${errorText}`);
          }
        }
      } catch (error) {
        console.error(`Exception creating story "${d.summary}":`, error);
        errors.push(`Exception creating "${d.summary}": ${error.message}`);
      }
    }

    return { created, errors };
  } catch (error) {
    console.error('Error publishing drafts:', error);
    throw new Error(`Failed to publish drafts: ${error.message}`);
  }
});

export const handler = resolver.getDefinitions();
