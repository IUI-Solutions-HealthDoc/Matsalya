"use client";

import { useState } from "react";
import { HeartRating } from "@/components/common/heart-rating";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import type { ReviewAdmin, ReviewChanges } from "./use-review-admin";

const MAX_LENGTH = 600;

interface ReviewEditModalProps {
  review: ReviewAdmin;
  saving: boolean;
  onClose: () => void;
  onSave: (changes: ReviewChanges) => void;
}

export function ReviewEditModal({ review, saving, onClose, onSave }: ReviewEditModalProps) {
  const [name, setName] = useState(review.name ?? "");
  const [body, setBody] = useState(review.body);
  const [rating, setRating] = useState(review.rating);
  const empty = !body.trim();

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      title="Edit review"
      description={
        review.status === "published"
          ? "Changes appear on the website straight away."
          : "Shorten it or remove private details. It stays pending until you publish it."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="review-form" disabled={saving || empty}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      }
    >
      <form
        id="review-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ name: name.trim() || null, body, rating });
        }}
        className="space-y-4 text-sm"
      >
        <div className="space-y-1.5">
          <label htmlFor="review-name" className="font-semibold text-foreground">
            Name <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input id="review-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="review-body" className="font-semibold text-foreground">
            Review
          </label>
          <Textarea
            id="review-body"
            value={body}
            rows={6}
            maxLength={MAX_LENGTH}
            onChange={(e) => setBody(e.target.value)}
            aria-describedby="review-body-count"
          />
          <p id="review-body-count" className="text-right text-xs text-muted-foreground">
            {empty ? "The review can't be empty. " : ""}
            {body.length}/{MAX_LENGTH}
          </p>
        </div>

        <div className="space-y-1.5">
          <span className="font-semibold text-foreground">Rating</span>
          <HeartRating value={rating} onChange={setRating} />
        </div>
      </form>
    </Modal>
  );
}
