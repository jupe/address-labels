import { useEffect, useRef, useState } from "preact/hooks";
import { addList, duplicateList, newList, removeList, type RecipientList } from "../../core/lists";
import { useI18n } from "../../i18n";
import { Icon } from "../icons";
import { Button, Dialog, Field } from "../kit";
import { useApp } from "../state";
import { BackupDialog } from "../Backup";

type NameDialog = { mode: "new" | "duplicate" | "rename"; name: string };

/** Pick, create, duplicate, rename and delete recipient lists. */
export function ListSwitcher() {
  const { t } = useI18n();
  const { lists, setLists, list } = useApp();
  const [dialog, setDialog] = useState<NameDialog | null>(null);
  const [menu, setMenu] = useState(false);
  const [backup, setBackup] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const nameOf = (l: RecipientList) => l.name || t("lists.untitled");
  const sentCount = Object.keys(list.sent).length;

  function submit() {
    if (!dialog) return;
    const name = dialog.name.trim();
    if (!name) return;
    if (dialog.mode === "new") setLists((s) => addList(s, newList(name)));
    else if (dialog.mode === "duplicate") setLists((s) => addList(s, duplicateList(list, name)));
    else setLists((s) => ({ ...s, lists: s.lists.map((l) => (l.id === list.id ? { ...l, name } : l)) }));
    setDialog(null);
  }

  function remove() {
    if (!confirm(t("lists.deleteConfirm", { name: nameOf(list), n: list.addresses.length }))) return;
    setLists((s) => removeList(s, list.id));
  }

  return (
    <div class="list-switcher">
      <label class="list-select">
        <Icon name="list" size={16} />
        <select
          value={list.id}
          aria-label={t("lists.choose")}
          onChange={(e) => {
            const activeId = (e.target as HTMLSelectElement).value;
            setLists((s) => ({ ...s, activeId }));
          }}
        >
          {lists.lists.map((l) => (
            <option key={l.id} value={l.id}>
              {nameOf(l)} ({l.addresses.length})
            </option>
          ))}
        </select>
      </label>
      {sentCount > 0 && (
        <span class="tag ok" title={t("sent.summaryTitle")}>
          <Icon name="send" size={12} /> {t("sent.summary", { n: sentCount, total: list.addresses.length })}
        </span>
      )}
      <span class="grow" />
      <Button size="sm" variant="ghost" icon="plus" onClick={() => setDialog({ mode: "new", name: "" })}>
        {t("lists.new")}
      </Button>
      <div class="menu-wrap" ref={menuRef}>
        <Button
          size="sm"
          icon="more"
          aria-label={t("lists.more")}
          title={t("lists.more")}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        />
        {menu && (
          <div class="menu" role="menu" onClick={() => setMenu(false)}>
            <button
              role="menuitem"
              disabled={!list.addresses.length}
              onClick={() => setDialog({ mode: "duplicate", name: nextName(nameOf(list)) })}
            >
              <Icon name="copy" size={16} /> {t("lists.duplicate")}
            </button>
            <button role="menuitem" onClick={() => setDialog({ mode: "rename", name: list.name })}>
              <Icon name="pencil" size={16} /> {t("lists.rename")}
            </button>
            <button role="menuitem" class="danger" onClick={remove}>
              <Icon name="trash" size={16} /> {t("lists.delete")}
            </button>
            <hr />
            <button role="menuitem" onClick={() => setBackup(true)}>
              <Icon name="download" size={16} /> {t("backup.menu")}
            </button>
          </div>
        )}
      </div>

      {backup && <BackupDialog onClose={() => setBackup(false)} />}
      {dialog && (
        <Dialog
          open
          title={t(dialog.mode === "new" ? "lists.new" : dialog.mode === "duplicate" ? "lists.duplicate" : "lists.rename")}
          onClose={() => setDialog(null)}
          footer={
            <>
              <span class="grow" />
              <Button variant="ghost" onClick={() => setDialog(null)}>
                {t("common.cancel")}
              </Button>
              <Button variant="primary" icon="check" disabled={!dialog.name.trim()} onClick={submit}>
                {t(dialog.mode === "rename" ? "common.save" : "lists.create")}
              </Button>
            </>
          }
        >
          <form
            class="stack"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {dialog.mode === "duplicate" && <p class="muted">{t("lists.duplicateHint", { n: list.addresses.length })}</p>}
            <Field label={t("lists.name")}>
              <input
                type="text"
                value={dialog.name}
                maxLength={80}
                placeholder={t("lists.namePlaceholder")}
                onInput={(e) => setDialog({ ...dialog, name: (e.target as HTMLInputElement).value })}
              />
            </Field>
          </form>
        </Dialog>
      )}
    </div>
  );
}

/** "Christmas cards 2026" → "Christmas cards 2027"; otherwise add the next year. */
export function nextName(name: string): string {
  const year = new Date().getFullYear();
  const m = name.match(/(19|20)\d{2}(?!.*\d)/);
  if (m) return name.replace(new RegExp(`${m[0]}(?!.*\\d)`), String(Number(m[0]) + 1));
  return `${name} ${year + 1}`;
}
