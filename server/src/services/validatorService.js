import YAML from 'yaml';
import { findNonEmptyEnvValues, findSecretMatches } from '../utils/secretPatterns.js';

function getFile(files, path) {
  return files.find((f) => f.path === path) || null;
}

function summarizeItems(items) {
  return items.reduce(
    (acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    },
    { pass: 0, warning: 0, fail: 0 }
  );
}

/**
 * Deterministic validation checks for generated DevOps files.
 * Safe to re-run whenever a user edits a generated file.
 */
export function validateGeneratedFiles({
  generatedFiles = [],
  detectedStack = '',
  port = null,
  stackDetails = {},
}) {
  const items = [];

  const dockerfile = getFile(generatedFiles, 'Dockerfile');
  const dockerignore = getFile(generatedFiles, '.dockerignore');
  const envExample = getFile(generatedFiles, '.env.example');
  const workflow = getFile(generatedFiles, '.github/workflows/ci-cd.yml');
  const compose = getFile(generatedFiles, 'docker-compose.yml');

  // 1. Dockerfile structure checks
  if (!dockerfile) {
    items.push({
      rule: 'Dockerfile present',
      status: 'fail',
      file: 'Dockerfile',
      message: 'Dockerfile is missing.',
      explanation: 'Every containerized deployment needs a Dockerfile at the repository root.',
    });
  } else {
    const content = dockerfile.content || '';
    const hasFrom = /^FROM\s+\S+/im.test(content);
    const hasWorkdir = /^WORKDIR\s+\S+/im.test(content);
    const hasInstall = /\b(npm\s+(?:ci|install)|pip\s+install)\b/i.test(content);
    const hasCopy = /^COPY\s+/im.test(content);
    const hasCmd = /^(CMD|ENTRYPOINT)\s+/im.test(content);

    items.push({
      rule: 'Dockerfile base image & WORKDIR',
      status: hasFrom && hasWorkdir ? 'pass' : 'fail',
      file: 'Dockerfile',
      message:
        hasFrom && hasWorkdir
          ? 'Valid FROM base image and WORKDIR are defined.'
          : 'Dockerfile is missing a FROM base image or WORKDIR instruction.',
      explanation:
        'FROM selects the runtime image and WORKDIR keeps file paths predictable inside the container.',
    });

    items.push({
      rule: 'Dockerfile install, COPY & start command',
      status: hasInstall && hasCopy && hasCmd ? 'pass' : 'fail',
      file: 'Dockerfile',
      message:
        hasInstall && hasCopy && hasCmd
          ? 'Dependency install, COPY steps, and CMD/ENTRYPOINT are present.'
          : 'Dockerfile is missing dependency installation, COPY, or a start command (CMD/ENTRYPOINT).',
      explanation: 'Docker needs these steps to install packages, include your source code, and boot the app.',
    });

    // 2. Exposed port matches detected port or PORT handling
    const exposeMatch = content.match(/^EXPOSE\s+(\d{2,5})/im);
    const exposedPort = exposeMatch ? Number(exposeMatch[1]) : null;
    if (!exposedPort) {
      items.push({
        rule: 'Exposed port check',
        status: 'warning',
        file: 'Dockerfile',
        message: 'No EXPOSE port instruction found in Dockerfile.',
        explanation: 'Adding EXPOSE helps platforms and developers know which port the container listens on.',
      });
    } else if (port && exposedPort !== Number(port)) {
      items.push({
        rule: 'Exposed port check',
        status: 'fail',
        file: 'Dockerfile',
        message: `Dockerfile exposes port ${exposedPort}, which does not match detected port ${port}.`,
        explanation: 'Mismatched ports cause deployment health checks and incoming traffic to fail.',
      });
    } else {
      items.push({
        rule: 'Exposed port check',
        status: 'pass',
        file: 'Dockerfile',
        message: `Dockerfile exposes port ${exposedPort}, matching the detected application port.`,
        explanation: 'Consistent ports ensure containers bind and route requests cleanly.',
      });
    }
  }

  // 3. .dockerignore checks
  if (!dockerignore) {
    items.push({
      rule: '.dockerignore present',
      status: 'warning',
      file: '.dockerignore',
      message: '.dockerignore is missing.',
      explanation: 'Without .dockerignore, large local folders and secret .env files may be copied into the image.',
    });
  } else {
    const text = dockerignore.content || '';
    const ignoresEnv = /^\.env\b/m.test(text);
    const ignoresDeps =
      detectedStack === 'python-fastapi' ? /__pycache__|\.venv|venv/i.test(text) : /node_modules/i.test(text);
    const ignoresArtifacts =
      detectedStack === 'python-fastapi' ? /\.pyc|tests/i.test(text) : /\b(dist|build|coverage)\b/i.test(text);

    items.push({
      rule: '.dockerignore excludes secrets & artifacts',
      status: ignoresEnv && ignoresDeps ? (ignoresArtifacts ? 'pass' : 'warning') : 'fail',
      file: '.dockerignore',
      message:
        ignoresEnv && ignoresDeps
          ? ignoresArtifacts
            ? '.dockerignore excludes .env, dependencies, and build artifacts.'
            : '.dockerignore excludes .env and dependencies, consider ignoring build artifacts too.'
          : '.dockerignore must exclude both .env files and dependency folders.',
      explanation: 'Excluding .env prevents secret leakage; excluding dependencies keeps image builds fast.',
    });
  }

  // 4. .env.example names-only check
  if (!envExample) {
    items.push({
      rule: '.env.example present',
      status: 'warning',
      file: '.env.example',
      message: '.env.example is missing.',
      explanation: 'An example file documents required environment variable names for collaborators.',
    });
  } else {
    const populatedVars = findNonEmptyEnvValues(envExample.content);
    items.push({
      rule: '.env.example contains names only',
      status: populatedVars.length === 0 ? 'pass' : 'fail',
      file: '.env.example',
      message:
        populatedVars.length === 0
          ? '.env.example lists environment-variable names with blank values only.'
          : `.env.example contains non-empty values for: ${populatedVars.join(', ')}.`,
      explanation: 'Never put real credentials or secret values inside .env.example because it gets committed to Git.',
    });
  }

  // 5. Hardcoded secret scan across ALL generated files
  const secretFindings = [];
  for (const file of generatedFiles) {
    const matches = findSecretMatches(file.content);
    if (matches.length > 0) {
      secretFindings.push(`${file.path} (${matches.join(', ')})`);
    }
  }
  items.push({
    rule: 'Hardcoded secret scan',
    status: secretFindings.length === 0 ? 'pass' : 'fail',
    file: secretFindings.length > 0 ? secretFindings[0].split(' ')[0] : 'all files',
    message:
      secretFindings.length === 0
        ? 'No hardcoded passwords, tokens, API keys, or private keys detected.'
        : `Possible hardcoded secret detected in: ${secretFindings.join('; ')}.`,
    explanation: 'Secrets must always be injected via environment variables or hosting secret managers, never committed.',
  });

  // 6. GitHub Actions YAML & script-existence validation
  if (!workflow) {
    items.push({
      rule: 'CI/CD workflow valid YAML',
      status: 'warning',
      file: '.github/workflows/ci-cd.yml',
      message: 'GitHub Actions workflow file is missing.',
      explanation: 'CI workflows automate lint, test, and Docker build checks on every push and pull request.',
    });
  } else {
    let parsedWorkflow = null;
    try {
      parsedWorkflow = YAML.parse(workflow.content);
      if (!parsedWorkflow || typeof parsedWorkflow !== 'object') {
        throw new Error('Workflow YAML did not parse to an object.');
      }
      const hasTrigger = Boolean(parsedWorkflow.on);
      const hasJobs = Boolean(parsedWorkflow.jobs && Object.keys(parsedWorkflow.jobs).length > 0);
      items.push({
        rule: 'CI/CD workflow valid YAML',
        status: hasTrigger && hasJobs ? 'pass' : 'fail',
        file: '.github/workflows/ci-cd.yml',
        message:
          hasTrigger && hasJobs
            ? 'Workflow is valid YAML with triggers and job definitions.'
            : 'Workflow YAML is missing top-level "on" triggers or "jobs".',
        explanation: 'GitHub Actions requires valid YAML containing event triggers and at least one job.',
      });
    } catch (err) {
      items.push({
        rule: 'CI/CD workflow valid YAML',
        status: 'fail',
        file: '.github/workflows/ci-cd.yml',
        message: `Invalid YAML syntax: ${err.message}`,
        explanation: 'Fix indentation or syntax errors so GitHub Actions can parse the pipeline.',
      });
    }

    // Check against invented npm scripts when stackDetails includes script metadata.
    const content = workflow.content || '';
    const inventedScripts = [];
    if (detectedStack === 'node-express' || detectedStack === 'react-vite') {
      const scripts = stackDetails?.scripts;
      if (scripts) {
        if (!scripts.lint && /npm(?:\s+--prefix\s+\S+)?\s+run\s+lint\b/.test(content)) {
          inventedScripts.push('lint');
        }
        if (!scripts.test && /npm(?:\s+--prefix\s+\S+)?\s+test\b/.test(content)) {
          inventedScripts.push('test');
        }
        if (!scripts.build && /npm(?:\s+--prefix\s+\S+)?\s+run\s+build\b/.test(content)) {
          inventedScripts.push('build');
        }
      }
    }
    if (inventedScripts.length > 0) {
      items.push({
        rule: 'CI/CD scripts match repository',
        status: 'fail',
        file: '.github/workflows/ci-cd.yml',
        message: `Workflow references missing npm script(s): ${inventedScripts.join(', ')}.`,
        explanation: 'Only run npm scripts that exist in package.json, otherwise CI fails immediately.',
      });
    } else if (parsedWorkflow) {
      items.push({
        rule: 'CI/CD scripts match repository',
        status: 'pass',
        file: '.github/workflows/ci-cd.yml',
        message: 'CI/CD commands match detected repository scripts without inventing missing scripts.',
        explanation: 'Matching actual scripts ensures the generated workflow runs cleanly on GitHub.',
      });
    }
  }

  // 7. Docker Compose consistency check (when generated)
  if (compose) {
    try {
      const parsedCompose = YAML.parse(compose.content);
      const services = parsedCompose?.services;
      if (!services || typeof services !== 'object' || Object.keys(services).length === 0) {
        items.push({
          rule: 'Docker Compose consistency',
          status: 'fail',
          file: 'docker-compose.yml',
          message: 'docker-compose.yml has no valid "services" definitions.',
          explanation: 'Compose files must define at least one service to run containers together.',
        });
      } else {
        const serviceNames = Object.keys(services);
        const serverService = services.server;
        const portMapped =
          !port ||
          !serverService ||
          (Array.isArray(serverService.ports) &&
            serverService.ports.some((p) => String(p).includes(String(port))));

        items.push({
          rule: 'Docker Compose consistency',
          status: portMapped ? 'pass' : 'fail',
          file: 'docker-compose.yml',
          message: portMapped
            ? `Valid Compose YAML with services (${serviceNames.join(', ')}) and consistent port mappings.`
            : `Compose server service does not expose detected port ${port}.`,
          explanation: 'Keeping Compose service ports aligned with the Dockerfile avoids connection errors.',
        });
      }
    } catch (err) {
      items.push({
        rule: 'Docker Compose consistency',
        status: 'fail',
        file: 'docker-compose.yml',
        message: `Invalid docker-compose.yml YAML: ${err.message}`,
        explanation: 'Fix indentation or syntax so Docker Compose can load the services.',
      });
    }
  }

  return {
    summary: summarizeItems(items),
    items,
  };
}
