/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { X, AlertTriangle, FilePlus2, FolderPlus } from 'lucide-react';

interface InputModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  placeholder: string;
  initialValue?: string;
  iconType: 'file' | 'folder';
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

export const InputModal: React.FC<InputModalProps> = ({
  isOpen,
  title,
  description,
  placeholder,
  initialValue = '',
  iconType,
  onConfirm,
  onCancel,
}) => {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setValue(initialValue);
      setError('');
      // Focus input on next tick
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen, initialValue]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanValue = value.trim();
    if (!cleanValue) {
      setError('Name cannot be empty');
      return;
    }
    // Simple verification for basic Android naming constraints
    if (/[\\/:*?"<>|]/.test(cleanValue)) {
      setError('Name contains invalid characters');
      return;
    }
    onConfirm(cleanValue);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs transition-opacity duration-200">
      <div 
        className="w-full max-w-md overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl shadow-black/50 transition-all duration-200 animate-in fade-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-4 py-3">
          <div className="flex items-center gap-2">
            {iconType === 'file' ? (
              <FilePlus2 className="h-5 w-5 text-amber-500" />
            ) : (
              <FolderPlus className="h-5 w-5 text-indigo-400" />
            )}
            <h3 className="font-sans text-sm font-semibold text-slate-100">{title}</h3>
          </div>
          <button 
            type="button"
            onClick={onCancel}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4">
          {description && (
            <p className="mb-3 text-xs text-slate-400">{description}</p>
          )}

          <div className="space-y-2">
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError('');
              }}
              placeholder={placeholder}
              className="w-full rounded border border-slate-700 bg-slate-850 px-3 py-2 font-mono text-sm text-slate-200 placeholder-slate-500 outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {error && (
              <p className="text-xs text-rose-400">{error}</p>
            )}
          </div>

          {/* Footer buttons */}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700 focus:outline-hidden"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 focus:outline-hidden"
            >
              Confirm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs transition-opacity duration-200">
      <div 
        className="w-full max-w-sm overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl shadow-black/50 transition-all duration-200 animate-in fade-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-950 px-4 py-3 text-rose-500">
          <AlertTriangle className="h-5 w-5" />
          <h3 className="font-sans text-sm font-semibold text-slate-100">{title}</h3>
        </div>

        {/* Content */}
        <div className="p-4">
          <p className="text-sm text-slate-300 leading-relaxed">{message}</p>

          {/* Footer buttons */}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700 focus:outline-hidden"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="rounded bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 focus:outline-hidden"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
