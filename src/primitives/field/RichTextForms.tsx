"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { emailHref, telHref, urlHref } from "@sincpro/web-ui/primitives/field/contact";
import { embedOf, type EmbedProvider } from "@sincpro/web-ui/primitives/value/richTextPolicy";
import type { Editor } from "@tiptap/react";
import { type ReactNode, useId, useState } from "react";

export const PROVIDER_NAME: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
};

/** A link address as people write it: a website, an email, a phone — or nothing valid. */
function linkHref(text: string): string | null {
  const clean = text.trim();
  if (clean === "") return null;
  if (clean.includes("@") && !clean.includes("/"))
    return emailHref(clean.replace(/^mailto:/i, ""));
  if (/^(?:tel:)?\+?[\d\s().-]{6,}$/i.test(clean)) return telHref(clean);
  return urlHref(clean);
}

/** One address asked from the editor's bar: what is wrong with it is said on trying, not while
 *  it is being typed. */
function AddressForm({
  label,
  value,
  onChange,
  problem,
  onAccept,
  children,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  /** Why the address cannot be used; nothing, when it can. */
  problem: string | undefined;
  onAccept: () => void;
  /** The buttons. */
  children: ReactNode;
}) {
  const inputId = useId();
  const [tried, setTried] = useState(false);
  const shown = tried ? problem : undefined;
  return (
    <form
      className="flex w-72 max-w-full flex-col gap-2"
      onSubmit={(event) => {
        /* For React the window is inside the form that opened it: this is not its submit. */
        event.stopPropagation();
        event.preventDefault();
        setTried(true);
        if (problem === undefined) onAccept();
      }}
    >
      <label htmlFor={inputId} className="text-micro font-medium text-muted">
        {label}
      </label>
      <input
        id={inputId}
        value={value}
        autoFocus
        inputMode="url"
        spellCheck={false}
        aria-invalid={shown !== undefined}
        aria-describedby={shown === undefined ? undefined : `${inputId}-error`}
        onChange={(event) => onChange(event.target.value)}
        className="h-(--size-control-md) w-full min-w-0 rounded-control border border-line-strong bg-surface px-2.5 text-meta text-ink outline-0 focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      {shown === undefined ? null : (
        <p id={`${inputId}-error`} role="alert" className="text-micro text-danger">
          {shown}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">{children}</div>
    </form>
  );
}

export function LinkForm({ editor, close }: { editor: Editor; close: () => void }) {
  const copy = useUiCopy().richText;
  const current = (editor.getAttributes("link")["href"] as string | undefined) ?? "";
  const [text, setText] = useState(current);
  const href = linkHref(text);
  return (
    <AddressForm
      label={copy.linkUrl}
      value={text}
      onChange={setText}
      problem={href === null ? copy.badLink : undefined}
      onAccept={() => {
        if (href === null) return;
        editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
        close();
      }}
    >
      {current === "" ? null : (
        <Button
          role="ghost"
          size="sm"
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            close();
          }}
        >
          {copy.removeLink}
        </Button>
      )}
      <Button role="secondary" size="sm" type="submit">
        {copy.applyLink}
      </Button>
    </AddressForm>
  );
}

export function VideoForm({
  editor,
  providers,
  close,
}: {
  editor: Editor;
  providers: readonly EmbedProvider[];
  close: () => void;
}) {
  const copy = useUiCopy().richText;
  const [text, setText] = useState("");
  const found = embedOf(text, providers);
  return (
    <AddressForm
      label={copy.videoUrl}
      value={text}
      onChange={setText}
      problem={
        found === null
          ? fillCopy(copy.badVideo, {
              providers: providers.map((one) => PROVIDER_NAME[one]).join(", "),
            })
          : undefined
      }
      onAccept={() => {
        if (found === null) return;
        editor.chain().focus().insertContent({ type: "embed", attrs: found }).run();
        close();
      }}
    >
      <Button role="secondary" size="sm" type="submit">
        {copy.insertVideo}
      </Button>
    </AddressForm>
  );
}
