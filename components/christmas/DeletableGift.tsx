"use client";

import { useState, useTransition, type ReactNode } from "react";
import { deleteGiftAction } from "@/app/actions";
import { EmptyState } from "@/components/EmptyState";
import { IconGift } from "@/components/icons";
import { m } from "@/lib/messages";

/** The manage page of a Christmas gift, with "Delete this gift" and its confirm step under it. */
export function DeletableGift({ id, manageKey, children }: { id: string; manageKey: string; children: ReactNode }) {
  const [asking, setAsking] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    setFailed(false);
    startTransition(async () => {
      try {
        if ((await deleteGiftAction(id, manageKey)).ok) {
          setDeleted(true);
          window.scrollTo({ top: 0 });
        } else setFailed(true);
      } catch {
        setFailed(true);
      }
    });
  }

  if (deleted) {
    return (
      <div className="pt-16">
        <EmptyState
          icon={<IconGift className="size-6" />}
          heading={m.manage.deletedHeading}
          body={m.manage.deletedBody}
          action={{ href: "/create", label: m.manage.invalidCta }}
          secondary={{ href: "/", label: m.manage.invalidHome }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {children}
      <section className="ui-card flex flex-col items-start gap-3 p-5 sm:p-6">
        {asking ? (
          <>
            <p className="text-[15px] font-medium text-fg">{m.manage.deleteConfirm}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="ui-button ui-button-sm ui-button-secondary text-danger" disabled={pending} onClick={remove}>
                {pending ? m.manage.deleting : m.manage.deleteYes}
              </button>
              <button type="button" className="ui-button ui-button-sm ui-button-quiet" disabled={pending} autoFocus onClick={() => setAsking(false)}>
                {m.manage.deleteNo}
              </button>
            </div>
            {failed && (
              <p role="alert" className="text-[14px] font-medium text-danger">
                {m.manage.deleteFailed}
              </p>
            )}
          </>
        ) : (
          <button type="button" className="ui-button ui-button-sm ui-button-secondary text-danger" onClick={() => setAsking(true)}>
            {m.manage.delete}
          </button>
        )}
      </section>
    </div>
  );
}
