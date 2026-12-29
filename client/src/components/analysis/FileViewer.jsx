import { Edit3, FileCode2, Save, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { CodeBlock } from './CodeBlock';

export function FileViewer({ files = [], onSaveFile, isSaving = false, canEdit = false }) {
  const [selectedPath, setSelectedPath] = useState(files[0]?.path || '');
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (files.length > 0 && !files.some((f) => f.path === selectedPath)) {
      setSelectedPath(files[0].path);
    }
  }, [files, selectedPath]);

  if (files.length === 0) {
    return (
      <Card>
        <p className="text-sm text-slate-400">No deployment files have been generated yet.</p>
      </Card>
    );
  }

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const startEditing = () => {
    setDraft(activeFile.content);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setDraft('');
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!onSaveFile) return;
    const saved = await onSaveFile(activeFile.path, draft);
    if (saved) {
      setIsEditing(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* File list */}
      <div className="lg:col-span-4">
        <Card className="p-2">
          <p className="px-2.5 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Generated Files ({files.length})
          </p>
          <div className="flex flex-col gap-1" role="tablist" aria-label="Generated files">
            {files.map((file) => {
              const isSelected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedPath(file.path);
                    setIsEditing(false);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition sm:text-sm ${
                    isSelected
                      ? 'border border-accent/35 bg-accent-muted text-accent'
                      : 'border border-transparent text-slate-300 hover:bg-elevated hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileCode2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate font-mono text-xs">{file.path}</span>
                  </span>
                  {file.isEdited && <Badge tone="warning">Edited</Badge>}
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* File content / editor */}
      <div className="space-y-3 lg:col-span-8">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-mono text-sm font-semibold text-white">{activeFile.path}</h3>
                {activeFile.isEdited && <Badge tone="warning">Edited</Badge>}
              </div>
              {activeFile.explanation && (
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{activeFile.explanation}</p>
              )}
            </div>

            {canEdit && !isEditing && (
              <Button variant="secondary" size="sm" onClick={startEditing}>
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit File
              </Button>
            )}

            {isEditing && (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={cancelEditing} disabled={isSaving}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSave} isLoading={isSaving}>
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save &amp; Revalidate
                </Button>
              </div>
            )}
          </div>

          {isEditing ? (
            <div className="space-y-2">
              <label htmlFor={`editor-${activeFile.path}`} className="sr-only">
                Edit {activeFile.path}
              </label>
              <textarea
                id={`editor-${activeFile.path}`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={16}
                spellCheck="false"
                className="w-full rounded-lg border border-accent/50 bg-[#080b10] p-3 font-mono text-xs leading-6 text-slate-100 focus:border-accent sm:text-[13px]"
              />
              <p className="text-xs text-slate-400">
                Saving re-runs deterministic validation immediately and requires re-approval before ZIP download.
              </p>
            </div>
          ) : (
            <CodeBlock content={activeFile.content} filename={activeFile.path} />
          )}
        </Card>
      </div>
    </div>
  );
}
