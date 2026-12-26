import React from 'react';
import {
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Code,
  File,
} from 'lucide-react';
import { getFileCategory } from '../utils/formatters';

// Simple helper component that picks an icon based on the file type
export const FileIcon = ({ mimeType, filename, className = 'w-6 h-6', size = 24 }) => {
  const category = getFileCategory(mimeType, filename);

  if (category === 'image') {
    return <ImageIcon size={size} className={`text-emerald-600 ${className}`} />;
  }
  if (category === 'video') {
    return <Film size={size} className={`text-purple-600 ${className}`} />;
  }
  if (category === 'audio') {
    return <Music size={size} className={`text-pink-600 ${className}`} />;
  }
  if (category === 'document') {
    return <FileText size={size} className={`text-blue-600 ${className}`} />;
  }
  if (category === 'archive') {
    return <Archive size={size} className={`text-amber-600 ${className}`} />;
  }
  if (category === 'code') {
    return <Code size={size} className={`text-indigo-600 ${className}`} />;
  }

  return <File size={size} className={`text-slate-600 ${className}`} />;
};
