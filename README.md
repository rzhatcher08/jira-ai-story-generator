# Jira AI Story Generator

An Atlassian Forge app that uses AI (Groq) to automatically generate user stories for Jira epics. This app integrates with Jira Cloud and creates well-structured user stories with acceptance criteria.

## Features

- 🤖 **AI-Powered Story Generation**: Uses Groq's Llama3-70b model to generate user stories
- 📋 **Structured Output**: Creates stories with summaries, descriptions, and acceptance criteria
- 🎯 **Epic Integration**: Automatically links generated stories to the current epic
- 💾 **Draft Management**: Save, load, and manage story drafts before publishing
- 🚀 **One-Click Publishing**: Publish multiple stories to Jira with a single click
- 🎨 **Modern UI**: Clean, intuitive interface built with Forge UI Kit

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
- `storage:app` - Store draft data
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
  - Groq API integration
  - Jira issue creation
  - Draft management
  - Epic linking

- **`src/frontend/index.jsx`**: Main UI component with:
  - Story generation interface
  - Draft management
  - Publishing controls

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
