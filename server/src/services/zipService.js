import { ZipArchive } from 'archiver';

/**
 * Streams a ZIP archive containing ONLY the approved generated files,
 * preserving exact relative paths (including .github/workflows/ci-cd.yml).
 */
export function streamGeneratedFilesZip(res, analysis) {
  const safeRepoName = String(analysis.repoName || 'deploymate-files')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');
  const filename = `${safeRepoName}-deploymate.zip`;

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const archive = new ZipArchive({ zlib: { level: 9 } });

  archive.on('error', (err) => {
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to create ZIP archive.' });
    } else {
      res.destroy(err);
    }
  });

  archive.pipe(res);

  for (const file of analysis.generatedFiles || []) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') continue;
    // Strip any accidental leading slash or path traversal segment.
    const cleanPath = file.path.replace(/^\/+/, '').replace(/\.\.\//g, '');
    if (!cleanPath) continue;
    archive.append(file.content, { name: cleanPath });
  }

  return archive.finalize();
}
