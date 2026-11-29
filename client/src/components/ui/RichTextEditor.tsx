import { formatNumber, tr, useUiLocale } from "@/i18n";
import React, { useRef, useState, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Image as ImageExtension } from "@tiptap/extension-image";
import { Link as LinkExtension } from "@tiptap/extension-link";
import { Placeholder } from "@tiptap/extension-placeholder";
import { Underline } from "@tiptap/extension-underline";
import { Highlight } from "@tiptap/extension-highlight";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import { Typography } from "@tiptap/extension-typography";

import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Highlighter,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  CodeSquare,
  Link2,
  Image as ImageIcon,
  Table as TableIcon,
  Undo2,
  Redo2,
  Minus,
  Upload,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Subscript as SubIcon,
  Superscript as SuperIcon,
  Palette,
  Eraser,
  Ellipsis,
  Copy,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { Input } from "./Input";
import { EditorDirectionControls } from "./EditorDirectionControls";

export interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  editable?: boolean;
  onImageUpload?: (file: File) => Promise<string>;
  minHeight?: string;
  className?: string;
  ariaLabel?: string;
  compactOnMobile?: boolean;
}

const toolClass = "size-11 sm:size-8 rounded-lg";

const COLOR_PALETTE = [
  { get label() { return tr("Default"); }, color: "inherit" },
  { get label() { return tr("Brand color"); }, color: "var(--nexa-accent-ink)" },
  { get label() { return tr("Teal"); }, color: "#0d9488" },
  { get label() { return tr("Cyan"); }, color: "#06b6d4" },
  { get label() { return tr("Blue"); }, color: "#3b82f6" },
  { get label() { return tr("Indigo"); }, color: "#6366f1" },
  { get label() { return tr("Purple"); }, color: "#a855f7" },
  { get label() { return tr("Rose"); }, color: "#f43f5e" },
  { get label() { return tr("Amber"); }, color: "#f59e0b" },
  { get label() { return tr("Emerald"); }, color: "#10b981" },
];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  placeholder = tr("Write a rich description… (supports markdown, pasting images, tables, code)"),
  editable = true,
  onImageUpload,
  minHeight = "180px",
  className,
  ariaLabel = tr("Rich text content"),
  compactOnMobile = false,
}) => {
  useUiLocale();
  const colorTriggerRef = useRef<HTMLButtonElement>(null);
  const linkTriggerRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkRange, setLinkRange] = useState<{ from: number; to: number } | null>(null);
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const editor = useEditor({
    editable,
    textDirection: "auto",
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
        heading: {
          levels: [1, 2, 3],
        },
      }),
      TextStyle,
      Color,
      Underline,
      Subscript,
      Superscript,
      Typography,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Highlight.configure({ multicolor: false }),
      LinkExtension.configure({
        openOnClick: false,
      }),
      ImageExtension.configure({
        allowBase64: true,
        inline: false,
        HTMLAttributes: {
          class:
            "max-w-full h-auto rounded-xl border border-border/80 shadow-md my-3.5 object-cover cursor-pointer hover:ring-2 hover:ring-primary transition-all",
        },
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class:
            "w-full my-3 border-collapse border border-[var(--nexa-divider)] rounded-lg overflow-hidden text-sm",
        },
      }),
      TableRow,
      TableHeader.configure({
        HTMLAttributes: {
          class:
            "border border-[var(--nexa-divider)] bg-[var(--nexa-surface-l2)] font-bold p-2 text-start",
        },
      }),
      TableCell.configure({
        HTMLAttributes: {
          class:
            "border border-[var(--nexa-divider)] p-2 text-start align-top",
        },
      }),
      TaskList.configure({
        HTMLAttributes: {
          class: "space-y-1.5 my-2 list-none p-0",
        },
      }),
      TaskItem.configure({
        nested: true,
        HTMLAttributes: {
          class: "flex items-start gap-2",
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: content || "",
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      if (editor.isEmpty) {
        onChange("");
      } else {
        onChange(html);
      }
    },
    editorProps: {
      attributes: {
        class: "tiptap-content min-h-24 focus:outline-none",
        "aria-label": ariaLabel,
      },
      handleDrop: (view, event, _slice, moved) => {
        if (!moved && event.dataTransfer && event.dataTransfer.files?.length > 0) {
          const file = event.dataTransfer.files[0];
          if (file.type.startsWith("image/")) {
            event.preventDefault();
            handleProcessImageFile(file);
            return true;
          }
        }
        return false;
      },
      handlePaste: (view, event) => {
        const items = event.clipboardData?.items;
        if (items) {
          for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith("image/")) {
              const file = items[i].getAsFile();
              if (file) {
                event.preventDefault();
                handleProcessImageFile(file);
                return true;
              }
            }
          }
        }
        return false;
      },
    },
  });

  // Sync content when modified externally
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({ editorProps: { ...editor.options.editorProps, attributes: { class: "tiptap-content min-h-24 focus:outline-none", "aria-label": ariaLabel, dir: "auto" } } });
    const extension = editor.extensionManager.extensions.find(item => item.name === "placeholder");
    if (extension) extension.options.placeholder = placeholder;
    editor.view.dispatch(editor.state.tr);
  }, [editor, placeholder, ariaLabel]);

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      if (!content && editor.isEmpty) return;
      editor.commands.setContent(content || "", { emitUpdate: false });
    }
  }, [content, editor]);

  const handleProcessImageFile = async (file: File) => {
    if (!editor) return;
    setIsUploading(true);
    try {
      if (onImageUpload) {
        const url = await onImageUpload(file);
        if (url) {
          editor.chain().focus().setImage({ src: url, alt: file.name }).run();
          return;
        }
      }
      // Fallback: Read as base64 data URL
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        if (base64) {
          editor.chain().focus().setImage({ src: base64, alt: file.name }).run();
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error("Failed to upload/read image:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenLinkModal = () => {
    setColorMenuOpen(false);
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    const prevUrl = editor.getAttributes("link").href || "";
    setLinkRange({ from, to });
    setLinkText(selectedText);
    setLinkUrl(prevUrl);
    setLinkModalOpen(true);
  };

  const cancelLink = () => {
    setLinkModalOpen(false);
    linkTriggerRef.current?.focus();
  };

  const handleAddLink = () => {
    if (!editor) return;
    if (!linkUrl.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkModalOpen(false);
      return;
    }

    const href =
      linkUrl.startsWith("http://") || linkUrl.startsWith("https://")
        ? linkUrl.trim()
        : `https://${linkUrl.trim()}`;

    if (linkText.trim()) {
      if (linkRange && linkRange.from !== linkRange.to) {
        editor
          .chain()
          .focus()
          .setTextSelection({ from: linkRange.from, to: linkRange.to })
          .insertContent({
            type: "text",
            text: linkText,
            marks: [{ type: "link", attrs: { href } }],
          })
          .run();
      } else {
        editor
          .chain()
          .focus()
          .insertContent({
            type: "text",
            text: linkText,
            marks: [{ type: "link", attrs: { href } }],
          })
          .run();
      }
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }

    setLinkModalOpen(false);
    setLinkUrl("");
    setLinkText("");
    setLinkRange(null);
  };

  const handleRemoveLink = () => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkModalOpen(false);
    setLinkUrl("");
    setLinkText("");
    setLinkRange(null);
  };

  const handleCopyText = async () => {
    if (!editor) return;
    const text = editor.getText();
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!editor) return null;

  // Character and Word counter
  const charCount = editor.storage.characterCount
    ? editor.storage.characterCount.characters()
    : editor.getText().length;
  const wordCount = editor.getText().trim()
    ? editor.getText().trim().split(/\s+/).length
    : 0;

  return (
    <div
      data-dismiss-on-escape={colorMenuOpen || linkModalOpen ? "" : undefined}
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        if (linkModalOpen) {
          event.stopPropagation();
          cancelLink();
        } else if (colorMenuOpen) {
          event.stopPropagation();
          setColorMenuOpen(false);
          colorTriggerRef.current?.focus();
        }
      }}
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--nexa-field-border)] bg-[var(--nexa-surface-l1)] text-foreground focus-within:border-[var(--nexa-field-focus)] focus-within:ring-2 focus-within:ring-[var(--nexa-field-focus-halo)]",
        className,
      )}
    >
      {/* Hidden file input for Image Picker button */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleProcessImageFile(file);
          e.target.value = "";
        }}
      />

      {/* Editor Toolbar */}
      {editable && (
        <div role="group" aria-label={tr("Formatting tools")} data-compact-editor={compactOnMobile && !showAdvancedTools ? "" : undefined} className="flex flex-wrap items-center gap-0.5 border-b border-border bg-[var(--nexa-surface-l2)] p-1.5 text-xs text-foreground select-none sm:gap-1">
          <EditorDirectionControls editor={editor} />
          {/* Text Style: Headings */}
          <div data-editor-advanced-group="" className="contents sm:me-0.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-0.5 sm:border-e sm:border-border sm:pe-1.5">
            <Button
              type="button"
              title={tr("Heading 1")}
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              variant={editor.isActive("heading", { level: 1 }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive("heading", { level: 1 })}
              size="icon"
              className={toolClass}
            >
              <Heading1 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Heading 2")}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              variant={editor.isActive("heading", { level: 2 }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive("heading", { level: 2 })}
              size="icon"
              className={toolClass}
            >
              <Heading2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Heading 3")}
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              variant={editor.isActive("heading", { level: 3 }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive("heading", { level: 3 })}
              size="icon"
              className={toolClass}
            >
              <Heading3 className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Formatting: Bold, Italic, Underline, Strike, Code, Sub, Super, Highlight */}
          <div className="contents sm:me-0.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-0.5 sm:border-e sm:border-border sm:pe-1.5">
            <Button
              type="button"
              title={tr("Bold (Ctrl+B)")}
              data-editor-common=""
              onClick={() => editor.chain().focus().toggleBold().run()}
              variant={editor.isActive("bold") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("bold")}
              size="icon"
              className={toolClass}
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Italic (Ctrl+I)")}
              data-editor-common=""
              onClick={() => editor.chain().focus().toggleItalic().run()}
              variant={editor.isActive("italic") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("italic")}
              size="icon"
              className={toolClass}
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Underline (Ctrl+U)")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              variant={editor.isActive("underline") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("underline")}
              size="icon"
              className={toolClass}
            >
              <UnderlineIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Strikethrough")}
              onClick={() => editor.chain().focus().toggleStrike().run()}
              variant={editor.isActive("strike") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("strike")}
              size="icon"
              className={toolClass}
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Subscript")}
              onClick={() => editor.chain().focus().toggleSubscript().run()}
              variant={editor.isActive("subscript") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("subscript")}
              size="icon"
              className={toolClass}
            >
              <SubIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Superscript")}
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
              variant={editor.isActive("superscript") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("superscript")}
              size="icon"
              className={toolClass}
            >
              <SuperIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Inline Code")}
              onClick={() => editor.chain().focus().toggleCode().run()}
              variant={editor.isActive("code") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("code")}
              size="icon"
              className={toolClass}
            >
              <Code className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Highlight")}
              onClick={() => editor.chain().focus().toggleHighlight().run()}
              variant={editor.isActive("highlight") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("highlight")}
              size="icon"
              className={toolClass}
            >
              <Highlighter className="h-3.5 w-3.5" />
            </Button>

            <Button
              type="button"
              variant={colorMenuOpen ? "secondary" : "ghost"}
              size="icon"
              title={tr("Text Color")}
              ref={colorTriggerRef}
              aria-expanded={colorMenuOpen}
              onClick={() => {
                setLinkModalOpen(false);
                setColorMenuOpen(open => !open);
              }}
              className={toolClass}
            >
              <Palette className="size-4" aria-hidden="true" />
            </Button>

            {/* Clear Formatting */}
            <Button
              type="button"
              title={tr("Clear Formatting")}
              onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
              variant="ghost"
              size="icon"
              className={toolClass}
            >
              <Eraser className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Alignment: Left, Center, Right, Justify */}
          <div data-editor-advanced-group="" className="contents sm:me-0.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-0.5 sm:border-e sm:border-border sm:pe-1.5">
            <Button
              type="button"
              title={tr("Align Left")}
              onClick={() => editor.chain().focus().setTextAlign("left").run()}
              variant={editor.isActive({ textAlign: "left" }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive({ textAlign: "left" })}
              size="icon"
              className={toolClass}
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Align Center")}
              onClick={() => editor.chain().focus().setTextAlign("center").run()}
              variant={editor.isActive({ textAlign: "center" }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive({ textAlign: "center" })}
              size="icon"
              className={toolClass}
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Align Right")}
              onClick={() => editor.chain().focus().setTextAlign("right").run()}
              variant={editor.isActive({ textAlign: "right" }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive({ textAlign: "right" })}
              size="icon"
              className={toolClass}
            >
              <AlignRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Justify")}
              onClick={() => editor.chain().focus().setTextAlign("justify").run()}
              variant={editor.isActive({ textAlign: "justify" }) ? "primary" : "ghost"}
              aria-pressed={editor.isActive({ textAlign: "justify" })}
              size="icon"
              className={toolClass}
            >
              <AlignJustify className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Lists: Bullet, Numbered, Checklist */}
          <div className="contents sm:me-0.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-0.5 sm:border-e sm:border-border sm:pe-1.5">
            <Button
              type="button"
              title={tr("Bullet List")}
              data-editor-common=""
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              variant={editor.isActive("bulletList") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("bulletList")}
              size="icon"
              className={toolClass}
            >
              <List className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Numbered List")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              variant={editor.isActive("orderedList") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("orderedList")}
              size="icon"
              className={toolClass}
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Task Checklist")}
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              variant={editor.isActive("taskList") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("taskList")}
              size="icon"
              className={toolClass}
            >
              <ListChecks className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Inserts: Blockquote, CodeBlock, Table, Divider */}
          <div data-editor-advanced-group="" className="contents sm:me-0.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-0.5 sm:border-e sm:border-border sm:pe-1.5">
            <Button
              type="button"
              title={tr("Blockquote")}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              variant={editor.isActive("blockquote") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("blockquote")}
              size="icon"
              className={toolClass}
            >
              <Quote className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Code Block")}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              variant={editor.isActive("codeBlock") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("codeBlock")}
              size="icon"
              className={toolClass}
            >
              <CodeSquare className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Insert Table (3x3)")}
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run()
              }
              variant="ghost"
              size="icon"
              className={toolClass}
            >
              <TableIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Horizontal Divider")}
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              variant="ghost"
              size="icon"
              className={toolClass}
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Links & Rich Images */}
          <div className="contents sm:me-0.5 sm:flex sm:max-w-full sm:flex-wrap sm:items-center sm:gap-0.5 sm:border-e sm:border-border sm:pe-1.5">
            <Button
              type="button"
              title={tr("Add or Edit Link (Ctrl+K)")}
              data-editor-common=""
              ref={linkTriggerRef}
              onClick={handleOpenLinkModal}
              variant={editor.isActive("link") ? "primary" : "ghost"}
              aria-pressed={editor.isActive("link")}
              size="icon"
              className="size-11 gap-1 rounded-lg sm:h-8 sm:w-auto sm:px-2"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span className="text-[11px] hidden sm:inline">{tr("Link")}</span>
            </Button>

            <Button
              type="button"
              title={tr("Upload / Embed Image")}
              data-editor-common=""
              disabled={isUploading}
              aria-busy={isUploading}
              onClick={() => fileInputRef.current?.click()}
              variant="ghost"
              size="icon"
              className="size-11 gap-1 rounded-lg sm:h-8 sm:w-auto sm:px-2"
            >
              {isUploading ? (
                <Upload className="h-3.5 w-3.5" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
              <span className="text-[11px] hidden sm:inline">{tr("Image")}</span>
            </Button>
          </div>

          {/* Undo / Redo */}
          <div data-editor-advanced-group="" className="contents sm:ms-auto sm:flex sm:items-center sm:gap-0.5">
            <Button
              type="button"
              title={tr("Undo (Ctrl+Z)")}
              disabled={!editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()}
              variant="ghost"
              size="icon"
              className={toolClass}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              title={tr("Redo (Ctrl+Y)")}
              disabled={!editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()}
              variant="ghost"
              size="icon"
              className={toolClass}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          {compactOnMobile && (
            <Button type="button" size="icon" variant={showAdvancedTools ? "secondary" : "ghost"}
              data-editor-common="" className={cn(toolClass, "lg:hidden")}
              aria-label={tr("More formatting tools")} title={tr("More formatting tools")}
              aria-expanded={showAdvancedTools}
              onClick={() => {
                if (showAdvancedTools) setColorMenuOpen(false);
                setShowAdvancedTools(open => !open);
              }}>
              <Ellipsis size={18} aria-hidden="true" />
            </Button>
          )}
        </div>
      )}

      {editable && colorMenuOpen && (
        <div role="group" aria-label={tr("Text Color")} className="flex flex-wrap gap-1 border-b border-border bg-[var(--nexa-popup-fill)] p-2 text-foreground">
          {COLOR_PALETTE.map(({ color, label }) => (
            <Button
              key={color}
              type="button"
              variant="ghost"
              size="icon"
              title={label}
              aria-label={label}
              aria-pressed={(editor.getAttributes("textStyle").color || "inherit") === color}
              className={toolClass}
              onClick={() => {
                const selection = editor.chain().focus();
                if (color === "inherit") selection.unsetColor().run();
                else selection.setColor(color).run();
                setColorMenuOpen(false);
              }}
            >
              <span className="size-4 rounded-full border border-[var(--nexa-control-contrast-border)]" style={{ backgroundColor: color === "inherit" ? "currentColor" : color }} />
            </Button>
          ))}
        </div>
      )}

      {/* Advanced Link Popover Dialog */}
      {linkModalOpen && (
        <div className="space-y-3 border-b border-border bg-[var(--nexa-popup-fill)] p-3 text-foreground">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-foreground">
            <span className="flex items-center gap-1 text-primary">
              <Link2 className="h-3 w-3" />{tr("Insert / Edit Link")}</span>
            <span className="text-xs font-normal text-muted-foreground">{tr("Press Enter to save · Esc to close")}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Input
              label={tr("Display Text")}
              type="text"
              placeholder={tr("e.g. Click here, Documentation, Figma")}
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddLink();
                }
              }}
              autoFocus={!linkText}
            />

            <Input
              label={tr("Link URL")}
              type="url"
              placeholder="https://example.com/page"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddLink();
                }
              }}
              autoFocus={Boolean(linkText)}
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            {editor.isActive("link") ? (
              <Button
                type="button"
                onClick={handleRemoveLink}
                variant="ghost" size="sm" className="text-danger hover:text-danger"
              >{tr("Remove Link")}</Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                onClick={cancelLink}
                variant="ghost" size="sm"
              >{tr("Cancel")}</Button>
              <Button
                type="button"
                onClick={handleAddLink}
                size="sm"
              >{tr("Save Link")}</Button>
            </div>
          </div>
        </div>
      )}

      {/* Editor Content Area */}
      <div
        className="min-w-0 flex-1 cursor-text px-3 py-2 text-foreground wrap-anywhere"
        style={{ minHeight }}
        onClick={() => {
          if (!editor.isFocused) {
            editor.chain().focus().run();
          }
        }}
      >
        <EditorContent editor={editor} className="outline-none" />
      </div>

      {/* Table controls helper toolbar (shows when table is selected) */}
      {editable && editor.isActive("table") && (
        <div className="flex flex-wrap items-center gap-1 border-t border-border bg-[var(--nexa-surface-l2)] px-3 py-1 text-xs text-muted-foreground">
          <span className="font-bold text-foreground">{tr("Table:")}</span>
          <Button
            type="button"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            variant="ghost" size="sm" className="sm:h-8 px-2 text-xs"
          >{tr("+ Col")}</Button>
          <Button
            type="button"
            onClick={() => editor.chain().focus().deleteColumn().run()}
            variant="ghost" size="sm" className="sm:h-8 px-2 text-xs text-danger hover:text-danger"
          >{tr("- Col")}</Button>
          <Button
            type="button"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            variant="ghost" size="sm" className="sm:h-8 px-2 text-xs"
          >{tr("+ Row")}</Button>
          <Button
            type="button"
            onClick={() => editor.chain().focus().deleteRow().run()}
            variant="ghost" size="sm" className="sm:h-8 px-2 text-xs text-danger hover:text-danger"
          >{tr("- Row")}</Button>
          <Button
            type="button"
            onClick={() => editor.chain().focus().deleteTable().run()}
            variant="ghost" size="sm" className="sm:h-8 px-2 text-xs text-danger hover:text-danger"
          >{tr("Delete Table")}</Button>
        </div>
      )}

      {/* Status Bar / Word & Character Count */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-border bg-[var(--nexa-surface-l2)] px-3 py-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span>{formatNumber(wordCount)}{" "}{tr("words")}</span>
          <span>{formatNumber(charCount)}{" "}{tr("characters")}</span>
        </div>

        <Button
          type="button"
          onClick={handleCopyText}
          variant="ghost" size="sm" className="gap-1 px-2 text-xs sm:h-8"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--nexa-status-success-text)]" />
              <span className="text-[var(--nexa-status-success-text)] font-semibold">{tr("Copied!")}</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>{tr("Copy text")}</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
