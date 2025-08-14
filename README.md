# Azure DevOps GitHub Bulk Service Endpoint Creator

A Node.js script to automate adding GitHub repositories in bulk as service endpoints in Azure DevOps projects using the Azure DevOps REST API.

## Features

- ✅ Bulk creation of GitHub service endpoints
- ✅ Personal Access Token authentication for both Azure DevOps and GitHub
- ✅ JSON file-based repository configuration
- ✅ Intelligent naming convention (`{owner}-{repo}-github`)
- ✅ Duplicate detection and skipping
- ✅ Comprehensive error handling and logging
- ✅ Colored console output for better readability
- ✅ Progress tracking and detailed summary reports
- ✅ Rate limiting protection
- ✅ Command-line interface with validation

## Prerequisites

- Node.js 14.x or higher
- Azure DevOps organization and project
- **Azure DevOps Personal Access Token** with specific permissions (see [Token Setup](#token-setup) below)
- **GitHub Personal Access Token** with repository access (see [Token Setup](#token-setup) below)

## Token Setup

### Azure DevOps Personal Access Token

**Create Token:** [https://dev.azure.com/{your-organization}/\_usersSettings/tokens](https://dev.azure.com/{your-organization}/_usersSettings/tokens)

Replace `{your-organization}` with your actual Azure DevOps organization name.

**Required Permissions:**

- **Service Connections**: Read, query & manage
- **Project and Team**: Read (to access project details)

**Steps:**

1. Navigate to your Azure DevOps organization
2. Click on your profile picture → User settings → Personal access tokens
3. Click "New Token"
4. Give it a descriptive name (e.g., "GitHub Service Endpoints Script")
5. Set expiration as needed
6. Under "Scopes", select "Custom defined"
7. Check the following permissions:
   - **Service Connections**: Read, query & manage
   - **Project and Team**: Read
8. Click "Create"
9. **Important**: Copy the token immediately as it won't be shown again

### GitHub Personal Access Token

**Create Token:** [https://github.com/settings/tokens](https://github.com/settings/tokens)

**Required Scopes:**

- `repo` (Full control of private repositories) - **OR**
- `public_repo` (Access public repositories only) - if you only need access to public repos

**Steps:**

1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Click "Generate new token" → "Generate new token (classic)"
3. Give it a descriptive name (e.g., "Azure DevOps Service Endpoints")
4. Set expiration as needed
5. Select the appropriate scopes:
   - For **private repositories**: Check `repo` (this includes all sub-scopes)
   - For **public repositories only**: Check `public_repo`
6. Click "Generate token"
7. **Important**: Copy the token immediately as it won't be shown again

**Note**: The GitHub token is used in the service endpoint configuration for Azure DevOps to authenticate with GitHub repositories. The level of access depends on whether you need to access private or public repositories.

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

## Configuration

### 1. Create a repositories JSON file

Create a JSON file (e.g., `repositories.json`) with the following structure:

```json
{
  "repositories": [
    {
      "owner": "microsoft",
      "name": "vscode",
      "description": "Visual Studio Code repository",
      "isShared": false
    },
    {
      "owner": "facebook",
      "name": "react",
      "description": "React JavaScript library",
      "isShared": true
    }
  ]
}
```

**Required fields:**

- `owner`: GitHub repository owner (username or organization)
- `name`: GitHub repository name

**Optional fields:**

- `description`: Description for the service endpoint (defaults to auto-generated)
- `isShared`: Whether the service endpoint should be shared across projects (defaults to `false`)

### 2. Set up authentication

You can provide authentication tokens via command line arguments or environment variables:

**Environment Variables (recommended):**

```bash
export AZURE_DEVOPS_PAT="your-azure-devops-personal-access-token"
export GITHUB_PAT="your-github-personal-access-token"
```

**Command Line Arguments:**

```bash
--azure-pat "your-azure-devops-personal-access-token"
--github-pat "your-github-personal-access-token"
```

## Usage

### Basic Usage

```bash
node index.js --organization "your-org" --project "your-project"
```

### With Custom Repository File

```bash
node index.js --organization "your-org" --project "your-project" --repos-file "./my-repos.json"
```

### With Inline Authentication

```bash
node index.js \
  --organization "your-org" \
  --project "your-project" \
  --repos-file "./repositories.json" \
  --azure-pat "your-azure-pat" \
  --github-pat "your-github-pat"
```

### Using npm script

```bash
npm start -- --organization "your-org" --project "your-project"
```

## Command Line Options

| Option           | Alias | Required | Description                                                          |
| ---------------- | ----- | -------- | -------------------------------------------------------------------- |
| `--organization` | `-o`  | Yes      | Azure DevOps organization name                                       |
| `--project`      | `-p`  | Yes      | Azure DevOps project name                                            |
| `--repos-file`   | `-f`  | No       | Path to JSON file with repositories (default: `./repositories.json`) |
| `--azure-pat`    | `-a`  | No\*     | Azure DevOps Personal Access Token                                   |
| `--github-pat`   | `-g`  | No\*     | GitHub Personal Access Token                                         |
| `--help`         | `-h`  | No       | Show help information                                                |

\*Required if not set via environment variables

## Service Endpoint Naming Convention

The script uses the following naming convention for service endpoints:

```
{owner}-{repo}-github
```

Examples:

- `microsoft/vscode` → `microsoft-vscode-github`
- `facebook/react` → `facebook-react-github`
- `my-org/my-repo` → `my-org-my-repo-github`

Special characters in owner and repository names are replaced with hyphens and converted to lowercase.

## Error Handling

The script includes comprehensive error handling:

- **Validation**: Validates repository objects and required fields
- **Duplicate Detection**: Checks for existing service endpoints and skips them
- **Continuation**: Continues processing remaining repositories if one fails
- **Detailed Logging**: Provides detailed error messages and HTTP response details
- **Rate Limiting**: Includes delays between requests to avoid rate limiting
- **Exit Codes**: Returns appropriate exit codes for CI/CD integration

## Output Example

```
🚀 Azure DevOps GitHub Bulk Service Endpoint Creator
============================================================
Organization: myorg
Project: myproject
Repositories file: ./repositories.json
Azure DevOps PAT: **********************
GitHub PAT: ******************

📁 Loading repositories from: ./repositories.json
✅ Loaded 3 repositories

🚀 Starting bulk creation of 3 GitHub service endpoints...

🔍 Getting project details for: myproject
✅ Project found: MyProject (ID: 12345678-1234-1234-1234-123456789012)

[1/3] Processing repository: microsoft/vscode
🔨 Creating service endpoint: microsoft-vscode-github
✅ Successfully created service endpoint: microsoft-vscode-github
   Repository: microsoft/vscode
   Endpoint ID: 87654321-4321-4321-4321-210987654321

[2/3] Processing repository: facebook/react
⚠️  Service endpoint already exists: facebook-react-github

[3/3] Processing repository: nodejs/node
🔨 Creating service endpoint: nodejs-node-github
✅ Successfully created service endpoint: nodejs-node-github
   Repository: nodejs/node
   Endpoint ID: 11111111-2222-3333-4444-555555555555

📊 SUMMARY
==================================================
Total repositories processed: 3
✅ Successfully created: 2
⚠️  Skipped (already exist): 1
❌ Failed: 0

⚠️  SKIPPED REPOSITORIES:
   • facebook/react: Service endpoint already exists

✅ SUCCESSFULLY CREATED:
   • microsoft/vscode → microsoft-vscode-github
   • nodejs/node → nodejs-node-github

🎉 All operations completed successfully!
```

## Azure DevOps Permissions

Your Azure DevOps Personal Access Token needs the following permissions (see [Token Setup](#token-setup) for detailed instructions):

- **Service Connections**: Read, query & manage
- **Project and Team**: Read

## GitHub Permissions

Your GitHub Personal Access Token needs the following scopes (see [Token Setup](#token-setup) for detailed instructions):

- `repo` (Full control of private repositories) - **OR**
- `public_repo` (Access public repositories) - for public repos only

## Security Notes

- **Never commit your Personal Access Tokens to version control**
- Use environment variables or secure configuration management for tokens
- Set appropriate expiration dates for your tokens
- Use the principle of least privilege - only grant the minimum required permissions
- Regularly review and rotate your tokens
- Consider using Azure DevOps service principals or GitHub Apps for production scenarios

## Troubleshooting

### Common Issues

1. **"Project not found"**

   - Verify the organization and project names are correct
   - Ensure your Azure DevOps PAT has access to the project

2. **"Unauthorized"**

   - Check your Azure DevOps PAT has sufficient permissions (see [Token Setup](#token-setup))
   - Verify the PAT hasn't expired
   - Ensure you have the correct organization and project names
   - Test your token by accessing the Azure DevOps REST API directly

3. **"GitHub authentication issues"**

   - Verify your GitHub PAT has the correct scopes (see [Token Setup](#token-setup))
   - Check if the GitHub PAT hasn't expired
   - Ensure the GitHub PAT has access to the repositories you're trying to add

4. **"Service endpoint type 'github' not found"**

   - This might indicate the GitHub service endpoint type isn't available in your Azure DevOps organization
   - Try using `"type": "git"` instead in the payload

5. **Rate limiting errors**
   - The script includes built-in delays, but you may need to increase them for large batches
   - Consider processing repositories in smaller batches

### Debug Mode

For detailed debugging, you can modify the script to log the full request/response:

```javascript
// Add this after the axios instance creation
this.axiosInstance.interceptors.request.use((request) => {
  console.log("Request:", JSON.stringify(request, null, 2));
  return request;
});
```

## Contributing

Feel free to submit issues and enhancement requests!

## License

MIT License - see LICENSE file for details.
