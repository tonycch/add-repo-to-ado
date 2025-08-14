const axios = require("axios");
const fs = require("fs-extra");
const yargs = require("yargs/yargs");
const { hideBin } = require("yargs/helpers");
const chalk = require("chalk");

class AzureDevOpsGitHubBulkAdder {
  constructor(organization, project, azureDevOpsPAT) {
    this.organization = organization;
    this.project = project;
    this.azureDevOpsPAT = azureDevOpsPAT;
    this.baseUrl = `https://dev.azure.com/${organization}`;
    this.apiVersion = "7.2-preview.4";

    // Setup axios instance with authentication
    this.axiosInstance = axios.create({
      baseURL: this.baseUrl,
      headers: {
        Authorization: `Basic ${Buffer.from(`:${azureDevOpsPAT}`).toString(
          "base64"
        )}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });
  }

  /**
   * Load repositories from JSON file
   * @param {string} filePath - Path to the JSON file containing repository details
   * @returns {Array} Array of repository objects
   */
  async loadRepositories(filePath) {
    try {
      console.log(chalk.blue(`📁 Loading repositories from: ${filePath}`));
      const data = await fs.readJson(filePath);

      if (!Array.isArray(data.repositories)) {
        throw new Error('JSON file must contain a "repositories" array');
      }

      console.log(
        chalk.green(`✅ Loaded ${data.repositories.length} repositories`)
      );
      return data.repositories;
    } catch (error) {
      console.error(
        chalk.red(`❌ Error loading repositories file: ${error.message}`)
      );
      throw error;
    }
  }

  /**
   * Validate repository object structure
   * @param {Object} repo - Repository object to validate
   * @returns {boolean} True if valid, false otherwise
   */
  validateRepository(repo) {
    const required = ["owner", "name"];
    const missing = required.filter((field) => !repo[field]);

    if (missing.length > 0) {
      console.error(
        chalk.red(
          `❌ Repository missing required fields: ${missing.join(", ")}`
        )
      );
      console.error(
        chalk.gray(`   Repository object: ${JSON.stringify(repo)}`)
      );
      return false;
    }

    return true;
  }

  /**
   * Generate service endpoint name based on repository details
   * @param {string} owner - Repository owner
   * @param {string} name - Repository name
   * @returns {string} Generated service endpoint name
   */
  generateEndpointName(owner, name) {
    // Convert to lowercase and replace special characters with hyphens
    const cleanOwner = owner.toLowerCase().replace(/[^a-z0-9]/g, "-");
    const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, "-");
    return `${cleanOwner}-${cleanName}-github`;
  }

  /**
   * Get project details from Azure DevOps
   * @returns {Object} Project details including ID
   */
  async getProjectDetails() {
    try {
      console.log(
        chalk.blue(`🔍 Getting project details for: ${this.project}`)
      );

      const response = await this.axiosInstance.get(
        `/_apis/projects/${encodeURIComponent(this.project)}?api-version=6.0`
      );

      console.log(
        chalk.green(
          `✅ Project found: ${response.data.name} (ID: ${response.data.id})`
        )
      );
      return response.data;
    } catch (error) {
      console.error(
        chalk.red(`❌ Error getting project details: ${error.message}`)
      );
      if (error.response) {
        console.error(chalk.gray(`   Status: ${error.response.status}`));
        console.error(
          chalk.gray(
            `   Response: ${JSON.stringify(error.response.data, null, 2)}`
          )
        );
      }
      throw error;
    }
  }

  /**
   * Check if service endpoint already exists
   * @param {string} endpointName - Name of the service endpoint to check
   * @returns {boolean} True if exists, false otherwise
   */
  async checkEndpointExists(endpointName) {
    try {
      const response = await this.axiosInstance.get(
        `/_apis/serviceendpoint/endpoints?api-version=${this.apiVersion}`
      );

      const existingEndpoint = response.data.value.find(
        (endpoint) => endpoint.name === endpointName
      );

      return !!existingEndpoint;
    } catch (error) {
      console.error(
        chalk.yellow(
          `⚠️  Warning: Could not check for existing endpoints: ${error.message}`
        )
      );
      return false;
    }
  }

  /**
   * Create GitHub service endpoint payload
   * @param {Object} repo - Repository details
   * @param {Object} projectDetails - Azure DevOps project details
   * @param {string} githubPAT - GitHub Personal Access Token
   * @returns {Object} Service endpoint payload
   */
  createServiceEndpointPayload(repo, projectDetails, githubPAT) {
    const endpointName = this.generateEndpointName(repo.owner, repo.name);
    const description =
      repo.description ||
      `GitHub service connection for ${repo.owner}/${repo.name}`;
    const repositoryUrl = `https://github.com/${repo.owner}/${repo.name}`;

    return {
      data: {
        // GitHub-specific data can be added here if needed
      },
      name: endpointName,
      type: "github",
      url: repositoryUrl,
      authorization: {
        parameters: {
          accessToken: githubPAT,
        },
        scheme: "PersonalAccessToken",
      },
      isShared: repo.isShared || false,
      isReady: true,
      description: description,
      serviceEndpointProjectReferences: [
        {
          projectReference: {
            id: projectDetails.id,
            name: projectDetails.name,
          },
          name: endpointName,
          description: description,
        },
      ],
    };
  }

  /**
   * Create a single GitHub service endpoint
   * @param {Object} repo - Repository details
   * @param {Object} projectDetails - Azure DevOps project details
   * @param {string} githubPAT - GitHub Personal Access Token
   * @returns {Object} Result object with success status and details
   */
  async createServiceEndpoint(repo, projectDetails, githubPAT) {
    const endpointName = this.generateEndpointName(repo.owner, repo.name);

    try {
      console.log(chalk.blue(`🔨 Creating service endpoint: ${endpointName}`));

      // Check if endpoint already exists
      const exists = await this.checkEndpointExists(endpointName);
      if (exists) {
        console.log(
          chalk.yellow(`⚠️  Service endpoint already exists: ${endpointName}`)
        );
        return {
          success: true,
          skipped: true,
          endpointName,
          repository: `${repo.owner}/${repo.name}`,
          message: "Service endpoint already exists",
        };
      }

      const payload = this.createServiceEndpointPayload(
        repo,
        projectDetails,
        githubPAT
      );

      const response = await this.axiosInstance.post(
        `/_apis/serviceendpoint/endpoints?api-version=${this.apiVersion}`,
        payload
      );

      console.log(
        chalk.green(`✅ Successfully created service endpoint: ${endpointName}`)
      );
      console.log(chalk.gray(`   Repository: ${repo.owner}/${repo.name}`));
      console.log(chalk.gray(`   Endpoint ID: ${response.data.id}`));

      return {
        success: true,
        skipped: false,
        endpointName,
        endpointId: response.data.id,
        repository: `${repo.owner}/${repo.name}`,
        message: "Service endpoint created successfully",
      };
    } catch (error) {
      console.error(
        chalk.red(`❌ Failed to create service endpoint: ${endpointName}`)
      );
      console.error(chalk.red(`   Repository: ${repo.owner}/${repo.name}`));
      console.error(chalk.red(`   Error: ${error.message}`));

      if (error.response) {
        console.error(chalk.gray(`   Status: ${error.response.status}`));
        console.error(
          chalk.gray(
            `   Response: ${JSON.stringify(error.response.data, null, 2)}`
          )
        );
      }

      return {
        success: false,
        skipped: false,
        endpointName,
        repository: `${repo.owner}/${repo.name}`,
        error: error.message,
        statusCode: error.response?.status,
      };
    }
  }

  /**
   * Process all repositories and create service endpoints
   * @param {Array} repositories - Array of repository objects
   * @param {string} githubPAT - GitHub Personal Access Token
   * @returns {Object} Summary of results
   */
  async processRepositories(repositories, githubPAT) {
    console.log(
      chalk.blue(
        `\n🚀 Starting bulk creation of ${repositories.length} GitHub service endpoints...\n`
      )
    );

    // Get project details first
    const projectDetails = await this.getProjectDetails();

    const results = {
      total: repositories.length,
      successful: 0,
      failed: 0,
      skipped: 0,
      details: [],
    };

    for (let i = 0; i < repositories.length; i++) {
      const repo = repositories[i];

      console.log(
        chalk.cyan(
          `\n[${i + 1}/${repositories.length}] Processing repository: ${
            repo.owner
          }/${repo.name}`
        )
      );

      // Validate repository object
      if (!this.validateRepository(repo)) {
        results.failed++;
        results.details.push({
          success: false,
          repository: `${repo.owner || "unknown"}/${repo.name || "unknown"}`,
          error: "Invalid repository object",
        });
        continue;
      }

      // Create service endpoint
      const result = await this.createServiceEndpoint(
        repo,
        projectDetails,
        githubPAT
      );
      results.details.push(result);

      if (result.success && !result.skipped) {
        results.successful++;
      } else if (result.skipped) {
        results.skipped++;
      } else {
        results.failed++;
      }

      // Add a small delay to avoid rate limiting
      if (i < repositories.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    return results;
  }

  /**
   * Print summary of results
   * @param {Object} results - Results object from processRepositories
   */
  printSummary(results) {
    console.log(chalk.blue("\n📊 SUMMARY"));
    console.log(chalk.blue("=".repeat(50)));
    console.log(chalk.white(`Total repositories processed: ${results.total}`));
    console.log(chalk.green(`✅ Successfully created: ${results.successful}`));
    console.log(
      chalk.yellow(`⚠️  Skipped (already exist): ${results.skipped}`)
    );
    console.log(chalk.red(`❌ Failed: ${results.failed}`));

    if (results.failed > 0) {
      console.log(chalk.red("\n❌ FAILED REPOSITORIES:"));
      results.details
        .filter((r) => !r.success)
        .forEach((r) => {
          console.log(chalk.red(`   • ${r.repository}: ${r.error}`));
        });
    }

    if (results.skipped > 0) {
      console.log(chalk.yellow("\n⚠️  SKIPPED REPOSITORIES:"));
      results.details
        .filter((r) => r.skipped)
        .forEach((r) => {
          console.log(chalk.yellow(`   • ${r.repository}: ${r.message}`));
        });
    }

    if (results.successful > 0) {
      console.log(chalk.green("\n✅ SUCCESSFULLY CREATED:"));
      results.details
        .filter((r) => r.success && !r.skipped)
        .forEach((r) => {
          console.log(chalk.green(`   • ${r.repository} → ${r.endpointName}`));
        });
    }
  }
}

/**
 * Main function to run the bulk add process
 */
async function main() {
  const argv = yargs(hideBin(process.argv))
    .usage("Usage: $0 [options]")
    .option("organization", {
      alias: "o",
      type: "string",
      description: "Azure DevOps organization name",
      demandOption: true,
    })
    .option("project", {
      alias: "p",
      type: "string",
      description: "Azure DevOps project name",
      demandOption: true,
    })
    .option("repos-file", {
      alias: "f",
      type: "string",
      description: "Path to JSON file containing repository details",
      default: "./repositories.json",
    })
    .option("azure-pat", {
      alias: "a",
      type: "string",
      description:
        "Azure DevOps Personal Access Token (can also use AZURE_DEVOPS_PAT env var)",
    })
    .option("github-pat", {
      alias: "g",
      type: "string",
      description:
        "GitHub Personal Access Token (can also use GITHUB_PAT env var)",
    })
    .example(
      "$0 -o myorg -p myproject -f repos.json",
      "Create service endpoints for repositories in repos.json"
    )
    .example(
      "$0 --organization myorg --project myproject --repos-file ./data/repos.json",
      "Using long form options"
    )
    .help()
    .alias("help", "h").argv;

  try {
    // Get tokens from command line or environment variables
    const azureDevOpsPAT = argv["azure-pat"] || process.env.AZURE_DEVOPS_PAT;
    const githubPAT = argv["github-pat"] || process.env.GITHUB_PAT;

    if (!azureDevOpsPAT) {
      console.error(
        chalk.red(
          "❌ Azure DevOps Personal Access Token is required. Use --azure-pat or set AZURE_DEVOPS_PAT environment variable."
        )
      );
      process.exit(1);
    }

    if (!githubPAT) {
      console.error(
        chalk.red(
          "❌ GitHub Personal Access Token is required. Use --github-pat or set GITHUB_PAT environment variable."
        )
      );
      process.exit(1);
    }

    console.log(
      chalk.green("🚀 Azure DevOps GitHub Bulk Service Endpoint Creator")
    );
    console.log(chalk.green("=".repeat(60)));
    console.log(chalk.white(`Organization: ${argv.organization}`));
    console.log(chalk.white(`Project: ${argv.project}`));
    console.log(chalk.white(`Repositories file: ${argv["repos-file"]}`));
    console.log(
      chalk.white(`Azure DevOps PAT: ${"*".repeat(azureDevOpsPAT.length)}`)
    );
    console.log(chalk.white(`GitHub PAT: ${"*".repeat(githubPAT.length)}`));

    // Initialize the bulk adder
    const bulkAdder = new AzureDevOpsGitHubBulkAdder(
      argv.organization,
      argv.project,
      azureDevOpsPAT
    );

    // Load repositories
    const repositories = await bulkAdder.loadRepositories(argv["repos-file"]);

    // Process repositories
    const results = await bulkAdder.processRepositories(
      repositories,
      githubPAT
    );

    // Print summary
    bulkAdder.printSummary(results);

    // Exit with appropriate code
    if (results.failed > 0) {
      console.log(
        chalk.red(
          "\n⚠️  Some operations failed. Check the logs above for details."
        )
      );
      process.exit(1);
    } else {
      console.log(chalk.green("\n🎉 All operations completed successfully!"));
      process.exit(0);
    }
  } catch (error) {
    console.error(chalk.red(`\n💥 Fatal error: ${error.message}`));
    if (error.stack) {
      console.error(chalk.gray(error.stack));
    }
    process.exit(1);
  }
}

// Run the main function if this script is executed directly
if (require.main === module) {
  main();
}

module.exports = AzureDevOpsGitHubBulkAdder;
