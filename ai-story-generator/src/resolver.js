import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { storage } from '@forge/api';
import crypto from 'crypto';

// Utility functions
function extractFirstJsonBlock(text) {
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
  return text;
}

function computeDraftHash(projectId, epicId, summary, acceptanceCriteria) {
  const content = `${projectId}${epicId}${summary}${acceptanceCriteria.join('')}`;
  return crypto.createHash('sha256').update(content).digest('hex');
}

function resolveEpicKeyFromContext(context, fallback) {
  if (fallback) return fallback;
  const c = context || {};
  return (
    c?.extension?.issue?.key ||
    c?.jira?.issue?.key ||
    c?.issue?.key ||
    c?.platformContext?.issueKey ||
    undefined
  );
}

// Storage helpers
async function getProjectMapping(cloudId, projectId) {
  const key = `mapping:${cloudId}:${projectId}`;
  const cached = await storage.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  return null;
}

async function setProjectMapping(cloudId, projectId, data) {
  const key = `mapping:${cloudId}:${projectId}`;
  await storage.set(key, {
    data,
    expiresAt: Date.now() + (6 * 60 * 60 * 1000) // 6 hours
  });
}

async function saveDraftBundle(cloudId, epicId, version, bundle) {
  const key = `drafts:${cloudId}:${epicId}:${version}`;
  await storage.set(key, {
    ...bundle,
    createdAt: Date.now()
  });
}

async function getLatestDraftBundle(cloudId, epicId) {
  // Get all draft keys for this epic
  const keys = await storage.query()
    .where('key', startsWith(`drafts:${cloudId}:${epicId}:`))
    .getMany();
  
  if (keys.length === 0) return null;
  
  // Find the latest version
  const latest = keys.reduce((max, key) => {
    const version = parseInt(key.key.split(':').pop());
    return version > max ? version : max;
  }, 0);
  
  return await storage.get(`drafts:${cloudId}:${epicId}:${latest}`);
}

async function checkIdempotency(cloudId, epicId, draftHash) {
  const key = `idemp:${cloudId}`;
  const idempotencySet = await storage.get(key) || new Set();
  
  const idempotencyKey = `${epicId}:${draftHash}`;
  if (idempotencySet.has(idempotencyKey)) {
    return true; // Already processed
  }
  
  // Add to set and save
  idempotencySet.add(idempotencyKey);
  await storage.set(key, idempotencySet);
  
  // Clean up old entries (keep for 7 days)
  const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
  // Note: In a real implementation, you'd want a more sophisticated cleanup
  
  return false;
}

// JSON validation and repair
function validateAndRepairJson(content) {
  let parsed;
  let parseRepaired = false;
  
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    // Try to extract JSON block
    const jsonCandidate = extractFirstJsonBlock(content);
    try {
      parsed = JSON.parse(jsonCandidate);
      parseRepaired = true;
    } catch (parseError) {
      throw new Error(`Failed to parse JSON: ${parseError.message}`);
    }
  }
  
  // Validate schema
  if (!parsed.items || !Array.isArray(parsed.items)) {
    throw new Error('Response must contain "items" array');
  }
  
  // Validate each item
  const errors = [];
  parsed.items.forEach((item, index) => {
    if (!item.action || !item.summary) {
      errors.push(`Item ${index}: missing required fields (action, summary)`);
    }
    if (item.summary && item.summary.length > 120) {
      errors.push(`Item ${index}: summary too long (${item.summary.length} chars)`);
    }
    if (!item.acceptanceCriteria || !Array.isArray(item.acceptanceCriteria)) {
      errors.push(`Item ${index}: acceptanceCriteria must be an array`);
    }
  });
  
  if (errors.length > 0) {
    throw new Error(`Validation errors: ${errors.join('; ')}`);
  }
  
  return { parsed, parseRepaired };
}

// Linting
function lintItems(items) {
  const lint = [];
  const vagueTerms = ['optimize', 'etc.', 'handle errors', 'improve', 'enhance'];
  
  items.forEach((item, index) => {
    const warnings = [];
    
    if (item.summary && item.summary.length < 10) {
      warnings.push('Summary too short');
    }
    
    if (item.acceptanceCriteria && item.acceptanceCriteria.length < 3) {
      warnings.push('AC < 3 lines');
    }
    
    const text = `${item.summary} ${item.description} ${item.acceptanceCriteria.join(' ')}`.toLowerCase();
    const foundVague = vagueTerms.filter(term => text.includes(term));
    if (foundVague.length > 0) {
      warnings.push(`Vague terms: ${foundVague.join(', ')}`);
    }
    
    if (warnings.length > 0) {
      lint.push({
        tempId: item.tempId || `tmp-${index + 1}`,
        warnings
      });
    }
  });
  
  return lint;
}

// Prompt builder
function buildPrompt(epic, actions, preferences) {
  const actionText = actions.map(action => 
    `- ${action.name}: ${action.details.join(', ')}`
  ).join('\n');
  
  return `EPIC:
- Key: ${epic.key}
- Summary: ${epic.summary}
- Description:
${epic.description || 'No description provided'}

ACTIONS (user intent):
${actionText}

CONSTRAINTS:
- Max items total: ${preferences.maxItems}
- Default issue type: ${preferences.defaultIssueType}
- Acceptance criteria style: ${preferences.acStyle} ("gherkin" or "bullets")
- Keep summary ≤ 120 characters, business-verbs first
- Prefer one responsibility per item
- Use only given information; if assuming, add one explicit "Assumption:" line at end of description

OUTPUT STRICT JSON MATCHING THIS SCHEMA (no prose outside JSON):
{
  "items": [
    {
      "action": "string",
      "issueType": "Story|Task|Bug|Requirement",
      "summary": "string",
      "description": "string",
      "acceptanceCriteria": ["string", "string", "string"],
      "labels": ["string"],
      "components": ["string"],
      "dependsOn": ["string"]
    }
  ]
}`;
}

const resolver = new Resolver();

// Health check
resolver.define('groqHealth', async () => {
  const res = await api.fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }
  });
  const body = await res.text();
  return { ok: res.ok, status: res.status, body: body.slice(0, 800) };
});

// Get project issue types
resolver.define('getProjectIssueTypes', async ({ payload }) => {
  const { projectId } = payload;
  
  try {
    // Check cache first
    const cached = await getProjectMapping('cloud', projectId);
    if (cached) {
      return cached;
    }
    
    // Fetch from Jira
    const res = await api.asApp().requestJira(
      route`/rest/api/3/issue/createmeta?projectIds=${projectId}&expand=projects.issuetypes.fields`
    );
    
    if (!res.ok) {
      throw new Error(`Failed to fetch project metadata: ${res.status}`);
    }
    
    const data = await res.json();
    const project = data.projects?.[0];
    
    if (!project) {
      throw new Error('Project not found');
    }
    
    // Extract issue types and required fields
    const issueTypes = project.issuetypes.map(it => ({
      id: it.id,
      name: it.name,
      description: it.description,
      iconUrl: it.iconUrl,
      subtask: it.subtask
    }));
    
    // Find Epic Link field
    const fieldsRes = await api.asApp().requestJira(route`/rest/api/3/field`);
    const fields = await fieldsRes.json();
    const fieldsArray = Array.isArray(fields) ? fields : (fields.fields || []);
    const epicLinkField = fieldsArray.find(f => 
      f.name === 'Epic Link' || 
      f.schema?.custom === 'com.pyxis.greenhopper.jira:gh-epic-link' ||
      f.id === 'customfield_10014'
    );
    
    const mapping = {
      projectId,
      issueTypes,
      epicLinkFieldId: epicLinkField?.id,
      projectType: project.projectTypeKey // 'software' vs 'business'
    };
    
    // Cache the result
    await setProjectMapping('cloud', projectId, mapping);
    
    return mapping;
  } catch (error) {
    console.error('Error getting project issue types:', error);
    throw new Error(`Failed to get project issue types: ${error.message}`);
  }
});

// Generate from actions
resolver.define('generateFromActions', async ({ payload, context }) => {
  const { epic, project, actions, preferences } = payload;
  
  try {
    // Validate inputs
    if (!epic?.key || !project?.id || !actions?.length) {
      throw new Error('Missing required fields: epic.key, project.id, or actions');
    }
    
    // Get current version
    const existingBundle = await getLatestDraftBundle('cloud', epic.id);
    const version = existingBundle ? existingBundle.version + 1 : 1;
    
    // Build prompt
    const prompt = buildPrompt(epic, actions, preferences);
    
    // Call Groq API
    console.log('Calling Groq API for action-based generation');
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama3-70b-8192',
        temperature: preferences.temperature || 0,
        messages: [
          {
            role: 'system',
            content: 'You are a senior Agile BA. Break user-provided Actions into small, independent Jira items with testable acceptance criteria. Output STRICT JSON ONLY that matches the schema. Do not include explanations.'
          },
          {
            role: 'user',
            content: prompt
          }
        ]
      })
    });
    
    const bodyText = await groqResponse.text();
    
    if (groqResponse.status === 429) {
      let msg = 'Groq rate limit. Please try again in a moment.';
      try {
        const obj = JSON.parse(bodyText);
        const raw = obj?.error?.message || '';
        if (raw.toLowerCase().includes('exceeded your current quota')) {
          msg = 'Groq quota exhausted. Please update billing or switch keys.';
        }
      } catch (_) {}
      throw new Error(msg);
    }
    
    if (!groqResponse.ok) {
      throw new Error(`Groq HTTP ${groqResponse.status}: ${bodyText.slice(0, 300)}`);
    }
    
    const data = JSON.parse(bodyText);
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('Groq returned no content');
    }
    
    // Parse and validate JSON
    const { parsed, parseRepaired } = validateAndRepairJson(content);
    
    // Add temp IDs and validate
    const items = parsed.items.map((item, index) => ({
      ...item,
      tempId: `tmp-${index + 1}`,
      issueType: item.issueType || preferences.defaultIssueType,
      labels: item.labels || ['ai-generated'],
      components: item.components || [],
      dependsOn: item.dependsOn || []
    }));
    
    // Lint items
    const lint = lintItems(items);
    
    // Create bundle
    const bundle = {
      version,
      draftBundleId: `drafts:cloud:${epic.key}:v${version}`,
      items,
      lint,
      metadata: {
        epic,
        project,
        actions,
        preferences,
        parseRepaired,
        generatedAt: Date.now()
      }
    };
    
    // Save to storage
    await saveDraftBundle('cloud', epic.id, version, bundle);
    
    // Audit event
    await storage.set(`audit:cloud:${epic.id}`, {
      event: 'generate_finished',
      version,
      itemCount: items.length,
      timestamp: Date.now()
    });
    
    return bundle;
  } catch (error) {
    console.error('Error generating from actions:', error);
    throw new Error(`Failed to generate from actions: ${error.message}`);
  }
});

// Get drafts
resolver.define('getDrafts', async ({ payload }) => {
  const { epicId } = payload;
  
  try {
    const bundle = await getLatestDraftBundle('cloud', epicId);
    return bundle || { items: [], version: 0 };
  } catch (error) {
    console.error('Error getting drafts:', error);
    throw new Error(`Failed to get drafts: ${error.message}`);
  }
});

// Publish drafts
resolver.define('publishDrafts', async ({ payload }) => {
  const { epic, project, draftBundleId, rows } = payload;
  
  try {
    // Validate inputs
    if (!epic?.key || !project?.id || !rows?.length) {
      throw new Error('Missing required fields: epic.key, project.id, or rows');
    }
    
    const results = [];
    const projectKey = epic.key.split('-')[0];
    
    // Get project mapping for issue types and Epic Link field
    const mapping = await getProjectMapping('cloud', project.id);
    if (!mapping) {
      throw new Error('Project mapping not found. Please refresh the page.');
    }
    
    // Create ADF description helper
    function createAdfDescription(description, acceptanceCriteria) {
      const content = [];
      
      if (description) {
        content.push({
          type: 'paragraph',
          content: [{ type: 'text', text: description }]
        });
      }
      
      if (acceptanceCriteria && acceptanceCriteria.length > 0) {
        content.push({
          type: 'paragraph',
          content: [{ type: 'text', text: 'Acceptance Criteria:', marks: [{ type: 'strong' }] }]
        });
        
        acceptanceCriteria.forEach(criteria => {
          content.push({
            type: 'paragraph',
            content: [{ type: 'text', text: `• ${criteria}` }]
          });
        });
      }
      
      return {
        type: 'doc',
        version: 1,
        content: content
      };
    }
    
    // Process each row
    for (const row of rows) {
      try {
        // Check idempotency
        const draftHash = computeDraftHash(project.id, epic.id, row.summary, row.acceptanceCriteria);
        const alreadyProcessed = await checkIdempotency('cloud', epic.id, draftHash);
        
        if (alreadyProcessed) {
          results.push({
            tempId: row.tempId,
            status: 'skipped',
            message: 'Already processed (idempotency)'
          });
          continue;
        }
        
        // Validate issue type
        const validIssueType = mapping.issueTypes.find(it => it.name === row.issueType);
        if (!validIssueType) {
          results.push({
            tempId: row.tempId,
            status: 'failed',
            error: `Invalid issue type: ${row.issueType}`
          });
          continue;
        }
        
        // Build issue creation body
        const body = {
          fields: {
            project: { id: project.id },
            summary: row.summary,
            description: createAdfDescription(row.description, row.acceptanceCriteria),
            issuetype: { id: validIssueType.id }
          }
        };
        
        // Add Epic linking
        if (mapping.projectType === 'software' && mapping.epicLinkFieldId) {
          // Company-managed: use Epic Link field
          body.fields[mapping.epicLinkFieldId] = epic.key;
        } else {
          // Team-managed: try parent relationship
          body.fields.parent = { key: epic.key };
        }
        
        // Add optional fields
        if (row.labels && row.labels.length > 0) {
          body.fields.labels = row.labels;
        }
        
        if (row.components && row.components.length > 0) {
          body.fields.components = row.components.map(name => ({ name }));
        }
        
        // Create issue
        const res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        
        if (res.ok) {
          const issue = await res.json();
          results.push({
            tempId: row.tempId,
            status: 'created',
            issueKey: issue.key
          });
        } else {
          const errorText = await res.text();
          results.push({
            tempId: row.tempId,
            status: 'failed',
            error: `Jira API error: ${errorText}`
          });
        }
      } catch (error) {
        console.error(`Error processing row ${row.tempId}:`, error);
        results.push({
          tempId: row.tempId,
          status: 'failed',
          error: error.message
        });
      }
    }
    
    // Add recap comment to Epic
    const createdIssues = results.filter(r => r.status === 'created');
    if (createdIssues.length > 0) {
      const commentBody = {
        type: 'doc',
        version: 1,
        content: [{
          type: 'paragraph',
          content: [{
            type: 'text',
            text: `Created ${createdIssues.length} issues from AI-generated drafts:\n\n${createdIssues.map(r => `• ${r.issueKey}`).join('\n')}`
          }]
        }]
      };
      
      try {
        await api.asApp().requestJira(route`/rest/api/3/issue/${epic.key}/comment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: commentBody })
        });
      } catch (error) {
        console.error('Failed to add recap comment:', error);
      }
    }
    
    // Audit event
    await storage.set(`audit:cloud:${epic.id}`, {
      event: 'publish_result',
      draftBundleId,
      results,
      timestamp: Date.now()
    });
    
    return {
      results,
      epicCommentKey: epic.key
    };
  } catch (error) {
    console.error('Error publishing drafts:', error);
    throw new Error(`Failed to publish drafts: ${error.message}`);
  }
});

// Legacy resolvers for backward compatibility
resolver.define('generateDrafts', async ({ payload, context }) => {
  const { epicKey: payloadEpicKey, prompt } = payload;
  const epicKey = resolveEpicKeyFromContext(context, payloadEpicKey);

  try {
    // Get Epic context
    const epicRes = await api.asApp().requestJira(route`/rest/api/3/issue/${epicKey}`);
    if (!epicRes.ok) throw new Error(`Epic ${epicKey} fetch failed`);
    const epic = await epicRes.json();

    // Build prompt
    const system = 'You are a senior product owner. You must respond with ONLY valid JSON. No markdown, no prose, no code fences.';
    const user = `
Generate user stories for: ${prompt || epic.fields.summary}
Include a brief description and 3-5 acceptance criteria each.
Return ONLY a JSON array where each item has fields: summary (string), description (string), acceptanceCriteria (string[]). If you cannot produce stories, return an empty JSON array []. Do not include any text outside the JSON.
`;

    // Call Groq API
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
      let msg = 'Groq rate limit. Please try again in a moment.';
      try {
        const obj = JSON.parse(bodyText);
        const raw = obj?.error?.message || '';
        if (raw.toLowerCase().includes('exceeded your current quota')) {
          msg = 'Groq quota exhausted. Please update billing or switch keys.';
        }
      } catch (_) {}
      throw new Error(msg);
    }
    
    if (!groqResponse.ok) {
      throw new Error(`Groq HTTP ${groqResponse.status}: ${bodyText.slice(0, 300)}`);
    }
    
    const data = JSON.parse(bodyText);
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('Groq returned no content');
    }

    // Parse drafts
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (_) {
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

    // Save to storage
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
  const { epicKey: payloadEpicKey, drafts } = payload;
  const epicKey = resolveEpicKeyFromContext(context, payloadEpicKey);

  try {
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
        const fieldsArray = Array.isArray(fields) ? fields : (fields.fields || []);
        const epicLinkField = fieldsArray.find(f => 
          f.name === 'Epic Link' || 
          f.schema?.custom === 'com.pyxis.greenhopper.jira:gh-epic-link' ||
          f.id === 'customfield_10014'
        );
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
      
      if (descriptionText) {
        content.push({
          type: 'paragraph',
          content: [{
            type: 'text',
            text: descriptionText
          }]
        });
      }
      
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
        
        let body = {
          fields: {
            project: { key: projectKey },
            summary: d.summary,
            description: await createDescription(d),
            issuetype: { name: 'Story' },
            parent: { key: epicKey }
          }
        };
        
        let res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        
        if (res.ok) {
          const issue = await res.json();
          console.log(`Created story ${issue.key} successfully`);
          created.push(issue.key);
          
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
          
          body.fields.issuetype = { name: 'Task' };
          res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          
          if (res.ok) {
            const issue = await res.json();
            console.log(`Created task ${issue.key} successfully`);
            created.push(issue.key);
            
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
