import { describe, expect, it } from 'vitest';
import { analyzeErrorLog } from '../src/services/logAnalyzer.js';
import { redactSecrets } from '../src/utils/logRedactor.js';
import { MAX_LOG_LENGTH, truncateLog } from '../src/utils/truncate.js';

const CATEGORY_CASES = [
  ['port_in_use', 'Error: listen EADDRINUSE: address already in use :::5000'],
  ['missing_node_module', "Error: Cannot find module 'express'"],
  ['missing_npm_script', 'npm error Missing script: "build"'],
  ['docker_copy_not_found', 'COPY failed: file not found in build context: stat server/package.json: file does not exist'],
  ['mongodb_connection_failure', 'MongooseServerSelectionError: connect ECONNREFUSED 127.0.0.1:27017'],
  ['missing_env_var', 'Error: JWT_SECRET must be set in production.'],
  ['cors_error', "Access to fetch has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header"],
  ['permission_denied', 'EACCES: permission denied, open /app/dist/index.html'],
  ['invalid_yaml', 'YAMLParseError: bad indentation of a mapping entry at line 12'],
  ['vite_react_build_failure', '[vite]: Rollup failed to resolve import "./Missing.jsx"'],
  ['python_module_not_found', "ModuleNotFoundError: No module named 'fastapi'"],
  ['container_exit_start_cmd', 'app-server-1 exited with code 1\nsh: uvicorn: not found'],
];

describe('logAnalyzer and truncateLog', () => {
  it.each(CATEGORY_CASES)('detects category %s with evidence lines', (expectedCategory, logSample) => {
    const result = analyzeErrorLog(logSample);
    expect(result.matched).toBe(true);
    expect(result.category).toBe(expectedCategory);
    expect(result.title).toBeTruthy();
    expect(result.rootCause).toBeTruthy();
    expect(result.evidenceLines.length).toBeGreaterThan(0);
    expect(result.suggestedFix).toBeTruthy();
    expect(result.verificationStep).toBeTruthy();
  });

  it('classifies MongoServerError authentication failed after redacting DB_PASSWORD', () => {
    const fakePassword = 'mytestsecretvalue';
    const raw = `Error: MongoServerError: Authentication failed.\nDB_PASSWORD=${fakePassword}`;
    const { redactedText, redactionCount } = redactSecrets(raw);

    expect(redactionCount).toBe(1);
    expect(redactedText).not.toContain(fakePassword);

    const result = analyzeErrorLog(redactedText);
    expect(result.matched).toBe(true);
    expect(result.category).toBe('mongodb_connection_failure');
    expect(result.confidence).toBe('high');
    expect(result.evidenceLines.join('\n')).not.toContain(fakePassword);
    expect(result.evidenceLines[0]).toMatch(/Authentication failed/i);
    expect(result.suggestedFix).toMatch(/permissions/i);
    expect(result.suggestedFix).toMatch(/IP Access List/i);
  });

  it('classifies MongoDB error code 18 as mongodb_connection_failure', () => {
    const result = analyzeErrorLog('MongoServerError: command find requires authentication (code: 18)');
    expect(result.matched).toBe(true);
    expect(result.category).toBe('mongodb_connection_failure');
  });

  it('returns an honest unknown fallback without inventing a root cause', () => {
    const result = analyzeErrorLog('Something strange happened at subsystem alpha-42.\nExit status uncertain.');
    expect(result.matched).toBe(false);
    expect(result.category).toBe('unknown');
    expect(result.confidence).toBe('low');
    expect(result.rootCause).toMatch(/will not guess/i);
    expect(result.evidenceLines.length).toBeGreaterThan(0);
  });

  it('truncates oversized logs safely while marking wasTruncated', () => {
    const huge = `START_HEADER\n${'x'.repeat(MAX_LOG_LENGTH + 4000)}\nEND_ERROR_LINE`;
    const result = truncateLog(huge);
    expect(result.wasTruncated).toBe(true);
    expect(result.text.length).toBeLessThanOrEqual(MAX_LOG_LENGTH);
    expect(result.text).toContain('START_HEADER');
    expect(result.text).toContain('END_ERROR_LINE');
  });
});
