package com.youdemy.notes.dto;

import java.time.Instant;
import java.util.UUID;

/** Flat collection descriptor; the frontend builds the tree from parentId. */
public record NoteCollectionDto(
        UUID id,
        UUID parentId,
        String name,
        long noteCount,
        long totalNoteCount,
        Instant createdAt,
        Instant updatedAt
) {
}
