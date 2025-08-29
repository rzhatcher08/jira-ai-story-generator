# Jira AI Story Generator

An Atlassian Forge app that uses AI (Groq) to automatically generate user stories for Jira epics. This app integrates with Jira Cloud and creates well-structured user stories with acceptance criteria.

## Features

- 🤖 **AI-Powered Story Generation**: Uses Groq's Llama3-70b model to generate user stories
- 📋 **Structured Output**: Creates stories with summaries, descriptions, and acceptance criteria
- 🎯 **Epic Integration**: Automatically links generated stories to the current epic
- 💾 **Draft Management**: Save, load, and manage story drafts before publishing
- 🚀 **One-Click Publishing**: Publish multiple stories to Jira with a single click
- 🎨 **Modern UI**: Clean, intuitive interface built with Forge UI Kit
- 🎯 **Intent-first Action Builder**: Define user actions before generation for more focused stories
- 🔄 **Versioned Drafts**: Track multiple versions of generated drafts
- 🛡️ **Idempotent Publishing**: Prevent duplicate issues with smart hashing
- 📊 **Project-aware**: Dynamic issue type discovery and Epic linking for both company and team-managed projects

## Intent-first Action Builder

The app now supports an advanced **Intent-first Action Builder** that allows users to define specific user actions before AI generation, resulting in more focused and actionable user stories.

### How it Works

1. **Define Actions**: Users specify what actions users should be able to perform (e.g., "Submit application", "Upload documents")
2. **AI Generation**: The AI breaks down these actions into specific, testable user stories
3. **Review & Edit**: Users can review, edit, and customize the generated stories
4. **Publish**: Stories are published to Jira with proper Epic linking and issue types

### API Contracts

#### Generate from Actions

**Request:**
```json
{
  "epic": {
    "id": "10001",
    "key": "PROJ-123", 
    "summary": "Loan Application System",
    "description": "Build a system for SMB loan applications"
  },
  "project": {
    "id": "10000",
    "key": "PROJ"
  },
  "actions": [
    {
      "name": "Submit application",
      "details": ["business info", "revenue", "industry", "requested amount"]
    },
    {
      "name": "Document upload", 
      "details": ["KYC docs", "bank statements"]
    },
    {
      "name": "Application status tracking",
      "details": ["Pending", "In Review", "Approved", "Declined"]
    }
  ],
  "preferences": {
    "maxItems": 12,
    "defaultIssueType": "Story",
    "acStyle": "gherkin",
    "temperature": 0
  }
}
```

**Response:**
```json
{
  "version": 4,
  "draftBundleId": "drafts:cloud:PROJ-123:v4",
  "items": [
    {
      "tempId": "tmp-1",
      "action": "Submit application",
      "issueType": "Story",
      "summary": "As an SMB owner, I can submit a loan application",
      "description": "Context/why... constraints...",
      "acceptanceCriteria": [
        "Given a valid session, When I open the application form, Then required fields are displayed: business info, revenue, industry, requested amount",
        "Given incomplete fields, When I click Submit, Then I see inline validation messages"
      ],
      "labels": ["ai-generated"],
      "components": [],
      "dependsOn": []
    }
  ],
  "lint": [
    {
      "tempId": "tmp-1",
      "warnings": ["AC < 3 lines"]
    }
  ]
}
```

#### Publish Drafts

**Request:**
```json
{
  "epic": {
    "id": "10001",
    "key": "PROJ-123"
  },
  "project": {
    "id": "10000"
  },
  "draftBundleId": "drafts:cloud:PROJ-123:v4",
  "rows": [
    {
      "tempId": "tmp-1",
      "issueType": "Task",
      "summary": "As an SMB owner, I can submit a loan application",
      "description": "Context/why... constraints...",
      "acceptanceCriteria": ["...", "...", "..."],
      "labels": ["ai-generated"],
      "components": [],
      "dependsOn": []
    }
  ]
}
```

**Response:**
```json
{
  "results": [
    {
      "tempId": "tmp-1",
      "status": "created",
      "issueKey": "PROJ-456"
    },
    {
      "tempId": "tmp-7",
      "status": "failed", 
      "error": "Missing required field: Component"
    }
  ],
  "epicCommentKey": "PROJ-123"
}
```

## Prerequisites

- Node.js 20.x or 22.x
- Atlassian Forge CLI
- Groq API key
- Jira Cloud instance

## Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd JiraUserStory
   ```

2. **Install dependencies**
   ```bash
   cd ai-story-generator
   npm install
   ```

3. **Set up Forge CLI**
   ```bash
   npm install -g @forge/cli
   forge login
   ```

4. **Configure environment variables**
   ```bash
   forge variables set GROQ_API_KEY your-groq-api-key-here
   ```

5. **Deploy the app**
   ```bash
   forge deploy
   forge install --upgrade
   ```

## Usage

### Basic Usage

1. **Open an Epic in Jira**
   - Navigate to any epic in your Jira project
   - The app will appear in the right sidebar

2. **Generate Stories**
   - Enter a description of what you want to build
   - Click "Generate drafts" to create user stories
   - Review and edit the generated stories as needed

3. **Publish Stories**
   - Select the stories you want to publish
   - Click "Publish selected" to create them in Jira
   - Stories will be automatically linked to the current epic

### Action Builder Usage

1. **Define User Actions**
   - Click "Use Action Builder" to switch to intent-first mode
   - Add actions that users should be able to perform
   - Specify details for each action

2. **Configure Preferences**
   - Set maximum number of items to generate
   - Choose default issue type (Story/Task/Bug/Requirement)
   - Select acceptance criteria style (gherkin/bullets)

3. **Generate and Review**
   - Click "Generate from Actions" to create focused stories
   - Review the generated items grouped by action
   - Edit issue types, summaries, and acceptance criteria

4. **Publish with Confidence**
   - Select items to publish
   - Choose specific issue types per item
   - Publish with idempotency protection

## Configuration

### Groq API Setup

1. Get your API key from [Groq Console](https://console.groq.com/)
2. Set it in Forge:
   ```bash
   forge variables set GROQ_API_KEY your-key-here
   ```

### Jira Permissions

The app requires the following permissions:
- `read:jira-work` - Read project and issue data
- `write:jira-work` - Create and update issues
- `storage:app` - Store draft data and mappings
- `external.fetch.backend` - Call Groq API

## Development

### Project Structure

```
ai-story-generator/
├── src/
│   ├── resolver.js          # Backend logic and API handlers
│   └── frontend/
│       └── index.jsx        # React UI components
├── static/
│   ├── index.html           # Main HTML file
│   └── src/
│       ├── App.jsx          # Main React app
│       ├── StoryRow.jsx     # Individual story component
│       └── ...              # Other UI components
├── manifest.yml             # Forge app configuration
└── package.json             # Dependencies and scripts
```

### Key Backend Features

#### Storage Schema

- `drafts:{cloudId}:{epicId}:{version}` → DraftBundle JSON (request params, raw model JSON, parsed items, lint summary, createdAt)
- `mapping:{cloudId}:{projectId}` → cached createmeta (issue types, required fields, field IDs including Epic link field)
- `templates:{cloudId}:{projectId}:{name}:{version}` → saved Action presets and defaults
- `audit:{cloudId}:{epicId}` (append-only) → generate/publish events
- `idemp:{cloudId}` → idempotency keys for 7 days

#### Epic Linking Strategy

1. **Company-managed projects**: Uses Epic Link custom field (e.g., `customfield_10014`)
2. **Team-managed projects**: Uses parent relationship to Epic
3. **Fallback**: Dedicated "add to epic" endpoint if available

#### Idempotency & Hashing

- Computes `draftHash = sha256(projectId + epicId + summary + join(AC))`
- Idempotency key: `{epicId}:{draftHash}` stored for 7 days
- Prevents duplicate issues on repeated publish attempts

#### JSON Validation & Repair

- Expects strict JSON from Groq
- Extracts first balanced `{...}` block if prose appears
- Repairs common issues (trailing commas, unescaped quotes)
- Validates against schema with detailed error reporting

#### Linting

- Summary length validation (10-120 characters)
- Acceptance criteria minimum (3 lines for stories/tasks)
- Vague terms detection (configurable list)
- Returns warnings with tempId for frontend display

### Local Development

1. **Start development tunnel**
   ```bash
   forge tunnel
   ```

2. **Make changes and deploy**
   ```bash
   forge deploy
   forge install --upgrade
   ```

### Key Files

- **`src/resolver.js`**: Contains all backend logic including:
  - Groq API integration with action-based prompts
  - Jira issue creation with Epic linking
  - Versioned draft management
  - Idempotent publishing with hash-based deduplication
  - Project mapping and issue type discovery
  - JSON validation and repair
  - Server-side linting

- **`src/frontend/index.jsx`**: Main UI component with:
  - Action builder interface
  - Draft management and versioning
  - Publishing controls with issue type selection
  - Linting display and warnings

## API Reference

### Resolvers

#### `generateFromActions`
Generates user stories from defined actions.

**Parameters:**
- `epic`: Epic object with id, key, summary, description
- `project`: Project object with id, key
- `actions`: Array of action objects with name and details
- `preferences`: Generation preferences (maxItems, defaultIssueType, acStyle, temperature)

#### `getProjectIssueTypes`
Discovers available issue types and Epic linking strategy for a project.

**Parameters:**
- `projectId`: Jira project ID

**Returns:**
- Issue types with IDs and metadata
- Epic Link field ID (if available)
- Project type (company vs team-managed)

#### `getDrafts`
Retrieves the latest draft bundle for an epic.

**Parameters:**
- `epicId`: Epic ID

#### `publishDrafts`
Publishes selected draft items to Jira with idempotency protection.

**Parameters:**
- `epic`: Epic object
- `project`: Project object
- `draftBundleId`: Bundle identifier
- `rows`: Array of draft items to publish

## Troubleshooting

### Common Issues

1. **"forge command not found"**
   - Install Forge CLI: `npm install -g @forge/cli`
   - Or use: `npx @forge/cli@latest -- <command>`

2. **Groq API errors**
   - Verify your API key is set correctly
   - Check Groq service status
   - Ensure you have sufficient quota

3. **Jira permission errors**
   - Verify app permissions in manifest.yml
   - Check that the app is installed in your Jira instance

4. **Stories not linking to epic**
   - Ensure you're viewing an epic (not a regular issue)
   - Check that the epic has the correct issue type
   - Verify Epic Link field exists in your project

5. **JSON parsing errors**
   - The app includes robust JSON repair
   - Check Groq response for malformed JSON
   - Review the prompt template for clarity

6. **Idempotency issues**
   - Check storage for existing idempotency keys
   - Verify hash computation is consistent
   - Review draft content for changes

### Performance Optimization

- **Caching**: Project mappings are cached for 6 hours
- **Idempotency**: Prevents duplicate work and API calls
- **Batch processing**: Processes multiple items efficiently
- **Error handling**: Graceful degradation with detailed error reporting

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For issues and questions:
1. Check the troubleshooting section above
2. Review the [Atlassian Forge documentation](https://developer.atlassian.com/platform/forge/)
3. Check [Groq documentation](https://console.groq.com/docs)
4. Review the API contracts and examples in this README
