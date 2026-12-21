package com.youdemy.notes.dto;

import java.util.UUID;

/** A null parentId moves the collection back to the root level. */
public record MoveNoteCollectionRequest(UUID parentId) {
}
