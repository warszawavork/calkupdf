"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  FolderInput,
  FolderOpen,
  MoreVertical,
  Pencil,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { WorkspaceAccent, WorkspaceFolder, WorkspaceIconKey } from "@/lib/workspaceConfig";
import { ShortcutSourceKind } from "@/lib/workspaceShortcuts";

export type DesktopGlyphKind =
  | { type: "document"; sourceKind?: ShortcutSourceKind; icon?: WorkspaceIconKey; accentColor?: string; badgeText: string }
  | { type: "folder"; color: WorkspaceAccent; count: number }
  | { type: "trash"; count: number };

export interface DesktopFileIconProps {
  id: string;
  title: string;
  subtitle: string;
  href?: string;
  external?: boolean;
  glyph: DesktopGlyphKind;
  layout: "cards" | "compact";
  pl: boolean;
  folders: WorkspaceFolder[];
  currentFolderId: string | null;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDropTarget?: (draggedId: string) => void;
  onOpen?: () => void;
  onRename?: (newName: string) => void;
  onMoveToFolder?: (folderId: string | null) => void;
  onMoveToTrash?: () => void;
  onQuickLook?: () => void;
  pinned?: boolean;
  onTogglePin?: () => void;
  onDuplicate?: () => void;
  selected?: boolean;
  onToggleSelect?: () => void;
  statusLabel?: string;
  statusDotClass?: string;
  testId?: string;
}

const FOLDER_FILLS: Record<WorkspaceAccent, { back: string; front: string; tab: string }> = {
  amber: { back: "#D97706", front: "#F59E0B", tab: "#B45309" },
  blue: { back: "#2563EB", front: "#3B82F6", tab: "#1D4ED8" },
  emerald: { back: "#059669", front: "#10B981", tab: "#047857" },
  orange: { back: "#EA580C", front: "#F97316", tab: "#C2410C" },
  slate: { back: "#334155", front: "#475569", tab: "#1E293B" },
};

const DOC_RIBBON_STYLES: Record<string, { bg: string; fg: string; accent: string }> = {
  OFERTA: { bg: "#0F172A", fg: "#FBBF24", accent: "#D97706" },
  VAT: { bg: "#1E293B", fg: "#FFFFFF", accent: "#0F172A" },
  CMR: { bg: "#1D4ED8", fg: "#FFFFFF", accent: "#2563EB" },
  AUTO: { bg: "#B45309", fg: "#FFFFFF", accent: "#D97706" },
  PROT: { bg: "#0F766E", fg: "#FFFFFF", accent: "#0D9488" },
  DOC: { bg: "#7C2D12", fg: "#FEF3C7", accent: "#B45309" },
  STYL: { bg: "#7C2D12", fg: "#FDE68A", accent: "#D97706" },
  KALK: { bg: "#047857", fg: "#FFFFFF", accent: "#059669" },
  LINK: { bg: "#334155", fg: "#FFFFFF", accent: "#475569" },
};

function renderGlyphSvg(glyph: DesktopGlyphKind, compact = false) {
  const sizeClass = compact ? "h-11 w-11" : "h-14 w-14 sm:h-[64px] sm:w-[64px]";

  if (glyph.type === "folder") {
    const palette = FOLDER_FILLS[glyph.color] || FOLDER_FILLS.amber;
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`${sizeClass} drop-shadow-[0_6px_12px_rgba(15,23,42,0.12)] transition-transform duration-200 group-hover:scale-105`}
        aria-hidden="true"
      >
        <path
          d="M8 17C8 13.6863 10.6863 11 14 11H24.3431C25.9344 11 27.4605 11.6321 28.5858 12.7574L32 16.1716H52C55.3137 16.1716 58 18.8579 58 22.1716V48C58 51.3137 55.3137 54 52 54H14C10.6863 54 8 51.3137 8 48V17Z"
          fill={palette.back}
        />
        <rect x="12" y="19" width="40" height="8" rx="2.5" fill="#FFFFFF" fillOpacity="0.88" />
        <path
          d="M6 25C6 22.7909 7.79086 21 10 21H54C56.2091 21 58 22.7909 58 25V47C58 50.866 54.866 54 51 54H13C9.13401 54 6 50.866 6 47V25Z"
          fill={palette.front}
        />
        {glyph.count > 0 && (
          <text
            x="32"
            y="41"
            textAnchor="middle"
            fill="#FFFFFF"
            fillOpacity="0.95"
            fontSize="11"
            fontWeight="800"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            {glyph.count}
          </text>
        )}
      </svg>
    );
  }

  if (glyph.type === "trash") {
    const hasItems = glyph.count > 0;
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`${sizeClass} drop-shadow-[0_6px_10px_rgba(15,23,42,0.08)] transition-transform duration-200 group-hover:scale-105`}
        aria-hidden="true"
      >
        {hasItems && (
          <>
            <rect
              x="20"
              y="9"
              width="14"
              height="18"
              rx="2"
              transform="rotate(-12 20 9)"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <rect
              x="29"
              y="8"
              width="15"
              height="18"
              rx="2"
              transform="rotate(9 29 8)"
              fill="#FEF3C7"
              stroke="#F59E0B"
              strokeWidth="1.5"
            />
          </>
        )}
        <path
          d="M15 20H49L45.8 51.4C45.45 54.58 42.76 57 39.56 57H24.44C21.24 57 18.55 54.58 18.2 51.4L15 20Z"
          fill={hasItems ? "#E2E8F0" : "#F1F5F9"}
          stroke={hasItems ? "#64748B" : "#94A3B8"}
          strokeWidth="2"
        />
        <path
          d="M11 18C11 16.3431 12.3431 15 14 15H50C51.6569 15 53 16.3431 53 18C53 19.6569 51.6569 21 50 21H14C12.3431 21 11 19.6569 11 18Z"
          fill={hasItems ? "#0F172A" : "#475569"}
        />
        <path d="M25 11H39C40.1 11 41 11.9 41 13V15H23V13C23 11.9 23.9 11 25 11Z" fill="#64748B" />
        <line x1="25" y1="28" x2="26.5" y2="49" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="32" y1="28" x2="32" y2="49" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="39" y1="28" x2="37.5" y2="49" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  // Document folded-corner A4 page SVG
  const ribbon = DOC_RIBBON_STYLES[glyph.badgeText] ?? DOC_RIBBON_STYLES.OFERTA;
  const customAccent = glyph.accentColor || ribbon.accent;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`${sizeClass} drop-shadow-[0_6px_12px_rgba(15,23,42,0.10)] transition-transform duration-200 group-hover:scale-105`}
      aria-hidden="true"
    >
      {/* Main white A4 page */}
      <path
        d="M14 9C14 6.79086 15.7909 5 18 5H39.1716C40.2324 5 41.2499 5.42143 42 6.17157L50.8284 15C51.5786 15.7501 52 16.7676 52 17.8284V54C52 56.2091 50.2091 58 48 58H18C15.7909 58 14 56.2091 14 54V9Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.75"
      />
      {/* Top thin color accent line like real luxury A4 template */}
      <path d="M15 8.5C15 6.8 16.4 5.8 18 5.8H39L41 8.5H15Z" fill={customAccent} />
      {/* Folded top-right page corner */}
      <path
        d="M40 5.5V14C40 15.1046 40.8954 16 42 16H51.5L40 5.5Z"
        fill="#F1F5F9"
        stroke="#CBD5E1"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Crisp subtle document lines */}
      <rect x="20" y="21" width="16" height="2.6" rx="1.3" fill="#CBD5E1" />
      <rect x="20" y="27" width="24" height="2.4" rx="1.2" fill="#E2E8F0" />
      <rect x="20" y="32.5" width="20" height="2.4" rx="1.2" fill="#E2E8F0" />
      {/* Color-coded type label strip */}
      <rect x="18" y="40" width="28" height="12" rx="3" fill={ribbon.bg} />
      <text
        x="32"
        y="48.5"
        textAnchor="middle"
        fill={ribbon.fg}
        fontSize={glyph.badgeText.length >= 6 ? "6.2" : glyph.badgeText.length >= 5 ? "7" : "8.2"}
        fontWeight="800"
        letterSpacing={glyph.badgeText.length >= 6 ? "0.15" : "0.5"}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {glyph.badgeText}
      </text>
    </svg>
  );
}

export const DesktopFileIcon = React.memo(function DesktopFileIcon({
  id,
  title,
  subtitle,
  href,
  external,
  glyph,
  layout,
  pl,
  folders,
  currentFolderId,
  draggable,
  onDragStart,
  onDropTarget,
  onOpen,
  onRename,
  onMoveToFolder,
  onMoveToTrash,
  onQuickLook,
  pinned,
  onTogglePin,
  onDuplicate,
  selected,
  onToggleSelect,
  statusLabel,
  statusDotClass,
  testId,
}: DesktopFileIconProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(title);
  const [dragOver, setDragOver] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const beginRename = () => {
    setDraftName(title);
    setMenuOpen(false);
    setRenaming(true);
  };

  useEffect(() => {
    if (renaming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [renaming]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const commitRename = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = draftName.trim();
    if (cleaned && cleaned !== title && onRename) {
      onRename(cleaned);
    } else {
      setDraftName(title);
    }
    setRenaming(false);
  };

  const hasActions = Boolean(onRename || onMoveToFolder || onMoveToTrash);

  const handleDragOver = (e: React.DragEvent) => {
    if (!onDropTarget) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!dragOver) setDragOver(true);
  };

  const handleDragLeave = () => {
    if (dragOver) setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!onDropTarget) return;
    e.preventDefault();
    setDragOver(false);
    const draggedId = e.dataTransfer.getData("text/plain");
    if (draggedId && draggedId !== id) {
      onDropTarget(draggedId);
    }
  };

  const openTrigger = () => {
    if (onOpen) {
      onOpen();
    }
  };

  // Primary visual target rendered as clean semantic <Link> / <a> / <button>
  const renderPrimaryClickArea = (children: React.ReactNode, className: string) => {
    if (renaming) {
      return <div className={className}>{children}</div>;
    }
    if (href && external) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
        >
          {children}
        </a>
      );
    }
    if (href) {
      return (
        <Link href={href} className={className}>
          {children}
        </Link>
      );
    }
    return (
      <button type="button" onClick={openTrigger} className={className}>
        {children}
      </button>
    );
  };

  // COMPACT LIST ROW VIEW (Finder List View)
  if (layout === "compact") {
    return (
      <div
        ref={rootRef}
        data-testid={testId}
        draggable={draggable && !renaming}
        onDragStart={onDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group relative flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition-colors ${
          dragOver
            ? "bg-amber-50 dark:bg-[#DFA44C]/15 ring-2 ring-amber-400 dark:ring-[#DFA44C]"
            : "bg-white/80 dark:bg-[#141923] dark:border dark:border-white/[0.06] hover:bg-white dark:hover:bg-[#19202D] dark:hover:border-[#DFA44C]/30"
        }`}
      >
        {renaming ? (
          <form onSubmit={commitRename} className="flex flex-1 items-center gap-2 min-w-0">
            <span className="shrink-0">{renderGlyphSvg(glyph, true)}</span>
            <input
              ref={inputRef}
              type="text"
              maxLength={48}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setDraftName(title);
                  setRenaming(false);
                }
              }}
              aria-label={pl ? `Nowa nazwa dla ${title}` : `New name for ${title}`}
              className="min-w-0 flex-1 rounded-lg border border-amber-400 dark:border-[#DFA44C] bg-white dark:bg-[#0D1118] px-2.5 py-1 text-xs font-semibold text-slate-950 dark:text-[#F4F5F7] focus:outline-none"
            />
            <button
              type="submit"
              aria-label={pl ? "Zapisz nazwę" : "Save name"}
              className="rounded-lg bg-slate-950 dark:bg-[#DFA44C] p-1.5 text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:bg-[#EFC073]"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftName(title);
                setRenaming(false);
              }}
              aria-label={pl ? "Anuluj" : "Cancel"}
              className="rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#181E2A] p-1.5 text-slate-500 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          renderPrimaryClickArea(
            <>
              <span className="relative shrink-0">
                {renderGlyphSvg(glyph, true)}
                {statusDotClass && (
                  <span
                    title={statusLabel}
                    className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#141923] ${statusDotClass}`}
                  />
                )}
              </span>
              <div className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xs font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                    {title}
                  </span>
                  {statusLabel && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-[#A7B1C2] shrink-0">
                      <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
                      {statusLabel}
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                  {subtitle}
                </div>
              </div>
            </>,
            "flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-none"
          )
        )}

        {hasActions && !renaming && (
          <div className="relative flex items-center gap-1 shrink-0">
            {onRename && (
              <button
                type="button"
                onClick={beginRename}
                aria-label={`${pl ? "Zmień nazwę" : "Rename"} ${title}`}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={`${pl ? "Opcje" : "Options"} ${title}`}
              aria-expanded={menuOpen}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>
        )}

        {menuOpen && (
          <IconContextMenu
            pl={pl}
            title={title}
            href={href}
            external={external}
            folders={folders}
            currentFolderId={currentFolderId}
            onClose={() => setMenuOpen(false)}
            onOpen={onOpen}
            onQuickLook={
              onQuickLook
                ? () => {
                    setMenuOpen(false);
                    onQuickLook();
                  }
                : undefined
            }
            pinned={pinned}
            onTogglePin={
              onTogglePin
                ? () => {
                    setMenuOpen(false);
                    onTogglePin();
                  }
                : undefined
            }
            onDuplicate={
              onDuplicate
                ? () => {
                    setMenuOpen(false);
                    onDuplicate();
                  }
                : undefined
            }
            onStartRename={onRename ? beginRename : undefined}
            onMoveToFolder={
              onMoveToFolder
                ? (fid) => {
                    setMenuOpen(false);
                    onMoveToFolder(fid);
                  }
                : undefined
            }
            onMoveToTrash={
              onMoveToTrash
                ? () => {
                    setMenuOpen(false);
                    onMoveToTrash();
                  }
                : undefined
            }
          />
        )}
      </div>
    );
  }

  // DESKTOP ICON VIEW (Windows / macOS Desktop Icon Grid)
  return (
    <div
      ref={rootRef}
      data-testid={testId}
      draggable={draggable && !renaming}
      onDragStart={onDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`group relative flex flex-col items-center rounded-2xl p-2.5 sm:p-3 transition-all duration-150 select-none ${
        dragOver
          ? "bg-amber-100/85 dark:bg-[#DFA44C]/18 ring-2 ring-amber-400 dark:ring-[#DFA44C] scale-[1.02]"
          : "hover:bg-white dark:hover:bg-[#171D28] hover:ring-1 hover:ring-slate-200/85 dark:hover:ring-[#DFA44C]/30 hover:shadow-[0_12px_26px_-16px_rgba(15,23,42,0.2)] dark:hover:shadow-[0_16px_30px_-18px_rgba(0,0,0,0.85)]"
      }`}
    >
      {/* Top-right clean contextual action trigger */}
      {hasActions && !renaming && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((o) => !o);
          }}
          aria-label={`${pl ? "Opcje dla" : "Options for"} ${title}`}
          aria-expanded={menuOpen}
          className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 dark:text-[#8E98AB] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 transition-opacity hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-[#F5DCAB]"
        >
          <MoreVertical className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Top-left selection checkbox / pin / status indicator */}
      {!renaming && (
        <div className="absolute left-1.5 top-1.5 z-10 flex items-center gap-1">
          {onToggleSelect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect();
              }}
              aria-label={pl ? `Zaznacz ${title}` : `Select ${title}`}
              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                selected
                  ? "border-amber-500 dark:border-[#DFA44C] bg-amber-500 dark:bg-[#DFA44C] text-white dark:text-[#090B0F] opacity-100"
                  : "border-slate-300 dark:border-white/20 bg-white/90 dark:bg-[#141923]/90 text-transparent opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              }`}
            >
              <Check className="h-3 w-3" />
            </button>
          )}
          {pinned && (
            <span
              title={pl ? "Przypięte" : "Pinned"}
              className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 dark:bg-[#DFA44C]/25 text-amber-600 dark:text-[#E4AB52]"
            >
              <Star className="h-2.5 w-2.5 fill-current" />
            </span>
          )}
          {statusDotClass && (
            <span
              title={statusLabel}
              className={`h-2.5 w-2.5 rounded-full ring-2 ring-[#F6F5F1] dark:ring-[#0C1016] ${statusDotClass}`}
            />
          )}
        </div>
      )}

      {/* Icon Artwork + Label */}
      {renaming ? (
        <div className="flex w-full flex-col items-center">
          <div className="mb-2 flex items-center justify-center">
            {renderGlyphSvg(glyph)}
          </div>
          <form onSubmit={commitRename} className="w-full space-y-1.5">
            <input
              ref={inputRef}
              type="text"
              maxLength={48}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setDraftName(title);
                  setRenaming(false);
                }
              }}
              aria-label={pl ? `Nowa nazwa dla ${title}` : `New name for ${title}`}
              className="w-full rounded-lg border border-amber-400 dark:border-[#DFA44C] bg-white dark:bg-[#0D1118] px-2 py-1 text-center text-xs font-semibold text-slate-950 dark:text-[#F4F5F7] focus:outline-none"
            />
            <div className="flex items-center justify-center gap-1">
              <button
                type="submit"
                aria-label={pl ? "Zapisz nazwę" : "Save name"}
                className="rounded-md bg-slate-950 dark:bg-[#DFA44C] px-2 py-0.5 text-[11px] font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:bg-[#EFC073]"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftName(title);
                  setRenaming(false);
                }}
                aria-label={pl ? "Anuluj" : "Cancel"}
                className="rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-[#181E2A] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-white"
              >
                ×
              </button>
            </div>
          </form>
        </div>
      ) : (
        renderPrimaryClickArea(
          <>
            <div className="mb-2 flex items-center justify-center">
              {renderGlyphSvg(glyph)}
            </div>
            <div className="w-full text-center">
              <div className="line-clamp-2 break-words text-[13.5px] sm:text-[14.5px] font-bold leading-snug text-slate-950 group-hover:text-amber-800">
                {title}
              </div>
              {subtitle && (
                <div className="mt-0.5 truncate text-[12px] font-medium text-slate-600 tabular-nums">
                  {subtitle}
                </div>
              )}
            </div>
          </>,
          "flex w-full flex-col items-center focus-visible:outline-none"
        )
      )}

      {menuOpen && (
        <IconContextMenu
          pl={pl}
          title={title}
          href={href}
          external={external}
          folders={folders}
          currentFolderId={currentFolderId}
          onClose={() => setMenuOpen(false)}
          onOpen={onOpen}
          onQuickLook={
            onQuickLook
              ? () => {
                  setMenuOpen(false);
                  onQuickLook();
                }
              : undefined
          }
          pinned={pinned}
          onTogglePin={
            onTogglePin
              ? () => {
                  setMenuOpen(false);
                  onTogglePin();
                }
              : undefined
          }
          onDuplicate={
            onDuplicate
              ? () => {
                  setMenuOpen(false);
                  onDuplicate();
                }
              : undefined
          }
          onStartRename={onRename ? beginRename : undefined}
          onMoveToFolder={
            onMoveToFolder
              ? (fid) => {
                  setMenuOpen(false);
                  onMoveToFolder(fid);
                }
              : undefined
          }
          onMoveToTrash={
            onMoveToTrash
              ? () => {
                  setMenuOpen(false);
                  onMoveToTrash();
                }
              : undefined
          }
        />
      )}
    </div>
  );
});

interface IconContextMenuProps {
  pl: boolean;
  title: string;
  href?: string;
  external?: boolean;
  folders: WorkspaceFolder[];
  currentFolderId: string | null;
  onClose: () => void;
  onOpen?: () => void;
  onQuickLook?: () => void;
  pinned?: boolean;
  onTogglePin?: () => void;
  onDuplicate?: () => void;
  onStartRename?: () => void;
  onMoveToFolder?: (folderId: string | null) => void;
  onMoveToTrash?: () => void;
}

function IconContextMenu({
  pl,
  href,
  external,
  folders,
  currentFolderId,
  onClose,
  onOpen,
  onQuickLook,
  pinned,
  onTogglePin,
  onDuplicate,
  onStartRename,
  onMoveToFolder,
  onMoveToTrash,
}: IconContextMenuProps) {
  return (
    <div
      role="menu"
      className="absolute right-1 top-9 z-30 w-52 max-w-[calc(100vw-2.5rem)] rounded-xl border border-slate-200/95 bg-white p-1.5 text-left shadow-lg touch-manipulation"
    >
      {href &&
        (external ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#F4F5F7] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-slate-500 dark:text-[#E4AB52]" />
            <span>{pl ? "Otwórz" : "Open"}</span>
          </a>
        ) : (
          <Link
            href={href}
            onClick={onClose}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#F4F5F7] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
          >
            <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-[#E4AB52]" />
            <span>{pl ? "Otwórz" : "Open"}</span>
          </Link>
        ))}

      {!href && onOpen && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpen();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#F4F5F7] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
        >
          <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-[#E4AB52]" />
          <span>{pl ? "Otwórz folder" : "Open folder"}</span>
        </button>
      )}

      {onQuickLook && (
        <button
          type="button"
          onClick={onQuickLook}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-[#F5DCAB] hover:bg-amber-50 dark:hover:bg-[#DFA44C]/12"
        >
          <ExternalLink className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
          <span>{pl ? "Szybki podgląd / Status" : "Quick look / Status"}</span>
        </button>
      )}

      {onTogglePin && (
        <button
          type="button"
          onClick={onTogglePin}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
        >
          <Star className={`h-3.5 w-3.5 ${pinned ? "fill-amber-500 text-amber-500 dark:fill-[#E4AB52] dark:text-[#E4AB52]" : "text-slate-500 dark:text-[#9CA6B8]"}`} />
          <span>{pinned ? (pl ? "Odepnij z góry" : "Unpin") : pl ? "Przypnij na górze" : "Pin to top"}</span>
        </button>
      )}

      {onDuplicate && (
        <button
          type="button"
          onClick={onDuplicate}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
        >
          <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-[#9CA6B8]" />
          <span>{pl ? "Powiel na nowy okres" : "Duplicate document"}</span>
        </button>
      )}

      {onStartRename && (
        <button
          type="button"
          onClick={onStartRename}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
        >
          <Pencil className="h-3.5 w-3.5 text-slate-500 dark:text-[#9CA6B8]" />
          <span>{pl ? "Zmień nazwę" : "Rename"}</span>
        </button>
      )}

      {onMoveToFolder && (folders.length > 0 || currentFolderId !== null) && (
        <div className="my-1 border-t border-slate-100 dark:border-white/[0.08] pt-1">
          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#8E98AB]">
            {pl ? "Przenieś do" : "Move to"}
          </div>
          {currentFolderId !== null && (
            <button
              type="button"
              onClick={() => onMoveToFolder(null)}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-100 dark:hover:bg-white/[0.07]"
            >
              <FolderInput className="h-3.5 w-3.5 text-slate-400" />
              <span className="truncate">{pl ? "Pulpit główny" : "Desktop root"}</span>
            </button>
          )}
          {folders
            .filter((f) => f.id !== currentFolderId)
            .map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onMoveToFolder(f.id)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#DCE2EC] hover:bg-amber-50 dark:hover:bg-[#DFA44C]/12 hover:text-amber-900 dark:hover:text-[#F5DCAB]"
              >
                <FolderInput className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
                <span className="truncate">{f.name}</span>
              </button>
            ))}
        </div>
      )}

      {onMoveToTrash && (
        <div className="mt-1 border-t border-slate-100 dark:border-white/[0.08] pt-1">
          <button
            type="button"
            onClick={onMoveToTrash}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/12"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{pl ? "Do kosza" : "Move to Trash"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
