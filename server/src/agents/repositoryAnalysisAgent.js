import { fetchKeyFiles, getRepoMetadata, getRepoTree } from '../services/githubService.js';
import { parseRepository } from '../services/repoParser.js';
import { parseGithubRepoUrl } from '../utils/githubUrl.js';

/**
 * RepositoryAnalysisAgent validates the GitHub URL, inspects public repo files,
 * and returns a structured stack/command/port/env-variable report.
 */
export async function runRepositoryAnalysisAgent(context) {
  const parsedUrl = parseGithubRepoUrl(context.repoUrl);
  if (!parsedUrl.valid) {
    return {
      status: 'failed',
      error: parsedUrl.error,
      data: null,
    };
  }

  let metadata;
  let filePaths;
  let files;

  try {
    metadata = await getRepoMetadata(parsedUrl.owner, parsedUrl.repo);
    filePaths = await getRepoTree(metadata.owner, metadata.repo, metadata.defaultBranch);
    if (filePaths.length === 0) {
      return {
        status: 'failed',
        error: 'The repository appears to be empty. Add application files and try again.',
        data: null,
      };
    }
    files = await fetchKeyFiles(metadata.owner, metadata.repo, metadata.defaultBranch, filePaths);
  } catch (err) {
    return {
      status: 'failed',
      error: err.message || 'Failed to read repository contents from GitHub.',
      data: null,
    };
  }

  const parsed = parseRepository({ filePaths, files });
  if (!parsed.supported) {
    return {
      status: 'failed',
      error: parsed.error,
      data: {
        metadata,
        detectedStack: 'unsupported',
      },
    };
  }

  return {
    status: 'completed',
    message: `Detected ${parsed.stackLabel} on port ${parsed.port} (${Object.keys(files).length} key files inspected).`,
    data: {
      metadata,
      files,
      filePaths,
      ...parsed,
    },
  };
}
