
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";

import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link as LinkIcon,
  Image as ImageIcon,
  Upload,
  Undo2,
  Redo2,
  Minus,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  editable?: boolean;
  minHeight?: number;
}

interface ToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

interface CsrfResponse {
  status: string;
  data: {
    csrfToken: string;
  };
}

interface UploadResponse {
  status: string;
  message?: string;
  data?: {
    url: string;
    pathname: string;
  };
}

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className={`rte-toolbar-button ${active ? "is-active" : ""}`}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Start writing your article...",
  editable = true,
  minHeight = 320,
}: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
      }),
      Placeholder.configure({
        placeholder,
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: "rte-content",
        "aria-label": "Article content editor",
      },
    },
  });

  useEffect(() => {
    if (!editor) return;

    const currentContent = editor.getHTML();

    if (value !== currentContent) {
      editor.commands.setContent(value || "", {
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  if (!editor) {
    return <div className="rte-loading">Loading editor...</div>;
  }

  const addLink = () => {
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt(
      "Enter the link URL:",
      previousUrl || "https://"
    );

    if (url === null) return;

    if (!url.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    try {
      const parsed = new URL(url);

      if (!["http:", "https:", "mailto:"].includes(parsed.protocol)) {
        window.alert("Please enter a valid HTTP, HTTPS or email link.");
        return;
      }

      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: url })
        .run();
    } catch {
      window.alert("Please enter a valid URL.");
    }
  };

  const addImageUrl = () => {
    const url = window.prompt("Enter the image URL:");

    if (!url?.trim()) return;

    try {
      const parsed = new URL(url);

      if (!["http:", "https:"].includes(parsed.protocol)) {
        window.alert("Please enter a valid image URL.");
        return;
      }

      const alt = window.prompt("Describe the image:", "Article image");

      if (alt === null) return;

      editor
        .chain()
        .focus()
        .setImage({
          src: url,
          alt: alt.trim() || "Article image",
        })
        .run();
    } catch {
      window.alert("Please enter a valid URL.");
    }
  };

  const uploadImage = async (file: File) => {
    setUploadError("");
    setUploadMessage("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError("Please select a JPEG, PNG or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setUploadError("The image must be 4 MB or smaller.");
      return;
    }

    setUploading(true);
    setUploadMessage("Preparing image upload...");

    try {
      // Retrieve the CSRF token using the existing API endpoint.
      const csrfResponse = await fetch(`${API_URL}/csrf-token`, {
        method: "GET",
        credentials: "include",
        headers: {
          "X-Requested-With": "XMLHttpRequest",
        },
      });

      const csrfData = (await csrfResponse.json()) as CsrfResponse;

      if (!csrfResponse.ok || !csrfData.data?.csrfToken) {
        throw new Error("Could not obtain a security token. Refresh and try again.");
      }

      setUploadMessage("Uploading image to LourierPark media...");

      const response = await fetch(`${API_URL}/admin/media/upload`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": file.type,
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRF-Token": csrfData.data.csrfToken,
          "X-File-Name": encodeURIComponent(file.name),
        },
        body: file,
      });

      const result = (await response.json()) as UploadResponse;

      if (!response.ok || !result.data?.url) {
        throw new Error(
          result.message || "The image could not be uploaded."
        );
      }

      const alt = window.prompt(
        "Add a short description for this image:",
        file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ")
      );

      if (alt === null) {
        setUploadMessage("Image uploaded. It has not been inserted into the article.");
        return;
      }

      editor
        .chain()
        .focus()
        .setImage({
          src: result.data.url,
          alt: alt.trim() || "LourierPark community image",
        })
        .run();

      setUploadMessage("Image uploaded and inserted successfully.");
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Something went wrong while uploading the image."
      );
      setUploadMessage("");
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (file) {
      void uploadImage(file);
    }
  };

  return (
    <div className="rte-wrapper">
      <div className="rte-toolbar">
        <div className="rte-toolbar-group">
          <ToolbarButton
            label="Bold"
            active={editor.isActive("bold")}
            disabled={!editable || uploading}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Italic"
            active={editor.isActive("italic")}
            disabled={!editable || uploading}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Underline"
            active={editor.isActive("underline")}
            disabled={!editable || uploading}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Strikethrough"
            active={editor.isActive("strike")}
            disabled={!editable || uploading}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Strikethrough size={17} />
          </ToolbarButton>
        </div>

        <span className="rte-toolbar-divider" />

        <div className="rte-toolbar-group">
          <ToolbarButton
            label="Heading 1"
            active={editor.isActive("heading", { level: 1 })}
            disabled={!editable || uploading}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          >
            <Heading1 size={18} />
          </ToolbarButton>

          <ToolbarButton
            label="Heading 2"
            active={editor.isActive("heading", { level: 2 })}
            disabled={!editable || uploading}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <Heading2 size={18} />
          </ToolbarButton>
        </div>

        <span className="rte-toolbar-divider" />

        <div className="rte-toolbar-group">
          <ToolbarButton
            label="Bullet list"
            disabled={!editable || uploading}
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List size={18} />
          </ToolbarButton>

          <ToolbarButton
            label="Numbered list"
            disabled={!editable || uploading}
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={18} />
          </ToolbarButton>

          <ToolbarButton
            label="Blockquote"
            disabled={!editable || uploading}
            active={editor.isActive("blockquote")}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Horizontal divider"
            disabled={!editable || uploading}
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus size={18} />
          </ToolbarButton>
        </div>

        <span className="rte-toolbar-divider" />

        <div className="rte-toolbar-group">
          <ToolbarButton
            label="Align left"
            disabled={!editable || uploading}
            active={editor.isActive({ textAlign: "left" })}
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
          >
            <AlignLeft size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Align center"
            disabled={!editable || uploading}
            active={editor.isActive({ textAlign: "center" })}
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
          >
            <AlignCenter size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Align right"
            disabled={!editable || uploading}
            active={editor.isActive({ textAlign: "right" })}
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
          >
            <AlignRight size={17} />
          </ToolbarButton>
        </div>

        <span className="rte-toolbar-divider" />

        <div className="rte-toolbar-group">
          <ToolbarButton
            label="Insert link"
            disabled={!editable || uploading}
            active={editor.isActive("link")}
            onClick={addLink}
          >
            <LinkIcon size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Insert image from computer"
            disabled={!editable || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Insert image from URL"
            disabled={!editable || uploading}
            onClick={addImageUrl}
          >
            <ImageIcon size={17} />
          </ToolbarButton>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={handleFileChange}
            disabled={!editable || uploading}
          />
        </div>

        <div className="rte-toolbar-spacer" />

        <div className="rte-toolbar-group">
          <ToolbarButton
            label="Undo"
            disabled={!editable || uploading || !editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 size={17} />
          </ToolbarButton>

          <ToolbarButton
            label="Redo"
            disabled={!editable || uploading || !editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 size={17} />
          </ToolbarButton>
        </div>
      </div>

      {uploading && (
        <div className="rte-upload-status is-uploading" role="status">
          <span className="rte-upload-spinner" />
          {uploadMessage}
        </div>
      )}

      {!uploading && uploadMessage && (
        <div className="rte-upload-status is-success" role="status">
          {uploadMessage}
        </div>
      )}

      {uploadError && (
        <div className="rte-upload-status is-error" role="alert">
          {uploadError}
        </div>
      )}

      <div className="rte-editable-area" style={{ minHeight }}>
        <EditorContent editor={editor} />
      </div>

      <div className="rte-footer">
        <span>Rich text editor</span>
        <span>{editor.getText().length} characters</span>
      </div>
    </div>
  );
}
